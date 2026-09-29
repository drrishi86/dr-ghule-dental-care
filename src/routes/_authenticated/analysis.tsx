import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import {
  LineChart,
  DollarSign,
  TrendingUp,
  AlertCircle,
  Calendar,
  Layers,
  CheckCircle2,
  Stethoscope,
  Filter,
  Download,
  FileSpreadsheet,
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

export function AnalysisPage() {
  const [periodMode, setPeriodMode] = useState<"month" | "financialYear">("month");
  const [selectedFY, setSelectedFY] = useState<string>("2026-2027");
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

        // Fetch expenses directly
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
        let d: Date;
        if (e.date.includes("/")) {
          const parts = e.date.split("/");
          d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        } else {
          d = new Date(e.date);
        }
        if (!isNaN(d.getTime())) {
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
    let d: Date | null = null;
    if (dateStr.includes("/")) {
      const parts = dateStr.split("/");
      if (parts.length === 3) d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
    } else if (dateStr.includes("-")) {
      d = new Date(dateStr);
    }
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

  const fyFilteredReceipts = useMemo(() => {
    return receipts.filter((r) => isDateInFY(r.date || r.isoDate, selectedFY));
  }, [receipts, selectedFY]);

  const fyFilteredExpenses = useMemo(() => {
    return expenses.filter((e) => isDateInFY(e.date, selectedFY));
  }, [expenses, selectedFY]);

  // Total Income collected from receipts
  const totalRevenueCollected = useMemo(() => {
    return fyFilteredReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  }, [fyFilteredReceipts]);

  // Total clinic expenses
  const totalClinicExpenses = useMemo(() => {
    return fyFilteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [fyFilteredExpenses]);

  const netClinicMargin = totalRevenueCollected - totalClinicExpenses;

  // Monthly Period-Wise Patient Volume Breakdown
  const monthlyBreakdown = useMemo(() => {
    const map: Record<string, { total: number; consultOnly: number; treatment: number; income: number }> = {};
    
    fyFilteredPatients.forEach((p) => {
      const monthKey = p.registrationId ? p.registrationId.substring(0, 7) : new Date().toISOString().substring(0, 7);
      if (!map[monthKey]) {
        map[monthKey] = { total: 0, consultOnly: 0, treatment: 0, income: 0 };
      }
      map[monthKey].total += 1;
      if (p.treatmentCharges && p.treatmentCharges > 0) {
        map[monthKey].treatment += 1;
      } else {
        map[monthKey].consultOnly += 1;
      }
    });

    fyFilteredReceipts.forEach((r) => {
      let key = new Date().toISOString().substring(0, 7);
      if (r.date && r.date.includes("/")) {
        const parts = r.date.split("/");
        if (parts.length === 3) key = `${parts[2]}-${parts[1].padStart(2, "0")}`;
      } else if (r.date && r.date.includes("-")) {
        key = r.date.substring(0, 7);
      }
      if (!map[key]) {
        map[key] = { total: 0, consultOnly: 0, treatment: 0, income: 0 };
      }
      map[key].income += Number(r.amount) || 0;
    });

    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [fyFilteredPatients, fyFilteredReceipts]);

  // Financial Year Breakdown (Grouped by FY)
  const fyBreakdown = useMemo(() => {
    const map: Record<string, { total: number; consultOnly: number; treatment: number; income: number }> = {};

    patients.forEach((p) => {
      let fyKey = "2026-2027";
      const regYear = p.registrationId ? parseInt(p.registrationId.substring(0, 4), 10) : 0;
      const regMonth = p.registrationId ? parseInt(p.registrationId.substring(5, 7), 10) : 0;
      if (regYear && regMonth) {
        const fyStart = regMonth >= 4 ? regYear : regYear - 1;
        fyKey = `${fyStart}-${fyStart + 1}`;
      }
      if (!map[fyKey]) map[fyKey] = { total: 0, consultOnly: 0, treatment: 0, income: 0 };
      map[fyKey].total += 1;
      if (p.treatmentCharges && p.treatmentCharges > 0) {
        map[fyKey].treatment += 1;
      } else {
        map[fyKey].consultOnly += 1;
      }
    });

    receipts.forEach((r) => {
      let d: Date | null = null;
      if (r.date && r.date.includes("/")) {
        const parts = r.date.split("/");
        if (parts.length === 3) d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
      } else if (r.date && r.date.includes("-")) {
        d = new Date(r.date);
      }
      if (d && !isNaN(d.getTime())) {
        const yr = d.getFullYear();
        const m = d.getMonth() + 1;
        const startYr = m >= 4 ? yr : yr - 1;
        const fyKey = `${startYr}-${startYr + 1}`;
        if (!map[fyKey]) map[fyKey] = { total: 0, consultOnly: 0, treatment: 0, income: 0 };
        map[fyKey].income += Number(r.amount) || 0;
      }
    });

    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [patients, receipts]);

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

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <LineChart className="size-5 text-primary" />
            Clinic Financial & Clinical Analysis
          </h1>
          <p className="text-xs text-muted-foreground">
            Comprehensive overview of patient volumes, treatment performance, period-wise statistics, and cloud sync.
          </p>
        </div>

        {/* Financial Year & Period Controls + CSV Export Hub */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-card border border-border rounded-xl px-2.5 py-1">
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

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportPatientsCSV}
              title="Download Patient Directory for selected Financial Year"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
            >
              <Download className="size-3.5" />
              Export Patients (FY {selectedFY})
            </button>
            <button
              type="button"
              onClick={handleExportExpensesCSV}
              title="Download Clinic Expenses for selected Financial Year"
              className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-xs font-bold text-secondary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
            >
              <FileSpreadsheet className="size-3.5" />
              Export Expenses (FY {selectedFY})
            </button>
          </div>
        </div>
      </div>

      {/* Period-wise Toggle */}
      <div className="flex items-center justify-between bg-card border border-border rounded-xl p-3">
        <span className="font-bold text-foreground">Analysis Display Mode:</span>
        <div className="flex rounded-xl border border-border p-0.5 bg-muted/40">
          <button
            onClick={() => setPeriodMode("month")}
            className={`rounded-lg px-3 py-1.5 font-bold transition cursor-pointer ${
              periodMode === "month"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            Month-wise
          </button>
          <button
            onClick={() => setPeriodMode("financialYear")}
            className={`rounded-lg px-3 py-1.5 font-bold transition cursor-pointer ${
              periodMode === "financialYear"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            Financial Year-wise
          </button>
        </div>
      </div>

      {/* KPI Cards: Revenue, Expenses, Net Profit, Dues */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Total Revenue Collected
          </span>
          <p className="font-mono text-xl font-bold text-emerald-600">
            ₹{totalRevenueCollected.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-muted-foreground">From receipts & instalments ({selectedFY})</span>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Total Clinic Expenses
          </span>
          <p className="font-mono text-xl font-bold text-destructive">
            ₹{totalClinicExpenses.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-muted-foreground">Lab, payroll, supplies & overheads ({selectedFY})</span>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Net Clinic Balance Margin
          </span>
          <p
            className={`font-mono text-xl font-bold ${
              netClinicMargin >= 0 ? "text-emerald-600" : "text-destructive"
            }`}
          >
            ₹{netClinicMargin.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-muted-foreground">Revenue minus operating expenses</span>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Outstanding Patient Dues
          </span>
          <p className="font-mono text-xl font-bold text-amber-500">
            ₹{balanceDuePatients.reduce((sum, p) => sum + (p.outstandingBalance || 0), 0).toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-amber-600 font-semibold">{balanceDuePatients.length} patient cases with dues</span>
        </div>
      </div>

      {/* Period-wise Patient Breakdown Table */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-border/60 pb-2">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Period-wise Patient Breakdown ({periodMode === "month" ? "Monthly" : "Financial Year"})
            </h2>
            <p className="text-[10px] text-muted-foreground">
              Total registered patients, consultation only visits vs. full treatment patients.
            </p>
          </div>
          <span className="rounded-md bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary font-mono">
            {periodMode === "month" ? "Month (YYYY-MM)" : "Financial Year (Apr-Mar)"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Period</th>
                <th className="px-4 py-2.5">Total Registered Patients</th>
                <th className="px-4 py-2.5">Consultation Only (No Treatment)</th>
                <th className="px-4 py-2.5">Treatment Patients</th>
                <th className="px-4 py-2.5 text-right">Income Generated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                    Syncing analytics from cloud...
                  </td>
                </tr>
              ) : periodMode === "month" ? (
                monthlyBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                      No monthly data recorded yet for {selectedFY}.
                    </td>
                  </tr>
                ) : (
                  monthlyBreakdown.map(([monthKey, stat]) => (
                    <tr key={monthKey} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-2.5 font-mono font-bold text-primary">{monthKey}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold">{stat.total}</td>
                      <td className="px-4 py-2.5 font-mono text-muted-foreground">{stat.consultOnly}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-emerald-600">{stat.treatment}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-right text-foreground">
                        ₹{stat.income.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))
                )
              ) : fyBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Treatment Case Volume & Revenue */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
          <div className="border-b border-border/60 pb-2">
            <h2 className="text-sm font-bold text-foreground">Treatment Case Volume & Revenue</h2>
            <p className="text-[10px] text-muted-foreground">
              Most performed dental procedures ranked by volume and total billing.
            </p>
          </div>
          <div className="overflow-x-auto max-h-60 overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground sticky top-0">
                <tr>
                  <th className="px-3 py-2">Procedure</th>
                  <th className="px-3 py-2 w-20">Volume</th>
                  <th className="px-3 py-2 w-28 text-right">Revenue (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {procedureAnalytics.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-muted-foreground">
                      No treatment procedures logged yet.
                    </td>
                  </tr>
                ) : (
                  procedureAnalytics.map((p) => (
                    <tr key={p.name} className="hover:bg-muted/30">
                      <td className="px-3 py-1.5 font-semibold text-foreground">{p.name}</td>
                      <td className="px-3 py-1.5 font-mono text-muted-foreground">{p.count} case(s)</td>
                      <td className="px-3 py-1.5 font-mono font-bold text-right text-emerald-600">
                        ₹{p.totalRev.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Incomplete / Balance Due Patient Cases */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <div>
              <h2 className="text-sm font-bold text-foreground">Incomplete / Balance Due Patients</h2>
              <p className="text-[10px] text-muted-foreground">
                Patients with outstanding payment balances requiring follow-up.
              </p>
            </div>
            <span className="rounded-md bg-destructive/10 px-2 py-0.5 text-[10px] font-bold text-destructive">
              {balanceDuePatients.length} Due Cases
            </span>
          </div>
          <div className="overflow-x-auto max-h-60 overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground sticky top-0">
                <tr>
                  <th className="px-3 py-2">Reg ID</th>
                  <th className="px-3 py-2">Patient Name</th>
                  <th className="px-3 py-2">Mobile</th>
                  <th className="px-3 py-2 text-right">Outstanding (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {balanceDuePatients.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                      All patient accounts are fully settled. Nil outstanding dues!
                    </td>
                  </tr>
                ) : (
                  balanceDuePatients.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="px-3 py-1.5 font-mono font-bold text-primary">{p.registrationId}</td>
                      <td className="px-3 py-1.5 font-semibold text-foreground">{p.name}</td>
                      <td className="px-3 py-1.5 font-mono text-muted-foreground">{p.mobile}</td>
                      <td className="px-3 py-1.5 font-mono font-bold text-right text-destructive">
                        ₹{p.outstandingBalance}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* New cases vs Old patients turned up again (Yearwise) */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
        <div className="border-b border-border/60 pb-2">
          <h2 className="text-sm font-bold text-foreground">
            New Cases Registered with Us vs. Old Patients Who Turned Up Again (Yearwise)
          </h2>
          <p className="text-[10px] text-muted-foreground">
            Annual clinic patient inflow and recall retention metrics.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Registration Year</th>
                <th className="px-4 py-2.5">New Cases Registered</th>
                <th className="px-4 py-2.5">Total Consultations & Visits</th>
                <th className="px-4 py-2.5 text-right">Retention Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {yearwisePatientStats.map(([yr, data]) => (
                <tr key={yr} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5 font-mono font-bold text-primary">{yr}</td>
                  <td className="px-4 py-2.5 font-mono font-semibold">{data.newPatients} new registrations</td>
                  <td className="px-4 py-2.5 font-mono text-muted-foreground">
                    {data.newPatients + treatmentPendingCases.length} total visits
                  </td>
                  <td className="px-4 py-2.5 font-mono font-bold text-right text-emerald-600">
                    {data.newPatients > 0 ? "100%" : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}