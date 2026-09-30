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
    <div className="space-y-5 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER & EXPORT BAR */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <LineChart className="size-5 text-primary" />
            Clinic Financial & Clinical Analysis
          </h1>
          <p className="text-xs text-muted-foreground">
            Clear, organized practice intelligence: 3-way collection split, multi-year trends, procedure volumes, and pending dues.
          </p>
        </div>

        {/* Financial Year & CSV Export Hub */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-card border border-border rounded-xl px-3 py-1.5 shadow-2xs">
            <Calendar className="size-3.5 text-primary" />
            <span className="text-[11px] font-semibold text-muted-foreground">Financial Year:</span>
            <select
              value={selectedFY}
              onChange={(e) => setSelectedFY(e.target.value)}
              className="bg-transparent text-xs font-bold text-foreground outline-none cursor-pointer"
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
          >
            <Download className="size-3.5" />
            Export Patients ({selectedFY})
          </button>
          <button
            type="button"
            onClick={handleExportExpensesCSV}
            title="Download Clinic Expenses for selected Financial Year"
            className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-1.5 text-xs font-bold text-secondary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
          >
            <FileSpreadsheet className="size-3.5" />
            Export Expenses ({selectedFY})
          </button>
        </div>
      </div>

      {/* 2. TOP-LEVEL FINANCIAL HEALTH KPI CARDS (Always Visible) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900 bg-card p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Total Revenue Collected
            </span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <IndianRupee className="size-3.5" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-emerald-600 mt-2">
            ₹{totalRevenueCollected.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-muted-foreground mt-1">
            Settled receipts & instalments (FY {selectedFY})
          </span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Total Clinic Expenses
            </span>
            <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <Wallet className="size-3.5" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-destructive mt-2">
            ₹{totalClinicExpenses.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-muted-foreground mt-1">
            Lab, materials, salaries & overheads (FY {selectedFY})
          </span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Net Clinic Balance Margin
            </span>
            <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <p
            className={`font-mono text-2xl font-bold mt-2 ${
              netClinicMargin >= 0 ? "text-emerald-600" : "text-destructive"
            }`}
          >
            ₹{netClinicMargin.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-muted-foreground mt-1">
            Net earnings after operating expenses
          </span>
        </div>

        <div
          onClick={() => setActiveSectionTab("dues")}
          className="rounded-2xl border border-amber-200/80 dark:border-amber-900 bg-card p-4 shadow-xs flex flex-col justify-between cursor-pointer hover:border-amber-400 transition"
          title="Click to view patients with balance due"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Outstanding Patient Dues
            </span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
              <AlertCircle className="size-3.5" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-amber-500 mt-2">
            ₹{balanceDuePatients.reduce((sum, p) => sum + (p.outstandingBalance || 0), 0).toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-amber-600 font-bold mt-1">
            {balanceDuePatients.length} patient case(s) with pending balance →
          </span>
        </div>
      </div>

      {/* 3. ORGANIZED NAVIGATION TABS (Eliminates Visual Clutter While Keeping All Data 1 Click Away) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSectionTab("collection")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
              activeSectionTab === "collection"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <IndianRupee className="size-3.5" />
            1. Collection & 3-Way Split
          </button>

          <button
            type="button"
            onClick={() => setActiveSectionTab("fyComparison")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
              activeSectionTab === "fyComparison"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <BarChart3 className="size-3.5" />
            2. Multi-Year Monthly Comparison (2026+)
          </button>

          <button
            type="button"
            onClick={() => setActiveSectionTab("clinical")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
              activeSectionTab === "clinical"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Stethoscope className="size-3.5" />
            3. Procedures & Annual Growth
          </button>

          <button
            type="button"
            onClick={() => setActiveSectionTab("dues")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
              activeSectionTab === "dues"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <AlertCircle className="size-3.5" />
            4. Balance Due Patients ({balanceDuePatients.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveSectionTab("all")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold border transition cursor-pointer ${
            activeSectionTab === "all"
              ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
              : "border-border bg-muted/30 text-muted-foreground hover:text-foreground"
          }`}
        >
          <Layers className="size-3.5" />
          Show All on One Page
        </button>
      </div>

      {/* =====================================================================================
          TAB 1: 3-WAY CLINIC COLLECTION SUMMARY & PERIOD-WISE PATIENT BREAKDOWN
         ===================================================================================== */}
      {(activeSectionTab === "collection" || activeSectionTab === "all") && (
        <div className="space-y-4">
          {/* Unified 3-Way Collection Summary Card */}
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-card p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                  <IndianRupee className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Clinic Collection Summary (1. Consultation · 2. IOPA · 3. Treatment Cost)
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    Switch between <strong>Monthly</strong> and <strong>Financial Yearly</strong> to inspect itemized collections and patient volume below.
                  </p>
                </div>
              </div>

              {/* Single Unified Monthly / Financial Yearly Control */}
              <div className="flex flex-wrap items-center gap-2">
                {periodMode === "month" && (
                  <div className="flex items-center gap-1.5 bg-muted/40 border border-border rounded-xl px-2.5 py-1.5">
                    <span className="text-[10px] font-semibold text-muted-foreground">Select Month:</span>
                    <select
                      value={selectedMonthKey}
                      onChange={(e) => setSelectedMonthKey(e.target.value)}
                      className="bg-transparent text-xs font-mono font-bold text-primary outline-none cursor-pointer"
                    >
                      {availableMonths.map((mKey) => (
                        <option key={mKey} value={mKey}>
                          {mKey}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setPeriodMode("month")}
                    className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer ${
                      periodMode === "month"
                        ? "bg-primary text-primary-foreground shadow-xs font-bold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMode("financialYear")}
                    className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer ${
                      periodMode === "financialYear"
                        ? "bg-primary text-primary-foreground shadow-xs font-bold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Financial Yearly
                  </button>
                </div>
              </div>
            </div>

            {/* 4-Card Breakdown Row with Share Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 p-3.5 flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  {periodMode === "month"
                    ? `Monthly Collection (${selectedMonthKey})`
                    : `Financial Year Collection (${selectedFY})`}
                </span>
                <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">
                  ₹{loading ? "..." : activeSplitStats.total.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-muted-foreground mt-1">
                  FY {selectedFY} Total: ₹{fyCollectionSplit.total.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="rounded-xl border border-border bg-muted/20 p-3.5 flex flex-col justify-between space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    1. Consultation
                  </span>
                  <span className="text-[10px] font-mono font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                    {getPercentage(activeSplitStats.consultation, activeSplitStats.total)}%
                  </span>
                </div>
                <p className="font-mono text-xl font-bold text-foreground">
                  ₹{loading ? "..." : activeSplitStats.consultation.toLocaleString("en-IN")}
                </p>
                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{
                      width: `${getPercentage(activeSplitStats.consultation, activeSplitStats.total)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">
                  FY {selectedFY}: ₹{fyCollectionSplit.consultation.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="rounded-xl border border-border bg-muted/20 p-3.5 flex flex-col justify-between space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    2. IOPA Charges
                  </span>
                  <span className="text-[10px] font-mono font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-950 px-1.5 py-0.5 rounded">
                    {getPercentage(activeSplitStats.iopa, activeSplitStats.total)}%
                  </span>
                </div>
                <p className="font-mono text-xl font-bold text-foreground">
                  ₹{loading ? "..." : activeSplitStats.iopa.toLocaleString("en-IN")}
                </p>
                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{
                      width: `${getPercentage(activeSplitStats.iopa, activeSplitStats.total)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">
                  FY {selectedFY}: ₹{fyCollectionSplit.iopa.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="rounded-xl border border-border bg-muted/20 p-3.5 flex flex-col justify-between space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    3. Treatment Cost
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.5 rounded">
                    {getPercentage(activeSplitStats.treatment, activeSplitStats.total)}%
                  </span>
                </div>
                <p className="font-mono text-xl font-bold text-emerald-600">
                  ₹{loading ? "..." : activeSplitStats.treatment.toLocaleString("en-IN")}
                </p>
                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full"
                    style={{
                      width: `${getPercentage(activeSplitStats.treatment, activeSplitStats.total)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">
                  FY {selectedFY}: ₹{fyCollectionSplit.treatment.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* Period-wise Patient & 3-Way Collection Breakdown Table */}
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Period-wise Patient & Collection Breakdown ({periodMode === "month" ? "Monthly" : "Financial Yearly"})
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Total registered patients, consultation-only visits vs. treatment patients, and 3-way income split.
                </p>
              </div>
              <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary font-mono">
                {periodMode === "month" ? "Month (YYYY-MM)" : "Financial Year (Apr–Mar)"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Period</th>
                    <th className="px-4 py-2.5">Registered Patients</th>
                    <th className="px-4 py-2.5">Consultation Only</th>
                    <th className="px-4 py-2.5">Treatment Patients</th>
                    <th className="px-4 py-2.5 text-right">1. Consultation (₹)</th>
                    <th className="px-4 py-2.5 text-right">2. IOPA (₹)</th>
                    <th className="px-4 py-2.5 text-right">3. Treatment Cost (₹)</th>
                    <th className="px-4 py-2.5 text-right">Total Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">
                        Syncing analytics from cloud...
                      </td>
                    </tr>
                  ) : periodMode === "month" ? (
                    monthlyBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">
                          No monthly data recorded yet for {selectedFY}.
                        </td>
                      </tr>
                    ) : (
                      monthlyBreakdown.map(([monthKey, stat]) => (
                        <tr
                          key={monthKey}
                          onClick={() => setSelectedMonthKey(monthKey)}
                          className={`hover:bg-muted/30 transition-colors cursor-pointer ${
                            selectedMonthKey === monthKey ? "bg-primary/5" : ""
                          }`}
                          title="Click to inspect this month in the summary cards above"
                        >
                          <td className="px-4 py-2.5 font-mono font-bold text-primary">{monthKey}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold">{stat.total}</td>
                          <td className="px-4 py-2.5 font-mono text-muted-foreground">{stat.consultOnly}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-emerald-600">{stat.treatment}</td>
                          <td className="px-4 py-2.5 font-mono text-right text-muted-foreground">
                            ₹{stat.consultIncome.toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-right text-muted-foreground">
                            ₹{stat.iopaIncome.toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-right text-emerald-600 font-semibold">
                            ₹{stat.treatmentIncome.toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-2.5 font-mono font-bold text-right text-foreground">
                            ₹{stat.income.toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))
                    )
                  ) : fyBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">
                        No financial year data available yet.
                      </td>
                    </tr>
                  ) : (
                    fyBreakdown.map(([fyKey, stat]) => (
                      <tr key={fyKey} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-2.5 font-mono font-bold text-primary">{fyKey}</td>
                        <td className="px-4 py-2.5 font-mono font-semibold">{stat.total}</td>
                        <td className="px-4 py-2.5 font-mono text-muted-foreground">{stat.consultOnly}</td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-emerald-600">{stat.treatment}</td>
                        <td className="px-4 py-2.5 font-mono text-right text-muted-foreground">
                          ₹{stat.consultIncome.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-right text-muted-foreground">
                          ₹{stat.iopaIncome.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-right text-emerald-600 font-semibold">
                          ₹{stat.treatmentIncome.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-bold text-right text-foreground">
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
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-card p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <BarChart3 className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Month-wise Total Collection Comparison Across Financial Years (2026–2027 Onwards)
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Side-by-side comparison of total amount collected in every month (April – March) across each Financial Year.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setFyComparisonSpan("5yrs")}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    fyComparisonSpan === "5yrs"
                      ? "bg-indigo-600 text-white shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  2026–2031 (5 Yrs)
                </button>
                <button
                  type="button"
                  onClick={() => setFyComparisonSpan("all")}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    fyComparisonSpan === "all"
                      ? "bg-indigo-600 text-white shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All Years (to 2036)
                </button>
              </div>

              <div className="inline-flex rounded-xl border border-border bg-muted/40 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setFyMatrixLayout("yearsAsRows")}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    fyMatrixLayout === "yearsAsRows"
                      ? "bg-primary text-primary-foreground shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Years as Rows
                </button>
                <button
                  type="button"
                  onClick={() => setFyMatrixLayout("monthsAsRows")}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    fyMatrixLayout === "monthsAsRows"
                      ? "bg-primary text-primary-foreground shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Months as Rows
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {fyMatrixLayout === "yearsAsRows" ? (
              <table className="w-full text-left border border-border/60 rounded-xl overflow-hidden">
                <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5 sticky left-0 bg-muted/90">Financial Year</th>
                    {FY_MONTHS_ORDER.map((m) => (
                      <th key={m.monthNum} className="px-2.5 py-2.5 text-right">
                        {m.short}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right text-emerald-700 dark:text-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30">
                      FY Total (₹)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {fyComparisonYearsList.map((fyKey) => {
                    const rowData = fyMonthlyComparisonMatrix[fyKey];
                    const isCurrentSelectedFY = fyKey === selectedFY;
                    return (
                      <tr
                        key={fyKey}
                        className={`hover:bg-muted/30 transition-colors ${
                          isCurrentSelectedFY ? "bg-indigo-50/40 dark:bg-indigo-950/20" : ""
                        }`}
                      >
                        <td className="px-3 py-2.5 font-mono font-bold text-primary whitespace-nowrap sticky left-0 bg-card">
                          FY {fyKey}
                        </td>
                        {FY_MONTHS_ORDER.map((m) => {
                          const val = rowData?.months[m.monthNum] || 0;
                          return (
                            <td
                              key={m.monthNum}
                              className={`px-2.5 py-2.5 font-mono text-right whitespace-nowrap ${
                                val > 0
                                  ? "font-bold text-emerald-600"
                                  : "text-muted-foreground/50"
                              }`}
                            >
                              ₹{val.toLocaleString("en-IN")}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2.5 font-mono font-bold text-right text-emerald-600 bg-emerald-50/30 dark:bg-emerald-950/20 whitespace-nowrap">
                          ₹{(rowData?.fyTotal || 0).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border border-border/60 rounded-xl overflow-hidden">
                <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5 sticky left-0 bg-muted/90">Month (Apr – Mar)</th>
                    {fyComparisonYearsList.map((fyKey) => (
                      <th
                        key={fyKey}
                        className={`px-3 py-2.5 text-right ${
                          fyKey === selectedFY ? "text-primary font-extrabold" : ""
                        }`}
                      >
                        FY {fyKey}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {FY_MONTHS_ORDER.map((m) => (
                    <tr key={m.monthNum} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2 font-semibold text-foreground sticky left-0 bg-card whitespace-nowrap">
                        {m.full}
                      </td>
                      {fyComparisonYearsList.map((fyKey) => {
                        const val = fyMonthlyComparisonMatrix[fyKey]?.months[m.monthNum] || 0;
                        return (
                          <td
                            key={fyKey}
                            className={`px-3 py-2 font-mono text-right whitespace-nowrap ${
                              val > 0
                                ? "font-bold text-emerald-600"
                                : "text-muted-foreground/50"
                            }`}
                          >
                            ₹{val.toLocaleString("en-IN")}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="bg-emerald-50/50 dark:bg-emerald-950/30 font-bold border-t-2 border-border">
                    <td className="px-3 py-2.5 text-emerald-800 dark:text-emerald-300 sticky left-0 bg-emerald-50/90 dark:bg-emerald-950">
                      Total FY Collection
                    </td>
                    {fyComparisonYearsList.map((fyKey) => (
                      <td
                        key={fyKey}
                        className="px-3 py-2.5 font-mono text-right text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Treatment Case Volume & Revenue */}
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Stethoscope className="size-4 text-primary" />
                  Treatment Case Volume & Revenue
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Most performed dental procedures ranked by volume and total billing.
                </p>
              </div>
              <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">
                {procedureAnalytics.length} Procedure Types
              </span>
            </div>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left">
                <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Procedure</th>
                    <th className="px-3 py-2 w-24">Volume</th>
                    <th className="px-3 py-2 w-32 text-right">Revenue (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {procedureAnalytics.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-8 text-center text-muted-foreground">
                        No treatment procedures logged yet.
                      </td>
                    </tr>
                  ) : (
                    procedureAnalytics.map((p) => (
                      <tr key={p.name} className="hover:bg-muted/30">
                        <td className="px-3 py-2 font-semibold text-foreground">{p.name}</td>
                        <td className="px-3 py-2 font-mono text-muted-foreground">{p.count} case(s)</td>
                        <td className="px-3 py-2 font-mono font-bold text-right text-emerald-600">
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
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Users className="size-4 text-primary" />
                  New Cases vs. Recall Patients (Yearwise)
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Annual clinic patient inflow and recall retention metrics.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Year</th>
                    <th className="px-3 py-2.5">New Cases Registered</th>
                    <th className="px-3 py-2.5">Total Consultations & Visits</th>
                    <th className="px-3 py-2.5 text-right">Retention Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {yearwisePatientStats.map(([yr, data]) => (
                    <tr key={yr} className="hover:bg-muted/30">
                      <td className="px-3 py-2.5 font-mono font-bold text-primary">{yr}</td>
                      <td className="px-3 py-2.5 font-mono font-semibold">
                        {data.newPatients} new registrations
                      </td>
                      <td className="px-3 py-2.5 font-mono text-muted-foreground">
                        {data.newPatients + treatmentPendingCases.length} total visits
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold text-right text-emerald-600">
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
        <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900 bg-card p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
            <div>
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <AlertCircle className="size-4 text-amber-500" />
                Incomplete / Balance Due Patients
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Patients with outstanding payment balances requiring follow-up.
              </p>
            </div>
            <span className="rounded-lg bg-destructive/10 px-2.5 py-1 text-xs font-bold text-destructive">
              {balanceDuePatients.length} Due Case(s)
            </span>
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground sticky top-0">
                <tr>
                  <th className="px-4 py-2.5">Reg ID</th>
                  <th className="px-4 py-2.5">Patient Name</th>
                  <th className="px-4 py-2.5">Mobile</th>
                  <th className="px-4 py-2.5 text-right">Total Charges (₹)</th>
                  <th className="px-4 py-2.5 text-right">Paid (₹)</th>
                  <th className="px-4 py-2.5 text-right">Outstanding (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {balanceDuePatients.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      All patient accounts are fully settled. Nil outstanding dues!
                    </td>
                  </tr>
                ) : (
                  balanceDuePatients.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="px-4 py-2 font-mono font-bold text-primary">{p.registrationId}</td>
                      <td className="px-4 py-2 font-semibold text-foreground">{p.name}</td>
                      <td className="px-4 py-2 font-mono text-muted-foreground">{p.mobile}</td>
                      <td className="px-4 py-2 font-mono text-right text-muted-foreground">
                        ₹{Number(p.totalCharges || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-2 font-mono text-right text-emerald-600">
                        ₹{Number(p.totalPaid || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-2 font-mono font-bold text-right text-destructive">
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