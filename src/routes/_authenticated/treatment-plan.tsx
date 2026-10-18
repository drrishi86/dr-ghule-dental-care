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
  CheckCircle2,
  Copy,
  UserCheck,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  getCurrentUserSession,
  syncPatientsFromCloud,
  syncTreatmentPlansFromCloud,
  upsertTreatmentPlanToCloud,
  deleteTreatmentPlanFromCloud,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
  getLocalConsultantsDirectory,
  saveLocalConsultantsDirectory,
  ConsultantDoctorProfile,
  findPatientMatch,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";
import { ToothSelectorModal } from "@/components/ToothSelectorModal";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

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
}

function getSameDayTreatmentPlanId(plans: LocalTreatmentPlanRecord[], patientId: string): string | null {
  if (!patientId) return null;
  const todayStr = new Date().toISOString().split("T")[0];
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

const PROTOCOL_PRESETS = [
  { label: "No Treatment", procedure: "No Treatment Needed", cost: 0 },
  { label: "Molar RCT + Zirconia", procedure: "RCT F/b Zirconia Crown", cost: 9500 },
  { label: "Composite Restoration", procedure: "Restoration Composite", cost: 1200 },
  { label: "Routine Extraction", procedure: "Extraction", cost: 800 },
  { label: "Scaling & Polish", procedure: "Scaling", cost: 1000 },
  { label: "Crown Zirconia", procedure: "Crown Zirconia", cost: 6500 },
  { label: "Implant + Zirconia Crown", procedure: "Implant Supported Zirconia Crown", cost: 32000 },
  { label: "Fluoride / Remineralization", procedure: "Fluoride Application", cost: 800 },
];

const DEFAULT_PROCEDURES: { name: string; cost: number }[] = [
  { name: "No Treatment Needed", cost: 0 },
  { name: "Consultation", cost: 200 },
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
  const [proceduresMaster, setProceduresMaster] = useState<{ name: string; cost: number }[]>(() => {
    try {
      const saved = localStorage.getItem(PROCEDURES_MASTER_KEY);
      if (!saved) return DEFAULT_PROCEDURES;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PROCEDURES;
    } catch {
      return DEFAULT_PROCEDURES;
    }
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [viewingPlan, setViewingPlan] = useState<LocalTreatmentPlanRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);
  const [universalWaPatient, setUniversalWaPatient] = useState<Patient | null>(null);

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

  const [isConsultantCase, setIsConsultantCase] = useState(false);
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
    const teeth = getAutofetchedChartedTeeth(patientId);
    if (teeth.length > 0) {
      const generatedRows = teeth.map((tooth, idx) => ({
        id: `proc_${Date.now()}_${idx}`,
        toothNo: tooth,
        procedure: "",
        cost: 0,
      }));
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

  const applyProtocolPreset = (preset: { label: string; procedure: string; cost: number }) => {
    const emptyRowIdx = procedureRows.findIndex((r) => !r.procedure.trim());
    if (emptyRowIdx >= 0) {
      setProcedureRows(
        procedureRows.map((r, i) =>
          i === emptyRowIdx ? { ...r, procedure: preset.procedure, cost: preset.cost } : r
        )
      );
    } else {
      setProcedureRows([
        ...procedureRows,
        {
          id: `proc_${Date.now()}_${procedureRows.length + 1}`,
          toothNo: "",
          procedure: preset.procedure,
          cost: preset.cost,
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
    setIsModalOpen(true);
  };

  const openNewTreatmentPlan = (patIdToUse?: string, currentPlans = treatmentPlans) => {
    const pId = patIdToUse || localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    if (pId) {
      try { localStorage.setItem("clinic_active_patient_id", pId); } catch { }
      const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
      let patEps = safeEps.filter((e) => e && String(e.patientId) === String(pId));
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
          if (typeof upsertTreatmentPlanToCloud === "function") {
            supabase.from("episodes").upsert({
              id: new1stVisitEp.id,
              patient_id: patIdToUse || pId,
              patient_name: new1stVisitEp.patientName,
              chief_complaint: new1stVisitEp.chiefComplaint,
              start_date: new1stVisitEp.startDate,
              status: "Active"
            }).then();
          }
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

        // १. आधी स्थानिक (Local) डेटा वाचणे
        const localRaw = localStorage.getItem(TREATMENT_PLANS_KEY);
        const localList: LocalTreatmentPlanRecord[] = localRaw ? JSON.parse(localRaw) : [];

        // २. सुप्राबेसवरून डेटा आणणे
        const { data: tPlans, error } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });

        if (!error && Array.isArray(tPlans)) {
          const cloudList: LocalTreatmentPlanRecord[] = tPlans.map((p: any) => {
            const rawProcs = Array.isArray(p.procedures) ? p.procedures : (Array.isArray(p.items) ? p.items : []);
            const rawPref = Array.isArray(p.patient_preferred_procedures) ? p.patient_preferred_procedures : (Array.isArray(p.patientPreferredProcedures) ? p.patientPreferredProcedures : rawProcs);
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
            };
          });

          // ३. लोकल आणि क्लाउडचे युनियन (स्थानिक नवीन डेटाला सर्वोच्च प्राधान्य)
          const planMap = new Map<string, LocalTreatmentPlanRecord>();
          cloudList.forEach((cp) => planMap.set(cp.id, cp));
          localList.forEach((lp) => planMap.set(lp.id, lp)); // लोकल ओव्हरराईट होणार नाही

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
          const formatted: LocalTreatmentPlanRecord[] = tPlans.map((p: any) => {
            const rawPref = p.patient_preferred_procedures || p.patientPreferredProcedures;
            const prefProcs = Array.isArray(rawPref) && rawPref.length > 0 ? rawPref : p.procedures || p.items || [];
            return {
              id: String(p.id),
              episodeId: p.episode_id || p.episodeId || undefined,
              patientId: String(p.patient_id || p.patientId || ""),
              patientName: p.patient_name || p.patientName || "",
              registrationId: p.registration_id || p.registrationId || "",
              date: String(p.date || ""),
              procedures: Array.isArray(p.procedures) ? p.procedures : (Array.isArray(p.items) ? p.items : []),
              estimatedTotal: Number(p.estimated_total ?? p.estimatedTotal ?? 0),
              discount: Number(p.discount ?? 0),
              finalTreatmentCost: Number(p.final_treatment_cost ?? p.finalTreatmentCost ?? 0),
              patientPreferredProcedures: prefProcs,
              patientPreferredEstimatedTotal: Number(p.patient_preferred_estimated_total ?? p.patientPreferredEstimatedTotal ?? p.estimated_total ?? 0),
              patientPreferredDiscount: Number(p.patient_preferred_discount ?? p.patientPreferredDiscount ?? p.discount ?? 0),
              patientPreferredFinalCost: Number(p.patient_preferred_final_cost ?? p.patientPreferredFinalCost ?? p.final_treatment_cost ?? 0),
            };
          });

          // लोकल आणि क्लाउड डेटा सुरक्षितपणे मर्ज करणे (जेणेकरून स्थानिक फ्रेश डेटा गहाळ होणार नाही)
          const localSavedRaw = localStorage.getItem(TREATMENT_PLANS_KEY);
          const localSaved: LocalTreatmentPlanRecord[] = localSavedRaw ? JSON.parse(localSavedRaw) : [];
          const mergedMap = new Map<string, LocalTreatmentPlanRecord>();
          formatted.forEach((item) => mergedMap.set(item.id, item));
          localSaved.forEach((item) => mergedMap.set(item.id, item)); // लोकल डेटाला प्राधान्य

          const finalMergedList = Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime()
          );

          setTreatmentPlans(finalMergedList);
          localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(finalMergedList));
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
        if (autoOpen === "true") {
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
      openNewTreatmentPlan(lockedId || "", treatmentPlans);
    };
    const handlePatientChange = () => {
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
      let patEps = safeEps.filter((e) => e && String(e.patientId) === String(patId));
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
          if (typeof upsertTreatmentPlanToCloud === "function") {
            supabase.from("episodes").upsert({
              id: new1stVisitEp.id,
              patient_id: patId,
              patient_name: new1stVisitEp.patientName,
              chief_complaint: new1stVisitEp.chiefComplaint,
              start_date: new1stVisitEp.startDate,
              status: "Active"
            }).then();
          }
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
    const matched = proceduresMaster.find(
      (p) => (p.name || "").toLowerCase() === safeText.trim().toLowerCase()
    );
    setProcedureRows(
      procedureRows.map((r) =>
        r.id === id ? { ...r, procedure: safeText, cost: matched ? matched.cost : r.cost } : r
      )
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

  const estimatedTotalCost = procedureRows.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  const finalTreatmentCost = Math.max(0, estimatedTotalCost - (Number(discountAmount) || 0));
  const preferredEstimatedTotal = patientPreferredRows.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  const preferredFinalCost = Math.max(0, preferredEstimatedTotal - (Number(patientPreferredDiscount) || 0));

  const handleSaveTreatmentPlan = async (proceedToConsent: boolean = false) => {
    const patId = selectedPatientId || getActivePatientId() || (patients.length > 0 ? patients[0].id : "");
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

      let updatedMaster = [...proceduresMaster];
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
      const todayIso = new Date().toISOString().split("T")[0];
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
        patientPreferredDiscount: patientPreferredDiscount,
        patientPreferredFinalCost: preferredFinalCost,
      };
      let updatedList: LocalTreatmentPlanRecord[];
      if (editingPlanId) {
        updatedList = treatmentPlans.map((tp) => (tp.id === editingPlanId ? newPlan : tp));
      } else {
        // जर आजचा आधीच प्लॅन असेल तर तो रिप्लेस करणे, अन्यथा नवीन जोडणे
        const existsIdx = treatmentPlans.findIndex((tp) => tp.id === planId || (String(tp.patientId) === String(patId) && tp.date === todayIso));
        if (existsIdx >= 0) {
          updatedList = treatmentPlans.map((tp, i) => (i === existsIdx ? newPlan : tp));
        } else {
          updatedList = [newPlan, ...treatmentPlans];
        }
      }
      setTreatmentPlans(updatedList);
      localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(updatedList));
      let updatedList: LocalTreatmentPlanRecord[];
      const existingIdx = treatmentPlans.findIndex((tp) => tp.id === planId);
      if (existingIdx >= 0) {
        updatedList = treatmentPlans.map((tp, i) => (i === existingIdx ? newPlan : tp));
      } else {
        updatedList = [newPlan, ...treatmentPlans];
      }

      setTreatmentPlans(updatedList);
      // १. दोन्ही स्टोरेज कीजमध्ये सेव्ह करणे जेणेकरून बिलिंगला हमखास मिळेल
      localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(updatedList));
      localStorage.setItem("clinic_treatment_plans", JSON.stringify(updatedList));

      // २. इतर मॉड्यूल्सना (उदा. Billing) तात्काळ अपडेट कळवणे
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("clinic_treatment_plans_updated"));

      // सुप्राबेस क्लाउड सिंक (Fallback सह, जेणेकरून स्कीमा विसंगतीमुळे सेव्ह फेल होणार नाही)
      try {
        const payload: any = {
          id: planId,
          episode_id: currentEpisodeId || null,
          patient_id: patId,
          patient_name: pat?.name || "",
          registration_id: pat?.registrationId || "",
          date: todayIso,
          procedures: rowsToSave,
          items: rowsToSave,
          estimated_total: estimatedTotalCost,
          discount: discountAmount,
          final_treatment_cost: finalTreatmentCost,
          patient_preferred_procedures: prefRowsToSave,
          patient_preferred_estimated_total: preferredEstimatedTotal,
          patient_preferred_discount: patientPreferredDiscount,
          patient_preferred_final_cost: preferredFinalCost,
          notes: "",
        };

        const { error: upsertErr } = await supabase.from("treatment_plans").upsert(payload);
        if (upsertErr) {
          // जर नवीन कॉलम्समुळे एरर आली तर बेसिक कॉलम्ससह सेव्ह करणे
          await supabase.from("treatment_plans").upsert({
            id: planId,
            episode_id: currentEpisodeId || null,
            patient_id: patId,
            patient_name: pat?.name || "",
            registration_id: pat?.registrationId || "",
            date: todayIso,
            procedures: prefRowsToSave,
            items: prefRowsToSave,
            estimated_total: preferredEstimatedTotal || estimatedTotalCost,
            discount: patientPreferredDiscount || discountAmount,
            final_treatment_cost: preferredFinalCost || finalTreatmentCost,
            notes: "",
          });
        }
      } catch (cloudErr) {
        console.warn("Cloud treatment plan sync background fallback:", cloudErr);
      }

      const effectiveTreatmentCharge = preferredFinalCost > 0 ? preferredFinalCost : finalTreatmentCost;
      const updatedPatients = patients.map((p) => {
        if (String(p.id) === String(patId)) {
          const consult = (p as any).isComplimentary ? 0 : (Number((p as any).consultationFee) ?? 200);
          const iopa = Number((p as any).iopaCharges) || 0;
          const totalCharges = consult + iopa + effectiveTreatmentCharge;
          const totalPaid = Number((p as any).totalPaid) || 0;
          return {
            ...p,
            treatmentCharges: effectiveTreatmentCharge,
            totalCharges,
            outstandingBalance: Math.max(0, totalCharges - totalPaid),
          };
        }
        return p;
      });
      setPatients(updatedPatients);
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatients));
      await syncPatientsFromCloud();

      setActivePatientId(patId);
      localStorage.setItem("clinic_active_patient_id", patId);
      setIsModalOpen(false);

      if (proceedToConsent) {
        try {
          localStorage.setItem("clinic_auto_open_consent", "true");
        } catch { }
        navigate({ to: "/consents" }).then(() => {
          setTimeout(() => {
            window.dispatchEvent(new Event("clinic_trigger_consent_modal"));
          }, 80);
        });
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
                <th className="px-4 py-3.5 w-24">Date</th>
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
                  // १. मजबूत पेशंट मॅचिंग (ID किंवा Reg ID दोन्ही तपासेल)
                  const targetPatientKey = plan.patientId || (plan as any).patient_id || plan.registrationId || (plan as any).registration_id;
                  const pat = findPatientMatch(patients, targetPatientKey) || patients.find((p) => String(p.id) === String(targetPatientKey) || String(p.registrationId) === String(targetPatientKey));

                  const planProcs = Array.isArray(plan.procedures) ? plan.procedures : [];
                  const prefProcs = Array.isArray(plan.patientPreferredProcedures) && plan.patientPreferredProcedures.length > 0
                    ? plan.patientPreferredProcedures 
                    : planProcs;

                  // २. अचूक रकमांची गणना (Blank राहणार नाही, प्रत्यक्ष प्रोसिजर्सची बेरीज करेल)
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
                      <td className="px-4 py-3.5 font-mono text-slate-700 font-semibold whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 font-bold">#{filteredPlans.length - idx}</span>
                          <span>{plan.date}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-xs sm:text-sm">
                              {pat?.name || plan.patientName || (plan as any).patient_name || "Patient"}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">
                              ({pat?.age ? `${pat.age}y` : ""} {pat?.gender ? `· ${pat.gender.charAt(0)}` : ""})
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[9px] font-bold text-blue-700 bg-blue-50 border border-blue-200/80 px-1.5 py-0.2 rounded shadow-2xs">
                              ID: {pat?.registrationId || plan.registrationId || (plan as any).registration_id || "—"}
                            </span>
                            {matchedEpisode ? (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-indigo-700 bg-indigo-50/80 border border-indigo-200/60 px-1.5 py-0.2 rounded" title={matchedEpisode.chiefComplaint}>
                                <FolderOpen className="size-2.5" />
                                <span className="truncate max-w-[130px]">{matchedEpisode.chiefComplaint}</span>
                              </span>
                            ) : plan.episodeId ? (
                              <span className="text-[9px] font-mono text-slate-400 truncate max-w-[120px]">
                                {plan.episodeId}
                              </span>
                            ) : (
                              <span className="text-[9px] text-slate-400 italic">Primary Episode</span>
                            )}
                          </div>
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
                            const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
                            let targetPat = safePts.find(
                              (p) => String(p.id) === String(plan.patientId) ||
                                (plan.patientId && String(p.registrationId) === String(plan.patientId))
                            );
                            if (!targetPat) {
                              targetPat = {
                                id: plan.patientId || `pat_${Date.now()}`,
                                name: plan.patientName || "Patient",
                                registrationId: plan.registrationId || "—",
                                mobile: "",
                              } as Patient;
                            }
                            setActivePatientId(targetPat.id);
                            localStorage.setItem("clinic_active_patient_id", targetPat.id);
                            setUniversalWaPatient(targetPat);
                            setIsUniversalWaOpen(true);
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
            <div className={`p-5 space-y-5 overflow-y-auto ${isHistoricalReadOnly ? "pointer-events-none opacity-90" : ""}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 p-3.5 rounded-2xl border border-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full max-w-xl">
                  <div className="flex-1">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Patient *</label>
                    <select
                      value={selectedPatientId}
                      onChange={(e) => handlePatientSelectChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs pointer-events-auto"
                    >
                      <option value="">-- Choose Patient --</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.registrationId})
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedPatientId && (
                    <div className="flex-1">
                      <label className="block text-[10px] font-bold uppercase text-amber-800 mb-1">Associated Case / Episode</label>
                      <select
                        value={currentEpisodeId || ""}
                        onChange={(e) => {
                          setCurrentEpisodeId(e.target.value);
                          setActiveEpisodeId(e.target.value);
                        }}
                        className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold outline-none focus:border-amber-400 text-amber-900 shadow-2xs pointer-events-auto"
                      >
                        {Array.isArray(episodes) && episodes.filter((ep) => String(ep?.patientId) === String(selectedPatientId)).length === 0 && (
                          <option value="">🟢 ACTIVE: 1st Visit - Initial Consultation</option>
                        )}
                        {Array.isArray(episodes) && episodes.filter((ep) => String(ep?.patientId) === String(selectedPatientId)).map((ep) => (
                          <option key={ep.id} value={ep.id}>
                            {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {(ep.chiefComplaint || "1st Visit Record").substring(0, 35)} ({new Date(ep.startDate || Date.now()).toLocaleDateString()})
                          </option>
                        ))}
                        <option value="">-- Legacy / Global File --</option>
                      </select>
                    </div>
                  )}
                </div>
                {activeAutofetchedTeethList.length > 0 && (
                  <div className="bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl text-indigo-900 text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                    <Layers className="size-3.5 text-indigo-600 shrink-0" />
                    <span>FDI Charted Teeth: {activeAutofetchedTeethList.map((t) => `#${t}`).join(", ")}</span>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-blue-900 flex items-center gap-1.5 uppercase tracking-wider">
                    <Zap className="size-3.5 text-blue-600" />
                    Chairside Protocol Presets (1-Click Fill):
                  </span>
                  <span className="text-[10px] text-blue-700 font-medium">Click to populate treatment &amp; standard charges</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PROTOCOL_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyProtocolPreset(preset)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-blue-100/70 border border-blue-200 text-blue-900 font-bold text-xs shadow-2xs transition-all hover:scale-102 cursor-pointer"
                    >
                      <span>+ {preset.label}</span>
                      <span className="font-mono text-[10px] text-emerald-700 font-bold">₹{preset.cost}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3" ref={tableContainerRef}>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-blue-600" />
                      1. Doctor's Comprehensive Proposed Matrix ({procedureRows.length})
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
                        const inputLower = (row.procedure || "").toLowerCase();
                        const matchingProcedures = proceduresMaster.filter((m) =>
                          (m.name || "").toLowerCase().includes(inputLower)
                        );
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
                              <div className="relative">
                                <input
                                  type="text"
                                  placeholder="Search or type proposed treatment..."
                                  value={row.procedure}
                                  onFocus={() => setActiveDropdownRowId(row.id)}
                                  onChange={(e) => {
                                    handleProcedureChange(row.id, e.target.value);
                                    setActiveDropdownRowId(row.id);
                                  }}
                                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-600 font-semibold shadow-2xs text-slate-900"
                                />
                                {activeDropdownRowId === row.id && (
                                  <div className="absolute left-0 top-full z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl p-1.5">
                                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-100 text-[10px] text-slate-500 font-bold">
                                      <span>Master Catalog:</span>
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
                                        Custom: &quot;{row.procedure}&quot; (Click to confirm)
                                      </div>
                                    ) : (
                                      matchingProcedures.map((item) => (
                                        <div
                                          key={item.name}
                                          onMouseDown={(e) => {
                                            e.preventDefault();
                                            handleProcedureSelect(row.id, item);
                                          }}
                                          className="flex items-center justify-between p-2 rounded-xl hover:bg-blue-50 cursor-pointer text-xs transition-colors"
                                        >
                                          <span className="font-semibold text-slate-900">{item.name}</span>
                                          <span className="font-mono font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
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
                              <div className="relative">
                                <input
                                  type="text"
                                  placeholder="Search or edit accepted procedure..."
                                  value={row.procedure}
                                  onFocus={() => setActivePrefDropdownRowId(row.id)}
                                  onChange={(e) => {
                                    handlePrefProcedureChange(row.id, e.target.value);
                                    setActivePrefDropdownRowId(row.id);
                                  }}
                                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-emerald-600 font-bold shadow-2xs text-slate-900"
                                />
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
                        min={0}
                        value={patientPreferredDiscount === 0 ? "" : patientPreferredDiscount}
                        placeholder="0"
                        onChange={(e) => {
                          const val = e.target.value === "" ? 0 : Number(e.target.value.replace(/^0+/, "") || 0);
                          setPatientPreferredDiscount(val);
                        }}
                        className="w-28 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-mono font-bold outline-none focus:border-emerald-600 shadow-2xs text-slate-900 text-right"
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

                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isConsultantCase}
                        onChange={(e) => setIsConsultantCase(e.target.checked)}
                        className="size-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer"
                      />
                      <span className="font-bold text-xs text-slate-800">
                        Consultant Case Breakdown (Fee, Lab &amp; Consumables)
                      </span>
                    </label>
                  </div>
                  {isConsultantCase && (
                    <div className="space-y-3 pt-2 border-t border-slate-200">
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                        <div className="sm:col-span-1">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Consultant</label>
                          <select
                            value={consultantDoctorName}
                            onChange={(e) => setConsultantDoctorName(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600 shadow-2xs"
                          >
                            {consultantsList.map((c) => (
                              <option key={c.id} value={`${c.name} (${c.specialty})`}>
                                {c.name} ({c.specialty})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-1">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fee Type</label>
                          <select
                            value={consultantPayoutType}
                            onChange={(e) => setConsultantPayoutType(e.target.value as "percentage" | "fixed")}
                            className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600"
                          >
                            <option value="percentage">Percentage (%)</option>
                            <option value="fixed">Fixed Amount (₹)</option>
                          </select>
                        </div>
                        <div className="sm:col-span-1">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            {consultantPayoutType === "percentage" ? "Share (%)" : "Fee (₹)"}
                          </label>
                          {consultantPayoutType === "percentage" ? (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={consultantSharePercent}
                              onChange={(e) => setConsultantSharePercent(Number(e.target.value) || 0)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-slate-800 outline-none text-right focus:border-blue-600"
                            />
                          ) : (
                            <input
                              type="number"
                              min={0}
                              placeholder="0"
                              value={consultantFixedFee === 0 ? "" : consultantFixedFee}
                              onChange={(e) => setConsultantFixedFee(Number(e.target.value) || 0)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-slate-800 outline-none text-right focus:border-blue-600"
                            />
                          )}
                        </div>
                        <div className="sm:col-span-1">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Lab Cost (₹)</label>
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={caseLabCost === 0 ? "" : caseLabCost}
                            onChange={(e) => setCaseLabCost(Number(e.target.value) || 0)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-slate-800 outline-none text-right focus:border-blue-600"
                          />
                        </div>
                        <div className="sm:col-span-1">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Material / Implants (₹)</label>
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={caseMaterialCost === 0 ? "" : caseMaterialCost}
                            onChange={(e) => setCaseMaterialCost(Number(e.target.value) || 0)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-slate-800 outline-none text-right focus:border-blue-600"
                          />
                        </div>
                      </div>
                      {(() => {
                        const targetGross = preferredFinalCost > 0 ? preferredFinalCost : finalTreatmentCost;
                        const cFee = consultantPayoutType === "percentage"
                          ? (targetGross * consultantSharePercent) / 100
                          : consultantFixedFee;
                        const totalDirectCosts = cFee + caseLabCost + caseMaterialCost;
                        const clinicNetRetained = Math.max(0, targetGross - totalDirectCosts);
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200 text-xs">
                            <span className="text-slate-600">
                              Consultant Pay: <strong className="font-mono text-purple-700">₹{cFee}</strong>
                            </span>
                            <span className="text-slate-600">
                              Lab &amp; Consumables: <strong className="font-mono text-amber-700">₹{caseLabCost + caseMaterialCost}</strong>
                            </span>
                            <span className="font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                              Clinic Net: <strong className="font-mono text-emerald-700">₹{clinicNetRetained}</strong>
                            </span>
                          </div>
                        );
                      })()}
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
                        onClick={() => handleSaveTreatmentPlan(true)}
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

      {/* PRINTABLE SLIP / VIEW MODAL */}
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
                const pat = patients.find((p) => String(p.id) === String(viewingPlan.patientId));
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

                    {/* Standardized 2-Line Header Matching Clinical Records & Workdone */}
                    <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                      <span>TREATMENT PLAN &amp; COST ESTIMATION SLIP</span>
                      <span className="font-mono font-bold">DATE: {viewingPlan.date}</span>
                    </div>

                    <div className="space-y-4 pt-1">
                      {/* 1. Proposed Clinical Recommendation */}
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

                      {/* 2. Patient Preferred & Accepted Treatment */}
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

                      {/* Summary Cost Statement */}
                      <div className="mt-3 flex justify-end">
                        <div className="w-64 border border-slate-400 text-[11px]">
                          <div className="flex justify-between p-1.5 border-b border-slate-300 font-bold">
                            <span>Accepted Subtotal:</span>
                            <span className="font-mono">
                              ₹{viewingPlan.patientPreferredEstimatedTotal ?? viewingPlan.estimatedTotal}
                            </span>
                          </div>
                          {(viewingPlan.patientPreferredDiscount ?? viewingPlan.discount) > 0 && (
                            <div className="flex justify-between p-1.5 border-b border-slate-300 text-rose-700 font-bold">
                              <span>Special Concession / Discount:</span>
                              <span className="font-mono">
                                -₹{viewingPlan.patientPreferredDiscount ?? viewingPlan.discount}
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

                    {/* Patient & Doctor Signatures */}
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