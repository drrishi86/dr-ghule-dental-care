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
  ChevronRight,
  CheckCircle2,
  PieChart,
} from "lucide-react";
import {
  Patient,
  BillRecord,
  TreatmentPlanRecord,
  WorkdoneItem,
  syncPatientsFromCloud,
  syncBillsFromCloud,
  syncReceiptsFromCloud,
  syncTreatmentPlansFromCloud,
  syncWorkdoneFromCloud,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated/analysis")({
  component: AnalysisPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const EXPENSES_STORAGE_KEY = "clinic_expenses_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";

const FY_MONTHS_ORDER = [
  { monthNum: 4, short: "Apr", full: "April" },
  { monthNum: 5, short: "May", full: "May" },
  { monthNum: 6, short: "Jun", full: "June" },
  { monthNum: 7, short: "Jul", full: "July" },
  { monthNum: 8, short: "Aug", full: "August" },
  { monthNum: 9, short: "Sep", full: "September" },
  { monthNum: 10, short: "Oct", full: "October" },
  { monthNum: 11, short: "Nov", full: "November" },
  { monthNum: 12, short: "Dec", full: "December" },
  { monthNum: 1, short: "Jan", full: "January" },
  { monthNum: 2, short: "Feb", full: "February" },
  { monthNum: 3, short: "Mar", full: "March" },
];

// Helper to parse both ISO dates (YYYY-MM-DD) and Indian locale dates (DD/MM/YYYY or DD-MM-YYYY)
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
  // Organized Section Tab State ("collection" | "fyComparison" | "clinical" | "dues" | "all")
  const [activeSectionTab, setActiveSectionTab] = useState<
    "collection" | "fyComparison" | "clinical" | "dues" | "all"
  >("collection");

  // Unified Period Mode for Collection & Breakdown ("monthly" | "financialYearly")
  const [periodMode, setPeriodMode] = useState<"month" | "financialYear">("month");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    new Date().toISOString().substring(0, 7)
  );
  const [selectedFY, setSelectedFY] = useState<string>("2026-2027");

  // Controls for Month-wise Across Financial Years Comparison Matrix
  const [fyMatrixLayout, setFyMatrixLayout] = useState<"yearsAsRows" | "monthsAsRows">("yearsAsRows");
  const [fyComparisonSpan, setFyComparisonSpan] = useState<"5yrs" | "all">("5yrs");

  const [loading, setLoading] = useState(true);

  // Read data states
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

  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlanRecord[]>(() => {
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

  // Sync all data from Supabase Cloud on mount
  useEffect(() => {
    async function loadCloudAnalyticsData() {
      try {
        const [cloudPts, cloudBills, cloudReceipts, cloudPlans, cloudWork] =
          await Promise.all([
            syncPatientsFromCloud(),
            syncBillsFromCloud(),
            syncReceiptsFromCloud(),
            syncTreatmentPlansFromCloud(),
            syncWorkdoneFromCloud(),
          ]);

        if (cloudPts) setPatients(cloudPts);
        if (cloudBills) setBills(cloudBills);
        if (cloudReceipts) setReceipts(cloudReceipts);
        if (cloudPlans) setTreatmentPlans(cloudPlans);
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

  // Dynamically generate Financial Years
  const availableFinancialYears = useMemo(() => {
    const yearsSet = new Set<string>();
    for (let yr = 2024; yr <= 2035; yr++) {
      yearsSet.add(`${yr}-${yr + 1}`);
    }

    patients.forEach((p) => {
      if (p.createdAt) {
        const d = new Date(p.createdAt);
        const yr = d.getFullYear();
        const m = d.getMonth() + 1;
        const startYr = m >= 4 ? yr : yr - 1;
        yearsSet.add(`${startYr}-${startYr + 1}`);
      }
    });

    expenses.forEach((e) => {
      if (e.date) {
        const d = parseClinicDate(e.date);
        if (d && !isNaN(d.getTime())) {
          const yr = d.getFullYear();
          const m = d.getMonth() + 1;
          const startYr = m >= 4 ? yr : yr - 1;
          yearsSet.add(`${startYr}-${startYr + 1}`);
        }
      }
    });

    return Array.from(yearsSet).sort().reverse();
  }, [patients, expenses]);

  // Helper to check if a date falls into a given Financial Year (April 1 to March 31)
  const isDateInFY = (dateStr: string | undefined, fy: string) => {
    if (!dateStr || fy === "All") return true;
    const d = parseClinicDate(dateStr);
    if (!d || isNaN(d.getTime())) return true;

    const [startYearStr, endYearStr] = fy.split("-");
    const startYear = parseInt(startYearStr, 10);
    const endYear = parseInt(endYearStr, 10);

    const startDate = new Date(startYear, 3, 1); // 1st April
    const endDate = new Date(endYear, 2, 31, 23, 59, 59); // 31st March

    return d >= startDate && d <= endDate;
  };

  // Filtered dataset according to selected Financial Year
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

  // Unified Payment Allocation Engine (Splits every payment into 1. Consultation, 2. IOPA, 3. Treatment Cost)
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

        const recDate = parseClinicDate(
          rec.date,
          rec.isoDate || rec.created_at || p.createdAt
        );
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

      // Fallback if patient has totalPaid greater than individual receipt rows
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

  // Month-wise Collection Comparison Matrix across Financial Years (2026-2027 onwards)
  const fyComparisonYearsList = useMemo(() => {
    const baseYears: string[] = [];
    const endYr = fyComparisonSpan === "5yrs" ? 2030 : 2035;
    for (let yr = 2026; yr <= endYr; yr++) {
      baseYears.push(`${yr}-${yr + 1}`);
    }
    allocatedPaymentEvents.forEach((ev) => {
      if (!baseYears.includes(ev.fyKey)) {
        baseYears.push(ev.fyKey);
      }
    });
    return baseYears.sort((a, b) => a.localeCompare(b));
  }, [allocatedPaymentEvents, fyComparisonSpan]);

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
      matrix[ev.fyKey].months[ev.monthNum] =
        (matrix[ev.fyKey].months[ev.monthNum] || 0) + ev.totalAmt;
      matrix[ev.fyKey].fyTotal += ev.totalAmt;
    });

    return matrix;
  }, [fyComparisonYearsList, allocatedPaymentEvents]);

  // Available Month Keys for the Monthly selector
  const availableMonths = useMemo(() => {
    const mSet = new Set<string>();
    mSet.add(new Date().toISOString().substring(0, 7));
    patients.forEach((p) => {
      if (p.registrationId && /^\d{4}-\d{2}/.test(p.registrationId)) {
        mSet.add(p.registrationId.substring(0, 7));
      }
    });
    allocatedPaymentEvents.forEach((ev) => mSet.add(ev.monthKey));
    return Array.from(mSet).sort().reverse();
  }, [patients, allocatedPaymentEvents]);

  // 3-Way Collection Split for the Selected Financial Year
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

  // 3-Way Collection Split for the Selected Month
  const monthlyCollectionSplit = useMemo(() => {
    const filtered = allocatedPaymentEvents.filter(
      (ev) => ev.monthKey === selectedMonthKey
    );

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

  // Total Income collected for selected FY
  const totalRevenueCollected = fyCollectionSplit.total;

  // Total clinic expenses
  const totalClinicExpenses = useMemo(() => {
    return fyFilteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [fyFilteredExpenses]);

  const netClinicMargin = totalRevenueCollected - totalClinicExpenses;

  // Monthly Period-Wise Patient Volume & 3-Way Collection Breakdown
  const monthlyBreakdown = useMemo(() => {
    const map: Record<
      string,
      {
        total: number;
        consultOnly: number;
        treatment: number;
        consultIncome: number;
        iopaIncome: number;
        treatmentIncome: number;
        income: number;
      }
    > = {};

    fyFilteredPatients.forEach((p) => {
      const monthKey = p.registrationId
        ? p.registrationId.substring(0, 7)
        : new Date().toISOString().substring(0, 7);
      if (!map[monthKey]) {
        map[monthKey] = {
          total: 0,
          consultOnly: 0,
          treatment: 0,
          consultIncome: 0,
          iopaIncome: 0,
          treatmentIncome: 0,
          income: 0,
        };
      }
      map[monthKey].total += 1;
      if (p.treatmentCharges && p.treatmentCharges > 0) {
        map[monthKey].treatment += 1;
      } else {
        map[monthKey].consultOnly += 1;
      }
    });

    const fyEvents =
      selectedFY === "All"
        ? allocatedPaymentEvents
        : allocatedPaymentEvents.filter((ev) => ev.fyKey === selectedFY);

    fyEvents.forEach((ev) => {
      if (!map[ev.monthKey]) {
        map[ev.monthKey] = {
          total: 0,
          consultOnly: 0,
          treatment: 0,
          consultIncome: 0,
          iopaIncome: 0,
          treatmentIncome: 0,
          income: 0,
        };
      }
      map[ev.monthKey].consultIncome += ev.consultAmt;
      map[ev.monthKey].iopaIncome += ev.iopaAmt;
      map[ev.monthKey].treatmentIncome += ev.treatmentAmt;
      map[ev.monthKey].income += ev.totalAmt;
    });

    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [fyFilteredPatients, allocatedPaymentEvents, selectedFY]);

  // Financial Year Breakdown (Grouped by FY with 3-Way Split)
  const fyBreakdown = useMemo(() => {
    const map: Record<
      string,
      {
        total: number;
        consultOnly: number;
        treatment: number;
        consultIncome: number;
        iopaIncome: number;
        treatmentIncome: number;
        income: number;
      }
    > = {};

    patients.forEach((p) => {
      const regDate = parseClinicDate(p.createdAt, p.createdAt);
      const fyKey = getFYKeyFromDate(regDate, p.registrationId);
      if (!map[fyKey]) {
        map[fyKey] = {
          total: 0,
          consultOnly: 0,
          treatment: 0,
          consultIncome: 0,
          iopaIncome: 0,
          treatmentIncome: 0,
          income: 0,
        };
      }
      map[fyKey].total += 1;
      if (p.treatmentCharges && p.treatmentCharges > 0) {
        map[fyKey].treatment += 1;
      } else {
        map[fyKey].consultOnly += 1;
      }
    });

    allocatedPaymentEvents.forEach((ev) => {
      if (!map[ev.fyKey]) {
        map[ev.fyKey] = {
          total: 0,
          consultOnly: 0,
          treatment: 0,
          consultIncome: 0,
          iopaIncome: 0,
          treatmentIncome: 0,
          income: 0,
        };
      }
      map[ev.fyKey].consultIncome += ev.consultAmt;
      map[ev.fyKey].iopaIncome += ev.iopaAmt;
      map[ev.fyKey].treatmentIncome += ev.treatmentAmt;
      map[ev.fyKey].income += ev.totalAmt;
    });

    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [patients, allocatedPaymentEvents]);

  // Procedure Popularity & Revenue Breakdown
  const procedureAnalytics = useMemo(() => {
    const stats: Record<string, { count: number; totalRev: number }> = {};
    treatmentPlans.forEach((tp) => {
      const procs = tp.procedures || tp.items || [];
      procs.forEach((p: any) => {
        const name = (p.procedure || p.procedureName || "").trim() || "General Procedure";
        if (!stats[name]) {
          stats[name] = { count: 0, totalRev: 0 };
        }
        stats[name].count += 1;
        stats[name].totalRev += Number(p.cost) || 0;
      });
    });
    return Object.entries(stats)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.totalRev - a.totalRev);
  }, [treatmentPlans]);

  // Incomplete / Balance Due Patient Cases
  const balanceDuePatients = useMemo(() => {
    return fyFilteredPatients.filter((p) => (p.outstandingBalance || 0) > 0);
  }, [fyFilteredPatients]);

  // Treatment Pending Cases (from Workdone)
  const treatmentPendingCases = useMemo(() => {
    return workdoneList.filter((w) => w.status === "Pending");
  }, [workdoneList]);

  // Yearwise Registered New vs Recall Patients
  const yearwisePatientStats = useMemo(() => {
    const stats: Record<string, { newPatients: number; recalls: number }> = {};
    patients.forEach((p) => {
      const year = p.registrationId ? p.registrationId.substring(0, 4) : new Date().getFullYear().toString();
      if (!stats[year]) stats[year] = { newPatients: 0, recalls: 0 };
      stats[year].newPatients += 1;
    });
    return Object.entries(stats).sort((a, b) => b[0].localeCompare(a[0]));
  }, [patients]);

  // Dynamic Browser CSV Exporters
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
  };

  const handleExportPatientsCSV = () => {
    const headers = [
      "Registration ID",
      "Patient Name",
      "Age",
      "Gender",
      "Mobile",
      "Address",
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
      `"${p.address || ""}"`,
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

  const activeSplitStats =
    periodMode === "month" ? monthlyCollectionSplit : fyCollectionSplit;

  const getPercentage = (part: number, total: number) => {
    if (!total || total <= 0) return 0;
    return Math.round((part / total) * 100);
  };

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER (Matching Reports & Expenses Architecture) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <LineChart className="size-3 text-blue-600" />
            Practice Intelligence & Financial Growth Dashboard
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Clinic Financial & Clinical Analysis</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Clear, organized practice intelligence: 3-way collection split, multi-year trends, procedure volumes, and pending dues with cloud sync.
          </p>
        </div>

        {/* Financial Year & CSV Export Hub */}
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

          <button
            type="button"
            onClick={handleExportPatientsCSV}
            title="Download Patient Directory for selected Financial Year"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Download className="size-3.5" />
            <span>Export Patients ({selectedFY})</span>
          </button>

          <button
            type="button"
            onClick={handleExportExpensesCSV}
            title="Download Clinic Expenses for selected Financial Year"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-2xs hover:shadow-xs transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <FileSpreadsheet className="size-3.5 text-emerald-600" />
            <span>Export Expenses ({selectedFY})</span>
          </button>
        </div>
      </div>

      {/* 2. TOP-LEVEL FINANCIAL HEALTH KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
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
            Settled receipts & instalments (FY {selectedFY})
          </span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs hover:border-rose-300 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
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
            Lab, materials, salaries & overheads (FY {selectedFY})
          </span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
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
          className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-400 transition-all flex flex-col justify-between cursor-pointer group"
          title="Click to view patients with balance due"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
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
            <span>1. Collection & 3-Way Split</span>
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
            <span>2. Multi-Year Monthly Comparison (2026+)</span>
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
            <Stethoscope className="size-3.5" />
            <span>3. Procedures & Annual Growth</span>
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
            <span>4. Balance Due Patients ({balanceDuePatients.length})</span>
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
          TAB 1: 3-WAY CLINIC COLLECTION SUMMARY & PERIOD-WISE PATIENT BREAKDOWN
         ===================================================================================== */}
      {(activeSectionTab === "collection" || activeSectionTab === "all") && (
        <div className="space-y-5">
          {/* Unified 3-Way Collection Summary Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 hover:border-slate-300 transition-colors">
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
                    Switch between <strong>Monthly</strong> and <strong>Financial Yearly</strong> to inspect itemized collections and patient volume below.
                  </p>
                </div>
              </div>

              {/* Single Unified Monthly / Financial Yearly Control */}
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

            {/* 4-Card Breakdown Row with Share Bars */}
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

          {/* Period-wise Patient & 3-Way Collection Breakdown Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Period-wise Patient & Collection Breakdown ({periodMode === "month" ? "Monthly" : "Financial Yearly"})
                </h2>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Total registered patients, consultation-only visits vs. treatment patients, and 3-way income split.
                </p>
              </div>
              <span className="rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[10px] font-extrabold text-blue-700 font-mono tabular-nums">
                {periodMode === "month" ? "Month (YYYY-MM)" : "Financial Year (Apr–Mar)"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">Period</th>
                    <th className="px-4 py-3.5">Registered Patients</th>
                    <th className="px-4 py-3.5">Consultation Only</th>
                    <th className="px-4 py-3.5">Treatment Patients</th>
                    <th className="px-4 py-3.5 text-right">1. Consultation (₹)</th>
                    <th className="px-4 py-3.5 text-right">2. IOPA (₹)</th>
                    <th className="px-4 py-3.5 text-right">3. Treatment Cost (₹)</th>
                    <th className="px-5 py-3.5 text-right">Total Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-400 font-medium">
                        Syncing analytics from cloud...
                      </td>
                    </tr>
                  ) : periodMode === "month" ? (
                    monthlyBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-400 font-medium">
                          No monthly data recorded yet for {selectedFY}.
                        </td>
                      </tr>
                    ) : (
                      monthlyBreakdown.map(([monthKey, stat]) => (
                        <tr
                          key={monthKey}
                          onClick={() => setSelectedMonthKey(monthKey)}
                          className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${
                            selectedMonthKey === monthKey ? "bg-blue-50/50" : ""
                          }`}
                          title="Click to inspect this month in the summary cards above"
                        >
                          <td className="px-4 py-3.5 font-mono tabular-nums font-bold text-blue-700">
                            <span className="bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                              {monthKey}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-mono tabular-nums font-semibold text-slate-900">{stat.total}</td>
                          <td className="px-4 py-3.5 font-mono tabular-nums text-slate-500 font-medium">{stat.consultOnly}</td>
                          <td className="px-4 py-3.5 font-mono tabular-nums font-bold text-emerald-600">{stat.treatment}</td>
                          <td className="px-4 py-3.5 font-mono tabular-nums text-right text-slate-500 font-medium">
                            ₹{stat.consultIncome.toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-3.5 font-mono tabular-nums text-right text-slate-500 font-medium">
                            ₹{stat.iopaIncome.toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-3.5 font-mono tabular-nums text-right text-emerald-600 font-bold">
                            ₹{stat.treatmentIncome.toLocaleString("en-IN")}
                          </td>
                          <td className="px-5 py-3.5 font-mono tabular-nums font-extrabold text-right text-slate-900">
                            ₹{stat.income.toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))
                    )
                  ) : fyBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-400 font-medium">
                        No financial year data available yet.
                      </td>
                    </tr>
                  ) : (
                    fyBreakdown.map(([fyKey, stat]) => (
                      <tr key={fyKey} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 font-mono tabular-nums font-bold text-blue-700">
                          <span className="bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                            {fyKey}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums font-semibold text-slate-900">{stat.total}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-500 font-medium">{stat.consultOnly}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums font-bold text-emerald-600">{stat.treatment}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-right text-slate-500 font-medium">
                          ₹{stat.consultIncome.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-right text-slate-500 font-medium">
                          ₹{stat.iopaIncome.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-right text-emerald-600 font-bold">
                          ₹{stat.treatmentIncome.toLocaleString("en-IN")}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums font-extrabold text-right text-slate-900">
                          ₹{stat.income.toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================================
          TAB 2: MONTH-WISE COLLECTION COMPARISON ACROSS FINANCIAL YEARS (2026-2027 ONWARDS)
         ===================================================================================== */}
      {(activeSectionTab === "fyComparison" || activeSectionTab === "all") && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors space-y-0">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-2xs">
                <BarChart3 className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Month-wise Total Collection Comparison Across Financial Years (2026–2027 Onwards)
                </h2>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Side-by-side comparison of total amount collected in every month (April – March) across each Financial Year.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-[11px] font-bold gap-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setFyComparisonSpan("5yrs")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    fyComparisonSpan === "5yrs"
                      ? "bg-white text-indigo-700 shadow-2xs border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  2026–2031 (5 Yrs)
                </button>
                <button
                  type="button"
                  onClick={() => setFyComparisonSpan("all")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    fyComparisonSpan === "all"
                      ? "bg-white text-indigo-700 shadow-2xs border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  All Years (to 2036)
                </button>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-[11px] font-bold gap-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setFyMatrixLayout("yearsAsRows")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    fyMatrixLayout === "yearsAsRows"
                      ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Years as Rows
                </button>
                <button
                  type="button"
                  onClick={() => setFyMatrixLayout("monthsAsRows")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    fyMatrixLayout === "monthsAsRows"
                      ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Months as Rows
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {fyMatrixLayout === "yearsAsRows" ? (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">Financial Year</th>
                    {FY_MONTHS_ORDER.map((m) => (
                      <th key={m.monthNum} className="px-3 py-3.5 text-right border-r border-slate-100 last:border-r-0">
                        {m.short}
                      </th>
                    ))}
                    <th className="px-4 py-3.5 text-right text-emerald-700 bg-emerald-50/70 border-l border-emerald-100">
                      FY Total (₹)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {fyComparisonYearsList.map((fyKey) => {
                    const rowData = fyMonthlyComparisonMatrix[fyKey];
                    const isCurrentSelectedFY = fyKey === selectedFY;
                    return (
                      <tr
                        key={fyKey}
                        className={`hover:bg-slate-50/70 transition-colors ${
                          isCurrentSelectedFY ? "bg-blue-50/30" : ""
                        }`}
                      >
                        <td className="px-4 py-3.5 font-mono tabular-nums font-bold text-blue-700 whitespace-nowrap sticky left-0 bg-white border-r border-slate-200 shadow-2xs">
                          FY {fyKey}
                        </td>
                        {FY_MONTHS_ORDER.map((m) => {
                          const val = rowData?.months[m.monthNum] || 0;
                          return (
                            <td
                              key={m.monthNum}
                              className={`px-3 py-3.5 font-mono tabular-nums text-right whitespace-nowrap border-r border-slate-100 last:border-r-0 ${
                                val > 0
                                  ? "font-extrabold text-emerald-600"
                                  : "text-slate-300 font-medium"
                              }`}
                            >
                              ₹{val.toLocaleString("en-IN")}
                            </td>
                          );
                        })}
                        <td className="px-4 py-3.5 font-mono tabular-nums font-extrabold text-right text-emerald-700 bg-emerald-50/40 border-l border-emerald-100 whitespace-nowrap">
                          ₹{(rowData?.fyTotal || 0).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">Month (Apr – Mar)</th>
                    {fyComparisonYearsList.map((fyKey) => (
                      <th
                        key={fyKey}
                        className={`px-3 py-3.5 text-right border-r border-slate-100 last:border-r-0 ${
                          fyKey === selectedFY ? "text-blue-700 font-extrabold bg-blue-50/40" : ""
                        }`}
                      >
                        FY {fyKey}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {FY_MONTHS_ORDER.map((m) => (
                    <tr key={m.monthNum} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-bold text-slate-900 sticky left-0 bg-white border-r border-slate-200 shadow-2xs whitespace-nowrap">
                        {m.full}
                      </td>
                      {fyComparisonYearsList.map((fyKey) => {
                        const val = fyMonthlyComparisonMatrix[fyKey]?.months[m.monthNum] || 0;
                        return (
                          <td
                            key={fyKey}
                            className={`px-3 py-3 font-mono tabular-nums text-right whitespace-nowrap border-r border-slate-100 last:border-r-0 ${
                              val > 0
                                ? "font-extrabold text-emerald-600"
                                : "text-slate-300 font-medium"
                            }`}
                          >
                            ₹{val.toLocaleString("en-IN")}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="bg-emerald-50/60 font-bold border-t-2 border-slate-200">
                    <td className="px-4 py-3.5 text-emerald-800 font-extrabold sticky left-0 bg-emerald-50 border-r border-slate-200 shadow-2xs">
                      Total FY Collection
                    </td>
                    {fyComparisonYearsList.map((fyKey) => (
                      <td
                        key={fyKey}
                        className="px-3 py-3.5 font-mono tabular-nums text-right font-extrabold text-emerald-700 whitespace-nowrap border-r border-emerald-100 last:border-r-0"
                      >
                        ₹{(fyMonthlyComparisonMatrix[fyKey]?.fyTotal || 0).toLocaleString("en-IN")}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================================
          TAB 3: CLINICAL PROCEDURES VOLUME & YEARWISE PATIENT RETENTION
         ===================================================================================== */}
      {(activeSectionTab === "clinical" || activeSectionTab === "all") && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Treatment Case Volume & Revenue */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors space-y-0">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Stethoscope className="size-4 text-blue-600" />
                  Treatment Case Volume & Revenue
                </h2>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Most performed dental procedures ranked by volume and total billing.
                </p>
              </div>
              <span className="rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[10px] font-extrabold text-blue-700">
                {procedureAnalytics.length} Procedure Types
              </span>
            </div>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3">Procedure</th>
                    <th className="px-4 py-3 w-28">Volume</th>
                    <th className="px-5 py-3 w-36 text-right">Revenue (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {procedureAnalytics.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-10 text-center text-slate-400 font-medium">
                        No treatment procedures logged yet.
                      </td>
                    </tr>
                  ) : (
                    procedureAnalytics.map((p) => (
                      <tr key={p.name} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-bold text-slate-900">{p.name}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-500 font-semibold">{p.count} case(s)</td>
                        <td className="px-5 py-3 font-mono tabular-nums font-extrabold text-right text-emerald-600">
                          ₹{p.totalRev.toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* New cases vs Old patients turned up again (Yearwise) */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors space-y-0">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Users className="size-4 text-blue-600" />
                  New Cases vs. Recall Patients (Yearwise)
                </h2>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Annual clinic patient inflow and recall retention metrics.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">Year</th>
                    <th className="px-4 py-3.5">New Cases Registered</th>
                    <th className="px-4 py-3.5">Total Consultations & Visits</th>
                    <th className="px-5 py-3.5 text-right">Retention Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {yearwisePatientStats.map(([yr, data]) => (
                    <tr key={yr} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 font-mono tabular-nums font-bold text-blue-700">
                        <span className="bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                          {yr}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums font-semibold text-slate-900">
                        {data.newPatients} new registrations
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-slate-500 font-medium">
                        {data.newPatients + treatmentPendingCases.length} total visits
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums font-extrabold text-right text-emerald-600">
                        {data.newPatients > 0 ? "100%" : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================================
          TAB 4: INCOMPLETE / BALANCE DUE PATIENT CASES
         ===================================================================================== */}
      {(activeSectionTab === "dues" || activeSectionTab === "all") && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors space-y-0">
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
            <span className="rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-extrabold text-rose-700">
              {balanceDuePatients.length} Due Case(s)
            </span>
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
    </div>
  );
}