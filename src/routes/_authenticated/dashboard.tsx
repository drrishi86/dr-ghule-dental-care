import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Share2,
  CheckCircle,
  Clock,
  FileText,
  Stethoscope,
} from "lucide-react";
import {
  syncPatientsFromCloud,
  syncAppointmentsFromCloud,
  upsertAppointmentToCloud,
  setActivePatientId,
  Patient,
  AppointmentRecord,
  getCurrentUserSession,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardView,
});

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const DAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DashboardView() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const user = getCurrentUserSession();

  // Calendar State for Follow-Up Box
  const todayObj = new Date();
  const todayStr = todayObj.toISOString().slice(0, 10);
  const [calMonth, setCalMonth] = useState(todayObj.getMonth());
  const [calYear, setCalYear] = useState(todayObj.getFullYear());
  const [selectedFollowUpDate, setSelectedFollowUpDate] = useState<string>(todayStr);
  const [followUpFilterMode, setFollowUpFilterMode] = useState<"selected" | "upcoming">("upcoming");

  // Detect if this device is opened as receptionist
  const isReceptionist =
    user.role === "receptionist" ||
    (typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("role")?.toLowerCase() === "receptionist");

  useEffect(() => {
    async function loadData() {
      try {
        const [pts, appts] = await Promise.all([
          syncPatientsFromCloud(),
          syncAppointmentsFromCloud(),
        ]);
        setPatients(pts || []);
        setAppointments(appts || []);
      } catch (e) {
        console.error("Dashboard data load error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const todayDateFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const todayAppointments = appointments.filter((a) => a.date === todayStr);
  const totalPatients = patients.length;

  // Outstanding Dues Calculations
  const patientsWithDues = patients.filter(
    (p) => Number(p.outstandingBalance || 0) > 0
  );
  const totalCollections = patients.reduce(
    (sum, p) => sum + (Number(p.totalPaid) || 0),
    0
  );

  // Treatment Pending Watchlist (Patients with scheduled or ongoing visits/exams)
  const treatmentPendingWatchlist = patients
    .filter(
      (p) => Number(p.clinicalExamCount || 0) > 0 || Number(p.outstandingBalance || 0) > 0
    )
    .slice(0, 5);

  // Unified Follow-Up Records (Synced from Registration & Workdone modules)
  const allFollowUps: AppointmentRecord[] = (() => {
    const fromAppointments = appointments.filter(
      (a) =>
        a.status !== "Cancelled" &&
        ((a.visitType || "").toLowerCase().includes("follow") ||
          Boolean(a.notes && a.notes.trim().length > 0))
    );

    const existingKeys = new Set(
      fromAppointments.map((a) => `${a.patientId}_${a.date}`)
    );

    const fromPatients: AppointmentRecord[] = [];
    patients.forEach((p) => {
      const fDate = (p as any).followUpDate;
      if (fDate && !existingKeys.has(`${p.id}_${fDate}`)) {
        fromPatients.push({
          id: `pat_fu_${p.id}_${fDate}`,
          patientId: p.id,
          patientName: p.name,
          registrationId: p.registrationId,
          date: fDate,
          timeSlot: "10:30 AM",
          visitType: "Follow-Up",
          status: "Scheduled",
          notes: (p as any).followUpNotes || "Scheduled patient follow-up",
        });
      }
    });

    return [...fromAppointments, ...fromPatients].sort((a, b) =>
      (a.date || "").localeCompare(b.date || "")
    );
  })();

  // Count of follow-ups per date (YYYY-MM-DD) for Calendar badges
  const followUpCountByDate = allFollowUps.reduce((acc, item) => {
    if (item.date) {
      acc[item.date] = (acc[item.date] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  // Filtered follow-ups to display in the right-hand list
  const displayedFollowUps =
    followUpFilterMode === "selected"
      ? allFollowUps.filter((f) => f.date === selectedFollowUpDate)
      : allFollowUps.filter((f) => f.date >= todayStr);

  // Calendar Grid Helpers
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleGoToToday = () => {
    const now = new Date();
    setCalMonth(now.getMonth());
    setCalYear(now.getFullYear());
    setSelectedFollowUpDate(todayStr);
    setFollowUpFilterMode("selected");
  };

  const handleMarkFollowUpDone = async (appt: AppointmentRecord) => {
    const updatedAppt: AppointmentRecord = {
      ...appt,
      status: appt.status === "Completed" ? "Scheduled" : "Completed",
    };
    await upsertAppointmentToCloud(updatedAppt);
    const refreshed = await syncAppointmentsFromCloud();
    setAppointments(refreshed || []);
  };

  const handleShareFollowUpWhatsApp = (appt: AppointmentRecord) => {
    const matchedPat = patients.find((p) => String(p.id) === String(appt.patientId));
    const cleanPhone = (matchedPat?.mobile || "").replace(/\D/g, "");
    const msg = `*Dr. Ghule Dental Care & Root Canal Centre*\n\nDear *${appt.patientName}* (Reg ID: ${appt.registrationId || "—"}),\nThis is a gentle reminder for your scheduled dental follow-up:\n📅 *Date:* ${appt.date}\n⏰ *Time:* ${appt.timeSlot || "10:30 AM"}\n📝 *Follow-Up Note:* ${appt.notes || "Post-treatment evaluation"}\n\n📍 *Address:* Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai.\n📞 *Contact:* 9067801333`;
    const waUrl =
      cleanPhone.length === 10
        ? `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(msg)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleOpenPatientFromFollowUp = (appt: AppointmentRecord) => {
    if (appt.patientId) {
      setActivePatientId(appt.patientId);
      localStorage.setItem("clinic_active_patient_id", appt.patientId);
    }
    navigate({ to: isReceptionist ? "/registration" : "/workdone" });
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Clinic Overview for {todayDateFormatted}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/registration"
            search={isReceptionist ? { role: "receptionist" } : undefined}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
          >
            <span>👤+</span>
            <span>Register Patient</span>
          </Link>

          <Link
            to="/appointments"
            search={isReceptionist ? { role: "receptionist" } : undefined}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl shadow-xs transition"
          >
            <span>📅</span>
            <span>Book Slot</span>
          </Link>

          <Link
            to="/billing"
            search={isReceptionist ? { role: "receptionist" } : undefined}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl shadow-xs transition"
          >
            <span>💳</span>
            <span>New Bill</span>
          </Link>
        </div>
      </div>

      {/* 2. Top Row: Total Patients & Today's Schedule (Swapped from bottom) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Patients</span>
            <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-sm">👥</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900">
              {loading ? "..." : totalPatients}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Active in directory</p>
          </div>
        </div>

        {/* Today's Appointments Schedule (Swapped into Total Revenue's old position) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>📅</span> Today's Schedule ({todayAppointments.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Consultations and procedures booked for today.
                </p>
              </div>
              <Link
                to="/appointments"
                search={isReceptionist ? { role: "receptionist" } : undefined}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View Calendar →
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {todayAppointments.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-xs sm:text-sm font-medium text-slate-600">
                    No appointments scheduled for today.
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Click "Book Slot" above to schedule a patient visit.
                  </p>
                </div>
              ) : (
                todayAppointments.map((appt) => (
                  <div
                    key={appt.id}
                    className="p-3 sm:p-4 flex items-center justify-between gap-2 hover:bg-slate-50/80 transition"
                  >
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-1 text-xs font-bold bg-blue-50 text-blue-700 rounded-lg border border-blue-100 whitespace-nowrap">
                        {appt.timeSlot}
                      </span>
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                          {appt.patientName}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Reg: {appt.registrationId} · {appt.visitType}
                        </p>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                      {appt.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Patient Follow-Up Calendar & Synced Follow-Up Notes Box */}
      <div className="bg-white rounded-2xl border border-indigo-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-indigo-50/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-600 text-white shadow-xs">
              <CalendarCheck className="size-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                Patient Follow-Up Calendar & Schedule ({allFollowUps.length})
              </h2>
              <p className="text-xs text-slate-500">
                Synced live with Follow-Up buttons in Registration and Workdone modules.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setFollowUpFilterMode("selected")}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  followUpFilterMode === "selected"
                    ? "bg-white text-indigo-600 shadow-xs font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Selected Date ({selectedFollowUpDate})
              </button>
              <button
                type="button"
                onClick={() => setFollowUpFilterMode("upcoming")}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  followUpFilterMode === "upcoming"
                    ? "bg-white text-indigo-600 shadow-xs font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All Upcoming ({allFollowUps.filter((f) => f.date >= todayStr).length})
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left Column: Interactive Monthly Calendar View (5 cols on lg) */}
          <div className="lg:col-span-5 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {MONTH_NAMES[calMonth]} {calYear}
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={handleGoToToday}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>

            {/* Day-of-Week Headers */}
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-400 pt-1">
              {DAY_HEADERS.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Calendar Days Matrix */}
            <div className="grid grid-cols-7 gap-1 text-xs">
              {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                <div key={`empty_${idx}`} className="h-10 rounded-lg" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dateIso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(
                  dayNum
                ).padStart(2, "0")}`;
                const count = followUpCountByDate[dateIso] || 0;
                const isSelected = selectedFollowUpDate === dateIso && followUpFilterMode === "selected";
                const isToday = dateIso === todayStr;

                return (
                  <button
                    key={dateIso}
                    type="button"
                    onClick={() => {
                      setSelectedFollowUpDate(dateIso);
                      setFollowUpFilterMode("selected");
                    }}
                    className={`h-11 rounded-xl flex flex-col items-center justify-center relative transition border cursor-pointer ${
                      isSelected
                        ? "bg-indigo-600 text-white border-indigo-600 font-bold shadow-xs"
                        : isToday
                        ? "bg-indigo-50 text-indigo-700 border-indigo-300 font-bold"
                        : count > 0
                        ? "bg-emerald-50/70 text-slate-900 border-emerald-200 font-semibold hover:bg-emerald-100/70"
                        : "bg-white text-slate-700 border-slate-100 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-xs leading-none">{dayNum}</span>
                    {count > 0 && (
                      <span
                        className={`mt-1 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold leading-tight ${
                          isSelected
                            ? "bg-white text-indigo-700"
                            : "bg-indigo-600 text-white"
                        }`}
                      >
                        {count} pt{count > 1 ? "s" : ""}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-indigo-600 inline-block" />
                  Scheduled Follow-Up
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-indigo-200 border border-indigo-400 inline-block" />
                  Today
                </span>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                Click any date to view
              </span>
            </div>
          </div>

          {/* Right Column: Scheduled Patients & Follow-Up Notes List (7 cols on lg) */}
          <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {followUpFilterMode === "selected"
                      ? `Follow-Ups Scheduled for ${selectedFollowUpDate}`
                      : "All Upcoming Patient Follow-Ups"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Showing patient details, scheduled slot, and clinical follow-up notes.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {displayedFollowUps.length} Scheduled
                </span>
              </div>

              {displayedFollowUps.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="mx-auto size-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                    <CalendarCheck className="size-5" />
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-600">
                    {followUpFilterMode === "selected"
                      ? `No patient follow-ups scheduled on ${selectedFollowUpDate}.`
                      : "No upcoming follow-ups scheduled yet."}
                  </p>
                  <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                    Use the colored <strong>Follow-Up</strong> button in the{" "}
                    <strong>Registration</strong> or <strong>Workdone</strong> module to assign a follow-up date and note.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {displayedFollowUps.map((item) => {
                    const matchedPatient = patients.find(
                      (p) => String(p.id) === String(item.patientId)
                    );
                    const phoneStr = matchedPatient?.mobile || "";

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border transition ${
                          item.status === "Completed"
                            ? "bg-slate-50 border-slate-200 opacity-75"
                            : "bg-white border-slate-200 hover:border-indigo-300 shadow-2xs"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-slate-900">
                                {item.patientName}
                              </span>
                              <span className="font-mono text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md border border-indigo-100">
                                Reg: {item.registrationId || matchedPatient?.registrationId || "—"}
                              </span>
                              {phoneStr && (
                                <span className="text-[11px] text-slate-500 font-mono">
                                  📞 {phoneStr}
                                </span>
                              )}
                            </div>

                            {/* Follow-Up Clinical Note Box */}
                            <div className="mt-1.5 p-2 rounded-lg bg-amber-50/70 border border-amber-200/80 text-xs text-slate-800 flex items-start gap-1.5">
                              <FileText className="size-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-bold text-[10px] uppercase tracking-wider text-amber-800 block">
                                  Follow-Up Note:
                                </span>
                                <span className="text-xs font-medium text-slate-800">
                                  {item.notes || "Post-treatment evaluation & checkup"}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Date / Time Badge & Quick Actions */}
                          <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                            <div className="text-right">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-mono text-[11px] font-bold shadow-2xs">
                                📅 {item.date}
                              </span>
                              <div className="text-[10px] text-slate-500 font-mono mt-0.5 flex items-center justify-end gap-1">
                                <Clock className="size-3 text-slate-400" />
                                {item.timeSlot || "10:30 AM"}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleShareFollowUpWhatsApp(item)}
                                title="Send Follow-Up Reminder via WhatsApp"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold transition cursor-pointer"
                              >
                                <Share2 className="size-3" />
                                <span>WhatsApp</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenPatientFromFollowUp(item)}
                                title="Open Patient Clinical Record / Workdone"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold transition cursor-pointer"
                              >
                                <Stethoscope className="size-3" />
                                <span>Open File</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleMarkFollowUpDone(item)}
                                title={
                                  item.status === "Completed"
                                    ? "Mark as Scheduled"
                                    : "Mark Follow-Up Completed"
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                  item.status === "Completed"
                                    ? "bg-emerald-600 text-white border-emerald-700"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                                }`}
                              >
                                <CheckCircle className="size-3" />
                                <span>{item.status === "Completed" ? "Done" : "Mark Done"}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>
                Tip: Schedule follow-ups directly from <strong>Registration</strong> or{" "}
                <strong>Workdone</strong>.
              </span>
              <Link
                to="/registration"
                search={isReceptionist ? { role: "receptionist" } : undefined}
                className="font-bold text-indigo-600 hover:text-indigo-800"
              >
                + Schedule New Follow-Up →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Outstanding Patient Dues & Overdue Collection Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="text-amber-500">💳</span> Outstanding Patient Dues ({patientsWithDues.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Patients with pending bill balances requiring settlement.
            </p>
          </div>
          <Link
            to="/billing"
            search={isReceptionist ? { role: "receptionist" } : undefined}
            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition"
          >
            <span>Open Billing Ledger</span>
            <span>→</span>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-2.5 px-4">Patient Name</th>
                <th className="py-2.5 px-4">Reg ID</th>
                <th className="py-2.5 px-4">Phone</th>
                <th className="py-2.5 px-4">Total Paid (₹)</th>
                <th className="py-2.5 px-4 font-bold text-amber-700">Due Amount (₹)</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {patientsWithDues.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No pending patient dues. All accounts are settled!
                  </td>
                </tr>
              ) : (
                patientsWithDues.slice(0, 5).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4 font-bold text-slate-900">{p.name}</td>
                    <td className="py-2.5 px-4 text-slate-500">{p.registrationId || "—"}</td>
                    <td className="py-2.5 px-4 text-slate-600">{p.mobile || "—"}</td>
                    <td className="py-2.5 px-4 font-medium text-emerald-600">
                      ₹ {Number(p.totalPaid || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-amber-600">
                      ₹ {Number(p.outstandingBalance || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Link
                        to="/billing"
                        search={isReceptionist ? { role: "receptionist" } : undefined}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition"
                      >
                        Collect Due →
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Treatment Pending Watchlist & Doctor-Only Total Revenue (Swapped from top) */}
      <div className={`grid gap-4 ${isReceptionist ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"}`}>
        {/* Treatment Pending Watchlist */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>🦷</span> Treatment Pending Watchlist
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Patients with active treatments or pending clinical procedures.
                </p>
              </div>
              <Link
                to={isReceptionist ? "/registration" : "/treatment-plan"}
                search={isReceptionist ? { role: "receptionist" } : undefined}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View Details →
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {treatmentPendingWatchlist.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No active treatments pending on the watchlist.
                </div>
              ) : (
                treatmentPendingWatchlist.map((pt) => (
                  <div
                    key={pt.id}
                    className="p-3 sm:p-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition"
                  >
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900">{pt.name}</h3>
                      <p className="text-[11px] text-slate-500">
                        Reg: {pt.registrationId || "—"} · {pt.gender}, {pt.age} yrs
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100 rounded-md">
                        {pt.clinicalExamCount || 0} Procedures
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Doctor-Only Total Revenue Card (Swapped into Today's Schedule's old position) */}
        {!isReceptionist && (
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>💰</span> Total Revenue
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cumulative clinic revenue collected across all settled receipts.
                </p>
              </div>
              <Link
                to="/analysis"
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View Analytics →
              </Link>
            </div>

            <div className="py-6">
              <div className="text-3xl font-bold text-emerald-600">
                ₹ {loading ? "..." : totalCollections.toLocaleString("en-IN")}
              </div>
              <p className="text-xs text-slate-500 mt-1">Total collected to date</p>
            </div>
          </div>
        )}
      </div>

      {/* 6. Quick Navigation Hub Cards */}
      <div className={`grid gap-3 sm:gap-4 ${isReceptionist ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
        <Link
          to="/registration"
          search={isReceptionist ? { role: "receptionist" } : undefined}
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group flex flex-col justify-between"
        >
          <div>
            <div className="text-2xl mb-2">📋</div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
              Patient Directory
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Search patient records, view case details, and register new patients.
            </p>
          </div>
          <div className="text-xs font-semibold text-blue-600 mt-3 flex items-center gap-1">
            <span>Open Directory</span>
            <span>→</span>
          </div>
        </Link>

        <Link
          to="/billing"
          search={isReceptionist ? { role: "receptionist" } : undefined}
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group flex flex-col justify-between"
        >
          <div>
            <div className="text-2xl mb-2">💳</div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
              Billing & Invoices
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Generate itemized clinic invoices, record payments, and track balances.
            </p>
          </div>
          <div className="text-xs font-semibold text-blue-600 mt-3 flex items-center gap-1">
            <span>Open Billing Ledger</span>
            <span>→</span>
          </div>
        </Link>

        {!isReceptionist && (
          <Link
            to="/analysis"
            className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group flex flex-col justify-between"
          >
            <div>
              <div className="text-2xl mb-2">📈</div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
                Detailed Analysis
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Visual revenue analytics, monthly trends, patient demographics, and clinic KPIs.
              </p>
            </div>
            <div className="text-xs font-semibold text-blue-600 mt-3 flex items-center gap-1">
              <span>View Detailed Analysis</span>
              <span>→</span>
            </div>
          </Link>
        )}
      </div>
    </div>
  );
}