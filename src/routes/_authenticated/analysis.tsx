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
  Receipt,
  CreditCard,
  Printer,
  ShieldCheck,
  Calculator,
  ArrowUpRight,
  Clock,
  Target,
  Zap,
} from "lucide-react";
import {
  getLocalPatients,
  getLocalBills,
  getLocalExpenses,
  getLocalAppointments,
  getLocalWorkdone,
  Patient,
  BillRecord,
  ExpenseRecord,
  AppointmentRecord,
  WorkdoneItem,
  syncPatientsFromCloud,
  syncBillsFromCloud,
  syncExpensesFromCloud,
  syncAppointmentsFromCloud,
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
    "collection" | "fyComparison" | "clinical" | "dues" | "cashClose" | "all"
  >("collection");
  const [periodMode, setPeriodMode] = useState<"month" | "financialYear">("month");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    new Date().toISOString().substring(0, 7)
  );
  const [selectedFY, setSelectedFY] = useState<string>("2026-2027");
  // ६० ते ९० दिवसांचे पोस्ट-एक्सट्रॅक्शन प्रोस्थेटिक रिकॉल्स
  const postExtractionAlerts = useMemo<PostExtractionRecallAlert[]>(() => {
    try {
      return getPostExtractionRecalls(selectedFY);
    } catch {
      return [];
    }
  }, [workdoneList, selectedFY]);

  // प्रोसीजर कॅटेगरीनुसार केसेस, महसूल आणि येणेबाकीचे वर्गीकरण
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

    // १. वर्कडन नोंदींवरून केसेसची स्थिती मोजणे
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

    // २. बिलिंग नोंदींवरून कॅटेगरीनुसार प्रत्यक्ष महसूल मोजणे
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

    // ३. रुग्णांच्या येणेबाकीचा ताळमेळ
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

  // प्रोसीजर कॅटेगरीनुसार केसेस, महसूल आणि येणेबाकीचे वर्गीकरण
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

    // १. वर्कडन नोंदींवरून केसेसची स्थिती मोजणे
    workdone.forEach((w) => {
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

    // २. बिलिंग नोंदींवरून कॅटेगरीनुसार प्रत्यक्ष महसूल आणि येणेबाकी मोजणे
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

    // रुग्णांच्या येणेबाकीचा ताळमेळ
    patients.forEach((p) => {
      if (p.outstandingBalance && p.outstandingBalance > 0) {
        // सामान्यतः प्रलंबित कामाचे प्रो-डेटा प्रमाण
        const pWork = workdone.find((w) => String(w.patientId) === String(p.id));
        const cat = pWork ? classifyProcedureText(pWork.procedureDone).category : "Diagnostic & General";
        if (categories[cat]) {
          categories[cat].outstanding += Number(p.outstandingBalance);
        }
      }
    });

    return categories;
  }, [workdone, bills, patients]);

  // १-क्लिक WhatsApp रिकॉल मेसेज पाठवणे
  const handleSendRecallWhatsApp = (alertItem: PostExtractionRecallAlert) => {
    const phone = alertItem.mobile ? alertItem.mobile.replace(/\D/g, "") : "";
    const text = `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*\n*फॉलो-अप व दात पुनर्रचना सल्लामसलत*\n\nप्रिय *${alertItem.patientName}* (Reg: ${alertItem.registrationId}),\n\nआपल्या दाताचे निर्जंतुकीकरण व दात काढण्याची शस्त्रक्रिया (${alertItem.extractionDate}) होऊन २ ते ३ महिने पूर्ण झाले आहेत. ✅\nआता त्या जागेवरील हाड व हिरडी पूर्णपणे बरी झाली असून नवीन दात (*डेंटल इम्प्लांट / फिक्स झिरकोनिया ब्रिज / कवळी*) बसवण्यास ती जागा योग्य झाली आहे.\n\nवेळेवर नवीन दात न बसवल्यास शेजारील दात सरकणे, चावण्यास अडचण व हाड झिजणे अशा समस्या उद्भवू शकतात.\n\n📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई\n📞 अपॉइंटमेंटसाठी संपर्क: +91 90678 01333`;
    const waUrl = phone
      ? `https://api.whatsapp.com/send?phone=91${phone}&text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  // Day-End Cash-Close Date State (Defaults to Today)
  const [cashCloseDate, setCashCloseDate] = useState<string>(() =>
    new Date().toISOString().split("T")[0]
  );
  const [fyMatrixLayout, setFyMatrixLayout] = useState<"yearsAsRows" | "monthsAsRows">("yearsAsRows");
  const [fyComparisonSpan, setFyComparisonSpan] = useState<"5yrs" | "all">("5yrs");

  const [loading, setLoading] = useState(true);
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
      return saved ? JSON.parse(saved) : getLocalExpenses();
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
    const baseYears: string[] = ["2024-2025", "2025-2026", "2026-2027"];
    const endYr = fyComparisonSpan === "5yrs" ? 2030 : 2035;
    for (let yr = 2027; yr <= endYr; yr++) {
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

  // MULTI-YEAR THREE-PILLAR OVERLAY COMPARISON (FY 2024-25, FY 2025-26, FY 2026-27)
  const threeYearOverlayMetrics = useMemo(() => {
    const getFYRevenue = (fyStr: string) => fyMonthlyComparisonMatrix[fyStr]?.fyTotal || 0;
    const rev24 = getFYRevenue("2024-2025");
    const rev25 = getFYRevenue("2025-2026");
    const rev26 = getFYRevenue("2026-2027");

    const getQuarterTotal = (fyStr: string, qMonths: number[]) => {
      const mData = fyMonthlyComparisonMatrix[fyStr]?.months || {};
      return qMonths.reduce((sum, m) => sum + (mData[m] || 0), 0);
    };

    // Quarters: Q1 (Apr-Jun), Q2 (Jul-Sep), Q3 (Oct-Dec), Q4 (Jan-Mar)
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
    mSet.add(new Date().toISOString().substring(0, 7));
    patients.forEach((p) => {
      if (p.registrationId && /^\d{4}-\d{2}/.test(p.registrationId)) {
        mSet.add(p.registrationId.substring(0, 7));
      }
    });
    allocatedPaymentEvents.forEach((ev) => mSet.add(ev.monthKey));
    return Array.from(mSet).sort().reverse();
  }, [patients, allocatedPaymentEvents]);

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

  const totalRevenueCollected = fyCollectionSplit.total;
  const totalClinicExpenses = useMemo(() => {
    return fyFilteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [fyFilteredExpenses]);
  const netClinicMargin = totalRevenueCollected - totalClinicExpenses;

  // Day-End Cash-Close Calculations
  const dayEndStats = useMemo(() => {
    const matchedReceipts = receipts.filter((r) => {
      const rDate = parseClinicDate(r.date, r.isoDate || r.created_at);
      if (!rDate) return false;
      const iso = rDate.toISOString().split("T")[0];
      return iso === cashCloseDate;
    });
    const matchedExpenses = expenses.filter((e) => {
      const eDate = parseClinicDate(e.date, e.isoDate || e.created_at);
      if (!eDate) return false;
      const iso = eDate.toISOString().split("T")[0];
      return iso === cashCloseDate;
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

  // PROCEDURE PIPELINE VS. CONVERSION VELOCITY ANALYTICS
  const procedurePipelineAnalytics = useMemo(() => {
    const funnelMap: Record<
      string,
      {
        advisedCount: number;
        advisedVal: number;
        completedCount: number;
        completedVal: number;
      }
    > = {};

    let totalAdvisedCount = 0;
    let totalAdvisedVal = 0;
    let totalCompletedCount = 0;
    let totalCompletedVal = 0;

    // 1. Scan Treatment Plans (Advised Work)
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

    // 2. Scan Workdone (Completed Procedures) - Supporting both aggregated & single procedure fields
    workdoneList.forEach((w) => {
      const isCompleted = w.status === "Completed" || !w.status;
      if (!isCompleted) return;

      const rawProcs = (w as any).procedures || (w as any).procedure || (w as any).procedureName || (w as any).procedureDone || "General Procedure";
      const procNames = String(rawProcs)
        .split(/[,;\n]+/)
        .map((p) => p.trim())
        .filter(Boolean);

      const fee = Number(w.cost || (w as any).charges || (w as any).amount || 0);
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

  const yearwisePatientStats = useMemo(() => {
    const stats: Record<string, { newPatients: number; recalls: number }> = {};
    patients.forEach((p) => {
      const year = p.registrationId ? p.registrationId.substring(0, 4) : new Date().getFullYear().toString();
      if (!stats[year]) stats[year] = { newPatients: 0, recalls: 0 };
      stats[year].newPatients += 1;
    });
    return Object.entries(stats).sort((a, b) => b[0].localeCompare(a[0]));
  }, [patients]);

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
      {/* Print isolation style for Day-End report */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-dayend, #printable-dayend * {
            visibility: visible !important;
          }
          #printable-dayend {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 15mm !important;
            background: white !important;
            color: black !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      {/* 1. TOP EXECUTIVE HEADER */}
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

      {/* 2A. 60-90 DAYS POST-EXTRACTION PROSTHETIC RECALL RADAR */}
      {postExtractionAlerts.length > 0 && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/60 p-5 space-y-3.5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/80 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center border border-amber-200 shadow-2xs">
                <AlertCircle className="size-4.5 text-amber-700" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-amber-950 flex items-center gap-2">
                  <span>Post-Extraction Prosthetic Recall Surveillance (60–90 Days Window)</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white">
                    {postExtractionAlerts.length} Due for Replacement
                  </span>
                </h3>
                <p className="text-[11px] text-amber-800 font-medium">
                  Patients whose bone has healed post-extraction. Follow-up for Dental Implants, Bridges, or Dentures to prevent arch collapse.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {postExtractionAlerts.slice(0, 6).map((item) => (
              <div
                key={`${item.patientId}_${item.treatedToothNo}`}
                className="p-3.5 rounded-xl border border-amber-200 bg-white shadow-2xs space-y-2.5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-xs">{item.patientName}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[9px] font-black border ${
                        item.status === "Due"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      {item.daysPassed} Days Passed ({item.status})
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                    ID: {item.registrationId} · Tooth: <strong className="text-blue-700">#{item.treatedToothNo}</strong>
                  </div>
                  <div className="text-[10px] text-slate-600 font-semibold mt-1 bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                    Extracted: {item.extractionDate} → Suggested: {item.suggestedRecallDate}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSendRecallWhatsApp(item)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-2xs transition cursor-pointer"
                >
                  <Sparkles className="size-3.5 text-amber-300" />
                  <span>Send Prosthetic Recall (WhatsApp)</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2B. CLINICAL PROCEDURE BREAKDOWN & FINANCIAL REVENUE MATRIX */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs space-y-0">
        <div className="p-4.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Stethoscope className="size-4 text-blue-600" />
              Procedure-Wise Clinical Cases, Revenue & Outstanding Matrix ({selectedFY})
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

      {/* 2. TOP-LEVEL FINANCIAL HEALTH KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-emerald-50/50 to-white p-4.5 rounded-2xl border border-emerald-100 shadow-xs hover:border-emerald-300 transition-all flex flex-col justify-between">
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
            Settled receipts & instalments (FY {selectedFY})
          </span>
        </div>
        <div className="bg-gradient-to-br from-rose-50/50 to-white p-4.5 rounded-2xl border border-rose-100 shadow-xs hover:border-rose-300 transition-all flex flex-col justify-between">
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
            Lab, materials, salaries & overheads (FY {selectedFY})
          </span>
        </div>
        <div className="bg-gradient-to-br from-blue-50/50 to-white p-4.5 rounded-2xl border border-blue-100 shadow-xs hover:border-blue-300 transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Net Clinic Balance Margin
            </span>
            <span className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 shadow-2xs">
              <TrendingUp className="size-4" />
            </span>
          </div>
          <p
            className={`font-mono tabular-nums text-2xl font-extrabold mt-2 ${netClinicMargin >= 0 ? "text-emerald-600" : "text-rose-600"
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
          className="bg-gradient-to-br from-amber-50/50 to-white p-4.5 rounded-2xl border border-amber-100 shadow-xs hover:border-amber-300 transition-all flex flex-col justify-between cursor-pointer group"
          title="Click to view patients with balance due"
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSectionTab("collection")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${activeSectionTab === "collection"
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
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${activeSectionTab === "fyComparison"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
          >
            <BarChart3 className="size-3.5" />
            <span>2. Multi-Year Growth (FY 24–27)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSectionTab("cashClose")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${activeSectionTab === "cashClose"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs"
                : "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
              }`}
          >
            <Calculator className="size-3.5" />
            <span>3. Day-End Cash-Close & Reconciliation</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSectionTab("clinical")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${activeSectionTab === "clinical"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
          >
            <Target className="size-3.5" />
            <span>4. Procedure Pipeline & Conversion</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSectionTab("dues")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${activeSectionTab === "dues"
                ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
          >
            <AlertCircle className="size-3.5" />
            <span>5. Balance Due ({balanceDuePatients.length})</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => setActiveSectionTab("all")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-all cursor-pointer ${activeSectionTab === "all"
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
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${periodMode === "month"
                        ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMode("financialYear")}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${periodMode === "financialYear"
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
          TAB 2: MULTI-YEAR COMPARATIVE GROWTH OVERLAY (FY 2024-25 TO FY 2026-27)
         ===================================================================================== */}
      {(activeSectionTab === "fyComparison" || activeSectionTab === "all") && (
        <div className="space-y-5">
          {/* REFINEMENT 5: 3-YEAR EXECUTIVE GROWTH OVERLAY CARD */}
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
                <p className="text-[11px] text-slate-500 font-medium">
                  Annual revenue trajectory & quarterly velocity across three sequential financial cycles.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 font-mono font-bold text-xs flex items-center gap-1 shadow-2xs">
                  <ArrowUpRight className="size-3.5" />
                  <span>YoY Trend: {threeYearOverlayMetrics.yoyGrowth26 >= 0 ? `+${threeYearOverlayMetrics.yoyGrowth26}%` : `${threeYearOverlayMetrics.yoyGrowth26}%`}</span>
                </span>
              </div>
            </div>

            {/* Annual 3-Pillar Comparison Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Baseline Year</span>
                <span className="font-extrabold text-xs text-slate-700 mt-0.5">FY 2024–2025</span>
                <p className="font-mono tabular-nums text-xl font-extrabold text-slate-900 mt-2">
                  ₹{threeYearOverlayMetrics.rev24.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-slate-400 font-medium mt-1">Foundational Annual Volume</span>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Expansion Year</span>
                  <span className="text-[10px] font-bold font-mono text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                    {threeYearOverlayMetrics.yoyGrowth25 >= 0 ? `+${threeYearOverlayMetrics.yoyGrowth25}%` : `${threeYearOverlayMetrics.yoyGrowth25}%`}
                  </span>
                </div>
                <span className="font-extrabold text-xs text-blue-900 mt-0.5">FY 2025–2026</span>
                <p className="font-mono tabular-nums text-xl font-extrabold text-blue-700 mt-2">
                  ₹{threeYearOverlayMetrics.rev25.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-slate-400 font-medium mt-1">Prior Financial Year Gross</span>
              </div>

              <div className="bg-white p-4 rounded-2xl border-2 border-indigo-500 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">Current Year</span>
                  <span className="text-[10px] font-extrabold font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                    Active Run-Rate
                  </span>
                </div>
                <span className="font-black text-xs text-indigo-950 mt-0.5">FY 2026–2027</span>
                <p className="font-mono tabular-nums text-2xl font-black text-indigo-600 mt-2">
                  ₹{threeYearOverlayMetrics.rev26.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-slate-400 font-medium mt-1">Executive Target Cycle</span>
              </div>
            </div>

            {/* Quarterly Side-by-Side Breakdown Matrix */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
              <span className="font-extrabold text-[11px] text-slate-800 uppercase tracking-wider block">
                Quarterly Trajectory Analysis (Q1 to Q4 Overlay)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                {threeYearOverlayMetrics.quarterMatrix.map((q) => (
                  <div key={q.name} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <span className="font-extrabold text-[11px] text-indigo-900 block border-b border-slate-200 pb-1">
                      {q.name}
                    </span>
                    <div className="flex justify-between text-[10px] pt-0.5">
                      <span className="text-slate-400 font-semibold">2024–25:</span>
                      <span className="font-mono font-bold text-slate-700">₹{q.fy24.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400 font-semibold">2025–26:</span>
                      <span className="font-mono font-bold text-blue-700">₹{q.fy25.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-indigo-600 font-black">2026–27:</span>
                      <span className="font-mono font-black text-indigo-700">₹{q.fy26.toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Month-wise Detailed Comparison Matrix */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors space-y-0">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-2xs">
                  <BarChart3 className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Month-wise Total Collection Comparison Across Financial Years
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
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${fyComparisonSpan === "5yrs"
                        ? "bg-white text-indigo-700 shadow-2xs border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    2024–2029 (5 Yrs)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFyComparisonSpan("all")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${fyComparisonSpan === "all"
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
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${fyMatrixLayout === "yearsAsRows"
                        ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    Years as Rows
                  </button>
                  <button
                    type="button"
                    onClick={() => setFyMatrixLayout("monthsAsRows")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${fyMatrixLayout === "monthsAsRows"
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
                          className={`hover:bg-slate-50/70 transition-colors ${isCurrentSelectedFY ? "bg-blue-50/30" : ""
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
                                className={`px-3 py-3.5 font-mono tabular-nums text-right whitespace-nowrap border-r border-slate-100 last:border-r-0 ${val > 0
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
                          className={`px-3 py-3.5 text-right border-r border-slate-100 last:border-r-0 ${fyKey === selectedFY ? "text-blue-700 font-extrabold bg-blue-50/40" : ""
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
                              className={`px-3 py-3 font-mono tabular-nums text-right whitespace-nowrap border-r border-slate-100 last:border-r-0 ${val > 0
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
        </div>
      )}

      {/* =====================================================================================
          TAB 3: DAY-END PRACTICE CASH-CLOSE & RECONCILIATION
         ===================================================================================== */}
      {(activeSectionTab === "cashClose" || activeSectionTab === "all") && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-4 hover:border-emerald-300 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-700 border border-emerald-200/60 shadow-2xs">
                  <Calculator className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Automated Day-End Practice Cash-Close & Reconciliation
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Audit daily payment modes (Cash, UPI, Bank Transfer, Card, Cheque), subtract today&apos;s expenses, and reconcile the cash drawer.
                  </p>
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
                    const data = exportAllClinicData();
                    const blob = new Blob([data], { type: "application/json" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `dr_ghule_clinic_backup_${cashCloseDate}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100/80 px-3.5 py-1.5 text-xs font-bold text-emerald-800 shadow-2xs transition cursor-pointer"
                >
                  <Download className="size-3.5" />
                  <span>Download Snapshot</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  <span>Print Statement</span>
                </button>
              </div>
            </div>

            <div id="printable-dayend" className="space-y-4 pt-2">
              <div className="hidden print:block text-center border-b-2 border-emerald-700 pb-3 mb-4">
                <h1 className="font-extrabold text-xl text-slate-900">Dr. Ghule Dental Care & Root Canal Centre</h1>
                <p className="text-xs text-slate-600 font-bold">Day-End Financial Cash-Close & Reconciliation Statement</p>
                <p className="text-xs font-mono text-slate-500">Audit Date: {cashCloseDate}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
                    Total Collected ({cashCloseDate})
                  </span>
                  <p className="font-mono tabular-nums text-2xl font-extrabold text-emerald-700">
                    ₹{dayEndStats.totalCollectedToday.toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">
                    {dayEndStats.matchedReceipts.length} receipt(s) issued today
                  </span>
                </div>
                <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800 block mb-1">
                    Expenses Paid Today
                  </span>
                  <p className="font-mono tabular-nums text-2xl font-extrabold text-rose-600">
                    ₹{dayEndStats.totalExpensesToday.toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">
                    {dayEndStats.matchedExpenses.length} expense log(s) today
                  </span>
                </div>
                <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 to-white p-4 shadow-2xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-950 block mb-1">
                    Net Cash Drawer Balance
                  </span>
                  <p className="font-mono tabular-nums text-2xl font-extrabold text-blue-700">
                    ₹{dayEndStats.netCashDrawer.toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">
                    Cash received minus cash expenses
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 shadow-2xs">
                <span className="font-extrabold text-xs text-slate-900 block uppercase tracking-wider">
                  Payment Mode Distribution for {cashCloseDate}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="bg-white p-3 rounded-xl border border-emerald-200 shadow-2xs hover:border-emerald-300 transition-colors">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Cash</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-emerald-700 mt-1 block">
                      ₹{dayEndStats.cashTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-blue-200 shadow-2xs hover:border-blue-300 transition-colors">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">UPI / QR</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-blue-700 mt-1 block">
                      ₹{dayEndStats.upiTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-colors">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Bank Transfer</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-slate-900 mt-1 block">
                      ₹{dayEndStats.bankTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-colors">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Credit/Debit Card</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-slate-900 mt-1 block">
                      ₹{dayEndStats.cardTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-colors">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Cheque</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-slate-900 mt-1 block">
                      ₹{dayEndStats.chequeTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Today's Receipts Table */}
              <div className="space-y-2">
                <span className="font-extrabold text-xs text-slate-900 block uppercase tracking-wider">
                  Itemized Receipts Issued on {cashCloseDate} ({dayEndStats.matchedReceipts.length})
                </span>
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-4 py-3">Receipt No</th>
                        <th className="px-4 py-3">Reg ID</th>
                        <th className="px-5 py-3">Patient Name</th>
                        <th className="px-4 py-3">Mode</th>
                        <th className="px-5 py-3 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {dayEndStats.matchedReceipts.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                            No payment receipts recorded for {cashCloseDate}.
                          </td>
                        </tr>
                      ) : (
                        dayEndStats.matchedReceipts.map((r: any) => (
                          <tr key={r.id} className="hover:bg-slate-50/80">
                            <td className="px-4 py-3 font-mono font-bold text-blue-700">{r.receiptNo || r.receipt_no}</td>
                            <td className="px-4 py-3 font-mono text-slate-500">{r.registrationId || "—"}</td>
                            <td className="px-5 py-3 font-bold text-slate-900">{r.patientName || "Patient"}</td>
                            <td className="px-4 py-3">{r.modeOfPayment || r.mode_of_payment || r.paymentMode || "Cash"}</td>
                            <td className="px-5 py-3 font-mono tabular-nums font-bold text-right text-emerald-600">
                              ₹{Number(r.amount || 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Today's Expenses Table */}
              <div className="space-y-2 pt-2">
                <span className="font-extrabold text-xs text-slate-900 block uppercase tracking-wider">
                  Itemized Expenses Logged on {cashCloseDate} ({dayEndStats.matchedExpenses.length})
                </span>
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-4 py-3">Description / Title</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Recipient / Vendor</th>
                        <th className="px-5 py-3 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {dayEndStats.matchedExpenses.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                            No expense records logged for {cashCloseDate}.
                          </td>
                        </tr>
                      ) : (
                        dayEndStats.matchedExpenses.map((e: any) => (
                          <tr key={e.id} className="hover:bg-slate-50/80">
                            <td className="px-4 py-3 font-bold text-slate-900">{e.description}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                {e.category}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-600">{e.recipient || "—"}</td>
                            <td className="px-5 py-3 font-mono tabular-nums font-bold text-right text-rose-600">
                              ₹{Number(e.amount || 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================================
          TAB 4: PROCEDURE PIPELINE & CONVERSION VELOCITY ANALYTICS
         ===================================================================================== */}
      {(activeSectionTab === "clinical" || activeSectionTab === "all") && (
        <div className="space-y-5">
          {/* REFINEMENT 3: 3-STAGE CONVERSION FUNNEL BANNER */}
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
                <p className="text-[11px] text-slate-500 font-medium">
                  Tracks how many recommended treatment plans successfully convert into executed and billed clinical procedures.
                </p>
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

            {/* 3-Stage Pipeline Funnel Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Stage 1: Advised</span>
                <span className="font-extrabold text-xs text-slate-700 mt-0.5">In Treatment Plans</span>
                <p className="font-mono tabular-nums text-xl font-extrabold text-slate-900 mt-2">
                  ₹{procedurePipelineAnalytics.totalAdvisedVal.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-slate-500 font-semibold mt-1">
                  {procedurePipelineAnalytics.totalAdvisedCount} recommended procedure(s)
                </span>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-2xs flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Stage 2: Pending</span>
                <span className="font-extrabold text-xs text-amber-900 mt-0.5">Accepted / In Progress</span>
                <p className="font-mono tabular-nums text-xl font-extrabold text-amber-600 mt-2">
                  ₹{Math.max(0, procedurePipelineAnalytics.totalAdvisedVal - procedurePipelineAnalytics.totalCompletedVal).toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-amber-700 font-medium mt-1">
                  Pipeline under execution
                </span>
              </div>

              <div className="bg-white p-4 rounded-2xl border-2 border-emerald-500 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600">Stage 3: Completed</span>
                <span className="font-black text-xs text-emerald-950 mt-0.5">Billed & Executed</span>
                <p className="font-mono tabular-nums text-2xl font-black text-emerald-600 mt-2">
                  ₹{procedurePipelineAnalytics.totalCompletedVal.toLocaleString("en-IN")}
                </p>
                <span className="text-[10px] text-emerald-700 font-bold mt-1">
                  {procedurePipelineAnalytics.totalCompletedCount} completed case(s)
                </span>
              </div>
            </div>
          </div>

          {/* Itemized Procedure Conversion Velocity Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors space-y-0">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Stethoscope className="size-4 text-blue-600" />
                    Procedure Velocity & Execution Rate
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Conversion percentage from advised treatment plans to completed chairside work.
                  </p>
                </div>
                <span className="rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[10px] font-extrabold text-blue-700">
                  {procedurePipelineAnalytics.procedureBreakdown.length} Procedures
                </span>
              </div>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10">
                    <tr>
                      <th className="px-4 py-3">Procedure</th>
                      <th className="px-3 py-3 text-center">Advised</th>
                      <th className="px-3 py-3 text-center">Done</th>
                      <th className="px-4 py-3 text-right">Conversion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {procedurePipelineAnalytics.procedureBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-slate-400 font-medium">
                          No procedure pipeline records found yet.
                        </td>
                      </tr>
                    ) : (
                      procedurePipelineAnalytics.procedureBreakdown.map((p) => (
                        <tr key={p.name} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-4 py-3 font-bold text-slate-900">{p.name}</td>
                          <td className="px-3 py-3 text-center font-mono text-slate-500">{p.advisedCount}</td>
                          <td className="px-3 py-3 text-center font-mono font-bold text-emerald-600">{p.completedCount}</td>
                          <td className="px-4 py-3 text-right">
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-extrabold ${p.velocityPercent >= 75
                                  ? "bg-emerald-100 text-emerald-800"
                                  : p.velocityPercent >= 40
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                            >
                              {p.velocityPercent}%
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Yearwise Patient Registration & Retention */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors space-y-0">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Users className="size-4 text-blue-600" />
                    New Cases vs. Patient Inflow (Yearwise)
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Annual clinic patient registration and treatment engagement trends.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                    <tr>
                      <th className="px-4 py-3.5">Year</th>
                      <th className="px-4 py-3.5">New Registrations</th>
                      <th className="px-4 py-3.5 text-right">Clinical Inflow</th>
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
                        <td className="px-4 py-3.5 font-mono tabular-nums font-extrabold text-right text-emerald-600">
                          {data.newPatients} active cases
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================================
          TAB 5: INCOMPLETE / BALANCE DUE PATIENT CASES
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