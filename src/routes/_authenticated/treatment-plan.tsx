import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect, useRef, useMemo, Component, ErrorInfo, ReactNode } from "react";
import {
  ClipboardList,
  Plus,
  Search,
  Trash2,
  X,
  Sparkles,
  Layers,
  Grid,
  Zap,
  Printer,
  FlaskConical,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Save,
  Clock,
  FolderOpen,
  Calendar,
  CheckCircle2,
  Copy,
  UserCheck,
  Phone,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  getCurrentUserSession,
  syncPatientsFromCloud,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
  getLocalConsultantsDirectory,
  saveLocalConsultantsDirectory,
  ConsultantDoctorProfile,
  findPatientMatch,
  generateReceiptNo,
  generateBillNo,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub, directLaunchClinicWhatsApp } from "@/components/UniversalWhatsAppHub";
import { ToothSelectorModal } from "@/components/ToothSelectorModal";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { resolveClinicalTreatmentOptions } from "@/lib/clinicalDecisionRules";

export const Route = createFileRoute("/_authenticated/treatment-plan")({
  component: TreatmentPlanWrapper,
  errorComponent: TreatmentPlanErrorFallback,
});

function TreatmentPlanErrorFallback({ error, reset }: { error: any; reset: () => void }) {
  return (
    <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-rose-200 shadow-xl space-y-4 text-center">
      <div className="size-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
        <AlertTriangle className="size-6" />
      </div>
      <div>
        <h2 className="text-base font-extrabold text-slate-900">Treatment Plan Recovery</h2>
        <p className="text-xs text-slate-500 mt-1">
          A temporary cached data conflict prevented the module from rendering.
        </p>
      </div>
      <div className="flex items-center justify-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => {
            reset();
            window.location.reload();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all"
        >
          <RefreshCw className="size-3.5" />
          <span>Reset Cache &amp; Reload</span>
        </button>
      </div>
    </div>
  );
}

class TreatmentPlanErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Treatment Plan component error caught:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return <TreatmentPlanErrorFallback error={this.state.error} reset={() => this.setState({ hasError: false, error: null })} />;
    }
    return this.props.children;
  }
}

function TreatmentPlanWrapper() {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);
  if (!isClient) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-3 text-blue-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-sm">Loading Treatment Planning...</p>
        </div>
      </div>
    );
  }
  return (
    <TreatmentPlanErrorBoundary>
      <TreatmentPlanClientOnly />
    </TreatmentPlanErrorBoundary>
  );
}

export interface LocalProcedureRow {
  id: string;
  toothNo: string;
  procedure: string;
  cost: number;
  findingSummary?: string;
}

export interface LocalTreatmentPlanRecord {
  id: string;
  episodeId?: string;
  patientId: string;
  patientName?: string;
  registrationId?: string;
  date: string;
  procedures: LocalProcedureRow[];
  estimatedTotal: number;
  discount: number;
  finalTreatmentCost: number;
  patientPreferredProcedures?: LocalProcedureRow[];
  patientPreferredEstimatedTotal?: number;
  patientPreferredDiscount?: number;
  patientPreferredFinalCost?: number;
  installments?: {
    id: string;
    label?: string;
    amount: number;
    dueDate: string;
    status: "Pending" | "Paid";
    receiptNo?: string;
    paidDate?: string;
    paymentMode?: string;
  }[];
}

function getSameDayTreatmentPlanId(plans: LocalTreatmentPlanRecord[], patientId: string): string | null {
  if (!patientId) return null;
  const d = new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const existing = plans.find(
    (p) => String(p.patientId) === String(patientId) && p.date === todayStr
  );
  return existing ? existing.id : null;
}

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const PROCEDURES_MASTER_KEY = "clinic_procedures_master";
const CLINICAL_RECORDS_KEY = "clinic_clinical_records_data";
const CHARTED_TEETH_KEY = "clinic_active_charted_teeth";

const PROTOCOL_PRESET_USAGE_KEY = "clinic_preset_usage_counts";

const ALL_PROTOCOL_PRESETS: { label: string; procedure: string }[] = [
  { label: "Molar RCT + Zirconia", procedure: "RCT F/b Zirconia Crown" },
  { label: "Composite Restoration", procedure: "Restoration Composite" },
  { label: "Routine Extraction", procedure: "Extraction" },
  { label: "Crown Zirconia", procedure: "Crown Zirconia" },
  { label: "Implant + Zirconia Crown", procedure: "Implant Supported Zirconia Crown" },
  { label: "Scaling & Polish", procedure: "Scaling" },
  { label: "RCT Only", procedure: "RCT Only" },
  { label: "RCT + Composite", procedure: "RCT F/b Composite Restoration only" },
  { label: "RCT + PFM Crown", procedure: "RCT F/b PFM Crown" },
  { label: "Restoration GIC", procedure: "Restoration GIC" },
  { label: "Direct Pulp Capping", procedure: "Restoration Composite-Direct Pulp Capping" },
  { label: "Indirect Pulp Capping", procedure: "Restoration Composite-Indirect Pulp Capping" },
  { label: "Crown PFM", procedure: "Crown PFM" },
  { label: "Surgical Extraction", procedure: "Extraction Surgical" },
  { label: "Bridge Zirconia (3-Unit)", procedure: "Bridge Zirconia" },
  { label: "Bridge PFM (3-Unit)", procedure: "Bridge PFM" },
  { label: "Deep Curettage", procedure: "Deep Curettage" },
  { label: "Tooth Splinting", procedure: "Tooth Splinting" },
  { label: "Ceramic Veneer", procedure: "Ceramic Veneer" },
  { label: "Tooth Whitening", procedure: "Tooth Whitening" },
  { label: "Clear Aligners", procedure: "Orthodontic Treatment with Clear Aligners" },
  { label: "Pulpectomy + SS Crown", procedure: "Pulpectomy F/b SS Crown" },
  { label: "Removable Denture - Flexible", procedure: "Removable Partial Denture – Flexible" },
  { label: "Complete Denture BPS", procedure: "Complete Denture BPS" },
  { label: "Fluoride Application", procedure: "Fluoride Application" },
  { label: "No Treatment Needed", procedure: "No Treatment Needed" },
];

const DEFAULT_PROCEDURES: { name: string; cost: number }[] = [
  { name: "No Treatment Needed", cost: 0 },
  { name: "IOPA Radiograph", cost: 200 },
  { name: "Scaling", cost: 1000 },
  { name: "SDF Application", cost: 500 },
  { name: "Fluoride Application", cost: 800 },
  { name: "Pit & Fissure Sealant", cost: 600 },
  { name: "Restoration Composite", cost: 1200 },
  { name: "Restoration Composite-Direct Pulp Capping", cost: 1800 },
  { name: "Restoration Composite-Indirect Pulp Capping", cost: 1500 },
  { name: "Restoration GIC", cost: 800 },
  { name: "Restoration Amalgam", cost: 800 },
  { name: "Restoration Miracle Mix", cost: 1000 },
  { name: "Restoration ZOE", cost: 400 },
  { name: "Re-Do-Restoration", cost: 1400 },
  { name: "RCT Only", cost: 3500 },
  { name: "RCT (Apexification)", cost: 4500 },
  { name: "RCT F/b Composite Restoration only", cost: 4500 },
  { name: "RCT F/b Metal Crown", cost: 5500 },
  { name: "RCT F/b PFM Crown", cost: 6500 },
  { name: "RCT F/b Zirconia Crown", cost: 9500 },
  { name: "RCT F/b Emax Crown", cost: 10500 },
  { name: "RCT F/b Emax Onlay", cost: 8500 },
  { name: "RCT F/b Tooth Whitening", cost: 8000 },
  { name: "RE-RCT Only", cost: 4500 },
  { name: "RE-RCT F/b Metal Crown", cost: 6500 },
  { name: "RE-RCT F/b PFM Crown", cost: 7500 },
  { name: "RE-RCT F/b Zirconia Crown", cost: 10500 },
  { name: "RE-RCT F/b Emax Onlay", cost: 9500 },
  { name: "Pulpectomy Only", cost: 2000 },
  { name: "Pulpectomy F/b SS Crown", cost: 3500 },
  { name: "Extraction", cost: 800 },
  { name: "Extraction Deciduous tooth", cost: 500 },
  { name: "Extraction Over-retained tooth", cost: 600 },
  { name: "Extraction Surgical", cost: 2500 },
  { name: "Crown Metal", cost: 2500 },
  { name: "Crown PFM", cost: 3500 },
  { name: "Crown Zirconia", cost: 6500 },
  { name: "Crown SS", cost: 2000 },
  { name: "Crown Re-cementation", cost: 500 },
  { name: "Re-Do-Crown", cost: 4000 },
  { name: "Re-Do-POR", cost: 1200 },
  { name: "Bridge Metal", cost: 7500 },
  { name: "Bridge PFM", cost: 10500 },
  { name: "Bridge Zirconia", cost: 19500 },
  { name: "Bridge Maryland", cost: 6000 },
  { name: "Extraction F/b Metal Bridge", cost: 8300 },
  { name: "Extraction F/b PFM Bridge", cost: 11300 },
  { name: "Extraction F/b Zirconia Bridge", cost: 20300 },
  { name: "Ceramic Veneer", cost: 9000 },
  { name: "Composite Veneer", cost: 3500 },
  { name: "Tooth Whitening", cost: 6000 },
  { name: "Tooth Splinting", cost: 2500 },
  { name: "Alveoloplasty", cost: 3000 },
  { name: "Biopsy", cost: 2500 },
  { name: "Bone Augmentation Surgery", cost: 8000 },
  { name: "Cyst Removal Surgery", cost: 7000 },
  { name: "Deep Curettage", cost: 2000 },
  { name: "Digital Mock up", cost: 2500 },
  { name: "Direct Sinus Lift Surgery with Bone Grafting", cost: 20000 },
  { name: "Indirect Sinus Lift Surgery with Bone Grafting", cost: 12000 },
  { name: "Enameloplasty", cost: 800 },
  { name: "Implant Supported Metal Crown", cost: 25000 },
  { name: "Implant Supported PFM Crown", cost: 28000 },
  { name: "Implant Supported Zirconia Crown", cost: 32000 },
  { name: "Implant Supported Metal Bridge", cost: 50000 },
  { name: "Implant Supported PFM Bridge", cost: 60000 },
  { name: "Implant Supported Zirconia Bridge", cost: 75000 },
  { name: "Implant Supported Denture", cost: 65000 },
  { name: "Implant Supported Over-Denture", cost: 70000 },
  { name: "Orthodontic Treatment", cost: 25000 },
  { name: "Orthodontic Treatment with Metal Braces", cost: 30000 },
  { name: "Orthodontic Treatment with Ceramic Braces", cost: 40000 },
  { name: "Orthodontic Treatment with Self-Ligating Metal Braces", cost: 45000 },
  { name: "Orthodontic Treatment with Self-Ligating Ceramic Braces", cost: 55000 },
  { name: "Orthodontic Treatment with Clear Aligners", cost: 85000 },
  { name: "Periodontal Surgery", cost: 8000 },
  { name: "Removable Partial Denture – Basic", cost: 1500 },
  { name: "Removable Partial Denture – Flexible", cost: 6000 },
  { name: "Cast Partial Denture", cost: 12000 },
  { name: "Complete Denture Basic", cost: 15000 },
  { name: "Complete Denture BPS", cost: 35000 },
  { name: "Complete Denture High Impact", cost: 25000 },
  { name: "Complete Denture Lucitone", cost: 28000 },
  { name: "Repair Complete Denture", cost: 1000 },
  { name: "Repair RPD", cost: 800 },
  { name: "Segment Re-attachment", cost: 2500 },
  { name: "Segment Re-attachment with RCT", cost: 5500 },
  { name: "Surgical Endodontics", cost: 6000 },
  { name: "Tooth Supported Over-Denture", cost: 25000 },
  { name: "Follow-Up", cost: 0 },
];

function TreatmentPlanClientOnly() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();
  useEffect(() => {
    if (currentSession?.role?.toLowerCase() === "receptionist") {
      alert("Access Denied: Treatment Planning is restricted to the Dentist.");
      navigate({ to: "/registration" });
    }
  }, [currentSession, navigate]);

  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const pts = getLocalPatients();
      return Array.isArray(pts) ? pts.filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  const [consultantsList, setConsultantsList] = useState<ConsultantDoctorProfile[]>(() => getLocalConsultantsDirectory());
  const [treatmentPlans, setTreatmentPlans] = useState<LocalTreatmentPlanRecord[]>(() => {
    try {
      const saved = localStorage.getItem(TREATMENT_PLANS_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // मास्टर एन्ट्रीजमधून रिअल-टाइम प्रोसिजर्स आणि दर वाचणे
  const [proceduresMaster, setProceduresMaster] = useState<{ name: string; cost: number }[]>(() => {
    try {
      const raw =
        localStorage.getItem("clinic_procedures_master") ||
        localStorage.getItem("clinic_master_procedures") ||
        localStorage.getItem(PROCEDURES_MASTER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .map((p: any) => {
              const procName = typeof p === "string" ? p : (p.name || p.procedureName || p.procedure || p.title || "");
              const procCost = typeof p === "object" ? Number(p.cost ?? p.defaultCost ?? p.charges ?? p.amount ?? 0) : 0;
              return { name: procName.trim(), cost: isNaN(procCost) ? 0 : procCost };
            })
            .filter((p) => p.name.length > 0);
        }
      }
    } catch (e) {
      console.error("Master procedures read error:", e);
    }
    return DEFAULT_PROCEDURES;
  });

  // मास्टर एन्ट्रीजमधील बदल तात्काळ सिंक करणे
  useEffect(() => {
    const handleSync = () => {
      try {
        const raw =
          localStorage.getItem("clinic_procedures_master") ||
          localStorage.getItem("clinic_master_procedures") ||
          localStorage.getItem(PROCEDURES_MASTER_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const fresh = parsed
              .map((p: any) => {
                const procName = typeof p === "string" ? p : (p.name || p.procedureName || p.procedure || p.title || "");
                const procCost = typeof p === "object" ? Number(p.cost ?? p.defaultCost ?? p.charges ?? p.amount ?? 0) : 0;
                return { name: procName.trim(), cost: isNaN(procCost) ? 0 : procCost };
              })
              .filter((p) => p.name.length > 0);
            if (fresh.length > 0) setProceduresMaster(fresh);
          }
        }
      } catch (err) {
        console.error("Master sync listener error:", err);
      }
    };
    window.addEventListener("storage", handleSync);
    window.addEventListener("clinic_master_entries_updated", handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("clinic_master_entries_updated", handleSync);
    };
  }, []);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [viewingPlan, setViewingPlan] = useState<LocalTreatmentPlanRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);
  const [universalWaPatient, setUniversalWaPatient] = useState<Patient | null>(null);

  // 🧠 ऑटो-इंटेलिजंट वापराची गणना आणि सॉर्टिंग स्टेट
  const [presetUsageCounts, setPresetUsageCounts] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(PROTOCOL_PRESET_USAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const sortedProtocolPresets = useMemo(() => {
    return [...ALL_PROTOCOL_PRESETS].sort((a, b) => {
      const countA = presetUsageCounts[a.procedure] || 0;
      const countB = presetUsageCounts[b.procedure] || 0;
      return countB - countA;
    });
  }, [presetUsageCounts]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    try {
      return localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
    } catch {
      return "";
    }
  });
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => getActiveEpisodeId());
  const [procedureRows, setProcedureRows] = useState<LocalProcedureRow[]>([
    { id: "proc_init", toothNo: "", procedure: "", cost: 0 },
  ]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [patientPreferredRows, setPatientPreferredRows] = useState<LocalProcedureRow[]>([
    { id: "pref_init", toothNo: "", procedure: "", cost: 0 },
  ]);
  const [patientPreferredDiscount, setPatientPreferredDiscount] = useState<number>(0);
  const [installments, setInstallments] = useState<{
    id: string;
    label?: string;
    amount: number;
    dueDate: string;
    status: "Pending" | "Paid";
    receiptNo?: string;
    paidDate?: string;
    paymentMode?: string;
  }[]>([]);
  const [installmentMode, setInstallmentMode] = useState<"stage_flexible" | "ortho_3rd_thu" | "ortho_3rd_sat" | "ortho_1st_thu" | "monthly_fixed">("stage_flexible");
  const [installmentCountInput, setInstallmentCountInput] = useState<number>(3);
  const [installmentAdvanceInput, setInstallmentAdvanceInput] = useState<number | "">("");
  const [isConsultantCase, setIsConsultantCase] = useState(false);

  // महिन्याचा ठराविक वार (उदा. ३ रा गुरुवार किंवा ३ रा शनिवार) काढणारे अचूक फंक्शन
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
  const [consultantDoctorName, setConsultantDoctorName] = useState("Consultant - Oral Surgeon");
  const [consultantPayoutType, setConsultantPayoutType] = useState<"percentage" | "fixed">("percentage");
  const [consultantSharePercent, setConsultantSharePercent] = useState<number>(35);
  const [consultantFixedFee, setConsultantFixedFee] = useState<number>(0);
  const [caseLabCost, setCaseLabCost] = useState<number>(0);
  const [caseMaterialCost, setCaseMaterialCost] = useState<number>(0);
  const [activeDropdownRowId, setActiveDropdownRowId] = useState<string | null>(null);
  const [activePrefDropdownRowId, setActivePrefDropdownRowId] = useState<string | null>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const prefContainerRef = useRef<HTMLDivElement>(null);
  const [toothModalTargetRowId, setToothModalTargetRowId] = useState<string | null>(null);
  const [toothModalIsPreferred, setToothModalIsPreferred] = useState<boolean>(false);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (tableContainerRef.current && !tableContainerRef.current.contains(event.target as Node)) {
        setActiveDropdownRowId(null);
      }
      if (prefContainerRef.current && !prefContainerRef.current.contains(event.target as Node)) {
        setActivePrefDropdownRowId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const getAutofetchedChartedTeeth = (patientId: string): string[] => {
    if (!patientId) return [];
    const foundTeeth = new Set<string>();
    try {
      const liveData = localStorage.getItem(CHARTED_TEETH_KEY);
      if (liveData) {
        const parsed = JSON.parse(liveData);
        if (Array.isArray(parsed)) {
          parsed.forEach((t) => foundTeeth.add(String(t)));
        }
      }
    } catch { }
    try {
      const savedRecs = localStorage.getItem(CLINICAL_RECORDS_KEY);
      if (savedRecs) {
        const records = JSON.parse(savedRecs);
        const patRecords = records.filter((r: any) => String(r.patientId) === String(patientId));
        if (patRecords.length > 0) {
          patRecords.sort((a: any, b: any) => {
            const dateA = a.date && a.date.includes("/") ? a.date.split("/").reverse().join("-") : a.date;
            const dateB = b.date && b.date.includes("/") ? b.date.split("/").reverse().join("-") : b.date;
            return new Date(dateB).getTime() - new Date(dateA).getTime();
          });
          const latestOData = patRecords[0].odontogramData || {};
          Object.keys(latestOData).forEach((k) => {
            if (latestOData[k]?.selected) {
              foundTeeth.add(String(k));
            }
          });
        }
      }
    } catch { }
    return Array.from(foundTeeth).sort((a, b) => Number(a) - Number(b));
  };

  const activeAutofetchedTeethList = useMemo(() => {
    return getAutofetchedChartedTeeth(selectedPatientId);
  }, [selectedPatientId, isModalOpen]);

  const populateRowsFromOdontogram = (patientId: string) => {
    let activeOdontData: Record<string, any> = {};

    try {
      const draftRaw = localStorage.getItem("clinic_pending_odontogram_treatment_draft");
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        if (String(draft.patientId) === String(patientId) && draft.teethData) {
          activeOdontData = draft.teethData;
        }
      }
    } catch (e) {
      console.error("Draft read error:", e);
    }

    if (Object.keys(activeOdontData).length === 0) {
      try {
        const rawRecs = localStorage.getItem("clinic_clinical_records_data");
        if (rawRecs) {
          const recs = JSON.parse(rawRecs);
          const pRec = recs.find((r: any) => String(r.patientId) === String(patientId));
          if (pRec && pRec.odontogramData) {
            activeOdontData = pRec.odontogramData;
          }
        }
      } catch (e) {
        console.error("Clinical record read error:", e);
      }
    }

    const chartedKeys = Object.keys(activeOdontData)
      .filter((k) => activeOdontData[k]?.selected)
      .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

    if (chartedKeys.length > 0) {
      const generatedRows: LocalProcedureRow[] = [];

      chartedKeys.forEach((toothStr, idx) => {
        const toothFinding = activeOdontData[toothStr] || {};
        // 🧠 कॉल क्लिनिकल डिसिजन इंजिन
        const resolved = resolveClinicalTreatmentOptions(toothStr, toothFinding, proceduresMaster);

        // 🌟 SQA FIX: 100% Strict Live Master Matching for Exact Procedure Cost
        const matchedProc = proceduresMaster.find(m => (m.name || "").trim().toLowerCase() === (resolved.primary.procedure || "").trim().toLowerCase());
        const liveCost = matchedProc ? matchedProc.cost : resolved.primary.defaultCost;

        const summaryText = `${toothFinding.notes || ""} ${Array.isArray(toothFinding.cariousSurfaces) ? toothFinding.cariousSurfaces.join(",") : ""} ${toothFinding.tender ? "Tender" : ""}`.trim();

        generatedRows.push({
          id: `proc_${Date.now()}_${idx}`,
          toothNo: toothStr,
          procedure: resolved.primary.procedure,
          cost: liveCost,
          findingSummary: summaryText || resolved.primary.procedure,
        });
      });

      setProcedureRows(generatedRows);
      setPatientPreferredRows(generatedRows.map((r) => ({ ...r, id: `pref_${r.id}` })));
    } else {
      setProcedureRows([
        { id: `proc_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
      ]);
      setPatientPreferredRows([
        { id: `pref_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
      ]);
    }
  };

  const applyProtocolPreset = (preset: { label: string; procedure: string }) => {
    // १. वापर क्रमांक (Usage Count) एकाने वाढवणे
    const currentCount = presetUsageCounts[preset.procedure] || 0;
    const updatedCounts = { ...presetUsageCounts, [preset.procedure]: currentCount + 1 };
    setPresetUsageCounts(updatedCounts);
    try {
      localStorage.setItem(PROTOCOL_PRESET_USAGE_KEY, JSON.stringify(updatedCounts));
    } catch {}

    // २. मास्टर कॅटलॉगमधून लाईव्ह फी शोधणे
    const matched = proceduresMaster.find(
      (p) => (p.name || "").toLowerCase() === preset.procedure.trim().toLowerCase()
    );
    const liveCost = matched ? matched.cost : 0;

    // ३. टेबलमध्ये प्रोसिजर आणि दर ॲड करणे
    const emptyRowIdx = procedureRows.findIndex((r) => !r.procedure.trim());
    if (emptyRowIdx >= 0) {
      setProcedureRows(
        procedureRows.map((r, i) =>
          i === emptyRowIdx ? { ...r, procedure: preset.procedure, cost: liveCost } : r
        )
      );
    } else {
      setProcedureRows([
        ...procedureRows,
        {
          id: `proc_${Date.now()}_${procedureRows.length + 1}`,
          toothNo: "",
          procedure: preset.procedure,
          cost: liveCost,
        },
      ]);
    }
  };

  const copyProposedToPreferred = () => {
    const validProposed = procedureRows.filter((r) => (r.procedure || "").trim().length > 0);
    if (validProposed.length === 0) {
      alert("No proposed treatments to copy yet.");
      return;
    }
    setPatientPreferredRows(validProposed.map((r) => ({ ...r, id: `pref_${Date.now()}_${Math.random()}` })));
    setPatientPreferredDiscount(discountAmount);
  };

  const loadExistingPlanIntoForm = (plan: LocalTreatmentPlanRecord) => {
    setEditingPlanId(plan.id);
    setSelectedPatientId(plan.patientId);
    const planNotes = String((plan as any).notes || "");
    if (planNotes.startsWith("Consultant:")) {
      setIsConsultantCase(true);
      setConsultantDoctorName(planNotes.replace("Consultant:", "").trim());
    } else {
      setIsConsultantCase(false);
    }
    setActivePatientId(plan.patientId);
    setCurrentEpisodeId(plan.episodeId || null);
    setActiveEpisodeId(plan.episodeId || null);
    try {
      localStorage.setItem("clinic_active_patient_id", plan.patientId);
    } catch { }
    setProcedureRows(plan.procedures && plan.procedures.length > 0 ? plan.procedures : [
      { id: `proc_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
    ]);
    setDiscountAmount(plan.discount || 0);
    if (plan.patientPreferredProcedures && plan.patientPreferredProcedures.length > 0) {
      setPatientPreferredRows(plan.patientPreferredProcedures);
      setPatientPreferredDiscount(plan.patientPreferredDiscount || 0);
    } else {
      setPatientPreferredRows(plan.procedures || [
        { id: `pref_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
      ]);
      setPatientPreferredDiscount(plan.discount || 0);
    }
    setInstallments(plan.installments || []);
    setIsModalOpen(true);
  };

  const openNewTreatmentPlan = (patIdToUse?: string, currentPlans = treatmentPlans) => {
    const pId = patIdToUse || localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    if (pId) {
      try { localStorage.setItem("clinic_active_patient_id", pId); } catch { }
      const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
      const patEps = safeEps.filter((e) => e && String(e.patientId) === String(pId));
      let activeEp = patEps.find((e) => e.status === "Active");
      if (!activeEp && patEps.length > 0) {
        activeEp = [...patEps].sort((a, b) => new Date(a?.startDate || 0).getTime() - new Date(b?.startDate || 0).getTime())[0];
      }
      if (!activeEp) {
        const patObj = patients.find((p) => String(p.id) === String(pId));
        const new1stVisitEp: EpisodeRecord = {
          id: `ep_1st_${Date.now()}`,
          patientId: pId,
          patientName: patObj?.name || "Patient",
          startDate: patObj?.createdAt || new Date().toISOString(),
          chiefComplaint: "1st Visit - Initial Consultation",
          status: "Active"
        };
        const updatedEps = [new1stVisitEp, ...safeEps];
        setEpisodes(updatedEps);
        try {
          localStorage.setItem("clinic_episodes_data", JSON.stringify(updatedEps));
          supabase.from("episodes").upsert({
            id: new1stVisitEp.id,
            patient_id: patIdToUse || pId,
            patient_name: new1stVisitEp.patientName,
            chief_complaint: new1stVisitEp.chiefComplaint,
            start_date: new1stVisitEp.startDate,
            status: "Active"
          }).then();
        } catch { }
        activeEp = new1stVisitEp;
      }
      if (activeEp) {
        setCurrentEpisodeId(activeEp.id);
        setActiveEpisodeId(activeEp.id);
      }
    }
    if (pId) {
      const existingTodayId = getSameDayTreatmentPlanId(currentPlans, pId);
      if (existingTodayId) {
        const existingPlan = currentPlans.find((tp) => tp.id === existingTodayId);
        if (existingPlan) {
          loadExistingPlanIntoForm(existingPlan);
          return;
        }
      }
    }
    setEditingPlanId(null);
    setDiscountAmount(0);
    setPatientPreferredDiscount(0);
    setInstallments([]);
    if (pId) {
      populateRowsFromOdontogram(pId);
    } else {
      setProcedureRows([
        { id: `proc_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
      ]);
      setPatientPreferredRows([
        { id: `pref_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
      ]);
    }
    setIsModalOpen(true);
  };

  useEffect(() => {
    async function loadFromCloud() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        if (cloudPts && cloudPts.length > 0) {
          setPatients(cloudPts);
        }
        const cloudEps = await syncEpisodesFromCloud().catch(() => []);
        setEpisodes(cloudEps || []);

        const localRaw = localStorage.getItem(TREATMENT_PLANS_KEY);
        const localList: LocalTreatmentPlanRecord[] = localRaw ? JSON.parse(localRaw) : [];

        const { data: tPlans, error } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });

        if (!error && Array.isArray(tPlans)) {
          const cloudList: LocalTreatmentPlanRecord[] = tPlans.map((p: any) => {
            const rawProcs = Array.isArray(p.procedures) ? p.procedures : (Array.isArray(p.items) ? p.items : []);
            const rawPref = Array.isArray(p.patient_preferred_procedures)
              ? p.patient_preferred_procedures
              : (Array.isArray(p.patientPreferredProcedures) ? p.patientPreferredProcedures : rawProcs);
            return {
              id: String(p.id),
              episodeId: p.episode_id || p.episodeId || undefined,
              patientId: String(p.patient_id || p.patientId || ""),
              patientName: p.patient_name || p.patientName || "",
              registrationId: p.registration_id || p.registrationId || "",
              date: String(p.date || ""),
              procedures: rawProcs,
              estimatedTotal: Number(p.estimated_total ?? p.estimatedTotal ?? 0),
              discount: Number(p.discount ?? 0),
              finalTreatmentCost: Number(p.final_treatment_cost ?? p.finalTreatmentCost ?? 0),
              patientPreferredProcedures: rawPref,
              patientPreferredEstimatedTotal: Number(p.patient_preferred_estimated_total ?? p.patientPreferredEstimatedTotal ?? p.estimated_total ?? 0),
              patientPreferredDiscount: Number(p.patient_preferred_discount ?? p.patientPreferredDiscount ?? p.discount ?? 0),
              patientPreferredFinalCost: Number(p.patient_preferred_final_cost ?? p.patientPreferredFinalCost ?? p.final_treatment_cost ?? 0),
              installments: Array.isArray(p.installments) ? p.installments : [],
            };
          });

          const planMap = new Map<string, LocalTreatmentPlanRecord>();
          cloudList.forEach((cp) => planMap.set(cp.id, cp));
          localList.forEach((lp) => planMap.set(lp.id, lp));

          const combined = Array.from(planMap.values()).sort(
            (a, b) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime()
          );

          setTreatmentPlans(combined);
          localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(combined));
        } else if (localList.length > 0) {
          setTreatmentPlans(localList);
        }
      } catch (e) {
        console.error("Cloud sync error in treatment plan:", e);
      } finally {
        setLoading(false);
      }
    }
    loadFromCloud();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PROCEDURES_MASTER_KEY, JSON.stringify(proceduresMaster));
    } catch (e) {
      console.error(e);
    }
  }, [proceduresMaster]);

  useEffect(() => {
    if (!loading) {
      try {
        const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
        if (lockedId) {
          setSelectedPatientId(lockedId);
          setActivePatientId(lockedId);
          setCurrentEpisodeId(getActiveEpisodeId());
        }
        const autoOpen = localStorage.getItem("clinic_auto_open_treatment_plan");
        const directEditPlanId = localStorage.getItem("clinic_direct_edit_treatment_plan_id");

        if (directEditPlanId) {
          localStorage.removeItem("clinic_direct_edit_treatment_plan_id");
          const matchPlan = treatmentPlans.find((tp) => String(tp.id) === String(directEditPlanId));
          if (matchPlan) {
            loadExistingPlanIntoForm(matchPlan);
          } else {
            openNewTreatmentPlan(lockedId || "", treatmentPlans);
          }
        } else if (autoOpen === "true") {
          localStorage.removeItem("clinic_auto_open_treatment_plan");
          openNewTreatmentPlan(lockedId || "", treatmentPlans);
        }
      } catch { }
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      setCurrentEpisodeId(getActiveEpisodeId());

      // Clinical Records मधील Odontogram मधून आलेले दात आपोआप ट्रीटमेंट प्लॅनमध्ये घेणे
      try {
        const draftRaw = localStorage.getItem("clinic_pending_odontogram_treatment_draft");
        if (draftRaw) {
          const draft = JSON.parse(draftRaw);
          if (draft && String(draft.patientId) === String(lockedId) && draft.teethData) {
            const chartedKeys = Object.keys(draft.teethData).filter((k) => draft.teethData[k]?.selected);
            if (chartedKeys.length > 0) {
              localStorage.setItem("clinic_active_charted_teeth", JSON.stringify(chartedKeys.map(Number)));
            }
          }
        }
      } catch (err) {
        console.error("Treatment plan odontogram sync error:", err);
      }

      openNewTreatmentPlan(lockedId || "", treatmentPlans);
    };
    const handlePatientChange = () => {
      const activeId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (activeId) {
        setSelectedPatientId(activeId);
      }
      setCurrentEpisodeId(getActiveEpisodeId());
    };
    window.addEventListener("clinic_active_patient_changed", handlePatientChange);
    window.addEventListener("clinic_trigger_treatment_plan_modal", handleTrigger);
    return () => {
      window.removeEventListener("clinic_trigger_treatment_plan_modal", handleTrigger);
      window.removeEventListener("clinic_active_patient_changed", handlePatientChange);
    };
  }, [treatmentPlans]);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  const handlePatientSelectChange = (patId: string) => {
    setSelectedPatientId(patId);
    setActivePatientId(patId);
    try {
      localStorage.setItem("clinic_active_patient_id", patId);
    } catch { }
    if (patId) {
      const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
      const patEps = safeEps.filter((e) => e && String(e.patientId) === String(patId));
      let activeEp = patEps.find((e) => e.status === "Active");
      if (!activeEp && patEps.length > 0) {
        activeEp = [...patEps].sort((a, b) => new Date(a?.startDate || 0).getTime() - new Date(b?.startDate || 0).getTime())[0];
      }
      if (!activeEp) {
        const patObj = patients.find((p) => String(p.id) === String(patId));
        const new1stVisitEp: EpisodeRecord = {
          id: `ep_1st_${Date.now()}`,
          patientId: patId,
          patientName: patObj?.name || "Patient",
          startDate: patObj?.createdAt || new Date().toISOString(),
          chiefComplaint: "1st Visit - Initial Consultation",
          status: "Active"
        };
        const updatedEps = [new1stVisitEp, ...safeEps];
        setEpisodes(updatedEps);
        try {
          localStorage.setItem("clinic_episodes_data", JSON.stringify(updatedEps));
          supabase.from("episodes").upsert({
            id: new1stVisitEp.id,
            patient_id: patId,
            patient_name: new1stVisitEp.patientName,
            chief_complaint: new1stVisitEp.chiefComplaint,
            start_date: new1stVisitEp.startDate,
            status: "Active"
          }).then();
        } catch { }
        activeEp = new1stVisitEp;
      }
      if (activeEp) {
        setCurrentEpisodeId(activeEp.id);
        setActiveEpisodeId(activeEp.id);
      }
    } else {
      setCurrentEpisodeId(null);
      setActiveEpisodeId(null);
    }
    if (patId && !editingPlanId) {
      populateRowsFromOdontogram(patId);
    }
  };

  const handleAddRow = () => {
    setProcedureRows([
      ...procedureRows,
      { id: `proc_${Date.now()}_${procedureRows.length + 1}`, toothNo: "", procedure: "", cost: 0 },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (procedureRows.length > 1) {
      setProcedureRows(procedureRows.filter((r) => r.id !== id));
    }
  };

  const handleProcedureChange = (id: string, text: string) => {
    const safeText = text || "";
    const trimmed = safeText.trim().toLowerCase();

    // Fakt 100% exact match asel tarach fee lagel, ardhvat typing darmiyan fee 0 rahil
    const exactMatch = proceduresMaster.find(
      (p) => (p.name || "").trim().toLowerCase() === trimmed
    );

    setProcedureRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        return {
          ...r,
          procedure: safeText,
          // Exact match zala tar fee yeil, ardhvat typing chalu astana fee automatic bharli jaanaar nahi
          cost: exactMatch ? exactMatch.cost : 0,
        };
      })
    );
  };

  const handleProcedureSelect = (id: string, item: { name: string; cost: number }) => {
    setProcedureRows(
      procedureRows.map((r) =>
        r.id === id ? { ...r, procedure: item.name, cost: item.cost } : r
      )
    );
    setActiveDropdownRowId(null);
  };

  const handleCostChange = (id: string, rawVal: string) => {
    const parsed = rawVal === "" ? 0 : Number(rawVal.replace(/^0+/, "") || 0);
    setProcedureRows(
      procedureRows.map((r) => (r.id === id ? { ...r, cost: parsed } : r))
    );
  };

  const handleToothNoChange = (id: string, toothNo: string) => {
    setProcedureRows(
      procedureRows.map((r) => (r.id === id ? { ...r, toothNo } : r))
    );
  };

  const handleAddPrefRow = () => {
    setPatientPreferredRows([
      ...patientPreferredRows,
      { id: `pref_${Date.now()}_${patientPreferredRows.length + 1}`, toothNo: "", procedure: "", cost: 0 },
    ]);
  };

  const handleRemovePrefRow = (id: string) => {
    if (patientPreferredRows.length > 1) {
      setPatientPreferredRows(patientPreferredRows.filter((r) => r.id !== id));
    }
  };

  const handlePrefProcedureChange = (id: string, text: string) => {
    const safeText = text || "";
    const matched = proceduresMaster.find(
      (p) => (p.name || "").toLowerCase() === safeText.trim().toLowerCase()
    );
    setPatientPreferredRows(
      patientPreferredRows.map((r) =>
        r.id === id ? { ...r, procedure: safeText, cost: matched ? matched.cost : r.cost } : r
      )
    );
  };

  const handlePrefProcedureSelect = (id: string, item: { name: string; cost: number }) => {
    setPatientPreferredRows(
      patientPreferredRows.map((r) =>
        r.id === id ? { ...r, procedure: item.name, cost: item.cost } : r
      )
    );
    setActivePrefDropdownRowId(null);
  };

  const handlePrefCostChange = (id: string, rawVal: string) => {
    const parsed = rawVal === "" ? 0 : Number(rawVal.replace(/^0+/, "") || 0);
    setPatientPreferredRows(
      patientPreferredRows.map((r) => (r.id === id ? { ...r, cost: parsed } : r))
    );
  };

  const handlePrefToothNoChange = (id: string, toothNo: string) => {
    setPatientPreferredRows(
      patientPreferredRows.map((r) => (r.id === id ? { ...r, toothNo } : r))
    );
  };

  const estimatedTotalCost = procedureRows.reduce((sum, item) => sum + Math.max(0, Number(item.cost) || 0), 0);
  const safeDiscount = Math.min(estimatedTotalCost, Math.max(0, Number(discountAmount) || 0));
  const finalTreatmentCost = Math.max(0, estimatedTotalCost - safeDiscount);

  const preferredEstimatedTotal = patientPreferredRows.reduce((sum, item) => sum + Math.max(0, Number(item.cost) || 0), 0);
  const effectivePrefDiscount = Math.min(
    preferredEstimatedTotal,
    Math.max(0, Number(discountAmount) || 0)
  );
  const preferredFinalCost = Math.max(0, preferredEstimatedTotal - effectivePrefDiscount);

  const handleSaveTreatmentPlan = async (proceedToConsent: boolean = false) => {
    const patId = selectedPatientId || (typeof getActivePatientId === "function" ? getActivePatientId() : "") || (patients.length > 0 ? patients[0].id : "");
    const pat = patients.find((p) => String(p.id) === String(patId));
    if (!patId || !pat) {
      alert("Please select a valid patient first.");
      return;
    }

    try {
      const validRows = procedureRows.filter((r) => (r.procedure || "").trim().length > 0);
      const rowsToSave = validRows.length > 0 ? validRows : procedureRows;
      const validPrefRows = patientPreferredRows.filter((r) => (r.procedure || "").trim().length > 0);
      const prefRowsToSave = validPrefRows.length > 0 ? validPrefRows : rowsToSave;

      const updatedMaster = [...proceduresMaster];
      [...validRows, ...validPrefRows].forEach((r) => {
        const trimmedName = (r.procedure || "").trim();
        const existingIdx = updatedMaster.findIndex(
          (m) => (m.name || "").toLowerCase() === trimmedName.toLowerCase()
        );
        if (existingIdx >= 0) {
          if (r.cost > 0) {
            updatedMaster[existingIdx] = { name: updatedMaster[existingIdx].name, cost: r.cost };
          }
        } else if (trimmedName) {
          updatedMaster.push({ name: trimmedName, cost: r.cost });
        }
      });
      setProceduresMaster(updatedMaster);
      localStorage.setItem(PROCEDURES_MASTER_KEY, JSON.stringify(updatedMaster));

      const planId = editingPlanId || `plan_${Date.now()}`;
      const dNow = new Date();
      const localTodayIso = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, "0")}-${String(dNow.getDate()).padStart(2, "0")}`;
      const existingPlanObj = treatmentPlans.find((tp) => tp.id === planId);
      const todayIso = existingPlanObj?.date || localTodayIso;

      const newPlan: LocalTreatmentPlanRecord = {
        id: planId,
        episodeId: currentEpisodeId || undefined,
        patientId: patId,
        patientName: pat?.name || "",
        registrationId: pat?.registrationId || "",
        date: todayIso,
        procedures: rowsToSave,
        estimatedTotal: estimatedTotalCost,
        discount: discountAmount,
        finalTreatmentCost,
        patientPreferredProcedures: prefRowsToSave,
        patientPreferredEstimatedTotal: preferredEstimatedTotal,
        patientPreferredDiscount: effectivePrefDiscount,
        patientPreferredFinalCost: preferredFinalCost,
        installments,
      };

      let updatedList: LocalTreatmentPlanRecord[];
      const existingIdx = treatmentPlans.findIndex((tp) => tp.id === planId);
      if (existingIdx >= 0) {
        updatedList = treatmentPlans.map((tp, i) => (i === existingIdx ? newPlan : tp));
      } else {
        updatedList = [newPlan, ...treatmentPlans];
      }
      setTreatmentPlans(updatedList);
      localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(updatedList));

      const payload: any = {
        id: planId,
        episode_id: currentEpisodeId || null,
        patient_id: patId,
        patient_name: pat?.name || "",
        registration_id: pat?.registrationId || "",
        date: todayIso,
        procedures: rowsToSave,
        items: rowsToSave,
        estimated_total: Number(estimatedTotalCost || 0),
        discount: Number(safeDiscount || 0),
        final_treatment_cost: Number(finalTreatmentCost || 0),
        patient_preferred_procedures: prefRowsToSave,
        patient_preferred_estimated_total: Number(preferredEstimatedTotal || 0),
        patient_preferred_discount: Number(effectivePrefDiscount || 0),
        patient_preferred_final_cost: Number(preferredFinalCost || 0),
        notes: isConsultantCase ? `Consultant: ${consultantDoctorName}` : "",
        installments,
      };

      // 🌟 PHASE 3 AUDIT FIX: Prevent offline crash & silent ledger failure
      try {
        const { error: supaErr } = await supabase.from("treatment_plans").upsert(payload);
        if (supaErr) throw supaErr;
      } catch (err) {
        const qRaw = localStorage.getItem("clinic_pending_sync_queue");
        const queue = qRaw ? JSON.parse(qRaw) : [];
        queue.push({ id: `q_${Date.now()}`, table: "treatment_plans", payload, timestamp: Date.now() });
        localStorage.setItem("clinic_pending_sync_queue", JSON.stringify(queue));
      }

      const hasValidPref = validPrefRows.length > 0;
      const effectiveTreatmentCharge = Number(hasValidPref ? preferredFinalCost : finalTreatmentCost) || 0;

      // 🌟 कन्सल्टंट केस असल्यास थेट Payout लेजरमध्ये अचूक नोंद करणे
      if (isConsultantCase && patId) {
        try {
          const cleanDocName = consultantDoctorName.split(" (")[0];
          const matchedC = consultantsList.find((c: any) => c.name === cleanDocName || `${c.name} (${c.specialty})` === consultantDoctorName);
          const pType = matchedC?.payoutType || (matchedC?.fixedFee ? "fixed" : "percentage");
          const rate = pType === "percentage" ? (matchedC?.defaultSharePercent || 35) : 0;
          const fixed = pType === "fixed" ? (matchedC?.fixedFee || 0) : 0;
          const fee = pType === "percentage" 
            ? Math.round((effectiveTreatmentCharge * rate) / 100)
            : fixed;
          const retained = Math.max(0, effectiveTreatmentCharge - fee);

          await supabase.from("consultant_payouts").upsert({
            id: `payout_tp_${planId}`,
            episode_id: currentEpisodeId || null,
            patient_id: patId,
            consultant_name: cleanDocName,
            total_treatment_fee: effectiveTreatmentCharge,
            payout_type: pType,
            payout_rate: rate,
            consultant_fee: fee,
            clinic_retained_amount: retained,
            payment_status: "pending",
            updated_at: new Date().toISOString(),
          });
        } catch (cErr) {
          console.warn("Consultant payout sync warning:", cErr);
        }
      }
      
      const updatedPatients = patients.map((p) => {
        if (String(p.id) === String(patId)) {
          const consult = (p as any).isComplimentary || (p as any).waiveConsultation ? 0 : (Number((p as any).consultationFee) || 200);
          const iopa = (p as any).waiveIopa ? 0 : (Number((p as any).iopaCharges) || 0);
          // 🛡️ SQA FINANCIAL LEDGER SYNC FIX: Sum other episodes' treatment plans so multi-episode historical charges are never wiped out
          const otherPlansCost = treatmentPlans
            .filter((tp) => String(tp.patientId) === String(patId) && tp.id !== planId && (currentEpisodeId ? tp.episodeId !== currentEpisodeId : true))
            .reduce((sum, tp) => sum + (Number(tp.patientPreferredFinalCost ?? tp.finalTreatmentCost ?? 0)), 0);
          const totalCharges = Number(consult) + Number(iopa) + Number(otherPlansCost) + Number(effectiveTreatmentCharge);
          const totalPaid = Number((p as any).totalPaid) || 0;
          const outstandingBalance = Math.max(0, totalCharges - totalPaid);

          const updatedPatientObj = {
            ...p,
            treatmentCharges: effectiveTreatmentCharge,
            totalCharges,
            totalPaid,
            outstandingBalance,
          };

          // क्लाउडवर सुद्धा अचूक बॅलन्स अपडेट करणे
          supabase.from("patients").update({
            treatment_charges: effectiveTreatmentCharge,
            total_charges: totalCharges,
            total_paid: totalPaid,
            outstanding_balance: outstandingBalance,
          }).eq("id", patId).then();

          return updatedPatientObj;
        }
        return p;
      });

      // 🌟 Treatment Plan मधील Discount थेट Billing Module साठी सिंक करणे
      try {
        const effectiveDiscount = Number(
          hasValidPref ? effectivePrefDiscount : safeDiscount
        ) || 0;
        const transferPayload = {
          patientId: patId,
          discount: effectiveDiscount,
          items: prefRowsToSave,
          finalCost: effectiveTreatmentCharge,
          timestamp: Date.now(),
        };
        localStorage.setItem("clinic_last_workdone_transfer", JSON.stringify(transferPayload));
      } catch (e) {}

      setPatients(updatedPatients);
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatients));
      window.dispatchEvent(new Event("clinic_active_patient_changed"));
      window.dispatchEvent(new Event("clinic_bills_updated"));
      setActivePatientId(patId);
      localStorage.setItem("clinic_active_patient_id", patId);
      if (currentEpisodeId) {
        localStorage.setItem("clinic_active_episode_id", currentEpisodeId);
      }
      setIsModalOpen(false);
      if (proceedToConsent) {
        localStorage.setItem("clinic_auto_open_consent", "true");
        navigate({ to: "/consents" });
        setTimeout(() => {
          window.dispatchEvent(new Event("clinic_active_patient_changed"));
          window.dispatchEvent(new Event("clinic_trigger_consent_modal"));
        }, 100);
      }
    } catch (e) {
      console.error("Save treatment plan error:", e);
      alert("Failed to save treatment plan.");
    }
  };

  const handleDeletePlan = async (planId: string) => {
    if (!confirm("Are you sure you want to delete this treatment plan?")) return;
    const updated = treatmentPlans.filter((p) => p.id !== planId);
    setTreatmentPlans(updated);
    localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(updated));
    try {
      await supabase.from("treatment_plans").delete().eq("id", planId);
    } catch (e) {
      console.error("Supabase treatment plan delete error:", e);
    }
  };
  // ✅ १-क्लिक थेट ट्रीटमेंट प्लॅन व एस्टिमेट डिस्पॅच (अचूक मोबाईल नंबर डिटेक्ट करणारा कोड)
  const handleSendTreatmentPlanWhatsApp = (plan: LocalTreatmentPlanRecord) => {
    // १. पेशंट शोधण्याचा सर्वात मजबूत मार्ग (ID, नाव किंवा नोंदणी क्रमांकावरून)
    const allPts = Array.isArray(patients) ? patients : [];
    const targetKey = String(plan.patientId || (plan as any).patient_id || plan.registrationId || "").trim();
    const planName = String(plan.patientName || (plan as any).patient_name || "").trim().toLowerCase();

    let matchedPat = allPts.find(
      (p) => String(p.id).trim() === targetKey || 
             String(p.registrationId || (p as any).reg_number || "").trim() === targetKey
    );

    if (!matchedPat && planName) {
      matchedPat = allPts.find((p) => (p.name || "").trim().toLowerCase() === planName);
    }

    // २. मोबाईल नंबर मिळवणे
    let finalMobile = matchedPat?.mobile || (plan as any).mobile || (plan as any).patient_mobile || "";
    finalMobile = String(finalMobile).replace(/\D/g, "");
    if (finalMobile.length > 10) finalMobile = finalMobile.slice(-10);

    // ३. जर तरीही मोबाईल नंबर नसेल तर थेट डॉक्टरांना विचारणे (कधीही बटण स्तब्ध राहणार नाही)
    if (finalMobile.length !== 10) {
      const entered = prompt(
        `रुग्णाचा (${plan.patientName || "Patient"}) १० अंकी मोबाईल नंबर सापडला नाही.\nकृपया रुग्णाचा १० अंकी WhatsApp नंबर टाका:`,
        ""
      );
      if (!entered) return;
      finalMobile = entered.replace(/\D/g, "").slice(-10);
      if (finalMobile.length !== 10) {
        alert("कृपया वैध १० अंकी मोबाईल नंबर टाका.");
        return;
      }
    }

    const patientToSend: Patient = {
      id: matchedPat?.id || plan.patientId || `pat_${Date.now()}`,
      name: matchedPat?.name || plan.patientName || "Patient",
      registrationId: matchedPat?.registrationId || plan.registrationId || "—",
      mobile: finalMobile,
    } as Patient;

    // ४. स्वीकारलेल्या ताज्या उपचारांची यादी तयार करणे
    const procsList = (Array.isArray(plan.patientPreferredProcedures) && plan.patientPreferredProcedures.length > 0)
      ? plan.patientPreferredProcedures
      : (Array.isArray(plan.procedures) ? plan.procedures : []);

    const planLines = procsList.length > 0
      ? procsList.map((it: any, i: number) => {
          const toothStr = it.toothNo || it.tooth ? `Tooth #${it.toothNo || it.tooth}` : "General";
          const procName = it.procedure || it.procedureName || it.treatmentName || "Dental Procedure";
          const costVal = Number(it.cost || it.charges || 0);
          return `  ${i + 1}. *${toothStr}:* ${procName} (₹${costVal.toLocaleString("en-IN")})`;
        }).join("\n")
      : "  • Comprehensive Dental Examination & Restoration";

    const finalEstimate = Number(
      plan.patientPreferredFinalCost ?? 
      (plan as any).patient_preferred_final_cost ?? 
      plan.finalTreatmentCost ?? 
      (plan as any).final_treatment_cost ?? 
      plan.patientPreferredEstimatedTotal ?? 
      plan.estimatedTotal ?? 
      0
    );
    setActivePatientId(patientToSend.id);
    try {
      localStorage.setItem("clinic_active_patient_id", patientToSend.id);
    } catch { }
    // ५. थेट व्हॉट्सॲपवर पाठवणे
    directLaunchClinicWhatsApp(patientToSend, "treatment_plan_summary", {
      planDetails: planLines,
      totalEstimate: finalEstimate,
    });
  };

  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();
  const validPlans = useMemo(() => {
    return treatmentPlans
      .filter((tp) => {
        const hasProposed = Array.isArray(tp.procedures) && tp.procedures.some((p) => (p.procedure || "").trim().length > 0 || (Number(p.cost) || 0) > 0);
        const hasPreferred = Array.isArray(tp.patientPreferredProcedures) && tp.patientPreferredProcedures.some((p) => (p.procedure || "").trim().length > 0 || (Number(p.cost) || 0) > 0);
        const hasCost = (Number(tp.estimatedTotal) || 0) > 0 || (Number(tp.finalTreatmentCost) || 0) > 0;
        return hasProposed || hasPreferred || hasCost;
      })
      .sort((a, b) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime());
  }, [treatmentPlans]);

  const filteredPlans = validPlans.filter((tp) => {
    if (!safeSearchTerm) return true;
    const pat = patients.find((p) => String(p.id) === String(tp.patientId));
    const patName = (pat?.name || tp.patientName || "").toLowerCase();
    const patRegId = (pat?.registrationId || tp.registrationId || "").toLowerCase();
    const planDate = (tp.date || "").toLowerCase();
    const epId = (tp.episodeId || "").toLowerCase();
    const procs = Array.isArray(tp.procedures) ? tp.procedures : [];
    return (
      patName.includes(safeSearchTerm) ||
      patRegId.includes(safeSearchTerm) ||
      planDate.includes(safeSearchTerm) ||
      epId.includes(safeSearchTerm) ||
      procs.some((pr) => (pr.procedure || "").toLowerCase().includes(safeSearchTerm))
    );
  });

  const activeEp = episodes.find((e) => e.id === currentEpisodeId);
  const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingPlanId && !currentEpisodeId);
  return (
    <div className="space-y-6 font-sans text-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <ClipboardList className="size-3 text-blue-600" />
            Treatment Estimation &amp; Sequencing
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Treatment Plans &amp; Estimations</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openNewTreatmentPlan()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
        >
          <Plus className="size-3.5" />
          <span>+ Create Treatment Plan</span>
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search treatment plans by Patient Name, Registration ID, Date, or Treatment..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
        />
        {searchTerm && (
          <button type="button" onClick={() => setSearchTerm("")} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="size-4" />
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-3.5 py-3.5 w-12 text-center">#</th>
                <th className="px-5 py-3.5 min-w-[220px]">Patient Profile</th>
                <th className="px-4 py-3.5">Proposed Plan</th>
                <th className="px-4 py-3.5">Patient Accepted Plan</th>
                <th className="px-4 py-3.5 text-right w-24">Est. Total</th>
                <th className="px-4 py-3.5 text-right w-28">Accepted Cost</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    Syncing treatment plans from cloud...
                  </td>
                </tr>
              ) : filteredPlans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No treatment plans created yet. Click &quot;+ Create Treatment Plan&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPlans.map((plan, idx) => {
                  const targetPatientKey = plan.patientId || (plan as any).patient_id || plan.registrationId || (plan as any).registration_id;
                  const pat = findPatientMatch(patients, targetPatientKey) || patients.find((p) => String(p.id) === String(targetPatientKey) || String(p.registrationId) === String(targetPatientKey));

                  const planProcs = Array.isArray(plan.procedures) ? plan.procedures : [];
                  const prefProcs = Array.isArray(plan.patientPreferredProcedures) && plan.patientPreferredProcedures.length > 0
                    ? plan.patientPreferredProcedures 
                    : planProcs;

                  const fallbackEstimated = planProcs.reduce((s: number, r: any) => s + (Number(r?.cost || r?.charges) || 0), 0);
                  const displayEstTotal = Number(plan.estimatedTotal ?? (plan as any).estimated_total ?? fallbackEstimated) || 0;

                  const fallbackAccepted = prefProcs.reduce((s: number, r: any) => s + (Number(r?.cost || r?.charges) || 0), 0);
                  const acceptedDiscount = Number(plan.patientPreferredDiscount ?? (plan as any).patient_preferred_discount ?? plan.discount ?? 0);
                  const displayAcceptedCost = Number(
                    plan.patientPreferredFinalCost ?? 
                    (plan as any).patient_preferred_final_cost ?? 
                    plan.finalTreatmentCost ?? 
                    (plan as any).final_treatment_cost ?? 
                    Math.max(0, fallbackAccepted - acceptedDiscount)
                  ) || 0;

                  const matchedEpisode = episodes.find((e) => e.id === plan.episodeId);

                  return (
                    <tr key={plan.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <div className="font-extrabold text-slate-900 text-sm leading-tight">
                            {pat?.name || plan.patientName || (plan as any).patient_name || "Unknown Patient"}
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
                              ID: {pat?.registrationId || plan.registrationId || (plan as any).registration_id || "—"}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 font-semibold pt-0.5">
                            📅 Date of Plan: <span className="text-slate-900 font-bold">{plan.date}</span>
                          </div>
                          {matchedEpisode ? (
                            <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[170px] truncate" title={matchedEpisode.chiefComplaint}>
                              Case: {matchedEpisode.chiefComplaint}
                            </div>
                          ) : plan.episodeId ? (
                            <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[170px] truncate">
                              Case: {plan.episodeId.startsWith("ep_") || plan.episodeId.includes("-") ? "1st Visit - Consultation" : plan.episodeId}
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {planProcs.map((item: any, pIdx: number) => (
                            <span key={item.id || pIdx} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-medium">
                              #{item.toothNo || item.tooth || "—"}: {item.procedure || item.procedureName || item.treatmentName}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {prefProcs.map((item: any, pIdx: number) => (
                            <span key={item.id || pIdx} className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                              #{item.toothNo || item.tooth || "—"}: {item.procedure || item.procedureName || item.treatmentName}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-right text-slate-700 font-bold tabular-nums">
                        ₹{displayEstTotal}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-bold text-right text-emerald-700 tabular-nums">
                        <span className="bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                          ₹{displayAcceptedCost}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => setViewingPlan(plan)}
                          onEdit={() => loadExistingPlanIntoForm(plan)}
                          onPrint={() => {
                            setViewingPlan(plan);
                            setTimeout(() => window.print(), 200);
                          }}
                          onShare={() => {
                            handleSendTreatmentPlanWhatsApp(plan);
                          }}
                          onDelete={() => handleDeletePlan(plan.id)}
                          viewTitle="View Plan"
                          editTitle="Edit Plan"
                          printTitle="Print Estimate"
                          shareTitle="Share via WhatsApp"
                          deleteTitle="Delete Plan"
                          deleteDescription={`Deleting treatment plan for ${pat?.name || plan.patientName || "Patient"} (${plan.date}) is restricted to the clinic owner. Please enter administrator password:`}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-5xl rounded-3xl bg-white shadow-2xl border border-slate-200 flex flex-col max-h-[94vh] overflow-hidden text-xs">
            {isHistoricalReadOnly && (
              <div className="bg-amber-100 border-b border-amber-200 px-4 py-2.5 flex items-center justify-center gap-2 text-amber-900 shadow-inner shrink-0">
                <Clock className="size-4 shrink-0" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  Time Machine Mode: You are viewing a historical or closed episode. This treatment plan is locked (Read-Only) to prevent overwriting past estimates.
                </span>
              </div>
            )}
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <FlaskConical className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {editingPlanId ? "Edit Treatment Plan & Estimation" : "Add Treatment Plan & Estimation"}
                  </h2>
                  <p className="text-[10px] text-slate-500 font-medium">Doctor proposed assessment &amp; Patient preferred accepted schedule</p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-lg hover:bg-slate-100">
                <X className="size-4" />
              </button>
            </div>
            <div className={`p-5 space-y-5 overflow-y-auto ${isHistoricalReadOnly ? "opacity-90" : ""}`}>
              {/* 🌟 1. CONCISE SINGLE-LINE HERO STRIP (PROPERLY DISTRIBUTED) */}
              {/* 🌟 SQA FIX: Uniformly distributed Single-Line Patient Profile, Change Patient & Case Selector */}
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
                    {patients.map((p) => (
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
                      value={currentEpisodeId || "legacy"}
                      onChange={(e) => {
                        const val = e.target.value === "legacy" ? null : e.target.value;
                        setCurrentEpisodeId(val);
                        setActiveEpisodeId(val);
                      }}
                      className="bg-transparent text-xs font-bold text-amber-950 outline-none cursor-pointer w-full truncate"
                    >
                      {Array.isArray(episodes) && episodes.filter((ep) => String(ep?.patientId) === String(selectedPatientId)).length === 0 && (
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
                
                {activeAutofetchedTeethList.length > 0 && (
                  <div className="bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg text-indigo-900 text-[11px] font-bold flex items-center gap-1 shadow-2xs ml-auto">
                    <Layers className="size-3 text-indigo-600 shrink-0" />
                    <span>Charted: {activeAutofetchedTeethList.map((t) => `#${t}`).join(", ")}</span>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-blue-900 flex items-center gap-1.5 uppercase tracking-wider">
                    <Zap className="size-3.5 text-blue-600" />
                    Chairside Presets
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {[...proceduresMaster]
                    .sort((a, b) => {
                      const countA = presetUsageCounts[a.name] || 0;
                      const countB = presetUsageCounts[b.name] || 0;
                      return countB - countA;
                    })
                    .map((procItem) => {
                      const usage = presetUsageCounts[procItem.name] || 0;
                      return (
                        <button
                          key={procItem.name}
                          type="button"
                          onClick={() => applyProtocolPreset({ label: procItem.name, procedure: procItem.name })}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold text-xs shadow-2xs transition cursor-pointer border ${
                            usage > 0
                              ? "bg-white hover:bg-blue-100/80 border-blue-300 text-blue-950 font-extrabold"
                              : "bg-slate-50/80 hover:bg-white border-slate-200 text-slate-700"
                          }`}
                          title="Click to add to treatment table"
                        >
                          <span>+ {procItem.name}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="space-y-3" ref={tableContainerRef}>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-blue-600" />
                      1. Doctor Recommended Treatment Plan ({procedureRows.length})
                    </span>
                    <p className="text-[10px] text-slate-400">Complete clinical diagnostic recommendation</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddRow()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 px-3 py-1.5 text-xs font-bold shadow-2xs transition-all cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    + Add Proposed Item
                  </button>
                </div>
                <div className="rounded-2xl border border-slate-200 overflow-visible bg-white shadow-xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                      <tr>
                        <th className="p-3 w-12 text-center">#</th>
                        <th className="p-3 w-32">Tooth No.</th>
                        <th className="p-3">Proposed Treatment</th>
                        <th className="p-3 w-32 text-right">Standard Fee (₹)</th>
                        <th className="p-3 w-12 text-right"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {procedureRows.map((row, idx) => {
                        const inputQuery = (row.procedure || "").trim().toLowerCase();
                        
                        // केस-इन्सेंसिटिव्ह शोध आणि क्लिक/वापर मोजणीनुसार (Usage Count) क्रमवारी
                        const matchingProcedures = proceduresMaster
                          .filter((m) => !inputQuery || (m.name || "").toLowerCase().includes(inputQuery))
                          .sort((a, b) => {
                            const countA = presetUsageCounts[a.name] || 0;
                            const countB = presetUsageCounts[b.name] || 0;
                            if (countB !== countA) return countB - countA; // जास्त वापरलेले वर येतील
                            return (a.name || "").localeCompare(b.name || "");
                          });

                        return (
                          <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="p-3 font-mono text-center text-slate-400 font-bold">{idx + 1}</td>
                            <td className="p-3">
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  placeholder="e.g. 16, 21"
                                  value={row.toothNo}
                                  onChange={(e) => handleToothNoChange(row.id, e.target.value)}
                                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-slate-900"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setToothModalTargetRowId(row.id);
                                    setToothModalIsPreferred(false);
                                  }}
                                  title="Pick from Dental Arch Selector"
                                  className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer transition shadow-2xs"
                                >
                                  <Grid className="size-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="p-3 relative">
                              <div className="relative flex items-center">
                                <input
                                  type="text"
                                  placeholder="Type or search treatment (e.g. RCT, Crown, Zirconia)..."
                                  value={row.procedure}
                                  onFocus={() => setActiveDropdownRowId(row.id)}
                                  onChange={(e) => {
                                    handleProcedureChange(row.id, e.target.value);
                                    setActiveDropdownRowId(row.id);
                                  }}
                                  className="w-full rounded-xl border border-slate-300 bg-white pl-3 pr-9 py-1.5 text-xs outline-none focus:border-blue-600 font-semibold shadow-2xs text-slate-900"
                                />
                                {Boolean(row.procedure && row.procedure.trim().length > 0) && (
                                  <span
                                    onPointerDown={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setProcedureRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id ? { ...r, procedure: "", cost: 0 } : r
                                        )
                                      );
                                      setActiveDropdownRowId(null);
                                    }}
                                    title="१-क्लिक संपूर्ण क्लिअर करा"
                                    className="absolute right-2.5 size-5 rounded-full bg-slate-200 hover:bg-rose-600 hover:text-white text-slate-700 text-[11px] font-black flex items-center justify-center cursor-pointer transition-colors shadow-2xs select-none z-30"
                                  >
                                    ✕
                                  </span>
                                )}
                              </div>

                              {/* Predictive Multi-Word Search Dropdown */}
                              {activeDropdownRowId === row.id && (
                                <div className="absolute left-0 top-full z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl p-1.5">
                                  <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-100 text-[10px] text-slate-500 font-bold">
                                    <span>Master Procedures ({matchingProcedures.length} found):</span>
                                    <button
                                      type="button"
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        setActiveDropdownRowId(null);
                                      }}
                                      className="hover:text-slate-900 text-xs font-extrabold cursor-pointer"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                  {matchingProcedures.length === 0 ? (
                                    <div
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        setActiveDropdownRowId(null);
                                      }}
                                      className="p-2.5 text-xs text-slate-500 italic cursor-pointer hover:bg-slate-50 rounded-xl"
                                    >
                                      Custom: &quot;{row.procedure}&quot; (Click to keep as custom)
                                    </div>
                                  ) : (
                                    matchingProcedures.map((item) => {
                                      const usage = presetUsageCounts[item.name] || 0;
                                      return (
                                        <div
                                          key={item.name}
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            // Exact selection: naav ani standard fee dohi ekatra sync hone
                                            const updatedCounts = { ...presetUsageCounts, [item.name]: usage + 1 };
                                            setPresetUsageCounts(updatedCounts);
                                            try {
                                              localStorage.setItem(PROTOCOL_PRESET_USAGE_KEY, JSON.stringify(updatedCounts));
                                            } catch {}
                                            handleProcedureSelect(row.id, item);
                                          }}
                                          className="flex items-center justify-between p-2 rounded-xl hover:bg-blue-50 cursor-pointer text-xs transition-colors"
                                        >
                                          <div className="flex items-center gap-1.5">
                                            <span className="font-semibold text-slate-900">{item.name}</span>
                                          </div>
                                          <span className="font-mono font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                                            ₹{item.cost}
                                          </span>
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="p-3">
                              <input
                                type="number"
                                min={0}
                                value={row.cost === 0 ? "" : row.cost}
                                placeholder="0"
                                onChange={(e) => handleCostChange(row.id, e.target.value)}
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-slate-900 text-right"
                              />
                            </td>
                            <td className="p-3 text-right">
                              {procedureRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRow(row.id)}
                                  className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 font-bold uppercase text-[10px] mr-1.5">Proposed Total:</span>
                    <strong className="font-mono text-slate-900">₹{estimatedTotalCost}</strong>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Discount (₹):</label>
                    <input
                      type="number"
                      min={0}
                      value={discountAmount === 0 ? "" : discountAmount}
                      placeholder="0"
                      onChange={(e) => {
                        const val = e.target.value === "" ? 0 : Number(e.target.value.replace(/^0+/, "") || 0);
                        setDiscountAmount(val);
                      }}
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono font-bold text-right"
                    />
                  </div>
                  <div>
                    <span className="text-slate-500 font-bold uppercase text-[10px] mr-1.5">Estimated Proposed Cost:</span>
                    <strong className="font-mono text-blue-700">₹{finalTreatmentCost}</strong>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t-2 border-dashed border-emerald-200" ref={prefContainerRef}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-extrabold text-emerald-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-emerald-600" />
                      2. Patient Preferred Final Treatment Plan ({patientPreferredRows.length})
                    </span>
                    <p className="text-[10px] text-emerald-700 font-medium">
                      Accepted procedures chosen by patient • <strong className="underline">This amount directly syncs with Treatment Charges in Ledger &amp; Billing</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={copyProposedToPreferred}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 px-3 py-1.5 text-xs font-bold shadow-2xs transition cursor-pointer"
                    >
                      <Copy className="size-3.5" />
                      <span>Copy from Proposed Plan</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddPrefRow}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 px-3 py-1.5 text-xs font-bold shadow-2xs transition cursor-pointer"
                    >
                      <Plus className="size-3.5" />
                      + Add Item
                    </button>
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-300 overflow-visible bg-white shadow-xs">
                  <table className="w-full text-left">
                    <thead className="bg-emerald-50/70 border-b border-emerald-200 text-[10px] uppercase font-bold text-emerald-900">
                      <tr>
                        <th className="p-3 w-12 text-center">#</th>
                        <th className="p-3 w-32">Tooth No.</th>
                        <th className="p-3">Patient Accepted Procedure</th>
                        <th className="p-3 w-32 text-right">Agreed Charges (₹)</th>
                        <th className="p-3 w-12 text-right"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-100 text-slate-700">
                      {patientPreferredRows.map((row, idx) => {
                        const inputLower = (row.procedure || "").toLowerCase();
                        const matchingProcedures = proceduresMaster.filter((m) =>
                          (m.name || "").toLowerCase().includes(inputLower)
                        );
                        return (
                          <tr key={row.id} className="hover:bg-emerald-50/40 transition-colors">
                            <td className="p-3 font-mono text-center text-emerald-600 font-bold">{idx + 1}</td>
                            <td className="p-3">
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  placeholder="e.g. 16, 21"
                                  value={row.toothNo}
                                  onChange={(e) => handlePrefToothNoChange(row.id, e.target.value)}
                                  className="w-full rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-mono font-bold outline-none focus:border-emerald-600 shadow-2xs text-slate-900"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setToothModalTargetRowId(row.id);
                                    setToothModalIsPreferred(true);
                                  }}
                                  title="Pick from Dental Arch Selector"
                                  className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 cursor-pointer transition shadow-2xs"
                                >
                                  <Grid className="size-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="p-3 relative">
                              <div className="relative flex items-center">
                                <input
                                  type="text"
                                  placeholder="Search or edit accepted procedure..."
                                  value={row.procedure}
                                  onFocus={() => setActivePrefDropdownRowId(row.id)}
                                  onChange={(e) => {
                                    handlePrefProcedureChange(row.id, e.target.value);
                                    setActivePrefDropdownRowId(row.id);
                                  }}
                                  className="w-full rounded-xl border border-emerald-200 bg-white pl-3 pr-9 py-1.5 text-xs outline-none focus:border-emerald-600 font-bold shadow-2xs text-slate-900"
                                />
                                {Boolean(row.procedure && row.procedure.trim().length > 0) && (
                                  <span
                                    onPointerDown={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setPatientPreferredRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id ? { ...r, procedure: "", cost: 0 } : r
                                        )
                                      );
                                      setActivePrefDropdownRowId(null);
                                    }}
                                    title="१-क्लिक संपूर्ण क्लिअर करा"
                                    className="absolute right-2.5 size-5 rounded-full bg-slate-200 hover:bg-rose-600 hover:text-white text-slate-700 text-[11px] font-black flex items-center justify-center cursor-pointer transition-colors shadow-2xs select-none z-30"
                                  >
                                    ✕
                                  </span>
                                )}
                                {activePrefDropdownRowId === row.id && (
                                  <div className="absolute left-0 top-full z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-2xl p-1.5">
                                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-emerald-100 text-[10px] text-emerald-800 font-bold">
                                      <span>Master Catalog:</span>
                                      <button
                                        type="button"
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          setActivePrefDropdownRowId(null);
                                        }}
                                        className="hover:text-slate-900 text-xs font-extrabold cursor-pointer"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                    {matchingProcedures.length === 0 ? (
                                      <div
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          setActivePrefDropdownRowId(null);
                                        }}
                                        className="p-2.5 text-xs text-slate-500 italic cursor-pointer hover:bg-emerald-50 rounded-xl"
                                      >
                                        Custom: &quot;{row.procedure}&quot; (Click to confirm)
                                      </div>
                                    ) : (
                                      matchingProcedures.map((item) => (
                                        <div
                                          key={item.name}
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            handlePrefProcedureSelect(row.id, item);
                                          }}
                                          className="flex items-center justify-between p-2 rounded-xl hover:bg-emerald-50 cursor-pointer text-xs transition-colors"
                                        >
                                          <span className="font-semibold text-slate-900">{item.name}</span>
                                          <span className="font-mono font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                            ₹{item.cost}
                                          </span>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="p-3">
                              <input
                                type="number"
                                min={0}
                                value={row.cost === 0 ? "" : row.cost}
                                placeholder="0"
                                onChange={(e) => handlePrefCostChange(row.id, e.target.value)}
                                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-mono font-bold outline-none focus:border-emerald-600 shadow-2xs text-slate-900 text-right"
                              />
                            </td>
                            <td className="p-3 text-right">
                              {patientPreferredRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemovePrefRow(row.id)}
                                  className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-2xl border border-emerald-300 bg-emerald-50/60 p-4 space-y-3 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="text-emerald-800 font-bold uppercase text-[10px] tracking-wider block mb-0.5">
                        Accepted Subtotal
                      </span>
                      <strong className="font-mono text-base font-extrabold text-slate-900">₹{preferredEstimatedTotal}</strong>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-emerald-900">Discount (₹):</label>
                      <input
                        type="number"
                        readOnly
                        disabled
                        value={discountAmount === 0 ? "" : discountAmount}
                        placeholder="0"
                        title="Discount is managed in Doctor Recommended Treatment Plan above"
                        className="w-28 rounded-xl border border-emerald-200 bg-emerald-100/50 px-3 py-1.5 text-xs font-mono font-bold text-emerald-950 text-right cursor-not-allowed shadow-inner"
                      />
                    </div>
                    <div className="rounded-xl bg-white border border-emerald-300 px-4 py-2 shadow-2xs">
                      <span className="text-emerald-800 font-extrabold uppercase text-[10px] tracking-wider block mb-0.5">
                        Final Accepted Treatment Cost (Synced to Ledger):
                      </span>
                      <strong className="font-mono text-lg font-extrabold text-emerald-600">
                        ₹{preferredFinalCost}
                      </strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-emerald-800 font-medium pt-1 border-t border-emerald-200/80">
                    <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                    <span>
                      Clicking Save automatically updates <strong>Treatment Charges</strong> in Registration, Episodes, and Master Billing to <strong>₹{preferredFinalCost}</strong>.
                    </span>
                  </div>
                </div>

                {/* 🌟 TREATMENT INSTALLMENT SCHEDULE (STAGE-BASED & ORTHO VISIT SYNCED WITH BILLING) */}
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3.5 shadow-xs mt-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100 pb-2.5">
                    <div>
                      <span className="font-extrabold text-indigo-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <Calendar className="size-4 text-indigo-600" />
                        3. Treatment Installments &amp; Stage-Wise Payment Schedule
                      </span>
                      <p className="text-[10px] text-indigo-700 font-medium">
                        Orthodontics (3rd Thursday / 3rd Saturday) किंवा Implants (Stage-wise) साठी हप्ते नियोजन • थेट Billing व Receipts सोबत सिंक
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInstallments([
                          ...installments,
                          {
                            id: `inst_${Date.now()}_${installments.length + 1}`,
                            label: `Installment #${installments.length + 1}`,
                            amount: 0,
                            dueDate: "",
                            status: "Pending",
                          },
                        ]);
                      }}
                      className="px-3 py-1.5 bg-white text-indigo-700 border border-indigo-300 text-xs font-bold rounded-xl shadow-2xs hover:bg-indigo-50 cursor-pointer shrink-0"
                    >
                      + Add Custom Stage / Row
                    </button>
                  </div>

                  {/* Smart Schedule Generator Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-white p-3 rounded-xl border border-indigo-100 shadow-2xs">
                    <div className="sm:col-span-5">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        Visit / Schedule Pattern
                      </label>
                      <select
                        value={installmentMode}
                        onChange={(e) => setInstallmentMode(e.target.value as any)}
                        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-indigo-600 cursor-pointer"
                      >
                        <option value="stage_flexible">Implant / Prostho: Stage-Wise (निश्चित तारखेशिवाय / टप्प्यानुसार)</option>
                        <option value="ortho_3rd_thu">Ortho: Every Month&apos;s 3rd Thursday (दर महिन्याचा ३ रा गुरुवार)</option>
                        <option value="ortho_3rd_sat">Ortho: Every Month&apos;s 3rd Saturday (दर महिन्याचा ३ रा शनिवार)</option>
                        <option value="ortho_1st_thu">Ortho: Every Month&apos;s 1st Thursday (दर महिन्याचा १ ला गुरुवार)</option>
                        <option value="monthly_fixed">Monthly Interval (आजच्या तारखेनुसार दर महिन्याला)</option>
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        Initial Advance / 1st Stage (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="Optional (e.g. ₹10000)"
                        value={installmentAdvanceInput}
                        onChange={(e) => setInstallmentAdvanceInput(e.target.value === "" ? "" : Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold outline-none focus:border-indigo-600"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        Total Installments
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={36}
                        value={installmentCountInput}
                        onChange={(e) => setInstallmentCountInput(Math.max(1, Math.min(36, Number(e.target.value) || 1)))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-center outline-none focus:border-indigo-600"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => {
                          const total = Math.max(0, Number(preferredFinalCost) || 0);
                          if (total <= 0) {
                            alert("कृपया आधी ट्रीटमेंट प्लॅनमध्ये उपचार व शुल्क भरा.");
                            return;
                          }
                          const count = Math.max(1, Number(installmentCountInput) || 3);
                          const adv = Math.min(total, Math.max(0, Number(installmentAdvanceInput) || 0));
                          const now = new Date();
                          const todayLocalStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

                          const defaultImplantLabels = [
                            "Stage 1: Advance / Surgical Placement",
                            "Stage 2: Osseointegration / Healing Cap",
                            "Stage 3: Impression / Trial",
                            "Stage 4: Final Prosthesis / Crown Delivery",
                          ];

                          const generated: typeof installments = [];
                          const remainingCount = adv > 0 && count > 1 ? count - 1 : count;
                          const remainingPool = adv > 0 && count > 1 ? total - adv : total;
                          const eachAmt = Math.round(remainingPool / remainingCount);

                          for (let i = 0; i < count; i++) {
                            let rowAmt = 0;
                            if (adv > 0 && count > 1) {
                              if (i === 0) rowAmt = adv;
                              else if (i === count - 1) rowAmt = remainingPool - eachAmt * (remainingCount - 1);
                              else rowAmt = eachAmt;
                            } else {
                              rowAmt = i === count - 1 ? total - eachAmt * (count - 1) : eachAmt;
                            }

                            let dueStr = "";
                            let stageLabel = `Installment #${i + 1}`;

                            if (installmentMode === "stage_flexible") {
                              dueStr = i === 0 ? todayLocalStr : "";
                              stageLabel = defaultImplantLabels[i] || `Stage ${i + 1} Installment`;
                            } else if (installmentMode === "ortho_3rd_thu") {
                              dueStr = i === 0 ? todayLocalStr : getNthWeekdayDateStr(now.getFullYear(), now.getMonth() + i, 4, 3);
                              stageLabel = i === 0 ? "1st Installment / Bonding" : `Ortho Visit #${i + 1} (3rd Thu)`;
                            } else if (installmentMode === "ortho_3rd_sat") {
                              dueStr = i === 0 ? todayLocalStr : getNthWeekdayDateStr(now.getFullYear(), now.getMonth() + i, 6, 3);
                              stageLabel = i === 0 ? "1st Installment / Bonding" : `Ortho Visit #${i + 1} (3rd Sat)`;
                            } else if (installmentMode === "ortho_1st_thu") {
                              dueStr = i === 0 ? todayLocalStr : getNthWeekdayDateStr(now.getFullYear(), now.getMonth() + i, 4, 1);
                              stageLabel = i === 0 ? "1st Installment / Bonding" : `Ortho Visit #${i + 1} (1st Thu)`;
                            } else {
                              const d = new Date(now.getFullYear(), now.getMonth() + i, now.getDate());
                              dueStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                              stageLabel = i === 0 ? "1st Installment / Advance" : `Installment #${i + 1}`;
                            }

                            generated.push({
                              id: `inst_${Date.now()}_${i}`,
                              label: stageLabel,
                              amount: Math.max(0, rowAmt),
                              dueDate: dueStr,
                              status: "Pending",
                            });
                          }
                          setInstallments(generated);
                        }}
                        className="w-full py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer transition"
                      >
                        Generate
                      </button>
                    </div>
                  </div>

                  {installments.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-indigo-200 bg-white shadow-2xs">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-indigo-50 text-indigo-950 font-bold uppercase border-b border-indigo-100 text-[10px]">
                          <tr>
                            <th className="px-2.5 py-2 text-center w-10">#</th>
                            <th className="px-3 py-2 min-w-[180px]">Stage / Installment Description</th>
                            <th className="px-3 py-2 w-44">Scheduled Date (Or TBD)</th>
                            <th className="px-3 py-2 text-right w-28">Amount (₹)</th>
                            <th className="px-3 py-2 text-center min-w-[190px]">Receipt &amp; Payment Sync</th>
                            <th className="px-2.5 py-2 text-right w-10"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-indigo-50">
                          {installments.map((emi, i) => (
                            <tr key={emi.id} className="hover:bg-slate-50/80">
                              <td className="px-2.5 py-2 text-center font-mono font-bold text-slate-400">{i + 1}</td>
                              <td className="px-3 py-2">
                                <input
                                  type="text"
                                  placeholder="e.g. Stage 1 / Ortho Sitting..."
                                  value={emi.label || `Installment #${i + 1}`}
                                  onChange={(e) => {
                                    const copy = [...installments];
                                    copy[i] = { ...copy[i], label: e.target.value };
                                    setInstallments(copy);
                                  }}
                                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="date"
                                    value={emi.dueDate || ""}
                                    onChange={(e) => {
                                      const copy = [...installments];
                                      copy[i] = { ...copy[i], dueDate: e.target.value };
                                      setInstallments(copy);
                                    }}
                                    className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono outline-none focus:border-indigo-500"
                                  />
                                  {emi.dueDate ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const copy = [...installments];
                                        copy[i] = { ...copy[i], dueDate: "" };
                                        setInstallments(copy);
                                      }}
                                      title="तारीख फिक्स नसल्यास क्लिअर करा (As per Stage / Visit)"
                                      className="text-[9.5px] px-1.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold cursor-pointer"
                                    >
                                      TBD
                                    </button>
                                  ) : (
                                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 whitespace-nowrap">
                                      भेटीनुसार (TBD)
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  value={emi.amount === 0 ? "" : emi.amount}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const copy = [...installments];
                                    copy[i] = { ...copy[i], amount: Number(e.target.value) || 0 };
                                    setInstallments(copy);
                                  }}
                                  className="w-24 text-right rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono font-bold outline-none focus:border-indigo-500"
                                />
                              </td>
                              <td className="px-3 py-2 text-center">
                                {emi.status === "Paid" ? (
                                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold text-[10px]">
                                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                                    <span>Paid ✓ {emi.receiptNo ? `(${emi.receiptNo})` : ""}</span>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1">
                                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                                      Pending
                                    </span>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const collectAmt = Number(emi.amount) || 0;
                                        if (collectAmt <= 0) {
                                          alert("कृपया आधी या हप्त्याची रक्कम (Amount) टाका.");
                                          return;
                                        }
                                        const pat = patients.find((p) => String(p.id) === String(selectedPatientId));
                                        if (!pat) {
                                          alert("कृपया आधी रुग्ण निवडा.");
                                          return;
                                        }
                                        const modeInput = prompt(
                                          `रुग्णाकडून "${emi.label || `Installment #${i + 1}`}" चे ₹${collectAmt} जमा करत आहात.\nकृपया पेमेंट मोड टाका (Cash / UPI / Card / Bank Transfer):`,
                                          "UPI"
                                        );
                                        if (!modeInput) return;
                                        const chosenMode = modeInput.trim() || "UPI";

                                        const dNow = new Date();
                                        const localTodayIso = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, "0")}-${String(dNow.getDate()).padStart(2, "0")}`;
                                        const newRecNo = generateReceiptNo();

                                        // १. चालू रुग्णाचे बिल शोधणे किंवा नवीन तयार करणे
                                        const rawBills = localStorage.getItem("clinic_bills_data");
                                        const billsList: any[] = rawBills ? JSON.parse(rawBills) : [];
                                        let existingBill = billsList.find(
                                          (b) => String(b.patientId || b.patient_id) === String(pat.id) &&
                                            (!currentEpisodeId || (b.episodeId || b.episode_id) === currentEpisodeId)
                                        ) || billsList.find((b) => String(b.patientId || b.patient_id) === String(pat.id));

                                        const actualBillNo = existingBill?.billNo || existingBill?.bill_no || (pat as any)?.billNo || generateBillNo();
                                        const billIdToUse = existingBill?.id || `bill_${pat.id}`;

                                        // २. नवीन अधिकृत पावती (Receipt) तयार करणे
                                        const newReceipt = {
                                          id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                                          receiptNo: newRecNo,
                                          billNo: actualBillNo,
                                          episodeId: currentEpisodeId || undefined,
                                          patientId: pat.id,
                                          patientName: pat.name || "Patient",
                                          registrationId: pat.registrationId || "",
                                          date: localTodayIso,
                                          amount: collectAmt,
                                          modeOfPayment: chosenMode,
                                          paymentMode: chosenMode,
                                          notes: `${emi.label || `Installment #${i + 1}`}`,
                                        };

                                        const rawReceipts = localStorage.getItem("clinic_receipts_data");
                                        const receiptsList: any[] = rawReceipts ? JSON.parse(rawReceipts) : [];
                                        const updatedReceipts = [newReceipt, ...receiptsList];
                                        localStorage.setItem("clinic_receipts_data", JSON.stringify(updatedReceipts));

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

                                        // ३. बिलाची रक्कम व सर्व पावत्यांची बेरीज अचूक अपडेट करणे
                                        const patReceipts = updatedReceipts.filter(
                                          (r) => String(r.patientId || r.patient_id) === String(pat.id) &&
                                            (r.billNo === actualBillNo || r.bill_no === actualBillNo || !r.billNo)
                                        );
                                        const totalPaidForBill = patReceipts.reduce((s, r) => s + (Number(r.amount) || 0), 0);
                                        const consultFee = Number(existingBill?.consultationFee ?? (pat as any).consultationFee ?? 200);
                                        const iopaFee = Number(existingBill?.iopaFee ?? (pat as any).iopaCharges ?? 0);
                                        const txGross = Number(preferredEstimatedTotal || estimatedTotalCost || 0);
                                        const txDisc = Number(effectivePrefDiscount || safeDiscount || 0);
                                        const finalBillTotal = Math.max(0, consultFee + iopaFee + txGross - txDisc);
                                        const newBalanceDue = Math.max(0, finalBillTotal - totalPaidForBill);

                                        const validPref = patientPreferredRows.filter((r) => (r.procedure || "").trim().length > 0);
                                        const activeRows = validPref.length > 0 ? validPref : procedureRows.filter((r) => (r.procedure || "").trim().length > 0);

                                        const updatedBillObj = {
                                          ...(existingBill || {}),
                                          id: billIdToUse,
                                          episodeId: currentEpisodeId || existingBill?.episodeId || undefined,
                                          billNo: actualBillNo,
                                          patientId: pat.id,
                                          patientName: pat.name || "Patient",
                                          registrationId: pat.registrationId || "",
                                          date: existingBill?.date || localTodayIso,
                                          consultationFee: consultFee,
                                          iopaFee: iopaFee,
                                          treatmentsTotal: txGross,
                                          discount: txDisc,
                                          totalAmount: finalBillTotal,
                                          finalAmount: finalBillTotal,
                                          paidAmount: totalPaidForBill,
                                          balanceDue: newBalanceDue,
                                          status: newBalanceDue === 0 ? "Paid" : "Partial",
                                          items: activeRows.map((vr) => ({
                                            id: vr.id,
                                            treatmentName: `${vr.procedure}${vr.toothNo ? ` (#${vr.toothNo})` : ""}`,
                                            phase: "Installment Plan",
                                            cost: vr.cost,
                                            qty: 1,
                                          })),
                                          receipts: patReceipts,
                                        };

                                        const updatedBillsList = existingBill
                                          ? billsList.map((b) => (b.id === existingBill.id || b.billNo === actualBillNo ? updatedBillObj : b))
                                          : [updatedBillObj, ...billsList];
                                        localStorage.setItem("clinic_bills_data", JSON.stringify(updatedBillsList));

                                        await supabase.from("bills").upsert({
                                          id: updatedBillObj.id,
                                          episode_id: updatedBillObj.episodeId || null,
                                          bill_no: updatedBillObj.billNo,
                                          patient_id: pat.id,
                                          patient_name: updatedBillObj.patientName,
                                          registration_id: updatedBillObj.registrationId,
                                          date: updatedBillObj.date,
                                          consultation_fee: consultFee,
                                          iopa_fee: iopaFee,
                                          treatments_total: txGross,
                                          discount: txDisc,
                                          total_amount: finalBillTotal,
                                          paid_amount: totalPaidForBill,
                                          balance_due: newBalanceDue,
                                          outstanding_balance: newBalanceDue,
                                          status: updatedBillObj.status,
                                          items: updatedBillObj.items,
                                          receipts: patReceipts,
                                        });

                                        // ४. पेशंट मास्टर लेजर अपडेट करणे
                                        const allPatBills = updatedBillsList.filter((b) => String(b.patientId || b.patient_id) === String(pat.id));
                                        const aggTotal = allPatBills.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0);
                                        const aggPaid = allPatBills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0);
                                        const aggDue = Math.max(0, aggTotal - aggPaid);

                                        const updatedPts = patients.map((p) =>
                                          String(p.id) === String(pat.id)
                                            ? { ...p, treatmentCharges: preferredFinalCost, totalCharges: aggTotal, totalPaid: aggPaid, outstandingBalance: aggDue }
                                            : p
                                        );
                                        setPatients(updatedPts);
                                        localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPts));
                                        await supabase.from("patients").update({
                                          treatment_charges: preferredFinalCost,
                                          total_charges: aggTotal,
                                          total_paid: aggPaid,
                                          outstanding_balance: aggDue,
                                        }).eq("id", pat.id);

                                        // ५. इन्स्टॉलमेंट स्टेटस 'Paid' आणि पावती नंबर सेव्ह करणे
                                        const updatedInst = installments.map((item, idx) =>
                                          idx === i
                                            ? { ...item, status: "Paid" as const, receiptNo: newRecNo, paidDate: localTodayIso, paymentMode: chosenMode }
                                            : item
                                        );
                                        setInstallments(updatedInst);

                                        window.dispatchEvent(new Event("clinic_receipts_updated"));
                                        window.dispatchEvent(new Event("clinic_bills_updated"));
                                        window.dispatchEvent(new Event("clinic_active_patient_changed"));
                                        window.dispatchEvent(new Event("storage"));

                                        alert(`✅ अधिकृत पावती क्र. ${newRecNo} (₹${collectAmt} - ${chosenMode}) जनरेट झाली असून Billing, Patient Dossier आणि Complete Report मध्ये १००% सिंक झाली आहे!`);
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[10px] shadow-2xs cursor-pointer transition"
                                      title="हा हप्ता जमा करा व अधिकृत पावती (Receipt) जनरेट करा"
                                    >
                                      💳 Collect &amp; Receipt
                                    </button>
                                  </div>
                                )}
                              </td>
                              <td className="px-2.5 py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => setInstallments(installments.filter((x) => x.id !== emi.id))}
                                  className="text-rose-400 hover:text-rose-600 font-bold p-1 cursor-pointer"
                                  title="हप्ता काढून टाका"
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="bg-slate-50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700 border-t border-indigo-100">
                        <span>
                          Paid via Installments:{" "}
                          <strong className="text-emerald-700 font-mono">
                            ₹{installments.filter((x) => x.status === "Paid").reduce((s, x) => s + (Number(x.amount) || 0), 0).toLocaleString("en-IN")}
                          </strong>
                        </span>
                        <span>
                          Total Installments Scheduled:{" "}
                          <strong className={`font-mono ${installments.reduce((s, x) => s + (Number(x.amount) || 0), 0) !== preferredFinalCost ? "text-rose-600" : "text-indigo-900"}`}>
                            ₹{installments.reduce((s, x) => s + (Number(x.amount) || 0), 0).toLocaleString("en-IN")}
                          </strong>{" "}
                          / ₹{preferredFinalCost.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Clean Consultant Case Tag (Linked directly to Master Directory & Expenses) */}
                <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isConsultantCase}
                      onChange={(e) => setIsConsultantCase(e.target.checked)}
                      className="size-4 rounded text-purple-600 border-purple-300 focus:ring-purple-500 cursor-pointer"
                    />
                    <span className="font-extrabold text-xs text-purple-950 flex items-center gap-1.5">
                      <UserCheck className="size-3.5 text-purple-600" />
                      Consultant Doctor Procedure / Case
                    </span>
                  </label>

                  {isConsultantCase && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase text-purple-700">Assign Consultant:</span>
                      <select
                        value={consultantDoctorName}
                        onChange={(e) => setConsultantDoctorName(e.target.value)}
                        className="rounded-xl border border-purple-300 bg-white px-3 py-1.5 text-xs font-bold text-purple-950 outline-none focus:border-purple-600 shadow-2xs"
                      >
                        {consultantsList.map((c: any) => (
                          <option key={c.id} value={`${c.name} (${c.specialty})`}>
                            {c.name} ({c.specialty}) {c.fixedFee ? `· Fixed ₹${c.fixedFee}` : `· ${c.defaultSharePercent || 35}%`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-4 gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {!isHistoricalReadOnly ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveTreatmentPlan(false)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs"
                      >
                        <Save className="size-3.5" />
                        Save Treatment Plan
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          // 🧠 ठरलेले दात, प्रोसिजर आणि फी कन्सेन्टसाठी तात्पुरते सेव्ह करणे
                          const validPrefList = patientPreferredRows.filter((r) => (r.procedure || "").trim().length > 0);
                          const validPropList = procedureRows.filter((r) => (r.procedure || "").trim().length > 0);
                          const activeItems = (validPrefList.length > 0 ? validPrefList : validPropList)
                            .map((r) => ({
                              toothNo: r.toothNo || "—",
                              procedure: r.procedure,
                              cost: Number(r.cost) || 0,
                            }));

                          const effectivePatientId = selectedPatientId || activePatient?.id || "";
                          const dNowLocal = new Date();
                          const localConsentDate = `${dNowLocal.getFullYear()}-${String(dNowLocal.getMonth() + 1).padStart(2, "0")}-${String(dNowLocal.getDate()).padStart(2, "0")}`;
                          const consentData = {
                            patientId: String(effectivePatientId),
                            date: localConsentDate,
                            items: activeItems,
                            totalCost: validPrefList.length > 0 ? preferredFinalCost : finalTreatmentCost,
                          };

                          try {
                            localStorage.setItem("clinic_active_consent_treatment_items", JSON.stringify(consentData));
                            localStorage.setItem("clinic_active_patient_id", String(effectivePatientId));
                          } catch (e) {}

                          // मुख्य ट्रीटमेंट प्लॅन सेव्ह करून कन्सेंट पेजवर जाणे
                          await handleSaveTreatmentPlan(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/20 hover:from-emerald-700 hover:to-teal-700 cursor-pointer"
                      >
                        Save &amp; Proceed to Digital Consent →
                      </button>
                    </>
                  ) : (
                    <div className="px-5 py-2.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold border border-slate-200 flex items-center gap-2">
                      <FolderOpen className="size-4" />
                      Plan Locked (Historical Archive)
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FlaskConical className="size-4 text-blue-600" />
                Treatment Plan &amp; Cost Estimation Slip
              </h3>
              <button
                type="button"
                onClick={() => setViewingPlan(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>
            <div
              id="printable-slip-wrapper"
              className="bg-white p-2 sm:p-4 space-y-3 print:p-0 print:border-none"
            >
              {(() => {
                const targetPatientKey = viewingPlan.patientId || (viewingPlan as any).patient_id || viewingPlan.registrationId;
                const pat = findPatientMatch(patients, targetPatientKey) || patients.find((p) => String(p.id) === String(targetPatientKey));
                return (
                  <div style={{ maxWidth: "185mm", margin: "0 auto", padding: "0 5mm" }}>
                    <ClinicLetterhead
                      patient={{
                        name: pat?.name || viewingPlan.patientName,
                        registrationId: pat?.registrationId || viewingPlan.registrationId,
                        age: pat?.age,
                        gender: pat?.gender,
                      }}
                      issueDate={viewingPlan.date}
                      episodeId={viewingPlan.episodeId}
                    />
                    <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                      <span>TREATMENT PLAN &amp; COST ESTIMATION SLIP</span>
                      <span className="font-mono font-bold">DATE: {viewingPlan.date}</span>
                    </div>
                    <div className="space-y-4 pt-1">
                      <div className="space-y-1.5">
                        <span className="font-black text-[10.5px] text-slate-900 uppercase tracking-wider block">
                          1. Proposed Clinical Recommendation Matrix
                        </span>
                        <table
                          className="w-full text-left text-[11px] border-collapse border border-slate-400"
                          style={{ backgroundColor: "#ffffff" }}
                        >
                          <thead>
                            <tr style={{ backgroundColor: "#ffffff" }}>
                              <th className="p-1.5 w-10 text-center border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>#</th>
                              <th className="p-1.5 w-24 text-center border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>Tooth No.</th>
                              <th className="p-1.5 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>Proposed Treatment Procedure</th>
                              <th className="p-1.5 w-28 text-right border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>Standard Fee (₹)</th>
                            </tr>
                          </thead>
                          <tbody className="text-slate-900">
                            {Array.isArray(viewingPlan.procedures) && viewingPlan.procedures.map((p, i) => (
                              <tr key={i} style={{ backgroundColor: "#ffffff" }}>
                                <td className="p-1.5 font-mono text-center text-slate-700 font-bold border border-slate-400">{i + 1}</td>
                                <td className="p-1.5 font-mono font-bold text-center text-slate-900 border border-slate-400">{p.toothNo ? `#${p.toothNo}` : "—"}</td>
                                <td className="p-1.5 font-bold text-slate-900 border border-slate-400">{p.procedure}</td>
                                <td className="p-1.5 font-mono font-bold text-right border border-slate-400">₹{p.cost}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="space-y-1.5 pt-2">
                        <span className="font-black text-[10.5px] text-slate-900 uppercase tracking-wider block">
                          2. Patient Preferred &amp; Accepted Treatment Schedule
                        </span>
                        <table
                          className="w-full text-left text-[11px] border-collapse border border-slate-400"
                          style={{ backgroundColor: "#ffffff" }}
                        >
                          <thead>
                            <tr style={{ backgroundColor: "#ffffff" }}>
                              <th className="p-1.5 w-10 text-center border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>#</th>
                              <th className="p-1.5 w-24 text-center border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>Tooth No.</th>
                              <th className="p-1.5 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>Accepted Treatment Procedure</th>
                              <th className="p-1.5 w-28 text-right border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>Agreed Fee (₹)</th>
                            </tr>
                          </thead>
                          <tbody className="text-slate-900">
                            {(viewingPlan.patientPreferredProcedures || viewingPlan.procedures).map((p, i) => (
                              <tr key={i} style={{ backgroundColor: "#ffffff" }}>
                                <td className="p-1.5 font-mono text-center text-slate-700 font-bold border border-slate-400">{i + 1}</td>
                                <td className="p-1.5 font-mono font-bold text-center text-slate-900 border border-slate-400">{p.toothNo ? `#${p.toothNo}` : "—"}</td>
                                <td className="p-1.5 font-bold text-slate-950 border border-slate-400">{p.procedure}</td>
                                <td className="p-1.5 font-mono font-bold text-right border border-slate-400">₹{p.cost}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="mt-3 flex justify-end">
                        <div className="w-64 border border-slate-400 text-[11px]">
                          <div className="flex justify-between p-1.5 border-b border-slate-300 font-bold">
                            <span>Accepted Subtotal:</span>
                            <span className="font-mono">
                              ₹{viewingPlan.patientPreferredEstimatedTotal ?? viewingPlan.estimatedTotal}
                            </span>
                          </div>
                          {Number(viewingPlan.patientPreferredDiscount || viewingPlan.discount || 0) > 0 && (
                            <div className="flex justify-between p-1.5 border-b border-slate-300 text-rose-700 font-bold">
                              <span>Special Concession / Discount:</span>
                              <span className="font-mono">
                                -₹{viewingPlan.patientPreferredDiscount || viewingPlan.discount}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between p-1.5 font-black text-slate-900 bg-transparent">
                            <span>Final Estimated Payable:</span>
                            <span className="font-mono text-xs font-black">
                              ₹{viewingPlan.patientPreferredFinalCost ?? viewingPlan.finalTreatmentCost}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-8 border-t border-slate-300 flex items-end justify-between text-xs mt-6">
                      <div className="text-left">
                        <div className="h-10 border-b border-slate-400 w-40 mb-1" />
                        <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                          Patient / Guardian Acceptance
                        </p>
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
                );
              })()}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 no-print mt-4">
              <button
                type="button"
                onClick={() => setViewingPlan(null)}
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
                Print Estimate Slip
              </button>
            </div>
          </div>
        </div>
      )}

      {toothModalTargetRowId && (
        <ToothSelectorModal
          isOpen={Boolean(toothModalTargetRowId)}
          onClose={() => setToothModalTargetRowId(null)}
          initialValue={
            toothModalIsPreferred
              ? patientPreferredRows.find((r) => r.id === toothModalTargetRowId)?.toothNo || ""
              : procedureRows.find((r) => r.id === toothModalTargetRowId)?.toothNo || ""
          }
          onSelectTeeth={(teethStr) => {
            if (toothModalTargetRowId) {
              if (toothModalIsPreferred) {
                handlePrefToothNoChange(toothModalTargetRowId, teethStr);
              } else {
                handleToothNoChange(toothModalTargetRowId, teethStr);
              }
            }
          }}
        />
      )}

      <UniversalWhatsAppHub
        isOpen={isUniversalWaOpen}
        onClose={() => {
          setIsUniversalWaOpen(false);
          setUniversalWaPatient(null);
        }}
        patient={universalWaPatient}
      />
    </div>
  );
}