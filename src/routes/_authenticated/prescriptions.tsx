import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Pill,
  Plus,
  Search,
  Trash2,
  Edit,
  Edit2,
  Printer,
  Share2,
  X,
  Lock,
  ArrowLeft,
  Save,
  Eye,
  Info,
  Check,
  ChevronDown,
  Settings2,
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
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  component: PrescriptionsPage,
});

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
  return [...list].sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" })
  );
}

function normalizeMasterMed(raw: any, idx: number): MedicineMasterItem {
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

export function PrescriptionsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [patientWeights, setPatientWeights] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(PATIENT_WEIGHTS_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Synced Formulary Columns from Master Entries
  const [formularyColumns, setFormularyColumns] = useState<FormularyColumnConfig[]>(() => {
    if (typeof window === "undefined") return DEFAULT_FORMULARY_COLUMNS;
    const saved = localStorage.getItem(FORMULARY_COLUMNS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // fallback
      }
    }
    return DEFAULT_FORMULARY_COLUMNS;
  });

  // Synced Custom Dropdown Options (Types, Frequencies, Durations, Timings) from Master Entries
  const [formularyDropdowns, setFormularyDropdowns] = useState<FormularyDropdownsConfig>(() => {
    if (typeof window === "undefined") return DEFAULT_FORMULARY_DROPDOWNS;
    const saved = localStorage.getItem(FORMULARY_DROPDOWNS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          types: Array.isArray(parsed.types) && parsed.types.length > 0 ? parsed.types : DEFAULT_FORMULARY_DROPDOWNS.types,
          frequencies: Array.isArray(parsed.frequencies) && parsed.frequencies.length > 0 ? parsed.frequencies : DEFAULT_FORMULARY_DROPDOWNS.frequencies,
          durations: Array.isArray(parsed.durations) && parsed.durations.length > 0 ? parsed.durations : DEFAULT_FORMULARY_DROPDOWNS.durations,
          timings: Array.isArray(parsed.timings) && parsed.timings.length > 0 ? parsed.timings : DEFAULT_FORMULARY_DROPDOWNS.timings,
        };
      } catch {
        // fallback
      }
    }
    return DEFAULT_FORMULARY_DROPDOWNS;
  });

  // Inline Dropdown Options Manager State inside Rx Modal
  const [activeDropdownManager, setActiveDropdownManager] = useState<
    null | "types" | "frequencies" | "durations" | "timings"
  >(null);
  const [newDropdownOptionText, setNewDropdownOptionText] = useState("");
  const [editingDropdownIdx, setEditingDropdownIdx] = useState<number | null>(null);
  const [editingDropdownText, setEditingDropdownText] = useState("");

  // Synced Drug Formulary Medicines from Master Entries (Alphabetically Sorted A-Z)
  const [medicinesMaster, setMedicinesMaster] = useState<MedicineMasterItem[]>(() => {
    if (typeof window === "undefined") return sortMedicinesAlphabetically(DEFAULT_MASTER_MEDICINES);
    const saved = localStorage.getItem(MEDICINES_KEY) || localStorage.getItem(MEDICINES_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortMedicinesAlphabetically(parsed.map((m, i) => normalizeMasterMed(m, i)));
        }
      } catch {
        // fallback
      }
    }
    return sortMedicinesAlphabetically(DEFAULT_MASTER_MEDICINES);
  });

  // Modal controls
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPrescriptionId, setEditingPrescriptionId] = useState<string | null>(null);
  const [viewingRx, setViewingRx] = useState<PrescriptionRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Owner Delete Password protection
  const [deleteRxId, setDeleteRxId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  // Active locked-in patient
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  // Form Fields
  const [items, setItems] = useState<PrescriptionItem[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [nextVisit, setNextVisit] = useState("");

  // Medicine Item Builder State (All Autofilled & Editable)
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

  const openNewPrescription = (patIdToUse?: string) => {
    const pId =
      patIdToUse ||
      localStorage.getItem("clinic_active_patient_id") ||
      getActivePatientId() ||
      selectedPatientId ||
      "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    setEditingPrescriptionId(null);
    setItems([]);
    setSpecialInstructions("");
    setNextVisit("");
    resetMedBuilder();
    setIsModalOpen(true);
  };

  // Fetch live patients, prescriptions, and latest Drug Formulary / Dropdown / Weight settings from Supabase cloud on mount
  useEffect(() => {
    async function fetchData() {
      try {
        const [cloudPts, cloudRxs, settingsRes] = await Promise.all([
          syncPatientsFromCloud(),
          syncPrescriptionsFromCloud(),
          supabase.from("clinic_settings").select("*"),
        ]);
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        setPrescriptions(cloudRxs || []);

        if (settingsRes.data) {
          settingsRes.data.forEach((row: any) => {
            if (row.key === "formulary_columns" && Array.isArray(row.value)) {
              setFormularyColumns(row.value);
              localStorage.setItem(FORMULARY_COLUMNS_KEY, JSON.stringify(row.value));
            }
            if (row.key === "formulary_dropdowns" && row.value && typeof row.value === "object") {
              const mergedDropdowns: FormularyDropdownsConfig = {
                types: Array.isArray(row.value.types) && row.value.types.length > 0 ? row.value.types : DEFAULT_FORMULARY_DROPDOWNS.types,
                frequencies: Array.isArray(row.value.frequencies) && row.value.frequencies.length > 0 ? row.value.frequencies : DEFAULT_FORMULARY_DROPDOWNS.frequencies,
                durations: Array.isArray(row.value.durations) && row.value.durations.length > 0 ? row.value.durations : DEFAULT_FORMULARY_DROPDOWNS.durations,
                timings: Array.isArray(row.value.timings) && row.value.timings.length > 0 ? row.value.timings : DEFAULT_FORMULARY_DROPDOWNS.timings,
              };
              setFormularyDropdowns(mergedDropdowns);
              localStorage.setItem(FORMULARY_DROPDOWNS_KEY, JSON.stringify(mergedDropdowns));
            }
            if (row.key === "medicines" && Array.isArray(row.value)) {
              const normalized = sortMedicinesAlphabetically(
                row.value.map((m: any, i: number) => normalizeMasterMed(m, i))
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

  // Keep patient locked in & listen for auto-open event from Registration or Reports
  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_prescription");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_prescription");
        openNewPrescription(lockedId || "");
      }
    };

    handleTrigger();
    window.addEventListener("clinic_trigger_prescription_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_prescription_modal", handleTrigger);
  }, []);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));
  const activePatientWeight = activePatient
    ? (activePatient as any).weight || patientWeights[activePatient.id] || ""
    : "";

  // Handlers for Customizing Dropdown Options (TYPE, FREQUENCY, DURATION, TIMING) directly from Rx Builder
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
    const currentList = formularyDropdowns[category] || [];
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
    const oldVal = formularyDropdowns[category][idx];
    const updatedList = formularyDropdowns[category].map((item, i) => (i === idx ? val : item));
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
    const currentList = formularyDropdowns[category];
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

  // Selecting a medicine autofills ALL synced properties (Dosage, Freq, Duration, Timing, Specific Instructions & Custom Columns)
  const handleSelectMed = (med: MedicineMasterItem) => {
    setSelectedMed(med);
    setMedSearch(med.name);
    setIsMedDropdownOpen(false);
    setMedType(med.type || "Tablet");
    setMedDosage(med.dosage || med.strength || "");
    setMedFrequency(med.freq || med.frequency || "1-0-1");
    setMedDuration(med.duration || "5 days");
    setMedTiming(med.timing || "After Food");
    setMedInstructions(med.specificInstructions ?? med.instructions ?? "");
    setMedCustomFields({ ...(med.customFields || {}) });
  };

  // Optional 1-click button to save any edited medicine defaults back to Master Drug Formulary (Sorted A-Z)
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

    const existingIdx = medicinesMaster.findIndex(
      (m) => m.id === selectedMed?.id || m.name.toLowerCase() === medNameClean.toLowerCase()
    );

    let updatedMasterList: MedicineMasterItem[];
    if (existingIdx >= 0) {
      updatedMasterList = medicinesMaster.map((m, i) => (i === existingIdx ? updatedMedObj : m));
    } else {
      updatedMasterList = [updatedMedObj, ...medicinesMaster];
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

    if (editingItemIdx !== null) {
      setItems(items.map((it, idx) => (idx === editingItemIdx ? newItem : it)));
    } else {
      setItems([...items, newItem]);
    }
    resetMedBuilder();
  };

  // Load an already-added row back into the Add Medication builder for editing
  const handleEditAddedItem = (idx: number) => {
    const it = items[idx];
    setEditingItemIdx(idx);

    const matchedMaster = medicinesMaster.find(
      (m) => m.name.toLowerCase() === it.medicineName.toLowerCase()
    );

    setSelectedMed(matchedMaster || null);
    setMedSearch(it.medicineName);
    setMedType(it.type || matchedMaster?.type || "Tablet");
    setMedDosage(it.dosage === "As directed" ? "" : it.dosage);
    setMedFrequency(it.frequency || "1-0-1");
    setMedDuration(it.duration || "5 days");

    const rawInst = it.instructions || "";
    const matchedTiming = formularyDropdowns.timings.find((t) =>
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
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleSavePrescription = async (proceedToTreatmentPlan: boolean = false) => {
    const patId = selectedPatientId || (patients.length > 0 ? patients[0].id : "");
    const pat = patients.find((p) => String(p.id) === String(patId));

    if (!patId) {
      alert("Please select a patient first.");
      return;
    }
    if (items.length === 0) {
      alert("Please prescribe at least one medication.");
      return;
    }

    const rxId = editingPrescriptionId || `rx_${Date.now()}`;
    const newRx: PrescriptionRecord = {
      id: rxId,
      patientId: patId,
      patientName: pat?.name || "",
      date: new Date().toLocaleDateString("en-IN"),
      items,
      instructions: specialInstructions,
      nextVisit,
    };

    await upsertPrescriptionToCloud(newRx);
    const updatedList = await syncPrescriptionsFromCloud();
    setPrescriptions(updatedList);

    setActivePatientId(patId);
    localStorage.setItem("clinic_active_patient_id", patId);
    setIsModalOpen(false);

    if (proceedToTreatmentPlan) {
      localStorage.setItem("clinic_auto_open_treatment_plan", "true");
      navigate({ to: "/treatment-plan" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_trigger_treatment_plan_modal"));
      }, 60);
    }
  };

  const handleConfirmDelete = async () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deleteRxId) {
      await deletePrescriptionFromCloud(deleteRxId);
      const updatedList = await syncPrescriptionsFromCloud();
      setPrescriptions(updatedList);
      setDeleteRxId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const filteredMedicines = sortMedicinesAlphabetically(
    medicinesMaster.filter((m) =>
      m.name.toLowerCase().includes(medSearch.toLowerCase())
    )
  );

  const visibleReferenceColumns = formularyColumns.filter((col) => col.showInRxReference);

  const filteredPrescriptions = prescriptions.filter((rx) => {
    const pat = patients.find((p) => String(p.id) === String(rx.patientId));
    const term = searchTerm.toLowerCase();
    const patName = pat?.name || rx.patientName || "";
    const regId = pat?.registrationId || "";
    const medsText = rx.items?.map((i) => i.medicineName).join(" ").toLowerCase() || "";
    return (
      patName.toLowerCase().includes(term) ||
      regId.toLowerCase().includes(term) ||
      (rx.date || "").includes(term) ||
      medsText.includes(term)
    );
  });

  const dropdownCategoryTitles: Record<keyof FormularyDropdownsConfig, string> = {
    types: "1. TYPE Dropdown Options",
    frequencies: "2. FREQUENCY Dropdown Options",
    durations: "3A. DURATION Dropdown Options",
    timings: "3B. TIMING Dropdown Options",
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Pill className="size-5 text-primary" />
            Prescriptions Manager
          </h1>
          <p className="text-xs text-muted-foreground">
            Prescribe medications with dosages, frequencies, and instructions. Print cloud-synced clinic Rx slips.
          </p>
        </div>
        <button
          onClick={() => openNewPrescription()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
        >
          <Plus className="size-4" />
          + Create New Prescription
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search prescriptions by patient name, registration ID, or medicine..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        {searchTerm && (
          <button onClick={() => setSearchTerm("")} className="text-muted-foreground hover:text-foreground cursor-pointer">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Prescriptions Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Medicines Prescribed</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing prescriptions from cloud...
                  </td>
                </tr>
              ) : filteredPrescriptions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No prescriptions recorded yet. Click &quot;+ Create New Prescription&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPrescriptions.map((rx) => {
                  const pat = patients.find((p) => String(p.id) === String(rx.patientId));
                  return (
                    <tr key={rx.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{rx.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{pat?.registrationId || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || rx.patientName || "Unknown"}</td>
                      <td className="px-4 py-3 text-foreground">
                        {rx.items?.map((i) => i.medicineName).join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {/* View: Blue */}
                          <button
                            onClick={() => setViewingRx(rx)}
                            title="View / Print Rx Slip"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

                          {/* Edit: Amber */}
                          <button
                            onClick={() => {
                              setEditingPrescriptionId(rx.id);
                              setSelectedPatientId(rx.patientId);
                              setActivePatientId(rx.patientId);
                              localStorage.setItem("clinic_active_patient_id", rx.patientId);
                              setItems(rx.items || []);
                              setSpecialInstructions(rx.instructions || "");
                              setNextVisit(rx.nextVisit || "");
                              resetMedBuilder();
                              setIsModalOpen(true);
                            }}
                            title="Edit Prescription"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

                          {/* Print: Purple */}
                          <button
                            onClick={() => {
                              setViewingRx(rx);
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Rx"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>

                          {/* Share: Emerald */}
                          <button
                            onClick={() => {
                              const patObj = patients.find((p) => String(p.id) === String(rx.patientId));
                              const phone = patObj?.mobile || "";
                              const itemsText = (rx.items || [])
                                .map((m, i) => `${i + 1}. *${m.medicineName}* (${m.dosage}) - ${m.frequency} for ${m.duration} (${m.instructions})`)
                                .join("\n");
                              const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Prescription (Rx) for ${patObj?.name || rx.patientName || "Patient"}*\nDate: ${rx.date}\n\n*Medicines:*\n${itemsText}\n\n*Next Visit:* ${rx.nextVisit || "As advised"}\nHelpline: 9067801333`;
                              const waUrl = `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
                              window.open(waUrl, "_blank", "noopener,noreferrer");
                            }}
                            title="Share Rx via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Share2 className="size-3.5" />
                          </button>

                          {/* Delete: Rose */}
                          <button
                            onClick={() => {
                              setDeleteRxId(rx.id);
                              setAdminPassword("");
                              setPasswordError(false);
                            }}
                            title="Delete Rx (ADMIN123 Required)"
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

      {/* Create / Edit Prescription Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-4xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Pill className="size-4 text-primary" />
                  {editingPrescriptionId ? "Edit Prescription Slip" : "Create New Prescription"}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Dr. Ghule Dental Care & Root Canal Centre · Patient Medication Rx
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Header Lock (Displays Weight Beside Age & Gender strictly on Create New Prescription Modal) */}
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block font-bold text-foreground mb-1">
                  Patient Name * (Locked In)
                </label>
                {activePatient ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-primary">{activePatient.name}</span>
                    <span className="font-mono text-muted-foreground text-xs">({activePatient.registrationId})</span>
                    <span className="text-muted-foreground text-xs">
                      · {activePatient.age} yrs · {activePatient.gender}
                      {activePatientWeight ? ` · ${activePatientWeight} kg` : ""}
                    </span>
                  </div>
                ) : (
                  <p className="text-destructive font-semibold">No patient locked in. Select from directory:</p>
                )}
              </div>

              <div className="w-full sm:w-64">
                <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">
                  Search Patient Directory
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
                    localStorage.setItem("clinic_active_patient_id", e.target.value);
                  }}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.registrationId})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Medicine Selector & Dosage Form (With Full Autofill + Customizable Dropdowns + Clinical Reference Columns) */}
            <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  <span>{editingItemIdx !== null ? `Edit Medication Row #${editingItemIdx + 1}` : "Add Medication"}</span>
                  {selectedMed && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                      Autofilled from Drug Formulary (Editable)
                    </span>
                  )}
                </h3>
                {editingItemIdx !== null && (
                  <button
                    type="button"
                    onClick={resetMedBuilder}
                    className="text-[11px] font-semibold text-muted-foreground hover:text-foreground underline cursor-pointer"
                  >
                    Cancel Row Edit
                  </button>
                )}
              </div>

              {/* Inline Manager to Add / Edit / Delete Dropdown Options for TYPE, FREQUENCY, DURATION, or TIMING */}
              {activeDropdownManager && (
                <div className="rounded-xl border border-primary/40 bg-card p-3 space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-border pb-1.5">
                    <span className="font-bold text-xs text-primary flex items-center gap-1.5">
                      <Settings2 className="size-3.5" />
                      Manage {dropdownCategoryTitles[activeDropdownManager]}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveDropdownManager(null)}
                      className="text-muted-foreground hover:text-foreground cursor-pointer"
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
                      className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddDropdownOption(activeDropdownManager)}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-xs font-bold text-primary-foreground cursor-pointer"
                    >
                      <Plus className="size-3" />
                      Add Option
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {formularyDropdowns[activeDropdownManager].map((opt, optIdx) => {
                      const isEditingOpt = editingDropdownIdx === optIdx;
                      return (
                        <span
                          key={optIdx}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/30 px-2 py-0.5 text-[11px] font-semibold"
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
                                className="w-24 rounded border border-primary bg-background px-1.5 py-0.5 text-xs outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleSaveEditDropdownOption(activeDropdownManager, optIdx)
                                }
                                className="text-emerald-600 cursor-pointer"
                              >
                                <Check className="size-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingDropdownIdx(null)}
                                className="text-muted-foreground cursor-pointer"
                              >
                                <X className="size-3" />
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
                                className="text-amber-600 hover:text-amber-700 ml-0.5 cursor-pointer"
                              >
                                <Edit2 className="size-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteDropdownOption(activeDropdownManager, optIdx)
                                }
                                title="Delete Option"
                                className="text-rose-600 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="size-3" />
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
                {/* 1. Search / Select Medicine (A-Z) & Editable Type/Dosage */}
                <div className="space-y-1.5">
                  <label className="block font-semibold">Search / Select Medicine (A–Z) *</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Click or type medicine name (e.g. Amoxicillin)..."
                      value={medSearch}
                      onFocus={() => setIsMedDropdownOpen(true)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMedSearch(val);
                        setIsMedDropdownOpen(true);
                        const exact = medicinesMaster.find(
                          (m) => m.name.toLowerCase() === val.trim().toLowerCase()
                        );
                        if (exact) {
                          handleSelectMed(exact);
                        } else {
                          setSelectedMed(null);
                        }
                      }}
                      className="w-full rounded-lg border border-border bg-background pl-2.5 pr-7 py-1.5 text-xs outline-none focus:border-primary font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setIsMedDropdownOpen(!isMedDropdownOpen)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <ChevronDown className="size-3.5" />
                    </button>
                  </div>

                  {isMedDropdownOpen && (
                    <div className="max-h-40 overflow-y-auto rounded-lg border border-border bg-background p-1 space-y-0.5 mt-1 shadow-md">
                      <div className="flex items-center justify-between px-2 py-1 text-[10px] text-muted-foreground border-b border-border/50">
                        <span>Select medicine (Sorted A–Z) to autofill:</span>
                        <button
                          type="button"
                          onClick={() => setIsMedDropdownOpen(false)}
                          className="hover:text-foreground cursor-pointer font-bold"
                        >
                          ✕
                        </button>
                      </div>
                      {filteredMedicines.length === 0 ? (
                        <div className="p-2 text-[11px] text-muted-foreground italic">
                          Custom medicine: &quot;{medSearch}&quot;
                        </div>
                      ) : (
                        filteredMedicines.map((m) => (
                          <div
                            key={m.id}
                            onClick={() => handleSelectMed(m)}
                            className="p-1.5 hover:bg-primary/10 rounded cursor-pointer flex items-center justify-between transition"
                          >
                            <div>
                              <span className="font-bold text-foreground">{m.name}</span>
                              {(m.dosage || m.strength) && (
                                <span className="text-[10px] text-muted-foreground font-mono ml-1.5">
                                  ({m.dosage || m.strength})
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                              {m.type} · {m.freq || m.frequency || "1-0-1"}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Editable Formulation Type & Strength/Dosage */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <label className="block text-[10px] text-muted-foreground font-semibold">
                          1. Type
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveDropdownManager(
                              activeDropdownManager === "types" ? null : "types"
                            )
                          }
                          className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                          title="Add/Edit/Delete Type Options"
                        >
                          + / Edit
                        </button>
                      </div>
                      <select
                        value={medType}
                        onChange={(e) => setMedType(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus:border-primary"
                      >
                        {formularyDropdowns.types.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                        {!formularyDropdowns.types.includes(medType) && medType && (
                          <option value={medType}>{medType}</option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted-foreground font-semibold mb-0.5">
                        Strength / Dosage
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 625 mg"
                        value={medDosage}
                        onChange={(e) => setMedDosage(e.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Frequency (Timing) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold">2. Frequency (Timing)</label>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveDropdownManager(
                          activeDropdownManager === "frequencies" ? null : "frequencies"
                        )
                      }
                      className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                      title="Add/Edit/Delete Frequency Options"
                    >
                      + / Edit Options
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {formularyDropdowns.frequencies.slice(0, 4).map((freq) => (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => setMedFrequency(freq)}
                        className={`rounded-lg py-1.5 text-center font-mono text-[11px] font-bold border cursor-pointer truncate px-1 ${
                          medFrequency === freq
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border bg-background text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {freq}
                      </button>
                    ))}
                  </div>
                  <select
                    value={medFrequency}
                    onChange={(e) => setMedFrequency(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-mono font-bold mt-1 outline-none focus:border-primary"
                  >
                    {formularyDropdowns.frequencies.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                    {!formularyDropdowns.frequencies.includes(medFrequency) && medFrequency && (
                      <option value={medFrequency}>{medFrequency}</option>
                    )}
                  </select>
                </div>

                {/* 3. Duration, Timing & Specific Instructions */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold">3. Duration & Timing</label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveDropdownManager(
                            activeDropdownManager === "durations" ? null : "durations"
                          )
                        }
                        className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                        title="Add/Edit/Delete Duration Options"
                      >
                        +Duration
                      </button>
                      <span className="text-muted-foreground">·</span>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveDropdownManager(
                            activeDropdownManager === "timings" ? null : "timings"
                          )
                        }
                        className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                        title="Add/Edit/Delete Timing Options"
                      >
                        +Timing
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={medDuration}
                      onChange={(e) => setMedDuration(e.target.value)}
                      className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                    >
                      {formularyDropdowns.durations.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                      {!formularyDropdowns.durations.includes(medDuration) && medDuration && (
                        <option value={medDuration}>{medDuration}</option>
                      )}
                    </select>

                    <select
                      value={medTiming}
                      onChange={(e) => setMedTiming(e.target.value)}
                      className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-semibold outline-none focus:border-primary"
                    >
                      {formularyDropdowns.timings.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                      {!formularyDropdowns.timings.includes(medTiming) && medTiming && (
                        <option value={medTiming}>{medTiming}</option>
                      )}
                    </select>
                  </div>

                  <div className="pt-1">
                    <label className="block text-[10px] text-muted-foreground font-semibold mb-0.5">
                      Specific Instructions (Synced & Editable)
                    </label>
                    <input
                      type="text"
                      placeholder="Specific instruction (e.g. with warm water)..."
                      value={medInstructions}
                      onChange={(e) => setMedInstructions(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>

              {/* DOCTOR-ONLY CLINICAL REFERENCE PANEL (Synced from Drug Formulary · Strictly Excluded from Print) */}
              {visibleReferenceColumns.length > 0 && (
                <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/25 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                      <Info className="size-3.5" />
                      Clinical Reference & Dosage Guide (Synced with Medicine · Editable · Not Printed on Rx Slip)
                    </span>
                    {masterSavedFeedback && (
                      <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                        <Check className="size-3" />
                        Saved to Master Formulary!
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {visibleReferenceColumns.map((col) => (
                      <div key={col.id}>
                        <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                          {col.label}
                        </label>
                        <input
                          type="text"
                          placeholder={`No ${col.label} noted (Click to edit)...`}
                          value={medCustomFields[col.id] || ""}
                          onChange={(e) =>
                            setMedCustomFields({
                              ...medCustomFields,
                              [col.id]: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-indigo-200/80 dark:border-indigo-800 bg-background px-2.5 py-1 text-[11px] text-foreground outline-none focus:border-indigo-600"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveCurrentMedToMasterFormulary}
                  disabled={!selectedMed && !medSearch.trim()}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 dark:border-indigo-800 bg-background hover:bg-indigo-50 dark:hover:bg-indigo-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 transition cursor-pointer disabled:opacity-40"
                  title="Save current Dosage, Frequency, Instructions, and Reference fields permanently to Drug Formulary"
                >
                  <Save className="size-3" />
                  Save Edits to Master Formulary
                </button>

                <button
                  type="button"
                  onClick={handleAddMedicineItem}
                  className="inline-flex items-center gap-1 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  {editingItemIdx !== null ? "Update Medication Row" : "+ Add to Prescription Slip"}
                </button>
              </div>
            </div>

            {/* Added Medications Table */}
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border text-muted-foreground uppercase text-[10px] font-bold">
                  <tr>
                    <th className="px-3 py-2 w-10 text-center">#</th>
                    <th className="px-3 py-2">Medicine</th>
                    <th className="px-3 py-2">Frequency</th>
                    <th className="px-3 py-2">Duration</th>
                    <th className="px-3 py-2">Instructions</th>
                    <th className="px-3 py-2 text-right">Edit / Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                        No medications added yet. Use the section above to add medicines.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, idx) => (
                      <tr
                        key={idx}
                        className={`hover:bg-muted/20 ${
                          editingItemIdx === idx ? "bg-amber-50/60 dark:bg-amber-950/20" : ""
                        }`}
                      >
                        <td className="px-3 py-2 text-center font-bold text-muted-foreground">{idx + 1}</td>
                        <td className="px-3 py-2 font-bold text-foreground">
                          {item.type} {item.medicineName} {item.dosage ? `(${item.dosage})` : ""}
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-primary">{item.frequency}</td>
                        <td className="px-3 py-2 text-foreground">{item.duration}</td>
                        <td className="px-3 py-2 text-muted-foreground">{item.instructions}</td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEditAddedItem(idx)}
                            title="Edit this medication row"
                            className="p-1 text-amber-600 hover:text-amber-700 mr-1 cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveMedicineItem(idx)}
                            title="Remove medication"
                            className="p-1 text-muted-foreground hover:text-destructive cursor-pointer"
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

            {/* Instructions & Next Visit */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">General / Special Advice</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Drink plenty of water, soft diet for 3 days, do not spit vigorously..."
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2.5 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Next Visit / Review Date</label>
                <input
                  type="date"
                  value={nextVisit}
                  onChange={(e) => setNextVisit(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/reports" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                ← Back to Reports
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePrescription(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Prescription Only
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePrescription(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  Save & Treatment Plan →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal ADMIN123 */}
      {deleteRxId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a prescription record is restricted to the clinic owner. Please enter password:
            </p>
            <input
              type="password"
              placeholder="Enter password..."
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                setPasswordError(false);
              }}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-destructive tracking-widest"
            />
            {passwordError && <p className="font-semibold text-destructive">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteRxId(null)}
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

      {/* Printable Rx Slip Modal (Strictly Excludes Drug Interactions / Per-Kg / Age Reference Columns & Weight) */}
      {viewingRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Pill className="size-4 text-primary" />
                Clinic Prescription Slip
              </h3>
              <button onClick={() => setViewingRx(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-4 space-y-3">
              <ClinicLetterhead compact={true} />

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingRx.patientId));
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px]">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || viewingRx.patientName || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || "—"}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Date:</span> {viewingRx.date}</p>
                      <p><span className="text-muted-foreground">Age / Gender:</span> {pat?.age || "—"} yrs · {pat?.gender || "—"}</p>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-3 pt-2">
                <div className="text-sm font-bold text-primary">℞</div>
                <table className="w-full text-left text-xs border border-border/60">
                  <thead className="bg-muted/40 border-b border-border/60 text-[10px] font-bold text-muted-foreground uppercase">
                    <tr>
                      <th className="p-2">#</th>
                      <th className="p-2">Medication</th>
                      <th className="p-2">Frequency</th>
                      <th className="p-2">Duration</th>
                      <th className="p-2">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {viewingRx.items?.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-bold text-muted-foreground">{idx + 1}</td>
                        <td className="p-2 font-bold text-foreground">
                          {it.type} {it.medicineName} {it.dosage ? `(${it.dosage})` : ""}
                        </td>
                        <td className="p-2 font-mono font-bold text-primary">{it.frequency}</td>
                        <td className="p-2 text-foreground">{it.duration}</td>
                        <td className="p-2 text-muted-foreground">{it.instructions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {viewingRx.instructions && (
                  <p className="pt-2"><strong className="text-muted-foreground">Advice:</strong> {viewingRx.instructions}</p>
                )}
                {viewingRx.nextVisit && (
                  <p><strong className="text-muted-foreground">Next Review Visit:</strong> {viewingRx.nextVisit}</p>
                )}
              </div>

              <div className="pt-6 text-right border-t border-border/60">
                <p className="text-[10px] text-muted-foreground">Doctor's Signature</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingRx(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}