import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  Database,
  Plus,
  Trash2,
  Edit2,
  Save,
  X,
  CheckCircle2,
  DollarSign,
  Pill,
  Activity,
  HeartPulse,
  Printer,
  Sparkles,
  RotateCcw,
  Columns,
  Check,
  Search,
  Settings2,
  ArrowDownAZ,
} from "lucide-react";
import {
  MASTER_PROCEDURES,
  MASTER_CONDITIONS,
  getClinicLetterheadConfig,
  setClinicLetterheadConfig,
  LetterheadConfig,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/master-entries")({
  component: MasterEntriesPage,
});

const PROCEDURES_KEY = "clinic_procedures_master";
const CONDITIONS_KEY = "clinic_tooth_conditions_master";
const MEDICAL_KEY = "clinic_medical_history_master";
const MEDICINES_KEY = "clinic_medicines_master";
const MEDICINES_DATA_KEY = "clinic_medicines_master_data";
const FORMULARY_COLUMNS_KEY = "clinic_formulary_columns_master";
const FORMULARY_DROPDOWNS_KEY = "clinic_formulary_dropdowns_master";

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

export interface MasterMedicineRecord {
  id: string;
  name: string;
  type: string;
  dosage: string;
  strength?: string;
  freq: string;
  frequency?: string;
  duration: string;
  timing: string;
  specificInstructions: string;
  instructions?: string;
  customFields?: Record<string, string>;
}

export const DEFAULT_FORMULARY_DROPDOWNS: FormularyDropdownsConfig = {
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

interface TwoDoctorsLetterheadConfig extends LetterheadConfig {
  doctor1Name?: string;
  doctor1Qualifications?: string;
  doctor1RegNo?: string;
  doctor2Name?: string;
  doctor2Qualifications?: string;
  doctor2RegNo?: string;
}

const DEFAULT_TWO_DOCTORS_CONFIG: TwoDoctorsLetterheadConfig = {
  clinicName: "Dr. Ghule Dental Care & Root Canal Centre",
  tagline: "Centre of Excellence for Microdentistry, Root Canal Treatment & Dental Implants",
  doctorName: "Dr. Hrishikesh Ghule (M.D.S) · Dr. Ashwini Shep Ghule (B.D.S)",
  qualifications: "Consultant Dental Surgeons",
  regNumber: "Reg. No: A-16133 / A-35976",
  phone: "+91 90678 01333",
  email: "drghuledentalcare@gmail.com",
  address: "Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai",
  timings: "10:00 AM - 07:00 PM (Sunday Closed)",
  doctor1Name: "Dr. Hrishikesh Ghule",
  doctor1Qualifications: "M.D.S. (Root Canal Specialist & Implantologist)",
  doctor1RegNo: "Reg. No: MSDC-A-16133",
  doctor2Name: "Dr. Ashwini Shep Ghule",
  doctor2Qualifications: "B.D.S. (Chief Dental Surgeon)",
  doctor2RegNo: "Reg. No: MSDC-A-35976",
};

const DEFAULT_MEDICINES: MasterMedicineRecord[] = [
  {
    id: "med_2",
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
    id: "med_1",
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
    id: "med_7",
    name: "Hexidine (Chlorhexidine Gluconate 0.2%)",
    type: "Mouthwash",
    dosage: "10 ml",
    strength: "10 ml",
    freq: "1-0-1",
    frequency: "1-0-1",
    duration: "7 days",
    timing: "After Food",
    specificInstructions: "Rinse undiluted for 30 seconds; do not eat/drink for 30 mins after rinse",
    instructions: "Rinse undiluted for 30 seconds; do not eat/drink for 30 mins after rinse",
    customFields: {
      drugInteractions: "Wait 30 mins after regular SLS toothpaste before rinsing",
      dosagePerKg: "Topical oral rinse (Do not swallow)",
      dosageByAge: "Adults & Children (>6 yrs): 10ml rinse BD",
    },
  },
  {
    id: "med_6",
    name: "Ketorol-DT (Ketorolac Tromethamine)",
    type: "Tablet",
    dosage: "10 mg",
    strength: "10 mg",
    freq: "0-0-1",
    frequency: "0-0-1",
    duration: "As needed (SOS)",
    timing: "After Food",
    specificInstructions: "Dissolve in half glass of water; take only for severe pain (Max 3 days)",
    instructions: "Dissolve in half glass of water; take only for severe pain (Max 3 days)",
    customFields: {
      drugInteractions: "Other NSAIDs, Aspirin, Anticoagulants, Renal disease, Asthma",
      dosagePerKg: "0.5 mg/kg (Max 10mg per dose)",
      dosageByAge: "Adults (>16 yrs): 10mg SOS (Max 40mg/day for <= 5 days)",
    },
  },
  {
    id: "med_4",
    name: "Metrogyl (Metronidazole)",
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
    id: "med_5",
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
    id: "med_3",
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

const DEFAULT_MEDICAL_CONDITIONS_SEED = [
  "Diabetes", "Hypertension", "Hypotension", "Angiography", "Angioplasty",
  "CABG", "Allergy", "Anti-platelet Therapy", "Pregnancy", "Thyroid",
  "Anaemia", "Asthma", "Arthritis", "Epilepsy", "Hepatitis", "Carcinoma",
  "TB", "Leprosy", "Kidney Ailment", "Lung Ailment", "Liver Ailment",
  "Migraine", "HIV", "Dengue", "Myocardial Infarction",
];

// Alphabetical sorting helpers
function sortProceduresAlphabetically(
  list: { name: string; defaultCost: number; cost: number }[]
) {
  return [...list].sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" })
  );
}

function sortMedicinesAlphabetically(list: MasterMedicineRecord[]) {
  return [...list].sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" })
  );
}

export function MasterEntriesPage() {
  const [activeTab, setActiveTab] = useState<
    "letterhead" | "procedures" | "conditions" | "medical" | "medicines"
  >("letterhead");

  // 1. LETTERHEAD STATE
  const [letterhead, setLetterhead] = useState<TwoDoctorsLetterheadConfig>(() => {
    const base = getClinicLetterheadConfig();
    return {
      ...DEFAULT_TWO_DOCTORS_CONFIG,
      ...base,
      doctor1Name: (base as any).doctor1Name || DEFAULT_TWO_DOCTORS_CONFIG.doctor1Name,
      doctor1Qualifications: (base as any).doctor1Qualifications || DEFAULT_TWO_DOCTORS_CONFIG.doctor1Qualifications,
      doctor1RegNo: (base as any).doctor1RegNo || DEFAULT_TWO_DOCTORS_CONFIG.doctor1RegNo,
      doctor2Name: (base as any).doctor2Name || DEFAULT_TWO_DOCTORS_CONFIG.doctor2Name,
      doctor2Qualifications: (base as any).doctor2Qualifications || DEFAULT_TWO_DOCTORS_CONFIG.doctor2Qualifications,
      doctor2RegNo: (base as any).doctor2RegNo || DEFAULT_TWO_DOCTORS_CONFIG.doctor2RegNo,
      timings: base.timings || "10:00 AM - 07:00 PM (Sunday Closed)",
    };
  });
  const [letterheadSaved, setLetterheadSaved] = useState(false);

  const doc1InputRef = useRef<HTMLInputElement>(null);
  const doc2InputRef = useRef<HTMLInputElement>(null);
  const clinicNameInputRef = useRef<HTMLInputElement>(null);

  // 2. PROCEDURES & COSTS STATE (Sorted Alphabetically A-Z)
  const [procedures, setProcedures] = useState<{ name: string; defaultCost: number; cost: number }[]>(() => {
    if (typeof window === "undefined") {
      return sortProceduresAlphabetically(
        MASTER_PROCEDURES.map((p) => ({ name: p, defaultCost: 1000, cost: 1000 }))
      );
    }
    const saved = localStorage.getItem(PROCEDURES_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortProceduresAlphabetically(
            parsed.map((item: any) => {
              const c = typeof item === "string" ? 1000 : Number(item.cost ?? item.defaultCost ?? 1000);
              return {
                name: typeof item === "string" ? item : item.name,
                defaultCost: c,
                cost: c,
              };
            })
          );
        }
      } catch {
        // fallback
      }
    }
    return sortProceduresAlphabetically(
      MASTER_PROCEDURES.map((p) => ({ name: p, defaultCost: 1000, cost: 1000 }))
    );
  });
  const [newProcName, setNewProcName] = useState("");
  const [newProcCost, setNewProcCost] = useState<number>(1000);
  const [procSearch, setProcSearch] = useState("");
  const [editingProcIdx, setEditingProcIdx] = useState<number | null>(null);
  const [editProcName, setEditProcName] = useState("");
  const [editProcCost, setEditProcCost] = useState<number>(0);

  // 3. TOOTH CONDITIONS STATE
  const [conditions, setConditions] = useState<string[]>(() => {
    if (typeof window === "undefined") return MASTER_CONDITIONS;
    const saved = localStorage.getItem(CONDITIONS_KEY);
    return saved ? JSON.parse(saved) : MASTER_CONDITIONS;
  });
  const [newCondition, setNewCondition] = useState("");
  const [editingConditionIdx, setEditingConditionIdx] = useState<number | null>(null);
  const [editConditionVal, setEditConditionVal] = useState("");

  // 4. MEDICAL HISTORY STATE
  const [medicalConditions, setMedicalConditions] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_MEDICAL_CONDITIONS_SEED;
    const saved = localStorage.getItem(MEDICAL_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MEDICAL_CONDITIONS_SEED;
      } catch {
        return DEFAULT_MEDICAL_CONDITIONS_SEED;
      }
    }
    return DEFAULT_MEDICAL_CONDITIONS_SEED;
  });
  const [newMedical, setNewMedical] = useState("");
  const [editingMedicalIdx, setEditingMedicalIdx] = useState<number | null>(null);
  const [editMedicalVal, setEditMedicalVal] = useState("");

  // 5. DRUG FORMULARY, DYNAMIC COLUMNS & CUSTOM DROPDOWN OPTIONS STATE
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

  // Dropdown Options Manager UI State (For TYPE, FREQUENCY, DURATION, TIMING)
  const [activeDropdownManager, setActiveDropdownManager] = useState<
    null | "types" | "frequencies" | "durations" | "timings"
  >(null);
  const [newDropdownOptionText, setNewDropdownOptionText] = useState("");
  const [editingDropdownIdx, setEditingDropdownIdx] = useState<number | null>(null);
  const [editingDropdownText, setEditingDropdownText] = useState("");

  const [isColumnManagerOpen, setIsColumnManagerOpen] = useState(false);
  const [newColLabel, setNewColLabel] = useState("");
  const [newColShowInRx, setNewColShowInRx] = useState(true);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingColLabel, setEditingColLabel] = useState("");

  const normalizeMedicineRecord = (raw: any, idx: number): MasterMedicineRecord => {
    const dosageVal = raw.dosage || raw.strength || "Standard";
    const freqVal = raw.freq || raw.frequency || "1-0-1";
    const specInst = raw.specificInstructions ?? raw.instructions ?? "";
    const timingVal = raw.timing || "After Food";
    const custom: Record<string, string> = { ...(raw.customFields || {}) };
    if (raw.drugInteractions && !custom.drugInteractions) custom.drugInteractions = raw.drugInteractions;
    if (raw.dosagePerKg && !custom.dosagePerKg) custom.dosagePerKg = raw.dosagePerKg;
    if (raw.dosageByAge && !custom.dosageByAge) custom.dosageByAge = raw.dosageByAge;

    return {
      id: raw.id || `med_${Date.now()}_${idx}`,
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
  };

  const [medicines, setMedicines] = useState<MasterMedicineRecord[]>(() => {
    if (typeof window === "undefined") return sortMedicinesAlphabetically(DEFAULT_MEDICINES);
    const saved = localStorage.getItem(MEDICINES_KEY) || localStorage.getItem(MEDICINES_DATA_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortMedicinesAlphabetically(parsed.map((m, i) => normalizeMedicineRecord(m, i)));
        }
      } catch {
        // fallback
      }
    }
    return sortMedicinesAlphabetically(DEFAULT_MEDICINES);
  });

  // Medicine Form State (Supports both Add & Edit)
  const [editingMedIndex, setEditingMedIndex] = useState<number | null>(null);
  const [medName, setMedName] = useState("");
  const [medType, setMedType] = useState("Tablet");
  const [medDosage, setMedDosage] = useState("");
  const [medFreq, setMedFreq] = useState("1-0-1");
  const [medDuration, setMedDuration] = useState("5 days");
  const [medTiming, setMedTiming] = useState<string>("After Food");
  const [medSpecificInstructions, setMedSpecificInstructions] = useState("");
  const [medCustomFields, setMedCustomFields] = useState<Record<string, string>>({});
  const [medSearch, setMedSearch] = useState("");
  const medFormRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadCloudSettings() {
      try {
        const { data, error } = await supabase.from("clinic_settings").select("*");
        if (!error && data) {
          data.forEach((row: any) => {
            if (row.key === "letterhead" && row.value) {
              const val = row.value;
              setLetterhead((prev) => ({
                ...prev,
                ...val,
                doctor1Name: val.doctor1Name || prev.doctor1Name,
                doctor1Qualifications: val.doctor1Qualifications || prev.doctor1Qualifications,
                doctor1RegNo: val.doctor1RegNo || prev.doctor1RegNo,
                doctor2Name: val.doctor2Name || prev.doctor2Name,
                doctor2Qualifications: val.doctor2Qualifications || prev.doctor2Qualifications,
                doctor2RegNo: val.doctor2RegNo || prev.doctor2RegNo,
                timings: val.timings || "10:00 AM - 07:00 PM (Sunday Closed)",
              }));
              setClinicLetterheadConfig(val);
            }
            if (row.key === "procedures" && Array.isArray(row.value)) {
              const normalized = sortProceduresAlphabetically(
                row.value.map((item: any) => {
                  const c = typeof item === "string" ? 1000 : Number(item.cost ?? item.defaultCost ?? 1000);
                  return {
                    name: typeof item === "string" ? item : item.name,
                    defaultCost: c,
                    cost: c,
                  };
                })
              );
              setProcedures(normalized);
              localStorage.setItem(PROCEDURES_KEY, JSON.stringify(normalized));
            }
            if (row.key === "conditions" && Array.isArray(row.value)) {
              setConditions(row.value);
              localStorage.setItem(CONDITIONS_KEY, JSON.stringify(row.value));
            }
            if (row.key === "medical" && Array.isArray(row.value)) {
              setMedicalConditions(row.value);
              localStorage.setItem(MEDICAL_KEY, JSON.stringify(row.value));
            }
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
              const normalizedMeds = sortMedicinesAlphabetically(
                row.value.map((m: any, i: number) => normalizeMedicineRecord(m, i))
              );
              setMedicines(normalizedMeds);
              localStorage.setItem(MEDICINES_KEY, JSON.stringify(normalizedMeds));
              localStorage.setItem(MEDICINES_DATA_KEY, JSON.stringify(normalizedMeds));
            }
          });
        }
      } catch (e) {
        console.error("Cloud settings load error:", e);
      }
    }
    loadCloudSettings();
  }, []);

  const syncSettingToCloud = async (key: string, value: any) => {
    try {
      await supabase.from("clinic_settings").upsert({
        key,
        value,
        updated_at: new Date().toISOString(),
      });
    } catch (e) {
      console.error(`Failed to push ${key} to cloud:`, e);
    }
  };

  // ---- LETTERHEAD HANDLERS ----
  const handleSaveLetterhead = async () => {
    const mergedDocName = `${letterhead.doctor1Name || "Dr. Hrishikesh Ghule"} · ${letterhead.doctor2Name || "Dr. Ashwini Shep Ghule"}`;
    const mergedRegNo = `${letterhead.doctor1RegNo || "A-16133"} / ${letterhead.doctor2RegNo || "A-35976"}`.replace(/Reg\. No:\s*/g, "Reg. No: ");

    const updatedConfig: TwoDoctorsLetterheadConfig = {
      ...letterhead,
      doctorName: mergedDocName,
      regNumber: mergedRegNo,
    };

    setLetterhead(updatedConfig);
    setClinicLetterheadConfig(updatedConfig);
    await syncSettingToCloud("letterhead", updatedConfig);
    setLetterheadSaved(true);
    setTimeout(() => setLetterheadSaved(false), 3000);
  };

  const handleResetLetterhead = async () => {
    if (confirm("Reset letterhead settings to factory defaults?")) {
      setLetterhead(DEFAULT_TWO_DOCTORS_CONFIG);
      setClinicLetterheadConfig(DEFAULT_TWO_DOCTORS_CONFIG);
      await syncSettingToCloud("letterhead", DEFAULT_TWO_DOCTORS_CONFIG);
    }
  };

  // ---- PROCEDURES HANDLERS (Always Alphabetically Sorted A-Z) ----
  const saveProceduresList = async (updated: { name: string; defaultCost: number; cost: number }[]) => {
    const sorted = sortProceduresAlphabetically(updated);
    setProcedures(sorted);
    localStorage.setItem(PROCEDURES_KEY, JSON.stringify(sorted));
    await syncSettingToCloud("procedures", sorted);
  };

  const handleAddProcedure = async () => {
    if (!newProcName.trim()) return;
    const costVal = Number(newProcCost) || 0;
    const updated = [
      ...procedures,
      { name: newProcName.trim(), defaultCost: costVal, cost: costVal },
    ];
    await saveProceduresList(updated);
    setNewProcName("");
    setNewProcCost(1000);
  };

  const handleStartEditProc = (idx: number) => {
    setEditingProcIdx(idx);
    setEditProcName(procedures[idx].name);
    setEditProcCost(procedures[idx].defaultCost);
  };

  const handleSaveEditProc = async (idx: number) => {
    if (!editProcName.trim()) return;
    const costVal = Number(editProcCost) || 0;
    const updated = procedures.map((p, i) =>
      i === idx ? { name: editProcName.trim(), defaultCost: costVal, cost: costVal } : p
    );
    setEditingProcIdx(null);
    await saveProceduresList(updated);
  };

  const handleDeleteProcedure = async (idx: number) => {
    const updated = procedures.filter((_, i) => i !== idx);
    await saveProceduresList(updated);
  };

  // ---- TOOTH CONDITIONS HANDLERS ----
  const saveConditionsList = async (updated: string[]) => {
    setConditions(updated);
    localStorage.setItem(CONDITIONS_KEY, JSON.stringify(updated));
    await syncSettingToCloud("conditions", updated);
  };

  const handleAddCondition = async () => {
    if (!newCondition.trim()) return;
    const updated = [...conditions, newCondition.trim()];
    await saveConditionsList(updated);
    setNewCondition("");
  };

  const handleSaveEditCondition = async (idx: number) => {
    if (!editConditionVal.trim()) return;
    const updated = conditions.map((c, i) => (i === idx ? editConditionVal.trim() : c));
    setEditingConditionIdx(null);
    await saveConditionsList(updated);
  };

  const handleDeleteCondition = async (idx: number) => {
    const updated = conditions.filter((_, i) => i !== idx);
    await saveConditionsList(updated);
  };

  // ---- MEDICAL HISTORY HANDLERS ----
  const saveMedicalList = async (updated: string[]) => {
    setMedicalConditions(updated);
    localStorage.setItem(MEDICAL_KEY, JSON.stringify(updated));
    await syncSettingToCloud("medical", updated);
  };

  const handleAddMedical = async () => {
    if (!newMedical.trim()) return;
    const updated = [...medicalConditions, newMedical.trim()];
    await saveMedicalList(updated);
    setNewMedical("");
  };

  const handleSaveEditMedical = async (idx: number) => {
    if (!editMedicalVal.trim()) return;
    const updated = medicalConditions.map((m, i) => (i === idx ? editMedicalVal.trim() : m));
    setEditingMedicalIdx(null);
    await saveMedicalList(updated);
  };

  const handleDeleteMedical = async (idx: number) => {
    const updated = medicalConditions.filter((_, i) => i !== idx);
    await saveMedicalList(updated);
  };

  // ---- FORMULARY DROPDOWN OPTIONS HANDLERS (Add, Edit, Delete for TYPE, FREQUENCY, DURATION, TIMING) ----
  const saveFormularyDropdowns = async (updated: FormularyDropdownsConfig) => {
    setFormularyDropdowns(updated);
    localStorage.setItem(FORMULARY_DROPDOWNS_KEY, JSON.stringify(updated));
    await syncSettingToCloud("formulary_dropdowns", updated);
  };

  const handleAddDropdownOption = async (category: keyof FormularyDropdownsConfig) => {
    const val = newDropdownOptionText.trim();
    if (!val) return;
    const currentList = formularyDropdowns[category] || [];
    if (currentList.includes(val)) {
      alert("This option already exists in the dropdown.");
      return;
    }
    const updated: FormularyDropdownsConfig = {
      ...formularyDropdowns,
      [category]: [...currentList, val],
    };
    await saveFormularyDropdowns(updated);
    if (category === "types") setMedType(val);
    if (category === "frequencies") setMedFreq(val);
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

    // Update current form selection if it matched the renamed option
    if (category === "types" && medType === oldVal) setMedType(val);
    if (category === "frequencies" && medFreq === oldVal) setMedFreq(val);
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
    if (category === "frequencies" && medFreq === optToRemove) setMedFreq(updatedList[0] || "1-0-1");
    if (category === "durations" && medDuration === optToRemove) setMedDuration(updatedList[0] || "5 days");
    if (category === "timings" && medTiming === optToRemove) setMedTiming(updatedList[0] || "After Food");
  };

  // ---- DRUG FORMULARY DYNAMIC COLUMNS HANDLERS ----
  const saveFormularyColumns = async (updatedCols: FormularyColumnConfig[]) => {
    setFormularyColumns(updatedCols);
    localStorage.setItem(FORMULARY_COLUMNS_KEY, JSON.stringify(updatedCols));
    await syncSettingToCloud("formulary_columns", updatedCols);
  };

  const handleAddFormularyColumn = async () => {
    const label = newColLabel.trim();
    if (!label) return;
    const id = `col_${label.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${Date.now().toString().slice(-4)}`;
    const updated = [...formularyColumns, { id, label, showInRxReference: newColShowInRx }];
    await saveFormularyColumns(updated);
    setNewColLabel("");
    setNewColShowInRx(true);
  };

  const handleSaveRenameColumn = async (colId: string) => {
    if (!editingColLabel.trim()) return;
    const updated = formularyColumns.map((c) =>
      c.id === colId ? { ...c, label: editingColLabel.trim() } : c
    );
    setEditingColId(null);
    setEditingColLabel("");
    await saveFormularyColumns(updated);
  };

  const handleToggleColumnShowInRx = async (colId: string) => {
    const updated = formularyColumns.map((c) =>
      c.id === colId ? { ...c, showInRxReference: !c.showInRxReference } : c
    );
    await saveFormularyColumns(updated);
  };

  const handleDeleteFormularyColumn = async (colId: string) => {
    const col = formularyColumns.find((c) => c.id === colId);
    if (!confirm(`Delete column "${col?.label || colId}" from Drug Formulary?`)) return;
    const updated = formularyColumns.filter((c) => c.id !== colId);
    await saveFormularyColumns(updated);
  };

  // ---- DRUG FORMULARY MEDICINES HANDLERS (Always Alphabetically Sorted A-Z) ----
  const resetMedicineForm = () => {
    setEditingMedIndex(null);
    setMedName("");
    setMedType(formularyDropdowns.types[0] || "Tablet");
    setMedDosage("");
    setMedFreq(formularyDropdowns.frequencies[0] || "1-0-1");
    setMedDuration(formularyDropdowns.durations[1] || formularyDropdowns.durations[0] || "5 days");
    setMedTiming(formularyDropdowns.timings[0] || "After Food");
    setMedSpecificInstructions("");
    setMedCustomFields({});
    setActiveDropdownManager(null);
  };

  const saveMedicinesToStoreAndCloud = async (updated: MasterMedicineRecord[]) => {
    const sorted = sortMedicinesAlphabetically(updated);
    setMedicines(sorted);
    localStorage.setItem(MEDICINES_KEY, JSON.stringify(sorted));
    localStorage.setItem(MEDICINES_DATA_KEY, JSON.stringify(sorted));
    await syncSettingToCloud("medicines", sorted);
  };

  const handleSaveMedicine = async () => {
    if (!medName.trim()) {
      alert("Please enter the Medicine Name.");
      return;
    }

    const cleanDosage = medDosage.trim() || "Standard";
    const cleanInst = medSpecificInstructions.trim();

    const record: MasterMedicineRecord = {
      id: editingMedIndex !== null ? medicines[editingMedIndex].id : `med_${Date.now()}`,
      name: medName.trim(),
      type: medType,
      dosage: cleanDosage,
      strength: cleanDosage,
      freq: medFreq,
      frequency: medFreq,
      duration: medDuration,
      timing: medTiming,
      specificInstructions: cleanInst,
      instructions: cleanInst,
      customFields: { ...medCustomFields },
    };

    let updated: MasterMedicineRecord[];
    if (editingMedIndex !== null) {
      updated = medicines.map((m, idx) => (idx === editingMedIndex ? record : m));
    } else {
      updated = [record, ...medicines];
    }

    await saveMedicinesToStoreAndCloud(updated);
    resetMedicineForm();
  };

  const handleStartEditMedicine = (idx: number) => {
    const m = medicines[idx];
    setEditingMedIndex(idx);
    setMedName(m.name || "");
    setMedType(m.type || "Tablet");
    setMedDosage(m.dosage || m.strength || "");
    setMedFreq(m.freq || m.frequency || "1-0-1");
    setMedDuration(m.duration || "5 days");
    setMedTiming(m.timing || "After Food");
    setMedSpecificInstructions(m.specificInstructions ?? m.instructions ?? "");
    setMedCustomFields({ ...(m.customFields || {}) });
    medFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleDeleteMedicine = async (idx: number) => {
    if (!confirm(`Delete "${medicines[idx]?.name}" from Drug Formulary?`)) return;
    const updated = medicines.filter((_, i) => i !== idx);
    if (editingMedIndex === idx) resetMedicineForm();
    await saveMedicinesToStoreAndCloud(updated);
  };

  const dropdownCategoryTitles: Record<keyof FormularyDropdownsConfig, string> = {
    types: "1. TYPE Dropdown Options (e.g. Tablet, Capsule, Syrup, Drops)",
    frequencies: "2. FREQUENCY Dropdown Options (e.g. 1-0-1, 1-1-1, SOS, Stat)",
    durations: "3A. DURATION Dropdown Options (e.g. 3 days, 5 days, 7 days, SOS)",
    timings: "3B. TIMING Dropdown Options (e.g. After Food, Before Food, With Meals)",
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Database className="size-5 text-primary" />
            Master Entries & Letterhead Customizer
          </h1>
          <p className="text-xs text-muted-foreground">
            Customize clinic header branding, dual doctor credentials, editable procedures catalog, dynamic Rx drug formulary, and clinical dictionaries.
          </p>
        </div>
      </div>

      {/* Tabs Selector */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab("letterhead")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "letterhead"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Printer className="size-3.5" />
          Letterhead & Print Header
        </button>
        <button
          onClick={() => setActiveTab("procedures")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "procedures"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <DollarSign className="size-3.5" />
          Procedures & Costs ({procedures.length})
        </button>
        <button
          onClick={() => setActiveTab("medicines")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "medicines"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Pill className="size-3.5" />
          Drug Formulary ({medicines.length})
        </button>
        <button
          onClick={() => setActiveTab("conditions")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "conditions"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Activity className="size-3.5" />
          Tooth Conditions ({conditions.length})
        </button>
        <button
          onClick={() => setActiveTab("medical")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "medical"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <HeartPulse className="size-3.5" />
          Medical History ({medicalConditions.length})
        </button>
      </div>

      {/* 1. LETTERHEAD CUSTOMIZER PANEL */}
      {activeTab === "letterhead" && (
        <div className="space-y-4">
          {/* Live Preview Card */}
          <div className="rounded-2xl border border-primary/30 bg-card p-5 shadow-xs space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-border/50">
              <span className="font-bold text-primary flex items-center gap-1.5 text-xs">
                <Sparkles className="size-3.5" />
                Live Print Letterhead Preview
              </span>
              <span className="text-[10px] text-muted-foreground">
                Synchronized across Receipts, Rx Slips, Bills, and Dossiers
              </span>
            </div>
            <div className="rounded-xl border border-border/70 bg-background p-4 shadow-inner">
              <ClinicLetterhead customConfig={letterhead} />
            </div>
          </div>

          {/* Configuration Form */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <h2 className="font-bold text-sm text-foreground">Clinic Header & Doctor Registration Settings</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetLetterhead}
                  className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={handleSaveLetterhead}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Letterhead
                </button>
              </div>
            </div>

            {letterheadSaved && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-2.5 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Letterhead and Doctor credentials saved to cloud!</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. Clinic Branding */}
              <div className="space-y-3 rounded-xl border border-border bg-muted/10 p-3.5">
                <div className="flex items-center justify-between border-b border-border/50 pb-1">
                  <h3 className="font-bold text-xs text-foreground uppercase">
                    1. Clinic Branding
                  </h3>
                  <button
                    type="button"
                    onClick={() => clinicNameInputRef.current?.focus()}
                    className="text-primary hover:opacity-80 p-0.5 cursor-pointer"
                    title="Edit Branding"
                  >
                    <Edit2 className="size-3.5" />
                  </button>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Clinic Name</label>
                  <input
                    ref={clinicNameInputRef}
                    type="text"
                    value={letterhead.clinicName}
                    onChange={(e) => setLetterhead({ ...letterhead, clinicName: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tagline / Speciality Description</label>
                  <input
                    type="text"
                    value={letterhead.tagline}
                    onChange={(e) => setLetterhead({ ...letterhead, tagline: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Address & Locality</label>
                  <input
                    type="text"
                    value={letterhead.address}
                    onChange={(e) => setLetterhead({ ...letterhead, address: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Contact Phone</label>
                    <input
                      type="text"
                      value={letterhead.phone}
                      onChange={(e) => setLetterhead({ ...letterhead, phone: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Email (Optional)</label>
                    <input
                      type="text"
                      value={letterhead.email || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, email: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Clinic Timings</label>
                  <input
                    type="text"
                    value={letterhead.timings || "10:00 AM - 07:00 PM (Sunday Closed)"}
                    onChange={(e) => setLetterhead({ ...letterhead, timings: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* 2. Doctor Credentials & Registration (Dual Doctor Setup) */}
              <div className="space-y-4">
                {/* Doctor 1 (LHS) */}
                <div className="space-y-2.5 rounded-xl border border-border bg-muted/10 p-3.5">
                  <div className="flex items-center justify-between border-b border-border/50 pb-1">
                    <h3 className="font-bold text-xs text-primary uppercase">
                      Doctor 1: Senior Consultant (LHS)
                    </h3>
                    <button
                      type="button"
                      onClick={() => doc1InputRef.current?.focus()}
                      className="text-primary hover:opacity-80 p-0.5 cursor-pointer"
                      title="Edit Doctor 1 Credentials"
                    >
                      <Edit2 className="size-3.5" />
                    </button>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Doctor Name</label>
                    <input
                      ref={doc1InputRef}
                      type="text"
                      value={letterhead.doctor1Name || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1Name: e.target.value })}
                      placeholder="e.g. Dr. Hrishikesh Ghule"
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-primary font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Qualifications & Degree</label>
                    <input
                      type="text"
                      value={letterhead.doctor1Qualifications || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1Qualifications: e.target.value })}
                      placeholder="e.g. MDS (Root Canal Specialist & Implantologist)"
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">State Dental Council Registration No.</label>
                    <input
                      type="text"
                      value={letterhead.doctor1RegNo || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1RegNo: e.target.value })}
                      placeholder="e.g. MSDC-A-16133"
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 font-mono font-bold text-primary outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Doctor 2 (RHS) */}
                <div className="space-y-2.5 rounded-xl border border-border bg-muted/10 p-3.5">
                  <div className="flex items-center justify-between border-b border-border/50 pb-1">
                    <h3 className="font-bold text-xs text-primary uppercase">
                      Doctor 2: Consulting Dental Surgeon (RHS)
                    </h3>
                    <button
                      type="button"
                      onClick={() => doc2InputRef.current?.focus()}
                      className="text-primary hover:opacity-80 p-0.5 cursor-pointer"
                      title="Edit Doctor 2 Credentials"
                    >
                      <Edit2 className="size-3.5" />
                    </button>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Doctor Name</label>
                    <input
                      ref={doc2InputRef}
                      type="text"
                      value={letterhead.doctor2Name || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2Name: e.target.value })}
                      placeholder="e.g. Dr. Ashwini Shep Ghule"
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-primary font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Qualifications & Degree</label>
                    <input
                      type="text"
                      value={letterhead.doctor2Qualifications || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2Qualifications: e.target.value })}
                      placeholder="e.g. BDS (Chief Dental Surgeon)"
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">State Dental Council Registration No.</label>
                    <input
                      type="text"
                      value={letterhead.doctor2RegNo || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2RegNo: e.target.value })}
                      placeholder="e.g. MSDC-A-35976"
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 font-mono font-bold text-primary outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PROCEDURES & COSTS MASTER (Alphabetically Sorted A-Z + Edit & Search) */}
      {activeTab === "procedures" && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-xs">
            <input
              type="text"
              placeholder="New Procedure name (e.g. Laser Gingivectomy)..."
              value={newProcName}
              onChange={(e) => setNewProcName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddProcedure();
              }}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-bold text-muted-foreground">₹</span>
              <input
                type="number"
                min={0}
                placeholder="Default Cost"
                value={newProcCost}
                onChange={(e) => setNewProcCost(Number(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddProcedure();
                }}
                className="w-28 rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={handleAddProcedure}
                className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <Plus className="size-3.5" />
                Add Procedure
              </button>
            </div>
          </div>

          {/* Search bar for Procedures */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
            <div className="flex items-center gap-2 flex-1">
              <Search className="size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search procedure name..."
                value={procSearch}
                onChange={(e) => setProcSearch(e.target.value)}
                className="w-full bg-transparent text-xs outline-none"
              />
              {procSearch && (
                <button onClick={() => setProcSearch("")} className="text-muted-foreground hover:text-foreground cursor-pointer">
                  <X className="size-4" />
                </button>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-200/60 shrink-0">
              <ArrowDownAZ className="size-3.5" />
              Sorted A–Z
            </span>
          </div>

          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                <tr>
                  <th className="p-3 w-12">#</th>
                  <th className="p-3">Dental Procedure (A–Z)</th>
                  <th className="p-3 w-40 text-right">Default Cost (₹)</th>
                  <th className="p-3 w-28 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {procedures.map((p, idx) => {
                  if (
                    procSearch.trim() &&
                    !p.name.toLowerCase().includes(procSearch.trim().toLowerCase())
                  ) {
                    return null;
                  }
                  const isEditing = editingProcIdx === idx;
                  return (
                    <tr key={idx} className="hover:bg-muted/30">
                      <td className="p-3 font-mono text-muted-foreground">{idx + 1}</td>
                      <td className="p-3 font-semibold text-foreground">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editProcName}
                            onChange={(e) => setEditProcName(e.target.value)}
                            className="w-full rounded-lg border border-primary bg-background px-2.5 py-1 text-xs outline-none"
                            autoFocus
                          />
                        ) : (
                          p.name
                        )}
                      </td>
                      <td className="p-3 font-mono text-right font-bold text-emerald-600">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={editProcCost}
                            onChange={(e) => setEditProcCost(Number(e.target.value))}
                            className="w-28 rounded-lg border border-primary bg-background px-2 py-1 text-xs font-mono text-right outline-none"
                          />
                        ) : (
                          `₹${p.defaultCost}`
                        )}
                      </td>
                      <td className="p-3 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleSaveEditProc(idx)}
                              title="Save Changes"
                              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <Check className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProcIdx(null)}
                              title="Cancel"
                              className="p-1.5 rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditProc(idx)}
                              title="Edit Procedure & Cost"
                              className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                            >
                              <Edit2 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProcedure(idx)}
                              title="Delete Procedure"
                              className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. DRUG FORMULARY MASTER (Alphabetical A-Z + Editable Dropdown Options for TYPE, FREQUENCY, DURATION & TIMING) */}
      {activeTab === "medicines" && (
        <div className="space-y-4" ref={medFormRef}>
          {/* Top Bar: Manage Dynamic Formulary Columns */}
          <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-xs text-foreground flex items-center gap-1.5">
                  <Columns className="size-4 text-indigo-600" />
                  Drug Formulary Custom Columns ({formularyColumns.length})
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Add, rename, or delete clinical reference columns (e.g. Drug Interactions, Dosage per Kg, Dosage as per Age). Columns marked{" "}
                  <strong className="text-indigo-600">&quot;Show in Rx Reference&quot;</strong> appear inside the{" "}
                  <em>Create New Prescription → Add Medication</em> box for doctor reference, but are <strong>never printed</strong> on the patient Rx slip.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsColumnManagerOpen(!isColumnManagerOpen)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer shrink-0"
              >
                <Columns className="size-3.5" />
                {isColumnManagerOpen ? "Hide Column Manager" : "+ Add / Edit Columns"}
              </button>
            </div>

            {isColumnManagerOpen && (
              <div className="rounded-xl border border-border bg-card p-3.5 space-y-3 shadow-xs">
                {/* Add New Column Row */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pb-3 border-b border-border">
                  <input
                    type="text"
                    placeholder="New Column Name (e.g. Contraindications, Pregnancy Category, Pediatric Dose)..."
                    value={newColLabel}
                    onChange={(e) => setNewColLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddFormularyColumn();
                    }}
                    className="flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-indigo-600"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground px-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={newColShowInRx}
                      onChange={(e) => setNewColShowInRx(e.target.checked)}
                      className="rounded"
                    />
                    Show in &quot;Add Medication&quot; (Not Printed)
                  </label>
                  <button
                    type="button"
                    onClick={handleAddFormularyColumn}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Column
                  </button>
                </div>

                {/* Existing Custom Columns List */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                    Active Formulary Columns (Click Edit to rename, toggle Rx visibility, or Delete):
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {formularyColumns.map((col) => {
                      const isEditingCol = editingColId === col.id;
                      return (
                        <div
                          key={col.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/20 px-3 py-2"
                        >
                          {isEditingCol ? (
                            <div className="flex items-center gap-1.5 flex-1">
                              <input
                                type="text"
                                value={editingColLabel}
                                onChange={(e) => setEditingColLabel(e.target.value)}
                                className="flex-1 rounded-lg border border-indigo-500 bg-background px-2 py-1 text-xs outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveRenameColumn(col.id)}
                                className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                                title="Save Column Name"
                              >
                                <Check className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingColId(null)}
                                className="p-1 rounded bg-muted text-muted-foreground cursor-pointer"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-bold text-foreground truncate">{col.label}</span>
                              <button
                                type="button"
                                onClick={() => handleToggleColumnShowInRx(col.id)}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                                  col.showInRxReference
                                    ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300"
                                    : "bg-muted text-muted-foreground border-border"
                                }`}
                                title="Toggle whether this column is shown in Create New Prescription -> Add Medication"
                              >
                                {col.showInRxReference ? "✓ Shown in Rx Builder" : "Hidden in Rx Builder"}
                              </button>
                            </div>
                          )}

                          {!isEditingCol && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingColId(col.id);
                                  setEditingColLabel(col.label);
                                }}
                                title="Rename Column"
                                className="p-1 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                              >
                                <Edit2 className="size-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFormularyColumn(col.id)}
                                title="Delete Column"
                                className="p-1 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Add / Edit Medicine Master Form */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between border-b border-border/60 pb-2 gap-2">
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <Pill className="size-4 text-primary" />
                {editingMedIndex !== null
                  ? `Editing Medicine: ${medicines[editingMedIndex]?.name}`
                  : "Add New Medicine to Drug Formulary"}
              </h3>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-muted-foreground mr-1">
                  Customize Dropdown Options:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdownManager(activeDropdownManager === "types" ? null : "types");
                    setEditingDropdownIdx(null);
                    setNewDropdownOptionText("");
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                    activeDropdownManager === "types"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border bg-muted/40 text-foreground hover:bg-muted"
                  }`}
                >
                  <Settings2 className="size-3" />
                  1. Type Options
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdownManager(
                      activeDropdownManager === "frequencies" ? null : "frequencies"
                    );
                    setEditingDropdownIdx(null);
                    setNewDropdownOptionText("");
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                    activeDropdownManager === "frequencies"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border bg-muted/40 text-foreground hover:bg-muted"
                  }`}
                >
                  <Settings2 className="size-3" />
                  2. Frequency Options
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdownManager(
                      activeDropdownManager === "durations" ? null : "durations"
                    );
                    setEditingDropdownIdx(null);
                    setNewDropdownOptionText("");
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                    activeDropdownManager === "durations"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border bg-muted/40 text-foreground hover:bg-muted"
                  }`}
                >
                  <Settings2 className="size-3" />
                  3A. Duration Options
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdownManager(
                      activeDropdownManager === "timings" ? null : "timings"
                    );
                    setEditingDropdownIdx(null);
                    setNewDropdownOptionText("");
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                    activeDropdownManager === "timings"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border bg-muted/40 text-foreground hover:bg-muted"
                  }`}
                >
                  <Settings2 className="size-3" />
                  3B. Timing Options
                </button>

                {editingMedIndex !== null && (
                  <button
                    type="button"
                    onClick={resetMedicineForm}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer ml-1"
                  >
                    <X className="size-3.5" />
                    Cancel Edit
                  </button>
                )}
              </div>
            </div>

            {/* Inline Manager to Add / Edit / Delete Dropdown Options for TYPE, FREQUENCY, DURATION, or TIMING */}
            {activeDropdownManager && (
              <div className="rounded-xl border border-primary/40 bg-primary/5 p-3.5 space-y-3">
                <div className="flex items-center justify-between border-b border-primary/20 pb-2">
                  <span className="font-bold text-xs text-primary flex items-center gap-1.5">
                    <Settings2 className="size-4" />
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

                {/* Add New Option Input */}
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
                    className="flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddDropdownOption(activeDropdownManager)}
                    className="inline-flex items-center gap-1 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90 cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Option
                  </button>
                </div>

                {/* Existing Options Pills with Edit & Delete */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {formularyDropdowns[activeDropdownManager].map((opt, optIdx) => {
                    const isEditingOpt = editingDropdownIdx === optIdx;
                    return (
                      <span
                        key={optIdx}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold shadow-2xs"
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
                              className="w-28 rounded border border-primary bg-background px-1.5 py-0.5 text-xs outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveEditDropdownOption(activeDropdownManager, optIdx)
                              }
                              className="text-emerald-600 hover:text-emerald-700 cursor-pointer"
                              title="Save Option"
                            >
                              <Check className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDropdownIdx(null)}
                              className="text-muted-foreground hover:text-foreground cursor-pointer"
                              title="Cancel"
                            >
                              <X className="size-3.5" />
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
                              title="Edit / Rename Option"
                              className="text-amber-600 hover:text-amber-700 ml-1 cursor-pointer"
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

            {/* Row 1: Core Prescription Fields (Synced & Printed on Rx) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                  Medicine Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Augmentin 625mg / Zerodol-SP..."
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold outline-none focus:border-primary"
                />
              </div>

              {/* 1. TYPE Dropdown + Quick Edit Trigger */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-bold uppercase text-muted-foreground">
                    Type
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveDropdownManager(activeDropdownManager === "types" ? null : "types")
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
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs outline-none focus:border-primary"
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
                <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                  Strength / Dosage
                </label>
                <input
                  type="text"
                  placeholder="e.g. 625 mg / 10 ml"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono outline-none focus:border-primary"
                />
              </div>

              {/* 2. FREQUENCY Dropdown + Quick Edit Trigger */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-bold uppercase text-muted-foreground">
                    Frequency
                  </label>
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
                    + / Edit
                  </button>
                </div>
                <select
                  value={medFreq}
                  onChange={(e) => setMedFreq(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs font-mono font-bold outline-none focus:border-primary"
                >
                  {formularyDropdowns.frequencies.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                  {!formularyDropdowns.frequencies.includes(medFreq) && medFreq && (
                    <option value={medFreq}>{medFreq}</option>
                  )}
                </select>
              </div>

              {/* 3. DURATION & TIMING Dropdowns + Quick Edit Triggers */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-bold uppercase text-muted-foreground">
                    Duration & Timing
                  </label>
                  <div className="flex items-center gap-1">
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
                      Dur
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
                      Tim
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <select
                    value={medDuration}
                    onChange={(e) => setMedDuration(e.target.value)}
                    className="rounded-xl border border-border bg-background px-1.5 py-2 text-[11px] outline-none focus:border-primary"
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
                    className="rounded-xl border border-border bg-background px-1.5 py-2 text-[11px] font-semibold outline-none focus:border-primary"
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
              </div>
            </div>

            {/* Row 2: Specific Instructions */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                Specific Instructions (Autofills in Rx & Printed on Slip)
              </label>
              <input
                type="text"
                placeholder="e.g. Dissolve in half glass of warm water / Do not eat or drink for 30 mins after rinse..."
                value={medSpecificInstructions}
                onChange={(e) => setMedSpecificInstructions(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              />
            </div>

            {/* Row 3: Dynamic Formulary Columns (Drug Interactions, Dosage per Kg, Dosage as per Age, etc.) */}
            {formularyColumns.length > 0 && (
              <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-900 bg-indigo-50/30 dark:bg-indigo-950/20 p-3 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block">
                  Clinical Reference Columns (Shown in &quot;Add Medication&quot; on Rx Screen · Not Printed on Rx Slip):
                </span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {formularyColumns.map((col) => (
                    <div key={col.id}>
                      <label className="block text-[11px] font-bold text-foreground mb-1">
                        {col.label}
                      </label>
                      <input
                        type="text"
                        placeholder={`Enter ${col.label}...`}
                        value={medCustomFields[col.id] || ""}
                        onChange={(e) =>
                          setMedCustomFields({
                            ...medCustomFields,
                            [col.id]: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-indigo-600"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleSaveMedicine}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
              >
                <Save className="size-3.5" />
                {editingMedIndex !== null ? "Update Medicine in Formulary" : "+ Save Medicine to Formulary"}
              </button>
            </div>
          </div>

          {/* Search Bar for Drug Formulary */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
            <div className="flex items-center gap-2 flex-1">
              <Search className="size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search medicine in formulary by name, dosage, or interaction..."
                value={medSearch}
                onChange={(e) => setMedSearch(e.target.value)}
                className="w-full bg-transparent text-xs outline-none"
              />
              {medSearch && (
                <button onClick={() => setMedSearch("")} className="text-muted-foreground hover:text-foreground cursor-pointer">
                  <X className="size-4" />
                </button>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-200/60 shrink-0">
              <ArrowDownAZ className="size-3.5" />
              Sorted A–Z
            </span>
          </div>

          {/* Drug Formulary Master Table (Alphabetically Sorted A-Z) */}
          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                  <tr>
                    <th className="p-3 w-10">#</th>
                    <th className="p-3 min-w-[180px]">Medicine Name & Type (A–Z)</th>
                    <th className="p-3">Dosage</th>
                    <th className="p-3">Freq / Duration</th>
                    <th className="p-3">Timing & Specific Instructions</th>
                    {formularyColumns.map((col) => (
                      <th key={col.id} className="p-3 text-indigo-700 dark:text-indigo-300 min-w-[150px]">
                        {col.label}
                      </th>
                    ))}
                    <th className="p-3 w-24 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {medicines.map((m, idx) => {
                    if (
                      medSearch.trim() &&
                      !JSON.stringify(m).toLowerCase().includes(medSearch.trim().toLowerCase())
                    ) {
                      return null;
                    }
                    return (
                      <tr
                        key={m.id || idx}
                        className={`hover:bg-muted/30 transition ${
                          editingMedIndex === idx ? "bg-amber-50/60 dark:bg-amber-950/20" : ""
                        }`}
                      >
                        <td className="p-3 font-mono text-muted-foreground">{idx + 1}</td>
                        <td className="p-3">
                          <div className="font-bold text-foreground">{m.name}</div>
                          <span className="inline-block mt-0.5 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            {m.type || "Tablet"}
                          </span>
                        </td>
                        <td className="p-3 font-mono font-semibold">{m.dosage || m.strength}</td>
                        <td className="p-3">
                          <div className="font-mono font-bold text-primary">{m.freq || m.frequency}</div>
                          <div className="text-[10px] text-muted-foreground">{m.duration || "5 days"}</div>
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-foreground block">{m.timing || "After Food"}</span>
                          {(m.specificInstructions || m.instructions) && (
                            <span className="text-[11px] text-muted-foreground block mt-0.5">
                              {m.specificInstructions || m.instructions}
                            </span>
                          )}
                        </td>
                        {formularyColumns.map((col) => (
                          <td key={col.id} className="p-3 text-[11px] text-slate-700 dark:text-slate-300">
                            {m.customFields?.[col.id] || "—"}
                          </td>
                        ))}
                        <td className="p-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditMedicine(idx)}
                              title="Edit Medicine"
                              className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                            >
                              <Edit2 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMedicine(idx)}
                              title="Delete Medicine"
                              className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. TOOTH CONDITIONS MASTER */}
      {activeTab === "conditions" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-xs">
            <input
              type="text"
              placeholder="Tooth Condition (e.g. Internal Resorption)..."
              value={newCondition}
              onChange={(e) => setNewCondition(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddCondition();
              }}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
            <button
              onClick={handleAddCondition}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Condition
            </button>
          </div>

          <div className="flex flex-wrap gap-2 p-4 rounded-2xl border border-border bg-card shadow-xs">
            {conditions.map((c, idx) => {
              const isEditing = editingConditionIdx === idx;
              return (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-3 py-1.5 text-xs font-semibold"
                >
                  {isEditing ? (
                    <>
                      <input
                        type="text"
                        value={editConditionVal}
                        onChange={(e) => setEditConditionVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveEditCondition(idx);
                        }}
                        className="rounded border border-primary bg-background px-2 py-0.5 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEditCondition(idx)}
                        className="text-emerald-600 hover:text-emerald-700 cursor-pointer"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingConditionIdx(null)}
                        className="text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span>{c}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingConditionIdx(idx);
                          setEditConditionVal(c);
                        }}
                        title="Edit Condition"
                        className="text-amber-600 hover:text-amber-700 ml-1 cursor-pointer"
                      >
                        <Edit2 className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCondition(idx)}
                        title="Delete Condition"
                        className="text-muted-foreground hover:text-destructive cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. MEDICAL HISTORY MASTER */}
      {activeTab === "medical" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-xs">
            <input
              type="text"
              placeholder="Medical condition (e.g. Hyperthyroidism)..."
              value={newMedical}
              onChange={(e) => setNewMedical(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddMedical();
              }}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
            <button
              onClick={handleAddMedical}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Condition
            </button>
          </div>

          <div className="flex flex-wrap gap-2 p-4 rounded-2xl border border-border bg-card shadow-xs">
            {medicalConditions.map((m, idx) => {
              const isEditing = editingMedicalIdx === idx;
              return (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-3 py-1.5 text-xs font-semibold"
                >
                  {isEditing ? (
                    <>
                      <input
                        type="text"
                        value={editMedicalVal}
                        onChange={(e) => setEditMedicalVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveEditMedical(idx);
                        }}
                        className="rounded border border-primary bg-background px-2 py-0.5 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEditMedical(idx)}
                        className="text-emerald-600 hover:text-emerald-700 cursor-pointer"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMedicalIdx(null)}
                        className="text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span>{m}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMedicalIdx(idx);
                          setEditMedicalVal(m);
                        }}
                        title="Edit Medical Condition"
                        className="text-amber-600 hover:text-amber-700 ml-1 cursor-pointer"
                      >
                        <Edit2 className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMedical(idx)}
                        title="Delete Medical Condition"
                        className="text-muted-foreground hover:text-destructive cursor-pointer"
                      >
                        <X className="size-3.5" />
                      </button>
                    </>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}