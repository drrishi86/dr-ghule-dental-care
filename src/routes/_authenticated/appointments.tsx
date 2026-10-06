import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect, useMemo } from "react";
import {
  CalendarDays,
  Plus,
  Search,
  Trash2,
  X,
  Clock,
  Ban,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  Lock,
  Sun,
  Sunset,
  Sparkles,
  Phone,
  UserCheck,
  RotateCcw,
} from "lucide-react";
import {
  syncPatientsFromCloud,
  syncAppointmentsFromCloud,
  upsertAppointmentToCloud,
  upsertPatientToCloud,
  setActivePatientId,
  getActivePatientId,
  getLocalPatients,
  Patient,
  AppointmentRecord,
  getCurrentUserSession,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated/appointments")({
  component: AppointmentsPage,
});

const CLINIC_TIME_SLOTS = [
  "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM",
  "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM",
  "06:00 PM", "06:30 PM", "07:00 PM",
];

const DOCTOR_OPTIONS = [
  "Dr. Hrishikesh Ghule (Specialist)",
  "Dr. Ashwini Ghule (Surgeon)",
  "Any Available Doctor",
];

const VISIT_TYPES = [
  "Consultation / Check-up",
  "Root Canal Sitting",
  "Crown / Bridge Prep",
  "Extraction",
  "Scaling / Cleaning",
  "Implant Review",
  "Follow-Up",
  "Emergency",
];

export function AppointmentsPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();
  const isReceptionist = currentSession?.role?.toLowerCase() === "receptionist";

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const todayIso = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // New Appointment Form State
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [timeSlot, setTimeSlot] = useState(CLINIC_TIME_SLOTS[0]);
  const [assignedDoctor, setAssignedDoctor] = useState(DOCTOR_OPTIONS[0]);
  const [visitType, setVisitType] = useState(VISIT_TYPES[0]);
  const [notes, setNotes] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(todayIso);

  // Auto-open modal when triggered from Dashboard
  useEffect(() => {
    if (typeof window !== "undefined") {
      const autoOpen = localStorage.getItem("clinic_auto_open_appointment");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_appointment");
        const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
        setSelectedPatientId(lockedId);
        setIsModalOpen(true);
      }
    }
  }, []);

  const loadData = async () => {
    try {
      const [pts, appts] = await Promise.all([
        syncPatientsFromCloud(),
        syncAppointmentsFromCloud(),
      ]);
      if (pts && pts.length > 0) setPatients(pts);
      if (appts) setAppointments(appts);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenBooking = () => {
    const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
    setSelectedPatientId(lockedId);
    setAppointmentDate(selectedDate);
    setTimeSlot(CLINIC_TIME_SLOTS[0]);
    setAssignedDoctor(DOCTOR_OPTIONS[0]);
    setVisitType(VISIT_TYPES[0]);
    setNotes("");
    setIsModalOpen(true);
  };

  const handleSaveAppointment = async () => {
    if (!selectedPatientId) {
      alert("Please select a patient.");
      return;
    }
    const pat = patients.find((p) => String(p.id) === String(selectedPatientId));
    if (!pat) return;

    // Double-booking check
    const isConflict = appointments.some(
      (a) => a.date === appointmentDate && a.timeSlot === timeSlot && a.status !== "Cancelled"
    );
    if (isConflict) {
      alert(`Conflict: Slot ${timeSlot} on ${appointmentDate} is already booked! Please select another slot.`);
      return;
    }

    const newAppt: AppointmentRecord = {
      id: `appt_${Date.now()}`,
      patientId: pat.id,
      patientName: pat.name,
      registrationId: pat.registrationId,
      date: appointmentDate,
      timeSlot,
      visitType,
      status: "Scheduled",
      notes,
    };

    const updated = [newAppt, ...appointments];
    setAppointments(updated);
    setIsModalOpen(false);

    await upsertAppointmentToCloud(newAppt);
    window.dispatchEvent(new Event("clinic_appointments_changed"));
  };

  const handleCancelAppointment = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this appointment?")) return;
    const target = appointments.find((a) => a.id === id);
    if (!target) return;

    const updatedAppt: AppointmentRecord = { ...target, status: "Cancelled" };
    setAppointments(appointments.map((a) => (a.id === id ? updatedAppt : a)));
    await upsertAppointmentToCloud(updatedAppt);
    window.dispatchEvent(new Event("clinic_appointments_changed"));
  };

  const dayAppointments = useMemo(() => {
    return appointments.filter((a) => a.date === selectedDate && a.status !== "Cancelled");
  }, [appointments, selectedDate]);

  return (
    <div className="space-y-5 font-sans text-xs">
      {/* 1. TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-1.5 border border-blue-100 shadow-2xs">
            <Calendar className="size-3 text-blue-600" />
            Operatory Booking & Chair Schedule
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <span>Appointments & Calendar</span>
            <Sparkles className="size-4 text-amber-500 animate-pulse" />
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Schedule chairside visits with 30-minute slots and real-time conflict protection.
          </p>
        </div>

        {/* Unified "Book Appointment" Button */}
        <button
          type="button"
          onClick={handleOpenBooking}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
        >
          <Calendar className="size-3.5" />
          <span>Book Appointment</span>
        </button>
      </div>

      {/* 2. DATE SELECTOR STRIP */}
      <div className="flex items-center justify-between bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const d = new Date(selectedDate);
              d.setDate(d.getDate() - 1);
              setSelectedDate(d.toISOString().slice(0, 10));
            }}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-mono font-bold text-slate-800 outline-none focus:border-blue-600 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => {
              const d = new Date(selectedDate);
              d.setDate(d.getDate() + 1);
              setSelectedDate(d.toISOString().slice(0, 10));
            }}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <ChevronRight className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(todayIso)}
            className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-bold hover:bg-blue-100 cursor-pointer text-xs ml-1"
          >
            Today
          </button>
        </div>

        <span className="text-xs font-bold text-slate-600">
          {dayAppointments.length} Booked on {selectedDate}
        </span>
      </div>

      {/* 3. TIME SLOT GRID */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">
          Chairside Schedule for {selectedDate}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {CLINIC_TIME_SLOTS.map((slot) => {
            const booked = dayAppointments.find((a) => a.timeSlot === slot);

            return (
              <div
                key={slot}
                className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                  booked
                    ? "bg-blue-50/50 border-blue-200 shadow-2xs"
                    : "bg-slate-50/40 border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded-md font-mono text-[11px] font-extrabold bg-white border border-slate-200 text-slate-700 shadow-2xs">
                    {slot}
                  </span>
                  {booked ? (
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-full">
                      Booked
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                      Available
                    </span>
                  )}
                </div>

                {booked ? (
                  <div className="space-y-1">
                    <p className="font-extrabold text-xs text-slate-900">{booked.patientName}</p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      Reg: {booked.registrationId} · <span className="font-semibold text-indigo-700">{booked.visitType}</span>
                    </p>
                    {booked.notes && (
                      <p className="text-[10px] text-slate-600 bg-white p-1.5 rounded-md border border-slate-100 mt-1 line-clamp-2">
                        {booked.notes}
                      </p>
                    )}
                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleCancelAppointment(booked.id)}
                        className="text-[10px] text-rose-600 hover:underline font-bold cursor-pointer"
                      >
                        Cancel Slot
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setTimeSlot(slot);
                      handleOpenBooking();
                    }}
                    className="w-full mt-2 py-1.5 text-center text-[11px] font-bold text-blue-600 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 cursor-pointer shadow-2xs"
                  >
                    + Book This Slot
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. BOOK PATIENT APPOINTMENT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden text-xs">
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <Calendar className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">Book Patient Appointment</h2>
                  <p className="text-[11px] text-slate-500 font-medium">Schedule chairside time</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Select Patient
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
                    localStorage.setItem("clinic_active_patient_id", e.target.value);
                    window.dispatchEvent(new Event("clinic_active_patient_changed"));
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.registrationId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Appointment Date
                  </label>
                  <input
                    type="date"
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Time Slot
                  </label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs"
                  >
                    {CLINIC_TIME_SLOTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Doctor
                  </label>
                  <select
                    value={assignedDoctor}
                    onChange={(e) => setAssignedDoctor(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-blue-600 shadow-2xs"
                  >
                    {DOCTOR_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Visit Type
                  </label>
                  <select
                    value={visitType}
                    onChange={(e) => setVisitType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-blue-600 shadow-2xs"
                  >
                    {VISIT_TYPES.map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Clinical Notes / Remarks
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter treatment procedure planned or appointment notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs font-medium outline-none focus:border-blue-600 shadow-2xs"
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAppointment}
                className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:shadow cursor-pointer"
              >
                Confirm Appointment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}