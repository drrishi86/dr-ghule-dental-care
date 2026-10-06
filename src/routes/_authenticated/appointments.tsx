import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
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

const CLINIC_SLOTS = [
  "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM",
  "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM", "06:00 PM", "06:30 PM", "07:00 PM"
];

const BLOCKED_DATES_KEY = "clinic_blocked_dates_data";
const CHECKINS_STORAGE_KEY = "clinic_checkins_map";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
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

  // View Layout Modes: Daily, Weekly, Monthly
  const [viewMode, setViewMode] = useState<"daily" | "weekly" | "monthly">("daily");

  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear] = useState(new Date().getFullYear());

  // Blocked Dates State
  const [blockedDates, setBlockedDates] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(BLOCKED_DATES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [checkInMap, setCheckInMap] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(CHECKINS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [reschedulingAppt, setReschedulingAppt] = useState<AppointmentRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(todayIso);
  const [rescheduleSlot, setRescheduleSlot] = useState(CLINIC_SLOTS[0]);
  const [rescheduleDoctor, setRescheduleDoctor] = useState(DOCTOR_OPTIONS[0]);

  const [searchTerm, setSearchTerm] = useState("");

  // Form State for New Booking
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [timeSlot, setTimeSlot] = useState(CLINIC_SLOTS[0]);
  const [assignedDoctor, setAssignedDoctor] = useState(DOCTOR_OPTIONS[0]);
  const [visitType, setVisitType] = useState(VISIT_TYPES[0]);
  const [notes, setNotes] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(todayIso);

  // Auto-open modal when triggered via Dashboard "Book Appointment"
  useEffect(() => {
    if (typeof window !== "undefined") {
      const autoOpen = localStorage.getItem("clinic_auto_open_appointment");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_appointment");
        const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
        setSelectedPatientId(lockedId);
        setAppointmentDate(todayIso);
        setIsModalOpen(true);
      }
    }
  }, [todayIso]);

  const loadData = async () => {
    try {
      const [pts, appts] = await Promise.all([
        syncPatientsFromCloud(),
        syncAppointmentsFromCloud(),
      ]);
      if (pts && pts.length > 0) setPatients(pts);
      if (appts) setAppointments(appts);

      const { data: blockedRes } = await supabase
        .from("clinic_settings")
        .select("*")
        .eq("key", "blocked_dates")
        .maybeSingle();

      if (blockedRes?.value && Array.isArray(blockedRes.value)) {
        setBlockedDates(blockedRes.value);
        localStorage.setItem(BLOCKED_DATES_KEY, JSON.stringify(blockedRes.value));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenBooking = (slot?: string, date?: string) => {
    const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
    setSelectedPatientId(lockedId);
    setAppointmentDate(date || selectedDate);
    setTimeSlot(slot || CLINIC_SLOTS[0]);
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

    if (blockedDates.includes(appointmentDate)) {
      alert(`Date ${appointmentDate} is blocked for appointments. Please choose another date.`);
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

    const newAppt: any = {
      id: `appt_${Date.now()}`,
      patientId: pat.id,
      patientName: pat.name,
      registrationId: pat.registrationId,
      date: appointmentDate,
      timeSlot,
      visitType,
      status: "Scheduled",
      assignedDoctor,
      notes,
    };

    const updated = [newAppt, ...appointments];
    setAppointments(updated);
    setIsModalOpen(false);

    await upsertAppointmentToCloud(newAppt);
    window.dispatchEvent(new Event("clinic_appointments_changed"));
  };

  const handleToggleBlockDate = async (dateStr: string) => {
    let updated: string[];
    if (blockedDates.includes(dateStr)) {
      updated = blockedDates.filter((d) => d !== dateStr);
    } else {
      updated = [...blockedDates, dateStr];
    }
    setBlockedDates(updated);
    localStorage.setItem(BLOCKED_DATES_KEY, JSON.stringify(updated));

    await supabase.from("clinic_settings").upsert({
      key: "blocked_dates",
      value: updated,
      updated_at: new Date().toISOString(),
    });
  };

  const handleOpenReschedule = (appt: AppointmentRecord) => {
    setReschedulingAppt(appt);
    setRescheduleDate(appt.date);
    setRescheduleSlot(appt.timeSlot);
    setRescheduleDoctor((appt as any).assignedDoctor || DOCTOR_OPTIONS[0]);
    setIsRescheduleOpen(true);
  };

  const handleConfirmReschedule = async () => {
    if (!reschedulingAppt) return;

    if (blockedDates.includes(rescheduleDate)) {
      alert(`Date ${rescheduleDate} is blocked. Cannot move appointment here.`);
      return;
    }

    const isConflict = appointments.some(
      (a) =>
        a.id !== reschedulingAppt.id &&
        a.date === rescheduleDate &&
        a.timeSlot === rescheduleSlot &&
        a.status !== "Cancelled"
    );
    if (isConflict) {
      alert(`Slot ${rescheduleSlot} on ${rescheduleDate} is already booked.`);
      return;
    }

    const updatedAppt: any = {
      ...reschedulingAppt,
      date: rescheduleDate,
      timeSlot: rescheduleSlot,
      assignedDoctor: rescheduleDoctor,
      status: "Scheduled",
    };

    const updated = appointments.map((a) => (a.id === reschedulingAppt.id ? updatedAppt : a));
    setAppointments(updated);
    setIsRescheduleOpen(false);
    setReschedulingAppt(null);

    await upsertAppointmentToCloud(updatedAppt);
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

  const handleCheckInPatient = async (appt: AppointmentRecord) => {
    const now = new Date();
    const checkInTime = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

    const updatedMap = { ...checkInMap, [appt.id]: checkInTime };
    setCheckInMap(updatedMap);
    localStorage.setItem(CHECKINS_STORAGE_KEY, JSON.stringify(updatedMap));

    const updatedAppt: any = { ...appt, status: "Confirmed" };
    setAppointments(appointments.map((a) => (a.id === appt.id ? updatedAppt : a)));
    await upsertAppointmentToCloud(updatedAppt);
    window.dispatchEvent(new Event("clinic_appointments_changed"));
  };

  const calculateDelay = (scheduledTimeStr: string, checkInTimeStr: string) => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const scheduledDate = new Date(`${today} ${scheduledTimeStr}`);
      const checkInDate = new Date(`${today} ${checkInTimeStr}`);

      const diffMs = checkInDate.getTime() - scheduledDate.getTime();
      const diffMins = Math.round(diffMs / 60000);

      if (diffMins < -5) return <span className="text-emerald-600 font-bold">{Math.abs(diffMins)}m Early</span>;
      if (diffMins > 5) return <span className="text-rose-600 font-bold animate-pulse">{diffMins}m Late</span>;
      return <span className="text-blue-600 font-bold">On Time</span>;
    } catch {
      return null;
    }
  };

  // Weekly Date Range Helper
  const weekDays = useMemo(() => {
    const current = new Date(selectedDate);
    const day = current.getDay();
    const diff = current.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(current.setDate(diff));

    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }, [selectedDate]);

  // Monthly Calendar Grid Helper
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayIndex = new Date(calYear, calMonth, 1).getDay();

  const dayAppointments = useMemo(() => {
    return appointments.filter((a) => a.date === selectedDate && a.status !== "Cancelled");
  }, [appointments, selectedDate]);

  const isCurrentDateBlocked = blockedDates.includes(selectedDate);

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
            Schedule chairside visits, block holidays, reschedule slots, and audit arrival delays.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Block / Unblock Day Toggle */}
          <button
            type="button"
            onClick={() => handleToggleBlockDate(selectedDate)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition cursor-pointer shadow-2xs ${
              isCurrentDateBlocked
                ? "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Ban className="size-3.5" />
            <span>{isCurrentDateBlocked ? "Unblock This Date" : "Block This Date"}</span>
          </button>

          {/* Unified "Book Appointment" Button */}
          <button
            type="button"
            onClick={() => handleOpenBooking()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Calendar className="size-3.5" />
            <span>Book Appointment</span>
          </button>
        </div>
      </div>

      {/* 2. CONTROLS: VIEW SWITCHER & DATE CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              const d = new Date(selectedDate);
              d.setDate(d.getDate() - (viewMode === "weekly" ? 7 : 1));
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
              d.setDate(d.getDate() + (viewMode === "weekly" ? 7 : 1));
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

        {/* View Mode Switcher: Daily, Weekly, Monthly */}
        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold border border-slate-200/60 shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode("daily")}
            className={`px-3 py-1 rounded-lg transition cursor-pointer ${
              viewMode === "daily" ? "bg-white text-blue-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Daily Slots
          </button>
          <button
            type="button"
            onClick={() => setViewMode("weekly")}
            className={`px-3 py-1 rounded-lg transition cursor-pointer ${
              viewMode === "weekly" ? "bg-white text-blue-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Weekly Matrix
          </button>
          <button
            type="button"
            onClick={() => setViewMode("monthly")}
            className={`px-3 py-1 rounded-lg transition cursor-pointer ${
              viewMode === "monthly" ? "bg-white text-blue-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Monthly Calendar
          </button>
        </div>
      </div>

      {isCurrentDateBlocked && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-bold flex items-center gap-2">
          <Ban className="size-4 text-rose-600 shrink-0" />
          <span>Notice: The clinic is marked as CLOSED / BLOCKED for {selectedDate}. Bookings are disabled.</span>
        </div>
      )}

      {/* 3. VIEW 1: DAILY SLOTS LAYOUT */}
      {viewMode === "daily" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">
              Chairside Schedule for {selectedDate}
            </h2>
            <span className="font-bold text-slate-500">{dayAppointments.length} Booked</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {CLINIC_SLOTS.map((slot) => {
              const booked = dayAppointments.find((a) => a.timeSlot === slot);
              const localCheckIn = booked ? checkInMap[booked.id] : null;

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
                        {booked.status}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                        Available
                      </span>
                    )}
                  </div>

                  {booked ? (
                    <div className="space-y-1.5">
                      <div>
                        <p className="font-extrabold text-xs text-slate-900">{booked.patientName}</p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          ID: {booked.registrationId} · <span className="font-semibold text-indigo-700">{booked.visitType}</span>
                        </p>
                        <p className="text-[10px] text-slate-600 font-medium">
                          {(booked as any).assignedDoctor || "Dr. Hrishikesh Ghule"}
                        </p>
                      </div>

                      {localCheckIn && (
                        <p className="text-[10px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-100">
                          Checked-in: {localCheckIn} — {calculateDelay(booked.timeSlot, localCheckIn)}
                        </p>
                      )}

                      {booked.notes && (
                        <p className="text-[10px] text-slate-600 bg-white p-1.5 rounded-md border border-slate-100 line-clamp-2">
                          {booked.notes}
                        </p>
                      )}

                      <div className="pt-2 flex items-center justify-between border-t border-slate-200/60 mt-2">
                        {!localCheckIn && (
                          <button
                            type="button"
                            onClick={() => handleCheckInPatient(booked)}
                            className="px-2 py-1 text-[10px] font-bold bg-emerald-600 text-white rounded hover:bg-emerald-700 cursor-pointer shadow-2xs"
                          >
                            Check-In
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenReschedule(booked)}
                          className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
                        >
                          Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelAppointment(booked.id)}
                          className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isCurrentDateBlocked}
                      onClick={() => handleOpenBooking(slot, selectedDate)}
                      className="w-full mt-2 py-1.5 text-center text-[11px] font-bold text-blue-600 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 cursor-pointer shadow-2xs disabled:opacity-50"
                    >
                      + Book This Slot
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. VIEW 2: WEEKLY MATRIX VIEW */}
      {viewMode === "weekly" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 overflow-x-auto">
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">
              7-Day Weekly Operatory Matrix
            </h2>
          </div>

          <div className="grid grid-cols-7 gap-2 min-w-[700px]">
            {weekDays.map((dStr) => {
              const count = appointments.filter((a) => a.date === dStr && a.status !== "Cancelled").length;
              const isBlocked = blockedDates.includes(dStr);
              const isSel = dStr === selectedDate;

              return (
                <div
                  key={dStr}
                  onClick={() => setSelectedDate(dStr)}
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                    isSel
                      ? "border-blue-600 bg-blue-50/50 shadow-xs"
                      : isBlocked
                      ? "border-rose-200 bg-rose-50/50"
                      : "border-slate-200 bg-slate-50 hover:bg-white"
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    {new Date(dStr).toLocaleDateString("en-US", { weekday: "short" })}
                  </p>
                  <p className="font-mono text-sm font-extrabold text-slate-900 mt-0.5">{dStr.slice(8, 10)}</p>
                  <p className="text-[10px] font-bold text-blue-700 mt-1">{count} Booked</p>
                  {isBlocked && <span className="text-[9px] text-rose-600 font-bold block mt-0.5">Blocked</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. VIEW 3: MONTHLY CALENDAR VIEW */}
      {viewMode === "monthly" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              {MONTH_NAMES[calMonth]} {calYear}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 0) {
                    setCalMonth(11);
                    setCalYear((y) => y - 1);
                  } else {
                    setCalMonth((m) => m - 1);
                  }
                }}
                className="p-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const n = new Date();
                  setCalMonth(n.getMonth());
                  setCalYear(n.getFullYear());
                }}
                className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-slate-700 cursor-pointer"
              >
                Current Month
              </button>
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 11) {
                    setCalMonth(0);
                    setCalYear((y) => y + 1);
                  } else {
                    setCalMonth((m) => m + 1);
                  }
                }}
                className="p-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center font-bold text-slate-400 text-[10px] uppercase">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-xs">
            {Array.from({ length: firstDayIndex }).map((_, i) => (
              <div key={`empty_${i}`} className="h-14 rounded-lg" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const dStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
              const count = appointments.filter((a) => a.date === dStr && a.status !== "Cancelled").length;
              const isBlocked = blockedDates.includes(dStr);
              const isSelected = selectedDate === dStr;

              return (
                <div
                  key={dStr}
                  onClick={() => {
                    setSelectedDate(dStr);
                    setViewMode("daily");
                  }}
                  className={`h-14 rounded-xl border p-1.5 flex flex-col justify-between transition-all cursor-pointer ${
                    isSelected
                      ? "border-blue-600 bg-blue-50/60 shadow-xs"
                      : isBlocked
                      ? "border-rose-200 bg-rose-50/60"
                      : "border-slate-100 bg-slate-50 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-800">{dayNum}</span>
                    {isBlocked && <span className="text-[8px] bg-rose-100 text-rose-700 px-1 rounded font-bold">Closed</span>}
                  </div>
                  {count > 0 && (
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-100/60 px-1.5 py-0.5 rounded text-center">
                      {count} Appt
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. BOOK APPOINTMENT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden text-xs">
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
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
                    {CLINIC_SLOTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Assigned Doctor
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
                  Clinical Remarks / Procedure Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Planned procedure, patient requests, or treatment sitting details..."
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
                Confirm Booking
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. RESCHEDULE MODAL */}
      {isRescheduleOpen && reschedulingAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="size-4 text-indigo-600" />
                <h3 className="font-extrabold text-sm text-slate-900">Reschedule Appointment</h3>
              </div>
              <button onClick={() => setIsRescheduleOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
              <p className="font-extrabold text-slate-900">{reschedulingAppt.patientName}</p>
              <p className="font-mono text-[10px] text-slate-500">
                Reg: {reschedulingAppt.registrationId} · Current: {reschedulingAppt.date} ({reschedulingAppt.timeSlot})
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">New Date</label>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-mono font-bold outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">New Time Slot</label>
                <select
                  value={rescheduleSlot}
                  onChange={(e) => setRescheduleSlot(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-mono font-bold outline-none focus:border-indigo-600"
                >
                  {CLINIC_SLOTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Assigned Doctor</label>
                <select
                  value={rescheduleDoctor}
                  onChange={(e) => setRescheduleDoctor(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs font-bold outline-none focus:border-indigo-600"
                >
                  {DOCTOR_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsRescheduleOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReschedule}
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 cursor-pointer shadow-sm"
              >
                Confirm Reschedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}