import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect, useMemo, Component, ErrorInfo, ReactNode } from "react";
import {
  Receipt,
  Plus,
  Search,
  Trash2,
  Edit,
  Printer,
  X,
  Lock,
  ArrowLeft,
  Save,
  Eye,
  Sparkles,
  Wallet,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Stethoscope,
  FolderPlus,
  CheckCircle2,
  Clock,
  FolderOpen,
  QrCode,
  Share2,
  Check,
  CreditCard,
  Building2,
  ChevronDown,
  HandCoins,
  ShieldCheck,
  Filter,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  BillRecord,
  TreatmentPlanRecord,
  getCurrentUserSession,
  syncPatientsFromCloud,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
  renderWhatsAppTemplate,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

export const Route = createFileRoute("/_authenticated/billing")({
  component: BillingPageWrapper,
  errorComponent: BillingRouteErrorFallback,
});

function BillingRouteErrorFallback({ error, reset }: { error: any; reset: () => void }) {
  return (
    <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-rose-200 shadow-xl space-y-4 text-center">
      <div className="size-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
        <AlertTriangle className="size-6" />
      </div>
      <div>
        <h2 className="text-base font-extrabold text-slate-900">Billing Ledger Recovery</h2>
        <p className="text-xs text-slate-500 mt-1">
          A temporary cached data conflict prevented the billing ledger from rendering.
        </p>
      </div>
      {error?.message && (
        <p className="text-[11px] font-mono bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-rose-700 text-left overflow-x-auto">
          {error.message}
        </p>
      )}
      <div className="flex items-center justify-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.removeItem("clinic_bills_data");
              localStorage.removeItem("clinic_receipts_data");
              localStorage.removeItem("clinic_active_episode_id");
            } catch {}
            reset();
            window.location.reload();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all"
        >
          <RefreshCw className="size-3.5" />
          <span>Reset Cache & Reload</span>
        </button>
      </div>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}
class BillingErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Billing component error caught:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <BillingRouteErrorFallback
          error={this.state.error}
          reset={() => this.setState({ hasError: false, error: null })}
        />
      );
    }
    return this.props.children;
  }
}

function BillingPageWrapper() {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);
  
  if (!isClient) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-3 text-emerald-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-sm">Loading Financial Workspace...</p>
        </div>
      </div>
    );
  }
  return (
    <BillingErrorBoundary>
      <BillingClientOnly />
    </BillingErrorBoundary>
  );
}

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const CLINIC_UPI_ID = "9067801333@upi";
const CLINIC_NAME_UPI = "Dr Ghule Dental Care";

const MILESTONE_PHASES = [
  "Full Package",
  "Sitting 1: Access / Prep",
  "Sitting 2: Cleaning / BMP",
  "Sitting 3: Obturation / Core",
  "Sitting 4: Crown Delivery",
  "Stage 1: Surgical Placement",
  "Stage 2: Prosthetic Loading",
  "Phase 1: Scaling / Curettage",
  "Direct / Immediate Work",
];

const getNextSafeBillNo = (allBills: any[]) => {
  const currentYear = new Date().getFullYear().toString();
  const thisYearBills = allBills.filter((b) =>
    b && String(b.billNo || b.bill_no || "").startsWith(`BILL-${currentYear}`)
  );
  let max = 0;
  thisYearBills.forEach(b => {
    const parts = String(b.billNo || b.bill_no || "").split("-");
    if (parts.length >= 3) {
      const num = parseInt(parts[2], 10);
      if (!isNaN(num) && num > max) max = num;
    }
  });
  return `BILL-${currentYear}-${String(max + 1).padStart(4, "0")}`;
};

const getNextSafeReceiptNo = (allReceipts: any[], offset = 0) => {
  const currentYear = new Date().getFullYear().toString();
  const thisYearRecs = allReceipts.filter((r) =>
    r && String(r.receiptNo || r.receipt_no || "").startsWith(`REC-${currentYear}`)
  );
  let max = 0;
  thisYearRecs.forEach(r => {
    const parts = String(r.receiptNo || r.receipt_no || "").split("-");
    if (parts.length >= 3) {
      const num = parseInt(parts[2], 10);
      if (!isNaN(num) && num > max) max = num;
    }
  });
  return `REC-${currentYear}-${String(max + 1 + offset).padStart(4, "0")}`;
};

function getActiveOrLatestBillForPatient(bills: BillRecord[], patientId: string, episodeId?: string | null): BillRecord | null {
  if (!patientId || !Array.isArray(bills)) return null;
  const patientBills = bills.filter((b) => b && String(b.patientId) === String(patientId));
  if (patientBills.length === 0) return null;
  if (episodeId) {
    const epBill = patientBills.find((b) => (b.episodeId || (b as any).episode_id) === episodeId);
    if (epBill) return epBill;
  }
  const activeUnsettled = patientBills.find(
    (b) => Number(b.balanceDue ?? (b as any).outstanding_balance ?? 0) > 0
  );
  if (activeUnsettled) return activeUnsettled;
  patientBills.sort((a, b) => {
    const timeA = new Date(String(a?.date || "").split("/").reverse().join("-")).getTime() || 0;
    const timeB = new Date(String(b?.date || "").split("/").reverse().join("-")).getTime() || 0;
    return timeB - timeA;
  });
  return patientBills[0];
}

export interface SplitPaymentDetail {
  cash: number;
  upi: number;
  card: number;
  bank: number;
}

interface BillTreatmentRow {
  id: string;
  treatment: string;
  phase?: string;
  charges: number;
}

function BillingClientOnly() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();
  const isReceptionist = currentSession?.role?.toLowerCase() === "receptionist";
  
  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const pts = getLocalPatients();
      return Array.isArray(pts) ? pts.filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  
  const [bills, setBills] = useState<BillRecord[]>(() => {
    try {
      const saved = localStorage.getItem(BILLS_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  
  const [receipts, setReceipts] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem(RECEIPTS_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  
  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlanRecord[]>(() => {
    try {
      const saved = localStorage.getItem(TREATMENT_PLANS_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [printLayoutPreset, setPrintLayoutPreset] = useState<"a4" | "a5_thermal">("a4");
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const [editingBillNo, setEditingBillNo] = useState<string | null>(null);
  const [activeBillId, setActiveBillId] = useState<string | null>(null);
  
  const [viewingBill, setViewingBill] = useState<BillRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "settled" | "today">("all");

  const [deleteBillNo, setDeleteBillNo] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  
  // === MASTER BILL FORM STATE ===
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    try {
      return localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
    } catch {
      return "";
    }
  });
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return typeof getActiveEpisodeId === "function" ? getActiveEpisodeId() : null;
  });
  const [consultationFee, setConsultationFee] = useState<number | "">(200);
  const [iopaFee, setIopaFee] = useState<number | "">(0);
  const [billDiscount, setBillDiscount] = useState<number | "">(0);
  const [treatmentRows, setTreatmentRows] = useState<BillTreatmentRow[]>([]);
  const [historicalReceipts, setHistoricalReceipts] = useState<any[]>([]);
  const [newPaymentDate, setNewPaymentDate] = useState("");
  const [newPaymentAmount, setNewPaymentAmount] = useState<number | "">("");
  
  const [isSplitMode, setIsSplitMode] = useState(false);
  const [splitDetails, setSplitDetails] = useState<SplitPaymentDetail>({ cash: 0, upi: 0, card: 0, bank: 0 });
  const [showUpiQr, setShowUpiQr] = useState(false);

  // === 1-CLICK FAST-COLLECT DRAWER STATE ===
  const [fastCollectBill, setFastCollectBill] = useState<BillRecord | null>(null);
  const [fastCollectAmount, setFastCollectAmount] = useState<number | "">("");
  const [fastCollectMode, setFastCollectMode] = useState<"Cash" | "UPI" | "Card" | "Bank Transfer">("UPI");
  const [fastCollectDate, setFastCollectDate] = useState("");

  useEffect(() => {
    const today = new Date().toLocaleDateString("en-IN");
    setNewPaymentDate(today);
    setFastCollectDate(today);
  }, []);

  const closeBillModal = () => {
    setIsModalOpen(false);
    setNewPaymentAmount("");
    setIsSplitMode(false);
    setShowUpiQr(false);
    setSplitDetails({ cash: 0, upi: 0, card: 0, bank: 0 });
  };

  const populateBillFormForPatient = (
    patId: string,
    targetBill?: BillRecord | null,
    customPts?: Patient[],
    customPlans?: TreatmentPlanRecord[],
    customReceipts?: any[],
    targetEpisodeId?: string | null
  ) => {
    const ptsList = Array.isArray(customPts) ? customPts.filter(Boolean) : patients;
    const plansList = Array.isArray(customPlans) ? customPlans.filter(Boolean) : treatmentPlans;
    const recsList = Array.isArray(customReceipts) ? customReceipts.filter(Boolean) : receipts;
    const pat = ptsList.find((p) => p && String(p.id) === String(patId));
    const effectiveEpId = targetEpisodeId ?? currentEpisodeId;
    
    const patPlans = plansList
      .filter((tp) => {
        if (!tp || String(tp.patientId || (tp as any).patient_id) !== String(patId)) return false;
        if (effectiveEpId) {
          return (tp.episodeId || (tp as any).episode_id) === effectiveEpId;
        }
        return true;
      })
      .sort((a, b) => {
        const dA = new Date(String(a.date || "").split("/").reverse().join("-")).getTime() || 0;
        const dB = new Date(String(b.date || "").split("/").reverse().join("-")).getTime() || 0;
        return dB - dA;
      });
      
    const currentTargetBillNo = targetBill?.billNo || (targetBill as any)?.bill_no;
    let relevantReceipts: any[] = [];
    if (currentTargetBillNo) {
      relevantReceipts = recsList.filter(
        (r) => r && String(r.patientId || r.patient_id) === String(patId) &&
        (r.billNo === currentTargetBillNo || (r as any).bill_no === currentTargetBillNo)
      );
      if (relevantReceipts.length === 0 && targetBill?.receipts) {
        relevantReceipts = Array.isArray(targetBill.receipts) ? targetBill.receipts.filter(Boolean) : [];
      }
    } else if (effectiveEpId) {
      relevantReceipts = recsList.filter(
        (r) => r && String(r.patientId || r.patient_id) === String(patId) &&
        (r.episodeId === effectiveEpId || (r as any).episode_id === effectiveEpId)
      );
    } else {
      relevantReceipts = [];
    }
    
    relevantReceipts.sort((a, b) => (a.receiptNo || "").localeCompare(b.receiptNo || ""));
    setHistoricalReceipts(relevantReceipts);
    
    setConsultationFee(
      targetBill?.consultationFee ?? (targetBill as any)?.consultation_fee ??
      (pat?.isComplimentary ? 0 : pat?.consultationFee ?? 200)
    );
    setIopaFee(
      targetBill?.iopaFee ?? (targetBill as any)?.iopa_fee ??
      (pat?.isComplimentary ? 0 : pat?.iopaCharges ?? 0)
    );
    
    setNewPaymentAmount("");
    setIsSplitMode(false);
    setShowUpiQr(false);
    setSplitDetails({ cash: 0, upi: 0, card: 0, bank: 0 });
    setNewPaymentDate(new Date().toLocaleDateString("en-IN"));
    
    let rows: BillTreatmentRow[] = [];
    if (targetBill && Array.isArray(targetBill.items) && targetBill.items.length > 0) {
      setBillDiscount(targetBill.discount || 0);
      rows = targetBill.items.filter(Boolean).map((it: any, idx: number) => ({
        id: it?.id || `brow_${Date.now()}_${idx}`,
        treatment: it?.treatmentName || it?.treatment || "Dental Procedure",
        phase: it?.phase || "Full Package",
        charges: Number(it?.cost || it?.charges || 0),
      }));
    } else if (patPlans.length > 0) {
      const latestPlan = patPlans[0];
      const planDateMs = new Date(String(latestPlan.date || "").split("/").reverse().join("-")).getTime();
      const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
      
      if (planDateMs >= fourteenDaysAgo) {
        setBillDiscount(latestPlan?.discount || 0);
        let procs: any[] = [];
        if (Array.isArray(latestPlan?.procedures)) {
          procs = latestPlan.procedures;
        } else if (typeof latestPlan?.procedures === "string") {
          try {
            const parsed = JSON.parse(latestPlan.procedures);
            if (Array.isArray(parsed)) procs = parsed;
          } catch {}
        } else if (Array.isArray(latestPlan?.items)) {
          procs = latestPlan.items;
        }
        rows = procs.filter(Boolean).map((proc: any, idx: number) => {
          const procName = proc?.procedure || proc?.procedureName || proc?.treatmentName || "Dental Procedure";
          const tooth = proc?.toothNo || proc?.tooth;
          return {
            id: `brow_${Date.now()}_${idx}`,
            treatment: `${procName}${tooth ? ` (#${tooth})` : ""}`,
            phase: "Full Package",
            charges: Number(proc?.cost || proc?.charges || 0),
          };
        });
      }
    }
    
    if (rows.length === 0) {
      rows = [
        {
          id: `brow_${Date.now()}_1`,
          treatment: "Dental Procedure",
          phase: "Full Package",
          charges: targetBill ? 0 : (pat?.treatmentCharges || 0),
        },
      ];
    }
    setTreatmentRows(rows);
  };

  const loadExistingBillIntoForm = (bill: BillRecord) => {
    if (!bill) return;
    const bNo = bill.billNo || (bill as any).bill_no;
    const epId = bill.episodeId || (bill as any).episode_id || null;
    setEditingBillNo(bNo);
    setActiveBillId(bill.id || (bill as any)._id || null);
    setSelectedPatientId(bill.patientId);
    setActivePatientId(bill.patientId);
    setCurrentEpisodeId(epId);
    if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(epId);
    populateBillFormForPatient(bill.patientId, bill, undefined, undefined, undefined, epId);
    setIsModalOpen(true);
  };

  const handleStartFreshEpisode = () => {
    if (!selectedPatientId) return;
    setEditingBillNo(null);
    setActiveBillId(null);
    setConsultationFee(200);
    setIopaFee(0);
    setBillDiscount(0);
    setHistoricalReceipts([]);
    setNewPaymentAmount("");
    setIsSplitMode(false);
    setShowUpiQr(false);
    setSplitDetails({ cash: 0, upi: 0, card: 0, bank: 0 });
    setTreatmentRows([
      {
        id: `brow_${Date.now()}_1`,
        treatment: "Dental Procedure",
        phase: "Full Package",
        charges: 0,
      }
    ]);
    populateBillFormForPatient(selectedPatientId, null, undefined, undefined, undefined, currentEpisodeId);
  };

  const handleSyncFromTreatmentPlan = () => {
    const patPlans = treatmentPlans
      .filter((tp) => {
        if (!tp || String(tp.patientId || (tp as any).patient_id) !== String(selectedPatientId)) return false;
        if (currentEpisodeId) {
          return (tp.episodeId || (tp as any).episode_id) === currentEpisodeId;
        }
        return true;
      })
      .sort((a, b) => {
        const dA = new Date(String(a.date || "").split("/").reverse().join("-")).getTime() || 0;
        const dB = new Date(String(b.date || "").split("/").reverse().join("-")).getTime() || 0;
        return dB - dA;
      });
      
    if (patPlans.length > 0) {
      const latestPlan = patPlans[0];
      let newProcs: any[] = [];
      if (Array.isArray(latestPlan?.procedures)) {
        newProcs = latestPlan.procedures;
      } else if (Array.isArray(latestPlan?.items)) {
        newProcs = latestPlan.items;
      }
      
      const existingLabels = treatmentRows.map(r => (r.treatment || "").toLowerCase());
      const rowsToAdd = newProcs.filter(Boolean).filter(p => {
        const label = `${p.procedure || p.procedureName || p.treatmentName || "Dental Procedure"}${p.toothNo || p.tooth ? ` (#${p.toothNo || p.tooth})` : ""}`.toLowerCase();
        return !existingLabels.includes(label);
      }).map((p, idx) => ({
        id: `brow_synced_${Date.now()}_${idx}`,
        treatment: `${p.procedure || p.procedureName || p.treatmentName || "Dental Procedure"}${p.toothNo || p.tooth ? ` (#${p.toothNo || p.tooth})` : ""}`,
        phase: "Full Package",
        charges: Number(p.cost || p.charges || 0)
      }));
      
      if (rowsToAdd.length > 0) {
        setTreatmentRows([...treatmentRows, ...rowsToAdd]);
      } else {
        alert("All treatments from the latest plan are already listed here.");
      }
    } else {
      alert("No active treatment plans found for this patient.");
    }
  };

  const openGenerateBill = (patIdToUse?: string, currentBills = bills) => {
    let patId = patIdToUse;
    if (!patId) {
      try {
        patId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || (patients.length > 0 ? patients[0].id : "");
      } catch {
        patId = "";
      }
    }
    if (patId) {
      setSelectedPatientId(patId);
      setActivePatientId(patId);
      try { localStorage.setItem("clinic_active_patient_id", patId); } catch {}
      
      const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
      const patEps = safeEps.filter(e => e && String(e.patientId) === String(patId));
      const activeEp = patEps.find(e => e.status === "Active") || 
                       (patEps.length > 0 ? [...patEps].sort((a, b) => new Date(b?.startDate || 0).getTime() - new Date(a?.startDate || 0).getTime())[0] : undefined);
      const targetEpId = activeEp ? activeEp.id : null;
      setCurrentEpisodeId(targetEpId);
      if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(targetEpId);
      
      const safeBills = Array.isArray(currentBills) ? currentBills.filter(Boolean) : [];
      const existingBill = getActiveOrLatestBillForPatient(safeBills, patId, targetEpId);
      
      if (existingBill) {
        loadExistingBillIntoForm(existingBill);
        return;
      }
      
      setEditingBillNo(null);
      setActiveBillId(null);
      populateBillFormForPatient(patId, null, undefined, undefined, undefined, targetEpId);
    } else {
      setEditingBillNo(null);
      setActiveBillId(null);
      setCurrentEpisodeId(null);
      setConsultationFee(200);
      setIopaFee(0);
      setBillDiscount(0);
      setTreatmentRows([]);
      setHistoricalReceipts([]);
      setNewPaymentAmount("");
    }
    setIsModalOpen(true);
  };

  useEffect(() => {
    async function loadCloudBillingData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        if (Array.isArray(cloudPts) && cloudPts.length > 0) setPatients(cloudPts.filter(Boolean));
        
        const cloudEps = typeof syncEpisodesFromCloud === "function" ? await syncEpisodesFromCloud().catch(() => []) : [];
        if (Array.isArray(cloudEps)) setEpisodes(cloudEps.filter(Boolean));
        
        const { data: cloudBills } = await supabase
          .from("bills")
          .select("*")
          .order("created_at", { ascending: false });
          
        let formattedBills: BillRecord[] = [];
        if (Array.isArray(cloudBills) && cloudBills.length > 0) {
          formattedBills = cloudBills.filter(Boolean).map((b: any) => ({
            id: b.id,
            episodeId: b.episode_id || b.episodeId || undefined,
            billNo: b.bill_no,
            patientId: b.patient_id,
            patientName: b.patient_name,
            registrationId: b.registration_id,
            date: b.date || "",
            items: Array.isArray(b.items) ? b.items : [],
            totalAmount: Number(b.total_amount || 0),
            discount: Number(b.discount || 0),
            finalAmount: Number(b.final_amount || b.total_amount || 0),
            paidAmount: Number(b.paid_amount || 0),
            balanceDue: Number(b.balance_due || b.outstanding_balance || 0),
            status: b.status || "Unpaid",
            consultationFee: Number(b.consultation_fee || 200),
            iopaFee: Number(b.iopa_fee || 0),
            treatmentsTotal: Number(b.treatments_total || 0),
            receipts: Array.isArray(b.receipts) ? b.receipts.filter(Boolean) : [],
          }));
          setBills(formattedBills);
          try { localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(formattedBills)); } catch {}
        }
        
        const { data: cloudReceipts } = await supabase
          .from("receipts")
          .select("*")
          .order("created_at", { ascending: false });
          
        let formattedReceipts: any[] = Array.isArray(receipts) ? receipts.filter(Boolean) : [];
        if (Array.isArray(cloudReceipts) && cloudReceipts.length > 0) {
          formattedReceipts = cloudReceipts.filter(Boolean).map((r: any) => ({
            id: r.id,
            receiptNo: r.receipt_no,
            patientId: r.patient_id,
            patientName: r.patient_name,
            registrationId: r.registration_id,
            billNo: r.bill_no || undefined,
            episodeId: r.episode_id || r.episodeId || undefined,
            date: r.date || "",
            amount: Number(r.amount || 0),
            modeOfPayment: r.mode_of_payment || r.payment_mode || "Cash",
          }));
        }
        
        const validBillNos = new Set(formattedBills.map(b => b.billNo));
        const orphanIds: string[] = [];
        const cleanReceipts: any[] = [];
        formattedReceipts.forEach(r => {
          if (r.billNo && !validBillNos.has(r.billNo)) {
            orphanIds.push(r.id);
          } else {
            cleanReceipts.push(r);
          }
        });
        
        if (orphanIds.length > 0) {
          supabase.from("receipts").delete().in("id", orphanIds).then();
        }
        
        setReceipts(cleanReceipts);
        try { localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(cleanReceipts)); } catch {}
        
        const { data: cloudPlans } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });
          
        if (Array.isArray(cloudPlans) && cloudPlans.length > 0) {
          const safePlans = cloudPlans.filter(Boolean);
          setTreatmentPlans(safePlans);
          try { localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(safePlans)); } catch {}
        }
      } catch (e) {
        console.error("Cloud billing sync error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadCloudBillingData();
  }, []);

  useEffect(() => {
    try {
      if (Array.isArray(bills)) localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(bills.filter(Boolean)));
    } catch (e) { console.error(e); }
  }, [bills]);

  useEffect(() => {
    try {
      if (Array.isArray(receipts)) localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(receipts.filter(Boolean)));
    } catch (e) { console.error(e); }
  }, [receipts]);

  useEffect(() => {
    if (!loading) {
      try {
        const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
        if (lockedId) {
          setSelectedPatientId(lockedId);
          setActivePatientId(lockedId);
          if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
        }
        const autoOpen = localStorage.getItem("clinic_auto_open_billing");
        if (autoOpen === "true") {
          localStorage.removeItem("clinic_auto_open_billing");
          openGenerateBill(lockedId || "", Array.isArray(bills) ? bills.filter(Boolean) : []);
        }
      } catch {}
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      let lockedId = "";
      try {
        lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      } catch {}
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
      }
      openGenerateBill(lockedId || "", Array.isArray(bills) ? bills.filter(Boolean) : []);
    };
    
    const handlePatientChange = () => {
      if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
    };
    
    window.addEventListener("clinic_trigger_billing_modal", handleTrigger);
    window.addEventListener("clinic_active_patient_changed", handlePatientChange);
    return () => {
      window.removeEventListener("clinic_trigger_billing_modal", handleTrigger);
      window.removeEventListener("clinic_active_patient_changed", handlePatientChange);
    };
  }, [bills]);

  const activePatient = Array.isArray(patients)
    ? patients.find((p) => p && String(p.id) === String(selectedPatientId))
    : undefined;

  const handlePatientSelectChange = (patId: string) => {
    setSelectedPatientId(patId);
    setActivePatientId(patId);
    try { localStorage.setItem("clinic_active_patient_id", patId); } catch {}
    if (patId) {
      const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
      const patEps = safeEps.filter(e => e && String(e.patientId) === String(patId));
      const activeEp = patEps.find(e => e.status === "Active") || 
                       (patEps.length > 0 ? [...patEps].sort((a, b) => new Date(b?.startDate || 0).getTime() - new Date(a?.startDate || 0).getTime())[0] : undefined);
      const targetEpId = activeEp ? activeEp.id : null;
      setCurrentEpisodeId(targetEpId);
      if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(targetEpId);
      
      const safeBills = Array.isArray(bills) ? bills.filter(Boolean) : [];
      const existingBill = getActiveOrLatestBillForPatient(safeBills, patId, targetEpId);
      if (existingBill) {
        loadExistingBillIntoForm(existingBill);
      } else {
        setEditingBillNo(null);
        setActiveBillId(null);
        populateBillFormForPatient(patId, null, undefined, undefined, undefined, targetEpId);
      }
    }
  };

  const handleAddRow = () => {
    setTreatmentRows([
      ...treatmentRows,
      { id: `brow_${Date.now()}_${treatmentRows.length + 1}`, treatment: "", phase: "Full Package", charges: 0 },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (treatmentRows.length > 1) {
      setTreatmentRows(treatmentRows.filter((r) => r.id !== id));
    }
  };

  const handleUpdateRow = (id: string, field: keyof BillTreatmentRow, value: any) => {
    setTreatmentRows(
      treatmentRows.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const treatmentsTotal = Array.isArray(treatmentRows)
    ? treatmentRows.reduce((sum, item) => sum + (Number(item?.charges) || 0), 0)
    : 0;
  
  const numConsultationFee = Number(consultationFee) || 0;
  const numIopaFee = Number(iopaFee) || 0;
  const numBillDiscount = Number(billDiscount) || 0;
  const totalAmount = Math.max(0, numConsultationFee + numIopaFee + treatmentsTotal - numBillDiscount);
  
  const historicalPaidTotal = Array.isArray(historicalReceipts)
    ? historicalReceipts.reduce((sum, r) => sum + (Number(r?.amount) || 0), 0)
    : 0;
    
  // STRICT OVERPAYMENT SAFETY: The maximum that can ever be collected right now
  const maxAllowablePayment = Math.max(0, totalAmount - historicalPaidTotal);

  const paymentTodayNum = Number(newPaymentAmount) || 0;
  const totalPaidAfterToday = historicalPaidTotal + paymentTodayNum;
  const outstandingBalanceAfterToday = Math.max(0, totalAmount - totalPaidAfterToday);

  // Safe handler for entering today's payment with Overpayment Cap
  const handlePaymentAmountChange = (rawVal: string) => {
    if (rawVal === "") {
      setNewPaymentAmount("");
      return;
    }
    const val = Number(rawVal);
    if (val > maxAllowablePayment) {
      alert(`Overpayment Blocked: The maximum remaining balance for this bill is ₹${maxAllowablePayment}. The amount has been adjusted automatically.`);
      setNewPaymentAmount(maxAllowablePayment);
      return;
    }
    setNewPaymentAmount(val);
  };

  const handleUpdateSplitField = (field: keyof SplitPaymentDetail, val: number) => {
    const updated = { ...splitDetails, [field]: val };
    const newTotal = updated.cash + updated.upi + updated.card + updated.bank;
    if (newTotal > maxAllowablePayment) {
      alert(`Overpayment Blocked: Split sum cannot exceed the remaining balance of ₹${maxAllowablePayment}.`);
      return;
    }
    setSplitDetails(updated);
    setNewPaymentAmount(newTotal);
  };

  const handleAutoBalanceSplit = (targetField: "upi" | "cash") => {
    if (targetField === "upi") {
      const remainingForUpi = Math.max(0, maxAllowablePayment - splitDetails.cash);
      handleUpdateSplitField("upi", remainingForUpi);
    } else {
      const remainingForCash = Math.max(0, maxAllowablePayment - splitDetails.upi);
      handleUpdateSplitField("cash", remainingForCash);
    }
  };

  const dynamicUpiQrUrl = useMemo(() => {
    const amountToPay = paymentTodayNum > 0 ? paymentTodayNum : outstandingBalanceAfterToday;
    if (amountToPay <= 0) return "";
    const reg = activePatient?.registrationId || "DENTAL";
    const billRef = editingBillNo || "BILL";
    const upiString = `upi://pay?pa=${CLINIC_UPI_ID}&pn=${encodeURIComponent(CLINIC_NAME_UPI)}&am=${amountToPay}&cu=INR&tn=${encodeURIComponent(`${reg}-${billRef}`)}`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiString)}`;
  }, [paymentTodayNum, outstandingBalanceAfterToday, activePatient, editingBillNo]);
  // 1-Click Fast Collect Drawer Opener
  const openFastCollectDrawer = (bill: BillRecord) => {
    const episodeReceipts = Array.isArray(receipts)
      ? receipts.filter(
          (r) => r && String(r.patientId || r.patient_id) === String(bill.patientId) &&
          (r.billNo === bill.billNo || (r as any).bill_no === bill.billNo)
        )
      : [];
    const totalActuallyPaid =
      episodeReceipts.length > 0
        ? episodeReceipts.reduce((sum, r) => sum + (Number(r?.amount) || 0), 0)
        : Number(bill.paidAmount || (bill as any).paid_amount || 0);
    const billTot = Number(bill.totalAmount || (bill as any).total_amount || 0);
    const currentBalance = Math.max(0, billTot - totalActuallyPaid);

    if (currentBalance <= 0) {
      alert("This bill is already fully settled or has excess advance buffer. No dues pending!");
      return;
    }

    setFastCollectBill(bill);
    setFastCollectAmount(currentBalance);
    setFastCollectMode("UPI");
    setFastCollectDate(new Date().toLocaleDateString("en-IN"));
  };

  // Submit 1-Click Fast Collect with Overpayment Guarantee
  const handleFastCollectSubmit = async () => {
    if (!fastCollectBill || isSaving) return;
    const collectNum = Number(fastCollectAmount) || 0;
    if (collectNum <= 0) {
      alert("Please enter a valid amount.");
      return;
    }

    const episodeReceipts = Array.isArray(receipts)
      ? receipts.filter(
          (r) => r && String(r.patientId || r.patient_id) === String(fastCollectBill.patientId) &&
          (r.billNo === fastCollectBill.billNo || (r as any).bill_no === fastCollectBill.billNo)
        )
      : [];
    const priorPaid =
      episodeReceipts.length > 0
        ? episodeReceipts.reduce((sum, r) => sum + (Number(r?.amount) || 0), 0)
        : Number(fastCollectBill.paidAmount || (fastCollectBill as any).paid_amount || 0);
    const billTot = Number(fastCollectBill.totalAmount || (fastCollectBill as any).total_amount || 0);
    const maxDue = Math.max(0, billTot - priorPaid);

    if (collectNum > maxDue) {
      alert(`Overpayment Blocked: You can collect a maximum of ₹${maxDue} for this bill.`);
      setFastCollectAmount(maxDue);
      return;
    }

    setIsSaving(true);
    try {
      const actualBillNo = fastCollectBill.billNo || (fastCollectBill as any).bill_no;
      const safeReceipts = Array.isArray(receipts) ? [...receipts.filter(Boolean)] : [];
      const newRecNo = getNextSafeReceiptNo(safeReceipts, 0);

      const newReceipt = {
        id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        receiptNo: newRecNo,
        billNo: actualBillNo,
        episodeId: fastCollectBill.episodeId || undefined,
        patientId: fastCollectBill.patientId,
        patientName: fastCollectBill.patientName || "Patient",
        registrationId: fastCollectBill.registrationId || "",
        date: fastCollectDate || new Date().toLocaleDateString("en-IN"),
        amount: collectNum,
        modeOfPayment: fastCollectMode,
      };

      const updatedReceipts = [newReceipt, ...safeReceipts];
      setReceipts(updatedReceipts);
      localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceipts));

      await supabase.from("receipts").upsert({
        id: newReceipt.id,
        receipt_no: newReceipt.receiptNo,
        bill_no: newReceipt.billNo,
        episode_id: newReceipt.episodeId || null,
        patient_id: newReceipt.patientId,
        patient_name: newReceipt.patientName,
        registration_id: newReceipt.registrationId,
        date: newReceipt.date,
        amount: newReceipt.amount,
        mode_of_payment: newReceipt.modeOfPayment,
      });

      const newPaidTotal = priorPaid + collectNum;
      const newBalDue = Math.max(0, billTot - newPaidTotal);

      const updatedBills = bills.map((b) => {
        if (b.id === fastCollectBill.id || (b.billNo || (b as any).bill_no) === actualBillNo) {
          return {
            ...b,
            paidAmount: newPaidTotal,
            balanceDue: newBalDue,
            status: newBalDue === 0 ? "Paid" : "Partial",
          };
        }
        return b;
      });

      setBills(updatedBills);
      localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills));

      await supabase.from("bills").update({
        paid_amount: newPaidTotal,
        balance_due: newBalDue,
        outstanding_balance: newBalDue,
        status: newBalDue === 0 ? "Paid" : "Partial",
      }).eq("id", fastCollectBill.id);

      // Update patient profile outstanding ledger
      const patBills = updatedBills.filter((b) => b.patientId === fastCollectBill.patientId);
      const totalAllBillsDue = patBills.reduce((s, b) => s + (Number(b.balanceDue) || 0), 0);
      const totalAllBillsPaid = patBills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0);
      const updatedPatients = patients.map((p) => {
        if (String(p.id) === String(fastCollectBill.patientId)) {
          return {
            ...p,
            totalPaid: totalAllBillsPaid,
            outstandingBalance: totalAllBillsDue,
          };
        }
        return p;
      });
      setPatients(updatedPatients);
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatients));

      alert(`Payment of ₹${collectNum} received via ${fastCollectMode}. Receipt ${newRecNo} generated!`);
      const updatedFastBill = updatedBills.find((b) => b.id === fastCollectBill.id);
      setFastCollectBill(null);

      if (updatedFastBill && confirm("Would you like to send the updated payment receipt to the patient via WhatsApp?")) {
        sendInvoiceWhatsApp(updatedFastBill);
      }
    } catch (e) {
      console.error(e);
      alert("Failed to process payment.");
    } finally {
      setIsSaving(false);
    }
  };

  const sendInvoiceWhatsApp = (bill: BillRecord) => {
    if (!bill) return;
    const pat = Array.isArray(patients)
      ? patients.find((p) => p && String(p.id) === String(bill.patientId))
      : undefined;
    const cleanPhone = (pat?.mobile || "").replace(/\D/g, "");
    const dueAmount = Number(bill.balanceDue ?? (bill as any).outstanding_balance ?? 0);
    const isSettled = dueAmount <= 0;
    
    const itemsList = Array.isArray(bill.items) && bill.items.length > 0
      ? bill.items.filter(Boolean).map((it: any) => `  • ${it.treatmentName || it.treatment}${it.phase && it.phase !== "Full Package" ? ` [${it.phase}]` : ""}: ₹${it.cost || it.charges}`).join("\n") + "\n"
      : "";
    const iopaString = bill.iopaFee ? `• IOPA Radiographs: ₹${bill.iopaFee}\n` : "";

    const dateStr = bill.date || new Date().toLocaleDateString("en-IN");
    const billNum = bill.billNo || (bill as any).bill_no || "—";
    const patName = pat?.name || bill.patientName || "Patient";
    const regId = pat?.registrationId || bill.registrationId || "—";

    let message = "";
    if (isSettled) {
      message = `*Dr. Ghule Dental Care & Root Canal Centre*
*OFFICIAL DENTAL TREATMENT RECEIPT*
Date: ${dateStr} · Receipt/Bill: ${billNum}
---------------------------------------
👤 *Patient:* ${patName} (Reg ID: ${regId})

*SERVICES RENDERED:*
• Consultation & Oral Exam: ₹${bill.consultationFee ?? 200}
${iopaString}${itemsList}---------------------------------------
💵 *Total Billed Value:* ₹${bill.totalAmount || 0}
✅ *Amount Paid (Settled):* ₹${bill.paidAmount || 0}
🎉 *Balance Due:* ₹0 (Fully Settled)
---------------------------------------
_Exempted from GST under Healthcare Services (SAC 999312)._
📍 Tathagat Chowk, Ambajogai · 📞 +91 90678 01333`;
    } else {
      const upiLink = `upi://pay?pa=${encodeURIComponent(CLINIC_UPI_ID)}&pn=${encodeURIComponent(CLINIC_NAME_UPI)}&am=${dueAmount}&cu=INR&tn=${encodeURIComponent(`${regId}-${billNum}`)}`;
      message = `*Dr. Ghule Dental Care & Root Canal Centre*
*TREATMENT BILL & PAYMENT INVOICE*
Date: ${dateStr} · Bill No: ${billNum}
---------------------------------------
👤 *Patient:* ${patName} (Reg ID: ${regId})

*TREATMENTS / VISITS:*
• Consultation: ₹${bill.consultationFee ?? 200}
${iopaString}${itemsList}---------------------------------------
💵 *Total Treatment Cost:* ₹${bill.totalAmount || 0}
💳 *Amount Received to Date:* ₹${bill.paidAmount || 0}
⏳ *Outstanding Balance:* ₹${dueAmount}
---------------------------------------
📲 *Pay Instantly via UPI / GPay / PhonePe:*
${upiLink}
(UPI ID: ${CLINIC_UPI_ID})

_Thank you for choosing Dr. Ghule Dental Care!_
📍 Tathagat Chowk, Ambajogai · 📞 +91 90678 01333`;
    }

    const waUrl = cleanPhone.length === 10
      ? `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleSaveBill = async (action: "save" | "print" | "whatsapp" = "save") => {
    if (isSaving) return;
    if (paymentTodayNum > 0) {
      if (paymentTodayNum > maxAllowablePayment) {
        alert(`Overpayment Blocked: You are attempting to collect ₹${paymentTodayNum}, but the maximum outstanding balance for this bill is only ₹${maxAllowablePayment}.`);
        return;
      }
    }
    setIsSaving(true);
    
    try {
      const patId = selectedPatientId || (Array.isArray(patients) && patients.length > 0 ? patients[0].id : "");
      const pat = Array.isArray(patients) ? patients.find((p) => p && String(p.id) === String(patId)) : undefined;
      if (patId && pat) {
        const safeBillsArray = Array.isArray(bills) ? bills.filter(Boolean) : [];
        const actualBillNo = editingBillNo || getNextSafeBillNo(safeBillsArray);
        
        let finalBillId = activeBillId;
        if (editingBillNo) {
          const match = safeBillsArray.find(b => String(b.billNo || (b as any).bill_no) === editingBillNo);
          if (match && match.id) finalBillId = match.id;
        }
        if (!finalBillId) {
          finalBillId = `bill_${Date.now()}_${Math.random().toString(36).substring(2,7)}`;
          setActiveBillId(finalBillId);
        }
        setEditingBillNo(actualBillNo);
        let updatedReceiptsList = Array.isArray(receipts) ? [...receipts.filter(Boolean)] : [];
        const newlyAddedReceiptsToCloud: any[] = [];
        
        if (paymentTodayNum > 0) {
          if (isSplitMode) {
            const splitModes = [
              { mode: "Cash", amt: splitDetails.cash },
              { mode: "UPI", amt: splitDetails.upi },
              { mode: "Card", amt: splitDetails.card },
              { mode: "Bank Transfer", amt: splitDetails.bank },
            ].filter((s) => s.amt > 0);
            splitModes.forEach((s, idx) => {
              const newRecNo = getNextSafeReceiptNo(updatedReceiptsList, idx);
              const newReceipt = {
                id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                receiptNo: newRecNo,
                billNo: actualBillNo,
                episodeId: currentEpisodeId || undefined,
                patientId: patId,
                patientName: pat.name || "Patient",
                registrationId: pat.registrationId || "",
                date: newPaymentDate || new Date().toLocaleDateString("en-IN"),
                amount: s.amt,
                modeOfPayment: s.mode,
              };
              updatedReceiptsList = [newReceipt, ...updatedReceiptsList];
              newlyAddedReceiptsToCloud.push(newReceipt);
            });
          } else {
            const newRecNo = getNextSafeReceiptNo(updatedReceiptsList, 0);
            const newReceipt = {
              id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              receiptNo: newRecNo,
              billNo: actualBillNo,
              episodeId: currentEpisodeId || undefined,
              patientId: patId,
              patientName: pat.name || "Patient",
              registrationId: pat.registrationId || "",
              date: newPaymentDate || new Date().toLocaleDateString("en-IN"),
              amount: paymentTodayNum,
              modeOfPayment: "Cash",
            };
            updatedReceiptsList = [newReceipt, ...updatedReceiptsList];
            newlyAddedReceiptsToCloud.push(newReceipt);
          }
          setNewPaymentAmount("");
          setIsSplitMode(false);
          setShowUpiQr(false);
          setSplitDetails({ cash: 0, upi: 0, card: 0, bank: 0 });
        }
        setReceipts(updatedReceiptsList);
        try { localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceiptsList)); } catch {}
        
        newlyAddedReceiptsToCloud.forEach((nr) => {
          supabase
            .from("receipts")
            .upsert({
              id: nr.id,
              receipt_no: nr.receiptNo,
              bill_no: nr.billNo,
              episode_id: nr.episodeId || null,
              patient_id: nr.patientId,
              patient_name: nr.patientName,
              registration_id: nr.registrationId,
              date: nr.date,
              amount: nr.amount,
              mode_of_payment: nr.modeOfPayment,
            })
            .then(({error}) => { if(error) console.error("Receipt save error:", error) })
            .catch(console.error);
        });
        
        const episodeReceipts = updatedReceiptsList.filter(
          (r) => r && String(r.patientId || r.patient_id) === String(patId) &&
          (r.billNo === actualBillNo || (r as any).bill_no === actualBillNo)
        );
        const updatedEpisodePaid = episodeReceipts.reduce((s, r) => s + (Number(r?.amount) || 0), 0);
        const updatedBalanceDue = Math.max(0, totalAmount - updatedEpisodePaid);
        
        const billRecord: BillRecord = {
          id: finalBillId as string,
          episodeId: currentEpisodeId || undefined,
          billNo: actualBillNo as string,
          patientId: patId,
          patientName: pat.name || "Patient",
          registrationId: pat.registrationId || "",
          date: editingBillNo ? (safeBillsArray.find(b => b.id === finalBillId)?.date || new Date().toLocaleDateString("en-IN")) : new Date().toLocaleDateString("en-IN"),
          consultationFee: numConsultationFee,
          iopaFee: numIopaFee,
          treatmentsTotal,
          discount: numBillDiscount,
          totalAmount,
          paidAmount: updatedEpisodePaid,
          balanceDue: updatedBalanceDue,
          status: updatedBalanceDue === 0 ? "Paid" : updatedEpisodePaid > 0 ? "Partial" : "Unpaid",
          items: treatmentRows.map((vr) => ({
            id: vr.id,
            treatmentName: vr.treatment,
            phase: vr.phase || "Full Package",
            cost: vr.charges,
            qty: 1,
          })),
          receipts: episodeReceipts,
        };
        
        let updatedBills: BillRecord[];
        if (safeBillsArray.some((b) => b.id === finalBillId || b.billNo === actualBillNo)) {
          updatedBills = safeBillsArray.map((b) =>
            (b.id === finalBillId || b.billNo === actualBillNo) ? billRecord : b
          );
        } else {
          updatedBills = [billRecord, ...safeBillsArray];
        }
        setBills(updatedBills);
        try { localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills)); } catch {}
        
        supabase
          .from("bills")
          .upsert({
            id: billRecord.id,
            episode_id: currentEpisodeId || null,
            bill_no: billRecord.billNo,
            patient_id: patId,
            patient_name: billRecord.patientName,
            registration_id: billRecord.registrationId || "",
            date: billRecord.date,
            consultation_fee: numConsultationFee,
            iopa_fee: numIopaFee,
            treatments_total: treatmentsTotal,
            discount: numBillDiscount,
            total_amount: totalAmount,
            paid_amount: updatedEpisodePaid,
            balance_due: updatedBalanceDue,
            outstanding_balance: updatedBalanceDue,
            status: billRecord.status,
            items: billRecord.items,
          })
          .then(({error}) => { if (error) console.error("Bill save error:", error) })
          .catch(console.error);
          
        const allPatientBills = updatedBills.filter((b) => b && String(b.patientId) === String(patId));
        const totalAllBillsDue = allPatientBills.reduce((s, b) => s + (Number(b.balanceDue) || 0), 0);
        const totalAllBillsPaid = allPatientBills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0);
        const totalAllBillsCharges = allPatientBills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
        const safePatientsArray = Array.isArray(patients) ? patients.filter(Boolean) : [];
        const updatedPatients = safePatientsArray.map((p) => {
          if (p && String(p.id) === String(patId)) {
            return {
              ...p,
              totalCharges: totalAllBillsCharges,
              totalPaid: totalAllBillsPaid,
              outstandingBalance: totalAllBillsDue,
            };
          }
          return p;
        });
        setPatients(updatedPatients);
        try { localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatients)); } catch {}
        
        setActivePatientId(patId);
        closeBillModal();
        if (action === "whatsapp") {
          sendInvoiceWhatsApp(billRecord);
        } else if (action === "print") {
          setViewingBill(billRecord);
          setTimeout(() => window.print(), 800); 
        } else {
          if (confirm("Bill saved successfully! Would you like to open WhatsApp to send the invoice & UPI payment link to the patient now?")) {
            sendInvoiceWhatsApp(billRecord);
          }
        }
      }
    } catch (e) {
      console.error("Save error caught in frontend:", e);
      closeBillModal(); 
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClick = (billNo: string) => {
    if (isReceptionist) {
      alert("Permission Denied: Deleting a financial bill record is restricted to the Owner Dentist.");
      return;
    }
    setDeleteBillNo(billNo);
    setAdminPassword("");
    setPasswordError(false);
  };

  const handleConfirmDelete = async () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deleteBillNo) {
      const safeBillsArray = Array.isArray(bills) ? bills.filter(Boolean) : [];
      const updatedBills = safeBillsArray.filter(
        (b) => b && String(b.billNo || (b as any).bill_no) !== deleteBillNo
      );
      setBills(updatedBills);
      try { localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills)); } catch {}
      
      const safeReceiptsArray = Array.isArray(receipts) ? receipts.filter(Boolean) : [];
      const updatedReceipts = safeReceiptsArray.filter(
        (r) => r && String(r.billNo || (r as any).bill_no) !== deleteBillNo
      );
      setReceipts(updatedReceipts);
      try { localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceipts)); } catch {}
      
      try {
        await supabase.from("bills").delete().eq("bill_no", deleteBillNo);
        await supabase.from("receipts").delete().eq("bill_no", deleteBillNo);
      } catch (e) {
        console.error("Supabase bill delete error:", e);
      }
      
      const deletedPatId = safeBillsArray.find((b) => String(b.billNo || (b as any).bill_no) === deleteBillNo)?.patientId;
      if (deletedPatId) {
        const patBills = updatedBills.filter(b => b.patientId === deletedPatId);
        const totalAllBillsDue = patBills.reduce((s, b) => s + (Number(b.balanceDue) || 0), 0);
        const totalAllBillsPaid = patBills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0);
        const totalAllBillsCharges = patBills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
        const updatedPatients = patients.map((p) => {
          if (String(p.id) === String(deletedPatId)) {
            return {
              ...p,
              totalCharges: totalAllBillsCharges,
              totalPaid: totalAllBillsPaid,
              outstandingBalance: totalAllBillsDue,
            };
          }
          return p;
        });
        setPatients(updatedPatients);
        try { localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatients)); } catch {}
      }
      setDeleteBillNo(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  // Status Filter Chips Computation
  const pendingCount = useMemo(() => {
    return bills.filter((b) => Number(b.balanceDue ?? (b as any).outstanding_balance ?? 0) > 0).length;
  }, [bills]);

  const settledCount = useMemo(() => {
    return bills.filter((b) => Number(b.balanceDue ?? (b as any).outstanding_balance ?? 0) === 0).length;
  }, [bills]);

  const todayCount = useMemo(() => {
    const todayStr = new Date().toLocaleDateString("en-IN");
    return bills.filter((b) => b.date === todayStr).length;
  }, [bills]);

  const safeFilteredBills = useMemo(() => {
    const safeBills = Array.isArray(bills) ? bills.filter(Boolean) : [];
    const todayStr = new Date().toLocaleDateString("en-IN");

    return safeBills.filter((b) => {
      if (!b) return false;
      const pat = Array.isArray(patients)
        ? patients.find((p) => p && String(p.id) === String(b.patientId))
        : undefined;

      const due = Number(b.balanceDue ?? (b as any).outstanding_balance ?? 0);

      // Status chip matching
      if (statusFilter === "pending" && due <= 0) return false;
      if (statusFilter === "settled" && due > 0) return false;
      if (statusFilter === "today" && b.date !== todayStr) return false;

      const term = String(searchTerm || "").toLowerCase().trim();
      if (!term) return true;
      const patName = String(pat?.name || b.patientName || "").toLowerCase();
      const regId = String(pat?.registrationId || b.registrationId || "").toLowerCase();
      const bNo = String(b.billNo || (b as any).bill_no || "").toLowerCase();
      const bDate = String(b.date || "").toLowerCase();
      const epId = String(b.episodeId || "").toLowerCase();
      return (
        patName.includes(term) ||
        regId.includes(term) ||
        bNo.includes(term) ||
        bDate.includes(term) ||
        epId.includes(term)
      );
    }).sort((a, b) => {
      const timeA = new Date(String(a?.date || "").split("/").reverse().join("-")).getTime() || 0;
      const timeB = new Date(String(b?.date || "").split("/").reverse().join("-")).getTime() || 0;
      return timeB - timeA;
    });
  }, [bills, patients, searchTerm, statusFilter]);

  const safePaymentDate =
    typeof newPaymentDate === "string" && newPaymentDate.includes("/")
      ? newPaymentDate.split("/").reverse().join("-")
      : String(newPaymentDate || "");

  const safeFastCollectDate =
    typeof fastCollectDate === "string" && fastCollectDate.includes("/")
      ? fastCollectDate.split("/").reverse().join("-")
      : String(fastCollectDate || "");

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <Receipt className="size-3 text-blue-600" />
            Financial Accounts & Master Ledger
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Billing & Revenue Tracker</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => openGenerateBill()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>+ Open Master Bill</span>
          </button>
        </div>
      </div>
      
      {/* 2. QUICK ONE-CLICK STATUS CHIPS */}
      <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 ${
            statusFilter === "all"
              ? "bg-slate-900 text-white border border-slate-900"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <span>All Invoices</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${statusFilter === "all" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
            {bills.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("pending")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 ${
            statusFilter === "pending"
              ? "bg-rose-600 text-white border border-rose-700"
              : "bg-white text-rose-700 border border-rose-200 hover:bg-rose-50"
          }`}
        >
          <span>Pending Dues</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${statusFilter === "pending" ? "bg-white/20 text-white" : "bg-rose-100 text-rose-800"}`}>
            {pendingCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("settled")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 ${
            statusFilter === "settled"
              ? "bg-emerald-600 text-white border border-emerald-700"
              : "bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50"
          }`}
        >
          <span>Fully Settled</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${statusFilter === "settled" ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800"}`}>
            {settledCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("today")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 ${
            statusFilter === "today"
              ? "bg-blue-600 text-white border border-blue-700"
              : "bg-white text-blue-700 border border-blue-200 hover:bg-blue-50"
          }`}
        >
          <span>Today&apos;s Invoices</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${statusFilter === "today" ? "bg-white/20 text-white" : "bg-blue-100 text-blue-800"}`}>
            {todayCount}
          </span>
        </button>
      </div>

      {/* 3. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search bills by Patient Name, Registration ID, Case ID, or Bill No (e.g. BILL-2026-0001)..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm("")}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* 4. ORGANIZED CONCISE PATIENT BILLING LEDGER TABLE WITH 1-CLICK FAST COLLECT */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3.5 w-24">Date</th>
                <th className="px-4 py-3.5 w-36">Bill No</th>
                <th className="px-5 py-3.5 min-w-[200px]">Patient Profile & Case</th>
                <th className="px-4 py-3.5 min-w-[220px]">Episode Summary</th>
                <th className="px-4 py-3.5 text-right w-28">Total Cost</th>
                <th className="px-4 py-3.5 text-right w-28">Paid</th>
                <th className="px-4 py-3.5 text-right w-28">Balance Due</th>
                <th className="px-5 py-3.5 text-center w-24">Status</th>
                <th className="px-5 py-3.5 text-right min-w-[170px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                    Syncing bills and financial ledgers from cloud...
                  </td>
                </tr>
              ) : safeFilteredBills.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                    No matching invoices found.
                  </td>
                </tr>
              ) : (
                safeFilteredBills.map((bill, index) => {
                  const pat = Array.isArray(patients)
                    ? patients.find((p) => p && String(p.id) === String(bill.patientId))
                    : undefined;
                  const episodeReceipts = Array.isArray(receipts)
                    ? receipts.filter(
                        (r) => r && String(r.patientId || r.patient_id) === String(bill.patientId) &&
                        (r.billNo === bill.billNo || (r as any).bill_no === bill.billNo)
                      )
                    : [];
                  const totalActuallyPaid =
                    episodeReceipts.length > 0
                      ? episodeReceipts.reduce((sum, r) => sum + (Number(r?.amount) || 0), 0)
                      : Number(bill.paidAmount || (bill as any).paid_amount || 0);
                  const billTot = Number(bill.totalAmount || (bill as any).total_amount || 0);
                  const currentBalance = Math.max(0, billTot - totalActuallyPaid);
                  const isOverpaid = totalActuallyPaid > billTot;

                  const episodeSummary = Array.isArray(bill.items) && bill.items.length > 0
                    ? bill.items.map(i => `${i.treatmentName || i.treatment}${i.phase && i.phase !== "Full Package" ? ` (${i.phase})` : ""}`).join(", ")
                    : "Consultation & Imaging";

                  return (
                    <tr
                      key={bill.id || bill.billNo || (bill as any).bill_no || `bill_key_${index}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">{bill.date || "—"}</td>
                      <td className="px-4 py-3.5 font-mono font-bold text-blue-700">
                        <span className="bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
                          {bill.billNo || (bill as any).bill_no}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-extrabold text-slate-900">{pat?.name || bill.patientName || "Unknown Patient"}</div>
                        <div className="text-[10px] font-mono text-slate-500 font-semibold mt-0.5">
                          ID: {pat?.registrationId || bill.registrationId || "—"} · {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                        </div>
                        {bill.episodeId && (
                          <div className="text-[9px] font-mono text-slate-400 mt-1 truncate w-32" title={bill.episodeId}>
                            {bill.episodeId}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[10px] font-semibold text-slate-600 max-w-xs truncate" title={episodeSummary}>
                        {episodeSummary}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-right font-semibold text-slate-800 tabular-nums">₹{billTot}</td>
                      <td className="px-4 py-3.5 font-mono text-right font-bold text-emerald-700 tabular-nums">
                        <span className="bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                          ₹{totalActuallyPaid}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-right font-bold tabular-nums">
                        {currentBalance > 0 ? (
                          <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md border border-rose-100">
                            ₹{currentBalance}
                          </span>
                        ) : isOverpaid ? (
                          <span className="bg-amber-50 text-amber-800 px-2 py-0.5 rounded-md border border-amber-200 text-[9px]" title={`Excess credit buffer of ₹${totalActuallyPaid - billTot}`}>
                            +₹{totalActuallyPaid - billTot} Buffer
                          </span>
                        ) : (
                          <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md border border-slate-200">
                            ₹0
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        {currentBalance > 0 ? (
                          <span className="text-[10px] bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg font-bold">
                            Pending
                          </span>
                        ) : (
                          <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg font-bold flex items-center justify-center gap-1">
                            <CheckCircle2 className="size-3" /> Paid
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {/* 1-Click Fast Collect Button (Visible only when dues exist) */}
                          {currentBalance > 0 && (
                            <button
                              type="button"
                              onClick={() => openFastCollectDrawer(bill)}
                              title={`Instant Collect ₹${currentBalance} without opening full master bill`}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-extrabold shadow-2xs transition flex items-center gap-1 cursor-pointer"
                            >
                              <HandCoins className="size-3" />
                              <span>Collect ₹{currentBalance}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setViewingBill({
                                ...bill,
                                paidAmount: totalActuallyPaid,
                                balanceDue: currentBalance,
                                receipts: episodeReceipts.length > 0 ? episodeReceipts : bill.receipts,
                              });
                            }}
                            title="View Bill & Receipts"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => loadExistingBillIntoForm(bill)}
                            title="Update Ledger / Add Payment"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setViewingBill({
                                ...bill,
                                paidAmount: totalActuallyPaid,
                                balanceDue: currentBalance,
                                receipts: episodeReceipts.length > 0 ? episodeReceipts : bill.receipts,
                              });
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Master Bill"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => sendInvoiceWhatsApp(bill)}
                            title="Share Invoice & UPI Payment Link via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer shadow-2xs"
                          >
                            <WhatsAppIcon className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(bill.billNo || (bill as any).bill_no)}
                            title={
                              isReceptionist
                                ? "Deletion restricted to Dentist"
                                : "Delete Bill (Owner Password Required)"
                            }
                            className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. 1-CLICK FAST-COLLECT DRAWER MODAL */}
      {fastCollectBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <HandCoins className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Fast Collect Dues</h3>
                  <p className="text-[10px] text-slate-500 font-medium">Invoice: {fastCollectBill.billNo}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFastCollectBill(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
              <div className="flex justify-between font-bold">
                <span className="text-slate-600">Patient:</span>
                <span className="text-slate-900">{fastCollectBill.patientName}</span>
              </div>
              <div className="flex justify-between font-bold text-rose-700">
                <span>Maximum Due:</span>
                <span className="font-mono text-sm">₹{fastCollectBill.balanceDue}</span>
              </div>
            </div>

            {/* Overpayment Protected Input */}
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                  Amount to Collect (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  max={fastCollectBill.balanceDue}
                  value={fastCollectAmount}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    const maxAllowed = Number(fastCollectBill.balanceDue || 0);
                    if (val > maxAllowed) {
                      alert(`Overpayment Blocked: The maximum remaining due is ₹${maxAllowed}.`);
                      setFastCollectAmount(maxAllowed);
                    } else {
                      setFastCollectAmount(val);
                    }
                  }}
                  className="w-full px-3 py-2 bg-emerald-50/50 border-2 border-emerald-300 rounded-xl font-mono text-base font-black text-emerald-900 outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                  Payment Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["UPI", "Cash", "Card", "Bank Transfer"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFastCollectMode(mode)}
                      className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        fastCollectMode === mode
                          ? "bg-emerald-600 text-white border-emerald-700 shadow-2xs"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {fastCollectMode === "UPI" && (
                <div className="p-3 bg-white rounded-2xl border border-emerald-200 flex flex-col items-center justify-center space-y-1.5 shadow-2xs">
                  <span className="text-[9px] font-black uppercase text-emerald-800">Scan to Settle Instantly</span>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(`upi://pay?pa=${CLINIC_UPI_ID}&pn=${encodeURIComponent(CLINIC_NAME_UPI)}&am=${fastCollectAmount}&cu=INR&tn=${fastCollectBill.billNo}`)}`}
                    alt="Fast Collect QR"
                    className="size-32 object-contain"
                  />
                  <span className="text-[9px] font-mono text-slate-400">{CLINIC_UPI_ID}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setFastCollectBill(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleFastCollectSubmit}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {isSaving ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
                <span>Confirm & Issue Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MASTER BILL MODAL & INSTALMENT CHECKOUT */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-5xl rounded-2xl bg-card shadow-2xl border border-border flex flex-col max-h-[96vh] overflow-hidden text-xs font-sans">
            
            {(() => {
               const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
               const activeEp = safeEps.find(e => e?.id === currentEpisodeId);
               const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingBillNo && !currentEpisodeId);
               
               if (isHistoricalReadOnly) {
                 return (
                    <div className="bg-amber-100 border-b border-amber-200 px-4 py-2.5 flex items-center justify-center gap-2 text-amber-900 shadow-inner shrink-0">
                      <Clock className="size-4 shrink-0" />
                      <span className="text-[11px] font-extrabold uppercase tracking-wider">
                        Time Machine Mode: You are viewing a historical or closed episode. This bill is locked (Read-Only) to prevent overwriting past financials.
                      </span>
                    </div>
                 );
               }
               return null;
            })()}

            <div className="p-4 sm:p-5 border-b border-border bg-slate-50/70 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Receipt className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-foreground">
                    {editingBillNo ? `Master Ledger: ${editingBillNo}` : "Create New Master Ledger"}
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {editingBillNo && (
                  <button
                    onClick={handleStartFreshEpisode}
                    title="Start a fresh billing episode with zero balance for new treatment plans."
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-xl text-xs font-black uppercase tracking-widest cursor-pointer transition-all shadow-xl shadow-orange-500/30 ring-2 ring-offset-2 ring-orange-500 animate-pulse"
                  >
                    <FolderPlus className="size-4" />
                    + Start Fresh Bill Episode
                  </button>
                )}
                <button
                  onClick={closeBillModal}
                  className="text-muted-foreground hover:text-foreground cursor-pointer p-1.5 rounded-lg hover:bg-slate-200"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>
            
            <div className={`flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-white ${
              (() => {
                const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
                const activeEp = safeEps.find(e => e?.id === currentEpisodeId);
                return activeEp?.status === "Closed" || (editingBillNo && !currentEpisodeId) ? "pointer-events-none opacity-90" : "";
              })()
            }`}>
              
              <div className="rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/5 via-indigo-50/20 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                    Selected Patient Profile
                  </span>
                  {activePatient ? (
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-extrabold text-base text-primary">{activePatient.name}</span>
                      <span className="font-mono text-muted-foreground text-xs bg-white px-2 py-0.5 rounded-md border border-border/80">
                        Reg: {activePatient.registrationId}
                      </span>
                      <span className="text-slate-600 font-semibold text-xs">
                        · {activePatient.age} yrs · {activePatient.gender}
                      </span>
                    </div>
                  ) : (
                    <p className="text-destructive font-bold">No patient locked in.</p>
                  )}
                </div>
                <div className="w-full sm:w-72">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                      Change Patient
                    </label>
                    <select
                      value={selectedPatientId}
                      onChange={(e) => handlePatientSelectChange(e.target.value)}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-primary shadow-2xs pointer-events-auto"
                    >
                      <option value="">-- Choose Patient --</option>
                      {Array.isArray(patients) &&
                        patients.filter(Boolean).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.registrationId})
                          </option>
                        ))}
                    </select>
                  </div>
                  
                  {selectedPatientId && (
                    <div className="mt-2">
                      <label className="block text-[10px] font-bold uppercase text-amber-800 mb-1">Associated Case / Episode</label>
                      <select
                        value={currentEpisodeId || ""}
                        onChange={(e) => {
                          const val = e.target.value || null;
                          setCurrentEpisodeId(val);
                          if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(val);
                          const safeBills = Array.isArray(bills) ? bills.filter(Boolean) : [];
                          const existingBill = getActiveOrLatestBillForPatient(safeBills, selectedPatientId, val);
                          if (existingBill) {
                            loadExistingBillIntoForm(existingBill);
                          } else {
                            setEditingBillNo(null);
                            setActiveBillId(null);
                            populateBillFormForPatient(selectedPatientId, null, undefined, undefined, undefined, val);
                          }
                        }}
                        className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold outline-none focus:border-amber-400 text-amber-900 shadow-2xs pointer-events-auto"
                      >
                        <option value="">-- Legacy / Global File --</option>
                        {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).map(ep => (
                          <option key={ep.id} value={ep.id}>
                            {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {(ep.chiefComplaint || "").substring(0, 30)}... ({new Date(ep.startDate || 0).toLocaleDateString()})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                <div className="space-y-4">
                  <h3 className="font-extrabold text-sm text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-2">
                    <span className="p-1 rounded bg-slate-100"><Stethoscope className="size-4" /></span>
                    1. Billed Services & Multi-Sitting Milestones
                  </h3>
                  <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 text-[10px] uppercase">Consultation Fee (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={consultationFee === 0 ? "" : consultationFee}
                        onChange={(e) => {
                          const val = e.target.value;
                          setConsultationFee(val === "" ? 0 : Number(val));
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1 text-[10px] uppercase">IOPA X-Ray Fee (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={iopaFee === 0 ? "" : iopaFee}
                        onChange={(e) => {
                          const val = e.target.value;
                          setIopaFee(val === "" ? 0 : Number(val));
                        }}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-700 text-[10px] uppercase">Treatments & Milestones</label>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleSyncFromTreatmentPlan}
                          className="text-[10px] text-emerald-600 font-bold hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <RefreshCw className="size-3" /> Sync Latest Plan
                        </button>
                        <button
                          type="button"
                          onClick={handleAddRow}
                          className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="size-3" /> Add Treatment
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      {treatmentRows.map((row, idx) => (
                        <div key={row.id || `row_${idx}`} className="flex flex-col gap-1 p-2 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-400 font-bold text-[10px] w-4">{idx + 1}.</span>
                            <input
                              type="text"
                              placeholder="Treatment Description..."
                              value={row.treatment}
                              onChange={(e) => handleUpdateRow(row.id, "treatment", e.target.value)}
                              className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold outline-none focus:border-blue-600 shadow-2xs text-slate-900"
                            />
                            <input
                              type="number"
                              min={0}
                              placeholder="₹0"
                              value={row.charges === 0 ? "" : row.charges}
                              onChange={(e) => {
                                const val = e.target.value;
                                handleUpdateRow(row.id, "charges", val === "" ? 0 : Number(val));
                              }}
                              className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-right"
                            />
                            {treatmentRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(row.id)}
                                className="text-rose-400 hover:text-rose-600 p-1 cursor-pointer"
                              >
                                <X className="size-4" />
                              </button>
                            )}
                          </div>
                          
                          <div className="flex items-center justify-between pl-6 pr-2">
                            <span className="text-[9px] font-bold text-slate-400 uppercase">Phase / Milestone:</span>
                            <select
                              value={row.phase || "Full Package"}
                              onChange={(e) => handleUpdateRow(row.id, "phase", e.target.value)}
                              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 outline-none"
                            >
                              {MILESTONE_PHASES.map((ph) => (
                                <option key={ph} value={ph}>
                                  {ph}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                     <label className="block font-bold text-rose-700 mb-1 text-[10px] uppercase">Concession / Discount (₹)</label>
                     <input
                        type="number"
                        min={0}
                        value={billDiscount === 0 ? "" : billDiscount}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBillDiscount(val === "" ? 0 : Number(val));
                        }}
                        className="w-1/2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-mono font-bold text-rose-700 outline-none focus:border-rose-500 shadow-2xs"
                     />
                  </div>
                  
                  <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-200 mt-4 flex items-center justify-between shadow-inner">
                    <span className="font-bold text-slate-700 uppercase tracking-wider text-xs">Total Bill Value:</span>
                    <span className="font-mono text-xl font-extrabold text-blue-800 tracking-tight">₹{totalAmount.toLocaleString("en-IN")}</span>
                  </div>
                </div>

                <div className="space-y-4 bg-slate-50/60 p-4 rounded-2xl border border-slate-200 shadow-inner flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2 mb-3">
                      <h3 className="font-extrabold text-sm text-emerald-800 uppercase tracking-wider flex items-center gap-2">
                        <span className="p-1 rounded bg-emerald-100"><Wallet className="size-4" /></span>
                        2. Checkout & Instant UPI QR
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowUpiQr(!showUpiQr)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-bold border transition cursor-pointer shadow-2xs ${
                          showUpiQr
                            ? "bg-emerald-600 text-white border-emerald-700"
                            : "bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                        }`}
                      >
                        <QrCode className="size-3.5" />
                        <span>{showUpiQr ? "Hide QR" : "Show UPI QR"}</span>
                      </button>
                    </div>

                    {showUpiQr && dynamicUpiQrUrl && (
                      <div className="p-4 mb-3 rounded-2xl bg-white border-2 border-emerald-300 shadow-sm flex flex-col items-center justify-center text-center space-y-2 animate-in fade-in">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
                          Scan to Pay via PhonePe / GPay / Paytm
                        </span>
                        <div className="size-44 bg-white p-2 rounded-xl border border-slate-200 shadow-inner flex items-center justify-center">
                          <img
                            src={dynamicUpiQrUrl}
                            alt="Dynamic Clinic UPI QR"
                            className="size-full object-contain"
                          />
                        </div>
                        <div className="text-[11px] font-mono">
                          <span className="font-bold text-slate-800">Amount: ₹{paymentTodayNum > 0 ? paymentTodayNum : outstandingBalanceAfterToday}</span>
                          <span className="text-slate-400 block text-[9px]">VPA: {CLINIC_UPI_ID}</span>
                        </div>
                      </div>
                    )}
                    
                    {historicalReceipts.length > 0 ? (
                      <div className="mb-4">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Payment Receipts for this Bill Episode ({editingBillNo || (currentEpisodeId ? `Case ${currentEpisodeId}` : "New Episode")})
                        </span>
                        <div className="max-h-32 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-2xs text-[10px]">
                          <table className="w-full text-left">
                            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
                              <tr>
                                <th className="px-2 py-1.5 font-semibold">Date</th>
                                <th className="px-2 py-1.5 font-semibold">Receipt No</th>
                                <th className="px-2 py-1.5 font-semibold">Mode</th>
                                <th className="px-2 py-1.5 font-semibold text-right">Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                              {historicalReceipts.filter(Boolean).map((r, i) => (
                                <tr key={r.id || `rec_${i}`}>
                                  <td className="px-2 py-1.5 font-mono">{r.date || "—"}</td>
                                  <td className="px-2 py-1.5 font-mono text-emerald-700 font-bold">{r.receiptNo || r.receipt_no}</td>
                                  <td className="px-2 py-1.5 font-semibold text-slate-600">{r.modeOfPayment || r.mode_of_payment || "Cash"}</td>
                                  <td className="px-2 py-1.5 font-mono font-bold text-right">₹{Number(r.amount || 0)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                       <p className="text-[10px] text-slate-400 italic mb-4">
                         No prior payment receipts attached to this specific treatment encounter.
                       </p>
                    )}
                    
                    <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm space-y-3">
                      <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                        <Plus className="size-3 text-emerald-600" /> Record New Payment Today
                      </h4>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                           <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Date Paid</label>
                           <input
                             type="date"
                             value={safePaymentDate}
                             onChange={(e) => {
                               const d = String(e.target.value || "");
                               if(d) setNewPaymentDate(d.split("-").reverse().join("/"));
                             }}
                             className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-emerald-500"
                           />
                        </div>
                        <div>
                           <div className="flex items-center justify-between mb-1">
                             <label className="block text-[10px] font-bold text-emerald-800 uppercase">Amount (₹)</label>
                             <div className="flex items-center gap-2">
                               <button
                                 type="button"
                                 onClick={() => {
                                   if (!isSplitMode) {
                                     setNewPaymentAmount(maxAllowablePayment);
                                   }
                                 }}
                                 className="text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer bg-emerald-100 text-emerald-800 hover:bg-emerald-200 transition-colors"
                               >
                                 Pay Full
                               </button>
                               <button
                                 type="button"
                                 onClick={() => setIsSplitMode(!isSplitMode)}
                                 className={`text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer transition-colors ${isSplitMode ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                               >
                                 Split Modes
                               </button>
                             </div>
                           </div>
                           <input
                             type="number"
                             min={0}
                             max={maxAllowablePayment}
                             disabled={isSplitMode}
                             placeholder="₹0"
                             value={newPaymentAmount === 0 ? "" : newPaymentAmount}
                             onChange={(e) => handlePaymentAmountChange(e.target.value)}
                             className="w-full rounded-lg border border-emerald-300 bg-emerald-50/30 px-2 py-1.5 text-xs font-mono font-extrabold outline-none focus:border-emerald-600 text-emerald-900 disabled:opacity-50"
                           />
                        </div>
                      </div>
                      
                      {isSplitMode && (
                        <div className="pt-2 mt-2 border-t border-emerald-100 space-y-2 animate-in fade-in">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <div className="flex items-center justify-between mb-0.5">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Cash ₹</label>
                                <button
                                  type="button"
                                  onClick={() => handleAutoBalanceSplit("cash")}
                                  className="text-[8px] font-bold text-blue-600 hover:underline cursor-pointer"
                                >
                                  Auto-Fill
                                </button>
                              </div>
                              <input
                                type="number"
                                min={0}
                                max={maxAllowablePayment}
                                value={splitDetails.cash === 0 ? "" : splitDetails.cash}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  handleUpdateSplitField("cash", val === "" ? 0 : Number(val));
                                }}
                                className="w-full rounded border border-slate-300 px-2 py-1 text-[11px] font-mono font-bold outline-none"
                              />
                            </div>
                            <div>
                              <div className="flex items-center justify-between mb-0.5">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">UPI / QR ₹</label>
                                <button
                                  type="button"
                                  onClick={() => handleAutoBalanceSplit("upi")}
                                  className="text-[8px] font-bold text-emerald-600 hover:underline cursor-pointer"
                                >
                                  Auto-Fill
                                </button>
                              </div>
                              <input
                                type="number"
                                min={0}
                                max={maxAllowablePayment}
                                value={splitDetails.upi === 0 ? "" : splitDetails.upi}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  handleUpdateSplitField("upi", val === "" ? 0 : Number(val));
                                }}
                                className="w-full rounded border border-slate-300 px-2 py-
                                }}
                                className="w-full rounded border border-slate-300 px-2 py-1 text-[11px] font-mono font-bold outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold text-slate-500 block uppercase">Card ₹</label>
                              <input
                                type="number"
                                min={0}
                                max={maxAllowablePayment}
                                value={splitDetails.card === 0 ? "" : splitDetails.card}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  handleUpdateSplitField("card", val === "" ? 0 : Number(val));
                                }}
                                className="w-full rounded border border-slate-300 px-2 py-1 text-[11px] font-mono font-bold outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold text-slate-500 block uppercase">Bank ₹</label>
                              <input
                                type="number"
                                min={0}
                                max={maxAllowablePayment}
                                value={splitDetails.bank === 0 ? "" : splitDetails.bank}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  handleUpdateSplitField("bank", val === "" ? 0 : Number(val));
                                }}
                                className="w-full rounded border border-slate-300 px-2 py-1 text-[11px] font-mono font-bold outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm text-xs font-mono space-y-1.5">
                     <div className="flex justify-between text-slate-500 font-semibold">
                       <span>Episode Bill Total:</span>
                       <span>₹{Number(totalAmount || 0).toLocaleString("en-IN")}</span>
                     </div>
                     <div className="flex justify-between text-slate-500 font-semibold border-b border-slate-100 pb-1.5">
                       <span>Previously Paid (This Bill):</span>
                       <span>- ₹{Number(historicalPaidTotal || 0).toLocaleString("en-IN")}</span>
                     </div>
                     <div className="flex justify-between text-emerald-700 font-bold pt-1">
                       <span>Paying Today:</span>
                       <span>- ₹{Number(paymentTodayNum || 0).toLocaleString("en-IN")}</span>
                     </div>
                     <div className="flex justify-between items-center pt-2 mt-2 border-t-2 border-slate-200">
                       <span className="font-sans font-extrabold uppercase text-[11px] text-slate-800 tracking-wider">Remaining Balance:</span>
                       <span className={`text-xl font-extrabold tracking-tight ${outstandingBalanceAfterToday > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                         ₹{Number(outstandingBalanceAfterToday || 0).toLocaleString("en-IN")}
                       </span>
                     </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 border-t border-border bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/workdone" });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Workdone
              </button>
              
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={closeBillModal}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                
                {(() => {
                   const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
                   const activeEp = safeEps.find(e => e?.id === currentEpisodeId);
                   const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingBillNo && !currentEpisodeId);
                   
                   if (!isHistoricalReadOnly) {
                     return (
                       <>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveBill("whatsapp")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                        >
                          <WhatsAppIcon className="size-3.5" />
                          <span>Save & Share via WA (with UPI)</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveBill("save")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs disabled:opacity-50"
                        >
                          {isSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                          {isSaving ? "Saving..." : "Save Ledger"}
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveBill("print")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer disabled:opacity-50"
                        >
                          {isSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Printer className="size-3.5" />}
                          {isSaving ? "Processing..." : "Save & Print Bill"}
                        </button>
                       </>
                     );
                   }
                   return (
                     <div className="px-5 py-2.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold border border-slate-200 flex items-center gap-2">
                       <FolderOpen className="size-4" />
                       Record Locked (Historical Archive)
                     </div>
                   );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Bill Modal */}
      {deleteBillNo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a bill record is restricted to the clinic owner. Please enter password:
            </p>
            <input
              type="password"
              placeholder="Enter Owner Password..."
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                setPasswordError(false);
              }}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-destructive tracking-widest font-mono"
            />
            {passwordError && <p className="font-semibold text-destructive">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteBillNo(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="rounded-xl bg-destructive px-3.5 py-1.5 font-bold text-destructive-foreground hover:opacity-90 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View / Printable Comprehensive Bill Modal */}
      {viewingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #printable-invoice, #printable-invoice * {
                visibility: visible !important;
              }
              #printable-invoice {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                padding: ${printLayoutPreset === "a5_thermal" ? "8mm" : "15mm"} !important;
                background: white !important;
                color: black !important;
                border: none !important;
                box-shadow: none !important;
              }
            }
          `}</style>
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-3 gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="size-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Patient Consolidated Bill & Tax Invoice
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPrintLayoutPreset("a4")}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      printLayoutPreset === "a4" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    A4 Full Page
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintLayoutPreset("a5_thermal")}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      printLayoutPreset === "a5_thermal" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    A5 / Thermal Slip
                  </button>
                </div>
                <button onClick={() => setViewingBill(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <div
              id="printable-invoice"
              className={`rounded-2xl border border-border/80 bg-background space-y-3 shadow-xs ${
                printLayoutPreset === "a5_thermal" ? "p-3.5 text-[11px]" : "p-5 text-xs"
              }`}
            >
              <ClinicLetterhead compact={printLayoutPreset === "a5_thermal"} />
              {(() => {
                const pat = Array.isArray(patients) ? patients.find((p) => p && String(p.id) === String(viewingBill.patientId)) : undefined;
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || viewingBill.patientName || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || viewingBill.registrationId || "—"}</span></p>
                      {viewingBill.episodeId && (
                        <p><span className="text-muted-foreground">Case/Episode ID:</span> <span className="font-mono font-bold text-amber-700">{viewingBill.episodeId}</span></p>
                      )}
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Bill No:</span> <strong className="font-mono font-bold text-primary">{viewingBill.billNo || (viewingBill as any).bill_no}</strong></p>
                      <p><span className="text-muted-foreground">Date:</span> {viewingBill.date || "—"}</p>
                    </div>
                  </div>
                );
              })()}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span className="text-slate-600 font-medium">Consultation Fee:</span>
                  <span className="font-mono font-bold">₹{viewingBill.consultationFee ?? (viewingBill as any).consultation_fee ?? 200}</span>
                </div>
                {(viewingBill.iopaFee ?? (viewingBill as any).iopa_fee ?? 0) > 0 && (
                  <div className="flex justify-between py-1 border-b border-border/40">
                    <span className="text-slate-600 font-medium">IOPA Radiographs:</span>
                    <span className="font-mono font-bold">₹{viewingBill.iopaFee ?? (viewingBill as any).iopa_fee}</span>
                  </div>
                )}
                
                {Array.isArray(viewingBill.items) && viewingBill.items.length > 0 && (
                  <div className="pt-2 pb-1 border-b border-border/40">
                    <span className="font-bold text-[10px] uppercase text-slate-500 mb-1 block">Treatments & Milestones</span>
                    {viewingBill.items.filter(Boolean).map((it: any, i: number) => (
                      <div key={i} className="flex justify-between py-0.5 text-[11px]">
                        <span className="text-slate-700">
                          · {it.treatmentName || it.treatment}
                          {it.phase && it.phase !== "Full Package" ? (
                            <span className="ml-1 text-[9px] font-mono bg-slate-100 text-slate-600 px-1 py-0.2 rounded border border-slate-200">
                              {it.phase}
                            </span>
                          ) : null}
                        </span>
                        <span className="font-mono">₹{it.cost || it.charges}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span className="text-slate-600 font-medium">Treatments Total:</span>
                  <span className="font-mono font-bold">₹{viewingBill.treatmentsTotal ?? (viewingBill as any).treatments_total ?? 0}</span>
                </div>
                {(viewingBill.discount ?? 0) > 0 && (
                  <div className="flex justify-between py-1 border-b border-border/40 text-destructive font-medium">
                    <span>Discount:</span>
                    <span className="font-mono font-bold">-₹{viewingBill.discount}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 border-t border-b border-border font-bold text-sm">
                  <span>Total Bill Amount:</span>
                  <span className="font-mono font-extrabold text-slate-900">₹{viewingBill.totalAmount ?? (viewingBill as any).total_amount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1 text-emerald-700 font-bold">
                  <span>Total Amount Paid (Receipts):</span>
                  <span className="font-mono font-extrabold">₹{viewingBill.paidAmount ?? (viewingBill as any).paid_amount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1 text-destructive font-bold text-sm">
                  <span>Outstanding Balance:</span>
                  <span className="font-mono font-extrabold">₹{viewingBill.balanceDue ?? (viewingBill as any).outstanding_balance ?? 0}</span>
                </div>
              </div>
              {Array.isArray(viewingBill.receipts) && viewingBill.receipts.length > 0 && (
                <div className="pt-2">
                  <span className="font-bold text-[11px] block mb-1.5 uppercase text-slate-500 tracking-wider">
                    Payment Receipts for this Episode:
                  </span>
                  <div className="rounded-xl border border-border/60 overflow-hidden text-[10px]">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-slate-600 uppercase font-bold">
                        <tr>
                          <th className="p-2">Receipt No</th>
                          <th className="p-2">Date</th>
                          <th className="p-2">Mode</th>
                          <th className="p-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {viewingBill.receipts.filter(Boolean).map((rec: any, i: number) => (
                          <tr key={i}>
                            <td className="p-2 font-mono font-bold text-primary">{rec.receiptNo || rec.receipt_no}</td>
                            <td className="p-2 font-mono">{rec.date || "—"}</td>
                            <td className="p-2 font-semibold">{rec.modeOfPayment || rec.mode_of_payment || rec.paymentMode || "Cash"}</td>
                            <td className="p-2 font-mono text-right font-bold text-emerald-700">₹{rec.amount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              <div className="pt-4 text-right border-t border-slate-100">
                <p className="text-[10px] text-muted-foreground">Authorized Signature</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => sendInvoiceWhatsApp(viewingBill)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <WhatsAppIcon className="size-3.5" />
                  <span>Share via WhatsApp (with UPI)</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setViewingBill(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print ({printLayoutPreset === "a5_thermal" ? "A5 Slip" : "A4 Page"})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}