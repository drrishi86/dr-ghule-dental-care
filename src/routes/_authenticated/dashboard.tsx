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
  IndianRupee,
  Users,
  Calendar,
  AlertCircle,
  Layers,
  UserPlus,
  Receipt,
} from "lucide-react";
import {
  syncPatientsFromCloud,
  syncAppointmentsFromCloud,
  syncBillsFromCloud,
  syncReceiptsFromCloud,
  upsertAppointmentToCloud,
  setActivePatientId,
  getLocalPatients,
  Patient,
  AppointmentRecord,
  BillRecord,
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

// Helper to parse both ISO dates (YYYY-MM-DD) and Indian locale dates (DD/MM/YYYY or DD-MM-YYYY)
function parseClinicDate(rawDate?: string, fallbackIso?: string): Date | null {
  if (fallbackIso) {
    const dIso = new Date(fallbackIso);
    if (!isNaN(dIso.getTime())) return dIso;
  }
  if (!rawDate) return null;
  const trimmed = String(rawDate).trim();

  // Match DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    return new Date(year, month, day);
  }

  // Match YYYY-MM-DD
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

  const [loading, setLoading] = useState(true);
  const user = getCurrentUserSession();

  // Organized Dashboard Section Tab State
  const [activeDashboardTab, setActiveDashboardTab] = useState<
    "todayAndCollection" | "followUps" | "dues" | "watchlist" | "all"
  >("todayAndCollection");

  // Collection Period Filter State: Daily / Weekly / Monthly
  const [collectionPeriod, setCollectionPeriod] = useState<"daily" | "weekly" | "monthly">("daily");

  // Calendar State for Follow-Up Box
  const todayObj = new Date();
  const todayStr = todayObj.toISOString().slice(0, 10);
  const [calMonth, setCalMonth] = useState(todayObj.getMonth());
  const [calYear, setCalYear] = useState(todayObj.getFullYear());
  const [selectedFollowUpDate, setSelectedFollowUpDate] = useState<string>(todayStr);
  const [followUpFilterMode, setFollowUpFilterMode] = useState<"selected" | "upcoming">("upcoming");

  // Detect if this session is in Receptionist Mode
  const isReceptionist = user.role === "receptionist";

  useEffect(() => {
    async function loadData() {
      try {
        const [pts, appts, cloudBills, cloudReceipts] = await Promise.all([
          syncPatientsFromCloud(),
          syncAppointmentsFromCloud(),
          syncBillsFromCloud(),
          syncReceiptsFromCloud(),
        ]);
        if (pts && pts.length > 0) setPatients(pts);
        setAppointments(appts || []);
        if (cloudBills && cloudBills.length > 0) setBills(cloudBills);
        if (cloudReceipts && cloudReceipts.length > 0) setReceipts(cloudReceipts);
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
  const totalOutstandingDuesAmount = patientsWithDues.reduce(
    (sum, p) => sum + (Number(p.outstandingBalance) || 0),
    0
  );
  const totalAllTimeCollections = patients.reduce(
    (sum, p) => sum + (Number(p.totalPaid) || 0),
    0
  );

  // Date range check for Daily / Weekly / Monthly Collection filter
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

  // Synced Collection Breakdown (Consultation, IOPA, Treatment / Procedure Cost) for Daily / Weekly / Monthly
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

  // Treatment Pending Watchlist (Patients with scheduled or ongoing visits/exams)
  const treatmentPendingWatchlist = patients
    .filter(
      (p) => Number(p.clinicalExamCount || 0) > 0 || Number(p.outstandingBalance || 0) > 0
    )
    .slice(0, 8);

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

  const upcomingFollowUpsCount = allFollowUps.filter((f) => f.date >= todayStr).length;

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
    <div className="space-y-5 font-sans">
      {/* 1. TOP EXECUTIVE HEADER & QUICK ACTIONS BAR */}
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition"
          >
            <UserPlus className="size-3.5" />
            <span>Register Patient</span>
          </Link>

          <Link
            to="/appointments"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl shadow-xs transition"
          >
            <Calendar className="size-3.5 text-blue-600" />
            <span>Book Slot</span>
          </Link>

          <Link
            to="/billing"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl shadow-xs transition"
          >
            <Receipt className="size-3.5 text-emerald-600" />
            <span>New Bill</span>
          </Link>
        </div>
      </div>

      {/* 2. EXECUTIVE KPI SUMMARY STRIP (4 Balanced Cards — Always Visible & Interactive) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Total Patients */}
        <div
          onClick={() => navigate({ to: "/registration" })}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between cursor-pointer hover:border-blue-400 transition"
          title="Click to open Patient Directory"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Patients
            </span>
            <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <Users className="size-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900 font-mono">
              {loading ? "..." : totalPatients}
            </div>
            <p className="text-[10px] text-blue-600 font-semibold mt-0.5">
              Active in clinic directory →
            </p>
          </div>
        </div>

        {/* Card 2: Today's Schedule */}
        <div
          onClick={() => setActiveDashboardTab("todayAndCollection")}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between cursor-pointer hover:border-blue-400 transition"
          title="Click to view Today's Schedule"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Today's Schedule
            </span>
            <span className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
              <Calendar className="size-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-900 font-mono">
              {loading ? "..." : todayAppointments.length}
            </div>
            <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">
              Appointment(s) booked today →
            </p>
          </div>
        </div>

        {/* Card 3: Scheduled Follow-Ups */}
        <div
          onClick={() => setActiveDashboardTab("followUps")}
          className="bg-white p-4 rounded-2xl border border-indigo-200/80 shadow-xs flex flex-col justify-between cursor-pointer hover:border-indigo-400 transition"
          title="Click to open Follow-Up Calendar & Notes"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Upcoming Follow-Ups
            </span>
            <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
              <CalendarCheck className="size-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-indigo-600 font-mono">
              {loading ? "..." : upcomingFollowUpsCount}
            </div>
            <p className="text-[10px] text-indigo-600 font-semibold mt-0.5">
              View Follow-Up Calendar ({allFollowUps.length} total) →
            </p>
          </div>
        </div>

        {/* Card 4: Outstanding Patient Dues */}
        <div
          onClick={() => setActiveDashboardTab("dues")}
          className="bg-white p-4 rounded-2xl border border-amber-200/80 shadow-xs flex flex-col justify-between cursor-pointer hover:border-amber-400 transition"
          title="Click to view Outstanding Patient Dues"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Outstanding Dues
            </span>
            <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
              <AlertCircle className="size-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-bold text-amber-600 font-mono">
              ₹{loading ? "..." : totalOutstandingDuesAmount.toLocaleString("en-IN")}
            </div>
            <p className="text-[10px] text-amber-700 font-semibold mt-0.5">
              {patientsWithDues.length} patient(s) with pending balance →
            </p>
          </div>
        </div>
      </div>

      {/* 3. ORGANIZED DASHBOARD NAVIGATION TABS (Clean, Uncluttered Switching + "Show All" Mode) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveDashboardTab("todayAndCollection")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
              activeDashboardTab === "todayAndCollection"
                ? "bg-blue-600 text-white shadow-xs"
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
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
              activeDashboardTab === "followUps"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <CalendarCheck className="size-3.5" />
            2. Follow-Up Calendar & Notes ({allFollowUps.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab("dues")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
              activeDashboardTab === "dues"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <AlertCircle className="size-3.5" />
            3. Outstanding Patient Dues ({patientsWithDues.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab("watchlist")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
              activeDashboardTab === "watchlist"
                ? "bg-blue-600 text-white shadow-xs"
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
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold border transition cursor-pointer ${
            activeDashboardTab === "all"
              ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
              : "border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900"
          }`}
        >
          <Layers className="size-3.5" />
          Show All on One Page
        </button>
      </div>

      {/* =====================================================================================
          TAB 1: TODAY'S SCHEDULE & CLINIC COLLECTION SUMMARY (Side-by-Side Balanced Grid)
         ===================================================================================== */}
      {(activeDashboardTab === "todayAndCollection" || activeDashboardTab === "all") && (
        <div className={`grid gap-4 ${isReceptionist ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"}`}>
          {/* Left Card: Today's Appointments Schedule */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
            <div>
              <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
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
                  className="text-xs font-bold text-blue-600 hover:text-blue-700"
                >
                  Open Calendar →
                </Link>
              </div>

              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {todayAppointments.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-xs sm:text-sm font-semibold text-slate-600">
                      No appointments scheduled for today.
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Click &quot;Book Slot&quot; at the top right to schedule a patient visit.
                    </p>
                  </div>
                ) : (
                  todayAppointments.map((appt) => (
                    <div
                      key={appt.id}
                      className="p-3.5 sm:p-4 flex items-center justify-between gap-2 hover:bg-slate-50/80 transition"
                    >
                      <div className="flex items-center gap-3">
                        <span className="px-2.5 py-1 text-xs font-mono font-bold bg-blue-50 text-blue-700 rounded-lg border border-blue-100 whitespace-nowrap">
                          {appt.timeSlot}
                        </span>
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                            {appt.patientName}
                          </h3>
                          <p className="text-[11px] text-slate-500 font-mono">
                            Reg: {appt.registrationId} · {appt.visitType}
                          </p>
                        </div>
                      </div>

                      <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                        {appt.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-3 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Showing live schedule for {todayStr}</span>
              <Link to="/appointments" className="font-bold text-blue-600 hover:text-blue-700">
                + Book New Appointment →
              </Link>
            </div>
          </div>

          {/* Right Card: Doctor-Only Clinic Collection Summary (Daily / Weekly / Monthly 3-Way Split) */}
          {!isReceptionist && (
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200/80 shadow-xs flex flex-col justify-between space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                      <IndianRupee className="size-4" />
                    </span>
                    Clinic Collection Summary
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    3-way split across Consultation, IOPA, and Treatment / Procedure charges.
                  </p>
                </div>

                {/* Daily / Weekly / Monthly Period Switcher */}
                <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold self-start sm:self-auto shrink-0">
                  {(["daily", "weekly", "monthly"] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setCollectionPeriod(period)}
                      className={`px-2.5 py-1 rounded-lg capitalize transition cursor-pointer ${
                        collectionPeriod === period
                          ? "bg-white text-emerald-700 shadow-xs font-bold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>

              {/* Total Period Collection Banner */}
              <div className="flex items-baseline justify-between bg-emerald-50/50 border border-emerald-200/70 rounded-xl px-4 py-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                    {periodLabels[collectionPeriod]}
                  </span>
                  <div className="text-2xl sm:text-3xl font-bold text-emerald-600 font-mono mt-0.5">
                    ₹{loading ? "..." : collectionStats.totalPeriodCollected.toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 block">Cumulative Total</span>
                  <span className="text-xs font-mono font-bold text-slate-700">
                    ₹{loading ? "..." : totalAllTimeCollections.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {/* 3-Column Synced Breakdown: 1. Consultation | 2. IOPA | 3. Treatment Cost */}
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      1. Consultation
                    </span>
                    <span className="text-[9px] font-mono font-bold text-blue-600">
                      {getPercentage(
                        collectionStats.consultationCollected,
                        collectionStats.totalPeriodCollected
                      )}%
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-mono font-bold text-slate-900 block">
                    ₹{loading ? "..." : collectionStats.consultationCollected.toLocaleString("en-IN")}
                  </span>
                  <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{
                        width: `${getPercentage(
                          collectionStats.consultationCollected,
                          collectionStats.totalPeriodCollected
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      2. IOPA Charges
                    </span>
                    <span className="text-[9px] font-mono font-bold text-indigo-600">
                      {getPercentage(
                        collectionStats.iopaCollected,
                        collectionStats.totalPeriodCollected
                      )}%
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-mono font-bold text-slate-900 block">
                    ₹{loading ? "..." : collectionStats.iopaCollected.toLocaleString("en-IN")}
                  </span>
                  <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{
                        width: `${getPercentage(
                          collectionStats.iopaCollected,
                          collectionStats.totalPeriodCollected
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      3. Treatment Cost
                    </span>
                    <span className="text-[9px] font-mono font-bold text-emerald-600">
                      {getPercentage(
                        collectionStats.treatmentCollected,
                        collectionStats.totalPeriodCollected
                      )}%
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-mono font-bold text-emerald-600 block">
                    ₹{loading ? "..." : collectionStats.treatmentCollected.toLocaleString("en-IN")}
                  </span>
                  <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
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
                  className="font-bold text-blue-600 hover:text-blue-700"
                >
                  View Detailed Analytics →
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================================
          TAB 2: PATIENT FOLLOW-UP CALENDAR & SCHEDULED NOTES
         ===================================================================================== */}
      {(activeDashboardTab === "followUps" || activeDashboardTab === "all") && (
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
                  All Upcoming ({upcomingFollowUpsCount})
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

              {/* Legend Footer */}
              <div className="pt-2 flex items-center justify-start text-[11px] text-slate-500 border-t border-slate-100">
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
                  className="font-bold text-indigo-600 hover:text-indigo-800"
                >
                  + Schedule New Follow-Up →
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
        <div className="bg-white rounded-2xl border border-amber-200/80 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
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
                  <th className="py-2.5 px-4 text-right">Total Paid (₹)</th>
                  <th className="py-2.5 px-4 text-right font-bold text-amber-700">Due Amount (₹)</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {patientsWithDues.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No pending patient dues. All accounts are settled!
                    </td>
                  </tr>
                ) : (
                  patientsWithDues.slice(0, 10).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-4 font-bold text-slate-900">{p.name}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-500">{p.registrationId || "—"}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">{p.mobile || "—"}</td>
                      <td className="py-2.5 px-4 font-mono font-medium text-right text-emerald-600">
                        ₹{Number(p.totalPaid || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-bold text-right text-amber-600">
                        ₹{Number(p.outstandingBalance || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <Link
                          to="/billing"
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
      )}

      {/* =====================================================================================
          TAB 4: TREATMENT PENDING WATCHLIST
         ===================================================================================== */}
      {(activeDashboardTab === "watchlist" || activeDashboardTab === "all") && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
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
              className="text-xs font-bold text-blue-600 hover:text-blue-700"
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
                  className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition"
                >
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">{pt.name}</h3>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Reg: {pt.registrationId || "—"} · {pt.gender}, {pt.age} yrs
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100 rounded-lg">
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