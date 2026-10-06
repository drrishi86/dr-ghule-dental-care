import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Share2,
  CheckCircle,
  Clock,
  FileText,
  Stethoscope,
  IndianRupee,
  Users,
  Calendar,
  AlertCircle,
  Layers,
  UserPlus,
  Receipt,
  UserCheck,
  UserX,
  Hourglass,
  ArrowUpRight,
  Sparkles,
  Truck,
  TimerReset,
  Trash2,
} from "lucide-react";
import {
  syncPatientsFromCloud,
  syncAppointmentsFromCloud,
  syncBillsFromCloud,
  syncReceiptsFromCloud,
  syncLabOrdersFromCloud,
  upsertAppointmentToCloud,
  upsertPatientToCloud,
  setActivePatientId,
  getLocalPatients,
  Patient,
  AppointmentRecord,
  BillRecord,
  LabOrderRecord,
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

const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const LAB_ORDERS_KEY = "clinic_lab_orders_data";

function parseClinicDate(rawDate?: string, fallbackIso?: string): Date | null {
  if (fallbackIso) {
    const dIso = new Date(fallbackIso);
    if (!isNaN(dIso.getTime())) return dIso;
  }
  if (!rawDate) return null;
  const trimmed = String(rawDate).trim();

  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    return new Date(year, month, day);
  }

  const ymdMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    return new Date(year, month, day);
  }

  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export function DashboardView() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [bills, setBills] = useState<BillRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(BILLS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [receipts, setReceipts] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(RECEIPTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [labOrders, setLabOrders] = useState<LabOrderRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(LAB_ORDERS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);
  const user = getCurrentUserSession();

  const [activeDashboardTab, setActiveDashboardTab] = useState<
    "todayAndCollection" | "followUps" | "dues" | "watchlist" | "all"
  >("todayAndCollection");

  const [collectionPeriod, setCollectionPeriod] = useState<"daily" | "weekly" | "monthly">("daily");

  const todayObj = new Date();
  const todayStr = todayObj.toISOString().slice(0, 10);
  
  const tomorrowObj = new Date(todayObj);
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrowStr = tomorrowObj.toISOString().slice(0, 10);

  const [calMonth, setCalMonth] = useState(todayObj.getMonth());
  const [calYear, setCalYear] = useState(todayObj.getFullYear());
  const [selectedFollowUpDate, setSelectedFollowUpDate] = useState<string>(todayStr);
  const [followUpFilterMode, setFollowUpFilterMode] = useState<
    "upcoming" | "missed" | "grace" | "visited" | "selected"
  >("upcoming");

  const isReceptionist = user.role === "receptionist";

  // Re-fetch logic trigger function
  const fetchDashboardData = async () => {
    try {
      const [pts, appts, cloudBills, cloudReceipts, cloudLabs] = await Promise.all([
        syncPatientsFromCloud(),
        syncAppointmentsFromCloud(),
        syncBillsFromCloud(),
        syncReceiptsFromCloud(),
        syncLabOrdersFromCloud().catch(() => []),
      ]);
      if (pts && pts.length > 0) setPatients(pts);
      setAppointments(appts || []);
      if (cloudBills && cloudBills.length > 0) setBills(cloudBills);
      if (cloudReceipts && cloudReceipts.length > 0) setReceipts(cloudReceipts);
      if (cloudLabs && cloudLabs.length > 0) setLabOrders(cloudLabs);
    } catch (e) {
      console.error("Dashboard data load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    window.addEventListener("clinic_appointments_changed", fetchDashboardData);
    return () => window.removeEventListener("clinic_appointments_changed", fetchDashboardData);
  }, []);

  const todayDateFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const todayAppointments = useMemo(() => {
    return appointments.filter((a) => a.date === todayStr && a.status !== "Cancelled");
  }, [appointments, todayStr]);

  const totalPatients = patients.length;

  const patientsWithDues = patients.filter(
    (p) => Number(p.outstandingBalance || 0) > 0
  );
  const totalOutstandingDuesAmount = patientsWithDues.reduce(
    (sum, p) => sum + (Number(p.outstandingBalance) || 0),
    0
  );
  const totalAllTimeCollections = patients.reduce(
    (sum, p) => sum + (Number(p.totalPaid) || 0),
    0
  );

  // Dental Lab Alerts Calculation
  const pendingLabOrders = labOrders.filter((o) => o.status !== "Completed");
  const overdueLabOrders = pendingLabOrders.filter((o) => o.expectedDate <= todayStr);
  const tomorrowLabOrders = pendingLabOrders.filter((o) => o.expectedDate === tomorrowStr);

  const isDateWithinSelectedPeriod = (d: Date | null): boolean => {
    if (!d) return false;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const targetDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

    if (collectionPeriod === "daily") {
      return targetDay.getTime() === startOfToday.getTime();
    }

    if (collectionPeriod === "weekly") {
      const dayOfWeek = startOfToday.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const startOfWeek = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() + diffToMonday);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      return targetDay >= startOfWeek && targetDay <= endOfWeek;
    }

    return (
      targetDay.getMonth() === startOfToday.getMonth() &&
      targetDay.getFullYear() === startOfToday.getFullYear()
    );
  };

  const collectionStats = (() => {
    let consultationCollected = 0;
    let iopaCollected = 0;
    let treatmentCollected = 0;

    patients.forEach((p) => {
      const patId = String(p.id);
      const patBill = bills.find((b) => String(b.patientId) === patId);

      const isComp = Boolean((p as any).isComplimentary);
      const consultCharge = isComp
        ? 0
        : Number(patBill?.consultationFee ?? (p as any).consultationFee ?? 200);
      const iopaCharge = isComp
        ? 0
        : Number(patBill?.iopaFee ?? (p as any).iopaCharges ?? 0);

      const patReceipts = receipts
        .filter((r) => String(r.patientId || r.patient_id) === patId)
        .sort((a, b) => {
          const dA = parseClinicDate(a.date, a.isoDate || a.created_at)?.getTime() || 0;
          const dB = parseClinicDate(b.date, b.isoDate || b.created_at)?.getTime() || 0;
          return dA - dB;
        });

      if (patReceipts.length > 0) {
        let remConsult = consultCharge;
        let remIopa = iopaCharge;

        patReceipts.forEach((rec) => {
          const amt = Number(rec.amount) || 0;
          if (amt <= 0) return;

          const recDate = parseClinicDate(
            rec.date,
            rec.isoDate || rec.created_at || p.createdAt
          );
          const inPeriod = isDateWithinSelectedPeriod(recDate);

          const cAlloc = Math.min(amt, remConsult);
          remConsult = Math.max(0, remConsult - cAlloc);
          const remAfterConsult = amt - cAlloc;

          const iAlloc = Math.min(remAfterConsult, remIopa);
          remIopa = Math.max(0, remIopa - iAlloc);
          const tAlloc = Math.max(0, remAfterConsult - iAlloc);

          if (inPeriod) {
            consultationCollected += cAlloc;
            iopaCollected += iAlloc;
            treatmentCollected += tAlloc;
          }
        });
      } else {
        const totalPaid = Number(p.totalPaid) || 0;
        if (totalPaid > 0) {
          const regDate = parseClinicDate(p.createdAt, p.createdAt);
          if (isDateWithinSelectedPeriod(regDate)) {
            const cAlloc = Math.min(totalPaid, consultCharge);
            const remAfterConsult = totalPaid - cAlloc;
            const iAlloc = Math.min(remAfterConsult, iopaCharge);
            const tAlloc = Math.max(0, remAfterConsult - iAlloc);

            consultationCollected += cAlloc;
            iopaCollected += iAlloc;
            treatmentCollected += tAlloc;
          }
        }
      }
    });

    const totalPeriodCollected =
      consultationCollected + iopaCollected + treatmentCollected;

    return {
      consultationCollected,
      iopaCollected,
      treatmentCollected,
      totalPeriodCollected,
    };
  })();

  const treatmentPendingWatchlist = patients
    .filter(
      (p) => Number(p.clinicalExamCount || 0) > 0 || Number(p.outstandingBalance || 0) > 0
    )
    .slice(0, 8);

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
        const isVisited = (p as any).followUpStatus === "Completed" || (p as any).followUpVisited === true;
        fromPatients.push({
          id: `pat_fu_${p.id}_${fDate}`,
          patientId: p.id,
          patientName: p.name,
          registrationId: p.registrationId,
          date: fDate,
          timeSlot: "10:30 AM",
          visitType: "Follow-Up",
          status: isVisited ? "Completed" : "Scheduled",
          notes: (p as any).followUpNotes || "Scheduled patient follow-up",
        });
      }
    });

    return [...fromAppointments, ...fromPatients].sort((a, b) =>
      (a.date || "").localeCompare(b.date || "")
    );
  })();

  const isFollowUpVisited = (item: AppointmentRecord) => {
    return item.status === "Completed";
  };

  const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const nowMs = new Date(todayStr).getTime();

  const isFollowUpMissed = (item: AppointmentRecord) => {
    if (isFollowUpVisited(item) || !item.date) return false;
    const targetMs = new Date(item.date).getTime();
    return nowMs > targetMs + ONE_WEEK_MS;
  };

  const isFollowUpInGrace = (item: AppointmentRecord) => {
    if (isFollowUpVisited(item) || !item.date) return false;
    const targetMs = new Date(item.date).getTime();
    return nowMs > targetMs && nowMs <= targetMs + ONE_WEEK_MS;
  };

  const upcomingFollowUps = allFollowUps.filter((f) => f.date && f.date >= todayStr && !isFollowUpVisited(f));
  const missedFollowUps = allFollowUps.filter((f) => isFollowUpMissed(f));
  const graceFollowUps = allFollowUps.filter((f) => isFollowUpInGrace(f));
  const visitedFollowUps = allFollowUps.filter((f) => isFollowUpVisited(f));

  const followUpCountByDate = allFollowUps.reduce((acc, item) => {
    if (item.date) {
      acc[item.date] = (acc[item.date] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  const displayedFollowUps = (() => {
    if (followUpFilterMode === "selected") {
      return allFollowUps.filter((f) => f.date === selectedFollowUpDate);
    }
    if (followUpFilterMode === "missed") {
      return missedFollowUps;
    }
    if (followUpFilterMode === "grace") {
      return graceFollowUps;
    }
    if (followUpFilterMode === "visited") {
      return visitedFollowUps;
    }
    return [...missedFollowUps, ...graceFollowUps, ...upcomingFollowUps];
  })();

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

  const handleToggleFollowUpVisited = async (appt: AppointmentRecord) => {
    const newStatus = appt.status === "Completed" ? "Scheduled" : "Completed";

    const updatedAppt: AppointmentRecord = {
      ...appt,
      status: newStatus,
    };
    await upsertAppointmentToCloud(updatedAppt);

    const matchedPat = patients.find((p) => String(p.id) === String(appt.patientId));
    if (matchedPat) {
      const updatedPat: any = {
        ...matchedPat,
        followUpStatus: newStatus,
        followUpVisited: newStatus === "Completed",
      };
      await upsertPatientToCloud(updatedPat);
    }

    fetchDashboardData();
  };

  const handleShareFollowUpWhatsApp = (appt: AppointmentRecord) => {
    const matchedPat = patients.find((p) => String(p.id) === String(appt.patientId));
    const cleanPhone = (matchedPat?.mobile || "").replace(/\D/g, "");
    const missed = isFollowUpMissed(appt);

    const msg = missed
      ? `*Dr. Ghule Dental Care & Root Canal Centre*\n\nDear *${appt.patientName}* (Reg ID: ${appt.registrationId || "—"}),\nWe noticed that your scheduled dental review on *${appt.date}* was missed.\n📝 *Purpose:* ${appt.notes || "Dental follow-up"}\n\nRegular checkups ensure the longevity of your dental treatment. Please contact us at 9067801333 to reschedule.\n📍 *Clinic:* Shop No. 20, 1st Floor, Varad Height, Tathagat Chowk, Ambajogai.`
      : `*Dr. Ghule Dental Care & Root Canal Centre*\n\nDear *${appt.patientName}* (Reg ID: ${appt.registrationId || "—"}),\nThis is a gentle reminder for your scheduled dental follow-up:\n📅 *Date:* ${appt.date}\n⏰ *Time:* ${appt.timeSlot || "10:30 AM"}\n📝 *Follow-Up Note:* ${appt.notes || "Post-treatment evaluation"}\n\n📍 *Address:* Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai.\n📞 *Contact:* 9067801333`;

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

  // CHECK-IN HANDLER
  const handleCheckInPatient = async (appt: AppointmentRecord) => {
    const now = new Date();
    const checkInTime = now.toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit' });
    
    const updatedAppt: any = {
      ...appt,
      checkInTime, // Storing locally inside the record
      status: "Confirmed",
    };
    
    // Optimistic Update
    setAppointments(appointments.map(a => a.id === appt.id ? updatedAppt : a));

    // Persist
    await upsertAppointmentToCloud(updatedAppt);
    fetchDashboardData();
  };

  // CANCEL APPOINTMENT HANDLER
  const handleCancelAppointment = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this appointment?")) return;
    const target = appointments.find((a) => a.id === id);
    if (!target) return;
    
    const updatedApp: any = { ...target, status: "Cancelled" as const };
    
    setAppointments(appointments.map(a => a.id === id ? updatedApp : a));
    await upsertAppointmentToCloud(updatedApp);
    fetchDashboardData();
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

  const periodLabels: Record<"daily" | "weekly" | "monthly", string> = {
    daily: "Today's Collection",
    weekly: "This Week's Collection",
    monthly: `This Month's Collection (${MONTH_NAMES[todayObj.getMonth()]})`,
  };

  const getPercentage = (part: number, total: number) => {
    if (!total || total <= 0) return 0;
    return Math.round((part / total) * 100);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* 1. TOP EXECUTIVE HEADER & QUICK ACTIONS BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <span className="size-2 rounded-full bg-blue-600 animate-ping" />
            Dr. Ghule Dental Care & Root Canal Centre
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Welcome back, {user.name}</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Practice Overview & Clinical Surveillance for <span className="font-semibold text-slate-700">{todayDateFormatted}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            to="/registration"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <UserPlus className="size-3.5" />
            <span>Register Patient</span>
          </Link>

          <Link
            to="/appointments"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl shadow-xs hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Calendar className="size-3.5 text-blue-600" />
            <span>Book Slot</span>
          </Link>

          <Link
            to="/billing"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl shadow-xs hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Receipt className="size-3.5 text-emerald-600" />
            <span>New Bill</span>
          </Link>
        </div>
      </div>

      {/* DASHBOARD ALERTS: LAB TRACKER */}
      {(overdueLabOrders.length > 0 || tomorrowLabOrders.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-1">
          {overdueLabOrders.length > 0 && (
            <div
              onClick={() => {
                navigate({ to: "/workdone" });
              }}
              className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-white p-4 shadow-xs flex items-start gap-3 cursor-pointer hover:shadow-md transition-shadow"
            >
              <div className="p-2.5 bg-rose-100 text-rose-700 rounded-xl shadow-2xs shrink-0">
                <AlertCircle className="size-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-extrabold text-rose-900">Overdue Lab Deliveries ({overdueLabOrders.length})</h3>
                <p className="text-[11px] font-medium text-rose-700 mt-0.5">Cases expected today or earlier that are not yet marked completed.</p>
                <div className="mt-2 space-y-1.5 max-h-24 overflow-y-auto pr-1">
                  {overdueLabOrders.map((order) => (
                    <div key={order.id} className="text-[10px] font-bold text-slate-800 bg-white border border-rose-100 px-2 py-1.5 rounded-lg shadow-2xs flex justify-between items-center gap-2">
                      <span className="truncate">{order.patientName} — {order.prosthesisType}</span>
                      <span className="text-rose-600 font-mono shrink-0">Due: {order.expectedDate}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tomorrowLabOrders.length > 0 && (
            <div
              onClick={() => {
                navigate({ to: "/workdone" });
              }}
              className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-white p-4 shadow-xs flex items-start gap-3 cursor-pointer hover:shadow-md transition-shadow"
            >
              <div className="p-2.5 bg-indigo-100 text-indigo-700 rounded-xl shadow-2xs shrink-0">
                <Truck className="size-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-extrabold text-indigo-900">Tomorrow's Expected Lab Cases ({tomorrowLabOrders.length})</h3>
                <p className="text-[11px] font-medium text-indigo-700 mt-0.5">Prosthesis deliveries expected for tomorrow's appointments.</p>
                <div className="mt-2 space-y-1.5 max-h-24 overflow-y-auto pr-1">
                  {tomorrowLabOrders.map((order) => (
                    <div key={order.id} className="text-[10px] font-bold text-slate-800 bg-white border border-indigo-100 px-2 py-1.5 rounded-lg shadow-2xs flex justify-between items-center gap-2">
                      <span className="truncate">{order.patientName} — {order.prosthesisType}</span>
                      <span className="text-indigo-600 font-mono shrink-0">Lab: {order.labName}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. COLORFUL & INTERACTIVE EXECUTIVE KPI SUMMARY STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Patients (Sky Blue Gradient) */}
        <div
          onClick={() => navigate({ to: "/registration" })}
          className="group relative bg-gradient-to-br from-white via-sky-50/30 to-blue-50/40 p-5 rounded-2xl border border-sky-100 hover:border-sky-300 border-t-4 border-t-blue-500 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col justify-between"
          title="Click to open Patient Directory"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 group-hover:text-blue-700 transition-colors">
              Total Patients
            </span>
            <span className="p-2 bg-blue-100/70 text-blue-600 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition-all shadow-xs">
              <Users className="size-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight">
              {loading ? "..." : totalPatients}
            </div>
            <p className="text-[11px] text-blue-600 font-semibold mt-1 flex items-center gap-1 group-hover:gap-1.5 transition-all">
              <span>Active in clinic directory</span>
              <ArrowUpRight className="size-3" />
            </p>
          </div>
        </div>

        {/* Card 2: Today's Schedule (Emerald Mint Gradient) */}
        <div
          onClick={() => setActiveDashboardTab("todayAndCollection")}
          className="group relative bg-gradient-to-br from-white via-emerald-50/30 to-teal-50/40 p-5 rounded-2xl border border-emerald-100 hover:border-emerald-300 border-t-4 border-t-emerald-500 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col justify-between"
          title="Click to view Today's Schedule"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 group-hover:text-emerald-700 transition-colors">
              Today's Schedule
            </span>
            <span className="p-2 bg-emerald-100/70 text-emerald-600 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-xs">
              <Calendar className="size-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight">
              {loading ? "..." : todayAppointments.length}
            </div>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1 group-hover:gap-1.5 transition-all">
              <span>Appointment(s) booked today</span>
              <ArrowUpRight className="size-3" />
            </p>
          </div>
        </div>

        {/* Card 3: Scheduled Follow-Ups (Violet Indigo Gradient) */}
        <div
          onClick={() => setActiveDashboardTab("followUps")}
          className="group relative bg-gradient-to-br from-white via-indigo-50/30 to-purple-50/40 p-5 rounded-2xl border border-indigo-100 hover:border-indigo-300 border-t-4 border-t-indigo-500 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col justify-between"
          title="Click to open Follow-Up Calendar & Notes"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 group-hover:text-indigo-700 transition-colors">
              Follow-Up Surveillance
            </span>
            <span className="p-2 bg-indigo-100/70 text-indigo-600 rounded-xl group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-xs">
              <CalendarCheck className="size-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-indigo-600 font-mono tracking-tight">
                {loading ? "..." : upcomingFollowUps.length}
              </span>
              <span className="text-xs text-slate-500 font-medium">Upcoming</span>
            </div>
            <div className="flex items-center gap-1.5 mt-1.5 text-[10px] font-bold flex-wrap">
              {missedFollowUps.length > 0 && (
                <span className="text-red-700 bg-red-100/80 px-2 py-0.5 rounded-md border border-red-200 font-black animate-pulse">
                  {missedFollowUps.length} Missed (&gt;7d)
                </span>
              )}
              {graceFollowUps.length > 0 && (
                <span className="text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-md border border-amber-200">
                  {graceFollowUps.length} Grace (≤7d)
                </span>
              )}
              {visitedFollowUps.length > 0 && (
                <span className="text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-md border border-emerald-200">
                  {visitedFollowUps.length} Visited
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card 4: Outstanding Patient Dues (Warm Amber Gradient) */}
        <div
          onClick={() => setActiveDashboardTab("dues")}
          className="group relative bg-gradient-to-br from-white via-amber-50/30 to-orange-50/40 p-5 rounded-2xl border border-amber-100 hover:border-amber-300 border-t-4 border-t-amber-500 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col justify-between"
          title="Click to view Outstanding Patient Dues"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 group-hover:text-amber-700 transition-colors">
              Outstanding Dues
            </span>
            <span className="p-2 bg-amber-100/70 text-amber-600 rounded-xl group-hover:bg-amber-600 group-hover:text-white transition-all shadow-xs">
              <AlertCircle className="size-4" />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-extrabold text-amber-600 font-mono tracking-tight">
              ₹{loading ? "..." : totalOutstandingDuesAmount.toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-amber-700 font-semibold mt-1 flex items-center gap-1 group-hover:gap-1.5 transition-all">
              <span>{patientsWithDues.length} patient(s) with balance</span>
              <ArrowUpRight className="size-3" />
            </p>
          </div>
        </div>
      </div>

      {/* 3. ORGANIZED DASHBOARD NAVIGATION TABS */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveDashboardTab("todayAndCollection")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer ${
              activeDashboardTab === "todayAndCollection"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Calendar className="size-3.5" />
            {isReceptionist
              ? `1. Today's Schedule (${todayAppointments.length})`
              : "1. Today's Schedule & Clinic Collection"}
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab("followUps")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer ${
              activeDashboardTab === "followUps"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <CalendarCheck className="size-3.5" />
            <span>2. Follow-Up Calendar & Notes ({allFollowUps.length})</span>
            {missedFollowUps.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-red-500 text-white animate-pulse">
                {missedFollowUps.length} Missed
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab("dues")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer ${
              activeDashboardTab === "dues"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <AlertCircle className="size-3.5" />
            3. Outstanding Patient Dues ({patientsWithDues.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab("watchlist")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer ${
              activeDashboardTab === "watchlist"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Stethoscope className="size-3.5" />
            4. Treatment Watchlist ({treatmentPendingWatchlist.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveDashboardTab("all")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[11px] font-bold border transition-all cursor-pointer ${
            activeDashboardTab === "all"
              ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
              : "border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          <Layers className="size-3.5" />
          Show All on One Page
        </button>
      </div>

      {/* =====================================================================================
          TAB 1: TODAY'S SCHEDULE & CLINIC COLLECTION SUMMARY
         ===================================================================================== */}
      {(activeDashboardTab === "todayAndCollection" || activeDashboardTab === "all") && (
        <div className={`grid gap-5 ${isReceptionist ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"}`}>
          {/* Left Card: Today's Appointments Schedule */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors">
            <div>
              <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/40">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shadow-2xs">
                      <Calendar className="size-4" />
                    </span>
                    Today's Schedule ({todayAppointments.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Consultations and dental procedures booked for today.
                  </p>
                </div>
                <Link
                  to="/appointments"
                  className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 group"
                >
                  <span>Open Calendar</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                </Link>
              </div>

              <div className="divide-y divide-slate-100 max-h-[400px] overflow-y-auto">
                {todayAppointments.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <div className="mx-auto size-12 rounded-2xl bg-blue-50 text-blue-400 flex items-center justify-center">
                      <Calendar className="size-6" />
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-700">
                      No appointments scheduled for today.
                    </p>
                    <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                      Click &quot;Book Slot&quot; at the top right to schedule a patient consultation.
                    </p>
                  </div>
                ) : (
                  todayAppointments.sort((a,b) => a.timeSlot.localeCompare(b.timeSlot)).map((appt) => (
                    <div
                      key={appt.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="px-3 py-1.5 text-xs font-mono font-bold bg-blue-50 text-blue-700 rounded-xl border border-blue-100 whitespace-nowrap shadow-2xs">
                          {appt.timeSlot}
                        </span>
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                            {appt.patientName}
                          </h3>
                          <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                            Reg: {appt.registrationId} · <span className="font-semibold text-indigo-700">{appt.visitType}</span>
                          </p>
                          {(appt as any).checkInTime && (
                            <p className="text-[10px] mt-1 font-mono flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md inline-block">
                              <TimerReset className="size-3 text-slate-400" />
                              Checked in at {(appt as any).checkInTime} — {calculateDelay(appt.timeSlot, (appt as any).checkInTime)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {!(appt as any).checkInTime && (
                          <button
                            type="button"
                            onClick={() => handleCheckInPatient(appt)}
                            className="px-3 py-1 text-[11px] font-bold bg-emerald-600 text-white rounded-lg shadow-2xs hover:bg-emerald-700 cursor-pointer"
                          >
                            Check-In
                          </button>
                        )}
                        <span className="px-3 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg shadow-2xs">
                          {appt.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCancelAppointment(appt.id)}
                          title="Remove/Cancel Appointment"
                          className="p-1.5 text-rose-500 bg-rose-50 hover:bg-rose-100 rounded-md cursor-pointer transition-colors"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-3.5 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Showing live schedule for {todayStr}</span>
              <Link to="/appointments" className="font-bold text-blue-600 hover:text-blue-700">
                + Book New Appointment →
              </Link>
            </div>
          </div>

          {/* Right Card: Doctor-Only Clinic Collection Summary */}
          {!isReceptionist && (
            <div className="bg-white p-5 rounded-2xl border border-emerald-200/90 shadow-xs flex flex-col justify-between space-y-4 hover:border-emerald-300 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 shadow-2xs">
                      <IndianRupee className="size-4" />
                    </span>
                    Clinic Collection Summary
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    3-way split across Consultation, IOPA, and Treatment / Procedure charges.
                  </p>
                </div>

                <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold self-start sm:self-auto shrink-0 shadow-2xs">
                  {(["daily", "weekly", "monthly"] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setCollectionPeriod(period)}
                      className={`px-3 py-1 rounded-lg capitalize transition-all cursor-pointer ${
                        collectionPeriod === period
                          ? "bg-white text-emerald-800 shadow-xs font-bold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>

              {/* Total Period Collection Banner */}
              <div className="flex items-baseline justify-between bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/5 border border-emerald-200/90 rounded-2xl px-5 py-4 shadow-2xs">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                    {periodLabels[collectionPeriod]}
                  </span>
                  <div className="text-3xl sm:text-4xl font-extrabold text-emerald-600 font-mono mt-0.5 tracking-tight">
                    ₹{loading ? "..." : collectionStats.totalPeriodCollected.toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">Cumulative Total</span>
                  <span className="text-sm font-mono font-bold text-slate-800">
                    ₹{loading ? "..." : totalAllTimeCollections.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {/* 3-Column Synced Breakdown */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                {/* 1. Consultation */}
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-blue-900">
                      1. Consultation
                    </span>
                    <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">
                      {getPercentage(
                        collectionStats.consultationCollected,
                        collectionStats.totalPeriodCollected
                      )}%
                    </span>
                  </div>
                  <span className="text-base sm:text-lg font-mono font-extrabold text-blue-900 block">
                    ₹{loading ? "..." : collectionStats.consultationCollected.toLocaleString("en-IN")}
                  </span>
                  <div className="w-full h-1.5 bg-blue-200/70 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all duration-500"
                      style={{
                        width: `${getPercentage(
                          collectionStats.consultationCollected,
                          collectionStats.totalPeriodCollected
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* 2. IOPA Charges */}
                <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-indigo-900">
                      2. IOPA Charges
                    </span>
                    <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-100 px-1.5 py-0.5 rounded">
                      {getPercentage(
                        collectionStats.iopaCollected,
                        collectionStats.totalPeriodCollected
                      )}%
                    </span>
                  </div>
                  <span className="text-base sm:text-lg font-mono font-extrabold text-indigo-900 block">
                    ₹{loading ? "..." : collectionStats.iopaCollected.toLocaleString("en-IN")}
                  </span>
                  <div className="w-full h-1.5 bg-indigo-200/70 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                      style={{
                        width: `${getPercentage(
                          collectionStats.iopaCollected,
                          collectionStats.totalPeriodCollected
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* 3. Treatment Cost */}
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-emerald-900">
                      3. Treatment Cost
                    </span>
                    <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                      {getPercentage(
                        collectionStats.treatmentCollected,
                        collectionStats.totalPeriodCollected
                      )}%
                    </span>
                  </div>
                  <span className="text-base sm:text-lg font-mono font-extrabold text-emerald-700 block">
                    ₹{loading ? "..." : collectionStats.treatmentCollected.toLocaleString("en-IN")}
                  </span>
                  <div className="w-full h-1.5 bg-emerald-200/70 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                      style={{
                        width: `${getPercentage(
                          collectionStats.treatmentCollected,
                          collectionStats.totalPeriodCollected
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                <span>Auto-synced with Registration, Billing & Receipts</span>
                <Link
                  to="/analysis"
                  className="font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <span>View Detailed Analytics</span>
                  <span>→</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================================
          TAB 2: PATIENT FOLLOW-UP CALENDAR & SCHEDULED NOTES (7-Day Grace & Automatic Missed)
         ===================================================================================== */}
      {(activeDashboardTab === "followUps" || activeDashboardTab === "all") && (
        <div className="bg-white rounded-2xl border border-indigo-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gradient-to-r from-indigo-50/60 via-purple-50/30 to-blue-50/40">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-xs">
                <CalendarCheck className="size-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  Follow-Up Surveillance & Recalls ({allFollowUps.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Allows 1 week (7 days) grace period. Beyond 7 days unattended, patients turn permanently Big Bold Bright Red.
                </p>
              </div>
            </div>

            {/* Filter Modes */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold shadow-2xs">
                <button
                  type="button"
                  onClick={() => setFollowUpFilterMode("upcoming")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    followUpFilterMode === "upcoming"
                      ? "bg-white text-indigo-700 shadow-xs font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Upcoming ({upcomingFollowUps.length})
                </button>

                <button
                  type="button"
                  onClick={() => setFollowUpFilterMode("missed")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    followUpFilterMode === "missed"
                      ? "bg-red-600 text-white shadow-xs font-black"
                      : "text-red-700 hover:bg-red-50 font-bold"
                  }`}
                >
                  <UserX className="size-3.5" />
                  <span>Missed &gt;7d ({missedFollowUps.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFollowUpFilterMode("grace")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    followUpFilterMode === "grace"
                      ? "bg-amber-500 text-white shadow-xs font-bold"
                      : "text-amber-800 hover:bg-amber-50 font-semibold"
                  }`}
                >
                  <Hourglass className="size-3.5" />
                  <span>In Grace ≤7d ({graceFollowUps.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFollowUpFilterMode("visited")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    followUpFilterMode === "visited"
                      ? "bg-emerald-600 text-white shadow-xs font-bold"
                      : "text-emerald-700 hover:bg-emerald-50 font-semibold"
                  }`}
                >
                  <UserCheck className="size-3.5" />
                  <span>Visited ({visitedFollowUps.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFollowUpFilterMode("selected")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    followUpFilterMode === "selected"
                      ? "bg-white text-indigo-700 shadow-xs font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  On {selectedFollowUpDate}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Left Column: Interactive Monthly Calendar View */}
            <div className="lg:col-span-5 p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  {MONTH_NAMES[calMonth]} {calYear}
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer shadow-2xs"
                    title="Previous Month"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleGoToToday}
                    className="px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer shadow-2xs"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer shadow-2xs"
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
              <div className="grid grid-cols-7 gap-1.5 text-xs">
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

                  const hasMissed = allFollowUps.some(
                    (f) => f.date === dateIso && isFollowUpMissed(f)
                  );
                  const hasGrace = allFollowUps.some(
                    (f) => f.date === dateIso && isFollowUpInGrace(f)
                  );

                  return (
                    <button
                      key={dateIso}
                      type="button"
                      onClick={() => {
                        setSelectedFollowUpDate(dateIso);
                        setFollowUpFilterMode("selected");
                      }}
                      className={`h-11 rounded-xl flex flex-col items-center justify-center relative transition-all border cursor-pointer ${
                        isSelected
                          ? "bg-indigo-600 text-white border-indigo-600 font-bold shadow-sm"
                          : isToday
                          ? "bg-indigo-50 text-indigo-700 border-indigo-300 font-bold"
                          : hasMissed
                          ? "bg-red-50 text-red-900 border-red-300 font-black hover:bg-red-100"
                          : hasGrace
                          ? "bg-amber-50 text-amber-900 border-amber-300 font-bold hover:bg-amber-100"
                          : count > 0
                          ? "bg-emerald-50/70 text-slate-900 border-emerald-200 font-semibold hover:bg-emerald-100/70"
                          : "bg-white text-slate-700 border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <span className="text-xs leading-none">{dayNum}</span>
                      {count > 0 && (
                        <span
                          className={`mt-1 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold leading-tight shadow-2xs ${
                            isSelected
                              ? "bg-white text-indigo-700"
                              : hasMissed
                              ? "bg-red-600 text-white"
                              : hasGrace
                              ? "bg-amber-600 text-white"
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

              {/* Legend Footer */}
              <div className="pt-3 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-red-600 inline-block" />
                  Missed (&gt;7d)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-amber-500 inline-block" />
                  Grace (≤7d)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-600 inline-block" />
                  Visited
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-indigo-600 inline-block" />
                  Scheduled
                </span>
              </div>
            </div>

            {/* Right Column: Scheduled Patients & Follow-Up Notes List */}
            <div className="lg:col-span-7 p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                      {followUpFilterMode === "selected"
                        ? `Follow-Ups on ${selectedFollowUpDate}`
                        : followUpFilterMode === "missed"
                        ? "🚨 Patients Who Missed Follow-Up (>7 Days Unattended)"
                        : followUpFilterMode === "grace"
                        ? "⏳ Patients in 7-Day Grace Period"
                        : followUpFilterMode === "visited"
                        ? "✅ Visited / Completed Follow-Ups"
                        : "Active Follow-Up Surveillance (Missed Pinned to Top)"}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {followUpFilterMode === "missed"
                        ? "Patients who did not attend within 7 days of their scheduled date. Click WhatsApp to recall."
                        : "Patient review objective, target date, and attendance status."}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold shadow-2xs ${
                      followUpFilterMode === "missed"
                        ? "bg-red-100 text-red-800 border border-red-300"
                        : followUpFilterMode === "grace"
                        ? "bg-amber-100 text-amber-900 border border-amber-300"
                        : followUpFilterMode === "visited"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                        : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                    }`}
                  >
                    {displayedFollowUps.length} Record(s)
                  </span>
                </div>

                {displayedFollowUps.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <div className="mx-auto size-12 rounded-2xl bg-indigo-50 text-indigo-400 flex items-center justify-center">
                      <CalendarCheck className="size-6" />
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-700">
                      {followUpFilterMode === "missed"
                        ? "Zero missed patients! No one is overdue beyond the 7-day grace window."
                        : followUpFilterMode === "grace"
                        ? "No patients currently in the 7-day grace window."
                        : followUpFilterMode === "visited"
                        ? "No visited follow-ups recorded yet."
                        : "No follow-ups found for this filter."}
                    </p>
                    <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                      Use the <strong>Schedule Follow-Up</strong> action in Registration or Workdone to assign 3M, 6M, 1Y, 2Y, or 4Y recalls.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {displayedFollowUps.map((item) => {
                      const matchedPatient = patients.find(
                        (p) => String(p.id) === String(item.patientId)
                      );
                      const phoneStr = matchedPatient?.mobile || "";
                      const isVisited = isFollowUpVisited(item);
                      const isMissed = isFollowUpMissed(item);
                      const inGrace = isFollowUpInGrace(item);

                      return (
                        <div
                          key={item.id}
                          className={`p-4 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 ${
                            isMissed
                              ? "bg-gradient-to-r from-red-50/90 via-red-50/50 to-white border-red-300 shadow-xs"
                              : inGrace
                              ? "bg-gradient-to-r from-amber-50/80 via-amber-50/40 to-white border-amber-300 shadow-2xs"
                              : isVisited
                              ? "bg-gradient-to-r from-emerald-50/70 via-emerald-50/30 to-white border-emerald-300 shadow-2xs"
                              : "bg-white border-slate-200 hover:border-indigo-300 shadow-2xs"
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                {isMissed ? (
                                  <span className="text-sm sm:text-base font-black text-red-600 tracking-wide uppercase">
                                    🚨 {item.patientName} (MISSED VISIT — OVERDUE &gt;7D)
                                  </span>
                                ) : inGrace ? (
                                  <span className="text-sm font-bold text-amber-800">
                                    ⏳ {item.patientName} (PENDING IN 7-DAY GRACE)
                                  </span>
                                ) : isVisited ? (
                                  <span className="text-sm font-bold text-emerald-700">
                                    ✓ {item.patientName} (VISITED)
                                  </span>
                                ) : (
                                  <span className="text-sm font-bold text-slate-900">
                                    {item.patientName}
                                  </span>
                                )}

                                <span className="font-mono text-[10px] font-bold bg-white px-2 py-0.5 rounded-md border border-slate-200 shadow-2xs">
                                  Reg: {item.registrationId || matchedPatient?.registrationId || "—"}
                                </span>
                                {phoneStr && (
                                  <span className="text-[11px] text-slate-600 font-mono">
                                    📞 {phoneStr}
                                  </span>
                                )}
                              </div>

                              {/* Follow-Up Clinical Note Box */}
                              <div
                                className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                                  isMissed
                                    ? "bg-red-100/70 border-red-200 text-red-950 font-medium"
                                    : inGrace
                                    ? "bg-amber-100/60 border-amber-200 text-amber-950 font-medium"
                                    : isVisited
                                    ? "bg-emerald-100/60 border-emerald-200 text-emerald-950"
                                    : "bg-amber-50/70 border-amber-200/80 text-slate-800"
                                }`}
                              >
                                <FileText
                                  className={`size-3.5 shrink-0 mt-0.5 ${
                                    isMissed
                                      ? "text-red-600"
                                      : inGrace
                                      ? "text-amber-600"
                                      : isVisited
                                      ? "text-emerald-600"
                                      : "text-amber-600"
                                  }`}
                                />
                                <div>
                                  <span className="font-bold text-[10px] uppercase tracking-wider block">
                                    {isMissed
                                      ? "Missed Recall Purpose:"
                                      : inGrace
                                      ? "Grace Period Recall Purpose:"
                                      : isVisited
                                      ? "Completed Recall Purpose:"
                                      : "Recall Note & Objective:"}
                                  </span>
                                  <span className="text-xs">
                                    {item.notes || "Post-treatment evaluation & checkup"}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Date / Time Badge & Action Controls */}
                            <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                              <div className="text-right">
                                <span
                                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg font-mono text-[11px] font-black shadow-xs ${
                                    isMissed
                                      ? "bg-red-600 text-white"
                                      : inGrace
                                      ? "bg-amber-500 text-white"
                                      : isVisited
                                      ? "bg-emerald-600 text-white"
                                      : "bg-indigo-600 text-white"
                                  }`}
                                >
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
                                  title="Send WhatsApp Reminder / Recall"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold transition-colors cursor-pointer shadow-2xs"
                                >
                                  <Share2 className="size-3" />
                                  <span>WhatsApp</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenPatientFromFollowUp(item)}
                                  title="Open Patient File"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold transition-colors cursor-pointer shadow-2xs"
                                >
                                  <Stethoscope className="size-3" />
                                  <span>File</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleToggleFollowUpVisited(item as any)}
                                  title={
                                    isVisited
                                      ? "Click to revert to Unattended"
                                      : "Click to mark as Visited (turns patient Green)"
                                  }
                                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer shadow-xs ${
                                    isVisited
                                      ? "bg-emerald-600 text-white border-emerald-700"
                                      : isMissed
                                      ? "bg-red-600 hover:bg-red-700 text-white border-red-700 font-black animate-bounce"
                                      : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                                  }`}
                                >
                                  <CheckCircle className="size-3" />
                                  <span>{isVisited ? "Visited ✓" : "Mark Visited"}</span>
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
                  Recall intervals supported: <strong>3M, 6M, 1Y, 2Y, 4Y</strong> in Follow-Up modal.
                </span>
                <Link
                  to="/registration"
                  className="font-bold text-indigo-600 hover:text-indigo-800"
                >
                  + Schedule Follow-Up →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================================
          TAB 3: OUTSTANDING PATIENT DUES & OVERDUE COLLECTION LEDGER
         ===================================================================================== */}
      {(activeDashboardTab === "dues" || activeDashboardTab === "all") && (
        <div className="bg-white rounded-2xl border border-amber-200/90 shadow-xs overflow-hidden hover:border-amber-300 transition-colors">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-amber-50/40">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700 shadow-2xs">
                  <AlertCircle className="size-4" />
                </span>
                Outstanding Patient Dues ({patientsWithDues.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Patients with pending bill balances requiring settlement.
              </p>
            </div>
            <Link
              to="/billing"
              className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 group"
            >
              <span>Open Billing Ledger</span>
              <span className="group-hover:translate-x-0.5 transition-transform">→</span>
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Patient Name</th>
                  <th className="py-3 px-4">Reg ID</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4 text-right">Total Paid (₹)</th>
                  <th className="py-3 px-4 text-right font-bold text-amber-700">Due Amount (₹)</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {patientsWithDues.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No pending patient dues. All accounts are settled!
                    </td>
                  </tr>
                ) : (
                  patientsWithDues.slice(0, 10).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900">{p.name}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{p.registrationId || "—"}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{p.mobile || "—"}</td>
                      <td className="py-3 px-4 font-mono font-medium text-right text-emerald-600">
                        ₹{Number(p.totalPaid || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-right text-amber-600">
                        ₹{Number(p.outstandingBalance || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          to="/billing"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-3 py-1 rounded-lg transition-colors shadow-2xs"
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
      )}

      {/* =====================================================================================
          TAB 4: TREATMENT PENDING WATCHLIST
         ===================================================================================== */}
      {(activeDashboardTab === "watchlist" || activeDashboardTab === "all") && (
        <div className="bg-white rounded-2xl border border-blue-200/90 shadow-xs overflow-hidden hover:border-blue-300 transition-colors">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-blue-50/40">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 shadow-2xs">
                  <Stethoscope className="size-4" />
                </span>
                Treatment Pending Watchlist ({treatmentPendingWatchlist.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Patients with active treatments or pending clinical procedures.
              </p>
            </div>
            <Link
              to={isReceptionist ? "/registration" : "/treatment-plan"}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 group"
            >
              <span>View Details</span>
              <span className="group-hover:translate-x-0.5 transition-transform">→</span>
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {treatmentPendingWatchlist.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs">
                No active treatments pending on the watchlist.
              </div>
            ) : (
              treatmentPendingWatchlist.map((pt) => (
                <div
                  key={pt.id}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                >
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">{pt.name}</h3>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Reg: {pt.registrationId || "—"} · {pt.gender}, {pt.age} yrs
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-100 rounded-lg shadow-2xs">
                      {pt.clinicalExamCount || 0} Procedure(s)
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}