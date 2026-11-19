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
  Phone,
  History,
  Calendar,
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
  recordWhatsAppDispatch,
  getWhatsAppDispatchTime,
  findPatientMatch,
  generateBillNo,
  generateReceiptNo,
  getMasterConsultationFee,
  getMasterIopaFee,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { getClinicLocalDate, safeRoundCurrency } from "@/lib/clinicalDecisionRules";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";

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
              // 🛡️ SQA DATA-LOSS PREVENTION: Archive cached offline data to safe backup slots before clearing
              const bBak = localStorage.getItem("clinic_bills_data");
              const rBak = localStorage.getItem("clinic_receipts_data");
              if (bBak) localStorage.setItem(`clinic_bills_rescue_${Date.now()}`, bBak);
              if (rBak) localStorage.setItem(`clinic_receipts_rescue_${Date.now()}`, rBak);
              localStorage.removeItem("clinic_active_episode_id");
            } catch { }
            reset();
            window.location.reload();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all"
        >
          <RefreshCw className="size-3.5" />
          <span>Safe Recovery &amp; Reload</span>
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
const CLINIC_UPI_ID = "9067801333@okbizaxis";
const CLINIC_NAME_UPI = "Dr Ghule Dental Care";

const getActiveOrLatestBillForPatient = (bills: BillRecord[], patientId: string, episodeId?: string | null): BillRecord | null => {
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
};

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

function syncCentralWhatsAppDispatch(patientId: string, hubKey: string) {
  recordWhatsAppDispatch(`${patientId}_${hubKey}`);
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
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>(() => {
    try {
      const saved = localStorage.getItem("clinic_episodes_data");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBillNo, setEditingBillNo] = useState<string | null>(null);
  const [activeBillId, setActiveBillId] = useState<string | null>(null);
  const [viewingBill, setViewingBill] = useState<BillRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "settled" | "today">("all");
  const [deleteBillNo, setDeleteBillNo] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  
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
  
  const [consultationFee, setConsultationFee] = useState<number | "">(0);
  const [iopaFee, setIopaFee] = useState<number | "">(0);
  const [billDiscount, setBillDiscount] = useState<number | "">(0);
  const [treatmentRows, setTreatmentRows] = useState<BillTreatmentRow[]>([]);
  const [historicalReceipts, setHistoricalReceipts] = useState<any[]>([]);
  const [newPaymentDate, setNewPaymentDate] = useState("");
  const [newPaymentAmount, setNewPaymentAmount] = useState<number | "">("");
  const [singlePaymentMode, setSinglePaymentMode] = useState<"Cash" | "UPI" | "Card" | "Bank Transfer">("Cash");
  const [isSplitMode, setIsSplitMode] = useState(false);
  const [splitDetails, setSplitDetails] = useState<SplitPaymentDetail>({ cash: 0, upi: 0, card: 0, bank: 0 });
  const [showUpiQr, setShowUpiQr] = useState(false);
  
  const [fastCollectBill, setFastCollectBill] = useState<BillRecord | null>(null);
  const [fastCollectAmount, setFastCollectAmount] = useState<number | "">("");
  const [fastCollectMode, setFastCollectMode] = useState<"Cash" | "UPI" | "Card" | "Bank Transfer">("UPI");
  const [fastCollectDate, setFastCollectDate] = useState("");
  const [historyModalBill, setHistoryModalBill] = useState<BillRecord | null>(null);
  const [billPaymentNotes, setBillPaymentNotes] = useState("");

  // 🌟 CENTRALIZED ORTHO & IMPLANT INSTALLMENT STATES IN BILLING
  const [billInstallments, setBillInstallments] = useState<{
    id: string;
    label?: string;
    amount: number;
    dueDate: string;
    status: "Pending" | "Paid";
    receiptNo?: string;
    paidDate?: string;
    paymentMode?: string;
  }[]>([]);
  const [showInstallmentPlanner, setShowInstallmentPlanner] = useState(false);
  const [installmentMode, setInstallmentMode] = useState<"stage_flexible" | "ortho_3rd_thu" | "ortho_3rd_sat" | "ortho_1st_thu" | "monthly_fixed">("stage_flexible");
  const [installmentCountInput, setInstallmentCountInput] = useState<number | "">(3);
  const [installmentAdvanceInput, setInstallmentAdvanceInput] = useState<number | "">("");
  const [activeInstallmentIdBeingPaid, setActiveInstallmentIdBeingPaid] = useState<string | null>(null);

  const getNthWeekdayDateStr = (year: number, monthZeroIndexed: number, weekday: number, nth: number): string => {
    const firstDay = new Date(year, monthZeroIndexed, 1);
    const firstWeekday = firstDay.getDay();
    const offset = (weekday - firstWeekday + 7) % 7;
    const dayOfMonth = 1 + offset + (nth - 1) * 7;
    const targetDate = new Date(year, monthZeroIndexed, dayOfMonth);
    const y = targetDate.getFullYear();
    const m = String(targetDate.getMonth() + 1).padStart(2, "0");
    const d = String(targetDate.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  useEffect(() => {
    const today = getClinicLocalDate();
    setNewPaymentDate(today);
    setFastCollectDate(today);
  }, []);

  const closeBillModal = () => {
    setIsModalOpen(false);
    setEditingBillNo(null);
    setActiveBillId(null);
    setNewPaymentAmount("");
    setIsSplitMode(false);
    setShowUpiQr(false);
    setSplitDetails({ cash: 0, upi: 0, card: 0, bank: 0 });
    setActiveInstallmentIdBeingPaid(null);
  };

  const populateBillFormForPatient = (
    patId: string,
    targetBill?: BillRecord | null,
    customPts?: Patient[],
    customPlans?: TreatmentPlanRecord[],
    customReceipts?: any[],
    targetEpisodeId?: string | null
  ) => {
    if (!patId || patId.trim() === "") {
      setEditingBillNo(null);
      setActiveBillId(null);
      setConsultationFee(0);
      setIopaFee(0);
      setBillDiscount(0);
      setTreatmentRows([]);
      setHistoricalReceipts([]);
      setNewPaymentAmount("");
      return;
    }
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
    
    relevantReceipts = recsList.filter((r) => {
      if (!r) return false;
      const rPatId = String(r.patientId || r.patient_id || "");
      const rBillNo = String(r.billNo || (r as any).bill_no || "");
      const rEpId = String(r.episodeId || (r as any).episode_id || "");

      if (rPatId !== String(patId)) return false;

      if (currentTargetBillNo) {
        if (rBillNo) return rBillNo === String(currentTargetBillNo);
        return effectiveEpId ? rEpId === String(effectiveEpId) : true;
      }

      return !rBillNo && (!effectiveEpId || rEpId === String(effectiveEpId));
    });

    if (relevantReceipts.length === 0 && targetBill?.receipts && targetBill.receipts.length > 0) {
      relevantReceipts = Array.isArray(targetBill.receipts) ? targetBill.receipts.filter(Boolean) : [];
    }

    const priorBPaid = Number(targetBill?.paidAmount || (targetBill as any)?.paid_amount || 0);
    const sumOfReceipts = relevantReceipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    
    // 🚫 Ghost Receipt Auto-Gen Removed for SQA Strict Ledger Sync
    
    relevantReceipts.sort((a, b) => (a.receiptNo || "").localeCompare(b.receiptNo || ""));
    setHistoricalReceipts(relevantReceipts);

    setConsultationFee(
      targetBill?.consultationFee ?? (targetBill as any)?.consultation_fee ??
      (pat ? (pat?.isComplimentary ? 0 : (pat?.consultationFee ?? getMasterConsultationFee())) : 0)
    );
    setIopaFee(
      targetBill?.iopaFee ?? (targetBill as any)?.iopa_fee ??
      (pat?.isComplimentary ? 0 : pat?.iopaCharges ?? 0)
    );
    setNewPaymentAmount("");
    setIsSplitMode(false);
    setShowUpiQr(false);
    setSplitDetails({ cash: 0, upi: 0, card: 0, bank: 0 });
    setNewPaymentDate(getClinicLocalDate());

    let rows: BillTreatmentRow[] = [];
    let transferredDiscount = 0;
    try {
      const transferRaw = localStorage.getItem("clinic_last_workdone_transfer");
      if (transferRaw) {
        const parsed = JSON.parse(transferRaw);
        if (String(parsed.patientId) === String(patId) && parsed.discount) {
          transferredDiscount = Number(parsed.discount) || 0;
        }
      }
    } catch {}

    if (targetBill && Array.isArray(targetBill.items) && targetBill.items.length > 0) {
      setBillDiscount(targetBill.discount || transferredDiscount || 0);
      rows = targetBill.items.filter(Boolean).map((it: any, idx: number) => ({
        id: it?.id || `brow_${Date.now()}_${idx}`,
        treatment: it?.treatmentName || it?.treatment || "Dental Procedure",
        phase: it?.phase || "Full Package",
        charges: Number(it?.cost || it?.charges || 0),
      }));
    } else if (patPlans.length > 0) {
      const latestPlan = patPlans[0];
      const planDiscount = Number(
        transferredDiscount || ((latestPlan as any)?.patientPreferredDiscount ?? latestPlan?.discount ?? 0)
      );
      setBillDiscount(planDiscount);

      let procs: any[] = [];
      if (Array.isArray((latestPlan as any)?.patientPreferredProcedures) && (latestPlan as any).patientPreferredProcedures.length > 0) {
        procs = (latestPlan as any).patientPreferredProcedures;
      } else if (Array.isArray(latestPlan?.procedures)) {
        procs = latestPlan.procedures;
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

    // Load existing installments from Bill (or fallback from Plan)
    if (targetBill && Array.isArray((targetBill as any).installments) && (targetBill as any).installments.length > 0) {
      setBillInstallments((targetBill as any).installments);
      setShowInstallmentPlanner(true);
    } else if (patPlans.length > 0 && Array.isArray((patPlans[0] as any).installments) && (patPlans[0] as any).installments.length > 0) {
      setBillInstallments((patPlans[0] as any).installments);
      setShowInstallmentPlanner(true);
    } else {
      setBillInstallments([]);
      setShowInstallmentPlanner(false);
    }
    setActiveInstallmentIdBeingPaid(null);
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
    setConsultationFee(getMasterConsultationFee());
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
      if (Array.isArray(latestPlan?.patientPreferredProcedures) && latestPlan.patientPreferredProcedures.length > 0) {
        newProcs = latestPlan.patientPreferredProcedures;
      } else if (Array.isArray(latestPlan?.procedures)) {
        newProcs = latestPlan.procedures;
      }
      const existingLabels = treatmentRows.map((r) => (r.treatment || "").toLowerCase());
      const rowsToAdd = newProcs.filter(Boolean).filter((p) => {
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

  const handleSyncFromWorkdone = () => {
    if (!selectedPatientId) {
      alert("कृपया आधी रुग्ण निवडा.");
      return;
    }
    try {
      const costMap = new Map<string, number>();

      try {
        const consentRaw = localStorage.getItem("clinic_active_consent_treatment_items");
        if (consentRaw) {
          const cData = JSON.parse(consentRaw);
          if (Array.isArray(cData.items)) {
            cData.items.forEach((it: any) => {
              if (it.procedure) {
                costMap.set(it.procedure.trim().toLowerCase(), Number(it.cost) || 0);
              }
            });
          }
        }
      } catch (e) {}

      try {
        const rawPlans = localStorage.getItem("clinic_treatment_plans_data");
        const allPlans = rawPlans ? JSON.parse(rawPlans) : [];
        const patPlans = allPlans.filter((p: any) => String(p.patientId || p.patient_id) === String(selectedPatientId));
        patPlans.forEach((plan: any) => {
          const items = Array.isArray(plan.items) ? plan.items : (Array.isArray(plan.procedures) ? plan.procedures : []);
          items.forEach((it: any) => {
            const name = String(it.procedure || it.procedureName || it.treatmentName || "").toLowerCase().trim();
            const cost = Number(it.cost || it.charges || 0);
            if (name && cost > 0) costMap.set(name, cost);
          });
        });
      } catch (e) {}

      let rawItemsToProcess: Array<{ procedure: string; toothNo?: string; cost?: number }> = [];

      try {
        const transferRaw = localStorage.getItem("clinic_last_workdone_transfer");
        if (transferRaw) {
          const tParsed = JSON.parse(transferRaw);
          if (String(tParsed.patientId) === String(selectedPatientId) && Array.isArray(tParsed.items)) {
            rawItemsToProcess = tParsed.items;
          }
        }
      } catch (e) {}

      if (rawItemsToProcess.length === 0) {
        const rawWorkdone = localStorage.getItem("clinic_workdone_data");
        const allWorkdone = rawWorkdone ? JSON.parse(rawWorkdone) : [];
        const patientWorkdone = allWorkdone.filter(
          (w: any) => String(w.patientId || w.patient_id) === String(selectedPatientId)
        );

        patientWorkdone.forEach((w: any) => {
          if (Array.isArray(w.workLogRows) && w.workLogRows.length > 0) {
            w.workLogRows.forEach((r: any) => rawItemsToProcess.push(r));
          } else {
            const parts = String(w.procedureDone || "").split(";");
            parts.forEach((p) => {
              const cleanP = p.split("[")[0].replace(/^•\s*/, "").trim();
              if (cleanP) rawItemsToProcess.push({ procedure: cleanP, toothNo: w.toothNo });
            });
          }
        });
      }

      if (rawItemsToProcess.length === 0) {
        alert("या रुग्णासाठी वर्क डन नोंदी सापडल्या नाहीत.");
        return;
      }

      const rowsToAdd: BillTreatmentRow[] = [];
      const existingNames = new Set(treatmentRows.map((r) => r.treatment.toLowerCase().trim()));

      rawItemsToProcess.forEach((item, idx) => {
        const procClean = (item.procedure || "").split("[")[0].replace(/^•\s*/, "").trim();
        if (!procClean) return;

        if (procClean.toLowerCase() === "consultation") return;

        const toothStr = item.toothNo && item.toothNo !== "General" && item.toothNo !== "—" ? ` (#${item.toothNo})` : "";
        const fullTitle = `${procClean}${toothStr}`;

        if (!existingNames.has(fullTitle.toLowerCase())) {
          existingNames.add(fullTitle.toLowerCase());

          let finalCharge = Number(item.cost) || 0;
          if (finalCharge === 0) {
            const procLower = procClean.toLowerCase();
            for (const [pKey, pVal] of costMap.entries()) {
              if (procLower.includes(pKey) || pKey.includes(procLower)) {
                finalCharge = pVal;
                break;
              }
            }
          }

          rowsToAdd.push({
            id: `brow_wd_${Date.now()}_${idx}`,
            treatment: fullTitle,
            phase: "Direct / Immediate Work",
            charges: finalCharge,
          });
        }
      });

      if (rowsToAdd.length > 0) {
        const currentFiltered = treatmentRows.filter(
          (r) => r.treatment && !r.treatment.includes("Consultation [Implant:") && r.treatment !== "Dental Procedure"
        );
        setTreatmentRows([...currentFiltered, ...rowsToAdd]);
      } else {
        alert("वर्क डन मधील सर्व उपचार आधीच बिलामध्ये योग्य शुल्कासह जोडलेले आहेत.");
      }
    } catch (e) {
      console.error("Sync workdone error:", e);
      alert("वर्क डन नोंदी वाचताना अडचण आली.");
    }
  };

  const openGenerateBill = (patIdToUse?: string, currentBills = bills) => {
    const patId = patIdToUse && patIdToUse.trim() !== "" ? patIdToUse : "";
    
    if (patId) {
      setSelectedPatientId(patId);
      setActivePatientId(patId);
      try { localStorage.setItem("clinic_active_patient_id", patId); } catch { }
      const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
      const patEps = safeEps.filter((e) => e && String(e.patientId) === String(patId));
      let activeEp = patEps.find((e) => e.status === "Active");
      if (!activeEp && patEps.length > 0) {
        activeEp = [...patEps].sort((a, b) => new Date(a?.startDate || 0).getTime() - new Date(b?.startDate || 0).getTime())[0];
      }
      if (!activeEp) {
        const patObj = patients.find(p => String(p.id) === String(patId));
        activeEp = {
          id: `ep_1st_${Date.now()}`,
          patientId: patId,
          patientName: patObj?.name || "Patient",
          startDate: patObj?.createdAt || new Date().toISOString(),
          chiefComplaint: "1st Visit - Initial Consultation",
          status: "Active"
        };
        const updatedEps = [activeEp, ...safeEps];
        setEpisodes(updatedEps);
        localStorage.setItem("clinic_episodes_data", JSON.stringify(updatedEps));
      }
      const targetEpId = activeEp ? activeEp.id : null;
      setCurrentEpisodeId(targetEpId);
      if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(targetEpId);
      
      const safeBills = Array.isArray(currentBills) ? currentBills.filter(Boolean) : [];
      const existingBill = getActiveOrLatestBillForPatient(safeBills, patId, targetEpId);
      if (existingBill) {
        loadExistingBillIntoForm(existingBill);
        const autoOpen = localStorage.getItem("clinic_auto_open_billing");
        if (autoOpen === "true") {
          setTimeout(() => handleSyncFromWorkdone(), 150);
        }
        return;
      }
      setEditingBillNo(null);
      setActiveBillId(null);
      populateBillFormForPatient(patId, null, undefined, undefined, undefined, targetEpId);
      setTimeout(() => handleSyncFromWorkdone(), 150);
    } else {
      setSelectedPatientId("");
      setEditingBillNo(null);
      setActiveBillId(null);
      setCurrentEpisodeId(null);
      setConsultationFee(0);
      setIopaFee(0);
      setBillDiscount(0);
      setTreatmentRows([]);
      setHistoricalReceipts([]);
      setNewPaymentAmount("");
      setIsSplitMode(false);
      setShowUpiQr(false);
      setSplitDetails({ cash: 0, upi: 0, card: 0, bank: 0 });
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
            consultationFee: Number(b.consultation_fee ?? 200),
            iopaFee: Number(b.iopa_fee ?? 0),
            treatmentsTotal: Number(b.treatments_total || 0),
            receipts: Array.isArray(b.receipts) ? b.receipts.filter(Boolean) : [],
            installments: Array.isArray(b.installments) ? b.installments : [],
          }));
          setBills(formattedBills);
          try { localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(formattedBills)); } catch { }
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
        setReceipts(formattedReceipts);
        try { localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(formattedReceipts)); } catch { }
        const { data: cloudPlans } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });
        if (Array.isArray(cloudPlans) && cloudPlans.length > 0) {
          const safePlans = cloudPlans.filter(Boolean);
          setTreatmentPlans(safePlans);
          try { localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(safePlans)); } catch { }
        }

        const { data: procData } = await supabase
          .from("clinic_settings")
          .select("value")
          .eq("key", "procedures")
          .maybeSingle();
        
        if (procData?.value && Array.isArray(procData.value)) {
          const validProcs = procData.value.map((p: any) => ({
            name: typeof p === "string" ? p : p.name,
            cost: typeof p === "object" ? Number(p.cost ?? p.defaultCost ?? 1000) : 1000
          }));
          try { localStorage.setItem("clinic_procedures_master", JSON.stringify(validProcs)); } catch { }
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
        const directEditBillNo = localStorage.getItem("clinic_direct_edit_bill_no");

        if (directEditBillNo) {
          localStorage.removeItem("clinic_direct_edit_bill_no");
          const safeBills = Array.isArray(bills) ? bills.filter(Boolean) : [];
          const matchBill = safeBills.find(
            (b) => String(b.billNo || (b as any).bill_no) === String(directEditBillNo)
          );
          if (matchBill) {
            loadExistingBillIntoForm(matchBill);
          } else {
            openGenerateBill(lockedId || "", safeBills);
          }
        } else if (autoOpen === "true") {
          localStorage.removeItem("clinic_auto_open_billing");
          openGenerateBill(lockedId || "", Array.isArray(bills) ? bills.filter(Boolean) : []);
        }
      } catch { }
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      let lockedId = "";
      try {
        lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      } catch { }

      try {
        const transferRaw = localStorage.getItem("clinic_last_workdone_transfer");
        if (transferRaw) {
          const parsedTransfer = JSON.parse(transferRaw);
          if (parsedTransfer.discount && Number(parsedTransfer.discount) > 0) {
            setBillDiscount(Number(parsedTransfer.discount));
          }
        }
      } catch (e) {
        console.error("Billing discount buffer read error:", e);
      }

      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
        openGenerateBill(lockedId, Array.isArray(bills) ? bills.filter(Boolean) : []);
      } else {
        openGenerateBill("", Array.isArray(bills) ? bills.filter(Boolean) : []);
      }
    };
    const handlePatientChange = () => {
      const activeId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (activeId) {
        setSelectedPatientId(activeId);
      }
      if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
    };
    
    const handleCrossModuleSync = () => {
      try {
        const bRaw = localStorage.getItem(BILLS_STORAGE_KEY);
        if (bRaw) setBills(JSON.parse(bRaw));
        const rRaw = localStorage.getItem(RECEIPTS_STORAGE_KEY);
        if (rRaw) setReceipts(JSON.parse(rRaw));
      } catch (e) {
        console.error("Cross module sync error:", e);
      }
    };

    window.addEventListener("clinic_trigger_billing_modal", handleTrigger);
    window.addEventListener("clinic_active_patient_changed", handlePatientChange);
    window.addEventListener("clinic_bills_updated", handleCrossModuleSync);
    window.addEventListener("clinic_receipts_updated", handleCrossModuleSync);
    
    return () => {
      window.removeEventListener("clinic_trigger_billing_modal", handleTrigger);
      window.removeEventListener("clinic_active_patient_changed", handlePatientChange);
      window.removeEventListener("clinic_bills_updated", handleCrossModuleSync);
      window.removeEventListener("clinic_receipts_updated", handleCrossModuleSync);
    };
  }, [bills]);

  const activePatient = Array.isArray(patients)
    ? patients.find((p) => p && String(p.id) === String(selectedPatientId))
    : undefined;

  const handlePatientSelectChange = (patId: string) => {
    setSelectedPatientId(patId);
    setActivePatientId(patId);
    try { localStorage.setItem("clinic_active_patient_id", patId); } catch { }
    if (patId) {
      const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
      const patEps = safeEps.filter((e) => e && String(e.patientId) === String(patId));
      let activeEp = patEps.find((e) => e.status === "Active");
      if (!activeEp && patEps.length > 0) {
        activeEp = [...patEps].sort((a, b) => new Date(a?.startDate || 0).getTime() - new Date(b?.startDate || 0).getTime())[0];
      }
      const targetEpId = activeEp ? activeEp.id : null;
      setCurrentEpisodeId(targetEpId);
      if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(targetEpId);
      const safeBills = Array.isArray(bills) ? bills.filter(Boolean) : [];
      const existingBill = getActiveOrLatestBillForPatient(safeBills, patId, targetEpId);
      const patObj = patients.find((p) => String(p.id) === String(patId));
      if (existingBill) {
        loadExistingBillIntoForm(existingBill);
      } else {
        const lockedBillNo = (patObj as any)?.billNo || (patObj as any)?.bill_no || null;
        setEditingBillNo(lockedBillNo);
        setActiveBillId(lockedBillNo ? `bill_${patId}` : null);
        populateBillFormForPatient(patId, null, undefined, undefined, undefined, targetEpId);
      }
    } else {
      setSelectedPatientId("");
      setEditingBillNo(null);
      setActiveBillId(null);
      setCurrentEpisodeId(null);
      populateBillFormForPatient("", null);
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

  const treatmentsTotal = safeRoundCurrency(Array.isArray(treatmentRows)
    ? treatmentRows.reduce((sum, item) => sum + (Number(item?.charges) || 0), 0)
    : 0);
  const numConsultationFee = safeRoundCurrency(Number(consultationFee) || 0);
  const numIopaFee = safeRoundCurrency(Number(iopaFee) || 0);
  const grossServicesTotal = safeRoundCurrency(numConsultationFee + numIopaFee + treatmentsTotal);

  const numBillDiscount = safeRoundCurrency(Number(billDiscount) || 0);
  const isDiscountInvalid = numBillDiscount > grossServicesTotal;
  const totalAmount = safeRoundCurrency(Math.max(0, grossServicesTotal - numBillDiscount));
  
  const historicalPaidTotal = safeRoundCurrency(Array.isArray(historicalReceipts)
    ? historicalReceipts.reduce((sum, r) => sum + (Number(r?.amount) || 0), 0)
    : 0);
  
  const maxAllowablePayment = safeRoundCurrency(Math.max(0, totalAmount - historicalPaidTotal));
  const paymentTodayNum = safeRoundCurrency(Number(newPaymentAmount) || 0);
  const isOverpaymentAttempt = paymentTodayNum > maxAllowablePayment;
  const totalPaidAfterToday = safeRoundCurrency(historicalPaidTotal + paymentTodayNum);
  const outstandingBalanceAfterToday = safeRoundCurrency(Math.max(0, totalAmount - totalPaidAfterToday));

  const handleDiscountChange = (rawVal: string) => {
    if (rawVal === "") {
      setBillDiscount(0);
      return;
    }
    const val = Number(rawVal);
    if (val < 0) {
      alert("⚠️ सवलत / डिस्काउंट कधीही वजा (नकारात्मक) असू शकत नाही.");
      setBillDiscount(0);
      return;
    }
    if (val > grossServicesTotal) {
      alert(`🚨 अवैध डिस्काउंट अलर्ट!\n\nएकूण उपचारांचे शुल्क ₹${grossServicesTotal} आहे. डिस्काउंट या रकमेपेक्षा जास्त असू शकत नाही. रक्कम मर्यादित करण्यात आली आहे.`);
      setBillDiscount(grossServicesTotal);
      return;
    }
    setBillDiscount(val);
  };

  const handlePaymentAmountChange = (rawVal: string) => {
    if (rawVal === "") {
      setNewPaymentAmount("");
      return;
    }
    const val = Number(rawVal);
    if (val < 0) {
      alert("⚠️ भरलेली रक्कम कधीही नकारात्मक असू शकत नाही.");
      setNewPaymentAmount("");
      return;
    }
    if (val > maxAllowablePayment) {
      alert(`🚨 जास्त परतावा / अति-पेमेंट अलर्ट!\n\nया बिलावर जास्तीत जास्त ₹${maxAllowablePayment} शिल्लक बाकी आहे. आपण ₹${val} भरण्याचा प्रयत्न केला आहे.\nरक्कम आपोआप अचूक मर्यादित करण्यात आली आहे.`);
      setNewPaymentAmount(maxAllowablePayment);
      return;
    }
    setNewPaymentAmount(val);
  };

  const handleTogglePayFull = () => {
    if (isSplitMode) return;
    if (Number(newPaymentAmount) === maxAllowablePayment && maxAllowablePayment > 0) {
      setNewPaymentAmount("");
    } else {
      setNewPaymentAmount(maxAllowablePayment);
    }
  };

  const handleUpdateSplitField = (field: keyof SplitPaymentDetail, val: number) => {
    const otherSum = Object.entries(splitDetails).reduce((sum, [k, v]) => k === field ? sum : sum + Number(v), 0);
    let allowedVal = Number(val) || 0;
    
    if (otherSum + allowedVal > maxAllowablePayment) {
      allowedVal = Math.max(0, maxAllowablePayment - otherSum);
      alert(`🚨 सुरक्षा अलर्ट: तुम्ही बिलाच्या उर्वरित रकमेपेक्षा (₹${maxAllowablePayment}) जास्त रक्कम भरू शकत नाही. रक्कम आपोआप मर्यादित केली आहे.`);
    }
    
    const updated = { ...splitDetails, [field]: allowedVal };
    setSplitDetails(updated);
    setNewPaymentAmount(updated.cash + updated.upi + updated.card + updated.bank);
  };

  const dynamicUpiQrUrl = useMemo(() => {
    const amountToPay = paymentTodayNum > 0 ? paymentTodayNum : outstandingBalanceAfterToday;
    if (amountToPay <= 0) return "";
    const reg = activePatient?.registrationId || "DENTAL";
    const billRef = editingBillNo || "BILL";
    const upiString = `upi://pay?pa=${CLINIC_UPI_ID}&pn=${encodeURIComponent(CLINIC_NAME_UPI)}&am=${amountToPay}&cu=INR&tn=${encodeURIComponent(`${reg}-${billRef}`)}`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiString)}`;
  }, [paymentTodayNum, outstandingBalanceAfterToday, activePatient, editingBillNo]);

  const openFastCollectDrawer = (bill: BillRecord) => {
    const episodeReceipts = Array.isArray(receipts)
      ? receipts.filter(
        (r) => r && String(r.patientId || r.patient_id) === String(bill.patientId) &&
          (r.billNo === bill.billNo || (r as any).bill_no === bill.billNo || !r.billNo)
      )
      : [];
    const totalActuallyPaid =
      episodeReceipts.length > 0
        ? episodeReceipts.reduce((sum, r) => sum + (Number(r?.amount) || 0), 0)
        : Number(bill.paidAmount || (bill as any).paid_amount || 0);
    const billTot = Number(bill.totalAmount || (bill as any).total_amount || 0);
    const currentBalance = Math.max(0, billTot - totalActuallyPaid);
    if (currentBalance <= 0) {
      alert("This bill is already fully settled. Nil dues pending!");
      return;
    }
    const dNow = new Date();
    const localIsoToday = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, "0")}-${String(dNow.getDate()).padStart(2, "0")}`;
    const pendingInst = Array.isArray(bill.installments)
      ? bill.installments.find((inst) => inst.status === "Pending" && Number(inst.amount) > 0)
      : null;
    const defaultCollectAmt = pendingInst ? Math.min(currentBalance, Number(pendingInst.amount)) : currentBalance;
    setFastCollectBill(bill);
    setFastCollectAmount(defaultCollectAmt);
    setFastCollectMode("UPI");
    setFastCollectDate(localIsoToday);
  };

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
          (r.billNo === fastCollectBill.billNo || (r as any).bill_no === fastCollectBill.billNo || !r.billNo)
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
      // 🛡️ SQA RACE CONDITION FIX: Verify live cloud balance BEFORE generating or saving any receipt
      const { data: liveBill } = await supabase.from("bills").select("paid_amount, total_amount").eq("id", fastCollectBill.id).maybeSingle();
      const actualPriorPaid = liveBill ? Number(liveBill.paid_amount || 0) : priorPaid;
      const actualBillTot = liveBill ? Number(liveBill.total_amount || 0) : billTot;
      const liveMaxDue = Math.max(0, safeRoundCurrency(actualBillTot - actualPriorPaid));
      if (collectNum > liveMaxDue) {
        alert(`दुसऱ्या डिव्हाइसवरून पेमेंट आधीच अपडेट झाले आहे! सध्याची शिल्लक बाकी फक्त ₹${liveMaxDue} आहे.`);
        setFastCollectAmount(liveMaxDue);
        setIsSaving(false);
        return;
      }

      const actualBillNo = fastCollectBill.billNo || (fastCollectBill as any).bill_no;
      const safeReceipts = Array.isArray(receipts) ? [...receipts.filter(Boolean)] : [];
      const newRecNo = generateReceiptNo();
      const safeIsoCollectDate = fastCollectDate && fastCollectDate.includes("/")
        ? fastCollectDate.split("/").reverse().join("-")
        : (fastCollectDate || getClinicLocalDate());

      const newReceipt = {
        id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        receiptNo: newRecNo,
        billNo: actualBillNo,
        episodeId: fastCollectBill.episodeId || undefined,
        patientId: fastCollectBill.patientId,
        patientName: fastCollectBill.patientName || "Patient",
        registrationId: fastCollectBill.registrationId || "",
        date: safeIsoCollectDate,
        amount: collectNum,
        modeOfPayment: fastCollectMode,
        paymentMode: fastCollectMode,
      };
      const updatedReceipts = [newReceipt, ...safeReceipts];
      setReceipts(updatedReceipts);
      localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceipts));

      const fastRecPayload = {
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
      };
      try {
        const { error: recErr } = await supabase.from("receipts").upsert(fastRecPayload);
        if (recErr) throw recErr;
      } catch {
        const qRaw = localStorage.getItem("clinic_pending_sync_queue");
        const queue = qRaw ? JSON.parse(qRaw) : [];
        queue.push({ id: `q_${Date.now()}`, table: "receipts", payload: fastRecPayload, timestamp: Date.now() });
        localStorage.setItem("clinic_pending_sync_queue", JSON.stringify(queue));
      }
      const newPaidTotal = safeRoundCurrency(actualPriorPaid + collectNum);
      const newBalDue = Math.max(0, safeRoundCurrency(actualBillTot - newPaidTotal));

      let updatedInstallmentsForFastBill = Array.isArray(fastCollectBill.installments) ? [...fastCollectBill.installments] : [];
      if (updatedInstallmentsForFastBill.length > 0) {
        let runningSum = 0;
        let matchedOne = false;
        updatedInstallmentsForFastBill = updatedInstallmentsForFastBill.map((inst) => {
          runningSum += Number(inst.amount) || 0;
          if (inst.status !== "Paid") {
            if (newPaidTotal >= runningSum) {
              matchedOne = true;
              return { ...inst, status: "Paid" as const, receiptNo: newReceipt.receiptNo, paidDate: newReceipt.date, paymentMode: fastCollectMode };
            }
            if (!matchedOne && Number(inst.amount) === collectNum) {
              matchedOne = true;
              return { ...inst, status: "Paid" as const, receiptNo: newReceipt.receiptNo, paidDate: newReceipt.date, paymentMode: fastCollectMode };
            }
          }
          return inst;
        });
      }

      const updatedFastReceipts = [
        ...(Array.isArray(fastCollectBill.receipts) ? fastCollectBill.receipts.filter(Boolean) : []),
        newReceipt,
      ];

      const updatedBills = bills.map((b) => {
        if (b.id === fastCollectBill.id || (b.billNo || (b as any).bill_no) === actualBillNo) {
          return {
            ...b,
            paidAmount: newPaidTotal,
            balanceDue: newBalDue,
            status: (newBalDue === 0 ? "Paid" : "Partial") as any,
            receipts: updatedFastReceipts,
            installments: updatedInstallmentsForFastBill,
          };
        }
        return b;
      });
      setBills(updatedBills);
      localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills));
      const fastBillPatch = {
        paid_amount: newPaidTotal,
        balance_due: newBalDue,
        outstanding_balance: newBalDue,
        status: newBalDue === 0 ? "Paid" : "Partial",
        receipts: updatedFastReceipts,
        installments: updatedInstallmentsForFastBill,
      };
      try {
        const { error: fbErr } = await supabase.from("bills").update(fastBillPatch).eq("id", fastCollectBill.id);
        if (fbErr) throw fbErr;
      } catch {
        const qRaw = localStorage.getItem("clinic_pending_sync_queue");
        const queue = qRaw ? JSON.parse(qRaw) : [];
        queue.push({ id: `q_${Date.now()}_fb`, table: "bills", payload: { id: fastCollectBill.id, bill_no: actualBillNo, patient_id: fastCollectBill.patientId, ...fastBillPatch }, timestamp: Date.now() });
        localStorage.setItem("clinic_pending_sync_queue", JSON.stringify(queue));
      }

      const activePat = patients.find(p => String(p.id) === String(fastCollectBill.patientId));
      if (activePat) {
        const patAllBills = updatedBills.filter(b => String(b.patientId) === String(activePat.id));
        const exactTotalCharges = safeRoundCurrency(patAllBills.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0));
        const exactTotalPaid = safeRoundCurrency(patAllBills.reduce((sum, b) => sum + (Number(b.paidAmount) || 0), 0));
        const safeOutstanding = safeRoundCurrency(Math.max(0, exactTotalCharges - exactTotalPaid));

        const mergedPat: Patient = {
          ...activePat,
          totalCharges: exactTotalCharges,
          totalPaid: exactTotalPaid,
          outstandingBalance: safeOutstanding
        };
        
        const updatedPts = patients.map(p => String(p.id) === String(mergedPat.id) ? mergedPat : p);
        setPatients(updatedPts);
        try { localStorage.setItem("clinic_patients_data", JSON.stringify(updatedPts)); } catch {}
        
        try {
          await supabase.from("patients").update({
            total_charges: exactTotalCharges,
            total_paid: exactTotalPaid,
            outstanding_balance: safeOutstanding
          }).eq("id", mergedPat.id);
        } catch {}
        
        window.dispatchEvent(new Event("clinic_active_patient_changed"));
      }

      // 🌟 AUTO-SYNC INSTALLMENTS IN TREATMENT PLAN ON FAST COLLECT
      try {
        const rawPlans = localStorage.getItem(TREATMENT_PLANS_KEY);
        if (rawPlans) {
          const allPlans: any[] = JSON.parse(rawPlans);
          let plansChanged = false;
          const updatedPlans = allPlans.map((tp) => {
            if (String(tp.patientId || tp.patient_id) === String(fastCollectBill.patientId) && Array.isArray(tp.installments) && tp.installments.length > 0) {
              let runningSum = 0;
              const newInst = tp.installments.map((inst: any) => {
                runningSum += Number(inst.amount) || 0;
                if (inst.status !== "Paid" && (newPaidTotal >= runningSum || Number(inst.amount) === collectNum)) {
                  plansChanged = true;
                  return { ...inst, status: "Paid", receiptNo: newReceipt.receiptNo, paidDate: newReceipt.date, paymentMode: fastCollectMode };
                }
                return inst;
              });
              if (plansChanged) {
                supabase.from("treatment_plans").update({ installments: newInst }).eq("id", tp.id).then();
                return { ...tp, installments: newInst };
              }
            }
            return tp;
          });
          if (plansChanged) {
            setTreatmentPlans(updatedPlans);
            localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(updatedPlans));
          }
        }
      } catch (e) {}

      setFastCollectBill(null);
      syncCentralWhatsAppDispatch(fastCollectBill.patientId, newBalDue === 0 ? "cleared_receipt" : "due_reminder");

      window.dispatchEvent(new Event("clinic_receipts_updated"));
      window.dispatchEvent(new Event("clinic_bills_updated"));
      window.dispatchEvent(new Event("clinic_expenses_changed"));
      window.dispatchEvent(new Event("storage"));
    } catch (e) {
      console.error(e);
      alert("Failed to process payment.");
    } finally {
      setIsSaving(false);
    }
  };

  const sendInvoiceWhatsApp = (bill: BillRecord) => {
    if (!bill) return;
    const safePatients = Array.isArray(patients) ? patients.filter(Boolean) : [];
    const pat = safePatients.find(
      (p) => String(p.id) === String(bill.patientId) || 
             (bill.registrationId && String(p.registrationId) === String(bill.registrationId))
    );

    const actualDue = Number(bill.balanceDue ?? (bill as any).outstanding_balance ?? 0);
    const cleanPhone = (pat?.mobile || (bill as any).mobile || "").replace(/\D/g, "");
    const patName = pat?.name || bill.patientName || "Patient";
    const regId = pat?.registrationId || bill.registrationId || "—";
    const billNum = bill.billNo || (bill as any).bill_no || "—";
    const dateStr = bill.date || new Date().toLocaleDateString("en-IN");
    const isSettled = actualDue <= 0;

    const itemsList = Array.isArray(bill.items) && bill.items.length > 0
      ? bill.items.filter(Boolean).map((it: any) => `  • ${it.treatmentName || it.treatment}${it.phase && it.phase !== "Full Package" ? ` [${it.phase}]` : ""}: ₹${it.cost || it.charges}`).join("\n") + "\n"
      : "";
    const iopaString = bill.iopaFee ? `• IOPA Radiographs: ₹${bill.iopaFee}\n` : "";

    const safeBillToken = bill.id; // 🛡️ SQA IDOR FIX: Enforce unguessable UUID token
    const liveBillUrl = `https://dr-ghule-dental-care.vercel.app/view-bill/${encodeURIComponent(safeBillToken)}`;

    let message = "";
    if (isSettled) {
      message = `*Dr. Ghule Dental Care & Root Canal Centre*\n*OFFICIAL DENTAL TREATMENT RECEIPT*\nDate: ${dateStr} · Receipt/Bill: ${billNum}\n---------------------------------------\n👤 *Patient:* ${patName} (Reg ID: ${regId})\n\n*SERVICES RENDERED:*\n- Consultation & Oral Exam: ₹${bill.consultationFee ?? 200}\n${iopaString}${itemsList}---------------------------------------\n💵 *Total Billed Value:* ₹${bill.totalAmount || 0}\n✅ *Amount Paid (Settled):* ₹${bill.paidAmount || 0}\n🎉 *Balance Due:* ₹0 (Fully Settled)\n---------------------------------------\n📄 *अधिकृत डिजिटल बिल / पावती डाउनलोड करण्यासाठी लिंक:*\n${liveBillUrl}\n\n_Exempted from GST under Healthcare Services (SAC 999312)._\n📍 Tathagat Chowk, Ambajogai · 📞 +91 90678 01333`;
    } else {
      const upiLink = `upi://pay?pa=${encodeURIComponent(CLINIC_UPI_ID)}&pn=${encodeURIComponent(CLINIC_NAME_UPI)}&am=${actualDue}&cu=INR&tn=${encodeURIComponent(`${regId}-${billNum}`)}`;
      message = `*Dr. Ghule Dental Care & Root Canal Centre*\n*TREATMENT BILL & PAYMENT INVOICE*\nDate: ${dateStr} · Bill No: ${billNum}\n---------------------------------------\n👤 *Patient:* ${patName} (Reg ID: ${regId})\n\n*TREATMENTS / VISITS:*\n- Consultation: ₹${bill.consultationFee ?? 200}\n${iopaString}${itemsList}---------------------------------------\n💵 *Total Treatment Cost:* ₹${bill.totalAmount || 0}\n💳 *Amount Received to Date:* ₹${bill.paidAmount || 0}\n⏳ *Outstanding Balance:* ₹${actualDue}\n---------------------------------------\n📄 *अधिकृत डिजिटल बिल पाहण्यासाठी / PDF डाउनलोड करा:*\n${liveBillUrl}\n\n📲 *Pay Instantly via UPI / GPay / PhonePe:*\n${upiLink}\n(UPI ID: ${CLINIC_UPI_ID})\n\n_Thank you for choosing Dr. Ghule Dental Care!_\n📍 Tathagat Chowk, Ambajogai · 📞 +91 90678 01333`;
    }

    const targetPatientId = bill.patientId || pat?.id;
    if (targetPatientId) {
      syncCentralWhatsAppDispatch(targetPatientId, isSettled ? "cleared_receipt" : "due_reminder");
    }
    if (bill.billNo) {
      recordWhatsAppDispatch(bill.billNo);
    }

    const waUrl = cleanPhone.length === 10
      ? `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleSaveBill = async (action: "save" | "print" | "whatsapp" = "save") => {
    if (isSaving || !selectedPatientId) return;
    if (paymentTodayNum > maxAllowablePayment) {
      alert(`Overpayment Blocked: You are attempting to collect ₹${paymentTodayNum}, but maximum balance is only ₹${maxAllowablePayment}.`);
      return;
    }
    setIsSaving(true);
    try {
      const patId = selectedPatientId;
      const pat = Array.isArray(patients) ? patients.find((p) => p && String(p.id) === String(patId)) : undefined;
      if (patId && pat) {
        const safeBillsArray = Array.isArray(bills) ? bills.filter(Boolean) : [];
        const patientExistingBill = safeBillsArray.find((b) => {
          if (editingBillNo && String(b.billNo || (b as any).bill_no) === String(editingBillNo)) return true;
          if (activeBillId && String(b.id) === String(activeBillId)) return true;
          if (currentEpisodeId) {
            return String(b.patientId || (b as any).patient_id) === String(patId) &&
              String(b.episodeId || (b as any).episode_id || "") === String(currentEpisodeId);
          }
          return false;
        });
        const actualBillNo = editingBillNo || patientExistingBill?.billNo || (patientExistingBill as any)?.bill_no || generateBillNo();
        
        let finalBillId = activeBillId || patientExistingBill?.id;
        if (editingBillNo) {
          const match = safeBillsArray.find((b) => String(b.billNo || (b as any).bill_no) === editingBillNo);
          if (match && match.id) finalBillId = match.id;
        }
        if (!finalBillId) {
          finalBillId = currentEpisodeId ? `bill_${currentEpisodeId}` : `bill_${patId}_${Date.now()}`;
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

            const baseRecNo = generateReceiptNo();
            const parts = baseRecNo.split("-");
            const currentNum = parseInt(parts[parts.length - 1], 10) || 1;
            const prefix = parts.slice(0, -1).join("-");

            splitModes.forEach((s, index) => {
              const uniqueSequentialRecNo = `${prefix}-${String(currentNum + index).padStart(4, "0")}`;
              
              const normalizedPayDate = newPaymentDate && newPaymentDate.includes("/")
                ? newPaymentDate.split("/").reverse().join("-")
                : (newPaymentDate || getClinicLocalDate());

              const newReceipt = {
                id: `rec_${Date.now()}_${index}_${Math.random().toString(36).substring(2, 7)}`,
                receiptNo: uniqueSequentialRecNo,
                billNo: actualBillNo,
                episodeId: currentEpisodeId || undefined,
                patientId: patId,
                patientName: pat.name || "Patient",
                registrationId: pat.registrationId || "",
                date: normalizedPayDate,
                amount: s.amt,
                modeOfPayment: s.mode,
                notes: billPaymentNotes.trim() || undefined,
              };
              updatedReceiptsList = [newReceipt, ...updatedReceiptsList];
              newlyAddedReceiptsToCloud.push(newReceipt);
            });
          } else {
            const normalizedPayDate = newPaymentDate && newPaymentDate.includes("/")
              ? newPaymentDate.split("/").reverse().join("-")
              : (newPaymentDate || getClinicLocalDate());
            const newRecNo = generateReceiptNo();
            const newReceipt = {
              id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              receiptNo: newRecNo,
              billNo: actualBillNo,
              episodeId: currentEpisodeId || undefined,
              patientId: patId,
              patientName: pat.name || "Patient",
              registrationId: pat.registrationId || "",
              date: normalizedPayDate,
              amount: paymentTodayNum,
              modeOfPayment: singlePaymentMode,
              paymentMode: singlePaymentMode,
              notes: billPaymentNotes.trim() || undefined,
            };
            updatedReceiptsList = [newReceipt, ...updatedReceiptsList];
            newlyAddedReceiptsToCloud.push(newReceipt);
          }
          setNewPaymentAmount("");
          setIsSplitMode(false);
          setShowUpiQr(false);
          setBillPaymentNotes("");
          setSplitDetails({ cash: 0, upi: 0, card: 0, bank: 0 });
        }

        setReceipts(updatedReceiptsList);
        try { localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceiptsList)); } catch { }

        if (newlyAddedReceiptsToCloud.length > 0) {
          for (const nr of newlyAddedReceiptsToCloud) {
            const rPayload = {
              id: nr.id,
              receipt_no: nr.receiptNo,
              bill_no: nr.billNo,
              episode_id: currentEpisodeId || null,
              patient_id: nr.patientId,
              patient_name: nr.patientName,
              registration_id: nr.registrationId,
              date: nr.date,
              amount: nr.amount,
              mode_of_payment: nr.modeOfPayment,
            };
            try {
              const { error: rErr } = await supabase.from("receipts").upsert(rPayload);
              if (rErr) throw rErr;
            } catch {
              const qRaw = localStorage.getItem("clinic_pending_sync_queue");
              const queue = qRaw ? JSON.parse(qRaw) : [];
              queue.push({ id: `q_${Date.now()}_${nr.id}`, table: "receipts", payload: rPayload, timestamp: Date.now() });
              localStorage.setItem("clinic_pending_sync_queue", JSON.stringify(queue));
            }
          }
        }

        const episodeReceipts = updatedReceiptsList.filter(
          (r) => {
            if (!r || String(r.patientId || r.patient_id) !== String(patId)) return false;
            const rBNo = String(r.billNo || (r as any).bill_no || "");
            const rEp = String(r.episodeId || (r as any).episode_id || "");
            if (rBNo) return rBNo === String(actualBillNo);
            if (historicalReceipts.some(hr => hr.id === r.id)) return true;
            return !currentEpisodeId || !rEp || rEp === String(currentEpisodeId);
          }
        ).map(r => ({ ...r, billNo: actualBillNo, episodeId: currentEpisodeId || r.episodeId }));
        
        updatedReceiptsList = updatedReceiptsList.map(r => episodeReceipts.find(er => er.id === r.id) || r);
        setReceipts(updatedReceiptsList);
        try { localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceiptsList)); } catch { }
        
        const updatedEpisodePaid = safeRoundCurrency(episodeReceipts.reduce((s, r) => s + (Number(r?.amount) || 0), 0));
        const updatedBalanceDue = safeRoundCurrency(Math.max(0, totalAmount - updatedEpisodePaid));

        // 🌟 UPDATE INSTALLMENTS WITH GENERATED RECEIPT NO
        let syncedInstallments = [...billInstallments];
        if (syncedInstallments.length > 0 && paymentTodayNum > 0 && newlyAddedReceiptsToCloud.length > 0) {
          const latestRec = newlyAddedReceiptsToCloud[0];
          let runningSum = 0;
          let matchedTarget = false;
          syncedInstallments = syncedInstallments.map((inst) => {
            runningSum += Number(inst.amount) || 0;
            if (inst.status !== "Paid") {
              if (activeInstallmentIdBeingPaid && inst.id === activeInstallmentIdBeingPaid) {
                matchedTarget = true;
                return { ...inst, status: "Paid" as const, receiptNo: latestRec.receiptNo, paidDate: latestRec.date, paymentMode: latestRec.modeOfPayment };
              }
              if (updatedEpisodePaid >= runningSum) {
                matchedTarget = true;
                return { ...inst, status: "Paid" as const, receiptNo: latestRec.receiptNo, paidDate: latestRec.date, paymentMode: latestRec.modeOfPayment };
              }
              if (!matchedTarget && !activeInstallmentIdBeingPaid && Number(inst.amount) === paymentTodayNum) {
                matchedTarget = true;
                return { ...inst, status: "Paid" as const, receiptNo: latestRec.receiptNo, paidDate: latestRec.date, paymentMode: latestRec.modeOfPayment };
              }
            }
            return inst;
          });
          setBillInstallments(syncedInstallments);
          setActiveInstallmentIdBeingPaid(null);
        }

        const billRecord: BillRecord = {
          id: finalBillId as string,
          episodeId: currentEpisodeId || undefined,
          billNo: actualBillNo as string,
          patientId: patId,
          patientName: pat.name || "Patient",
          registrationId: pat.registrationId || "",
          date: editingBillNo ? (safeBillsArray.find((b) => b.id === finalBillId)?.date || getClinicLocalDate()) : getClinicLocalDate(),
          consultationFee: numConsultationFee,
          iopaFee: numIopaFee,
          treatmentsTotal,
          discount: numBillDiscount,
          totalAmount,
          finalAmount: totalAmount,
          paidAmount: updatedEpisodePaid,
          balanceDue: updatedBalanceDue,
          status: (updatedBalanceDue === 0 ? "Paid" : updatedEpisodePaid > 0 ? "Partial" : "Unpaid") as any,
          items: treatmentRows.map((vr) => ({
            id: vr.id,
            treatmentName: vr.treatment,
            phase: vr.phase || "Full Package",
            cost: vr.charges,
            qty: 1,
          })),
          receipts: episodeReceipts,
          installments: syncedInstallments,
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
        try { localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills)); } catch { }

        const billCloudPayload = {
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
          receipts: episodeReceipts,
          installments: syncedInstallments,
        };
        try {
          const { error: billCloudErr } = await supabase.from("bills").upsert(billCloudPayload);
          if (billCloudErr) throw billCloudErr;
        } catch (billErr) {
          console.error("Bill save queued offline:", billErr);
          const qRaw = localStorage.getItem("clinic_pending_sync_queue");
          const queue = qRaw ? JSON.parse(qRaw) : [];
          queue.push({ id: `q_${Date.now()}_${billRecord.id}`, table: "bills", payload: billCloudPayload, timestamp: Date.now() });
          localStorage.setItem("clinic_pending_sync_queue", JSON.stringify(queue));
        }

        const patAllBills = updatedBills.filter((b) => String(b.patientId) === String(patId));
        const aggTotalCharges = safeRoundCurrency(patAllBills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0));
        const aggTotalPaid = safeRoundCurrency(patAllBills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0));
        const aggBalanceDue = safeRoundCurrency(Math.max(0, aggTotalCharges - aggTotalPaid));

        const updatedPatients = patients.map((p) => {
          if (String(p.id) === String(patId)) {
            const patUpdated: Patient = {
              ...p,
              treatmentCharges: treatmentsTotal,
              totalCharges: aggTotalCharges,
              totalPaid: aggTotalPaid,
              outstandingBalance: aggBalanceDue,
            };
            supabase.from("patients").update({
              treatment_charges: treatmentsTotal,
              total_charges: aggTotalCharges,
              total_paid: aggTotalPaid,
              outstanding_balance: aggBalanceDue,
            }).eq("id", patId).then();
            return patUpdated;
          }
          return p;
        });
        setPatients(updatedPatients);
        try { 
          localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatients)); 
          window.dispatchEvent(new Event("clinic_active_patient_changed"));
        } catch { }

        // 🌟 AUTO-SYNC INSTALLMENTS IN TREATMENT PLAN WHEN BILL / RECEIPT IS SAVED
        if (paymentTodayNum > 0 && newlyAddedReceiptsToCloud.length > 0) {
          try {
            const latestRec = newlyAddedReceiptsToCloud[0];
            const rawPlans = localStorage.getItem(TREATMENT_PLANS_KEY);
            if (rawPlans) {
              const allPlans: any[] = JSON.parse(rawPlans);
              let plansChanged = false;
              const updatedPlans = allPlans.map((tp) => {
                if (String(tp.patientId || tp.patient_id) === String(patId) && Array.isArray(tp.installments) && tp.installments.length > 0) {
                  let runningSum = 0;
                  let matchedSingle = false;
                  const newInst = tp.installments.map((inst: any) => {
                    runningSum += Number(inst.amount) || 0;
                    if (inst.status !== "Paid" && (updatedEpisodePaid >= runningSum || (!matchedSingle && Number(inst.amount) === paymentTodayNum))) {
                      matchedSingle = true;
                      plansChanged = true;
                      return { ...inst, status: "Paid", receiptNo: latestRec.receiptNo, paidDate: latestRec.date, paymentMode: latestRec.modeOfPayment };
                    }
                    return inst;
                  });
                  if (plansChanged) {
                    supabase.from("treatment_plans").update({ installments: newInst }).eq("id", tp.id).then();
                    return { ...tp, installments: newInst };
                  }
                }
                return tp;
              });
              if (plansChanged) {
                setTreatmentPlans(updatedPlans);
                localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(updatedPlans));
              }
            }
          } catch (e) {}
        }

        try {
          localStorage.removeItem("clinic_last_workdone_transfer"); 
        } catch (e) {}

        setActivePatientId(patId);
        closeBillModal();
        
        if (action === "whatsapp") {
          syncCentralWhatsAppDispatch(patId, updatedBalanceDue === 0 ? "cleared_receipt" : "due_reminder");
          sendInvoiceWhatsApp(billRecord);
        } else if (action === "print") {
          setViewingBill(billRecord);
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
    const activeAdminPassword =
      localStorage.getItem("clinic_admin_password") || "ADMIN123";
    if (adminPassword !== activeAdminPassword) {
      setPasswordError(true);
      return;
    }
    if (deleteBillNo) {
      const safeBillsArray = Array.isArray(bills) ? bills.filter(Boolean) : [];
      const updatedBills = safeBillsArray.filter(
        (b) => b && String(b.billNo || (b as any).bill_no) !== deleteBillNo
      );
      setBills(updatedBills);
      try { localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills)); } catch { }
      const safeReceiptsArray = Array.isArray(receipts) ? receipts.filter(Boolean) : [];
      const updatedReceipts = safeReceiptsArray.filter(
        (r) => r && String(r.billNo || (r as any).bill_no) !== deleteBillNo
      );
      setReceipts(updatedReceipts);
      try { localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceipts)); } catch { }
      try {
        await supabase.from("bills").delete().eq("bill_no", deleteBillNo);
        await supabase.from("receipts").delete().eq("bill_no", deleteBillNo);
      } catch (e) {
        console.error("Supabase bill delete error:", e);
      }
      setDeleteBillNo(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const pendingCount = useMemo(() => {
    return bills.filter((b) => Number(b.balanceDue ?? (b as any).outstanding_balance ?? 0) > 0).length;
  }, [bills]);
  const settledCount = useMemo(() => {
    return bills.filter((b) => Number(b.balanceDue ?? (b as any).outstanding_balance ?? 0) === 0).length;
  }, [bills]);
  const todayCount = useMemo(() => {
    const d = new Date();
    const todayIsoStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const todayLocaleStr = d.toLocaleDateString("en-IN");
    return bills.filter((b) => b && (b.date === todayIsoStr || b.date === todayLocaleStr)).length;
  }, [bills]);

  const safeFilteredBills = useMemo(() => {
    const safeBills = Array.isArray(bills) ? bills.filter(Boolean) : [];
    const d = new Date();
    const todayIsoStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const todayLocaleStr = d.toLocaleDateString("en-IN");
    return safeBills.filter((b) => {
      if (!b) return false;
      const pat = Array.isArray(patients)
        ? patients.find((p) => p && String(p.id) === String(b.patientId))
        : undefined;
      const due = Number(b.balanceDue ?? (b as any).outstanding_balance ?? 0);
      if (statusFilter === "pending" && due <= 0) return false;
      if (statusFilter === "settled" && due > 0) return false;
      if (statusFilter === "today" && b.date !== todayIsoStr && b.date !== todayLocaleStr) return false;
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

  const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
  const activeEp = selectedPatientId ? safeEps.find((e) => e?.id === currentEpisodeId) : null;
  const isHistoricalReadOnly = Boolean(selectedPatientId && activeEp?.status === "Closed");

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
            <Receipt className="size-3.5" />
            <span>+ Collect Payment</span>
          </button>
        </div>
      </div>

      {/* 2. QUICK ONE-CLICK STATUS CHIPS */}
      <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 ${statusFilter === "all"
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
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 ${statusFilter === "pending"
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
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 ${statusFilter === "settled"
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
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 ${statusFilter === "today"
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
          placeholder="Search bills by Patient Name, Registration ID, Case ID, or Bill No..."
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

      {/* 4. MASTER LEDGER TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs mobile-card-table">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-3.5 py-3.5 w-12 text-center">#</th>
                <th className="px-5 py-3.5 min-w-[200px]">Patient Profile</th>
                <th className="px-4 py-3.5 min-w-[200px]">Episode Summary</th>
                <th className="px-3 py-3.5 w-32 whitespace-nowrap">Bill No</th>
                <th className="px-4 py-3.5 text-right w-24">Total Cost</th>
                <th className="px-4 py-3.5 text-right w-24">Paid</th>
                <th className="px-4 py-3.5 text-right w-24">Balance Due</th>
                <th className="px-4 py-3.5 text-center w-20">Status</th>
                <th className="px-5 py-3.5 text-right min-w-[210px]">Actions</th>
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
                        (r.billNo === bill.billNo || (r as any).bill_no === bill.billNo || !r.billNo)
                    )
                    : [];
                  const totalActuallyPaid =
                    episodeReceipts.length > 0
                      ? episodeReceipts.reduce((sum, r) => sum + (Number(r?.amount) || 0), 0)
                      : Number(bill.paidAmount || (bill as any).paid_amount || 0);
                  const billTot = Number(bill.totalAmount || (bill as any).total_amount || 0);
                  const currentBalance = Math.max(0, billTot - totalActuallyPaid);

                  const episodeSummary = Array.isArray(bill.items) && bill.items.length > 0
                    ? bill.items.map((i: any) => `${i.treatmentName || i.treatment || "Procedure"}${i.phase && i.phase !== "Full Package" ? ` (${i.phase})` : ""}`).join(", ")
                    : "Consultation & Imaging";

                  return (
                    <tr
                      key={bill.id || bill.billNo || (bill as any).bill_no || `bill_key_${index}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td data-label="#" className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">
                        {index + 1}
                      </td>
                      <td data-label="Patient Profile" className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <div className="font-extrabold text-slate-900 text-sm leading-tight">
                            {pat?.name || bill.patientName || "Unknown Patient"}
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium">
                            {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                          </div>
                          {pat?.mobile && (
                            <div className="text-[10px] font-mono text-slate-600 flex items-center gap-1 font-semibold">
                              <Phone className="size-3 text-slate-400" />
                              {pat.mobile}
                            </div>
                          )}
                          <div className="pt-0.5">
                            <span className="inline-block bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded-md border border-blue-100 text-[10px] font-mono">
                              ID: {pat?.registrationId || bill.registrationId || "—"}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 font-semibold pt-0.5">
                            📅 Date of Bill: <span className="text-slate-900 font-bold">{bill.date}</span>
                          </div>
                          {bill.episodeId && (
                            <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[170px] truncate" title={bill.episodeId}>
                              Case: {bill.episodeId.startsWith("ep_") || bill.episodeId.includes("-") ? "1st Visit - Consultation" : bill.episodeId}
                            </div>
                          )}
                        </div>
                      </td>
                      <td data-label="Episode Summary" className="px-4 py-3.5 text-[11px] font-medium text-slate-700 max-w-xs truncate" title={episodeSummary}>
                        {episodeSummary}
                      </td>
                      <td data-label="Bill No" className="px-3 py-3.5 font-mono text-[11px] font-bold text-blue-700 whitespace-nowrap">
                        <span className="bg-blue-50 px-2 py-0.5 rounded border border-blue-100 block w-fit">
                          {bill.billNo || (bill as any).bill_no}
                        </span>
                      </td>
                      <td data-label="Total Cost" className="px-4 py-3.5 font-mono text-right font-semibold text-slate-800 tabular-nums">₹{billTot}</td>
                      <td data-label="Paid" className="px-4 py-3.5 font-mono text-right font-bold text-emerald-700 tabular-nums">
                        ₹{totalActuallyPaid}
                      </td>
                      <td data-label="Balance Due" className="px-4 py-3.5 font-mono text-right font-bold tabular-nums">
                        {currentBalance > 0 ? (
                          <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-100">
                            ₹{currentBalance}
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-extrabold">₹0</span>
                        )}
                      </td>
                      <td data-label="Status" className="px-4 py-3.5 text-center whitespace-nowrap">
                        {currentBalance > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-md font-bold whitespace-nowrap">
                            Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center gap-1 text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-md font-bold whitespace-nowrap">
                            Paid ✓
                          </span>
                        )}
                      </td>
                      <td data-label="Actions" className="px-3 py-2 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <div className="flex flex-col gap-1 items-end">
                            <button
                              type="button"
                              onClick={() => setHistoryModalBill(bill)}
                              title="View Date-wise Payment Receipts History"
                              className="px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 cursor-pointer transition text-[9.5px] font-bold flex items-center gap-1 shadow-2xs whitespace-nowrap"
                            >
                              <History className="size-3 text-indigo-600" />
                              <span>History</span>
                            </button>
                            {currentBalance > 0 && (
                              <button
                                type="button"
                                onClick={() => openFastCollectDrawer(bill)}
                                title={`Instant Collect Remaining Due: ₹${currentBalance}`}
                                className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[9.5px] font-black shadow-2xs transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <HandCoins className="size-3" />
                                <span>Pay ₹{currentBalance}</span>
                              </button>
                            )}
                          </div>

                          <ActionSuiteButtons
                            onView={() => {
                              setViewingBill({
                                ...bill,
                                paidAmount: totalActuallyPaid,
                                balanceDue: currentBalance,
                                receipts: (episodeReceipts && episodeReceipts.length > 0) ? episodeReceipts : (bill.receipts || []),
                              } as any);
                            }}
                            onEdit={() => loadExistingBillIntoForm(bill)}
                            onPrint={() => {
                              setViewingBill({
                                ...bill,
                                paidAmount: totalActuallyPaid,
                                balanceDue: currentBalance,
                                receipts: (episodeReceipts && episodeReceipts.length > 0) ? episodeReceipts : (bill.receipts || []),
                              } as any);
                              setTimeout(() => window.print(), 200);
                            }}
                            onShare={() => {
                              sendInvoiceWhatsApp(bill);
                            }}
                            onDelete={!isReceptionist ? async () => {
                              const targetBNo = bill.billNo || (bill as any).bill_no;
                              const safeBillsArray = Array.isArray(bills) ? bills.filter(Boolean) : [];
                              const updatedBills = safeBillsArray.filter(
                                (b) => b && String(b.billNo || (b as any).bill_no) !== String(targetBNo)
                              );
                              setBills(updatedBills);
                              try { localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills)); } catch {}

                              const safeReceiptsArray = Array.isArray(receipts) ? receipts.filter(Boolean) : [];
                              const updatedReceipts = safeReceiptsArray.filter(
                                (r) => r && String(r.billNo || (r as any).bill_no) !== String(targetBNo)
                              );
                              setReceipts(updatedReceipts);
                              try { localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceipts)); } catch {}

                              try {
                                // 🛡️ SQA DB INTEGRITY FIX: Delete child receipts before parent bill to prevent Foreign Key violation crashes
                                await supabase.from("receipts").delete().eq("bill_no", targetBNo);
                                await supabase.from("bills").delete().eq("bill_no", targetBNo);
                              } catch (e) {
                                console.error("Supabase bill delete error:", e);
                              }

                              if (bill.patientId) {
                                const patBills = updatedBills.filter((b) => String(b.patientId) === String(bill.patientId));
                                const newTot = patBills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
                                const newPaid = patBills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0);
                                const newDue = Math.max(0, newTot - newPaid);
                                const updatedPts = patients.map((p) =>
                                  String(p.id) === String(bill.patientId)
                                    ? { ...p, totalCharges: newTot, totalPaid: newPaid, outstandingBalance: newDue }
                                    : p
                                );
                                setPatients(updatedPts);
                                try { localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPts)); } catch {}
                                await supabase.from("patients").update({
                                  total_charges: newTot,
                                  total_paid: newPaid,
                                  outstanding_balance: newDue,
                                }).eq("id", bill.patientId);
                              }
                            } : undefined}
                            canDelete={!isReceptionist}
                            deleteDisabledTooltip="Permission Denied: Only Owner Dentist can delete invoices"
                            viewTitle="View Bill &amp; Receipts"
                            editTitle="Update Ledger / Add Payment"
                            printTitle="Print Official Invoice / Receipt"
                            shareTitle="Open WhatsApp Hub"
                            deleteTitle="Delete Invoice"
                            deleteDescription={`Restricted to Clinic Owner for #${bill.billNo || (bill as any).bill_no}. Enter Admin PIN / Password:`}
                          />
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
                      className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${fastCollectMode === mode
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

      {/* MASTER BILL GENERATOR MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-5xl rounded-3xl bg-white shadow-2xl border border-slate-200 flex flex-col max-h-[96vh] overflow-hidden text-xs font-sans">
            {isHistoricalReadOnly && (
              <div className="bg-gradient-to-r from-red-600 via-rose-600 to-red-600 border-b-2 border-red-700 px-4 py-2 flex items-center justify-center gap-2.5 text-white shadow-md shrink-0">
                <Clock className="size-4 shrink-0 text-white animate-pulse" />
                <span className="text-[11px] font-black tracking-wide uppercase drop-shadow-sm text-center">
                  ⚠️ TIME MACHINE MODE: THIS CLOSED EPISODE IS LOCKED (READ-ONLY) TO PREVENT OVERWRITING PAST FINANCIALS.
                </span>
              </div>
            )}
            
            <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Receipt className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    {selectedPatientId && editingBillNo ? `Collect Payment & Master Ledger: ${editingBillNo}` : "Collect Payment & Master Ledger"}
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {editingBillNo && (
                  <button
                    onClick={handleStartFreshEpisode}
                    title="Start a fresh billing episode with zero balance for new treatment plans."
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-all shadow-xs"
                  >
                    <FolderPlus className="size-3.5" />
                    <span>+ Start Fresh Bill Episode</span>
                  </button>
                )}
                <button
                  onClick={closeBillModal}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-lg hover:bg-slate-100"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>
            
            <div className={`flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-white ${isHistoricalReadOnly ? "pointer-events-none opacity-90" : ""}`}>
              
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs text-xs">
                {/* 1. Patient Profile Details */}
                <div className="flex-1 min-w-[240px] flex items-center gap-2 flex-wrap border-r border-slate-200 pr-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0">
                    Patient Profile:
                  </span>
                  {activePatient ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-primary">{activePatient.name}</span>
                      <span className="font-mono text-muted-foreground text-[10px] bg-white px-2 py-0.5 rounded border border-slate-200">
                        ID: {activePatient.registrationId}
                      </span>
                      <span className="text-slate-600 font-semibold text-xs whitespace-nowrap">
                        ({activePatient.age}y · {activePatient.gender})
                      </span>
                    </div>
                  ) : (
                    <span className="text-rose-600 font-bold">No patient locked in</span>
                  )}
                </div>

                {/* 2. Change Patient Dropdown */}
                <div className="flex-1 min-w-[200px] flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-300 shadow-inner">
                  <span className="text-[10px] font-bold uppercase text-slate-500 shrink-0">Change:</span>
                  <select
                    value={selectedPatientId}
                    onChange={(e) => handlePatientSelectChange(e.target.value)}
                    className="bg-transparent text-xs font-semibold outline-none cursor-pointer w-full text-slate-700 truncate"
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

                {/* 3. Active Episode / Case Selector */}
                {selectedPatientId && (
                  <div className="flex-1 min-w-[220px] flex items-center gap-1.5 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-300 shadow-inner">
                    <span className="text-[10px] font-bold uppercase text-amber-900 shrink-0">Case:</span>
                    <select
                      value={currentEpisodeId || ""}
                      onChange={(e) => {
                        const val = e.target.value === "legacy" ? null : e.target.value;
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
                      className="bg-transparent text-xs font-bold text-amber-950 outline-none cursor-pointer w-full truncate"
                    >
                      {(!currentEpisodeId || (Array.isArray(episodes) && episodes.filter((ep) => String(ep?.patientId) === String(selectedPatientId)).length === 0)) && (
                        <option value="">🟢 ACTIVE: 1st Visit - Initial Consultation</option>
                      )}
                      {Array.isArray(episodes) && episodes.filter((ep) => String(ep?.patientId) === String(selectedPatientId)).map((ep) => (
                        <option key={ep.id} value={ep.id}>
                          {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {(ep.chiefComplaint || "1st Visit Record").substring(0, 30)}
                        </option>
                      ))}
                      <option value="legacy">-- Legacy / Global File --</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200 items-center">
                <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="text-[9px] font-bold text-slate-500 uppercase block">Consult Fee</span>
                  <span className="font-mono font-black text-xs text-slate-800">
                    ₹{selectedPatientId ? (Number(consultationFee) || 0) : 0}
                  </span>
                </div>

                <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                  <span className="text-[9px] font-bold text-slate-500 uppercase block">IOPA (₹{getMasterIopaFee()}/u)</span>
                  <div className="flex items-center gap-1 mt-0.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Qty"
                      value={Number(iopaFee) > 0 ? Math.round(Number(iopaFee) / getMasterIopaFee()) : ""}
                      onChange={(e) => {
                        const qty = Number(e.target.value.replace(/\D/g, "")) || 0;
                        setIopaFee(qty * getMasterIopaFee());
                      }}
                      className="w-10 rounded border border-slate-300 px-1 py-0.5 text-xs font-mono font-bold text-center outline-none"
                    />
                    <span className="font-mono font-bold text-[11px] text-blue-700">=₹{Number(iopaFee) || 0}</span>
                  </div>
                </div>

                <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="text-[9px] font-bold text-slate-500 uppercase block">Treatment Charges</span>
                  <span className="font-mono font-black text-xs text-indigo-700">
                    ₹{treatmentsTotal}
                  </span>
                </div>

                <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="text-[9px] font-bold text-rose-600 uppercase block">Discount (₹)</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="₹0"
                    value={billDiscount === 0 ? "" : billDiscount}
                    onChange={(e) => handleDiscountChange(e.target.value)}
                    className="w-full font-mono font-bold text-xs text-rose-700 outline-none bg-transparent"
                  />
                </div>

                <div className="bg-blue-50/80 p-2 rounded-xl border border-blue-200 shadow-2xs">
                  <span className="text-[9px] font-black text-blue-900 uppercase block">Final Bill Amount</span>
                  <span className="font-mono font-black text-sm text-blue-800">
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="bg-rose-50/80 p-2 rounded-xl border border-rose-200 shadow-2xs">
                  <span className="text-[9px] font-black text-rose-900 uppercase block">Total Balance Due</span>
                  <span className="font-mono font-black text-sm text-rose-700">
                    ₹{outstandingBalanceAfterToday.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50/80 px-3.5 py-2 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase">
                  Procedures & Clinical Records Sync:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSyncFromWorkdone}
                    className="text-[10px] text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2.5 py-1 rounded-md font-bold cursor-pointer flex items-center gap-1 shadow-2xs"
                  >
                    <CheckCircle2 className="size-3 text-purple-600" /> + Workdone
                  </button>
                  <button
                    type="button"
                    onClick={handleSyncFromTreatmentPlan}
                    className="text-[10px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-md font-bold cursor-pointer flex items-center gap-1 shadow-2xs"
                  >
                    <RefreshCw className="size-3" /> Sync Plan
                  </button>
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="text-[10px] text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-md font-bold cursor-pointer flex items-center gap-1 shadow-2xs"
                  >
                    <Plus className="size-3" /> Add Treatment Row
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch pt-1">
                <div className="space-y-2.5">
                  <span className="font-extrabold text-xs text-slate-800 uppercase tracking-wider block">
                    Treatment Charges Breakdown
                  </span>
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {treatmentRows.map((row, idx) => (
                      <div key={row.id || `row_${idx}`} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs">
                        <span className="font-mono text-slate-400 font-bold text-[10px] w-4">{idx + 1}.</span>
                        <input
                          type="text"
                          placeholder="Treatment Description..."
                          value={row.treatment}
                          onChange={(e) => handleUpdateRow(row.id, "treatment", e.target.value)}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold outline-none focus:border-blue-600"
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
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono font-bold outline-none focus:border-blue-600 text-right"
                        />
                        {treatmentRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            className="text-rose-400 hover:text-rose-600 p-1 cursor-pointer"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="pt-2">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Billing & Payment Notes / Remarks
                    </label>
                    <input
                      type="text"
                      placeholder="Optional remarks: Cheque details, GPay Ref ID, discount reason, sitting info..."
                      value={billPaymentNotes}
                      onChange={(e) => setBillPaymentNotes(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 shadow-2xs"
                    />
                  </div>
                </div>

                <div className="space-y-3 bg-slate-50/60 p-4 rounded-2xl border border-slate-200 shadow-inner flex flex-col justify-between">
                  
                  {/* 🌟 CENTRALIZED ORTHO & IMPLANT INSTALLMENT PLANNER & COLLECTOR IN BILLING */}
                  <div className="mb-3 bg-indigo-50/70 border border-indigo-200 p-3 rounded-xl shadow-2xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[10px] font-extrabold text-indigo-950 uppercase tracking-wider">
                        <Calendar className="size-3.5 text-indigo-600" />
                        Ortho / Implant Installments ({billInstallments.filter((x) => x.status === "Paid").length}/{billInstallments.length} Paid)
                      </span>
                      <div className="flex items-center gap-1.5">
                        {billInstallments.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setBillInstallments([
                                ...billInstallments,
                                {
                                  id: `inst_${Date.now()}_${billInstallments.length + 1}`,
                                  label: `Stage ${billInstallments.length + 1}`,
                                  amount: 0,
                                  dueDate: "",
                                  status: "Pending",
                                },
                              ]);
                            }}
                            className="px-2 py-0.5 rounded bg-white text-indigo-700 border border-indigo-300 text-[9.5px] font-bold hover:bg-indigo-50 cursor-pointer"
                          >
                            + Add Row
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowInstallmentPlanner(!showInstallmentPlanner)}
                          className="px-2.5 py-0.5 rounded bg-indigo-600 text-white text-[9.5px] font-bold hover:bg-indigo-700 cursor-pointer"
                        >
                          {showInstallmentPlanner ? "Hide Generator" : "+ Setup Installments"}
                        </button>
                      </div>
                    </div>

                    {showInstallmentPlanner && (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-end bg-white p-2.5 rounded-lg border border-indigo-100">
                        <div className="sm:col-span-5">
                          <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5">Schedule Pattern</label>
                          <select
                            value={installmentMode}
                            onChange={(e) => setInstallmentMode(e.target.value as any)}
                            className="w-full rounded border border-slate-300 bg-slate-50 px-1.5 py-1 text-[10.5px] font-bold text-slate-800 outline-none cursor-pointer"
                          >
                            <option value="stage_flexible">Implant: Stage-Wise (भेटीनुसार / TBD)</option>
                            <option value="ortho_3rd_thu">Ortho: 3rd Thursday (३ रा गुरुवार)</option>
                            <option value="ortho_3rd_sat">Ortho: 3rd Saturday (३ रा शनिवार)</option>
                            <option value="ortho_1st_thu">Ortho: 1st Thursday (१ ला गुरुवार)</option>
                            <option value="monthly_fixed">Monthly Interval (दर महिन्याला)</option>
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5">1st Advance (₹)</label>
                          <input
                            type="number"
                            min={0}
                            placeholder="Optional"
                            value={installmentAdvanceInput}
                            onChange={(e) => setInstallmentAdvanceInput(e.target.value === "" ? "" : Number(e.target.value))}
                            className="w-full rounded border border-slate-300 px-2 py-1 text-[10.5px] font-mono font-bold outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5">Count</label>
                          <input
                            type="number"
                            min={1}
                            max={36}
                            value={installmentCountInput === 0 ? "" : installmentCountInput}
                            onChange={(e) => setInstallmentCountInput(e.target.value === "" ? "" : Number(e.target.value))}
                            className="w-full rounded border border-slate-300 px-1.5 py-1 text-[10.5px] font-mono font-bold text-center outline-none focus:border-indigo-500"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <button
                            type="button"
                            onClick={() => {
                              const targetPool = Math.max(0, Number(totalAmount) || 0);
                              if (targetPool <= 0) {
                                alert("कृपया आधी बिलामध्ये उपचार व रक्कम जोडा.");
                                return;
                              }
                              const count = Math.max(1, Number(installmentCountInput) || 3);
                              const adv = Math.min(targetPool, Math.max(0, Number(installmentAdvanceInput) || 0));
                              const now = new Date();
                              const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
                              const implantLabels = [
                                "Stage 1: Advance / Surgery",
                                "Stage 2: Healing Cap / 2nd Stage",
                                "Stage 3: Impression / Trial",
                                "Stage 4: Final Crown Delivery",
                              ];
                              const remCount = adv > 0 && count > 1 ? count - 1 : count;
                              const remPool = adv > 0 && count > 1 ? targetPool - adv : targetPool;
                              const eachAmt = Math.floor(remPool / remCount);

                              const generated: typeof billInstallments = [];
                              for (let i = 0; i < count; i++) {
                                let rowAmt = 0;
                                if (adv > 0 && count > 1) {
                                  if (i === 0) rowAmt = adv;
                                  else if (i === count - 1) rowAmt = remPool - eachAmt * (remCount - 1);
                                  else rowAmt = eachAmt;
                                } else {
                                  rowAmt = i === count - 1 ? targetPool - eachAmt * (count - 1) : eachAmt;
                                }

                                let dueStr = "";
                                let stageLabel = `Installment #${i + 1}`;
                                if (installmentMode === "stage_flexible") {
                                  dueStr = i === 0 ? todayStr : "";
                                  stageLabel = implantLabels[i] || `Stage ${i + 1}`;
                                } else if (installmentMode === "ortho_3rd_thu") {
                                  dueStr = i === 0 ? todayStr : getNthWeekdayDateStr(now.getFullYear(), now.getMonth() + i, 4, 3);
                                  stageLabel = i === 0 ? "1st Installment / Bonding" : `Ortho Visit #${i + 1} (3rd Thu)`;
                                } else if (installmentMode === "ortho_3rd_sat") {
                                  dueStr = i === 0 ? todayStr : getNthWeekdayDateStr(now.getFullYear(), now.getMonth() + i, 6, 3);
                                  stageLabel = i === 0 ? "1st Installment / Bonding" : `Ortho Visit #${i + 1} (3rd Sat)`;
                                } else if (installmentMode === "ortho_1st_thu") {
                                  dueStr = i === 0 ? todayStr : getNthWeekdayDateStr(now.getFullYear(), now.getMonth() + i, 4, 1);
                                  stageLabel = i === 0 ? "1st Installment / Bonding" : `Ortho Visit #${i + 1} (1st Thu)`;
                                } else {
                                  const d = new Date(now.getFullYear(), now.getMonth() + i, now.getDate());
                                  dueStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                                }
                                generated.push({
                                  id: `inst_${Date.now()}_${i}`,
                                  label: stageLabel,
                                  amount: Math.max(0, rowAmt),
                                  dueDate: dueStr,
                                  status: "Pending",
                                });
                              }
                              setBillInstallments(generated);
                            }}
                            className="w-full py-1 px-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10.5px] rounded cursor-pointer"
                          >
                            Create
                          </button>
                        </div>
                      </div>
                    )}

                    {billInstallments.length > 0 && (
                      <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                        {billInstallments.map((inst, idx) => (
                          <div key={inst.id || idx} className="grid grid-cols-12 gap-1.5 items-center bg-white px-2 py-1.5 rounded-lg border border-indigo-100 text-[10px]">
                            <div className="col-span-4">
                              <input
                                type="text"
                                value={inst.label || `Installment #${idx + 1}`}
                                onChange={(e) => {
                                  const copy = [...billInstallments];
                                  copy[idx] = { ...copy[idx], label: e.target.value };
                                  setBillInstallments(copy);
                                }}
                                className="w-full font-bold text-slate-800 border-b border-transparent focus:border-indigo-400 outline-none bg-transparent"
                              />
                            </div>
                            <div className="col-span-3 flex flex-col gap-0.5">
                              <input
                                type="date"
                                value={inst.dueDate || ""}
                                onChange={(e) => {
                                  const copy = [...billInstallments];
                                  copy[idx] = { ...copy[idx], dueDate: e.target.value };
                                  setBillInstallments(copy);
                                }}
                                className="w-full font-mono text-[9.5px] text-slate-600 border rounded px-1 py-0.5 outline-none focus:border-indigo-400"
                              />
                              {(() => {
                                if (inst.status === "Pending" && inst.dueDate) {
                                  const d = new Date();
                                  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                                  if (inst.dueDate < todayStr) {
                                    return <span className="px-1 py-0.5 rounded bg-rose-100 text-rose-700 border border-rose-200 text-[8px] font-black animate-pulse uppercase tracking-wider w-full text-center">Overdue</span>;
                                  }
                                }
                                return null;
                              })()}
                            </div>
                            <div className="col-span-2 text-right">
                              <input
                                type="number"
                                min={0}
                                value={inst.amount === 0 ? "" : inst.amount}
                                onChange={(e) => {
                                  const copy = [...billInstallments];
                                  copy[idx] = { ...copy[idx], amount: Number(e.target.value) || 0 };
                                  setBillInstallments(copy);
                                }}
                                className="w-full text-right font-mono font-extrabold text-slate-900 border rounded px-1 py-0.5 outline-none"
                              />
                            </div>
                            <div className="col-span-3 flex items-center justify-end gap-1">
                              {inst.status === "Paid" ? (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[9px] truncate" title={inst.receiptNo}>
                                  Paid ✓ {inst.receiptNo ? inst.receiptNo.split("-").pop() : ""}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const amtToPay = Math.min(maxAllowablePayment, Number(inst.amount) || 0);
                                    setNewPaymentAmount(amtToPay);
                                    setActiveInstallmentIdBeingPaid(inst.id);
                                    setBillPaymentNotes(`${inst.label || `Installment #${idx + 1}`}`);
                                  }}
                                  className={`px-2 py-0.5 rounded font-bold text-[9.5px] cursor-pointer transition ${
                                    activeInstallmentIdBeingPaid === inst.id
                                      ? "bg-emerald-600 text-white ring-2 ring-emerald-300"
                                      : "bg-indigo-600 hover:bg-indigo-700 text-white"
                                  }`}
                                >
                                  {activeInstallmentIdBeingPaid === inst.id ? "✓ Selected" : `Collect ₹${inst.amount}`}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setBillInstallments(billInstallments.filter((x) => x.id !== inst.id))}
                                className="text-rose-400 hover:text-rose-600 font-bold px-1 cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-blue-900">
                        <History className="size-4 text-blue-600" />
                        <span>Payment History</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowUpiQr(!showUpiQr)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer shadow-2xs ${
                          showUpiQr
                            ? "bg-emerald-600 text-white border-emerald-700"
                            : "bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                        }`}
                      >
                        <QrCode className="size-3" />
                        <span>{showUpiQr ? "Hide QR" : "Show UPI QR"}</span>
                      </button>
                    </div>

                    {showUpiQr && dynamicUpiQrUrl && (
                      <div className="mb-3 p-3 bg-white rounded-xl border border-emerald-200 flex flex-col items-center justify-center space-y-1 shadow-2xs">
                        <span className="text-[10px] font-extrabold text-emerald-800 uppercase">
                          Scan to Pay ₹{(paymentTodayNum > 0 ? paymentTodayNum : maxAllowablePayment).toLocaleString("en-IN")}
                        </span>
                        <img src={dynamicUpiQrUrl} alt="Clinic UPI QR" className="size-32 object-contain" />
                        <span className="text-[9px] font-mono text-slate-500">{CLINIC_UPI_ID}</span>
                      </div>
                    )}

                    {historicalReceipts.length > 0 ? (
                      <div className="mb-3 max-h-28 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-2xs text-[10px]">
                        <table className="w-full text-left">
                          <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
                            <tr>
                              <th className="px-2 py-1 font-semibold">Date</th>
                              <th className="px-2 py-1 font-semibold">Receipt No</th>
                              <th className="px-2 py-1 font-semibold">Mode</th>
                              <th className="px-2 py-1 font-semibold text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {historicalReceipts.filter(Boolean).map((r, i) => (
                              <tr key={r.id || `rec_${i}`}>
                                <td className="px-2 py-1 font-mono">{r.date || "—"}</td>
                                <td className="px-2 py-1 font-mono text-emerald-700 font-bold">{r.receiptNo || r.receipt_no}</td>
                                <td className="px-2 py-1 font-semibold text-slate-600">{r.modeOfPayment || r.mode_of_payment || "Cash"}</td>
                                <td className="px-2 py-1 font-mono font-bold text-right">₹{Number(r.amount || 0)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-400 italic mb-3">
                        No prior payment receipts attached to this specific treatment encounter.
                      </p>
                    )}

                    <div className="bg-white p-3 rounded-xl border border-emerald-200 shadow-sm space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1">
                          <Plus className="size-3 text-emerald-600" /> Collect Amount Now
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleTogglePayFull}
                            className={`text-[9px] font-bold px-2 py-0.5 rounded cursor-pointer transition ${
                              Number(newPaymentAmount) === maxAllowablePayment && maxAllowablePayment > 0
                                ? "bg-emerald-600 text-white shadow-2xs"
                                : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            }`}
                            title="Click to Pay Full / Click again to Clear"
                          >
                            {Number(newPaymentAmount) === maxAllowablePayment && maxAllowablePayment > 0 ? "✓ Full Paid" : "Pay Full"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsSplitMode(!isSplitMode)}
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer ${
                              isSplitMode ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            Split Modes
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <div className="sm:col-span-4">
                          <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Date Paid</label>
                          <input
                            type="date"
                            value={safePaymentDate}
                            onChange={(e) => {
                              const d = String(e.target.value || "");
                              if (d) setNewPaymentDate(d);
                            }}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-mono font-bold outline-none"
                          />
                        </div>

                        <div className={isSplitMode ? "sm:col-span-8" : "sm:col-span-5"}>
                          <label className="block text-[9px] font-bold text-emerald-800 uppercase mb-0.5">Amount Being Paid (₹) *</label>
                          <input
                            type="number"
                            min={0}
                            max={maxAllowablePayment}
                            placeholder="₹0"
                            value={newPaymentAmount === 0 ? "" : newPaymentAmount}
                            onChange={(e) => {
                              handlePaymentAmountChange(e.target.value);
                              const num = Number(e.target.value) || 0;
                              if (isSplitMode) {
                                setSplitDetails({ cash: num, upi: 0, card: 0, bank: 0 });
                              }
                            }}
                            className="w-full rounded-xl border-2 border-emerald-400 bg-emerald-50/30 px-3 py-1.5 text-base font-mono font-black outline-none focus:border-emerald-600 text-emerald-950"
                          />
                        </div>

                        {!isSplitMode && (
                          <div className="sm:col-span-3">
                            <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Mode</label>
                            <select
                              value={singlePaymentMode}
                              onChange={(e) => setSinglePaymentMode(e.target.value as any)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800 outline-none focus:border-emerald-600 cursor-pointer"
                            >
                              <option value="Cash">Cash</option>
                              <option value="UPI">UPI / QR</option>
                              <option value="Card">Card</option>
                              <option value="Bank Transfer">Bank</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {isSplitMode && (
                        <div className="pt-2 mt-1 border-t border-emerald-100 grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <label className="text-[9px] font-bold text-slate-500 block uppercase">1. Cash ₹</label>
                            <input
                              type="number"
                              min={0}
                              max={maxAllowablePayment}
                              value={splitDetails.cash === 0 ? "" : splitDetails.cash}
                              onChange={(e) => handleUpdateSplitField("cash", e.target.value === "" ? 0 : Number(e.target.value))}
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono font-bold outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] font-bold text-slate-500 block uppercase">2. UPI ₹</label>
                            <input
                              type="number"
                              min={0}
                              max={maxAllowablePayment}
                              value={splitDetails.upi === 0 ? "" : splitDetails.upi}
                              onChange={(e) => handleUpdateSplitField("upi", e.target.value === "" ? 0 : Number(e.target.value))}
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono font-bold outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] font-bold text-slate-500 block uppercase">3. Card ₹</label>
                            <input
                              type="number"
                              min={0}
                              max={maxAllowablePayment}
                              value={splitDetails.card === 0 ? "" : splitDetails.card}
                              onChange={(e) => handleUpdateSplitField("card", e.target.value === "" ? 0 : Number(e.target.value))}
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono font-bold outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] font-bold text-slate-500 block uppercase">4. Bank ₹</label>
                            <input
                              type="number"
                              min={0}
                              max={maxAllowablePayment}
                              value={splitDetails.bank === 0 ? "" : splitDetails.bank}
                              onChange={(e) => handleUpdateSplitField("bank", e.target.value === "" ? 0 : Number(e.target.value))}
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono font-bold outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm text-xs font-mono space-y-1">
                    <div className="flex justify-between text-slate-500">
                      <span>Total Billed Amount:</span>
                      <span>₹{Number(totalAmount || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Paying Now:</span>
                      <span>- ₹{Number(paymentTodayNum || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                      <span className="font-sans font-extrabold uppercase text-[10px] text-slate-800">Remaining Balance:</span>
                      <span className={`text-base font-extrabold ${outstandingBalanceAfterToday > 0 ? "text-rose-600" : "text-emerald-600"}`}>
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
                {!isHistoricalReadOnly && selectedPatientId && (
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
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. MASTER BILL RECEIPT MODAL */}
      {viewingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div
            id="printable-slip-wrapper"
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <div className="flex items-center gap-2">
                <Receipt className="size-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Treatment Invoice &amp; Payment Receipt</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingBill(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            {(() => {
              const pat = Array.isArray(patients)
                ? patients.find((p) => p && String(p.id) === String(viewingBill.patientId))
                : undefined;
              const billItems = Array.isArray(viewingBill.items) ? viewingBill.items : [];
              const billTot = Number(viewingBill.totalAmount || (viewingBill as any).totalCost || 0);
              const paidTot = Number(viewingBill.paidAmount || 0);
              const balDue = Number(viewingBill.balanceDue || 0);

              return (
                <div style={{ maxWidth: "185mm", margin: "0 auto", padding: "0 5mm" }}>
                  <ClinicLetterhead
                    patient={{
                      name: pat?.name || viewingBill.patientName,
                      registrationId: pat?.registrationId || viewingBill.registrationId,
                      age: pat?.age,
                      gender: pat?.gender,
                    }}
                    issueDate={viewingBill.date || getClinicLocalDate()}
                    episodeId={viewingBill.episodeId}
                  />

                  <div className="-mt-3 mb-2 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                    <span>OFFICIAL TREATMENT INVOICE &amp; RECEIPT</span>
                    <span className="font-mono font-bold">BILL NO: {viewingBill.billNo || (viewingBill as any).bill_no}</span>
                  </div>

                  <div className="pt-1">
                    <table
                      className="w-full text-left text-[11px] border-collapse border border-slate-400"
                      style={{ backgroundColor: "transparent" }}
                    >
                      <thead>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <th className="p-1.5 text-center w-8 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>#</th>
                          <th className="p-1.5 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>SERVICE / TREATMENT DESCRIPTION</th>
                          <th className="p-1.5 w-28 text-center border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>PHASE</th>
                          <th className="p-1.5 w-24 text-right border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>AMOUNT (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="text-slate-900">
                        {viewingBill.consultationFee ? (
                          <tr style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1.5 font-mono text-center text-slate-700 font-bold border border-slate-400">1</td>
                            <td className="p-1.5 font-bold text-slate-900 border border-slate-400">Consultation &amp; Clinical Examination</td>
                            <td className="p-1.5 text-center border border-slate-400 font-medium">Diagnostic</td>
                            <td className="p-1.5 font-mono font-bold text-right border border-slate-400">₹{viewingBill.consultationFee}</td>
                          </tr>
                        ) : null}

                        {viewingBill.iopaFee ? (
                          <tr style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1.5 font-mono text-center text-slate-700 font-bold border border-slate-400">
                              {viewingBill.consultationFee ? 2 : 1}
                            </td>
                            <td className="p-1.5 font-bold text-slate-900 border border-slate-400">Digital Radiograph (IOPA X-Ray)</td>
                            <td className="p-1.5 text-center border border-slate-400 font-medium">Diagnostic</td>
                            <td className="p-1.5 font-mono font-bold text-right border border-slate-400">₹{viewingBill.iopaFee}</td>
                          </tr>
                        ) : null}

                        {billItems.map((it: any, idx: number) => {
                          const baseIdx = (viewingBill.consultationFee ? 1 : 0) + (viewingBill.iopaFee ? 1 : 0) + idx + 1;
                          return (
                            <tr key={it.id || idx} style={{ backgroundColor: "#ffffff" }}>
                              <td className="p-1.5 font-mono text-center text-slate-700 font-bold border border-slate-400">{baseIdx}</td>
                              <td className="p-1.5 font-bold text-slate-950 border border-slate-400">{it.treatmentName || it.treatment || "Dental Procedure"}</td>
                              <td className="p-1.5 text-center border border-slate-400 font-medium">{it.phase || "Full Package"}</td>
                              <td className="p-1.5 font-mono font-bold text-right border border-slate-400">₹{Number(it.cost || it.charges || 0)}</td>
                            </tr>
                          );
                        })}

                        {viewingBill.discount ? (
                          <tr style={{ backgroundColor: "#ffffff" }}>
                            <td colSpan={3} className="p-1.5 font-bold text-right border border-slate-400 text-rose-700">Special Clinic Concession / Discount:</td>
                            <td className="p-1.5 font-mono font-bold text-right border border-slate-400 text-rose-700">- ₹{viewingBill.discount}</td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>

                    <div className="mt-3 flex justify-end">
                      <div className="w-64 border border-slate-400 text-[11px]">
                        <div className="flex justify-between p-1.5 border-b border-slate-300 font-bold">
                          <span>Total Billed Value:</span>
                          <span className="font-mono">₹{billTot}</span>
                        </div>
                        <div className="flex justify-between p-1.5 border-b border-slate-300 text-emerald-800 font-bold">
                          <span>Total Amount Paid:</span>
                          <span className="font-mono">₹{paidTot}</span>
                        </div>
                        <div className="flex justify-between p-1.5 font-black text-slate-900 bg-transparent">
                          <span>Balance Due:</span>
                          <span className={`font-mono text-xs ${balDue > 0 ? "text-rose-700" : "text-emerald-700"}`}>
                            {balDue > 0 ? `₹${balDue}` : "NIL (SETTLED)"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-8 border-t border-slate-300 flex items-end justify-between text-xs mt-6">
                    <div className="text-[10px] text-slate-500 italic">
                      Exempted from GST under Healthcare Services (SAC 999312).
                    </div>
                    <div className="text-right">
                      <p className="font-extrabold text-slate-900 text-xs">
                        Dr. Hrishikesh Ghule / Dr. Ashwini Ghule
                      </p>
                      <p className="text-[10px] text-slate-600 font-medium">
                        Authorized Signature &amp; Stamp
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 no-print mt-4">
              <button
                type="button"
                onClick={() => setViewingBill(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print Bill &amp; Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. COMPLETE DATE-WISE PAYMENT HISTORY MODAL */}
      {historyModalBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 text-xs font-sans animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shadow-2xs">
                  <History className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Patient Payment Ledger</h3>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Bill No: <span className="font-mono font-bold text-indigo-700">{historyModalBill.billNo}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModalBill(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm text-slate-900">{historyModalBill.patientName}</span>
                <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-100">
                  ID: {historyModalBill.registrationId || "—"}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Episode / Bill Date: <span className="font-bold text-slate-800">{historyModalBill.date}</span>
              </div>
            </div>

            {(() => {
              const currentBNo = historyModalBill.billNo || (historyModalBill as any).bill_no;
              const targetEpId = String(historyModalBill.episodeId || (historyModalBill as any).episode_id || "");
              const billReceipts = Array.isArray(receipts)
                ? receipts.filter((r) => {
                    if (!r) return false;
                    const matchesPat = String(r.patientId || r.patient_id) === String(historyModalBill.patientId);
                    if (!matchesPat) return false;
                    const rBillNo = String(r.billNo || (r as any).bill_no || "");
                    const rEpId = String(r.episodeId || (r as any).episode_id || "");
                    if (rBillNo && currentBNo) return rBillNo === String(currentBNo);
                    return !rBillNo && (!targetEpId || rEpId === targetEpId);
                  })
                : [];
              const calculatedFromReceipts = billReceipts.reduce((sum, r) => sum + (Number(r?.amount) || 0), 0);
              const totalPaid = calculatedFromReceipts; // 🛡️ SQA FIX: Trust ONLY actual receipts
              const billTotal = Number(historyModalBill.totalAmount || (historyModalBill as any).total_amount || 0);
              const balDue = Math.max(0, billTotal - totalPaid);

              // 🚫 Ghost Receipt Auto-Gen Removed

              billReceipts.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

              return (
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                    Encounter Payment Receipts ({billReceipts.length})
                  </span>

                  {billReceipts.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      या बिलासाठी अद्याप कोणतीही पावती जमा झालेली नाही (No receipts recorded).
                    </div>
                  ) : (
                    <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[9px]">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Receipt No</th>
                            <th className="px-3 py-2">Mode</th>
                            <th className="px-3 py-2 text-right">Amount (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {billReceipts.map((r, i) => (
                            <tr key={r.id || i} className="hover:bg-slate-50">
                              <td className="px-3 py-2 font-mono font-semibold text-slate-700">{r.date || "—"}</td>
                              <td className="px-3 py-2 font-mono font-bold text-indigo-700">{r.receiptNo || r.receipt_no}</td>
                              <td className="px-3 py-2 font-semibold text-slate-600">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px]">
                                  {r.modeOfPayment || r.payment_mode || "Cash"}
                                </span>
                              </td>
                              <td className="px-3 py-2 font-mono font-extrabold text-emerald-700 text-right">
                                ₹{Number(r.amount || 0).toLocaleString("en-IN")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5 font-mono text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Total Billed Amount:</span>
                      <span className="font-bold text-slate-900">₹{billTotal.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Total Paid to Date:</span>
                      <span>₹{totalPaid.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-extrabold">
                      <span className="font-sans uppercase text-[11px] text-slate-800">Remaining Balance:</span>
                      <span className={`text-base ${balDue > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                        ₹{balDue.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryModalBill(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs cursor-pointer shadow-xs transition"
              >
                Close History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}