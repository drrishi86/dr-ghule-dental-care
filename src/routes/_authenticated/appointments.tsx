import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  CalendarDays,
  Plus,
  Search,
  Trash2,
  Printer,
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
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  syncPatientsFromCloud,
  syncAppointmentsFromCloud,
  upsertAppointmentToCloud,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated/appointments")({
  component: AppointmentsPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const BLOCKED_DATES_STORAGE_KEY = "clinic_blocked_dates_data";
const ADMIN_PASSWORD_KEY = "clinic_admin_password";

interface AppointmentItem {
  id: string;
  patientId: string;
  patientName: string;
  registrationId: string;
  date: string; // YYYY-MM-DD
  timeSlot: string;
  visitType: string;
  notes?: string;
  status: "Confirmed" | "Scheduled" | "Completed" | "Cancelled";
}

interface BlockedDateRange {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
}

const TIME_SLOTS_30MIN = [
  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "12:00 PM", "12:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM",
  "06:00 PM", "06:30 PM", "07:00 PM", "07:30 PM", "08:00 PM",
];

const VISIT_TYPES = [
  "Consultation / Check-up",
  "Root Canal Treatment (RCT)",
  "Re-RCT",
  "Crown / Bridge Preparation",
  "Crown / Bridge Cementation",
  "Tooth Extraction",
  "Surgical Extraction / Impaction",
  "Composite / Aesthetic Restoration",
  "Scaling & Ultrasonic Cleaning",
  "Implant Consultation / Placement",
  "Orthodontic Adjustment / Braces",
  "Post-Op Follow-Up",
];

// Unified Status Badge Component
export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { className: string; icon: React.ReactNode }> = {
    Confirmed: {
      className: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-400",
      icon: <CheckCircle2 className="size-3 mr-1 inline" />,
    },
    Scheduled: {
      className: "bg-blue-500/10 text-blue-600 border-blue-500/30 dark:bg-blue-500/20 dark:text-blue-400",
      icon: <Clock className="size-3 mr-1 inline" />,
    },
    Completed: {
      className: "bg-purple-500/10 text-purple-600 border-purple-500/30 dark:bg-purple-500/20 dark:text-purple-400",
      icon: <UserCheck className="size-3 mr-1 inline" />,
    },
    Cancelled: {
      className: "bg-rose-500/10 text-rose-600 border-rose-500/30 dark:bg-rose-500/20 dark:text-rose-400",
      icon: <XCircle className="size-3 mr-1 inline" />,
    },
  };

  const config = styles[status] || {
    className: "bg-muted text-muted-foreground border-border",
    icon: null,
  };

  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${config.className}`}
    >
      {config.icon}
      {status}
    </span>
  );
}

export function AppointmentsPage() {
  const [calendarView, setCalendarView] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [blockedDates, setBlockedDates] = useState<BlockedDateRange[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(BLOCKED_DATES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  // Modal Controls
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [viewingAppointment, setViewingAppointment] = useState<AppointmentItem | null>(null);

  // Booking Form State
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");
  const [patientSearchTerm, setPatientSearchTerm] = useState("");
  const [bookDate, setBookDate] = useState(new Date().toISOString().split("T")[0]);
  const [bookTimeSlot, setBookTimeSlot] = useState("10:00 AM");
  const [bookVisitType, setBookVisitType] = useState("Consultation / Check-up");
  const [bookNotes, setBookNotes] = useState("");

  // Block Dates Form State
  const [blockFromDate, setBlockFromDate] = useState(new Date().toISOString().split("T")[0]);
  const [blockToDate, setBlockToDate] = useState(new Date().toISOString().split("T")[0]);
  const [blockReason, setBlockReason] = useState("");

  // Search filter
  const [searchFilter, setSearchFilter] = useState("");

  const openBookModal = (prefillDate?: string, prefillSlot?: string) => {
    const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId;
    if (lockedId) setSelectedPatientId(lockedId);
    const today = new Date().toISOString().split("T")[0];
    setBookDate(prefillDate || today);
    setBookTimeSlot(prefillSlot || "10:00 AM");
    setBookVisitType("Consultation / Check-up");
    setBookNotes("");
    setIsBookModalOpen(true);
  };

  // Fetch live appointments and patients from Supabase Cloud on mount
  useEffect(() => {
    async function fetchAppointments() {
      try {
        const [cloudPts, cloudApps] = await Promise.all([
          syncPatientsFromCloud(),
          syncAppointmentsFromCloud(),
        ]);
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        setAppointments((cloudApps as any) || []);
      } catch (e) {
        console.error("Failed to sync appointments from cloud:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchAppointments();
  }, []);

  useEffect(() => {
    localStorage.setItem(BLOCKED_DATES_STORAGE_KEY, JSON.stringify(blockedDates));
  }, [blockedDates]);

  // Listen for direct module jump from Registration ("Book Appointment")
  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_appointment");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_appointment");
        openBookModal();
      }
    };

    handleTrigger();
    window.addEventListener("clinic_trigger_appointment_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_appointment_modal", handleTrigger);
  }, []);

  const activePatient: Patient | undefined = patients.find((p) => String(p.id) === String(selectedPatientId));

  // Check if a date is blocked
  const isDateBlocked = (dateStr: string) => {
    return blockedDates.some((b) => dateStr >= b.fromDate && dateStr <= b.toDate);
  };

  const handleConfirmAppointment = async () => {
    if (!selectedPatientId) {
      alert("Error: Strictly Don't allow booking appointment without completing Patient registration process with us.");
      return;
    }

    const todayStr = new Date().toISOString().split("T")[0];
    if (bookDate < todayStr) {
      alert("Error: Strictly Don't allow booking appointment in backdate at backtime.");
      return;
    }

    if (isDateBlocked(bookDate)) {
      alert("Notice: This date has been blocked by the clinic for appointments. Please choose another date.");
      return;
    }

    const pat = patients.find((p) => String(p.id) === String(selectedPatientId));
    if (!pat) {
      alert("Please register the patient first.");
      return;
    }

    const newApp: any = {
      id: `app_${Date.now()}`,
      patientId: pat.id,
      patientName: pat.name,
      registrationId: pat.registrationId,
      date: bookDate,
      timeSlot: bookTimeSlot,
      visitType: bookVisitType,
      notes: bookNotes,
      status: "Scheduled",
    };

    await upsertAppointmentToCloud(newApp);
    const updatedApps = await syncAppointmentsFromCloud();
    setAppointments((updatedApps as any) || []);

    setActivePatientId(pat.id);
    setIsBookModalOpen(false);
  };

  const handleBlockDates = () => {
    if (blockToDate < blockFromDate) {
      alert("'To Date' cannot be before 'From Date'.");
      return;
    }

    const newBlock: BlockedDateRange = {
      id: `blk_${Date.now()}`,
      fromDate: blockFromDate,
      toDate: blockToDate,
      reason: blockReason || "Doctor Unavailable / Clinic Closed",
    };

    setBlockedDates([...blockedDates, newBlock]);
    setIsBlockModalOpen(false);
    setBlockReason("");
  };

  const handleUnblockDate = (id: string) => {
    setBlockedDates(blockedDates.filter((b) => b.id !== id));
  };

  const handleCancelAppointment = async (id: string) => {
    const target = appointments.find((a) => a.id === id);
    if (!target) return;
    const updated: any = { ...target, status: "Cancelled" as const };
    await upsertAppointmentToCloud(updated);
    const updatedApps = await syncAppointmentsFromCloud();
    setAppointments((updatedApps as any) || []);
  };

  // Helper date generators for calendar views
  const getWeekDates = (baseDateStr: string) => {
    const base = new Date(baseDateStr);
    const day = base.getDay();
    const diff = base.getDate() - day + (day === 0 ? -6 : 1); // Monday start
    const monday = new Date(base.setDate(diff));

    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      week.push(d.toISOString().split("T")[0]);
    }
    return week;
  };

  const getMonthDays = (baseDateStr: string) => {
    const base = new Date(baseDateStr);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];
    const offset = firstDay === 0 ? 6 : firstDay - 1;

    for (let i = 0; i < offset; i++) {
      days.push({ dateStr: "", dayNum: 0, isCurrentMonth: false });
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${(month + 1).toString().padStart(2, "0")}-${d.toString().padStart(2, "0")}`;
      days.push({ dateStr, dayNum: d, isCurrentMonth: true });
    }
    return days;
  };

  const currentWeekDates = getWeekDates(selectedDate);
  const currentMonthDays = getMonthDays(selectedDate);

  const matchingPatients = patients.filter((p) => {
    const term = patientSearchTerm.toLowerCase();
    if (!term) return false;
    return (
      (p.name || "").toLowerCase().includes(term) ||
      (p.registrationId || "").toLowerCase().includes(term) ||
      (p.mobile || "").includes(term)
    );
  });

  const filteredAppointments = appointments.filter((app) => {
    if (!searchFilter.trim()) return true;
    const term = searchFilter.toLowerCase();
    return (
      app.patientName.toLowerCase().includes(term) ||
      app.registrationId.toLowerCase().includes(term) ||
      app.visitType.toLowerCase().includes(term) ||
      app.date.includes(term)
    );
  });

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <CalendarDays className="size-5 text-primary" />
            Appointments & Schedule Manager
          </h1>
          <p className="text-xs text-muted-foreground">
            Calendar schedules, live cloud slot bookings, backdating protection, and block/unblock dates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsBlockModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-bold text-destructive hover:bg-destructive/10 transition cursor-pointer shadow-2xs backdrop-blur-md"
          >
            <Ban className="size-3.5" />
            Block Appointments
          </button>
          <button
            onClick={() => openBookModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="size-4" />
            Book Appointment
          </button>
        </div>
      </div>

      {/* Calendar View Selector & Date Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card/70 backdrop-blur-md p-3 rounded-2xl border border-border/60 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-border/80 p-0.5 bg-background/80 shadow-2xs">
            {(["daily", "weekly", "monthly"] as const).map((view) => (
              <button
                key={view}
                onClick={() => setCalendarView(view)}
                className={`rounded-lg px-3 py-1.5 font-bold capitalize transition cursor-pointer ${
                  calendarView === view
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {view}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl border border-border bg-background/80 px-3 py-1.5 text-xs font-mono outline-none focus:border-primary shadow-2xs"
          />
        </div>

        {/* Global Search Bar */}
        <div className="flex items-center gap-2 rounded-xl border border-border bg-background/80 px-3 py-1.5 w-full sm:w-80 shadow-2xs">
          <Search className="size-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by patient name, reg ID, date..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
          />
          {searchFilter && (
            <button onClick={() => setSearchFilter("")} className="text-muted-foreground cursor-pointer">
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Blocked Dates Notification with UNBLOCK PROVISION */}
      {blockedDates.length > 0 && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 backdrop-blur-md p-3 space-y-2 shadow-2xs">
          <span className="font-bold text-destructive flex items-center gap-1.5 text-xs">
            <Ban className="size-4" />
            Active Blocked Dates (Click Unblock to remove):
          </span>
          <div className="flex flex-wrap gap-2">
            {blockedDates.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-2 rounded-xl bg-background/80 border border-destructive/40 px-2.5 py-1 text-xs shadow-2xs"
              >
                <span className="font-mono text-destructive font-semibold">
                  {b.fromDate} to {b.toDate}
                </span>
                <span className="text-muted-foreground">({b.reason})</span>
                <button
                  onClick={() => handleUnblockDate(b.id)}
                  title="Unblock this date range"
                  className="rounded p-0.5 text-destructive hover:bg-destructive/10 font-bold ml-1 cursor-pointer"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CALENDAR VIEW DISPLAY */}
      {loading ? (
        <div className="p-12 text-center text-muted-foreground bg-card/40 rounded-2xl backdrop-blur-md">
          Syncing appointments from cloud...
        </div>
      ) : (
        <>
          {calendarView === "daily" && (
            <div className="rounded-2xl border border-border/60 bg-card/70 backdrop-blur-md p-4 space-y-3 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between border-b border-border/50 pb-2">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Daily Schedule: {selectedDate}
                  </h2>
                  <p className="text-[10px] text-muted-foreground">
                    30-minute intervals schedule for the day
                  </p>
                </div>
                {isDateBlocked(selectedDate) && (
                  <span className="rounded-lg bg-destructive/10 px-2.5 py-1 text-[11px] font-bold text-destructive border border-destructive/20">
                    Date is Blocked
                  </span>
                )}
              </div>

              <div className="divide-y divide-border/40 max-h-[60vh] overflow-y-auto">
                {TIME_SLOTS_30MIN.map((slot) => {
                  const appForSlot = filteredAppointments.find(
                    (a) => a.date === selectedDate && a.timeSlot === slot && a.status !== "Cancelled"
                  );

                  return (
                    <div key={slot} className="flex items-center py-2.5 gap-4 hover:bg-muted/30 px-2 rounded-xl transition-colors">
                      <span className="font-mono font-bold text-muted-foreground w-20 shrink-0">
                        {slot}
                      </span>

                      {appForSlot ? (
                        <div className="flex-1 flex items-center justify-between bg-card/90 border border-border/80 rounded-xl p-3 shadow-2xs backdrop-blur-xs">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-foreground text-xs">{appForSlot.patientName}</p>
                              <StatusBadge status={appForSlot.status} />
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {appForSlot.registrationId} · {appForSlot.visitType}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setViewingAppointment(appForSlot)}
                              className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
                            >
                              <Eye className="size-3.5" />
                            </button>
                            <button
                              onClick={() => handleCancelAppointment(appForSlot.id)}
                              className="rounded-lg p-1.5 text-destructive hover:bg-destructive/10 transition cursor-pointer"
                            >
                              <Ban className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          disabled={isDateBlocked(selectedDate)}
                          onClick={() => openBookModal(selectedDate, slot)}
                          className="flex-1 border border-dashed border-border/80 bg-background/30 rounded-xl p-2 text-left text-muted-foreground hover:border-primary hover:text-primary transition disabled:opacity-50 cursor-pointer backdrop-blur-2xs"
                        >
                          + Book Slot
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {calendarView === "weekly" && (
            <div className="rounded-2xl border border-border/60 bg-card/70 backdrop-blur-md p-4 space-y-3 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between border-b border-border/50 pb-2">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Weekly Schedule ({currentWeekDates[0]} to {currentWeekDates[6]})
                  </h2>
                  <p className="text-[10px] text-muted-foreground">
                    Click any slot or day to reserve an appointment
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {currentWeekDates.map((dateStr) => {
                  const d = new Date(dateStr);
                  const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
                  const dayNum = d.getDate();
                  const isToday = dateStr === new Date().toISOString().split("T")[0];
                  const blocked = isDateBlocked(dateStr);
                  const dayApps = filteredAppointments.filter(
                    (a) => a.date === dateStr && a.status !== "Cancelled"
                  );

                  return (
                    <div
                      key={dateStr}
                      className={`rounded-2xl border p-2 flex flex-col min-h-[220px] transition-all backdrop-blur-xs shadow-2xs ${
                        isToday
                          ? "border-primary/50 bg-primary/10"
                          : blocked
                          ? "border-destructive/40 bg-destructive/5"
                          : "border-border/60 bg-background/50 hover:bg-background/80"
                      }`}
                    >
                      <div className="flex items-center justify-between pb-1.5 border-b border-border/40">
                        <span className="font-bold text-[11px]">{dayName}</span>
                        <span className="font-mono font-bold text-xs">{dayNum}</span>
                      </div>

                      {blocked ? (
                        <div className="flex-1 flex items-center justify-center p-2 text-center text-destructive text-[10px] font-semibold">
                          Blocked
                        </div>
                      ) : (
                        <div className="flex-1 space-y-1.5 pt-1.5 overflow-y-auto max-h-48">
                          {dayApps.map((app) => (
                            <div
                              key={app.id}
                              onClick={() => setViewingAppointment(app)}
                              className="rounded-xl bg-card/90 border border-border/80 p-2 cursor-pointer hover:border-primary/50 transition shadow-2xs space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <p className="font-bold text-[10px] text-foreground truncate">
                                  {(app.patientName || "Patient").split(" ")[0]}
                                </p>
                                <StatusBadge status={app.status} />
                              </div>
                              <p className="text-[9px] font-mono text-muted-foreground">
                                {app.timeSlot}
                              </p>
                            </div>
                          ))}

                          <button
                            onClick={() => openBookModal(dateStr)}
                            className="w-full text-center text-[10px] text-muted-foreground hover:text-primary py-1 border border-dashed border-border/80 rounded-xl mt-1 cursor-pointer transition backdrop-blur-2xs"
                          >
                            + Book
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {calendarView === "monthly" && (
            <div className="rounded-2xl border border-border/60 bg-card/70 backdrop-blur-md p-4 space-y-3 shadow-sm hover:shadow-md transition-all">
              <div className="border-b border-border/50 pb-2">
                <h2 className="text-sm font-bold text-foreground">
                  Monthly Calendar: {selectedDate.substring(0, 7)}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Overview of all patient visits across the month
                </p>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] text-muted-foreground uppercase py-1">
                <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {currentMonthDays.map((cell, idx) => {
                  if (!cell.isCurrentMonth) {
                    return <div key={idx} className="h-20 bg-muted/10 rounded-xl" />;
                  }

                  const blocked = isDateBlocked(cell.dateStr);
                  const dayApps = filteredAppointments.filter(
                    (a) => a.date === cell.dateStr && a.status !== "Cancelled"
                  );
                  const isToday = cell.dateStr === new Date().toISOString().split("T")[0];

                  return (
                    <div
                      key={cell.dateStr}
                      onClick={() => openBookModal(cell.dateStr)}
                      className={`h-20 p-1.5 rounded-xl border flex flex-col justify-between cursor-pointer transition shadow-2xs backdrop-blur-xs ${
                        isToday
                          ? "border-primary/50 bg-primary/10"
                          : blocked
                          ? "border-destructive/30 bg-destructive/5"
                          : "border-border/60 bg-background/50 hover:border-primary/50 hover:bg-background/80"
                      }`}
                    >
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="font-mono font-bold">{cell.dayNum}</span>
                        {blocked && <span className="text-[9px] text-destructive font-bold">Blocked</span>}
                      </div>

                      <div className="overflow-hidden space-y-1">
                        {dayApps.slice(0, 2).map((a) => (
                          <div
                            key={a.id}
                            className="rounded-lg bg-card/90 border border-border/80 px-1.5 py-0.5 text-[9px] truncate font-semibold text-foreground flex items-center justify-between"
                          >
                            <span className="truncate">{a.timeSlot} {(a.patientName || "Patient").split(" ")[0]}</span>
                          </div>
                        ))}
                        {dayApps.length > 2 && (
                          <span className="text-[9px] text-muted-foreground font-mono pl-0.5">
                            +{dayApps.length - 2} more
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Book Appointment Modal */}
      {isBookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3">
          <div className="w-full max-w-lg rounded-2xl bg-card p-5 shadow-xl border border-border/80 space-y-4 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <CalendarDays className="size-4 text-primary" />
                Book Appointment (Registered Patients Only)
              </h2>
              <button onClick={() => setIsBookModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block font-semibold">
                Patient Name & Unique Registration ID *
              </label>

              {activePatient ? (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex items-center justify-between shadow-2xs">
                  <div>
                    <p className="font-bold text-sm text-primary">{activePatient.name}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      Reg ID: {activePatient.registrationId} · {activePatient.mobile}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPatientId("")}
                    className="text-[10px] text-muted-foreground underline cursor-pointer hover:text-foreground"
                  >
                    Change Patient
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 shadow-2xs">
                    <Search className="size-3.5 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search existing registered patient by name, mobile, or ID..."
                      value={patientSearchTerm}
                      onChange={(e) => setPatientSearchTerm(e.target.value)}
                      className="w-full bg-transparent text-xs outline-none"
                    />
                  </div>

                  {matchingPatients.length > 0 && (
                    <div className="max-h-36 overflow-y-auto rounded-xl border border-border bg-background p-1 space-y-1 shadow-2xs">
                      {matchingPatients.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setSelectedPatientId(p.id);
                            setActivePatientId(p.id);
                            setPatientSearchTerm("");
                          }}
                          className="flex items-center justify-between p-2 rounded-lg hover:bg-muted cursor-pointer"
                        >
                          <div>
                            <p className="font-semibold text-foreground">{p.name}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              {p.registrationId} · {p.mobile}
                            </p>
                          </div>
                          <span className="rounded-lg bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                            Select
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {patientSearchTerm && matchingPatients.length === 0 && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-600 dark:text-amber-400">
                      Patient not found! Please complete registration first in the Registration panel.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Date *</label>
                <input
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={bookDate}
                  onChange={(e) => setBookDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary shadow-2xs"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Time Slot (30-min intervals) *</label>
                <select
                  value={bookTimeSlot}
                  onChange={(e) => setBookTimeSlot(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono outline-none focus:border-primary shadow-2xs"
                >
                  {TIME_SLOTS_30MIN.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Visit Type</label>
              <select
                value={bookVisitType}
                onChange={(e) => setBookVisitType(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary shadow-2xs"
              >
                {VISIT_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">Clinical Notes / Reason for Visit</label>
              <input
                type="text"
                placeholder="Optional notes..."
                value={bookNotes}
                onChange={(e) => setBookNotes(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary shadow-2xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setIsBookModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-muted-foreground hover:bg-muted cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAppointment}
                className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer transition"
              >
                Confirm Appointment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Block Appointments Modal */}
      {isBlockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-xl border border-border/80 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-bold text-destructive flex items-center gap-2">
                <Ban className="size-4" />
                Block Clinic Appointment Dates
              </h2>
              <button onClick={() => setIsBlockModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <p className="text-muted-foreground">
              Block appointments for a single day or date range (From – To). Patients will not be booked on these dates.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">From Date</label>
                <input
                  type="date"
                  value={blockFromDate}
                  onChange={(e) => setBlockFromDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-destructive shadow-2xs"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">To Date</label>
                <input
                  type="date"
                  value={blockToDate}
                  onChange={(e) => setBlockToDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-destructive shadow-2xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Reason for Blocking</label>
              <input
                type="text"
                placeholder="e.g. Conference, Clinic Renovation, Holiday..."
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-destructive shadow-2xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setIsBlockModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-muted-foreground hover:bg-muted cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBlockDates}
                className="rounded-xl bg-destructive px-4 py-2 font-bold text-destructive-foreground hover:opacity-90 cursor-pointer transition"
              >
                Confirm Block Dates
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Appointment Details Modal */}
      {viewingAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-xl border border-border/80 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="font-bold text-sm text-foreground">Appointment Details</h3>
              <button onClick={() => setViewingAppointment(null)} className="text-muted-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status:</span>
                <StatusBadge status={viewingAppointment.status} />
              </div>
              <p><span className="text-muted-foreground">Patient:</span> <strong>{viewingAppointment.patientName}</strong></p>
              <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{viewingAppointment.registrationId}</span></p>
              <p><span className="text-muted-foreground">Date:</span> <strong>{viewingAppointment.date}</strong></p>
              <p><span className="text-muted-foreground">Time Slot:</span> <span className="font-mono font-bold">{viewingAppointment.timeSlot}</span></p>
              <p><span className="text-muted-foreground">Visit Type:</span> <span>{viewingAppointment.visitType}</span></p>
              {viewingAppointment.notes && (
                <p><span className="text-muted-foreground">Notes:</span> <span>{viewingAppointment.notes}</span></p>
              )}
            </div>
            <div className="flex justify-end pt-2 border-t border-border/50">
              <button
                onClick={() => setViewingAppointment(null)}
                className="rounded-xl border border-border px-4 py-1.5 text-muted-foreground hover:bg-muted cursor-pointer transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}