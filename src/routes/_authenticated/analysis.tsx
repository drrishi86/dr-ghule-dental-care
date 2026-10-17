import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import {
  LineChart,
  TrendingUp,
  AlertCircle,
  Calendar,
  Layers,
  Stethoscope,
  Download,
  FileSpreadsheet,
  IndianRupee,
  BarChart3,
  Wallet,
  Users,
  Sparkles,
  ArrowRight,
  PieChart,
  Printer,
  Calculator,
  ArrowUpRight,
  Target,
  Zap,
  X,
  FileText,
} from "lucide-react";
import {
  getLocalPatients,
  getLocalBills,
  getLocalExpenses,
  getLocalWorkdone,
  Patient,
  BillRecord,
  WorkdoneItem,
  syncPatientsFromCloud,
  syncBillsFromCloud,
  syncWorkdoneFromCloud,
  classifyProcedureText,
  ClinicalProcedureCategory,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/analysis")({
  component: AnalysisPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const EXPENSES_STORAGE_KEY = "clinic_expenses_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";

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

function getMonthKeyFromDate(d: Date | null, fallbackRegId?: string): string {
  if (d && !isNaN(d.getTime())) {
    const yr = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${yr}-${m}`;
  }
  if (fallbackRegId && /^\d{4}-\d{2}/.test(fallbackRegId)) {
    return fallbackRegId.substring(0, 7);
  }
  return new Date().toISOString().substring(0, 7);
}

function getFYKeyFromDate(d: Date | null, fallbackRegId?: string): string {
  if (d && !isNaN(d.getTime())) {
    const yr = d.getFullYear();
    const m = d.getMonth() + 1;
    const startYr = m >= 4 ? yr : yr - 1;
    return `${startYr}-${startYr + 1}`;
  }
  if (fallbackRegId && /^\d{4}-\d{2}/.test(fallbackRegId)) {
    const regYear = parseInt(fallbackRegId.substring(0, 4), 10);
    const regMonth = parseInt(fallbackRegId.substring(5, 7), 10);
    if (regYear && regMonth) {
      const fyStart = regMonth >= 4 ? regYear : regYear - 1;
      return `${fyStart}-${fyStart + 1}`;
    }
  }
  const now = new Date();
  const curYr = now.getFullYear();
  const curM = now.getMonth() + 1;
  const startYr = curM >= 4 ? curYr : curYr - 1;
  return `${startYr}-${startYr + 1}`;
}

export function AnalysisPage() {
  const [activeSectionTab, setActiveSectionTab] = useState<
    "collection" | "procedureMatrix" | "fyComparison" | "clinical" | "dues" | "cashClose" | "all"
  >("collection");
  const [periodMode, setPeriodMode] = useState<"month" | "financialYear">("month");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    new Date().toISOString().substring(0, 7)
  );
  const [selectedFY, setSelectedFY] = useState<string>("2026-2027");
  const [cashCloseDate, setCashCloseDate] = useState<string>(() =>
    new Date().toISOString().split("T")[0]
  );
  const [loading, setLoading] = useState(true);

  // A4 Printable Report Modal State
  const [showPrintModal, setShowPrintModal] = useState<"executive" | "dayend" | "dues" | null>(null);

  // States
  const [patients, setPatients] = useState<Patient[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(PATIENTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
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
  const [expenses, setExpenses] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(EXPENSES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [treatmentPlans, setTreatmentPlans] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(TREATMENT_PLANS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [workdoneList, setWorkdoneList] = useState<WorkdoneItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(WORKDONE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Procedure Category Metrics
  const procedureCategoryMetrics = useMemo(() => {
    const categories: Record<
      ClinicalProcedureCategory,
      { count: number; completedCount: number; pendingCount: number; revenue: number; outstanding: number }
    > = {
      "Endodontics": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
      "Oral Surgery": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
      "Implantology": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
      "Prosthodontics": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
      "Restorative": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
      "Periodontics": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
      "Orthodontics": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
      "Pedodontics": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
      "Diagnostic & General": { count: 0, completedCount: 0, pendingCount: 0, revenue: 0, outstanding: 0 },
    };
    workdoneList.forEach((w) => {
      const cls = classifyProcedureText(w.procedureDone);
      const cat = cls.category;
      if (categories[cat]) {
        categories[cat].count += 1;
        if (w.status === "Completed") {
          categories[cat].completedCount += 1;
        } else {
          categories[cat].pendingCount += 1;
        }
      }
    });
    bills.forEach((b) => {
      if (Array.isArray(b.items)) {
        b.items.forEach((item) => {
          const cls = classifyProcedureText(item.treatmentName);
          const cat = cls.category;
          if (categories[cat]) {
            const itemTotal = Number(item.cost || 0) * Number(item.qty || 1);
            categories[cat].revenue += itemTotal;
          }
        });
      }
    });
    patients.forEach((p) => {
      if (p.outstandingBalance && p.outstandingBalance > 0) {
        const pWork = workdoneList.find((w) => String(w.patientId) === String(p.id));
        const cat = pWork ? classifyProcedureText(pWork.procedureDone).category : "Diagnostic & General";
        if (categories[cat]) {
          categories[cat].outstanding += Number(p.outstandingBalance);
        }
      }
    });
    return categories;
  }, [workdoneList, bills, patients]);

  useEffect(() => {
    async function loadCloudAnalyticsData() {
      try {
        const [cloudPts, cloudBills, cloudWork] = await Promise.all([
          syncPatientsFromCloud(),
          syncBillsFromCloud(),
          syncWorkdoneFromCloud(),
        ]);
        if (cloudPts) setPatients(cloudPts);
        if (cloudBills) setBills(cloudBills);
        if (cloudWork) setWorkdoneList(cloudWork);
        const { data: cloudExpenses } = await supabase
          .from("expenses")
          .select("*")
          .order("created_at", { ascending: false });
        if (cloudExpenses && cloudExpenses.length > 0) {
          setExpenses(cloudExpenses);
          localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(cloudExpenses));
        }
      } catch (err) {
        console.error("Cloud analysis sync error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadCloudAnalyticsData();
  }, []);

  const availableFinancialYears = useMemo(() => {
    const yearsSet = new Set<string>();
    for (let yr = 2024; yr <= 2035; yr++) {
      yearsSet.add(`${yr}-${yr + 1}`);
    }
    return Array.from(yearsSet).sort().reverse();
  }, []);

  const isDateInFY = (dateStr: string | undefined, fy: string) => {
    if (!dateStr || fy === "All") return true;
    const d = parseClinicDate(dateStr);
    if (!d || isNaN(d.getTime())) return true;
    const [startYearStr, endYearStr] = fy.split("-");
    const startYear = parseInt(startYearStr, 10);
    const endYear = parseInt(endYearStr, 10);
    const startDate = new Date(startYear, 3, 1);
    const endDate = new Date(endYear, 2, 31, 23, 59, 59);
    return d >= startDate && d <= endDate;
  };

  const fyFilteredPatients = useMemo(() => {
    if (selectedFY === "All") return patients;
    return patients.filter((p) => {
      const regYear = p.registrationId ? parseInt(p.registrationId.substring(0, 4), 10) : 0;
      const regMonth = p.registrationId ? parseInt(p.registrationId.substring(5, 7), 10) : 0;
      if (regYear && regMonth) {
        const fyStart = regMonth >= 4 ? regYear : regYear - 1;
        return `${fyStart}-${fyStart + 1}` === selectedFY;
      }
      return isDateInFY(p.createdAt, selectedFY);
    });
  }, [patients, selectedFY]);

  const fyFilteredExpenses = useMemo(() => {
    return expenses.filter((e) => isDateInFY(e.date, selectedFY));
  }, [expenses, selectedFY]);

  const allocatedPaymentEvents = useMemo(() => {
    const events: {
      patientId: string;
      monthKey: string;
      monthNum: number;
      fyKey: string;
      consultAmt: number;
      iopaAmt: number;
      treatmentAmt: number;
      totalAmt: number;
    }[] = [];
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
      let remConsult = consultCharge;
      let remIopa = iopaCharge;
      let receiptsSum = 0;
      patReceipts.forEach((rec) => {
        const amt = Number(rec.amount) || 0;
        if (amt <= 0) return;
        receiptsSum += amt;
        const recDate = parseClinicDate(rec.date, rec.isoDate || rec.created_at || p.createdAt);
        const mKey = getMonthKeyFromDate(recDate, p.registrationId);
        const mNum = parseInt(mKey.substring(5, 7), 10) || 4;
        const fKey = getFYKeyFromDate(recDate, p.registrationId);
        const cAlloc = Math.min(amt, remConsult);
        remConsult = Math.max(0, remConsult - cAlloc);
        const remAfterConsult = amt - cAlloc;
        const iAlloc = Math.min(remAfterConsult, remIopa);
        remIopa = Math.max(0, remIopa - iAlloc);
        const tAlloc = Math.max(0, remAfterConsult - iAlloc);
        events.push({
          patientId: patId,
          monthKey: mKey,
          monthNum: mNum,
          fyKey: fKey,
          consultAmt: cAlloc,
          iopaAmt: iAlloc,
          treatmentAmt: tAlloc,
          totalAmt: amt,
        });
      });
      const patientPaidTotal = Number(p.totalPaid) || 0;
      const unrecordedPaid = Math.max(0, patientPaidTotal - receiptsSum);
      if (unrecordedPaid > 0) {
        const regDate = parseClinicDate(p.createdAt, p.createdAt);
        const mKey = getMonthKeyFromDate(regDate, p.registrationId);
        const mNum = parseInt(mKey.substring(5, 7), 10) || 4;
        const fKey = getFYKeyFromDate(regDate, p.registrationId);
        const cAlloc = Math.min(unrecordedPaid, remConsult);
        const remAfterConsult = unrecordedPaid - cAlloc;
        const iAlloc = Math.min(remAfterConsult, remIopa);
        const tAlloc = Math.max(0, remAfterConsult - iAlloc);
        events.push({
          patientId: patId,
          monthKey: mKey,
          monthNum: mNum,
          fyKey: fKey,
          consultAmt: cAlloc,
          iopaAmt: iAlloc,
          treatmentAmt: tAlloc,
          totalAmt: unrecordedPaid,
        });
      }
    });
    return events;
  }, [patients, bills, receipts]);

  const availableMonths = useMemo(() => {
    const mSet = new Set<string>();
    mSet.add(new Date().toISOString().substring(0, 7));
    allocatedPaymentEvents.forEach((ev) => mSet.add(ev.monthKey));
    return Array.from(mSet).sort().reverse();
  }, [allocatedPaymentEvents]);

  const fyCollectionSplit = useMemo(() => {
    const filtered =
      selectedFY === "All"
        ? allocatedPaymentEvents
        : allocatedPaymentEvents.filter((ev) => ev.fyKey === selectedFY);
    return filtered.reduce(
      (acc, ev) => {
        acc.consultation += ev.consultAmt;
        acc.iopa += ev.iopaAmt;
        acc.treatment += ev.treatmentAmt;
        acc.total += ev.totalAmt;
        return acc;
      },
      { consultation: 0, iopa: 0, treatment: 0, total: 0 }
    );
  }, [allocatedPaymentEvents, selectedFY]);

  const monthlyCollectionSplit = useMemo(() => {
    const filtered = allocatedPaymentEvents.filter((ev) => ev.monthKey === selectedMonthKey);
    return filtered.reduce(
      (acc, ev) => {
        acc.consultation += ev.consultAmt;
        acc.iopa += ev.iopaAmt;
        acc.treatment += ev.treatmentAmt;
        acc.total += ev.totalAmt;
        return acc;
      },
      { consultation: 0, iopa: 0, treatment: 0, total: 0 }
    );
  }, [allocatedPaymentEvents, selectedMonthKey]);

  const totalRevenueCollected = fyCollectionSplit.total;
  const totalClinicExpenses = useMemo(() => {
    return fyFilteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [fyFilteredExpenses]);
  const netClinicMargin = totalRevenueCollected - totalClinicExpenses;

  const dayEndStats = useMemo(() => {
    const matchedReceipts = receipts.filter((r) => {
      const rDate = parseClinicDate(r.date, r.isoDate || r.created_at);
      if (!rDate) return false;
      return rDate.toISOString().split("T")[0] === cashCloseDate;
    });
    const matchedExpenses = expenses.filter((e) => {
      const eDate = parseClinicDate(e.date, e.isoDate || e.created_at);
      if (!eDate) return false;
      return eDate.toISOString().split("T")[0] === cashCloseDate;
    });
    let cashTotal = 0;
    let upiTotal = 0;
    let bankTotal = 0;
    let cardTotal = 0;
    let chequeTotal = 0;
    let totalCollectedToday = 0;
    matchedReceipts.forEach((r) => {
      const amt = Number(r.amount) || 0;
      totalCollectedToday += amt;
      const mode = (r.modeOfPayment || r.mode_of_payment || r.paymentMode || "Cash").toLowerCase();
      if (mode.includes("upi")) upiTotal += amt;
      else if (mode.includes("bank") || mode.includes("transfer")) bankTotal += amt;
      else if (mode.includes("card")) cardTotal += amt;
      else if (mode.includes("cheque")) chequeTotal += amt;
      else cashTotal += amt;
    });
    let totalExpensesToday = 0;
    matchedExpenses.forEach((e) => {
      totalExpensesToday += Number(e.amount) || 0;
    });
    const netCashDrawer = cashTotal - totalExpensesToday;
    return {
      matchedReceipts,
      matchedExpenses,
      cashTotal,
      upiTotal,
      bankTotal,
      cardTotal,
      chequeTotal,
      totalCollectedToday,
      totalExpensesToday,
      netCashDrawer,
    };
  }, [receipts, expenses, cashCloseDate]);

  const balanceDuePatients = useMemo(() => {
    return fyFilteredPatients.filter((p) => (p.outstandingBalance || 0) > 0);
  }, [fyFilteredPatients]);

  const activeSplitStats = periodMode === "month" ? monthlyCollectionSplit : fyCollectionSplit;
  const getPercentage = (part: number, total: number) => {
    if (!total || total <= 0) return 0;
    return Math.round((part / total) * 100);
  };

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200 no-print">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <LineChart className="size-3 text-blue-600" />
            Practice Intelligence &amp; Financial Growth Dashboard
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Clinic Financial &amp; Clinical Analysis</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-2xs hover:border-slate-300 transition-colors">
            <Calendar className="size-3.5 text-blue-600" />
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">FY:</span>
            <select
              value={selectedFY}
              onChange={(e) => setSelectedFY(e.target.value)}
              className="bg-transparent text-xs font-bold font-mono tabular-nums text-slate-900 outline-none cursor-pointer"
            >
              {availableFinancialYears.map((fy) => (
                <option key={fy} value={fy}>
                  {fy}
                </option>
              ))}
              <option value="All">All Time</option>
            </select>
          </div>

          {/* MASTER A4 PRINT BUTTON */}
          <button
            type="button"
            onClick={() => setShowPrintModal("executive")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition cursor-pointer"
          >
            <Printer className="size-3.5" />
            <span>Print A4 Executive Report</span>
          </button>
        </div>
      </div>

      {/* 2. TOP-LEVEL FINANCIAL HEALTH KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="bg-gradient-to-br from-emerald-50/50 to-white p-4.5 rounded-2xl border border-emerald-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Revenue Collected
            </span>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-2xs">
              <IndianRupee className="size-4" />
            </span>
          </div>
          <p className="font-mono tabular-nums text-2xl font-extrabold text-emerald-600 mt-2">
            ₹{totalRevenueCollected.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-slate-400 font-medium mt-1">
            Settled receipts &amp; instalments (FY {selectedFY})
          </span>
        </div>
        <div className="bg-gradient-to-br from-rose-50/50 to-white p-4.5 rounded-2xl border border-rose-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Clinic Expenses
            </span>
            <span className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-100 shadow-2xs">
              <Wallet className="size-4" />
            </span>
          </div>
          <p className="font-mono tabular-nums text-2xl font-extrabold text-rose-600 mt-2">
            ₹{totalClinicExpenses.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-slate-400 font-medium mt-1">
            Lab, materials, salaries &amp; overheads (FY {selectedFY})
          </span>
        </div>
        <div className="bg-gradient-to-br from-blue-50/50 to-white p-4.5 rounded-2xl border border-blue-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Net Clinic Balance Margin
            </span>
            <span className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 shadow-2xs">
              <TrendingUp className="size-4" />
            </span>
          </div>
          <p
            className={`font-mono tabular-nums text-2xl font-extrabold mt-2 ${
              netClinicMargin >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            ₹{netClinicMargin.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-slate-400 font-medium mt-1">
            Net earnings after operating expenses
          </span>
        </div>
        <div
          onClick={() => setActiveSectionTab("dues")}
          className="bg-gradient-to-br from-amber-50/50 to-white p-4.5 rounded-2xl border border-amber-100 shadow-xs flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Outstanding Patient Dues
            </span>
            <span className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 shadow-2xs group-hover:scale-105 transition-transform">
              <AlertCircle className="size-4" />
            </span>
          </div>
          <p className="font-mono tabular-nums text-2xl font-extrabold text-amber-500 mt-2">
            ₹{balanceDuePatients.reduce((sum, p) => sum + (p.outstandingBalance || 0), 0).toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-amber-700 font-bold mt-1 flex items-center justify-between">
            <span>{balanceDuePatients.length} patient case(s) with pending balance</span>
            <ArrowRight className="size-3 text-amber-500 group-hover:translate-x-1 transition-transform" />
          </span>
        </div>
      </div>

      {/* 3. ORGANIZED NAVIGATION TABS */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSectionTab("collection")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeSectionTab === "collection"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <IndianRupee className="size-3.5" />
            <span>1. Collection &amp; 3-Way Split</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSectionTab("procedureMatrix")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeSectionTab === "procedureMatrix"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Stethoscope className="size-3.5" />
            <span>2. Procedure Revenue Matrix</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSectionTab("cashClose")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeSectionTab === "cashClose"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs"
                : "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
            }`}
          >
            <Calculator className="size-3.5" />
            <span>3. Day-End Cash-Close &amp; Reconciliation</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSectionTab("dues")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeSectionTab === "dues"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <AlertCircle className="size-3.5" />
            <span>4. Balance Due ({balanceDuePatients.length})</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => setActiveSectionTab("all")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-all cursor-pointer ${
            activeSectionTab === "all"
              ? "bg-slate-900 text-white border-slate-900 shadow-xs"
              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <Layers className="size-3.5" />
          <span>Show All on One Page</span>
        </button>
      </div>

      {/* TAB 1: 3-WAY CLINIC COLLECTION */}
      {(activeSectionTab === "collection" || activeSectionTab === "all") && (
        <div className="space-y-5 no-print">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 border border-blue-200/60 shadow-2xs">
                  <PieChart className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Clinic Collection Summary (1. Consultation · 2. IOPA · 3. Treatment Cost)
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Switch between <strong>Monthly</strong> and <strong>Financial Yearly</strong> to inspect itemized collections.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {periodMode === "month" && (
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Select Month:</span>
                    <select
                      value={selectedMonthKey}
                      onChange={(e) => setSelectedMonthKey(e.target.value)}
                      className="bg-transparent text-xs font-mono tabular-nums font-extrabold text-blue-700 outline-none cursor-pointer"
                    >
                      {availableMonths.map((mKey) => (
                        <option key={mKey} value={mKey}>
                          {mKey}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs font-bold gap-1 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setPeriodMode("month")}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      periodMode === "month"
                        ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMode("financialYear")}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      periodMode === "financialYear"
                        ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Financial Yearly
                  </button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/60 to-white p-4 flex flex-col justify-between shadow-2xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  {periodMode === "month"
                    ? `Monthly Collection (${selectedMonthKey})`
                    : `Financial Year Collection (${selectedFY})`}
                </span>
                <p className="font-mono tabular-nums text-2xl font-extrabold text-emerald-600 mt-2">
                  ₹{loading ? "..." : activeSplitStats.total.toLocaleString("en-IN")}
                </p>
                <span className="text-[11px] text-slate-400 font-medium mt-1">
                  FY {selectedFY} Total: ₹{fyCollectionSplit.total.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    1. Consultation
                  </span>
                  <span className="text-[10px] font-mono tabular-nums font-extrabold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                    {getPercentage(activeSplitStats.consultation, activeSplitStats.total)}%
                  </span>
                </div>
                <p className="font-mono tabular-nums text-xl font-extrabold text-slate-900">
                  ₹{loading ? "..." : activeSplitStats.consultation.toLocaleString("en-IN")}
                </p>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-500"
                    style={{
                      width: `${getPercentage(activeSplitStats.consultation, activeSplitStats.total)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">
                  FY {selectedFY}: ₹{fyCollectionSplit.consultation.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    2. IOPA Charges
                  </span>
                  <span className="text-[10px] font-mono tabular-nums font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                    {getPercentage(activeSplitStats.iopa, activeSplitStats.total)}%
                  </span>
                </div>
                <p className="font-mono tabular-nums text-xl font-extrabold text-slate-900">
                  ₹{loading ? "..." : activeSplitStats.iopa.toLocaleString("en-IN")}
                </p>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                    style={{
                      width: `${getPercentage(activeSplitStats.iopa, activeSplitStats.total)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">
                  FY {selectedFY}: ₹{fyCollectionSplit.iopa.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    3. Treatment Cost
                  </span>
                  <span className="text-[10px] font-mono tabular-nums font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md">
                    {getPercentage(activeSplitStats.treatment, activeSplitStats.total)}%
                  </span>
                </div>
                <p className="font-mono tabular-nums text-xl font-extrabold text-emerald-600">
                  ₹{loading ? "..." : activeSplitStats.treatment.toLocaleString("en-IN")}
                </p>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                    style={{
                      width: `${getPercentage(activeSplitStats.treatment, activeSplitStats.total)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">
                  FY {selectedFY}: ₹{fyCollectionSplit.treatment.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROCEDURE-WISE CLINICAL CASES, REVENUE & OUTSTANDING MATRIX */}
      {(activeSectionTab === "procedureMatrix" || activeSectionTab === "all") && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs space-y-0 no-print">
          <div className="p-4.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Stethoscope className="size-4 text-blue-600" />
                Procedure-Wise Clinical Cases, Revenue &amp; Outstanding Matrix ({selectedFY})
              </h3>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Comprehensive performance breakdown across Endodontics, Implants, Extractions, and Prosthetics.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600 tracking-wider">
                <tr>
                  <th className="px-4 py-3">Specialty / Department</th>
                  <th className="px-4 py-3 text-center">Total Cases</th>
                  <th className="px-4 py-3 text-center">Completed</th>
                  <th className="px-4 py-3 text-center">In-Progress</th>
                  <th className="px-4 py-3 text-right">Revenue (₹)</th>
                  <th className="px-4 py-3 text-right">Outstanding (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {Object.entries(procedureCategoryMetrics).map(([catName, m]) => (
                  <tr key={catName} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-bold text-slate-900 flex items-center gap-2">
                      <span className="size-2 rounded-full bg-blue-600 shrink-0" />
                      <span>{catName}</span>
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold text-slate-800">
                      {m.count}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-mono font-bold text-[10px] border border-emerald-200">
                        {m.completedCount}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-mono font-bold text-[10px] border border-amber-200">
                        {m.pendingCount}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-extrabold text-slate-900">
                      ₹{m.revenue.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-amber-700">
                      ₹{m.outstanding.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: DAY-END PRACTICE CASH-CLOSE */}
      {(activeSectionTab === "cashClose" || activeSectionTab === "all") && (
        <div className="space-y-5 no-print">
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-700 border border-emerald-200/60 shadow-2xs">
                  <Calculator className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Automated Day-End Practice Cash-Close &amp; Reconciliation
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 shadow-2xs">
                  <Calendar className="size-3.5 text-emerald-600" />
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Audit Date:</span>
                  <input
                    type="date"
                    value={cashCloseDate}
                    onChange={(e) => setCashCloseDate(e.target.value)}
                    className="bg-transparent text-xs font-mono tabular-nums font-bold text-emerald-700 outline-none cursor-pointer"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowPrintModal("dayend")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  <span>Print Day-End Close</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
                  Total Collected ({cashCloseDate})
                </span>
                <p className="font-mono tabular-nums text-2xl font-extrabold text-emerald-700">
                  ₹{dayEndStats.totalCollectedToday.toLocaleString("en-IN")}
                </p>
                <div className="mt-2 text-[10px] space-y-0.5 text-slate-600 font-mono">
                  <p>Cash: ₹{dayEndStats.cashTotal} · UPI: ₹{dayEndStats.upiTotal}</p>
                  <p>Bank: ₹{dayEndStats.bankTotal} · Card: ₹{dayEndStats.cardTotal}</p>
                </div>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800 block mb-1">
                  Expenses Paid Today
                </span>
                <p className="font-mono tabular-nums text-2xl font-extrabold text-rose-600">
                  ₹{dayEndStats.totalExpensesToday.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-slate-500 font-medium mt-2 block">
                  Across {dayEndStats.matchedExpenses.length} payment voucher(s)
                </span>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 to-white p-4 shadow-2xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-950 block mb-1">
                  Net Cash Drawer Balance
                </span>
                <p className="font-mono tabular-nums text-2xl font-extrabold text-blue-700">
                  ₹{dayEndStats.netCashDrawer.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-slate-500 font-medium mt-2 block">
                  Physical Cash in drawer after day expenses
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: INCOMPLETE / BALANCE DUE PATIENTS */}
      {(activeSectionTab === "dues" || activeSectionTab === "all") && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs space-y-0 no-print">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 shadow-2xs">
                <AlertCircle className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Incomplete / Balance Due Patients
                </h2>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Patients with outstanding payment balances requiring follow-up.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPrintModal("dues")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 px-3.5 py-1.5 text-xs font-bold shadow-2xs transition cursor-pointer"
              >
                <Printer className="size-3.5" />
                <span>Print Dues Sheet</span>
              </button>
              <span className="rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-extrabold text-rose-700">
                {balanceDuePatients.length} Due Case(s)
              </span>
            </div>
          </div>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3.5 w-32">Reg ID</th>
                  <th className="px-5 py-3.5">Patient Name</th>
                  <th className="px-4 py-3.5">Mobile</th>
                  <th className="px-4 py-3.5 text-right">Total Charges (₹)</th>
                  <th className="px-4 py-3.5 text-right">Paid (₹)</th>
                  <th className="px-5 py-3.5 text-right">Outstanding Balance (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {balanceDuePatients.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400 font-medium">
                      All patient accounts are fully settled. Nil outstanding dues!
                    </td>
                  </tr>
                ) : (
                  balanceDuePatients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 font-mono tabular-nums font-bold text-blue-700">
                        <span className="bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                          {p.registrationId}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-xl bg-gradient-to-br from-amber-50 to-orange-100 text-amber-700 font-bold flex items-center justify-center shrink-0 border border-amber-200/60 shadow-2xs">
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-bold text-slate-900">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-slate-500 font-medium">{p.mobile}</td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-right text-slate-500 font-medium">
                        ₹{Number(p.totalCharges || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-right text-emerald-600 font-bold">
                        ₹{Number(p.totalPaid || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums font-extrabold text-right text-rose-600">
                        ₹{Number(p.outstandingBalance || 0).toLocaleString("en-IN")}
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
          A4 PRINTABLE MODAL ENGINE (EXECUTIVE, DAY-END CASH, DUES AUDIT)
         ===================================================================================== */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div className="w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="size-4 text-blue-600" />
                <span>
                  {showPrintModal === "executive" && `Practice Performance Report (FY ${selectedFY})`}
                  {showPrintModal === "dayend" && `Day-End Cash Reconciliation (${cashCloseDate})`}
                  {showPrintModal === "dues" && `Outstanding Dues Audit Sheet (${selectedFY})`}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPrintModal(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* PRINT CONTAINER WITH MASTER WRAPPER */}
            <div id="printable-slip-wrapper" className="bg-white p-2 sm:p-4 space-y-4 print:p-0 print:border-none">
              <div style={{ maxWidth: "190mm", margin: "0 auto", padding: "0 4mm" }} className="text-slate-900 leading-normal">
                <ClinicLetterhead compact={true} />

                {/* 1. EXECUTIVE REPORT TEMPLATE */}
                {showPrintModal === "executive" && (
                  <div className="space-y-4">
                    <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                      <span>EXECUTIVE CLINICAL &amp; FINANCIAL PERFORMANCE REPORT</span>
                      <span className="font-mono font-bold">PERIOD: FY {selectedFY}</span>
                    </div>

                    {/* Financial KPI Summary */}
                    <div className="grid grid-cols-3 gap-2 border border-slate-400 p-2.5 text-xs text-center">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Total Revenue</span>
                        <strong className="font-mono text-sm text-slate-900">₹{totalRevenueCollected.toLocaleString("en-IN")}</strong>
                      </div>
                      <div className="border-x border-slate-300">
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Total Operating Expenses</span>
                        <strong className="font-mono text-sm text-slate-900">₹{totalClinicExpenses.toLocaleString("en-IN")}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Net Retained Margin</span>
                        <strong className="font-mono text-sm text-slate-900">₹{netClinicMargin.toLocaleString("en-IN")}</strong>
                      </div>
                    </div>

                    {/* 3-Way Collection Split */}
                    <div className="space-y-1.5">
                      <span className="font-black text-[10.5px] uppercase tracking-wider block">
                        1. Revenue Breakdown (Consultation, Diagnostics &amp; Treatment)
                      </span>
                      <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                        <thead>
                          <tr style={{ backgroundColor: "#ffffff" }}>
                            <th className="p-1.5 border border-slate-400 font-bold text-slate-900">Category</th>
                            <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">Amount (₹)</th>
                            <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">Share (%)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1.5 border border-slate-400 font-semibold">1. Consultation Fees</td>
                            <td className="p-1.5 text-right font-mono font-bold border border-slate-400">₹{fyCollectionSplit.consultation.toLocaleString("en-IN")}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">{getPercentage(fyCollectionSplit.consultation, fyCollectionSplit.total)}%</td>
                          </tr>
                          <tr style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1.5 border border-slate-400 font-semibold">2. IOPA Radiograph Charges</td>
                            <td className="p-1.5 text-right font-mono font-bold border border-slate-400">₹{fyCollectionSplit.iopa.toLocaleString("en-IN")}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">{getPercentage(fyCollectionSplit.iopa, fyCollectionSplit.total)}%</td>
                          </tr>
                          <tr style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1.5 border border-slate-400 font-semibold">3. Dental Treatment &amp; Surgeries</td>
                            <td className="p-1.5 text-right font-mono font-bold border border-slate-400">₹{fyCollectionSplit.treatment.toLocaleString("en-IN")}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">{getPercentage(fyCollectionSplit.treatment, fyCollectionSplit.total)}%</td>
                          </tr>
                          <tr style={{ backgroundColor: "#ffffff" }} className="font-black">
                            <td className="p-1.5 border border-slate-400 uppercase">Total Settled Receipts</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">₹{fyCollectionSplit.total.toLocaleString("en-IN")}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">100%</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Procedure Department Matrix */}
                    <div className="space-y-1.5">
                      <span className="font-black text-[10.5px] uppercase tracking-wider block">
                        2. Department-Wise Clinical Performance Matrix
                      </span>
                      <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                        <thead>
                          <tr style={{ backgroundColor: "#ffffff" }}>
                            <th className="p-1.5 border border-slate-400 font-bold text-slate-900">Specialty</th>
                            <th className="p-1.5 text-center border border-slate-400 font-bold text-slate-900">Cases</th>
                            <th className="p-1.5 text-center border border-slate-400 font-bold text-slate-900">Done</th>
                            <th className="p-1.5 text-center border border-slate-400 font-bold text-slate-900">In-Progress</th>
                            <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">Revenue (₹)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(procedureCategoryMetrics).map(([catName, m]) => (
                            <tr key={catName} style={{ backgroundColor: "#ffffff" }}>
                              <td className="p-1.5 border border-slate-400 font-semibold">{catName}</td>
                              <td className="p-1.5 text-center font-mono border border-slate-400">{m.count}</td>
                              <td className="p-1.5 text-center font-mono border border-slate-400">{m.completedCount}</td>
                              <td className="p-1.5 text-center font-mono border border-slate-400">{m.pendingCount}</td>
                              <td className="p-1.5 text-right font-mono font-bold border border-slate-400">₹{m.revenue.toLocaleString("en-IN")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 2. DAY-END CASH CLOSE TEMPLATE */}
                {showPrintModal === "dayend" && (
                  <div className="space-y-4">
                    <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                      <span>DAILY PRACTICE CASH-CLOSE &amp; RECONCILIATION STATEMENT</span>
                      <span className="font-mono font-bold">DATE: {cashCloseDate}</span>
                    </div>

                    <div className="border border-slate-400 p-3 space-y-2.5 text-xs">
                      <div className="flex justify-between border-b border-slate-300 pb-1.5 font-bold">
                        <span>Gross Collection Received Today:</span>
                        <span className="font-mono font-black text-sm">₹{dayEndStats.totalCollectedToday.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-slate-700">
                        <p>• Cash In Hand: <strong className="font-mono text-slate-900">₹{dayEndStats.cashTotal.toLocaleString("en-IN")}</strong></p>
                        <p>• UPI / Digital: <strong className="font-mono text-slate-900">₹{dayEndStats.upiTotal.toLocaleString("en-IN")}</strong></p>
                        <p>• Direct Bank Transfer: <strong className="font-mono text-slate-900">₹{dayEndStats.bankTotal.toLocaleString("en-IN")}</strong></p>
                        <p>• Card / POS: <strong className="font-mono text-slate-900">₹{dayEndStats.cardTotal.toLocaleString("en-IN")}</strong></p>
                      </div>

                      <div className="border-t border-slate-300 pt-2 flex justify-between text-rose-700 font-bold">
                        <span>Less: Cash Expenses / Disbursements Today:</span>
                        <span className="font-mono">-₹{dayEndStats.totalExpensesToday.toLocaleString("en-IN")}</span>
                      </div>

                      <div className="border-t-2 border-slate-400 pt-2 flex justify-between font-black text-sm text-slate-900">
                        <span>NET CASH DRAWER CLOSING BALANCE:</span>
                        <span className="font-mono text-base">₹{dayEndStats.netCashDrawer.toLocaleString("en-IN")}</span>
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-500 italic">
                      * Verified that physical cash in the clinic register matches the closing drawer balance after deducting same-day expenses.
                    </p>
                  </div>
                )}

                {/* 3. DUES AUDIT SHEET TEMPLATE */}
                {showPrintModal === "dues" && (
                  <div className="space-y-4">
                    <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                      <span>OUTSTANDING PATIENT DUES AUDIT &amp; FOLLOW-UP SHEET</span>
                      <span className="font-mono font-bold">CASES: {balanceDuePatients.length}</span>
                    </div>

                    <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                      <thead>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <th className="p-1.5 w-8 text-center border border-slate-400 font-bold text-slate-900">#</th>
                          <th className="p-1.5 w-24 border border-slate-400 font-bold text-slate-900">Reg ID</th>
                          <th className="p-1.5 border border-slate-400 font-bold text-slate-900">Patient Name</th>
                          <th className="p-1.5 w-28 border border-slate-400 font-bold text-slate-900">Mobile</th>
                          <th className="p-1.5 text-right w-24 border border-slate-400 font-bold text-slate-900">Total (₹)</th>
                          <th className="p-1.5 text-right w-24 border border-slate-400 font-bold text-slate-900">Paid (₹)</th>
                          <th className="p-1.5 text-right w-28 border border-slate-400 font-bold text-slate-900">Balance Due (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {balanceDuePatients.map((p, idx) => (
                          <tr key={p.id} style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1.5 text-center font-mono border border-slate-400">{idx + 1}</td>
                            <td className="p-1.5 font-mono font-bold border border-slate-400">{p.registrationId}</td>
                            <td className="p-1.5 font-bold border border-slate-400">{p.name}</td>
                            <td className="p-1.5 font-mono border border-slate-400">{p.mobile}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">₹{p.totalCharges || 0}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">₹{p.totalPaid || 0}</td>
                            <td className="p-1.5 text-right font-mono font-black border border-slate-400">₹{p.outstandingBalance || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Doctor Attestation Footer */}
                <div className="pt-8 border-t border-slate-300 flex items-end justify-between text-xs mt-6">
                  <div className="text-left text-[10px] text-slate-500 font-mono">
                    <p>Generated: {new Date().toLocaleDateString("en-IN")}</p>
                    <p>Official Practice Audit Statement</p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-slate-900 text-xs">
                      Dr. Hrishikesh Ghule / Dr. Ashwini Ghule
                    </p>
                    <p className="text-[10px] text-slate-600 font-medium">
                      Authorized Clinic Stamp &amp; Attestation
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Modal Actions */}
            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 no-print mt-4">
              <button
                type="button"
                onClick={() => setShowPrintModal(null)}
                className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4.5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition cursor-pointer"
              >
                <Printer className="size-3.5" />
                <span>Print Document</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}