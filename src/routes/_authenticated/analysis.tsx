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
  SlidersHorizontal,
  Check,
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
  getCurrentUserSession,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import * as XLSX from "xlsx";

export const Route = createFileRoute("/_authenticated/analysis")({
  component: AnalysisPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const EXPENSES_STORAGE_KEY = "clinic_expenses_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";

interface AnalysisPrintConfig {
  financialKpis: boolean;
  collectionSplit: boolean;
  procedureMatrix: boolean;
  multiYearGrowth: boolean;
  dayEndCash: boolean;
  pipelineConversion: boolean;
  duesList: boolean;
}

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
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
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
  const currentUser = getCurrentUserSession();
  const isReceptionist = currentUser?.role?.toLowerCase() === "receptionist";

  const [activeSectionTab, setActiveSectionTab] = useState<
    "collection" | "procedureMatrix" | "fyComparison" | "clinical" | "dues" | "cashClose" | "all"
  >("collection");
  const [periodMode, setPeriodMode] = useState<"month" | "financialYear">("month");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [selectedFY, setSelectedFY] = useState<string>("2026-2027");
  const [cashCloseDate, setCashCloseDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [loading, setLoading] = useState(true);

  // Print Modal State & Section-wise checkmark toggles
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printConfig, setPrintConfig] = useState<AnalysisPrintConfig>({
    financialKpis: true,
    collectionSplit: true,
    procedureMatrix: true,
    multiYearGrowth: true,
    dayEndCash: false,
    pipelineConversion: true,
    duesList: true,
  });

  const togglePrintSection = (key: keyof AnalysisPrintConfig) => {
    setPrintConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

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
    workdoneList.forEach((w: any) => {
      const procName = w.procedureDone || w.procedureName || w.procedure || "General Procedure";
      const cls = classifyProcedureText(procName);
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
        b.items.forEach((item: any) => {
          const procName = item.treatmentName || item.treatment || "General Procedure";
          const cls = classifyProcedureText(procName);
          const cat = cls.category;
          if (categories[cat]) {
            const itemTotal = Number(item.cost || item.amount || 0) * Number(item.qty || 1);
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
        if (typeof window !== "undefined") {
          const localRecs = localStorage.getItem(RECEIPTS_STORAGE_KEY);
          if (localRecs) {
            try { setReceipts(JSON.parse(localRecs)); } catch {}
          }
        }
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
    window.addEventListener("clinic_expenses_changed", loadCloudAnalyticsData);
    window.addEventListener("storage", loadCloudAnalyticsData);
    return () => {
      window.removeEventListener("clinic_expenses_changed", loadCloudAnalyticsData);
      window.removeEventListener("storage", loadCloudAnalyticsData);
    };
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
      const patBills = bills.filter((b) => String(b.patientId || (b as any).patient_id) === patId);
      const isComp = Boolean((p as any).isComplimentary);
      const waiveConsult = isComp || Boolean((p as any).waiveConsultation);
      const waiveIopa = isComp || Boolean((p as any).waiveIopa);
      const consultCharge = waiveConsult
        ? 0
        : patBills.length > 0
          ? patBills.reduce((s, b) => s + Number(b.consultationFee ?? (b as any).consultation_fee ?? 0), 0)
          : Number((p as any).consultationFee ?? 200);
      const iopaCharge = waiveIopa
        ? 0
        : patBills.length > 0
          ? patBills.reduce((s, b) => s + Number(b.iopaFee ?? (b as any).iopa_fee ?? 0), 0)
          : Number((p as any).iopaCharges ?? 0);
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

  const fyComparisonYearsList = useMemo(() => {
    return ["2024-2025", "2025-2026", "2026-2027"];
  }, []);

  const fyMonthlyComparisonMatrix = useMemo(() => {
    const matrix: Record<string, { months: Record<number, number>; fyTotal: number }> = {};
    fyComparisonYearsList.forEach((fy) => {
      matrix[fy] = {
        months: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 },
        fyTotal: 0,
      };
    });
    allocatedPaymentEvents.forEach((ev) => {
      if (!matrix[ev.fyKey]) {
        matrix[ev.fyKey] = {
          months: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 },
          fyTotal: 0,
        };
      }
      matrix[ev.fyKey].months[ev.monthNum] = (matrix[ev.fyKey].months[ev.monthNum] || 0) + ev.totalAmt;
      matrix[ev.fyKey].fyTotal += ev.totalAmt;
    });
    return matrix;
  }, [fyComparisonYearsList, allocatedPaymentEvents]);

  const threeYearOverlayMetrics = useMemo(() => {
    const getFYRevenue = (fyStr: string) => fyMonthlyComparisonMatrix[fyStr]?.fyTotal || 0;
    const rev24 = getFYRevenue("2024-2025");
    const rev25 = getFYRevenue("2025-2026");
    const rev26 = getFYRevenue("2026-2027");
    const getQuarterTotal = (fyStr: string, qMonths: number[]) => {
      const mData = fyMonthlyComparisonMatrix[fyStr]?.months || {};
      return qMonths.reduce((sum, m) => sum + (mData[m] || 0), 0);
    };
    const quarters = [
      { name: "Q1 (Apr–Jun)", months: [4, 5, 6] },
      { name: "Q2 (Jul–Sep)", months: [7, 8, 9] },
      { name: "Q3 (Oct–Dec)", months: [10, 11, 12] },
      { name: "Q4 (Jan–Mar)", months: [1, 2, 3] },
    ];
    const quarterMatrix = quarters.map((q) => ({
      name: q.name,
      fy24: getQuarterTotal("2024-2025", q.months),
      fy25: getQuarterTotal("2025-2026", q.months),
      fy26: getQuarterTotal("2026-2027", q.months),
    }));
    const yoyGrowth25 = rev24 > 0 ? Math.round(((rev25 - rev24) / rev24) * 100) : 0;
    const yoyGrowth26 = rev25 > 0 ? Math.round(((rev26 - rev25) / rev25) * 100) : 0;
    return {
      rev24,
      rev25,
      rev26,
      yoyGrowth25,
      yoyGrowth26,
      quarterMatrix,
    };
  }, [fyMonthlyComparisonMatrix]);

  const availableMonths = useMemo(() => {
    const mSet = new Set<string>();
    const now = new Date();
    mSet.add(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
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
    const toLocalIso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    const matchedReceipts = receipts.filter((r) => {
      const parsed = parseClinicDate(r.date, r.isoDate || r.created_at);
      return parsed ? toLocalIso(parsed) === cashCloseDate : false;
    });
    const matchedExpenses = expenses.filter((e) => {
      const parsed = parseClinicDate(e.date, e.isoDate || e.created_at);
      return parsed ? toLocalIso(parsed) === cashCloseDate : false;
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
      const mode = String(r.modeOfPayment || r.mode_of_payment || r.paymentMode || r.payment_mode || "Cash").trim().toLowerCase();

      if (mode.includes("upi")) upiTotal += amt;
      else if (mode.includes("bank") || mode.includes("transfer") || mode.includes("neft") || mode.includes("rtgs")) bankTotal += amt;
      else if (mode.includes("card") || mode.includes("pos")) cardTotal += amt;
      else if (mode.includes("cheque")) chequeTotal += amt;
      else cashTotal += amt;
    });

    let totalExpensesToday = 0;
    let cashExpensesToday = 0;

    matchedExpenses.forEach((e) => {
      const amt = Math.max(0, Number(e.amount) || 0);
      const mode = String(e.payment_mode || e.paymentMode || "Cash").trim().toLowerCase();
      const isPaid = (e.status || "Paid").toLowerCase() === "paid";

      if (isPaid) {
        totalExpensesToday += amt;
        const isCashMode = mode === "cash";
        if (isCashMode) {
          cashExpensesToday += amt;
        }
      }
    });

    const netCashDrawer = cashTotal - cashExpensesToday;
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
      cashExpensesToday,
      netCashDrawer,
    };
  }, [receipts, expenses, cashCloseDate]);

  const procedurePipelineAnalytics = useMemo(() => {
    const funnelMap: Record<
      string,
      { advisedCount: number; advisedVal: number; completedCount: number; completedVal: number }
    > = {};
    let totalAdvisedCount = 0;
    let totalAdvisedVal = 0;
    let totalCompletedCount = 0;
    let totalCompletedVal = 0;
    treatmentPlans.forEach((tp) => {
      const procs = tp.procedures || tp.items || [];
      procs.forEach((p: any) => {
        const name = (p.procedure || p.procedureName || p.title || "").trim() || "General Procedure";
        const cost = Number(p.cost || p.amount || 0);
        if (!funnelMap[name]) {
          funnelMap[name] = { advisedCount: 0, advisedVal: 0, completedCount: 0, completedVal: 0 };
        }
        funnelMap[name].advisedCount += 1;
        funnelMap[name].advisedVal += cost;
        totalAdvisedCount += 1;
        totalAdvisedVal += cost;
      });
    });
    workdoneList.forEach((w) => {
      const isCompleted = w.status === "Completed" || !w.status;
      if (!isCompleted) return;
      const rawProcs = (w as any).procedures || (w as any).procedure || (w as any).procedureName || (w as any).procedureDone || "General Procedure";
      const procNames = String(rawProcs)
        .split(/[,;\n]+/)
        .map((p) => p.trim())
        .filter(Boolean);
      const fee = Number((w as any).cost || (w as any).charges || (w as any).amount || 0);
      const perItemFee = procNames.length > 0 ? Math.round(fee / procNames.length) : fee;
      procNames.forEach((name) => {
        if (!funnelMap[name]) {
          funnelMap[name] = { advisedCount: 0, advisedVal: 0, completedCount: 0, completedVal: 0 };
        }
        funnelMap[name].completedCount += 1;
        funnelMap[name].completedVal += perItemFee;
        totalCompletedCount += 1;
        totalCompletedVal += perItemFee;
      });
    });
    const conversionRateCount =
      totalAdvisedCount > 0 ? Math.round((totalCompletedCount / totalAdvisedCount) * 100) : 0;
    const conversionRateVal =
      totalAdvisedVal > 0 ? Math.round((totalCompletedVal / totalAdvisedVal) * 100) : 0;
    const procedureBreakdown = Object.entries(funnelMap)
      .map(([name, data]) => ({
        name,
        ...data,
        velocityPercent:
          data.advisedCount > 0
            ? Math.round((data.completedCount / data.advisedCount) * 100)
            : data.completedCount > 0
              ? 100
              : 0,
      }))
      .sort((a, b) => b.advisedVal - a.advisedVal);
    return {
      totalAdvisedCount,
      totalAdvisedVal,
      totalCompletedCount,
      totalCompletedVal,
      conversionRateCount,
      conversionRateVal,
      procedureBreakdown,
    };
  }, [treatmentPlans, workdoneList]);

  const balanceDuePatients = useMemo(() => {
    return fyFilteredPatients.filter((p) => (p.outstandingBalance || 0) > 0);
  }, [fyFilteredPatients]);

  const downloadCSV = (filename: string, csvContent: string) => {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportPatientsCSV = () => {
    const headers = [
      "Registration ID",
      "Patient Name",
      "Age",
      "Gender",
      "Mobile",
      "Consultation Fee",
      "IOPA Charges",
      "Treatment Charges",
      "Total Charges",
      "Total Paid",
      "Outstanding Balance",
    ];
    const rows = fyFilteredPatients.map((p) => [
      `"${p.registrationId}"`,
      `"${p.name}"`,
      p.age,
      `"${p.gender}"`,
      `"${p.mobile}"`,
      (p as any).consultationFee ?? 200,
      (p as any).iopaCharges ?? 0,
      (p as any).treatmentCharges ?? 0,
      p.totalCharges || 0,
      p.totalPaid || 0,
      p.outstandingBalance || 0,
    ]);
    const csvContent = [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    downloadCSV(`Patients-FY-${selectedFY}.csv`, csvContent);
  };

  const handleExportExpensesCSV = () => {
    const headers = ["Date", "Description", "Category", "Recipient", "Payment Mode", "Amount", "Status"];
    const rows = fyFilteredExpenses.map((e) => [
      `"${e.date}"`,
      `"${e.description || ""}"`,
      `"${e.category || ""}"`,
      `"${e.recipient || ""}"`,
      `"${e.payment_mode || e.paymentMode || ""}"`,
      e.amount || 0,
      `"${e.status || "Paid"}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    downloadCSV(`Expenses-FY-${selectedFY}.csv`, csvContent);
  };

  const activeSplitStats = periodMode === "month" ? monthlyCollectionSplit : fyCollectionSplit;
  const getPercentage = (part: number, total: number) => {
    if (!total || total <= 0) return 0;
    return Math.round((part / total) * 100);
  };

  if (isReceptionist) {
    return (
      <div className="p-8 max-w-lg mx-auto my-16 bg-white rounded-3xl border border-slate-200 shadow-xl space-y-4 text-center font-sans">
        <div className="size-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200 shadow-2xs">
          <AlertCircle className="size-7" />
        </div>
        <div>
          <h2 className="text-base font-extrabold text-slate-900">Restricted Access: Doctor Only</h2>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            Practice Intelligence, multi-year financial turnover, and audit dossiers are confidential and restricted to the Owner Dentist.
          </p>
        </div>
        <div className="pt-2">
          <a
            href="/dashboard"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-black text-white font-bold text-xs rounded-xl shadow-xs transition"
          >
            ← Return to Dashboard
          </a>
        </div>
      </div>
    );
  }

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
          {/* COMPREHENSIVE FINANCIAL AUDIT & CA TAX LEDGER EXPORT (.XLSX) */}
          <button
            type="button"
            onClick={() => {
              try {
                // 1. Data retrieval from local & cloud caches
                const rawBills = localStorage.getItem("clinic_bills_data") || localStorage.getItem("clinic_bills") || "[]";
                const rawReceipts = localStorage.getItem("clinic_receipts_data") || localStorage.getItem("clinic_receipts") || "[]";
                const rawExpenses = localStorage.getItem("clinic_expenses_data") || localStorage.getItem("clinic_expenses") || "[]";
                const rawConsultantPayouts = localStorage.getItem("clinic_consultant_payouts_data") || "[]";
                const rawLabOrders = localStorage.getItem("clinic_lab_orders_data") || "[]";

                const billsList: any[] = JSON.parse(rawBills);
                const receiptsList: any[] = JSON.parse(rawReceipts);
                const expensesList: any[] = JSON.parse(rawExpenses);
                const payoutsList: any[] = JSON.parse(rawConsultantPayouts);
                const labOrdersList: any[] = JSON.parse(rawLabOrders);

                // Filter by Selected Financial Year
                const isSelectedFY = (dateStr?: string) => {
                  if (!dateStr || selectedFY === "All") return true;
                  const d = parseClinicDate(dateStr);
                  if (!d || isNaN(d.getTime())) return true;
                  const [startY, endY] = selectedFY.split("-").map(Number);
                  const start = new Date(startY, 3, 1);
                  const end = new Date(endY, 2, 31, 23, 59, 59);
                  return d >= start && d <= end;
                };

                const fyReceipts = receiptsList.filter((r) => isSelectedFY(r.date || r.isoDate || r.created_at));
                const fyExpenses = expensesList.filter((e) => isSelectedFY(e.date || e.created_at));
                const fyPayouts = payoutsList.filter((p) => isSelectedFY(p.settledDate || p.createdAt));
                const fyLabOrders = labOrdersList.filter((l) => isSelectedFY(l.dispatchDate || l.expectedDate));

                // SHEET 1: CA P&L TAX SUMMARY (Tax Auditor Snapshot - Zero Double-Deduction)
                const nonPayoutFyExpenses = fyExpenses.filter(
                  (e) => !String(e.id || "").startsWith("payout-") && String(e.category || "").toLowerCase() !== "consultant doctor fees"
                );
                const expenseLoggedConsultants = fyExpenses
                  .filter((e) => String(e.id || "").startsWith("payout-") || String(e.category || "").toLowerCase() === "consultant doctor fees")
                  .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

                const totalGrossIncome = fyReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
                const totalRegularExpenses = nonPayoutFyExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
                const rawPayoutsTableSum = fyPayouts.reduce((sum, p) => sum + (Number(p.consultantFee) || 0), 0);
                const totalConsultantFees = Math.max(expenseLoggedConsultants, rawPayoutsTableSum);
                const totalLabCostLogged = fyLabOrders.reduce((sum, l) => sum + (Number(l.cost) || 0), 0);
                const totalAllOutgoings = totalRegularExpenses + totalConsultantFees;
                const netTaxableSurplus = totalGrossIncome - totalAllOutgoings;

                // Category-wise expense grouping for CA classification
                const expenseBreakdown: Record<string, number> = {};
                nonPayoutFyExpenses.forEach((e) => {
                  const cat = e.category || "General / Miscellaneous";
                  expenseBreakdown[cat] = (expenseBreakdown[cat] || 0) + (Number(e.amount) || 0);
                });
                if (totalConsultantFees > 0) {
                  expenseBreakdown["Consultant Doctor Fees"] = totalConsultantFees;
                }

                const sheet1Summary = [
                  { "Particulars": "CLINICAL FINANCIAL & TAX SUMMARY REPORT", "Amount (₹)": `FY ${selectedFY}` },
                  { "Particulars": "Gross Patient Receipts (Settled Revenue)", "Amount (₹)": totalGrossIncome },
                  { "Particulars": "Less: Clinical & Operating Expenses", "Amount (₹)": totalRegularExpenses },
                  { "Particulars": "Less: Visiting Consultant Doctor Payouts", "Amount (₹)": totalConsultantFees },
                  { "Particulars": "Total Allowable Practice Deductions/Expenditure", "Amount (₹)": totalAllOutgoings },
                  { "Particulars": "Net Practice Surplus / Taxable Profit", "Amount (₹)": netTaxableSurplus },
                  { "Particulars": "----------------------------------------", "Amount (₹)": "-----------------" },
                  { "Particulars": "MAJOR HEAD-WISE EXPENSE SPLIT:", "Amount (₹)": "" },
                  ...Object.entries(expenseBreakdown).map(([cat, amt]) => ({
                    "Particulars": `Head: ${cat}`,
                    "Amount (₹)": amt,
                  })),
                  { "Particulars": "Total Lab Orders Value (Reference)", "Amount (₹)": totalLabCostLogged },
                ];

                // SHEET 2: COMPLETE INCOME LEDGER (All Patient Inflow)
                const sheet2Income = fyReceipts.map((r, idx) => ({
                  "Sr No": idx + 1,
                  "Date": r.date || "",
                  "Receipt / Voucher No": r.receiptNo || `REC-${idx + 1}`,
                  "Registration ID": r.registrationId || "",
                  "Patient Name": r.patientName || "",
                  "Payment Mode": r.paymentMode || r.modeOfPayment || "Cash",
                  "Gross Received (₹)": Number(r.amount) || 0,
                  "Remarks / Notes": r.notes || "Treatment / Consultation Settlement",
                }));

                // SHEET 3: COMPLETE EXPENSE LEDGER (Salaries, Lab, Repairs, Electricity, Stationery)
                const sheet3Expenses = fyExpenses.map((e, idx) => ({
                  "Sr No": idx + 1,
                  "Date": e.date || "",
                  "Expense Category / Head": e.category || "Miscellaneous",
                  "Description / Particulars": e.description || "",
                  "Paid To (Vendor/Staff/Payee)": e.recipient || "—",
                  "Payment Mode": e.paymentMode || e.payment_mode || "Cash",
                  "Voucher Status": e.status || "Paid",
                  "Amount (₹)": Number(e.amount) || 0,
                }));

                // SHEET 4: CONSULTANT DOCTOR PAYOUTS LEDGER
                const sheet4Consultants = fyPayouts.map((p, idx) => ({
                  "Sr No": idx + 1,
                  "Date Settled": p.settledDate || p.createdAt || "—",
                  "Consultant Doctor Name": p.consultantName || "",
                  "Patient Name": p.patientName || "",
                  "Total Treatment Fee (₹)": Number(p.totalTreatmentFee) || 0,
                  "Payout Type": p.payoutType === "percentage" ? `${p.payoutRate}% Share` : "Fixed Fee",
                  "Consultant Professional Fee Paid (₹)": Number(p.consultantFee) || 0,
                  "Lab Deduction (₹)": Number(p.labCost) || 0,
                  "Clinic Retained Margin (₹)": Number(p.clinicRetainedAmount) || 0,
                  "Settlement Status": p.paymentStatus || "settled",
                  "Notes": p.notes || "",
                }));

                // SHEET 5: DENTAL LAB BILLS & ORDERS LEDGER
                const sheet5Lab = fyLabOrders.map((l, idx) => ({
                  "Sr No": idx + 1,
                  "Dispatch Date": l.dispatchDate || "",
                  "Slip No": l.slipNo || "",
                  "Lab Name": l.labName || "",
                  "Patient Name": l.patientName || "",
                  "Prosthesis / Job": l.prosthesisType || "",
                  "Tooth No": l.toothNo || "",
                  "Shade": l.shade || "",
                  "Delivery Status": l.status || "",
                  "Bill / Lab Cost (₹)": Number(l.cost) || 0,
                }));

                // 2. Create Multi-Sheet Workbook
                const workbook = XLSX.utils.book_new();

                const ws1 = XLSX.utils.json_to_sheet(sheet1Summary);
                XLSX.utils.book_append_sheet(workbook, ws1, "CA Tax Summary P&L");

                const ws2 = XLSX.utils.json_to_sheet(sheet2Income);
                XLSX.utils.book_append_sheet(workbook, ws2, "Income Receipts Ledger");

                const ws3 = XLSX.utils.json_to_sheet(sheet3Expenses);
                XLSX.utils.book_append_sheet(workbook, ws3, "Expense Ledger");

                const ws4 = XLSX.utils.json_to_sheet(sheet4Consultants);
                XLSX.utils.book_append_sheet(workbook, ws4, "Consultant Payouts");

                const ws5 = XLSX.utils.json_to_sheet(sheet5Lab);
                XLSX.utils.book_append_sheet(workbook, ws5, "Dental Lab Ledger");

                // 3. Download the CA Audit Workbook
                XLSX.writeFile(workbook, `Clinic_Financial_Audit_CA_Ledger_${selectedFY}.xlsx`);
              } catch (err) {
                console.error("CA Ledger export error:", err);
                alert("Financial CA Ledger export kartana samasya aali.");
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 shadow-2xs transition cursor-pointer"
          >
            <FileSpreadsheet className="size-3.5 text-emerald-700" />
            <span>Export CA Financial &amp; Tax Ledger (.xlsx)</span>
          </button>

          {/* MASTER COMPREHENSIVE ALL-MODULES MULTI-SHEET EXCEL EXPORT (.XLSX) */}
          <button
            type="button"
            onClick={() => {
              try {
                // १. clinicStore मधील सर्व डेटा सुरक्षितपणे वाचणे
                const rawPatients = localStorage.getItem("clinic_patients_data") || localStorage.getItem("clinic_patients") || "[]";
                const rawBills = localStorage.getItem("clinic_bills_data") || localStorage.getItem("clinic_bills") || "[]";
                const rawReceipts = localStorage.getItem("clinic_receipts_data") || localStorage.getItem("clinic_receipts") || "[]";
                const rawClinical = localStorage.getItem("clinic_clinical_records_data") || localStorage.getItem("clinic_clinical_records") || "[]";
                const rawRx = localStorage.getItem("clinic_prescriptions_data") || localStorage.getItem("clinic_prescriptions") || "[]";
                const rawPlans = localStorage.getItem("clinic_treatment_plans_data") || localStorage.getItem("clinic_treatment_plans") || "[]";
                const rawWork = localStorage.getItem("clinic_workdone_data") || localStorage.getItem("clinic_workdone") || "[]";
                const rawConsents = localStorage.getItem("clinic_consents_data") || "[]";
                const rawAppts = localStorage.getItem("clinic_appointments_data") || localStorage.getItem("clinic_appointments") || "[]";
                const rawReports = localStorage.getItem("clinic_reports_data") || localStorage.getItem("clinic_reports") || "[]";
                const rawExpenses = localStorage.getItem("clinic_expenses_data") || localStorage.getItem("clinic_expenses") || "[]";
                const rawLab = localStorage.getItem("clinic_lab_orders_data") || "[]";
                const rawMasterMeds = localStorage.getItem("clinic_medicines_master") || "[]";

                const patientsList: any[] = JSON.parse(rawPatients);
                const billsList: any[] = JSON.parse(rawBills);
                const receiptsList: any[] = JSON.parse(rawReceipts);
                const clinicalList: any[] = JSON.parse(rawClinical);
                const rxList: any[] = JSON.parse(rawRx);
                const plansList: any[] = JSON.parse(rawPlans);
                const workList: any[] = JSON.parse(rawWork);
                const consentsList: any[] = JSON.parse(rawConsents);
                const apptsList: any[] = JSON.parse(rawAppts);
                const reportsList: any[] = JSON.parse(rawReports);
                const expensesList: any[] = JSON.parse(rawExpenses);
                const labList: any[] = JSON.parse(rawLab);
                const medsList: any[] = JSON.parse(rawMasterMeds);

                // २. SHEET 1: PATIENTS 360 & CLINICAL PROFILE (सर्वसमावेशक पेशंट डॉसियर)
                const sheet1Data = patientsList.map((p) => {
                  const patId = String(p.id);
                  const pBills = billsList.filter((b) => String(b.patientId) === patId);
                  const pReceipts = receiptsList.filter((r) => String(r.patientId || r.patient_id) === patId);
                  const pClinical = clinicalList.filter((c) => String(c.patientId) === patId);
                  const pRx = rxList.filter((r) => String(r.patientId) === patId);
                  const pPlans = plansList.filter((tp) => String(tp.patientId) === patId);
                  const pWork = workList.filter((w) => String(w.patientId) === patId);
                  const pConsents = consentsList.filter((c) => String(c.patientId) === patId);
                  const pReports = reportsList.filter((rep) => String(rep.patientId) === patId);

                  // सर्व क्लिनिकल नोंदी एकत्र करणे
                  const clinicalSummary = pClinical.map((c) => 
                    `[${c.date || "—"}] CC: ${c.chiefComplaint || "—"} | Diag: ${(c.diagnosis || []).join(", ") || "—"} | Meds: ${c.medications || "—"}`
                  ).join(" ;; ");

                  // दिलेली सर्व प्रिस्क्रिप्शन्स एकत्र करणे
                  const rxSummary = pRx.map((rx) => {
                    const items = (rx.items || rx.medicines || []).map((m: any) => `${m.medicineName || m.name} (${m.dosage || m.timing})`).join(", ");
                    return `[${rx.date || "—"}] ${items}`;
                  }).join(" ;; ");

                  // ट्रीटमेंट प्लॅन्स
                  const planSummary = pPlans.map((tp) => {
                    const procs = (tp.procedures || tp.items || []).map((item: any) => `${item.procedureName || item.procedure || "Proc"} (₹${item.cost || 0})`).join(", ");
                    return `[${tp.date || "—"}] Total: ₹${tp.finalTreatmentCost || tp.totalAmount || 0} -> ${procs}`;
                  }).join(" ;; ");

                  // केलेले काम (Workdone)
                  const workSummary = pWork.map((w) => 
                    `[${w.date || "—"}] Tooth ${w.toothNo || "Gen"}: ${w.procedureDone} (${w.status || "Completed"})`
                  ).join(" ;; ");

                  // कन्सेंट्स
                  const consentSummary = pConsents.map((c) => 
                    `[${c.date || "—"}] ${c.procedureName} (Signed)`
                  ).join(" ;; ");

                  // रिपोर्ट्स
                  const reportSummary = pReports.map((rep) => 
                    `[${rep.date || "—"}] ${rep.reportType || "Report"}: ${rep.notes || "Recorded"}`
                  ).join(" ;; ");

                  // पेमेंट व्यवहार इतिहास (तारीख, रक्कम, मोड)
                  const paymentHistory = pReceipts.map((r) => 
                    `[${r.date || "—"}] ₹${r.amount} (${r.paymentMode || r.modeOfPayment || "Cash"})`
                  ).join(" ;; ");

                  const isFullySettled = (p.outstandingBalance || 0) <= 0;

                  return {
                    "Reg ID": p.registrationId || p.id,
                    "Patient Name": p.name || "",
                    "Age": p.age || "",
                    "Weight": p.weight || "—",
                    "Gender": p.gender || "",
                    "Mobile": p.mobile || "",
                    "Address": p.address || "",
                    "Referred By": p.referredBy || "Self",
                    "Reg Date": p.createdAt || "—",
                    "Consultation Fee (₹)": p.consultationFee ?? 200,
                    "Total Charges (₹)": p.totalCharges || 0,
                    "Total Paid (₹)": p.totalPaid || 0,
                    "Outstanding Due (₹)": p.outstandingBalance || 0,
                    "Settlement Status": isFullySettled ? "Fully Settled" : "Partial Due",
                    "Payment Mode History": paymentHistory || "None",
                    "Clinical Examination & History": clinicalSummary || "None",
                    "Prescriptions & Medicines": rxSummary || "None",
                    "Suggested & Preferred Plans": planSummary || "None",
                    "Work Done (Executed)": workSummary || "None",
                    "Digital Consents": consentSummary || "None",
                    "Reports & Diagnostics": reportSummary || "None",
                  };
                });

                // ३. SHEET 2: EXPENSES (खर्च व ओव्हरहेड्स)
                const sheet2Data = expensesList.map((e) => ({
                  "Date": e.date || "",
                  "Category": e.category || "General",
                  "Description": e.description || "",
                  "Recipient": e.recipient || "—",
                  "Payment Mode": e.paymentMode || e.payment_mode || "Cash",
                  "Amount (₹)": Number(e.amount || 0),
                  "Status": e.status || "Paid"
                }));

                // ४. SHEET 3: APPOINTMENTS (अपॉइंटमेंट्स शेड्युल)
                const sheet3Data = apptsList.map((a) => ({
                  "Date": a.date || "",
                  "Time Slot": a.timeSlot || "",
                  "Reg ID": a.registrationId || "",
                  "Patient Name": a.patientName || "",
                  "Visit Type": a.visitType || "",
                  "Status": a.status || "Scheduled",
                  "Notes": a.notes || ""
                }));

                // ५. SHEET 4: WORK DONE LEDGER (केलेल्या कामांची स्वतंत्र नोंद)
                const sheet4Data = workList.map((w) => ({
                  "Date": w.date || "",
                  "Reg ID": w.registrationId || "",
                  "Patient Name": w.patientName || "",
                  "Tooth No": w.toothNo || "General",
                  "Procedure Done": w.procedureDone || "",
                  "Status": w.status || "Completed",
                  "Doctor": w.performedBy || "Dr. Hrishikesh Ghule",
                  "Clinical Notes": w.clinicalNotes || ""
                }));

                // ६. SHEET 5: LAB ORDERS (लॅब ऑर्डर्स)
                const sheet5Data = labList.map((l) => ({
                  "Slip No": l.slipNo || "",
                  "Reg ID": l.registrationId || "",
                  "Patient Name": l.patientName || "",
                  "Tooth No": l.toothNo || "",
                  "Lab Name": l.labName || "",
                  "Prosthesis Type": l.prosthesisType || "",
                  "Shade": l.shade || "",
                  "Dispatch Date": l.dispatchDate || "",
                  "Expected Date": l.expectedDate || "",
                  "Status": l.status || "Impression Sent",
                  "Cost (₹)": l.cost || 0
                }));

                // ७. SHEET 6: PRACTICE KPI & METRICS SUMMARY (क्लिनिक ॲनालिसिस)
                const sheet6Data = [
                  { Metric: "Financial Year", Value: selectedFY },
                  { Metric: "Total Revenue Collected (₹)", Value: totalRevenueCollected },
                  { Metric: "Total Clinic Expenses (₹)", Value: totalClinicExpenses },
                  { Metric: "Net Operating Margin (₹)", Value: netClinicMargin },
                  { Metric: "Total Registered Patients", Value: patientsList.length },
                  { Metric: "Outstanding Balance Due Patients", Value: balanceDuePatients.length },
                  { Metric: "Total Dues Value (₹)", Value: balanceDuePatients.reduce((sum, p) => sum + (p.outstandingBalance || 0), 0) },
                ];

                // ८. वर्कबुक तयार करणे आणि शीट्स जोडणे
                const workbook = XLSX.utils.book_new();

                const ws1 = XLSX.utils.json_to_sheet(sheet1Data);
                XLSX.utils.book_append_sheet(workbook, ws1, "Patients 360 Dossier");

                const ws2 = XLSX.utils.json_to_sheet(sheet2Data);
                XLSX.utils.book_append_sheet(workbook, ws2, "Expenses");

                const ws3 = XLSX.utils.json_to_sheet(sheet3Data);
                XLSX.utils.book_append_sheet(workbook, ws3, "Appointments");

                const ws4 = XLSX.utils.json_to_sheet(sheet4Data);
                XLSX.utils.book_append_sheet(workbook, ws4, "Work Done Ledger");

                const ws5 = XLSX.utils.json_to_sheet(sheet5Data);
                XLSX.utils.book_append_sheet(workbook, ws5, "Lab Orders");

                const ws6 = XLSX.utils.json_to_sheet(sheet6Data);
                XLSX.utils.book_append_sheet(workbook, ws6, "Practice Analysis");

                // ९. .xlsx फाईल डाऊनलोड करणे
                XLSX.writeFile(workbook, `Clinic_Sparkle_Master_Workbook_${selectedFY}.xlsx`);
              } catch (err) {
                console.error("Master Excel export error:", err);
                alert("सर्वसमावेशक एक्सेल फाईल तयार करताना तांत्रिक अडचण आली.");
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 hover:opacity-95 px-4 py-2 text-xs font-bold text-white shadow-md transition cursor-pointer"
          >
            <FileSpreadsheet className="size-4" />
            <span>Export Complete Practice Excel (.xlsx)</span>
          </button>
          {/* MASTER A4 PRINT BUTTON */}
          <button
            type="button"
            onClick={() => setIsPrintModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer"
          >
            <Printer className="size-3.5" />
            <span>Print A4 Executive Report</span>
          </button>
        </div>
      </div>

      {/* 2. TOP-LEVEL FINANCIAL HEALTH KPI CARDS (CAPITALIZE EACH WORD) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print font-sans">
        {/* Card 1: Total Revenue Collected (Solid Emerald Jade) */}
        <div 
          style={{ backgroundColor: "#059669", color: "#ffffff" }}
          className="p-4.5 rounded-2xl shadow-md hover:shadow-lg transition-all flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-emerald-100">
              Total Revenue Collected
            </span>
            <span className="p-2 rounded-xl bg-white/20 text-white shadow-2xs">
              <IndianRupee className="size-4" />
            </span>
          </div>
          <p className="font-mono tabular-nums text-3xl font-black text-white mt-2">
            ₹{totalRevenueCollected.toLocaleString("en-IN")}
          </p>
          <div className="mt-2 pt-2 border-t border-white/20">
            <span className="text-[10px] text-emerald-100 font-bold block truncate">
              ▲ Settled Receipts &amp; Instalments (FY {selectedFY})
            </span>
          </div>
        </div>

        {/* Card 2: Total Clinic Expenses (Solid Coral Rose) */}
        <div 
          style={{ backgroundColor: "#E11D48", color: "#ffffff" }}
          className="p-4.5 rounded-2xl shadow-md hover:shadow-lg transition-all flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-rose-100">
              Total Clinic Expenses
            </span>
            <span className="p-2 rounded-xl bg-white/20 text-white shadow-2xs">
              <Wallet className="size-4" />
            </span>
          </div>
          <p className="font-mono tabular-nums text-3xl font-black text-white mt-2">
            ₹{totalClinicExpenses.toLocaleString("en-IN")}
          </p>
          <div className="mt-2 pt-2 border-t border-white/20">
            <span className="text-[10px] text-rose-100 font-bold block truncate">
              ● Materials, Salaries &amp; Overheads (FY {selectedFY})
            </span>
          </div>
        </div>

        {/* Card 3: Net Clinic Balance Margin (Pure White Crisp Card) */}
        <div 
          style={{ backgroundColor: "#ffffff" }}
          className="p-4.5 rounded-2xl border-2 border-slate-300 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-600">
              Net Clinic Balance Margin
            </span>
            <span className="p-2 rounded-xl bg-slate-100 text-blue-700 shadow-2xs">
              <TrendingUp className="size-4" />
            </span>
          </div>
          <p
            className={`font-mono tabular-nums text-3xl font-black mt-2 ${
              netClinicMargin >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            ₹{netClinicMargin.toLocaleString("en-IN")}
          </p>
          <div className="mt-2 pt-2 border-t border-slate-100">
            <span className="text-[10px] text-slate-500 font-bold block truncate">
              {netClinicMargin >= 0 ? "▲ Positive Operating Net Margin" : "▼ Negative Retained Cashflow"}
            </span>
          </div>
        </div>

        {/* Card 4: Outstanding Patient Dues (Vibrant Sunset Orange) */}
        <div
          onClick={() => setActiveSectionTab("dues")}
          style={{ backgroundColor: "#FF6A1A", color: "#ffffff" }}
          className="p-4.5 rounded-2xl shadow-md hover:shadow-xl transition-all flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-white/95">
              Outstanding Patient Dues
            </span>
            <span className="p-2 rounded-xl bg-white/20 text-white shadow-2xs group-hover:scale-105 transition-transform">
              <AlertCircle className="size-4" />
            </span>
          </div>
          <p className="font-mono tabular-nums text-3xl font-black text-white mt-2">
            ₹{balanceDuePatients.reduce((sum, p) => sum + (p.outstandingBalance || 0), 0).toLocaleString("en-IN")}
          </p>
          <div className="mt-2 pt-2 border-t border-white/25 flex items-center justify-between">
            <span className="text-[10px] font-bold text-white">
              ▲ {balanceDuePatients.length} Unsettled Case(s)
            </span>
            <ArrowRight className="size-3.5 text-white group-hover:translate-x-1 transition-transform" />
          </div>
        </div>
      </div>

      {/* 3. ORGANIZED NAVIGATION TABS - ALL 6 TABS PRESERVED */}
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
            onClick={() => setActiveSectionTab("fyComparison")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeSectionTab === "fyComparison"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <BarChart3 className="size-3.5" />
            <span>3. Multi-Year Growth (FY 24–27)</span>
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
            <span>4. Day-End Cash-Close</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSectionTab("clinical")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeSectionTab === "clinical"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Target className="size-3.5" />
            <span>5. Procedure Pipeline &amp; Conversion</span>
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
            <span>6. Balance Due ({balanceDuePatients.length})</span>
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

      {/* =====================================================================================
          TAB 1: 3-WAY CLINIC COLLECTION
         ===================================================================================== */}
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

      {/* =====================================================================================
          TAB 2: PROCEDURE-WISE CLINICAL CASES, REVENUE & OUTSTANDING MATRIX
         ===================================================================================== */}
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
            <table className="w-full text-left text-xs mobile-card-table">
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
                    <td data-label="Specialty" className="px-4 py-3 font-bold text-slate-900 flex items-center gap-2">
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

      {/* =====================================================================================
          TAB 3: MULTI-YEAR COMPARATIVE GROWTH OVERLAY (RESTORED COMPLETELY)
         ===================================================================================== */}
      {(activeSectionTab === "fyComparison" || activeSectionTab === "all") && (
        <div className="space-y-5 no-print">
          <div className="rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/50 via-white to-blue-50/30 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 bg-indigo-100/80 px-2.5 py-0.5 rounded-full inline-block mb-1">
                  Macro Growth Intelligence
                </span>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <span>3-Year Comparative Growth Overlay (FY 2024–25 to FY 2026–27)</span>
                  <Sparkles className="size-4 text-indigo-500" />
                </h3>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 font-mono font-bold text-xs flex items-center gap-1 shadow-2xs">
                <ArrowUpRight className="size-3.5" />
                <span>YoY Trend: {threeYearOverlayMetrics.yoyGrowth26 >= 0 ? `+${threeYearOverlayMetrics.yoyGrowth26}%` : `${threeYearOverlayMetrics.yoyGrowth26}%`}</span>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Baseline Year</span>
                <span className="font-extrabold text-xs text-slate-700 mt-0.5">FY 2024–2025</span>
                <p className="font-mono tabular-nums text-xl font-extrabold text-slate-900 mt-2">
                  ₹{threeYearOverlayMetrics.rev24.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-2xs flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Expansion Year</span>
                <span className="font-extrabold text-xs text-blue-900 mt-0.5">FY 2025–2026</span>
                <p className="font-mono tabular-nums text-xl font-extrabold text-blue-700 mt-2">
                  ₹{threeYearOverlayMetrics.rev25.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border-2 border-indigo-500 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">Current Year</span>
                <span className="font-black text-xs text-indigo-950 mt-0.5">FY 2026–2027</span>
                <p className="font-mono tabular-nums text-2xl font-black text-indigo-600 mt-2">
                  ₹{threeYearOverlayMetrics.rev26.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {/* Quarterly Growth Comparison Matrix */}
            <div className="rounded-2xl border border-indigo-200 bg-white overflow-hidden shadow-2xs mt-3">
              <div className="p-3 bg-indigo-50/60 border-b border-indigo-100 font-bold text-indigo-900 text-xs">
                Quarterly Revenue Trajectory (FY25 vs FY26 vs FY27)
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="p-2.5">Quarter Cycle</th>
                    <th className="p-2.5 text-right">FY 2024–25 (₹)</th>
                    <th className="p-2.5 text-right">FY 2025–26 (₹)</th>
                    <th className="p-2.5 text-right">FY 2026–27 (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {threeYearOverlayMetrics.quarterMatrix.map((q) => (
                    <tr key={q.name} className="hover:bg-slate-50/60">
                      <td className="p-2.5 font-bold text-slate-900">{q.name}</td>
                      <td className="p-2.5 text-right font-mono text-slate-600">₹{q.fy24.toLocaleString("en-IN")}</td>
                      <td className="p-2.5 text-right font-mono text-blue-700">₹{q.fy25.toLocaleString("en-IN")}</td>
                      <td className="p-2.5 text-right font-mono font-extrabold text-indigo-700">₹{q.fy26.toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================================
          TAB 4: DAY-END PRACTICE CASH-CLOSE
         ===================================================================================== */}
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
                  onClick={() => {
                    setPrintConfig({
                      financialKpis: false,
                      collectionSplit: false,
                      procedureMatrix: false,
                      multiYearGrowth: false,
                      dayEndCash: true,
                      pipelineConversion: false,
                      duesList: false,
                    });
                    setIsPrintModalOpen(true);
                  }}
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

      {/* =====================================================================================
          TAB 5: PROCEDURE PIPELINE & CONVERSION (RESTORED COMPLETELY)
         ===================================================================================== */}
      {(activeSectionTab === "clinical" || activeSectionTab === "all") && (
        <div className="space-y-5 no-print">
          <div className="rounded-3xl border-2 border-blue-200 bg-gradient-to-br from-blue-50/40 via-white to-indigo-50/30 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 bg-blue-100/80 px-2.5 py-0.5 rounded-full inline-block mb-1">
                  Treatment Conversion Intelligence
                </span>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <span>Procedure Pipeline vs. Conversion Velocity</span>
                  <Zap className="size-4 text-amber-500 fill-amber-500" />
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-blue-100 text-blue-900 font-mono font-bold text-xs shadow-2xs">
                  Case Acceptance: {procedurePipelineAnalytics.conversionRateCount}%
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 font-mono font-bold text-xs shadow-2xs">
                  Value Converted: {procedurePipelineAnalytics.conversionRateVal}%
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Stage 1: Advised</span>
                <p className="font-mono tabular-nums text-xl font-extrabold text-slate-900 mt-2">
                  ₹{procedurePipelineAnalytics.totalAdvisedVal.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-slate-500 font-semibold mt-1">
                  {procedurePipelineAnalytics.totalAdvisedCount} recommended procedure(s)
                </span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-2xs flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Stage 2: Pending</span>
                <p className="font-mono tabular-nums text-xl font-extrabold text-amber-600 mt-2">
                  ₹{Math.max(0, procedurePipelineAnalytics.totalAdvisedVal - procedurePipelineAnalytics.totalCompletedVal).toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-amber-700 font-medium mt-1">
                  Pipeline under execution
                </span>
              </div>
              <div className="bg-white p-4 rounded-2xl border-2 border-emerald-500 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600">Stage 3: Completed</span>
                <p className="font-mono tabular-nums text-2xl font-black text-emerald-600 mt-2">
                  ₹{procedurePipelineAnalytics.totalCompletedVal.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-emerald-700 font-bold mt-1">
                  {procedurePipelineAnalytics.totalCompletedCount} completed case(s)
                </span>
              </div>
            </div>

            {/* Detailed Funnel Procedure List */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs mt-3">
              <div className="p-3 bg-slate-50 border-b border-slate-200 font-bold text-slate-800 text-xs">
                Individual Procedure Acceptance &amp; Velocity (Advised vs. Executed)
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="p-2.5">Procedure Name</th>
                    <th className="p-2.5 text-center">Advised Qty</th>
                    <th className="p-2.5 text-center">Completed Qty</th>
                    <th className="p-2.5 text-right">Advised Value (₹)</th>
                    <th className="p-2.5 text-right">Realized Value (₹)</th>
                    <th className="p-2.5 text-right">Conversion (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {procedurePipelineAnalytics.procedureBreakdown.slice(0, 10).map((p) => (
                    <tr key={p.name} className="hover:bg-slate-50/60">
                      <td className="p-2.5 font-bold text-slate-900">{p.name}</td>
                      <td className="p-2.5 text-center font-mono">{p.advisedCount}</td>
                      <td className="p-2.5 text-center font-mono font-bold text-emerald-700">{p.completedCount}</td>
                      <td className="p-2.5 text-right font-mono">₹{p.advisedVal.toLocaleString("en-IN")}</td>
                      <td className="p-2.5 text-right font-mono font-bold text-emerald-700">₹{p.completedVal.toLocaleString("en-IN")}</td>
                      <td className="p-2.5 text-right font-mono font-black text-blue-700">{p.velocityPercent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================================
          TAB 6: INCOMPLETE / BALANCE DUE PATIENTS
         ===================================================================================== */}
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
                onClick={() => {
                  setPrintConfig({
                    financialKpis: false,
                    collectionSplit: false,
                    procedureMatrix: false,
                    multiYearGrowth: false,
                    dayEndCash: false,
                    pipelineConversion: false,
                    duesList: true,
                  });
                  setIsPrintModalOpen(true);
                }}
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
          COMPREHENSIVE SECTION-WISE SELECTIVE A4 PRINT MODAL
         ===================================================================================== */}
      {isPrintModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div className="w-full max-w-5xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[95vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full">
            {/* Modal Header Toolbar */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Printer className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    A4 Practice Audit &amp; Analysis Report Generator
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Selectively tick which sections to include in your physical printout.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  <span>Print Selected Sections</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-lg hover:bg-slate-100"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Interactive Section-Wise Toggles */}
            <div className="no-print rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 select-none shadow-2xs my-3">
              <span className="font-extrabold text-slate-800 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                <SlidersHorizontal className="size-3.5 text-blue-600" />
                Section-Wise Print Controls (Tick to Include):
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "financialKpis", label: "1. Key Financial KPIs" },
                  { key: "collectionSplit", label: "2. 3-Way Collection Split" },
                  { key: "procedureMatrix", label: "3. Procedure Revenue Matrix" },
                  { key: "multiYearGrowth", label: "4. Multi-Year Growth (FY25-27)" },
                  { key: "dayEndCash", label: "5. Day-End Cash-Close" },
                  { key: "pipelineConversion", label: "6. Pipeline & Funnel" },
                  { key: "duesList", label: "7. Balance Due Cases" },
                ].map((sec) => {
                  const isChecked = printConfig[sec.key as keyof AnalysisPrintConfig];
                  return (
                    <button
                      key={sec.key}
                      type="button"
                      onClick={() => togglePrintSection(sec.key as keyof AnalysisPrintConfig)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition-all cursor-pointer select-none shadow-2xs ${
                        isChecked
                          ? "bg-blue-600 text-white border-blue-700 shadow-xs"
                          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {isChecked ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                      {sec.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* MASTER PRINTABLE WRAPPER */}
            <div id="printable-slip-wrapper" className="bg-white p-2 sm:p-4 space-y-4 print:p-0 print:border-none">
              <div style={{ maxWidth: "190mm", margin: "0 auto", padding: "0 4mm" }} className="text-slate-900 leading-normal">
                <ClinicLetterhead compact={true} />

                {/* 2-Line Header */}
                <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                  <span>EXECUTIVE CLINICAL &amp; FINANCIAL PRACTICE AUDIT DOSSIER</span>
                  <span className="font-mono font-bold">PERIOD: FY {selectedFY}</span>
                </div>

                {/* 1. FINANCIAL KPIS */}
                {printConfig.financialKpis && (
                  <div className="border border-slate-400 p-2.5 text-xs text-center mb-3">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Gross Revenue Settled</span>
                        <strong className="font-mono text-sm text-slate-900">₹{totalRevenueCollected.toLocaleString("en-IN")}</strong>
                      </div>
                      <div className="border-x border-slate-300">
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Operating Expenses</span>
                        <strong className="font-mono text-sm text-slate-900">₹{totalClinicExpenses.toLocaleString("en-IN")}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Net Retained Margin</span>
                        <strong className="font-mono text-sm text-slate-900">₹{netClinicMargin.toLocaleString("en-IN")}</strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. COLLECTION SPLIT */}
                {printConfig.collectionSplit && (
                  <div className="space-y-1.5 mb-3">
                    <span className="font-black text-[10.5px] uppercase tracking-wider block">
                      1. Revenue Collection by Stream (Consultation, Diagnostics &amp; Treatment)
                    </span>
                    <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                      <thead>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <th className="p-1.5 border border-slate-400 font-bold text-slate-900">Revenue Stream</th>
                          <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">Amount (₹)</th>
                          <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">Share (%)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <td className="p-1.5 border border-slate-400 font-semibold">1. Patient Consultation Charges</td>
                          <td className="p-1.5 text-right font-mono font-bold border border-slate-400">₹{fyCollectionSplit.consultation.toLocaleString("en-IN")}</td>
                          <td className="p-1.5 text-right font-mono border border-slate-400">{getPercentage(fyCollectionSplit.consultation, fyCollectionSplit.total)}%</td>
                        </tr>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <td className="p-1.5 border border-slate-400 font-semibold">2. IOPA Radiograph Investigations</td>
                          <td className="p-1.5 text-right font-mono font-bold border border-slate-400">₹{fyCollectionSplit.iopa.toLocaleString("en-IN")}</td>
                          <td className="p-1.5 text-right font-mono border border-slate-400">{getPercentage(fyCollectionSplit.iopa, fyCollectionSplit.total)}%</td>
                        </tr>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <td className="p-1.5 border border-slate-400 font-semibold">3. Dental Treatments &amp; Surgeries</td>
                          <td className="p-1.5 text-right font-mono font-bold border border-slate-400">₹{fyCollectionSplit.treatment.toLocaleString("en-IN")}</td>
                          <td className="p-1.5 text-right font-mono border border-slate-400">{getPercentage(fyCollectionSplit.treatment, fyCollectionSplit.total)}%</td>
                        </tr>
                        <tr style={{ backgroundColor: "#ffffff" }} className="font-black">
                          <td className="p-1.5 border border-slate-400 uppercase">Total Realized Collection</td>
                          <td className="p-1.5 text-right font-mono border border-slate-400">₹{fyCollectionSplit.total.toLocaleString("en-IN")}</td>
                          <td className="p-1.5 text-right font-mono border border-slate-400">100%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {/* 3. PROCEDURE MATRIX */}
                {printConfig.procedureMatrix && (
                  <div className="space-y-1.5 mb-3">
                    <span className="font-black text-[10.5px] uppercase tracking-wider block">
                      2. Department-Wise Clinical Performance &amp; Case Load Matrix
                    </span>
                    <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                      <thead>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <th className="p-1.5 border border-slate-400 font-bold text-slate-900">Clinical Specialty</th>
                          <th className="p-1.5 text-center border border-slate-400 font-bold text-slate-900">Total Cases</th>
                          <th className="p-1.5 text-center border border-slate-400 font-bold text-slate-900">Completed</th>
                          <th className="p-1.5 text-center border border-slate-400 font-bold text-slate-900">In-Progress</th>
                          <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">Revenue (₹)</th>
                          <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">Pending Dues (₹)</th>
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
                            <td className="p-1.5 text-right font-mono text-rose-700 font-bold border border-slate-400">₹{m.outstanding.toLocaleString("en-IN")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* 4. MULTI-YEAR GROWTH OVERLAY */}
                {printConfig.multiYearGrowth && (
                  <div className="space-y-1.5 mb-3">
                    <span className="font-black text-[10.5px] uppercase tracking-wider block">
                      3. Macro Growth Comparison (FY 2024–25 to FY 2026–27)
                    </span>
                    <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                      <thead>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <th className="p-1.5 border border-slate-400 font-bold text-slate-900">Quarter Cycle</th>
                          <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">FY 2024–25 (₹)</th>
                          <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">FY 2025–26 (₹)</th>
                          <th className="p-1.5 text-right border border-slate-400 font-bold text-slate-900">FY 2026–27 (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {threeYearOverlayMetrics.quarterMatrix.map((q) => (
                          <tr key={q.name} style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1.5 border border-slate-400 font-semibold">{q.name}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">₹{q.fy24.toLocaleString("en-IN")}</td>
                            <td className="p-1.5 text-right font-mono border border-slate-400">₹{q.fy25.toLocaleString("en-IN")}</td>
                            <td className="p-1.5 text-right font-mono font-bold border border-slate-400">₹{q.fy26.toLocaleString("en-IN")}</td>
                          </tr>
                        ))}
                        <tr style={{ backgroundColor: "#ffffff" }} className="font-black">
                          <td className="p-1.5 border border-slate-400 uppercase">Annual FY Revenue</td>
                          <td className="p-1.5 text-right font-mono border border-slate-400">₹{threeYearOverlayMetrics.rev24.toLocaleString("en-IN")}</td>
                          <td className="p-1.5 text-right font-mono border border-slate-400">₹{threeYearOverlayMetrics.rev25.toLocaleString("en-IN")}</td>
                          <td className="p-1.5 text-right font-mono border border-slate-400">₹{threeYearOverlayMetrics.rev26.toLocaleString("en-IN")}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {/* 5. DAY-END CASH CLOSE */}
                {printConfig.dayEndCash && (
                  <div className="space-y-1.5 mb-3">
                    <span className="font-black text-[10.5px] uppercase tracking-wider block">
                      4. Daily Practice Cash-Close &amp; Reconciliation Statement ({cashCloseDate})
                    </span>
                    <div className="border border-slate-400 p-2.5 space-y-1.5 text-xs">
                      <div className="flex justify-between border-b border-slate-300 pb-1 font-bold">
                        <span>Total Receipts Collected on {cashCloseDate}:</span>
                        <span className="font-mono font-black">₹{dayEndStats.totalCollectedToday.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-slate-700">
                        <p>• Cash: <strong className="font-mono text-slate-900">₹{dayEndStats.cashTotal.toLocaleString("en-IN")}</strong></p>
                        <p>• UPI / Digital: <strong className="font-mono text-slate-900">₹{dayEndStats.upiTotal.toLocaleString("en-IN")}</strong></p>
                        <p>• Bank Transfer: <strong className="font-mono text-slate-900">₹{dayEndStats.bankTotal.toLocaleString("en-IN")}</strong></p>
                        <p>• Card / POS: <strong className="font-mono text-slate-900">₹{dayEndStats.cardTotal.toLocaleString("en-IN")}</strong></p>
                      </div>
                      <div className="border-t border-slate-300 pt-1 flex justify-between text-rose-700 font-bold">
                        <span>Less: Cash Expenses Settled Today:</span>
                        <span className="font-mono">-₹{dayEndStats.cashExpensesToday.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="border-t border-slate-400 pt-1 flex justify-between font-black text-slate-900">
                        <span>Closing Cash in Drawer Balance:</span>
                        <span className="font-mono text-sm">₹{dayEndStats.netCashDrawer.toLocaleString("en-IN")}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. PIPELINE & FUNNEL */}
                {printConfig.pipelineConversion && (
                  <div className="space-y-1.5 mb-3">
                    <span className="font-black text-[10.5px] uppercase tracking-wider block">
                      5. Treatment Acceptance Funnel &amp; Conversion Velocity
                    </span>
                    <div className="grid grid-cols-3 gap-2 border border-slate-400 p-2 text-center text-xs mb-1.5">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Advised Value</span>
                        <strong className="font-mono">₹{procedurePipelineAnalytics.totalAdvisedVal.toLocaleString("en-IN")}</strong>
                      </div>
                      <div className="border-x border-slate-300">
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Completed Value</span>
                        <strong className="font-mono text-emerald-700">₹{procedurePipelineAnalytics.totalCompletedVal.toLocaleString("en-IN")}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Case Conversion Rate</span>
                        <strong className="font-mono text-blue-700">{procedurePipelineAnalytics.conversionRateVal}%</strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* 7. DUES LIST */}
                {printConfig.duesList && (
                  <div className="space-y-1.5 mb-3">
                    <span className="font-black text-[10.5px] uppercase tracking-wider block">
                      6. Outstanding Patient Dues &amp; Recovery Audit ({balanceDuePatients.length} Cases)
                    </span>
                    <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                      <thead>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <th className="p-1 w-8 text-center border border-slate-400 font-bold text-slate-900">#</th>
                          <th className="p-1 w-24 border border-slate-400 font-bold text-slate-900">Reg ID</th>
                          <th className="p-1 border border-slate-400 font-bold text-slate-900">Patient Name</th>
                          <th className="p-1 w-28 border border-slate-400 font-bold text-slate-900">Mobile</th>
                          <th className="p-1 text-right w-24 border border-slate-400 font-bold text-slate-900">Total (₹)</th>
                          <th className="p-1 text-right w-24 border border-slate-400 font-bold text-slate-900">Paid (₹)</th>
                          <th className="p-1 text-right w-28 border border-slate-400 font-bold text-slate-900">Balance Due (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {balanceDuePatients.map((p, idx) => (
                          <tr key={p.id} style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1 text-center font-mono border border-slate-400">{idx + 1}</td>
                            <td className="p-1 font-mono font-bold border border-slate-400">{p.registrationId}</td>
                            <td className="p-1 font-bold border border-slate-400">{p.name}</td>
                            <td className="p-1 font-mono border border-slate-400">{p.mobile}</td>
                            <td className="p-1 text-right font-mono border border-slate-400">₹{p.totalCharges || 0}</td>
                            <td className="p-1 text-right font-mono border border-slate-400">₹{p.totalPaid || 0}</td>
                            <td className="p-1 text-right font-mono font-black border border-slate-400">₹{p.outstandingBalance || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Doctor Attestation Footer */}
                <div className="pt-6 border-t border-slate-300 flex items-end justify-between text-xs mt-6">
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
                onClick={() => setIsPrintModalOpen(false)}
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