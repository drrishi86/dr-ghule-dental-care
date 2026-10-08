import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect, useRef, Component, ErrorInfo, ReactNode } from "react";
import {
  Pill,
  Plus,
  Search,
  Printer,
  X,
  ArrowLeft,
  Save,
  Info,
  Check,
  ChevronDown,
  Settings2,
  Edit2,
  Trash2,
  Sparkles,
  FileText,
  Clock,
  Calendar,
  ArrowRight,
  Share2,
  Loader2,
  CalendarCheck,
  FolderOpen,
  AlertTriangle,
  RefreshCw
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  PrescriptionRecord,
  PrescriptionItem,
  syncPatientsFromCloud,
  syncPrescriptionsFromCloud,
  upsertPrescriptionToCloud,
  deletePrescriptionFromCloud,
  getSameDayRecordId,
  sendHeadlessWhatsApp,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";

// ------------------------------------------------------------------
// 1. ROUTE DEFINITION & SSR HYDRATION SAFETY WRAPPER
// ------------------------------------------------------------------
export const Route = createFileRoute("/_authenticated/prescriptions")({
  component: PrescriptionsWrapper,
  errorComponent: PrescriptionsErrorFallback,
});

function PrescriptionsErrorFallback({ error, reset }: { error: any; reset: () => void }) {
  return (
    <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-rose-200 shadow-xl space-y-4 text-center font-sans">
      <div className="size-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
        <AlertTriangle className="size-6" />
      </div>
      <div>
        <h2 className="text-base font-extrabold text-slate-900">Prescriptions Suite Recovery</h2>
        <p className="text-xs text-slate-500 mt-1">
          A corrupted local cache containing 'null' legacy data caused the module to crash.
        </p>
      </div>
      <div className="flex items-center justify-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.removeItem("clinic_auto_open_prescription");
              localStorage.removeItem("clinic_active_patient_id");
              localStorage.removeItem("clinic_active_episode_id");
              localStorage.removeItem("clinic_medicines_master");
              localStorage.removeItem("clinic_medicines_master_data");
              localStorage.removeItem("clinic_formulary_columns_master");
              localStorage.removeItem("clinic_formulary_dropdowns_master");
              localStorage.removeItem("clinic_prescriptions_data");
              localStorage.removeItem("clinic_prescriptions"); // Purging legacy key
            } catch (e) {}
            reset();
            window.location.reload();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all"
        >
          <RefreshCw className="size-3.5" />
          <span>Purge All Cache & Reload</span>
        </button>
      </div>
    </div>
  );
}

class PrescriptionsErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Prescriptions component error caught:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return <PrescriptionsErrorFallback error={this.state.error} reset={() => this.setState({ hasError: false, error: null })} />;
    }
    return this.props.children;
  }
}

function PrescriptionsWrapper() {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);
  
  if (!isClient) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-3 text-blue-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-sm">Loading Pharmacology Suite...</p>
        </div>
      </div>
    );
  }
  return (
    <PrescriptionsErrorBoundary>
      <PrescriptionsClientOnly />
    </PrescriptionsErrorBoundary>
  );
}

// ------------------------------------------------------------------
// 2. CONSTANTS & INTERFACES
// ------------------------------------------------------------------

function getSameDayPrescriptionIdFallback(records: PrescriptionRecord[], patientId: string): string | null {
  if (!patientId || !Array.isArray(records)) return null;
  const todayStr = new Date().toLocaleDateString("en-IN");
  const existing = records.filter(Boolean).find(
    (r) => r && String(r.patientId) === String(patientId) && r.date === todayStr
  );
  return existing ? existing.id : null;
}

export interface FormularyColumnConfig {
  id: string;
  label: string;
  showInRxReference: boolean;
}

export interface FormularyDropdownsConfig {
  types: string[];
  frequencies: string[];
  durations: string[];
  timings: string[];
}

export interface MedicineMasterItem {
  id: string;
  name: string;
  type: string;
  dosage?: string;
  strength?: string;
  freq?: string;
  frequency?: string;
  duration?: string;
  timing?: string;
  specificInstructions?: string;
  instructions?: string;
  customFields?: Record<string, string>;
}

const PRESCRIPTION_KITS: { id: string; name: string; items: PrescriptionItem[] }[] = [
  {
    id: "kit_extraction",
    name: "Extraction / Surgery",
    items: [
      { medicineName: "Augmentin (Amoxicillin + Clavulanate)", type: "Tablet" as any, dosage: "625 mg", frequency: "1-0-1", duration: "5 days", instructions: "After Food, Complete full antibiotic course" },
      { medicineName: "Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)", type: "Tablet" as any, dosage: "100mg + 325mg + 15mg", frequency: "1-0-1", duration: "5 days", instructions: "After Food" },
      { medicineName: "Omee (Omeprazole)", type: "Capsule" as any, dosage: "20 mg", frequency: "1-0-0", duration: "5 days", instructions: "Before Food, Take 30 mins before morning meal" },
      { medicineName: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash" as any, dosage: "10 ml", frequency: "1-0-1", duration: "7 days", instructions: "After Food, Start 24hrs after extraction. Do not spit vigorously." }
    ]
  },
  {
    id: "kit_pulpitis",
    name: "Acute Pulpitis / Severe Pain",
    items: [
      { medicineName: "Amoxicillin", type: "Capsule" as any, dosage: "500 mg", frequency: "1-1-1", duration: "5 days", instructions: "After Food, Swallow whole with water" },
      { medicineName: "Combiflam (Ibuprofen + Paracetamol)", type: "Tablet" as any, dosage: "400mg + 325mg", frequency: "1-0-1", duration: "3 days", instructions: "After Food" },
      { medicineName: "Pan-D (Pantoprazole + Domperidone)", type: "Capsule" as any, dosage: "40 mg", frequency: "1-0-0", duration: "5 days", instructions: "Before Food, Take 30 mins before breakfast" }
    ]
  },
  {
    id: "kit_perio",
    name: "Gingivitis / Perio",
    items: [
      { medicineName: "Metronidazole (Flagyl)", type: "Tablet" as any, dosage: "400 mg", frequency: "1-1-1", duration: "5 days", instructions: "After Food, Avoid alcohol completely" },
      { medicineName: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash" as any, dosage: "10 ml", frequency: "1-0-1", duration: "14 days", instructions: "After Food, Rinse undiluted for 1 min twice daily" },
      { medicineName: "Hexigel (Chlorhexidine Gluconate)", type: "Gel" as any, dosage: "1%", frequency: "1-0-1", duration: "14 days", instructions: "After Food, Apply topically over gums after brushing" }
    ]
  },
  {
    id: "kit_pedo",
    name: "Pediatric (Child) Infection",
    items: [
      { medicineName: "Amoxicillin Suspension", type: "Syrup" as any, dosage: "250 mg/5ml", frequency: "1-1-1", duration: "5 days", instructions: "After Food" },
      { medicineName: "Paracetamol Pediatric", type: "Syrup" as any, dosage: "250 mg/5ml", frequency: "1-1-1", duration: "3 days", instructions: "After Food, SOS for pain or fever" }
    ]
  }
];

const DEFAULT_FORMULARY_DROPDOWNS: FormularyDropdownsConfig = {
  types: ["Tablet", "Capsule", "Syrup", "Mouthwash", "Gel", "Drops", "Paint", "Injection"],
  frequencies: ["1-0-1", "1-1-1", "1-0-0", "0-0-1", "0-1-0", "SOS", "Stat"],
  durations: ["3 days", "5 days", "7 days", "10 days", "14 days", "As needed (SOS)"],
  timings: ["After Food", "Before Food"],
};

const DEFAULT_FORMULARY_COLUMNS: FormularyColumnConfig[] = [
  { id: "drugInteractions", label: "Drug Interactions", showInRxReference: true },
  { id: "dosagePerKg", label: "Dosage - per Kg of Weight", showInRxReference: true },
  { id: "dosageByAge", label: "Dosage as per Age", showInRxReference: true },
];

const DEFAULT_MASTER_MEDICINES: MedicineMasterItem[] = [
  {
    id: "m1",
    name: "Amoxicillin",
    type: "Capsule",
    dosage: "500 mg",
    strength: "500 mg",
    freq: "1-1-1",
    frequency: "1-1-1",
    duration: "5 days",
    timing: "After Food",
    specificInstructions: "Swallow whole with water",
    instructions: "Swallow whole with water",
    customFields: {
      drugInteractions: "Penicillin allergy, Allopurinol, Oral anticoagulants",
      dosagePerKg: "20–40 mg/kg/day divided every 8 hours",
      dosageByAge: "Adult: 500mg TID | Child (<12 yrs): 250mg TID",
    },
  },
  {
    id: "m2",
    name: "Augmentin (Amoxicillin + Clavulanate)",
    type: "Tablet",
    dosage: "625 mg",
    strength: "625 mg",
    freq: "1-0-1",
    frequency: "1-0-1",
    duration: "5 days",
    timing: "After Food",
    specificInstructions: "Complete full antibiotic course",
    instructions: "Complete full antibiotic course",
    customFields: {
      drugInteractions: "Avoid with Methotrexate, Warfarin, or Penicillin allergy",
      dosagePerKg: "25–45 mg/kg/day in 2 divided doses",
      dosageByAge: "Adult (>12 yrs): 625mg BD | Child: Pediatric suspension as per weight",
    },
  },
  {
    id: "m11",
    name: "Candid Mouth Paint (Clotrimazole)",
    type: "Paint",
    dosage: "1%",
    strength: "1%",
    freq: "1-1-1",
    frequency: "1-1-1",
    duration: "7 days",
    timing: "After Food",
    specificInstructions: "Apply over affected oral mucosa 3 times daily",
    instructions: "Apply over affected oral mucosa 3 times daily",
    customFields: {
      drugInteractions: "Minimal systemic absorption",
      dosagePerKg: "Topical mucosal application",
      dosageByAge: "Adults & Children: Apply 2–3 times daily",
    },
  },
  {
    id: "m9",
    name: "Chlorhexidine 0.2% Mouthwash",
    type: "Mouthwash",
    dosage: "10 ml",
    strength: "10 ml",
    freq: "1-0-1",
    frequency: "1-0-1",
    duration: "7 days",
    timing: "After Food",
    specificInstructions: "Rinse undiluted for 1 min twice daily; do not eat/drink for 30 mins after",
    instructions: "Rinse undiluted for 1 min twice daily; do not eat/drink for 30 mins after",
    customFields: {
      drugInteractions: "Wait 30 mins after SLS toothpaste before rinsing",
      dosagePerKg: "Topical oral rinse (Do not swallow)",
      dosageByAge: "Adults & Children (>6 yrs): 10ml rinse BD",
    },
  },
  {
    id: "m5",
    name: "Combiflam (Ibuprofen + Paracetamol)",
    type: "Tablet",
    dosage: "400mg + 325mg",
    strength: "400mg + 325mg",
    freq: "1-0-1",
    frequency: "1-0-1",
    duration: "5 days",
    timing: "After Food",
    specificInstructions: "Take after food with a full glass of water",
    instructions: "Take after food with a full glass of water",
    customFields: {
      drugInteractions: "Avoid with other NSAIDs, Aspirin, Anticoagulants, Peptic ulcer",
      dosagePerKg: "Ibuprofen component: 5–10 mg/kg/dose every 6–8 hrs",
      dosageByAge: "Adult (>12 yrs): 1 Tab BD/TID | Child: Use pediatric suspension",
    },
  },
  {
    id: "m12",
    name: "Dolo 650 (Paracetamol)",
    type: "Tablet",
    dosage: "650 mg",
    strength: "650 mg",
    freq: "1-0-1",
    frequency: "1-0-1",
    duration: "3 days",
    timing: "After Food",
    specificInstructions: "SOS for pain or fever (Keep minimum 4–6 hours gap between doses)",
    instructions: "SOS for pain or fever (Keep minimum 4–6 hours gap between doses)",
    customFields: {
      drugInteractions: "Caution in severe hepatic impairment, Chronic alcohol use, Warfarin",
      dosagePerKg: "10–15 mg/kg/dose every 6–8 hours (Max 60 mg/kg/day)",
      dosageByAge: "Adult (>12 yrs): 500–650mg BD/TID | Child: Pediatric syrup 15mg/kg",
    },
  },
  {
    id: "m10",
    name: "Hexigel (Chlorhexidine Gluconate)",
    type: "Gel",
    dosage: "1%",
    strength: "1%",
    freq: "1-0-1",
    frequency: "1-0-1",
    duration: "7 days",
    timing: "After Food",
    specificInstructions: "Apply topically over gums after brushing; do not rinse for 30 mins",
    instructions: "Apply topically over gums after brushing; do not rinse for 30 mins",
    customFields: {
      drugInteractions: "Avoid immediate use with anionic toothpaste",
      dosagePerKg: "Topical application",
      dosageByAge: "All ages: Pea-sized amount applied gently on gums BD",
    },
  },
  {
    id: "m6",
    name: "Ketorol DT",
    type: "Tablet",
    dosage: "10 mg",
    strength: "10 mg",
    freq: "0-0-1",
    frequency: "0-0-1",
    duration: "As needed (SOS)",
    timing: "After Food",
    specificInstructions: "Dispersible in half glass of water, SOS for severe pain only",
    instructions: "Dispersible in half glass of water, SOS for severe pain only",
    customFields: {
      drugInteractions: "Other NSAIDs, Aspirin, Anticoagulants, Renal disease, Asthma",
      dosagePerKg: "0.5 mg/kg (Max 10mg per dose)",
      dosageByAge: "Adults (>16 yrs): 10mg SOS (Max 40mg/day for <= 5 days)",
    },
  },
  {
    id: "m3",
    name: "Metronidazole (Flagyl)",
    type: "Tablet",
    dosage: "400 mg",
    strength: "400 mg",
    freq: "1-1-1",
    frequency: "1-1-1",
    duration: "5 days",
    timing: "After Food",
    specificInstructions: "Avoid alcohol completely during treatment",
    instructions: "Avoid alcohol completely during treatment",
    customFields: {
      drugInteractions: "Strict Alcohol contraindication (Disulfiram reaction), Warfarin, Lithium",
      dosagePerKg: "15–30 mg/kg/day in 3 divided doses",
      dosageByAge: "Adult: 400mg TID | Child: 200mg TID",
    },
  },
  {
    id: "m8",
    name: "Omee (Omeprazole)",
    type: "Capsule",
    dosage: "20 mg",
    strength: "20 mg",
    freq: "1-0-0",
    frequency: "1-0-0",
    duration: "5 days",
    timing: "Before Food",
    specificInstructions: "Take 30 minutes before morning meal",
    instructions: "Take 30 minutes before morning meal",
    customFields: {
      drugInteractions: "Clopidogrel, Diazepam, Phenytoin, Warfarin",
      dosagePerKg: "0.7–1 mg/kg/day once daily",
      dosageByAge: "Adult: 20mg OD empty stomach",
    },
  },
  {
    id: "m7",
    name: "Pan-D (Pantoprazole + Domperidone)",
    type: "Capsule",
    dosage: "40 mg",
    strength: "40 mg",
    freq: "1-0-0",
    frequency: "1-0-0",
    duration: "5 days",
    timing: "Before Food",
    specificInstructions: "Take 30 minutes before breakfast",
    instructions: "Take 30 minutes before breakfast",
    customFields: {
      drugInteractions: "Ketoconazole, Atazanavir, Clopidogrel",
      dosagePerKg: "Adult fixed dose",
      dosageByAge: "Adults (>12 yrs): 1 Cap empty stomach morning",
    },
  },
  {
    id: "m4",
    name: "Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)",
    type: "Tablet",
    dosage: "100mg + 325mg + 15mg",
    strength: "100mg + 325mg + 15mg",
    freq: "1-0-1",
    frequency: "1-0-1",
    duration: "5 days",
    timing: "After Food",
    specificInstructions: "Take strictly after meals to avoid gastric irritation",
    instructions: "Take strictly after meals to avoid gastric irritation",
    customFields: {
      drugInteractions: "Avoid in Peptic Ulcer, Asthma, Renal impairment, Anticoagulants",
      dosagePerKg: "Not recommended for young children (Adult formulation)",
      dosageByAge: "Adults (>18 yrs): 1 Tab twice daily",
    },
  },
];

const MEDICINES_KEY = "clinic_medicines_master";
const MEDICINES_STORAGE_KEY = "clinic_medicines_master_data";
const FORMULARY_COLUMNS_KEY = "clinic_formulary_columns_master";
const FORMULARY_DROPDOWNS_KEY = "clinic_formulary_dropdowns_master";
const PATIENT_WEIGHTS_KEY = "clinic_patient_weights_data";

function sortMedicinesAlphabetically(list: MedicineMasterItem[]): MedicineMasterItem[] {
  if (!Array.isArray(list)) return [];
  return [...list].filter(Boolean).sort((a, b) =>
    (a?.name || "").localeCompare(b?.name || "", undefined, { sensitivity: "base" })
  );
}

function normalizeMasterMed(raw: any, idx: number): MedicineMasterItem {
  if (!raw || typeof raw !== "object") raw = {};
  const dosageVal = raw.dosage || raw.strength || "Standard";
  const freqVal = raw.freq || raw.frequency || "1-0-1";
  const timingVal: string =
    raw.timing ||
    (raw.instructions && String(raw.instructions).toLowerCase().includes("before")
      ? "Before Food"
      : "After Food");
  let specInst = raw.specificInstructions ?? raw.instructions ?? "";
  if (specInst === "After Food" || specInst === "Before Food") {
    specInst = "";
  }
  const custom: Record<string, string> = { ...(raw.customFields || {}) };
  if (raw.drugInteractions && !custom.drugInteractions) custom.drugInteractions = raw.drugInteractions;
  if (raw.dosagePerKg && !custom.dosagePerKg) custom.dosagePerKg = raw.dosagePerKg;
  if (raw.dosageByAge && !custom.dosageByAge) custom.dosageByAge = raw.dosageByAge;
  return {
    id: raw.id || `med_${idx}_${Date.now()}`,
    name: raw.name || "",
    type: raw.type || "Tablet",
    dosage: dosageVal,
    strength: dosageVal,
    freq: freqVal,
    frequency: freqVal,
    duration: raw.duration || "5 days",
    timing: timingVal,
    specificInstructions: specInst,
    instructions: specInst,
    customFields: custom,
  };
}

// ------------------------------------------------------------------
// 3. MAIN COMPONENT (CLIENT ONLY)
// ------------------------------------------------------------------
function PrescriptionsClientOnly() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();

  useEffect(() => {
    if (currentSession?.role?.toLowerCase() === "receptionist") {
      alert("Access Denied: Prescriptions are restricted to the Dentist.");
      navigate({ to: "/registration" });
    }
  }, [currentSession, navigate]);

  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const pts = getLocalPatients();
      return Array.isArray(pts) ? pts.filter(Boolean) : [];
    } catch { return []; }
  });
  
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]); 
  const [loading, setLoading] = useState(true);
  const [isSendingWa, setIsSendingWa] = useState<string | null>(null);
  const [printLayoutPreset, setPrintLayoutPreset] = useState<"a4" | "a5_thermal">("a4");
  
  const [patientWeights, setPatientWeights] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(PATIENT_WEIGHTS_KEY);
      if (!saved || saved === "null") return {};
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });

  const [formularyColumns, setFormularyColumns] = useState<FormularyColumnConfig[]>(() => {
    if (typeof window === "undefined") return DEFAULT_FORMULARY_COLUMNS;
    try {
      const saved = localStorage.getItem(FORMULARY_COLUMNS_KEY);
      if (saved && saved !== "null") {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.filter(Boolean);
      }
    } catch {}
    return DEFAULT_FORMULARY_COLUMNS;
  });

  const [formularyDropdowns, setFormularyDropdowns] = useState<FormularyDropdownsConfig>(() => {
    if (typeof window === "undefined") return DEFAULT_FORMULARY_DROPDOWNS;
    try {
      const saved = localStorage.getItem(FORMULARY_DROPDOWNS_KEY);
      if (saved && saved !== "null") {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          return {
            types: Array.isArray(parsed.types) && parsed.types.length > 0 ? parsed.types.filter(Boolean) : DEFAULT_FORMULARY_DROPDOWNS.types,
            frequencies: Array.isArray(parsed.frequencies) && parsed.frequencies.length > 0 ? parsed.frequencies.filter(Boolean) : DEFAULT_FORMULARY_DROPDOWNS.frequencies,
            durations: Array.isArray(parsed.durations) && parsed.durations.length > 0 ? parsed.durations.filter(Boolean) : DEFAULT_FORMULARY_DROPDOWNS.durations,
            timings: Array.isArray(parsed.timings) && parsed.timings.length > 0 ? parsed.timings.filter(Boolean) : DEFAULT_FORMULARY_DROPDOWNS.timings,
          };
        }
      }
    } catch {}
    return DEFAULT_FORMULARY_DROPDOWNS;
  });

  const [activeDropdownManager, setActiveDropdownManager] = useState<
    null | "types" | "frequencies" | "durations" | "timings"
  >(null);
  const [newDropdownOptionText, setNewDropdownOptionText] = useState("");
  const [editingDropdownIdx, setEditingDropdownIdx] = useState<number | null>(null);
  const [editingDropdownText, setEditingDropdownText] = useState("");

  const [medicinesMaster, setMedicinesMaster] = useState<MedicineMasterItem[]>(() => {
    if (typeof window === "undefined") return sortMedicinesAlphabetically(DEFAULT_MASTER_MEDICINES);
    try {
      const saved = localStorage.getItem(MEDICINES_KEY) || localStorage.getItem(MEDICINES_STORAGE_KEY);
      if (saved && saved !== "null") {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortMedicinesAlphabetically(parsed.filter(Boolean).map((m, i) => normalizeMasterMed(m, i)));
        }
      }
    } catch {}
    return sortMedicinesAlphabetically(DEFAULT_MASTER_MEDICINES);
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPrescriptionId, setEditingPrescriptionId] = useState<string | null>(null);
  const [viewingRx, setViewingRx] = useState<PrescriptionRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
    } catch { return ""; }
  });

  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return getActiveEpisodeId();
  });

  const [items, setItems] = useState<PrescriptionItem[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [recallPeriodPreset, setRecallPeriodPreset] = useState<string>("1 week");
  const [specificRecallDate, setSpecificRecallDate] = useState<string>("");
  const [medSearch, setMedSearch] = useState("");
  const [isMedDropdownOpen, setIsMedDropdownOpen] = useState(false);
  const [selectedMed, setSelectedMed] = useState<MedicineMasterItem | null>(null);
  const [medType, setMedType] = useState<string>("Tablet");
  const [medDosage, setMedDosage] = useState("");
  const [medFrequency, setMedFrequency] = useState("1-0-1");
  const [medDuration, setMedDuration] = useState("5 days");
  const [medTiming, setMedTiming] = useState<string>("After Food");
  const [medInstructions, setMedInstructions] = useState("");
  const [medCustomFields, setMedCustomFields] = useState<Record<string, string>>({});
  const [editingItemIdx, setEditingItemIdx] = useState<number | null>(null);
  const [masterSavedFeedback, setMasterSavedFeedback] = useState(false);

  const resetMedBuilder = () => {
    setMedSearch("");
    setIsMedDropdownOpen(false);
    setSelectedMed(null);
    setMedType(formularyDropdowns.types[0] || "Tablet");
    setMedDosage("");
    setMedFrequency(formularyDropdowns.frequencies[0] || "1-0-1");
    setMedDuration(formularyDropdowns.durations[1] || formularyDropdowns.durations[0] || "5 days");
    setMedTiming(formularyDropdowns.timings[0] || "After Food");
    setMedInstructions("");
    setMedCustomFields({});
    setEditingItemIdx(null);
    setActiveDropdownManager(null);
  };

  const calculateTargetRecallDate = (): string => {
    if (specificRecallDate) return specificRecallDate;
    if (recallPeriodPreset === "No strict recall") return "No strict recall";
    const d = new Date();
    if (recallPeriodPreset === "1 week") d.setDate(d.getDate() + 7);
    else if (recallPeriodPreset === "2 weeks") d.setDate(d.getDate() + 14);
    else if (recallPeriodPreset === "1 month") d.setMonth(d.getMonth() + 1);
    else if (recallPeriodPreset === "3 months") d.setMonth(d.getMonth() + 3);
    else if (recallPeriodPreset === "6 months") d.setMonth(d.getMonth() + 6);
    return d.toISOString().split("T")[0];
  };

  const loadExistingPrescriptionIntoForm = (rx: PrescriptionRecord) => {
    try {
      if (!rx) return;
      setEditingPrescriptionId(rx.id);
      setSelectedPatientId(rx.patientId || "");
      setActivePatientId(rx.patientId || "");
      
      setCurrentEpisodeId(rx.episodeId || null);
      setActiveEpisodeId(rx.episodeId || null);

      if (typeof window !== "undefined" && rx.patientId) {
        localStorage.setItem("clinic_active_patient_id", rx.patientId);
      }
      
      setItems(Array.isArray(rx.items) ? rx.items.filter(Boolean) : []);
      setSpecialInstructions(rx.instructions || "");
      
      if ((rx as any).recallPeriod) {
        setRecallPeriodPreset((rx as any).recallPeriod);
        if (rx.nextVisit && rx.nextVisit !== (rx as any).recallPeriod && rx.nextVisit !== "No strict recall") {
          setSpecificRecallDate(rx.nextVisit);
        } else {
          setSpecificRecallDate("");
        }
      } else if (rx.nextVisit) {
        setSpecificRecallDate(rx.nextVisit);
        setRecallPeriodPreset("1 week");
      } else {
        setRecallPeriodPreset("1 week");
        setSpecificRecallDate("");
      }
      resetMedBuilder();
    } catch (err) {
      console.error("Prescriptions load error handled gracefully.", err);
    } finally {
      setIsModalOpen(true);
    }
  };

  const openNewPrescription = (patIdToUse?: string, currentRxs = prescriptions) => {
    try {
      const pId =
        patIdToUse ||
        (typeof window !== "undefined" ? localStorage.getItem("clinic_active_patient_id") : "") ||
        getActivePatientId() ||
        selectedPatientId ||
        "";
        
      setSelectedPatientId(pId);
      setActivePatientId(pId);
      
      if (pId && typeof window !== "undefined") {
        localStorage.setItem("clinic_active_patient_id", pId);
      }
      
      if (pId) {
        const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
        const patEps = safeEps.filter(e => e && String(e.patientId) === String(pId));
        const activeEp = patEps.find(e => e.status === "Active") || 
                         (patEps.length > 0 ? [...patEps].sort((a, b) => {
                            const d1 = new Date(b?.startDate || 0).getTime();
                            const d2 = new Date(a?.startDate || 0).getTime();
                            return (isNaN(d1) ? 0 : d1) - (isNaN(d2) ? 0 : d2);
                         })[0] : undefined);
                         
        if (activeEp) {
          setCurrentEpisodeId(activeEp.id);
          setActiveEpisodeId(activeEp.id);
        } else {
          setCurrentEpisodeId(null);
          setActiveEpisodeId(null);
        }

        const safeRxs = Array.isArray(currentRxs) ? currentRxs.filter(Boolean) : [];
        const existingTodayId = (typeof getSameDayRecordId === "function")
          ? getSameDayRecordId(safeRxs, pId)
          : getSameDayPrescriptionIdFallback(safeRxs, pId);
          
        if (existingTodayId) {
          const existingRx = safeRxs.find((rx) => rx && rx.id === existingTodayId);
          if (existingRx) {
            loadExistingPrescriptionIntoForm(existingRx);
            return;
          }
        }
      }
      
      setEditingPrescriptionId(null);
      setItems([]);
      setSpecialInstructions("");
      setRecallPeriodPreset("1 week");
      setSpecificRecallDate("");
      resetMedBuilder();
    } catch (err) {
      console.error("Prescriptions open error handled gracefully.", err);
    } finally {
      setIsModalOpen(true);
    }
  };

  const handleApplyKit = (kitItems: PrescriptionItem[]) => {
    setItems((prev) => [...(Array.isArray(prev) ? prev.filter(Boolean) : []), ...(Array.isArray(kitItems) ? kitItems.filter(Boolean) : [])]);
  };

  useEffect(() => {
    async function fetchData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        const cloudRxs = await syncPrescriptionsFromCloud().catch(() => []);
        const cloudEps = await syncEpisodesFromCloud().catch(() => []); 
        const settingsRes = await supabase.from("clinic_settings").select("*").catch(() => ({ data: null }));
        
        setPatients(Array.isArray(cloudPts) ? cloudPts.filter(Boolean) : []);
        setPrescriptions(Array.isArray(cloudRxs) ? cloudRxs.filter(Boolean) : []);
        setEpisodes(Array.isArray(cloudEps) ? cloudEps.filter(Boolean) : []);
        
        if (settingsRes?.data) {
          settingsRes.data.forEach((row: any) => {
            if (row.key === "formulary_columns" && Array.isArray(row.value)) {
              setFormularyColumns(row.value.filter(Boolean));
              localStorage.setItem(FORMULARY_COLUMNS_KEY, JSON.stringify(row.value.filter(Boolean)));
            }
            if (row.key === "formulary_dropdowns" && row.value && typeof row.value === "object") {
              const mergedDropdowns: FormularyDropdownsConfig = {
                types: Array.isArray(row.value.types) && row.value.types.length > 0 ? row.value.types.filter(Boolean) : DEFAULT_FORMULARY_DROPDOWNS.types,
                frequencies: Array.isArray(row.value.frequencies) && row.value.frequencies.length > 0 ? row.value.frequencies.filter(Boolean) : DEFAULT_FORMULARY_DROPDOWNS.frequencies,
                durations: Array.isArray(row.value.durations) && row.value.durations.length > 0 ? row.value.durations.filter(Boolean) : DEFAULT_FORMULARY_DROPDOWNS.durations,
                timings: Array.isArray(row.value.timings) && row.value.timings.length > 0 ? row.value.timings.filter(Boolean) : DEFAULT_FORMULARY_DROPDOWNS.timings,
              };
              setFormularyDropdowns(mergedDropdowns);
              localStorage.setItem(FORMULARY_DROPDOWNS_KEY, JSON.stringify(mergedDropdowns));
            }
            if (row.key === "medicines" && Array.isArray(row.value)) {
              const normalized = sortMedicinesAlphabetically(
                row.value.filter(Boolean).map((m: any, i: number) => normalizeMasterMed(m, i))
              );
              setMedicinesMaster(normalized);
              localStorage.setItem(MEDICINES_KEY, JSON.stringify(normalized));
              localStorage.setItem(MEDICINES_STORAGE_KEY, JSON.stringify(normalized));
            }
            if (row.key === "patient_weights" && row.value && typeof row.value === "object") {
              setPatientWeights((prev) => {
                const merged = { ...prev, ...row.value };
                localStorage.setItem(PATIENT_WEIGHTS_KEY, JSON.stringify(merged));
                return merged;
              });
            }
          });
        }
      } catch (e) {
        console.error("Failed to sync prescriptions data:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  useEffect(() => {
    if (!loading && typeof window !== "undefined") {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        setCurrentEpisodeId(getActiveEpisodeId());
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_prescription");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_prescription");
        openNewPrescription(lockedId || "", prescriptions);
      }
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      let lockedId = "";
      if (typeof window !== "undefined") {
        lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      }
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      setCurrentEpisodeId(getActiveEpisodeId());
      openNewPrescription(lockedId || "", prescriptions);
    };
    
    const handlePatientChange = () => {
      setCurrentEpisodeId(getActiveEpisodeId());
    };
    
    window.addEventListener("clinic_trigger_prescription_modal", handleTrigger);
    window.addEventListener("clinic_active_patient_changed", handlePatientChange);
    return () => {
      window.removeEventListener("clinic_trigger_prescription_modal", handleTrigger);
      window.removeEventListener("clinic_active_patient_changed", handlePatientChange);
    };
  }, [prescriptions]);

  const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
  const activePatient = safePts.find((p) => String(p?.id) === String(selectedPatientId));
  const activePatientWeight = activePatient && patientWeights
    ? (activePatient as any).weight || patientWeights[activePatient?.id] || ""
    : "";

  const saveFormularyDropdowns = async (updated: FormularyDropdownsConfig) => {
    setFormularyDropdowns(updated);
    localStorage.setItem(FORMULARY_DROPDOWNS_KEY, JSON.stringify(updated));
    try {
      await supabase.from("clinic_settings").upsert({
        key: "formulary_dropdowns",
        value: updated,
        updated_at: new Date().toISOString(),
      });
    } catch (e) {
      console.error("Failed to sync formulary dropdowns:", e);
    }
  };

  const handleAddDropdownOption = async (category: keyof FormularyDropdownsConfig) => {
    const val = newDropdownOptionText.trim();
    if (!val) return;
    const currentList = Array.isArray(formularyDropdowns[category]) ? formularyDropdowns[category].filter(Boolean) : [];
    if (currentList.includes(val)) {
      alert("This option already exists.");
      return;
    }
    const updated: FormularyDropdownsConfig = {
      ...formularyDropdowns,
      [category]: [...currentList, val],
    };
    await saveFormularyDropdowns(updated);
    if (category === "types") setMedType(val);
    if (category === "frequencies") setMedFrequency(val);
    if (category === "durations") setMedDuration(val);
    if (category === "timings") setMedTiming(val);
    setNewDropdownOptionText("");
  };

  const handleSaveEditDropdownOption = async (
    category: keyof FormularyDropdownsConfig,
    idx: number
  ) => {
    const val = editingDropdownText.trim();
    if (!val) return;
    const safeList = Array.isArray(formularyDropdowns[category]) ? formularyDropdowns[category] : [];
    const oldVal = safeList[idx];
    const updatedList = safeList.map((item, i) => (i === idx ? val : item)).filter(Boolean);
    const updated: FormularyDropdownsConfig = {
      ...formularyDropdowns,
      [category]: updatedList,
    };
    setEditingDropdownIdx(null);
    setEditingDropdownText("");
    await saveFormularyDropdowns(updated);
    if (category === "types" && medType === oldVal) setMedType(val);
    if (category === "frequencies" && medFrequency === oldVal) setMedFrequency(val);
    if (category === "durations" && medDuration === oldVal) setMedDuration(val);
    if (category === "timings" && medTiming === oldVal) setMedTiming(val);
  };

  const handleDeleteDropdownOption = async (
    category: keyof FormularyDropdownsConfig,
    idx: number
  ) => {
    const currentList = Array.isArray(formularyDropdowns[category]) ? formularyDropdowns[category].filter(Boolean) : [];
    if (currentList.length <= 1) {
      alert("At least one dropdown option must remain.");
      return;
    }
    const optToRemove = currentList[idx];
    if (!confirm(`Delete "${optToRemove}" from dropdown options?`)) return;
    const updatedList = currentList.filter((_, i) => i !== idx);
    const updated: FormularyDropdownsConfig = {
      ...formularyDropdowns,
      [category]: updatedList,
    };
    await saveFormularyDropdowns(updated);
    if (category === "types" && medType === optToRemove) setMedType(updatedList[0] || "Tablet");
    if (category === "frequencies" && medFrequency === optToRemove) setMedFrequency(updatedList[0] || "1-0-1");
    if (category === "durations" && medDuration === optToRemove) setMedDuration(updatedList[0] || "5 days");
    if (category === "timings" && medTiming === optToRemove) setMedTiming(updatedList[0] || "After Food");
  };

  const handleSelectMed = (med: MedicineMasterItem) => {
    if (!med) return;
    setSelectedMed(med);
    setMedSearch(med.name || "");
    setIsMedDropdownOpen(false);
    setMedType(med.type || "Tablet");
    setMedDosage(med.dosage || med.strength || "");
    setMedFrequency(med.freq || med.frequency || "1-0-1");
    setMedDuration(med.duration || "5 days");
    setMedTiming(med.timing || "After Food");
    setMedInstructions(med.specificInstructions ?? med.instructions ?? "");
    setMedCustomFields({ ...(med.customFields || {}) });
  };

  const handleSaveCurrentMedToMasterFormulary = async () => {
    const medNameClean = (selectedMed ? selectedMed.name : medSearch).trim();
    if (!medNameClean) {
      alert("Please select or enter a medicine name first.");
      return;
    }
    const updatedMedObj: MedicineMasterItem = {
      id: selectedMed?.id || `med_${Date.now()}`,
      name: medNameClean,
      type: medType || "Tablet",
      dosage: medDosage || "Standard",
      strength: medDosage || "Standard",
      freq: medFrequency || "1-0-1",
      frequency: medFrequency || "1-0-1",
      duration: medDuration || "5 days",
      timing: medTiming,
      specificInstructions: medInstructions.trim(),
      instructions: medInstructions.trim(),
      customFields: { ...medCustomFields },
    };
    
    const safeMaster = Array.isArray(medicinesMaster) ? medicinesMaster.filter(Boolean) : [];
    const existingIdx = safeMaster.findIndex(
      (m) => m?.id === selectedMed?.id || (m?.name || "").toLowerCase() === medNameClean.toLowerCase()
    );
    
    let updatedMasterList: MedicineMasterItem[];
    if (existingIdx >= 0) {
      updatedMasterList = safeMaster.map((m, i) => (i === existingIdx ? updatedMedObj : m));
    } else {
      updatedMasterList = [updatedMedObj, ...safeMaster];
    }
    
    const sortedMasterList = sortMedicinesAlphabetically(updatedMasterList);
    setMedicinesMaster(sortedMasterList);
    setSelectedMed(updatedMedObj);
    localStorage.setItem(MEDICINES_KEY, JSON.stringify(sortedMasterList));
    localStorage.setItem(MEDICINES_STORAGE_KEY, JSON.stringify(sortedMasterList));
    try {
      await supabase.from("clinic_settings").upsert({
        key: "medicines",
        value: sortedMasterList,
        updated_at: new Date().toISOString(),
      });
    } catch (e) {
      console.error("Failed to sync updated medicine to cloud:", e);
    }
    setMasterSavedFeedback(true);
    setTimeout(() => setMasterSavedFeedback(false), 2500);
  };

  const handleAddMedicineItem = () => {
    if (!selectedMed && !medSearch.trim()) {
      alert("Please select or enter a medicine name.");
      return;
    }
    const medName = selectedMed ? selectedMed.name : medSearch.trim();
    const cleanInstructions = medInstructions.trim();
    const combinedInstructions = cleanInstructions
      ? `${medTiming}, ${cleanInstructions}`
      : medTiming;
    const newItem: PrescriptionItem = {
      medicineName: medName,
      type: (medType || "Tablet") as any,
      dosage: medDosage || "As directed",
      frequency: medFrequency,
      duration: medDuration,
      instructions: combinedInstructions,
    };
    
    const safeItems = Array.isArray(items) ? items.filter(Boolean) : [];
    if (editingItemIdx !== null) {
      setItems(safeItems.map((it, idx) => (idx === editingItemIdx ? newItem : it)));
    } else {
      setItems([...safeItems, newItem]);
    }
    resetMedBuilder();
  };

  const handleEditAddedItem = (idx: number) => {
    const safeItems = Array.isArray(items) ? items.filter(Boolean) : [];
    const it = safeItems[idx];
    if (!it) return;
    
    setEditingItemIdx(idx);
    const safeMaster = Array.isArray(medicinesMaster) ? medicinesMaster.filter(Boolean) : [];
    const matchedMaster = safeMaster.find(
      (m) => (m?.name || "").toLowerCase() === (it.medicineName || "").toLowerCase()
    );
    
    setSelectedMed(matchedMaster || null);
    setMedSearch(it.medicineName || "");
    setMedType(it.type || matchedMaster?.type || "Tablet");
    setMedDosage(it.dosage === "As directed" ? "" : it.dosage);
    setMedFrequency(it.frequency || "1-0-1");
    setMedDuration(it.duration || "5 days");
    
    const rawInst = it.instructions || "";
    const safeTimings = Array.isArray(formularyDropdowns.timings) ? formularyDropdowns.timings.filter(Boolean) : [];
    const matchedTiming = safeTimings.find((t) =>
      rawInst.toLowerCase().startsWith(t.toLowerCase())
    );
    
    if (matchedTiming) {
      setMedTiming(matchedTiming);
      const regex = new RegExp(`^${matchedTiming},?\\s*`, "i");
      setMedInstructions(rawInst.replace(regex, ""));
    } else if (rawInst.startsWith("Before Food")) {
      setMedTiming("Before Food");
      setMedInstructions(rawInst.replace(/^Before Food,?\s*/i, ""));
    } else {
      setMedTiming("After Food");
      setMedInstructions(rawInst.replace(/^After Food,?\s*/i, ""));
    }
    setMedCustomFields({ ...(matchedMaster?.customFields || {}) });
  };

  const handleRemoveMedicineItem = (idx: number) => {
    if (editingItemIdx === idx) resetMedBuilder();
    setItems(Array.isArray(items) ? items.filter(Boolean).filter((_, i) => i !== idx) : []);
  };

  const handleSavePrescription = async (proceedToTreatmentPlan: boolean = false) => {
    const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
    const patId = selectedPatientId || (safePts.length > 0 ? safePts[0].id : "");
    const pat = safePts.find((p) => String(p?.id) === String(patId));
    if (!patId) {
      alert("Please select a patient first.");
      return;
    }
    const safeItems = Array.isArray(items) ? items.filter(Boolean) : [];
    if (safeItems.length === 0) {
      alert("Please prescribe at least one medication.");
      return;
    }
    const calculatedRecall = calculateTargetRecallDate();
    const rxId = editingPrescriptionId || `rx_${Date.now()}`;
    const newRx: any = {
      id: rxId,
      episodeId: currentEpisodeId || undefined, 
      patientId: patId,
      patientName: pat?.name || "",
      registrationId: pat?.registrationId || "—",
      date: new Date().toLocaleDateString("en-IN"),
      items: safeItems,
      instructions: specialInstructions,
      nextVisit: calculatedRecall,
      recallPeriod: recallPeriodPreset,
    };
    await upsertPrescriptionToCloud(newRx);
    const updatedList = await syncPrescriptionsFromCloud();
    setPrescriptions(Array.isArray(updatedList) ? updatedList.filter(Boolean) : []);
    setActivePatientId(patId);
    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", patId);
    }
    setIsModalOpen(false);
    if (proceedToTreatmentPlan) {
      if (typeof window !== "undefined") {
        localStorage.setItem("clinic_auto_open_treatment_plan", "true");
      }
      navigate({ to: "/treatment-plan" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_trigger_treatment_plan_modal"));
      }, 60);
    }
  };

  const handleDeletePrescription = async (prescriptionId: string) => {
    if (!confirm("Are you sure you want to delete this prescription record?")) return;
    await deletePrescriptionFromCloud(prescriptionId);
    const updatedList = await syncPrescriptionsFromCloud();
    setPrescriptions(Array.isArray(updatedList) ? updatedList.filter(Boolean) : []);
  };

  const sendPrescriptionWhatsApp = async (rx: PrescriptionRecord) => {
    if (!rx) return;
    const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
    const pat = safePts.find((p) => String(p?.id) === String(rx.patientId));
    const phone = pat?.mobile || "";
    
    const safeItems = Array.isArray(rx.items) ? rx.items.filter(Boolean) : [];
    const itemsList = safeItems
      .map(
        (m, idx) =>
          `${idx + 1}. *${m?.medicineName}* (${m?.dosage || "Std"})\n   • Type: ${m?.type || "Tablet"} | Freq: ${m?.frequency} | Duration: ${m?.duration}\n   • Instructions: ${m?.instructions}`
      )
      .join("\n\n");
      
    const message = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Centre of Excellence for Microdentistry & Implants*\n\n*PATIENT PRESCRIPTION (℞)*\n👤 *Patient:* ${pat?.name || rx.patientName || "Patient"}\n🆔 *Reg No:* ${pat?.registrationId || "—"}\n📅 *Date:* ${rx.date}\n\n*PRESCRIBED MEDICINES:*\n${itemsList}\n\n${
      rx.instructions ? `*Special Advice:* ${rx.instructions}\n` : ""
    }${
      rx.nextVisit ? `*Recall / Next Review:* ${rx.nextVisit}\n` : ""
    }\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
    
    setIsSendingWa(rx.id);
    const success = await sendHeadlessWhatsApp(phone, message);
    setIsSendingWa(null);
    
    if (success) {
      alert("WhatsApp prescription successfully sent in the background!");
    }
  };

  const handleDownloadPDF = () => {
    window.print();
  };

  const safeMaster = Array.isArray(medicinesMaster) ? medicinesMaster.filter(Boolean) : [];
  const filteredMedicines = sortMedicinesAlphabetically(
    safeMaster.filter((m) =>
      (m?.name || "").toLowerCase().includes(medSearch.toLowerCase())
    )
  );
  
  const visibleReferenceColumns = Array.isArray(formularyColumns) ? formularyColumns.filter(Boolean).filter((col) => col?.showInRxReference) : [];
  
  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();
  const safePrescriptions = Array.isArray(prescriptions) ? prescriptions.filter(Boolean) : [];
  
  const filteredPrescriptions = safePrescriptions.filter((rx) => {
    if (!safeSearchTerm) return true;
    const pat = safePts.find((p) => String(p?.id) === String(rx?.patientId));
    const patName = pat?.name || rx?.patientName || "";
    const regId = pat?.registrationId || "";
    const epId = rx?.episodeId || "";
    const safeItems = Array.isArray(rx?.items) ? rx.items.filter(Boolean) : [];
    const medsText = safeItems.map((i) => i?.medicineName).join(" ").toLowerCase();
    
    return (
      patName.toLowerCase().includes(safeSearchTerm) ||
      regId.toLowerCase().includes(safeSearchTerm) ||
      (rx?.date || "").includes(safeSearchTerm) ||
      epId.toLowerCase().includes(safeSearchTerm) ||
      medsText.includes(safeSearchTerm)
    );
  });

  const dropdownCategoryTitles: Record<keyof FormularyDropdownsConfig, string> = {
    types: "1. TYPE Dropdown Options",
    frequencies: "2. FREQUENCY Dropdown Options",
    durations: "3A. DURATION Dropdown Options",
    timings: "3B. TIMING Dropdown Options",
  };

  // Time Machine Read-Only Detection
  const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
  const activeEp = safeEps.find(e => e?.id === currentEpisodeId);
  const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingPrescriptionId && !currentEpisodeId);

  return (
    <div className="space-y-6 font-sans text-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <Pill className="size-3 text-blue-600" />
            Pharmacology & Prescription Suite
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Prescriptions Manager</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => openNewPrescription()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>+ Create New Prescription</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search prescriptions by Patient Name, Registration ID, Date, or Medicine..."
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
                <th className="px-4 py-3.5 w-32">Reg ID & Case</th>
                <th className="px-5 py-3.5">Patient Details</th>
                <th className="px-4 py-3.5">Medicines Prescribed</th>
                <th className="px-4 py-3.5">Recall / Review</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    Syncing prescriptions from cloud...
                  </td>
                </tr>
              ) : filteredPrescriptions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    No prescriptions recorded yet. Click &quot;+ Create New Prescription&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPrescriptions.map((rx) => {
                  const pat = safePts.find((p) => String(p?.id) === String(rx?.patientId));
                  const rxItems = Array.isArray(rx?.items) ? rx.items.filter(Boolean) : [];
                  return (
                    <tr key={rx.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">{rx.date}</td>
                      <td className="px-4 py-3.5 font-mono font-bold text-blue-700">
                        <span className="inline-block bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 w-fit">
                          {pat?.registrationId || rx.registrationId || "—"}
                        </span>
                        {rx.episodeId && (
                          <span className="block mt-1 text-[9px] font-mono text-slate-400 truncate w-24" title={rx.episodeId}>
                            {rx.episodeId}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100/70 text-blue-700 font-extrabold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                            {(pat?.name || rx.patientName || "P").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{pat?.name || rx.patientName || "Unknown Patient"}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-800 font-medium max-w-xs truncate" title={rxItems.length > 0 ? rxItems.map((i) => i?.medicineName).join(", ") : "—"}>
                        {rxItems.length > 0 ? rxItems.map((i) => i?.medicineName).join(", ") : "—"}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-bold text-indigo-700">
                        {rx.nextVisit || (rx as any).recallPeriod || "No strict recall"}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => setViewingRx(rx)}
                          onEdit={() => loadExistingPrescriptionIntoForm(rx)}
                          onPrint={() => {
                            setViewingRx(rx);
                            setTimeout(() => window.print(), 200);
                          }}
                          onShare={() => sendPrescriptionWhatsApp(rx)}
                          onDelete={() => handleDeletePrescription(rx.id)}
                          viewTitle="View / Print Rx Slip"
                          editTitle="Edit Prescription"
                          printTitle="Print Rx"
                          shareTitle="Share Rx via WhatsApp"
                          deleteTitle="Delete Rx"
                          deleteDescription={`Deleting prescription for ${pat?.name || rx.patientName || "Patient"} (${rx.date}) is restricted to the clinic owner. Please enter administrator password:`}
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
          <div className="w-full max-w-4xl rounded-2xl bg-card p-6 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-5 text-xs font-sans">
            
            {isHistoricalReadOnly && (
              <div className="bg-amber-100 border-b border-amber-200 px-4 py-2.5 flex items-center justify-center gap-2 text-amber-900 shadow-inner rounded-xl shrink-0 -mx-2 -mt-2 mb-2">
                <Clock className="size-4 shrink-0" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  Time Machine Mode: You are viewing a historical or closed episode. This prescription is locked (Read-Only) to prevent overwriting past data.
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Pill className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-foreground">
                    {editingPrescriptionId ? "Edit Prescription Slip" : "Create New Prescription"}
                  </h2>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer p-1 rounded-lg hover:bg-slate-100">
                <X className="size-4" />
              </button>
            </div>

            <div className={`space-y-4 ${isHistoricalReadOnly ? "pointer-events-none opacity-90" : ""}`}>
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
                        {activePatientWeight ? ` · ${activePatientWeight} kg` : ""}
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
                      onChange={(e) => {
                        setSelectedPatientId(e.target.value);
                        setActivePatientId(e.target.value);
                        if (typeof window !== "undefined") {
                          localStorage.setItem("clinic_active_patient_id", e.target.value);
                        }
                        const patEps = safeEps.filter(ep => String(ep?.patientId) === String(e.target.value));
                        const activeEp = patEps.find(ep => ep?.status === "Active") || 
                                         (patEps.length > 0 ? [...patEps].sort((a, b) => new Date(b?.startDate || 0).getTime() - new Date(a?.startDate || 0).getTime())[0] : undefined);
                        if(activeEp) {
                           setCurrentEpisodeId(activeEp.id);
                           setActiveEpisodeId(activeEp.id);
                        } else {
                           setCurrentEpisodeId(null);
                           setActiveEpisodeId(null);
                        }
                      }}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-primary shadow-2xs pointer-events-auto"
                    >
                      <option value="">-- Choose Patient --</option>
                      {safePts.map((p) => (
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
                          setCurrentEpisodeId(e.target.value);
                          setActiveEpisodeId(e.target.value);
                        }}
                        className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold outline-none focus:border-amber-400 text-amber-900 shadow-2xs pointer-events-auto"
                      >
                        <option value="">-- Legacy / Global File --</option>
                        {safeEps.filter(ep => String(ep?.patientId) === String(selectedPatientId)).map(ep => (
                          <option key={ep.id} value={ep.id}>
                            {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {(ep.chiefComplaint || "").substring(0, 30)}... ({new Date(ep.startDate || 0).toLocaleDateString()})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5 shadow-xs">
                <div className="flex items-center gap-1.5 border-b border-indigo-100 pb-2">
                  <Sparkles className="size-4 text-indigo-600" />
                  <span className="font-extrabold text-[11px] uppercase tracking-wider text-indigo-900">
                    1-Click Prescription Kits
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESCRIPTION_KITS.map(kit => (
                     <button
                       key={kit.id}
                       type="button"
                       onClick={() => handleApplyKit(kit.items)}
                       className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded-lg text-[10px] font-bold transition shadow-2xs cursor-pointer"
                     >
                       <Pill className="size-3" />
                       {kit.name}
                     </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="p-1 rounded-lg bg-indigo-50 text-indigo-600 font-bold">
                      <Plus className="size-4" />
                    </span>
                    <h3 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider">
                      {editingItemIdx !== null ? `Editing Medication Row #${editingItemIdx + 1}` : "Add Medication to Rx Slip"}
                    </h3>
                    {selectedMed && (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Autofilled from Formulary
                      </span>
                    )}
                  </div>
                  {editingItemIdx !== null && (
                    <button
                      type="button"
                      onClick={resetMedBuilder}
                      className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Cancel Row Edit
                    </button>
                  )}
                </div>

                {activeDropdownManager && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                      <span className="font-bold text-xs text-blue-900 flex items-center gap-1.5">
                        <Settings2 className="size-3.5" />
                        Manage {dropdownCategoryTitles[activeDropdownManager]}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveDropdownManager(null)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder={`Add new option to ${activeDropdownManager}...`}
                        value={newDropdownOptionText}
                        onChange={(e) => setNewDropdownOptionText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddDropdownOption(activeDropdownManager);
                          }
                        }}
                        className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-500 font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddDropdownOption(activeDropdownManager)}
                        className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-blue-700 cursor-pointer"
                      >
                        <Plus className="size-3.5" />
                        Add Option
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {Array.isArray(formularyDropdowns[activeDropdownManager]) && formularyDropdowns[activeDropdownManager].filter(Boolean).map((opt, optIdx) => {
                        const isEditingOpt = editingDropdownIdx === optIdx;
                        return (
                          <span
                            key={optIdx}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold shadow-2xs text-slate-800"
                          >
                            {isEditingOpt ? (
                              <>
                                <input
                                  type="text"
                                  value={editingDropdownText}
                                  onChange={(e) => setEditingDropdownText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleSaveEditDropdownOption(activeDropdownManager, optIdx);
                                    }
                                  }}
                                  className="w-28 rounded border border-blue-500 bg-white px-1.5 py-0.5 text-xs outline-none font-bold"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSaveEditDropdownOption(activeDropdownManager, optIdx)
                                  }
                                  className="text-emerald-600 font-bold cursor-pointer"
                                >
                                  ✓
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingDropdownIdx(null)}
                                  className="text-slate-400 font-bold cursor-pointer"
                                >
                                  ×
                                </button>
                              </>
                            ) : (
                              <>
                                <span>{opt}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDropdownIdx(optIdx);
                                    setEditingDropdownText(opt);
                                  }}
                                  title="Edit Option"
                                  className="text-amber-600 hover:text-amber-700 ml-1 cursor-pointer font-bold"
                                >
                                  ✎
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteDropdownOption(activeDropdownManager, optIdx)
                                  }
                                  title="Delete Option"
                                  className="text-rose-600 hover:text-rose-700 cursor-pointer font-extrabold"
                                >
                                  ×
                                </button>
                              </>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1 md:col-span-2">
                    <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                      1. Search / Select Medicine (A–Z) *
                    </label>
                    <div className="relative">
                      <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Type medicine name (e.g. Amoxicillin, Augmentin)..."
                        value={medSearch}
                        onFocus={() => setIsMedDropdownOpen(true)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMedSearch(val);
                          setIsMedDropdownOpen(true);
                          const exact = safeMaster.find(
                            (m) => (m?.name || "").toLowerCase() === val.trim().toLowerCase()
                          );
                          if (exact) {
                            handleSelectMed(exact);
                          } else {
                            setSelectedMed(null);
                          }
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-8 py-2.5 text-xs outline-none focus:border-blue-600 font-bold shadow-2xs text-slate-900 transition-all focus:ring-2 focus:ring-blue-100"
                      />
                      <button
                        type="button"
                        onClick={() => setIsMedDropdownOpen(!isMedDropdownOpen)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <ChevronDown className="size-4" />
                      </button>
                    </div>
                    {isMedDropdownOpen && (
                      <div className="absolute z-30 max-h-48 w-[92%] max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 space-y-1 mt-1 shadow-xl">
                        <div className="flex items-center justify-between px-2 py-1 text-[10px] text-slate-500 font-bold border-b border-slate-100">
                          <span>Formulary Directory (Sorted A–Z):</span>
                          <button
                            type="button"
                            onClick={() => setIsMedDropdownOpen(false)}
                            className="hover:text-slate-900 cursor-pointer font-extrabold"
                          >
                            ✕
                          </button>
                        </div>
                        {Array.isArray(filteredMedicines) && filteredMedicines.length === 0 ? (
                          <div className="p-2.5 text-xs text-slate-500 italic">
                            Custom medicine: &quot;{medSearch}&quot; (Will be saved as new)
                          </div>
                        ) : (
                          Array.isArray(filteredMedicines) && filteredMedicines.map((m) => (
                            <div
                              key={m.id}
                              onClick={() => handleSelectMed(m)}
                              className="p-2 hover:bg-blue-50 rounded-lg cursor-pointer flex items-center justify-between transition-colors"
                            >
                              <div>
                                <span className="font-bold text-slate-900">{m?.name}</span>
                                {(m?.dosage || m?.strength) && (
                                  <span className="text-[10px] text-slate-500 font-mono ml-2 font-semibold">
                                    ({m.dosage || m.strength})
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                                {m?.type} · {m?.freq || m?.frequency || "1-0-1"}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] text-slate-600 font-bold uppercase tracking-wider">
                          Type
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveDropdownManager(
                              activeDropdownManager === "types" ? null : "types"
                            )
                          }
                          className="text-[10px] font-extrabold text-blue-600 hover:underline cursor-pointer"
                        >
                          + Edit
                        </button>
                      </div>
                      <select
                        value={medType}
                        onChange={(e) => setMedType(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs transition-all"
                      >
                        {Array.isArray(formularyDropdowns.types) && formularyDropdowns.types.filter(Boolean).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                        {Array.isArray(formularyDropdowns.types) && !formularyDropdowns.types.includes(medType) && medType && (
                          <option value={medType}>{medType}</option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-600 font-bold uppercase tracking-wider mb-1">
                        Dosage
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 625 mg"
                        value={medDosage}
                        onChange={(e) => setMedDosage(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-slate-900 transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2 border-t border-slate-200/80 items-stretch">
                  <div className="lg:col-span-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                        Freq *
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveDropdownManager(
                            activeDropdownManager === "frequencies" ? null : "frequencies"
                          )
                        }
                        className="text-[10px] font-extrabold text-blue-600 hover:underline cursor-pointer"
                      >
                        + Edit
                      </button>
                    </div>
                    <select
                      value={medFrequency}
                      onChange={(e) => setMedFrequency(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-slate-900 transition-all hover:border-blue-400"
                    >
                      {Array.isArray(formularyDropdowns.frequencies) && formularyDropdowns.frequencies.filter(Boolean).map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                      {Array.isArray(formularyDropdowns.frequencies) && !formularyDropdowns.frequencies.includes(medFrequency) && medFrequency && (
                        <option value={medFrequency}>{medFrequency}</option>
                      )}
                    </select>
                  </div>
                  <div className="lg:col-span-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                        Duration *
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveDropdownManager(
                            activeDropdownManager === "durations" ? null : "durations"
                          )
                        }
                        className="text-[10px] font-extrabold text-blue-600 hover:underline cursor-pointer"
                      >
                        + Edit
                      </button>
                    </div>
                    <select
                      value={medDuration}
                      onChange={(e) => setMedDuration(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs transition-all hover:border-blue-400"
                    >
                      {Array.isArray(formularyDropdowns.durations) && formularyDropdowns.durations.filter(Boolean).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                      {Array.isArray(formularyDropdowns.durations) && !formularyDropdowns.durations.includes(medDuration) && medDuration && (
                        <option value={medDuration}>{medDuration}</option>
                      )}
                    </select>
                  </div>
                  <div className="lg:col-span-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                        Timing *
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveDropdownManager(
                            activeDropdownManager === "timings" ? null : "timings"
                          )
                        }
                        className="text-[10px] font-extrabold text-blue-600 hover:underline cursor-pointer"
                      >
                        + Edit
                      </button>
                    </div>
                    <select
                      value={medTiming}
                      onChange={(e) => setMedTiming(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs transition-all hover:border-blue-400"
                    >
                      {Array.isArray(formularyDropdowns.timings) && formularyDropdowns.timings.filter(Boolean).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                      {Array.isArray(formularyDropdowns.timings) && !formularyDropdowns.timings.includes(medTiming) && medTiming && (
                        <option value={medTiming}>{medTiming}</option>
                      )}
                    </select>
                  </div>
                  <div className="lg:col-span-6 flex flex-col justify-between">
                    <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider mb-1">
                      Specific Instructions
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. warm water, do not chew..."
                      value={medInstructions}
                      onChange={(e) => setMedInstructions(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 font-medium shadow-2xs text-slate-900 transition-all hover:border-blue-400"
                    />
                  </div>
                </div>

                {visibleReferenceColumns.length > 0 && (
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                        <Info className="size-3.5 text-indigo-600" />
                        Clinical Reference & Dosage Guide (Synced · Editable · Not Printed on Rx Slip)
                      </span>
                      {masterSavedFeedback && (
                        <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1 bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                          ✓ Saved to Master Formulary!
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {visibleReferenceColumns.map((col) => (
                        <div key={col.id}>
                          <label className="block text-[10px] font-bold text-slate-700 mb-1">
                            {col.label}
                          </label>
                          <input
                            type="text"
                            placeholder={`No ${col.label} noted...`}
                            value={medCustomFields[col.id] || ""}
                            onChange={(e) =>
                              setMedCustomFields({
                                ...medCustomFields,
                                [col.id]: e.target.value,
                              })
                            }
                            className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-600 font-medium shadow-2xs transition-all"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/85">
                  <button
                    type="button"
                    onClick={handleSaveCurrentMedToMasterFormulary}
                    disabled={!selectedMed && !medSearch.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white hover:bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition cursor-pointer shadow-2xs disabled:opacity-40"
                    title="Save current Dosage, Frequency, Instructions, and Reference fields permanently to Drug Formulary"
                  >
                    <Save className="size-3.5" />
                    Save Edits to Master Formulary
                  </button>
                  <button
                    type="button"
                    onClick={handleAddMedicineItem}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-black px-5 py-2.5 text-xs font-bold text-white shadow-sm cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Plus className="size-4" />
                    {editingItemIdx !== null ? "Update Medication Row" : "+ Add to Prescription Slip"}
                  </button>
                </div>
              </div>

              {/* Added Medications Table */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-extrabold text-[11px] text-slate-700 uppercase tracking-wider">
                    Prescription Rx Items ({Array.isArray(items) ? items.filter(Boolean).length : 0})
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">Verified for print & WhatsApp sharing</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-4 py-2.5 w-10 text-center">#</th>
                        <th className="px-4 py-2.5">Medication & Dosage</th>
                        <th className="px-4 py-2.5">Frequency</th>
                        <th className="px-4 py-2.5">Duration</th>
                        <th className="px-4 py-2.5">Instructions</th>
                        <th className="px-4 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {!Array.isArray(items) || items.filter(Boolean).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400 font-medium">
                            No medications added yet. Use the medication builder above to add medicines.
                          </td>
                        </tr>
                      ) : (
                        items.filter(Boolean).map((item, idx) => (
                          <tr
                            key={idx}
                            className={`hover:bg-slate-50/80 transition-colors ${
                              editingItemIdx === idx ? "bg-amber-50/60" : ""
                            }`}
                          >
                            <td className="px-4 py-3 text-center font-bold text-slate-400">{idx + 1}</td>
                            <td className="px-4 py-3 font-bold text-slate-900">
                              <span className="text-blue-600 mr-1.5 font-extrabold">{item?.type || "Tablet"}</span>
                              {item?.medicineName || "Unknown"} {item?.dosage ? <span className="font-mono text-slate-500 font-normal">({item.dosage})</span> : ""}
                            </td>
                            <td className="px-4 py-3 font-mono font-extrabold text-blue-700">{item?.frequency || "—"}</td>
                            <td className="px-4 py-3 font-semibold text-slate-700">{item?.duration || "—"}</td>
                            <td className="px-4 py-3 text-slate-600 font-medium">{item?.instructions || "—"}</td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleEditAddedItem(idx)}
                                title="Edit this medication row"
                                className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 mr-1 cursor-pointer transition-colors"
                              >
                                <Edit2 className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveMedicineItem(idx)}
                                title="Remove medication"
                                className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer transition-colors"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* General Advice & Recall */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-800 mb-1.5 uppercase text-[10px] tracking-wider">General / Special Advice</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Drink plenty of water, soft diet for 3 days, do not spit vigorously..."
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 outline-none focus:border-blue-600 font-medium text-slate-900 shadow-2xs resize-none transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-800 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                      <CalendarCheck className="size-3.5 text-indigo-600" />
                      Recall Period
                    </label>
                    <span className="text-[10px] font-bold text-indigo-700 font-mono">
                      {specificRecallDate ? `Exact: ${specificRecallDate}` : recallPeriodPreset}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <select
                        value={recallPeriodPreset}
                        onChange={(e) => {
                          setRecallPeriodPreset(e.target.value);
                          setSpecificRecallDate("");
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
                      >
                        <option value="1 week">1 week</option>
                        <option value="2 weeks">2 weeks</option>
                        <option value="1 month">1 month</option>
                        <option value="3 months">3 months</option>
                        <option value="6 months">6 months</option>
                        <option value="No strict recall">No strict recall</option>
                      </select>
                    </div>
                    <div className="relative">
                      <input
                        type="date"
                        min={new Date().toISOString().split("T")[0]}
                        value={specificRecallDate}
                        onChange={(e) => setSpecificRecallDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold text-indigo-700 outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/reports" });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Reports
              </button>
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                
                {!isHistoricalReadOnly ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSavePrescription(false)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs"
                    >
                      <Save className="size-3.5" />
                      Save Prescription Only
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSavePrescription(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
                    >
                      Save & Treatment Plan →
                    </button>
                  </>
                ) : (
                  <div className="px-5 py-2.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold border border-slate-200 flex items-center gap-2">
                    <FolderOpen className="size-4" />
                    Record Locked (Historical Archive)
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. VIEW / PRINTABLE RX SLIP MODAL */}
      {viewingRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <style>{`
            @media print {
              body * { visibility: hidden !important; }
              #printable-rx-slip, #printable-rx-slip * { visibility: visible !important; }
              #printable-rx-slip {
                position: absolute !important;
                left: 0 !important; top: 0 !important;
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
                <Pill className="size-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Clinic Prescription Slip</h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPrintLayoutPreset("a4")}
                    className={`px-2.5 py-1 rounded-lg transition ${printLayoutPreset === "a4" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"}`}
                  >
                    A4 Full Page
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintLayoutPreset("a5_thermal")}
                    className={`px-2.5 py-1 rounded-lg transition ${printLayoutPreset === "a5_thermal" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"}`}
                  >
                    A5 / Half Slip
                  </button>
                </div>
                <button onClick={() => setViewingRx(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>
            </div>
            
            <div id="printable-rx-slip" className={`rounded-2xl border border-border/80 bg-background space-y-3 shadow-xs ${printLayoutPreset === "a5_thermal" ? "p-3.5 text-[11px]" : "p-5 text-xs"}`}>
              <ClinicLetterhead compact={printLayoutPreset === "a5_thermal"} />
              {(() => {
                const pat = safePts.find((p) => String(p?.id) === String(viewingRx.patientId));
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || viewingRx.patientName || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || "—"}</span></p>
                      {viewingRx.episodeId && (
                        <p><span className="text-muted-foreground">Case/Episode ID:</span> <span className="font-mono font-bold text-amber-700">{viewingRx.episodeId}</span></p>
                      )}
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Date:</span> {viewingRx.date}</p>
                      <p><span className="text-muted-foreground">Age / Gender:</span> {pat?.age || "—"} yrs · {pat?.gender || "—"}</p>
                    </div>
                  </div>
                );
              })()}
              
              <div className="space-y-3 pt-1">
                <div className="text-sm font-bold text-primary">℞</div>
                <table className="w-full text-left text-xs border border-border/60">
                  <thead className="bg-muted/40 border-b border-border/60 text-[10px] font-bold text-muted-foreground uppercase">
                    <tr>
                      <th className="p-2 text-center w-8">#</th>
                      <th className="p-2 w-20">Type</th>
                      <th className="p-2">Medication</th>
                      <th className="p-2 w-24">Dosage</th>
                      <th className="p-2 w-20">Frequency</th>
                      <th className="p-2 w-20">Duration</th>
                      <th className="p-2">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {Array.isArray(viewingRx.items) && viewingRx.items.filter(Boolean).map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-mono text-center text-muted-foreground">{idx + 1}</td>
                        <td className="p-2 font-bold text-blue-700">{it?.type || "Tablet"}</td>
                        <td className="p-2 font-bold text-foreground">{it?.medicineName || "—"}</td>
                        <td className="p-2 font-mono font-semibold">{it?.dosage || "—"}</td>
                        <td className="p-2 font-mono font-bold text-primary">{it?.frequency || "—"}</td>
                        <td className="p-2 font-semibold text-foreground">{it?.duration || "—"}</td>
                        <td className="p-2 text-muted-foreground">{it?.instructions || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {viewingRx.instructions && (
                  <p className="pt-2"><strong className="text-muted-foreground">General / Special Advice:</strong> {viewingRx.instructions}</p>
                )}
                {viewingRx.nextVisit && (
                  <p><strong className="text-muted-foreground">Recall / Next Review:</strong> {viewingRx.nextVisit}</p>
                )}
              </div>
              <div className="pt-6 text-right border-t border-slate-100">
                <p className="text-[10px] text-muted-foreground">Doctor's Signature</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isSendingWa === viewingRx.id}
                onClick={() => sendPrescriptionWhatsApp(viewingRx)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSendingWa === viewingRx.id ? <Loader2 className="size-3.5 animate-spin" /> : <Share2 className="size-3.5" />}
                <span>{isSendingWa === viewingRx.id ? "Sending..." : "Share via WhatsApp"}</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewingRx(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPDF}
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