import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef, useMemo } from "react";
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
  Activity,
  Calculator,
  Phone,
  Zap,
  CheckCircle2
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
  findPatientMatch,
  getCurrentUserSession,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
  upsertEpisodeToCloud,
  DEFAULT_MASTER_MEDICINES,
  MasterMedicineRecord,
  recordWhatsAppDispatch,
  getWhatsAppDispatchTime,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub, directLaunchClinicWhatsApp } from "@/components/UniversalWhatsAppHub";
import { getClinicLocalDate } from "@/lib/clinicalDecisionRules";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  component: PrescriptionsPage,
});

function getSameDayPrescriptionIdFallback(records: PrescriptionRecord[], patientId: string): string | null {
  if (!patientId) return null;
  const todayStr = getClinicLocalDate();
  const existing = records.find(
    (r) => String(r.patientId) === String(patientId) && r.date === todayStr
  );
  return existing ? existing.id : null;
}

interface FormularyColumnConfig {
  id: string;
  label: string;
  showInRxReference: boolean;
}

interface FormularyDropdownsConfig {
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
  therapeuticCategory?: string;
  baseDosePerKg?: string;
  maximumDose?: string;
  drugInteractions?: string;
  calcDosePerKg?: number;
  calcContentMg?: number;
  calcVolumeMl?: number;
  customFields?: Record<string, string>;
}

// ---------------------------------------------------------
// 1-CLICK PRESCRIPTION KITS DEFINITION
// ---------------------------------------------------------
const PRESCRIPTION_KITS: { id: string; name: string; items: any[] }[] = [
  {
    id: "kit_routine",
    name: "Routine",
    items: [
      { medicineName: "Amoxicillin", type: "Capsule", dosage: "500 mg", frequency: "1-1-1", timing: "After Food", duration: "5 days", instructions: "Complete full antibiotic course" },
      { medicineName: "Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)", type: "Tablet", dosage: "100mg + 325mg + 15mg", frequency: "1-0-1", timing: "After Food", duration: "3 days", instructions: "Take after meals" },
      { medicineName: "Pan-D (Pantoprazole + Domperidone)", type: "Capsule", dosage: "40 mg", frequency: "1-0-0", timing: "Before Food", duration: "5 days", instructions: "Take 30 mins before breakfast" }
    ]
  },
  {
    id: "kit_extraction",
    name: "Extraction",
    items: [
      { medicineName: "Augmentin (Amoxicillin + Clavulanate)", type: "Tablet" as any, dosage: "625 mg", frequency: "1-0-1", timing: "After Food", duration: "5 days", instructions: "Complete full antibiotic course" },
      { medicineName: "Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)", type: "Tablet" as any, dosage: "100mg + 325mg + 15mg", frequency: "1-0-1", timing: "After Food", duration: "5 days", instructions: "" },
      { medicineName: "Omee (Omeprazole)", type: "Capsule" as any, dosage: "20 mg", frequency: "1-0-0", timing: "Before Food", duration: "5 days", instructions: "Take 30 mins before morning meal" },
      { medicineName: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash" as any, dosage: "10 ml", frequency: "1-0-1", timing: "After Food", duration: "7 days", instructions: "Start 24hrs after extraction. Do not spit vigorously." }
    ]
  },
  {
    id: "kit_pulpitis",
    name: "Acute Pulpitis",
    items: [
      { medicineName: "Amoxicillin", type: "Capsule" as any, dosage: "500 mg", frequency: "1-1-1", timing: "After Food", duration: "5 days", instructions: "Swallow whole with water" },
      { medicineName: "Combiflam (Ibuprofen + Paracetamol)", type: "Tablet" as any, dosage: "400mg + 325mg", frequency: "1-0-1", timing: "After Food", duration: "3 days", instructions: "" },
      { medicineName: "Pan-D (Pantoprazole + Domperidone)", type: "Capsule" as any, dosage: "40 mg", frequency: "1-0-0", timing: "Before Food", duration: "5 days", instructions: "Take 30 mins before breakfast" }
    ]
  },
  {
    id: "kit_perio",
    name: "Perio",
    items: [
      { medicineName: "Metronidazole (Flagyl)", type: "Tablet" as any, dosage: "400 mg", frequency: "1-1-1", timing: "After Food", duration: "5 days", instructions: "Avoid alcohol completely" },
      { medicineName: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash" as any, dosage: "10 ml", frequency: "1-0-1", timing: "After Food", duration: "14 days", instructions: "Rinse undiluted for 1 min twice daily" },
      { medicineName: "Hexigel (Chlorhexidine Gluconate)", type: "Gel" as any, dosage: "1%", frequency: "1-0-1", timing: "After Food", duration: "14 days", instructions: "Apply topically over gums after brushing" }
    ]
  },
  {
    id: "kit_pedo",
    name: "Pedo",
    items: [
      { medicineName: "Clavam Forte Dry Syrup", type: "Syrup" as any, dosage: "400mg/5ml", frequency: "1-1-1", timing: "After Food", duration: "5 days", instructions: "Shake well before use" },
      { medicineName: "Meftagesic DS", type: "Syrup" as any, dosage: "100mg/5ml", frequency: "1-1-1", timing: "After Food", duration: "3 days", instructions: "SOS for pain or fever" }
    ]
  }
];

const DEFAULT_FORMULARY_DROPDOWNS: FormularyDropdownsConfig = {
  types: ["Tablet", "Capsule", "Syrup", "Mouthwash", "Gel", "Drops", "Paint", "Injection", "ToothPaste", "Gargle", "Powder", "Spray"],
  frequencies: ["1-0-1", "1-1-1", "1-0-0", "0-0-1", "0-1-0", "SOS", "Stat"],
  durations: ["3 days", "5 days", "7 days", "10 days", "14 days", "As needed (SOS)", "1 Month"],
  timings: ["After Food", "Before Food", "Anytime", "Local Application", "After Brushing"],
};

const DEFAULT_FORMULARY_COLUMNS: FormularyColumnConfig[] = [];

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
  const defaultMatch = DEFAULT_MASTER_MEDICINES.find(
    (d) => (d.name || "").trim().toLowerCase() === String(raw.name || "").trim().toLowerCase()
  );
  const rawStrength = String(raw.strength || "").trim();
  const rawDosage = String(raw.dosage || "").trim();

  const strengthVal =
    rawStrength && rawStrength.toLowerCase() !== "standard"
      ? rawStrength
      : defaultMatch?.strength && defaultMatch.strength.toLowerCase() !== "standard"
        ? defaultMatch.strength
        : rawDosage && rawDosage.toLowerCase() !== "standard"
          ? rawDosage
          : "";

  const dosageVal =
    rawDosage && rawDosage.toLowerCase() !== "standard"
      ? rawDosage
      : defaultMatch?.dosage && defaultMatch.dosage.toLowerCase() !== "standard"
        ? defaultMatch.dosage
        : "";

  const freqVal = raw.freq || raw.frequency || "1-0-1";
  const timingVal: string =
    raw.timing ||
    defaultMatch?.timing ||
    (raw.instructions && String(raw.instructions).toLowerCase().includes("before")
      ? "Before Food"
      : "After Food");
  let specInst = raw.specificInstructions ?? raw.instructions ?? defaultMatch?.specificInstructions ?? "";
  if (specInst === "After Food" || specInst === "Before Food") {
    specInst = "";
  }
  const custom: Record<string, string> = { ...(defaultMatch?.customFields || {}), ...(raw.customFields || {}) };
  return {
    id: raw.id || `med_${idx}_${Date.now()}`,
    name: raw.name || "",
    type: raw.type || "Tablet",
    dosage: dosageVal,
    strength: strengthVal,
    freq: freqVal,
    frequency: freqVal,
    duration: raw.duration || "5 days",
    timing: timingVal,
    specificInstructions: specInst,
    instructions: specInst,
    therapeuticCategory: raw.therapeuticCategory || "",
    baseDosePerKg: raw.baseDosePerKg || "",
    maximumDose: raw.maximumDose || "",
    drugInteractions: raw.drugInteractions || "",
    calcDosePerKg: raw.calcDosePerKg ? Number(raw.calcDosePerKg) : undefined,
    calcContentMg: raw.calcContentMg ? Number(raw.calcContentMg) : undefined,
    calcVolumeMl: raw.calcVolumeMl ? Number(raw.calcVolumeMl) : undefined,
    customFields: custom,
  };
}

export function PrescriptionsPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();

  useEffect(() => {
    if (currentSession?.role?.toLowerCase() === "receptionist") {
      alert("Access Denied: Prescriptions are restricted to the Dentist.");
      navigate({ to: "/registration" });
    }
  }, [currentSession, navigate]);

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSavingRx, setIsSavingRx] = useState(false);
  const [isSendingWa, setIsSendingWa] = useState<string | null>(null);
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);
  const [universalWaPatient, setUniversalWaPatient] = useState<Patient | null>(null);
  const [printLayoutPreset, setPrintLayoutPreset] = useState<"a4" | "a5_thermal">("a4");

  const [patientWeights, setPatientWeights] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(PATIENT_WEIGHTS_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [formularyColumns, setFormularyColumns] = useState<FormularyColumnConfig[]>(() => {
    if (typeof window === "undefined") return DEFAULT_FORMULARY_COLUMNS;
    const saved = localStorage.getItem(FORMULARY_COLUMNS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch { }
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
          types: Array.from(new Set([...(Array.isArray(parsed.types) ? parsed.types : []), ...DEFAULT_FORMULARY_DROPDOWNS.types])),
          frequencies: Array.from(new Set([...(Array.isArray(parsed.frequencies) ? parsed.frequencies : []), ...DEFAULT_FORMULARY_DROPDOWNS.frequencies])),
          durations: Array.from(new Set([...(Array.isArray(parsed.durations) ? parsed.durations : []), ...DEFAULT_FORMULARY_DROPDOWNS.durations])),
          timings: Array.from(new Set([...(Array.isArray(parsed.timings) ? parsed.timings : []), ...DEFAULT_FORMULARY_DROPDOWNS.timings])),
        };
      } catch { }
    }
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
    const saved = localStorage.getItem(MEDICINES_KEY) || localStorage.getItem(MEDICINES_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortMedicinesAlphabetically(parsed.map((m: any, i: number) => normalizeMasterMed(m, i)));
        }
      } catch { }
    }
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
    } catch {
      return "";
    }
  });

  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return getActiveEpisodeId();
  });

  const [items, setItems] = useState<any[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState("");

  const [recallPeriodPreset, setRecallPeriodPreset] = useState<string>("1 week");
  const [specificRecallDate, setSpecificRecallDate] = useState<string>("");
  const [medSearch, setMedSearch] = useState("");
  const [isMedDropdownOpen, setIsMedDropdownOpen] = useState(false);
  const [selectedMed, setSelectedMed] = useState<MedicineMasterItem | null>(null);
  const [medType, setMedType] = useState<string>("Tablet");
  const [medStrength, setMedStrength] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medFrequency, setMedFrequency] = useState("1-0-1");
  const [medDuration, setMedDuration] = useState("5 days");
  const [medTiming, setMedTiming] = useState<string>("After Food");
  const [medInstructions, setMedInstructions] = useState("");

  const [medBaseDosePerKg, setMedBaseDosePerKg] = useState<string>("");
  const [medMaximumDose, setMedMaximumDose] = useState<string>("");
  const [medDrugInteractions, setMedDrugInteractions] = useState<string>("");
  const [medSideEffects, setMedSideEffects] = useState<string>("");
  const [medCalcDosePerKg, setMedCalcDosePerKg] = useState<string>("");
  const [medCalcContentMg, setMedCalcContentMg] = useState<string>("");
  const [medCalcVolumeMl, setMedCalcVolumeMl] = useState<string>("");

  const [medCustomFields, setMedCustomFields] = useState<Record<string, string>>({});
  const [editingItemIdx, setEditingItemIdx] = useState<number | null>(null);
  const [masterSavedFeedback, setMasterSavedFeedback] = useState(false);
  const [selectedItemIndices, setSelectedItemIndices] = useState<number[]>([]);
  const [isKitModalOpen, setIsKitModalOpen] = useState(false);
  const [prescriptionKits, setPrescriptionKits] = useState(() => {
    if (typeof window === "undefined") return PRESCRIPTION_KITS;
    try {
      const saved = localStorage.getItem("clinic_custom_prescription_kits");
      return saved ? JSON.parse(saved) : PRESCRIPTION_KITS;
    } catch {
      return PRESCRIPTION_KITS;
    }
  });
  const [activeKitPreview, setActiveKitPreview] = useState<{ id: string; name: string; items: any[] } | null>(null);
  const [previewSelectedItems, setPreviewSelectedItems] = useState<number[]>([]);

  const resetMedBuilder = () => {
    setMedSearch("");
    setIsMedDropdownOpen(false);
    setSelectedMed(null);
    setMedType(formularyDropdowns.types[0] || "Tablet");
    setMedStrength("");
    setMedDosage("");
    setMedFrequency(formularyDropdowns.frequencies[0] || "1-0-1");
    setMedDuration(formularyDropdowns.durations[1] || formularyDropdowns.durations[0] || "5 days");
    setMedTiming(formularyDropdowns.timings[0] || "After Food");
    setMedInstructions("");

    setMedBaseDosePerKg("");
    setMedMaximumDose("");
    setMedDrugInteractions("");
    setMedSideEffects("");
    setMedCalcDosePerKg("");
    setMedCalcContentMg("");
    setMedCalcVolumeMl("");

    setMedCustomFields({});
    setEditingItemIdx(null);
    setActiveDropdownManager(null);
  };

  const calculateTargetRecallDate = (): string => {
    if (specificRecallDate && specificRecallDate.trim()) return specificRecallDate.trim();
    if (recallPeriodPreset === "No strict recall") return "No strict recall";
    const d = new Date();
    const presetLower = (recallPeriodPreset || "").toLowerCase();
    if (presetLower.includes("3 day")) d.setDate(d.getDate() + 3);
    else if (presetLower.includes("5 day")) d.setDate(d.getDate() + 5);
    else if (presetLower.includes("1 week") || presetLower.includes("7 day")) d.setDate(d.getDate() + 7);
    else if (presetLower.includes("2 week") || presetLower.includes("14 day")) d.setDate(d.getDate() + 14);
    else if (presetLower.includes("1 month") || presetLower.includes("30 day")) d.setMonth(d.getMonth() + 1);
    else if (presetLower.includes("3 month")) d.setMonth(d.getMonth() + 3);
    else if (presetLower.includes("6 month")) d.setMonth(d.getMonth() + 6);
    else d.setDate(d.getDate() + 7);
    return getClinicLocalDate(d);
  };

  const loadExistingPrescriptionIntoForm = (rx: PrescriptionRecord) => {
    setEditingPrescriptionId(rx.id);
    setSelectedPatientId(rx.patientId);
    setActivePatientId(rx.patientId);

    setCurrentEpisodeId(rx.episodeId || null);
    if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(rx.episodeId || null);

    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", rx.patientId);
    }
    setItems(rx.items || []);
    setSelectedItemIndices([]);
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
    setIsModalOpen(true);
  };

  const openNewPrescription = (patIdToUse?: string, currentRxs = prescriptions) => {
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
      let activeEp = patEps.find(e => e.status === "Active");

      if (!activeEp && patEps.length > 0) {
        activeEp = [...patEps].sort((a, b) => new Date(a?.startDate || 0).getTime() - new Date(b?.startDate || 0).getTime())[0];
      }

      if (!activeEp) {
        const patObj = patients.find(p => String(p.id) === String(pId));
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
          if (typeof upsertEpisodeToCloud === "function") {
            upsertEpisodeToCloud(new1stVisitEp);
          }
        } catch { }
        activeEp = new1stVisitEp;
      }

      if (activeEp) {
        setCurrentEpisodeId(activeEp.id);
        if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(activeEp.id);
      }

      const existingTodayId = (typeof getSameDayRecordId === "function")
        ? getSameDayRecordId(currentRxs, pId)
        : getSameDayPrescriptionIdFallback(currentRxs, pId);
      if (existingTodayId) {
        const existingRx = currentRxs.find((rx) => rx.id === existingTodayId);
        if (existingRx) {
          loadExistingPrescriptionIntoForm(existingRx);
          return;
        }
      }
    }
    setEditingPrescriptionId(null);
    setItems([]);
    setSelectedItemIndices([]);
    setSpecialInstructions("");
    setRecallPeriodPreset("1 week");
    setSpecificRecallDate("");
    resetMedBuilder();
    setIsModalOpen(true);
  };

  // स्मार्ट १-क्लिक टॉगल: क्लिक केल्यास ॲड होईल, पुन्हा क्लिक केल्यास काढून टाकले जाईल (No Duplicate)
  const handleToggleKit = (kit: { id: string; name: string; items: any[] }) => {
    const kitMedNames = kit.items.map((m: any) => m.medicineName.toLowerCase());
    
    // हे किट आधीच यादीत आहे का ते तपासणे
    const isKitAlreadyApplied = kit.items.every((kItem: any) =>
      items.some((it) => it.medicineName.toLowerCase() === kItem.medicineName.toLowerCase())
    );

    if (isKitAlreadyApplied) {
      // आधीच असेल तर सर्व औषधे एकाच क्लिकवर काढून टाकणे (Deselect)
      setItems((prev) =>
        prev.filter((it) => !kitMedNames.includes(it.medicineName.toLowerCase()))
      );
    } else {
      // Kit Penicillin Allergy Check
      const hasPenAllergy = activePatientMedicalHistory.some((m: string) => /allergy|penicillin|amoxicillin/i.test(m));
      const kitHasPenicillin = kit.items.some((kItem: any) => /amoxicillin|augmentin|clavam|novamox|ampicillin/i.test(kItem.medicineName || ""));
      if (hasPenAllergy && kitHasPenicillin) {
        if (!confirm(`🚨 गंभीर ड्रग ॲलर्जी इशारा!\n\nरुग्णाला (${activePatient?.name}) Penicillin / Antibiotic Allergy आहे आणि '${kit.name}' किटमध्ये Amoxicillin/Augmentin आहे.\n\nतरीही जोडायचे असल्यास OK दाबा, अन्यथा Cancel करा.`)) {
          return;
        }
      }
      // नवीन औषधे जोडणे (आधी नसलेलीच जोडली जातील, ड्युप्लिकेट होणार नाही)
      const newItemsToAdd = kit.items.filter(
        (kItem: any) => !items.some((it) => it.medicineName.toLowerCase() === kItem.medicineName.toLowerCase())
      );
      setItems((prev) => [...prev, ...newItemsToAdd]);
    }
  };

  useEffect(() => {
    async function fetchData() {
      try {
        const cloudPts = await syncPatientsFromCloud();
        const cloudRxs = await syncPrescriptionsFromCloud();
        const cloudEps = typeof syncEpisodesFromCloud === "function" ? await syncEpisodesFromCloud() : [];
        const settingsRes = await supabase.from("clinic_settings").select("*");

        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        setPrescriptions(cloudRxs || []);
        setEpisodes(cloudEps || []);

        if (settingsRes?.data) {
          settingsRes.data.forEach((row: any) => {
            if (row.key === "formulary_columns" && Array.isArray(row.value)) {
              setFormularyColumns(row.value);
              localStorage.setItem(FORMULARY_COLUMNS_KEY, JSON.stringify(row.value));
            }
            if (row.key === "formulary_dropdowns" && row.value && typeof row.value === "object") {
              const mergedDropdowns: FormularyDropdownsConfig = {
                types: Array.from(new Set([...(Array.isArray(row.value.types) ? row.value.types : []), ...DEFAULT_FORMULARY_DROPDOWNS.types])),
                frequencies: Array.from(new Set([...(Array.isArray(row.value.frequencies) ? row.value.frequencies : []), ...DEFAULT_FORMULARY_DROPDOWNS.frequencies])),
                durations: Array.from(new Set([...(Array.isArray(row.value.durations) ? row.value.durations : []), ...DEFAULT_FORMULARY_DROPDOWNS.durations])),
                timings: Array.from(new Set([...(Array.isArray(row.value.timings) ? row.value.timings : []), ...DEFAULT_FORMULARY_DROPDOWNS.timings])),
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

  useEffect(() => {
    if (!loading && typeof window !== "undefined") {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        setCurrentEpisodeId(getActiveEpisodeId());
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_prescription");
      const directEditId = localStorage.getItem("clinic_direct_edit_prescription_id");

      if (directEditId) {
        localStorage.removeItem("clinic_direct_edit_prescription_id");
        const matchRx = prescriptions.find((rx) => String(rx.id) === String(directEditId));
        if (matchRx) {
          loadExistingPrescriptionIntoForm(matchRx);
        } else {
          openNewPrescription(lockedId || "", prescriptions);
        }
      } else if (autoOpen === "true") {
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

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));
  const activePatientWeight = activePatient
    ? (activePatient as any).weight || patientWeights[activePatient.id] || ""
    : "";

  // रुग्णाच्या वैद्यकीय इतिहासावरून लाईव्ह क्लिनिकल अलर्ट्स तयार करणे
  const activePatientMedicalHistory = useMemo(() => {
    if (!activePatient) return [];
    const mHist = (activePatient as any).medicalHistory;
    if (Array.isArray(mHist)) return mHist;
    if (typeof mHist === "string") {
      return mHist.replace(/[\[\]"']/g, "").split(/[,;]+/).map((s: string) => s.trim()).filter(Boolean);
    }
    return [];
  }, [activePatient]);

  // 🌟 पेशंट हिस्ट्रीतील 'Medications Currently Taking' शोधणे
  const patientCurrentMedications = useMemo(() => {
    if (!activePatient) return "";
    try {
      const rawRecs = localStorage.getItem("clinic_clinical_records_data");
      if (rawRecs) {
        const parsed = JSON.parse(rawRecs);
        if (Array.isArray(parsed)) {
          const matched = parsed.filter((r: any) => String(r.patientId) === String(activePatient.id));
          if (matched.length > 0) {
            matched.sort((a: any, b: any) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime());
            return matched[0].medications || "";
          }
        }
      }
    } catch {}
    return (activePatient as any).medications || "";
  }, [activePatient]);

  const activeRxAlerts = useMemo(() => {
    const alerts: { category: string; alert: string; color: string }[] = [];

    // Combine Patient History & Current Medications for a Unified Safety Check
    const currentMedsLower = patientCurrentMedications.toLowerCase();
    const medHistoryLower = activePatientMedicalHistory.join(" ").toLowerCase();
    const combinedPatientProfile = `${currentMedsLower} ${medHistoryLower}`;

    const builderMedLower = `${selectedMed?.name || medSearch || ""} ${selectedMed?.strength || medStrength || ""}`.trim().toLowerCase();
    const prescribedNames = [
      ...items.map((it) => `${it.medicineName || ""} ${it.strength || ""}`.toLowerCase()),
      ...(builderMedLower ? [builderMedLower] : []),
    ];

    // 🌟 Identify Prescribed Drug Classes from Master Formulary (Name + Composition)
    const hasPenicillin = prescribedNames.some(n => n.includes("amoxicillin") || n.includes("amoxclav") || n.includes("velclav") || n.includes("augmentin") || n.includes("clavam") || n.includes("novamox") || n.includes("ampicillin") || n.includes("moxikind"));
    const hasMetronidazole = prescribedNames.some(n => n.includes("metronidazole") || n.includes("flagyl") || n.includes("metrogyl") || n.includes("ornidazole"));
    const hasNSAID = prescribedNames.some(n => n.includes("zerodol") || n.includes("brufen") || n.includes("combiflam") || n.includes("ibugesic") || n.includes("ibuprofen") || n.includes("aceclofenac") || n.includes("diclofenac") || n.includes("ketorolac") || n.includes("mefenamic") || n.includes("meftagesic") || n.includes("meftal") || n.includes("piroxicam") || n.includes("dolonex") || n.includes("chymoral-ap") || n.includes("chymoral plus"));
    const hasParacetamol = prescribedNames.some(n => n.includes("paracetamol") || n.includes("dolo") || n.includes("calpol") || n.includes("crocin"));
    const hasCephalosporin = prescribedNames.some(n => n.includes("cefixime") || n.includes("zifi") || n.includes("cefig") || n.includes("taxim"));
    const hasPPI = prescribedNames.some(n => n.includes("pantoprazole") || n.includes("pan") || n.includes("omeprazole") || n.includes("omee") || n.includes("rabeprazole") || n.includes("grab") || n.includes("rantac"));
    const hasAntihistamine = prescribedNames.some(n => n.includes("cetirizine") || n.includes("cetzine") || n.includes("levocet") || n.includes("alerid"));
    const hasMuscleRelaxant = prescribedNames.some(n => n.includes("thiocolchicoside") || n.includes("chlorzoxazone") || n.includes("tolperisone") || n.includes("tolyb"));
    const hasMacrolide = prescribedNames.some(n => n.includes("azithromycin") || n.includes("erythromycin") || n.includes("clarithromycin"));
    const hasFluoroquinolone = prescribedNames.some(n => n.includes("ciprofloxacin") || n.includes("ofloxacin") || n.includes("levofloxacin"));

    // 🚨 1. DRUG ALLERGY & CONTRAINDICATIONS
    if (combinedPatientProfile.includes("allergy") || combinedPatientProfile.includes("penicillin")) {
      if (hasPenicillin || hasCephalosporin) {
        alerts.push({
          category: "⚠️ DRUG ALLERGY (ANAPHYLAXIS RISK)",
          alert: "Patient has Penicillin/Antibiotic allergy! Strictly avoid Amoxicillin/Ampicillin. Cephalosporins (Zifi) have 10% cross-reactivity risk.",
          color: "bg-red-600 text-white border-red-800 animate-pulse font-black shadow-md",
        });
      }
    }
    if (combinedPatientProfile.includes("asthma") || combinedPatientProfile.includes("copd")) {
      if (hasNSAID) {
        alerts.push({
          category: "Asthma / Bronchospasm Risk",
          alert: "NSAIDs (Ibuprofen, Aceclofenac) may trigger severe bronchospasm in asthmatics (Samter's Triad). Paracetamol is safer.",
          color: "bg-cyan-100 text-cyan-950 border-cyan-400 font-bold",
        });
      }
    }
    if (combinedPatientProfile.includes("pregnancy")) {
      if (hasNSAID || hasMetronidazole || hasFluoroquinolone) {
        alerts.push({
          category: "Pregnancy Contraindication",
          alert: "NSAIDs (especially 3rd trimester), Metronidazole (1st trimester), and Fluoroquinolones are strictly contraindicated/high risk. Stick to Amoxicillin & Paracetamol.",
          color: "bg-purple-100 text-purple-950 border-purple-400 font-bold",
        });
      }
    }

    // 🚨 2. PENICILLINS (Amoxicillin / Clavam)
    if (hasPenicillin) {
      if (combinedPatientProfile.includes("methotrexate")) {
        alerts.push({
          category: "🚨 TOXICITY WARNING",
          alert: "Amoxicillin + Methotrexate: Penicillins decrease methotrexate renal clearance, increasing risk of fatal methotrexate toxicity.",
          color: "bg-red-600 text-white border-red-800 font-black",
        });
      }
      if (combinedPatientProfile.includes("allopurinol")) {
        alerts.push({
          category: "Adverse Effect Risk",
          alert: "Amoxicillin + Allopurinol: Significantly increases the incidence of maculopapular skin rashes.",
          color: "bg-amber-100 text-amber-950 border-amber-400 font-bold",
        });
      }
      if (combinedPatientProfile.includes("contraceptive") || combinedPatientProfile.includes("pill")) {
        alerts.push({
          category: "Efficacy Warning",
          alert: "Broad-spectrum antibiotics may reduce the efficacy of oral contraceptives. Advise backup contraception.",
          color: "bg-yellow-50 text-yellow-900 border-yellow-400 font-bold",
        });
      }
    }

    // 🚨 3. METRONIDAZOLE (Flagyl)
    if (hasMetronidazole) {
      if (combinedPatientProfile.includes("alcohol") || combinedPatientProfile.includes("disulfiram")) {
        alerts.push({
          category: "🚨 SEVERE INTERACTION",
          alert: "Metronidazole + Alcohol: High risk of Disulfiram-like reaction (severe flushing, nausea, tachycardia). Strictly avoid alcohol for 48 hrs post-treatment.",
          color: "bg-red-600 text-white border-red-800 animate-pulse font-black shadow-md",
        });
      }
      if (combinedPatientProfile.includes("warfarin") || combinedPatientProfile.includes("acitrom")) {
        alerts.push({
          category: "🚨 SEVERE BLEEDING RISK",
          alert: "Metronidazole + Warfarin: Potentiates anticoagulant effect. Drastically increases INR and bleeding risk!",
          color: "bg-red-600 text-white border-red-800 font-black",
        });
      }
      if (combinedPatientProfile.includes("lithium")) {
        alerts.push({
          category: "Toxicity Warning",
          alert: "Metronidazole may increase serum lithium levels leading to lithium toxicity (renal impairment).",
          color: "bg-amber-100 text-amber-950 border-amber-400 font-bold",
        });
      }
    }

    // 🚨 4. NSAIDs (Zerodol, Brufen, Combiflam, Diclofenac)
    if (hasNSAID) {
      // Blood Thinners / Anticoagulants
      if (combinedPatientProfile.includes("aspirin") || combinedPatientProfile.includes("ecosprin") || combinedPatientProfile.includes("warfarin") || combinedPatientProfile.includes("clopidogrel") || combinedPatientProfile.includes("blood thinner") || combinedPatientProfile.includes("anti-platelet") || combinedPatientProfile.includes("acitrom")) {
        alerts.push({
          category: "🚨 G.I. BLEED & ULCER RISK",
          alert: "NSAIDs + Blood Thinners: Dual antiplatelet/anticoagulant effect. Extremely high risk of gastric ulceration and severe post-op bleeding!",
          color: "bg-rose-600 text-white border-rose-800 font-black",
        });
      }
      // Anti-hypertensives (ACEi, ARBs, Diuretics)
      if (combinedPatientProfile.includes("telmisartan") || combinedPatientProfile.includes("enalapril") || combinedPatientProfile.includes("ramipril") || combinedPatientProfile.includes("losartan") || combinedPatientProfile.includes("hypertension") || combinedPatientProfile.includes("bp ") || combinedPatientProfile.includes("furosemide") || combinedPatientProfile.includes("lasix")) {
        alerts.push({
          category: "⚠️ RENAL & BP ALERT",
          alert: "NSAIDs + BP Meds (ACEi/ARBs/Diuretics): NSAIDs antagonize blood pressure control and increase the risk of acute renal failure.",
          color: "bg-amber-100 text-amber-950 border-amber-400 font-bold",
        });
      }
      // Antidepressants (SSRIs)
      if (combinedPatientProfile.includes("escitalopram") || combinedPatientProfile.includes("sertraline") || combinedPatientProfile.includes("fluoxetine") || combinedPatientProfile.includes("ssri")) {
        alerts.push({
          category: "⚠️ GI BLEEDING RISK",
          alert: "NSAIDs + SSRI Antidepressants: Co-administration significantly increases the risk of upper gastrointestinal bleeding.",
          color: "bg-amber-100 text-amber-950 border-amber-400 font-bold",
        });
      }
      // Corticosteroids
      if (combinedPatientProfile.includes("prednisolone") || combinedPatientProfile.includes("dexona") || combinedPatientProfile.includes("steroid")) {
        alerts.push({
          category: "⚠️ PEPTIC ULCER RISK",
          alert: "NSAIDs + Corticosteroids: Synergistic gastrointestinal toxicity. Requires PPI cover (Pantoprazole).",
          color: "bg-orange-100 text-orange-950 border-orange-400 font-bold",
        });
      }
      // Methotrexate & Lithium
      if (combinedPatientProfile.includes("methotrexate") || combinedPatientProfile.includes("lithium")) {
        alerts.push({
          category: "🚨 FATAL TOXICITY WARNING",
          alert: "NSAIDs decrease the renal excretion of Lithium & Methotrexate, rapidly leading to severe systemic toxicity.",
          color: "bg-red-600 text-white border-red-800 font-black",
        });
      }
    }

    // 🚨 5. CEPHALOSPORINS (Cefixime / Zifi)
    if (hasCephalosporin) {
      if (combinedPatientProfile.includes("carbamazepine") || combinedPatientProfile.includes("tegretol")) {
        alerts.push({
          category: "Interaction Alert",
          alert: "Cefixime may elevate carbamazepine levels. Monitor for neurological side effects.",
          color: "bg-blue-50 text-blue-900 border-blue-300 font-bold",
        });
      }
    }

    // 🚨 6. MUSCLE RELAXANTS & ANTIHISTAMINES (CNS Depressants)
    if (hasMuscleRelaxant || hasAntihistamine) {
      if (combinedPatientProfile.includes("alprazolam") || combinedPatientProfile.includes("diazepam") || combinedPatientProfile.includes("clonazepam") || combinedPatientProfile.includes("sedative") || combinedPatientProfile.includes("alcohol") || combinedPatientProfile.includes("sleeping pill")) {
        alerts.push({
          category: "🚨 RESPIRATORY DEPRESSION RISK",
          alert: `${hasMuscleRelaxant ? "Muscle Relaxants" : "Antihistamines"} + CNS Depressants (Sedatives/Alcohol): Severe additive sedation, drowsiness, and risk of respiratory depression.`,
          color: "bg-rose-600 text-white border-rose-800 font-black",
        });
      }
    }

    // 🚨 7. PROTON PUMP INHIBITORS (Pantoprazole)
    if (hasPPI) {
      if (combinedPatientProfile.includes("ketoconazole") || combinedPatientProfile.includes("itraconazole")) {
        alerts.push({
          category: "Absorption Failure",
          alert: "PPIs (Pantoprazole) severely reduce gastric acidity, preventing the absorption of oral Ketoconazole/Itraconazole.",
          color: "bg-slate-100 text-slate-800 border-slate-400 font-bold",
        });
      }
    }

    // 🚨 8. MACROLIDES & FLUOROQUINOLONES
    if (hasMacrolide) {
      if (combinedPatientProfile.includes("atorvastatin") || combinedPatientProfile.includes("rosuvastatin") || combinedPatientProfile.includes("statin")) {
        alerts.push({
          category: "🚨 MUSCLE TOXICITY (RHABDOMYOLYSIS)",
          alert: "Macrolides (Azithromycin/Erythromycin) + Statins: High risk of severe muscle breakdown (Rhabdomyolysis). Temporarily stop statin.",
          color: "bg-red-600 text-white border-red-800 font-black",
        });
      }
    }
    if (hasFluoroquinolone) {
      if (combinedPatientProfile.includes("antacid") || combinedPatientProfile.includes("calcium") || combinedPatientProfile.includes("iron") || combinedPatientProfile.includes("digene") || combinedPatientProfile.includes("gelusil") || combinedPatientProfile.includes("sucralfate")) {
        alerts.push({
          category: "⚠️ ABSORPTION FAILURE",
          alert: "Antibiotic + Antacids/Calcium/Iron: Chelation severely reduces antibiotic absorption. Maintain a strict 2-hour gap!",
          color: "bg-amber-100 text-amber-950 border-amber-400 font-bold",
        });
      }
    }

    // 🚨 9. RENAL IMPAIRMENT + NSAIDs (NEPHROTOXICITY)
    if (hasNSAID && (combinedPatientProfile.includes("kidney") || combinedPatientProfile.includes("renal") || combinedPatientProfile.includes("ckd") || combinedPatientProfile.includes("dialysis"))) {
      alerts.push({
        category: "🚨 RENAL / KIDNEY CONTRAINDICATION",
        alert: "NSAIDs (Aceclofenac, Ibuprofen, Diclofenac, Mefenamic) are nephrotoxic in kidney patients. Strictly prefer plain Paracetamol.",
        color: "bg-red-600 text-white border-red-800 font-black",
      });
    }

    // 🚨 10. HEPATIC / LIVER DISEASE + PARACETAMOL / NSAIDs
    if ((hasParacetamol || hasNSAID) && (combinedPatientProfile.includes("liver") || combinedPatientProfile.includes("hepatitis") || combinedPatientProfile.includes("cirrhosis") || combinedPatientProfile.includes("jaundice"))) {
      alerts.push({
        category: "⚠️ HEPATIC / LIVER CAUTION",
        alert: "Liver disease detected: Limit Paracetamol to max 2g/day and avoid hepatotoxic NSAIDs. Monitor liver function.",
        color: "bg-amber-100 text-amber-950 border-amber-500 font-bold",
      });
    }

    // 🚨 11. PEDIATRIC SALICYLATE GEL (REYE'S SYNDROME RISK < 16 YRS)
    const ptAgeVal = Number(activePatient?.age);
    const hasSalicylate = prescribedNames.some(n => n.includes("anabel") || n.includes("choline salicylate") || n.includes("dologel-ct") || n.includes("aspirin"));
    if (!isNaN(ptAgeVal) && ptAgeVal > 0 && ptAgeVal < 16 && hasSalicylate) {
      alerts.push({
        category: "🚨 PEDIATRIC REYE'S SYNDROME RISK",
        alert: `Child age ${ptAgeVal} yrs: Choline Salicylate gels (Anabel / Dologel-CT) are contraindicated under 16 years due to Reye's Syndrome risk.`,
        color: "bg-red-600 text-white border-red-800 animate-pulse font-black",
      });
    }

    return alerts;
  }, [activePatientMedicalHistory, patientCurrentMedications, items, selectedMed, medSearch, activePatient]);

  const handleAutoCalculateDoseLegacy = (baseDoseString: string, weightKg: string | number) => {
    const wt = Number(weightKg);
    if (!wt || isNaN(wt)) {
      alert("Please ensure patient has a valid weight registered to auto-calculate dosing.");
      return;
    }

    const match = baseDoseString.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*mg\/kg/i) || baseDoseString.match(/(\d+(?:\.\d+)?)\s*mg\/kg/i);
    if (!match) {
      alert("Cannot parse numeric dose per kg from standard instructions.");
      return;
    }

    let targetMgPerKg = 0;
    if (match[2]) {
      targetMgPerKg = (Number(match[1]) + Number(match[2])) / 2;
    } else {
      targetMgPerKg = Number(match[1]);
    }

    const totalDailyDose = Math.round(targetMgPerKg * wt);

    let dosesPerDay = 2; // Assume BD fallback
    if (medFrequency.includes("1-1-1") || medFrequency.toLowerCase().includes("tid")) dosesPerDay = 3;
    if (medFrequency.includes("1-1-1-1") || medFrequency.toLowerCase().includes("qid")) dosesPerDay = 4;
    if (medFrequency === "1-0-0" || medFrequency === "0-0-1" || medFrequency === "0-1-0" || medFrequency.toLowerCase().includes("od")) dosesPerDay = 1;

    const singleDose = Math.round(totalDailyDose / dosesPerDay);
    setMedDosage(`${singleDose} mg`);
  };

  const handleSaveCurrentMedToMasterFormulary = async () => {
    const medNameClean = (selectedMed ? selectedMed.name : medSearch).trim();
    if (!medNameClean) {
      alert("Please select or enter a medicine name first.");
      return;
    }
    const cleanStrengthToSave = medStrength.trim() || (selectedMed?.strength && selectedMed.strength !== "Standard" ? selectedMed.strength : "");
    const updatedMedObj: MedicineMasterItem = {
      id: selectedMed?.id || `med_${Date.now()}`,
      name: medNameClean,
      type: medType || "Tablet",
      dosage: medDosage.trim() || "1 Tab",
      strength: cleanStrengthToSave,
      freq: medFrequency || "1-0-1",
      frequency: medFrequency || "1-0-1",
      duration: medDuration || "5 days",
      timing: medTiming,
      specificInstructions: medInstructions.trim(),
      instructions: medInstructions.trim(),
      therapeuticCategory: selectedMed?.therapeuticCategory || "",
      baseDosePerKg: medBaseDosePerKg.trim(),
      maximumDose: medMaximumDose.trim(),
      drugInteractions: medDrugInteractions.trim(),
      calcDosePerKg: medCalcDosePerKg ? Number(medCalcDosePerKg) : undefined,
      calcContentMg: medCalcContentMg ? Number(medCalcContentMg) : undefined,
      calcVolumeMl: medCalcVolumeMl ? Number(medCalcVolumeMl) : undefined,
      customFields: { ...medCustomFields, sideEffects: medSideEffects.trim() },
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

    const cleanItemStrength =
      medStrength.trim() ||
      (selectedMed?.strength && selectedMed.strength.toLowerCase() !== "standard" ? selectedMed.strength : "");

    const newItem: any = {
      medicineName: medName,
      type: (medType || "Tablet") as any,
      dosage: medDosage || "As directed",
      frequency: medFrequency,
      timing: medTiming,
      duration: medDuration,
      instructions: medInstructions.trim(),
      strength: cleanItemStrength,
    };

    // 🛡️ SQA RACE CONDITION FIX: Safely append medicines avoiding stale closures on rapid saves
    setItems(prev => {
      if (editingItemIdx !== null) {
        return prev.map((it, idx) => (idx === editingItemIdx ? newItem : it));
      }
      return [...prev, newItem];
    });
    resetMedBuilder();
  };

  const handleSelectMed = (med: MedicineMasterItem) => {
    recordMedicineUsage(med.name);
    // १. ड्रग ॲलर्जी गार्ड तपासणी (Name + Strength/Composition)
    const medNameLower = `${med.name} ${med.strength || ""}`.toLowerCase();
    const hasPenicillinAllergy = activePatientMedicalHistory.some(m => {
      const l = m.toLowerCase();
      return l.includes("allergy") || l.includes("penicillin") || l.includes("amoxicillin");
    });

    if (hasPenicillinAllergy && (medNameLower.includes("amoxicillin") || medNameLower.includes("amoxclav") || medNameLower.includes("velclav") || medNameLower.includes("augmentin") || medNameLower.includes("clavam") || medNameLower.includes("novamox") || medNameLower.includes("ampicillin"))) {
      alert(`🚨 गंभीर ड्रग ॲलर्जी इशारा!\n\nया रुग्णाला (${activePatient?.name}) पेनिसिलिन / अँटीबायोटिक ॲलर्जी नोंदवलेली आहे.\n'${med.name}' हे औषध देणे धोकादायक ठरू शकते. कृपया पर्यायी सुरक्षित औषध निवडा!`);
    }

    setSelectedMed(med);
    setMedSearch(med.name);
    setIsMedDropdownOpen(false);

    const resolvedContent =
      med.strength && med.strength.toLowerCase() !== "standard"
        ? med.strength
        : med.dosage && med.dosage.toLowerCase() !== "standard" && med.dosage.length > 12
          ? med.dosage
          : "";
    setMedStrength(resolvedContent);
    
    const assignedType = med.type || "Tablet";
    setMedType(assignedType);
    
    const assignedFreq = med.freq || med.frequency || "1-0-1";
    setMedFrequency(assignedFreq);
    setMedDuration(med.duration || "5 days");
    setMedTiming(med.timing || "After Food");
    setMedInstructions(med.specificInstructions ?? med.instructions ?? "");
    setMedBaseDosePerKg(med.baseDosePerKg || "");
    setMedMaximumDose(med.maximumDose || "");
    setMedDrugInteractions(med.drugInteractions || "");
    setMedSideEffects((med.customFields as any)?.["sideEffects"] || "");
    setMedCalcDosePerKg(med.calcDosePerKg ? String(med.calcDosePerKg) : "");
    setMedCalcContentMg(med.calcContentMg ? String(med.calcContentMg) : "");
    setMedCalcVolumeMl(med.calcVolumeMl ? String(med.calcVolumeMl) : "");
    setMedCustomFields({ ...(med.customFields || {}) });

    // =========================================================================
    // युनिव्हर्सल अचूक डोस इंजिन (कोणत्याही राउंडिंगशिवाय - थेट क्लिनिकल फॉर्म्युलेशन)
    // =========================================================================
    let finalAutoDosage = med.dosage || med.strength || "";
    const ptWeight = Number(activePatientWeight) || 0;
    const ptAge = Number(activePatient?.age) || 0;

    let dosesPerDay = 2; // Default BD (1-0-1)
    if (assignedFreq.includes("1-1-1") || assignedFreq.toLowerCase().includes("tid")) dosesPerDay = 3;
    else if (assignedFreq.includes("1-1-1-1") || assignedFreq.toLowerCase().includes("qid")) dosesPerDay = 4;
    else if (assignedFreq === "1-0-0" || assignedFreq === "0-0-1" || assignedFreq === "0-1-0" || assignedFreq.toLowerCase().includes("od")) dosesPerDay = 1;

    // A. माउथवॉश, जेल्स, गम पेंट्स, स्प्रे आणि टूथपेस्ट
    const existingMedInst = (med.specificInstructions ?? med.instructions ?? "").trim();
    if (assignedType === "Mouthwash" || medNameLower.includes("mouthwash") || medNameLower.includes("rinse")) {
      finalAutoDosage = ptAge < 6 ? "5 ml (Diluted)" : "10 ml (Undiluted)";
      if (!existingMedInst) setMedInstructions("10 ml गुळण्या करणे (१ मिनिट), पाण्याने लगेच धुवू नये / Do not rinse for 30 mins");
    } else if (assignedType === "Gel" || assignedType === "Paint" || assignedType === "Paste" || assignedType === "Spray") {
      finalAutoDosage = assignedType === "Spray" ? "1-2 Sprays locally" : "Apply locally";
      if (med.timing === "After Food" || !med.timing) setMedTiming("Local Application");
      if (!existingMedInst) setMedInstructions("प्रभावित हिरड्यांवर किंवा छाल्यांवर स्वच्छ बोटाने हळूवार लावावे, त्यानंतर २० मिनिटे काही खाऊ/पिऊ नये.");
    } else if (assignedType === "ToothPaste") {
      finalAutoDosage = ptAge < 6 ? "Pea-sized amount" : "1 Strip (Regular)";
      if (!existingMedInst) setMedInstructions("दिवसातून दोनदा मऊ ब्रशने २ मिनिटे घासणे, लगेच खळखळून चूळ भरू नये.");
    } 
    // B. सिरप, ड्रॉप्स आणि १२ वर्षांखालील बालके (Exact Weight-Based Dose)
    else if (ptWeight > 0 && (assignedType === "Syrup" || assignedType === "Drops" || assignedType === "Suspension" || ptAge < 12)) {
      
      // १. जर मास्टर फॉर्म्युलरीमध्ये mg/kg आणि concentration आधीच डिफाइन असेल (Per-Dose vs Per-Day + Adult Ceiling Cap)
      if (med.calcDosePerKg && med.calcDosePerKg > 0 && med.calcContentMg && med.calcVolumeMl) {
        const isPerDoseSpec = /mg\/kg\/dose/i.test(med.baseDosePerKg || "");
        let rawSingleDoseMg = isPerDoseSpec
          ? ptWeight * med.calcDosePerKg
          : (ptWeight * med.calcDosePerKg) / dosesPerDay;
        let maxSingleCapMg = 500;
        if (medNameLower.includes("cetzine") || medNameLower.includes("cetirizine")) maxSingleCapMg = 10;
        else if (medNameLower.includes("rantac") || medNameLower.includes("ranitidine")) maxSingleCapMg = 150;
        else if (medNameLower.includes("zifi") || medNameLower.includes("cefixime")) maxSingleCapMg = 200;
        else if (medNameLower.includes("meftal") || medNameLower.includes("meftagesic")) maxSingleCapMg = 250;
        else if (medNameLower.includes("ibugesic") || medNameLower.includes("ibuprofen") || medNameLower.includes("flagyl") || medNameLower.includes("metronidazole")) maxSingleCapMg = 400;
        const safeSingleDoseMg = Math.min(maxSingleCapMg, rawSingleDoseMg);
        const calculatedVolume = (safeSingleDoseMg / med.calcContentMg) * med.calcVolumeMl;
        finalAutoDosage = `${calculatedVolume.toFixed(1)} ml`;
      } 
      // २. क्लिनिकल ब्रँड-स्पेसिफिक फॉर्म्युलेशन नियम (Instagram / IAP Standards)
      else {
        // Amoxicillin Plain (35 mg/kg/day TID, capped at 500mg/dose)
        if (medNameLower.includes("novamox") || (medNameLower.includes("amoxicillin") && !medNameLower.includes("clav"))) {
          const strengthMg = medNameLower.includes("250") ? 250 : 125;
          const singleDoseMg = Math.min(500, (ptWeight * 35) / 3);
          const exactMl = (singleDoseMg / strengthMg) * 5;
          finalAutoDosage = `${exactMl.toFixed(1)} ml`;
        }
        // Amoxicillin + Clav (Clavam / Augmentin - 30 mg/kg/day, capped at 500mg/dose)
        else if (medNameLower.includes("clavam") || medNameLower.includes("augmentin") || medNameLower.includes("moxikind")) {
          const strengthMg = medNameLower.includes("forte") ? 400 : 200;
          const singleDoseMg = Math.min(500, (ptWeight * 30) / dosesPerDay);
          const exactMl = (singleDoseMg / strengthMg) * 5;
          finalAutoDosage = `${exactMl.toFixed(1)} ml`;
        }
        // Paracetamol (15 mg/kg/dose, strictly capped at 500mg/dose)
        else if (medNameLower.includes("calpol") || medNameLower.includes("crocin") || medNameLower.includes("paracetamol") || medNameLower.includes("dolo")) {
          const singleDoseMg = Math.min(500, ptWeight * 15);
          if (assignedType === "Drops" || medNameLower.includes("drops")) {
            const exactMl = singleDoseMg / 100;
            finalAutoDosage = `${exactMl.toFixed(1)} ml`;
          } else {
            const strengthMg = medNameLower.includes("250") ? 250 : 120;
            const exactMl = (singleDoseMg / strengthMg) * 5;
            finalAutoDosage = `${exactMl.toFixed(1)} ml`;
          }
        }
        // Mefenamic + PCM (8 mg/kg/dose, capped at 250mg/dose)
        else if (medNameLower.includes("meftal") || medNameLower.includes("meftagesic")) {
          const singleDoseMg = Math.min(250, ptWeight * 8);
          const strengthMg = medNameLower.includes("ds") ? 100 : 50;
          const exactMl = (singleDoseMg / strengthMg) * 5;
          finalAutoDosage = `${exactMl.toFixed(1)} ml`;
        }
        // Ibuprofen + PCM (10 mg/kg/dose, capped at 400mg/dose)
        else if (medNameLower.includes("ibugesic") || medNameLower.includes("combiflam") || medNameLower.includes("ibuprofen")) {
          const singleDoseMg = Math.min(400, ptWeight * 10);
          const exactMl = (singleDoseMg / 100) * 5;
          finalAutoDosage = `${exactMl.toFixed(1)} ml`;
        }
        // Cefixime (8 mg/kg/day BD, capped at 200mg/dose)
        else if (medNameLower.includes("zifi") || medNameLower.includes("cefixime") || medNameLower.includes("taxim-o")) {
          const singleDoseMg = Math.min(200, (ptWeight * 8) / 2);
          const strengthMg = medNameLower.includes("100") ? 100 : 50;
          const exactMl = (singleDoseMg / strengthMg) * 5;
          finalAutoDosage = `${exactMl.toFixed(1)} ml`;
        }
        // Metronidazole (25 mg/kg/day TID, capped at 400mg/dose)
        else if (medNameLower.includes("flagyl") || medNameLower.includes("metrogyl") || medNameLower.includes("metronidazole")) {
          const singleDoseMg = Math.min(400, (ptWeight * 25) / 3);
          const strengthMg = medNameLower.includes("100") ? 100 : 200;
          const exactMl = (singleDoseMg / strengthMg) * 5;
          finalAutoDosage = `${exactMl.toFixed(1)} ml`;
        }
        // Cetirizine (0.25 mg/kg/dose OD, capped at 10mg/dose)
        else if (medNameLower.includes("cetzine") || medNameLower.includes("cetirizine") || medNameLower.includes("alerid")) {
          const singleDoseMg = Math.min(10, ptWeight * 0.25);
          const exactMl = (singleDoseMg / 5) * 5;
          finalAutoDosage = `${exactMl.toFixed(1)} ml`;
        }
        // Rantac (3 mg/kg/day BD)
        else if (medNameLower.includes("rantac") || medNameLower.includes("ranitidine")) {
          const singleDoseMg = Math.min(150, (ptWeight * 3) / 2);
          const exactMl = (singleDoseMg / 75) * 5; // 75 mg / 5 ml
          finalAutoDosage = `${exactMl.toFixed(1)} ml`;
        }
        // डीफॉल्ट सिरप कॅल्क्युलेशन
        else {
          const defaultVolume = Math.min(10, ((ptWeight * 10) / 100) * 5);
          finalAutoDosage = `${defaultVolume.toFixed(1)} ml`;
        }
      }
    } 
    // C. प्रौढ रुग्णांसाठी गोळ्या व कॅप्सूल (जर dosage मध्ये मोठा फॉर्म्युला असेल तर तो Single Dose मध्ये न टाकता 1 Tab / 1 Cap ठेवणे)
    else if (assignedType === "Tablet" || assignedType === "Capsule") {
      if (
        !finalAutoDosage ||
        finalAutoDosage.toLowerCase() === "standard" ||
        finalAutoDosage === "As directed" ||
        finalAutoDosage.length > 15 ||
        finalAutoDosage.includes("+")
      ) {
        finalAutoDosage = assignedType === "Capsule" ? "1 Cap" : "1 Tab";
      }
    }

    setMedDosage(finalAutoDosage || (assignedType === "Capsule" ? "1 Cap" : "1 Tab"));
  };

  const handleEditAddedItem = (idx: number) => {
    const it: any = items[idx];
    setEditingItemIdx(idx);

    const matchedMaster = medicinesMaster.find(
      (m) => m.name.toLowerCase() === it.medicineName.toLowerCase()
    );

    setSelectedMed(matchedMaster || null);
    setMedSearch(it.medicineName);
    setMedType(it.type || matchedMaster?.type || "Tablet");
    setMedStrength(
      (it.strength && it.strength.toLowerCase() !== "standard" ? it.strength : "") ||
      (matchedMaster?.strength && matchedMaster.strength.toLowerCase() !== "standard" ? matchedMaster.strength : "")
    );
    setMedDosage(it.dosage === "As directed" ? "" : it.dosage);
    setMedFrequency(it.frequency || "1-0-1");
    setMedDuration(it.duration || "5 days");

    if (it.timing) {
      setMedTiming(it.timing);
      setMedInstructions(it.instructions || "");
    } else {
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
    }

    if (matchedMaster) {
      setMedBaseDosePerKg(matchedMaster.baseDosePerKg || "");
      setMedMaximumDose(matchedMaster.maximumDose || "");
      setMedDrugInteractions(matchedMaster.drugInteractions || "");
      setMedSideEffects((matchedMaster.customFields as any)?.["sideEffects"] || "");
      setMedCalcDosePerKg(matchedMaster.calcDosePerKg ? String(matchedMaster.calcDosePerKg) : "");
      setMedCalcContentMg(matchedMaster.calcContentMg ? String(matchedMaster.calcContentMg) : "");
      setMedCalcVolumeMl(matchedMaster.calcVolumeMl ? String(matchedMaster.calcVolumeMl) : "");
    }
    setMedCustomFields({ ...(matchedMaster?.customFields || {}) });
  };

  const handleRemoveMedicineItem = (idx: number) => {
    if (editingItemIdx === idx) resetMedBuilder();
    else if (editingItemIdx !== null && idx < editingItemIdx) setEditingItemIdx(editingItemIdx - 1);
    setSelectedItemIndices((prev) =>
      prev.filter((i) => i !== idx).map((i) => (i > idx ? i - 1 : i))
    );
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleSavePrescription = async (proceedToTreatmentPlan: boolean = false) => {
    if (isSavingRx) return;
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
    const criticalRxAlerts = activeRxAlerts.filter((a) => a.color.includes("bg-red-600") || a.color.includes("bg-rose-600"));
    if (criticalRxAlerts.length > 0) {
      const warnSummary = criticalRxAlerts.map((a) => `• ${a.category}: ${a.alert}`).join("\n");
      if (!confirm(`🚨 CRITICAL PHARMACOLOGY / ALLERGY WARNING:\n\n${warnSummary}\n\nClick Cancel to review medications, or OK to override and save.`)) {
        return;
      }
    }
    setIsSavingRx(true);
    try {

    const calculatedRecall = calculateTargetRecallDate();
    const rxId = editingPrescriptionId || `rx_${Date.now()}`;
    const d = new Date();
    const todayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const existingRxObj = prescriptions.find((r) => String(r.id) === String(editingPrescriptionId));
    const finalRxDate = existingRxObj?.date || todayIso;

    const newRx: any = {
      id: rxId,
      episodeId: currentEpisodeId || undefined,
      patientId: patId,
      patientName: pat?.name || "",
      registrationId: pat?.registrationId || "—",
      date: finalRxDate,
      items: items.map((it) => ({
        medicineName: it.medicineName,
        type: it.type || "Tablet",
        dosage: it.dosage || "—",
        frequency: it.frequency || "1-0-1",
        timing: it.timing || "After Food",
        duration: it.duration || "5 days",
        instructions: it.instructions || "",
        strength: it.strength || "",
      })),
      instructions: specialInstructions.trim(),
      nextVisit: calculatedRecall,
      recallPeriod: recallPeriodPreset,
    };

    // १. आधी स्थानिक पातळीवर १००% सुरक्षित सेव्ह करणे (Offline First Guarantee)
    let currentLocalRxs: PrescriptionRecord[] = [];
    try {
      const rawLocal = localStorage.getItem("clinic_prescriptions_data");
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) currentLocalRxs = parsed;
      }
    } catch {}

    const existingIdx = currentLocalRxs.findIndex((r) => String(r.id) === String(rxId));
    if (existingIdx >= 0) {
      currentLocalRxs[existingIdx] = newRx;
    } else {
      currentLocalRxs = [newRx, ...currentLocalRxs];
    }
    setPrescriptions(currentLocalRxs);
    localStorage.setItem("clinic_prescriptions_data", JSON.stringify(currentLocalRxs));
    localStorage.setItem("clinic_prescriptions", JSON.stringify(currentLocalRxs));

    // 🌟 PHASE 4 AUDIT FIX: Safely queue prescriptions if offline
    const rxCloudPayload = {
      id: String(newRx.id),
      episode_id: currentEpisodeId || null,
      patient_id: String(patId),
      patient_name: newRx.patientName || "",
      date: finalRxDate,
      items: newRx.items || [],
      instructions: newRx.instructions || "",
      next_visit: newRx.nextVisit || "",
    };
    try {
      const { error: supaErr } = await supabase.from("prescriptions").upsert(rxCloudPayload);
      if (supaErr) throw supaErr;
    } catch (e) {
      const qRaw = localStorage.getItem("clinic_pending_sync_queue");
      const queue = qRaw ? JSON.parse(qRaw) : [];
      queue.push({ id: `q_${Date.now()}`, table: "prescriptions", payload: rxCloudPayload, timestamp: Date.now() });
      localStorage.setItem("clinic_pending_sync_queue", JSON.stringify(queue));
    }

    setActivePatientId(patId);
    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", patId);
    }
    setIsModalOpen(false);
    } finally {
      setIsSavingRx(false);
    }
    if (proceedToTreatmentPlan) {
      if (typeof window !== "undefined") {
        localStorage.setItem("clinic_active_patient_id", patId);
        if (currentEpisodeId) {
          localStorage.setItem("clinic_active_episode_id", currentEpisodeId);
        }
        localStorage.setItem("clinic_auto_open_treatment_plan", "true");
      }
      navigate({ to: "/treatment-plan" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_active_patient_changed"));
        window.dispatchEvent(new Event("clinic_trigger_treatment_plan_modal"));
      }, 60);
    }
  };

  const handleDeletePrescription = async (prescriptionId: string) => {
    if (!confirm("Are you sure you want to delete this prescription record?")) return;
    await deletePrescriptionFromCloud(prescriptionId);
    const updatedList = await syncPrescriptionsFromCloud();
    setPrescriptions(updatedList);
  };

  
  const handleDownloadPDF = () => {
    window.print();
  };
  // ✅ १-क्लिक थेट डिजिटल प्रिस्क्रिप्शन डिस्पॅच (लाईव्ह औषधांच्या यादीसह)
  const handleSendPrescriptionWhatsApp = (rx: PrescriptionRecord) => {
    const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
    let targetPat = safePts.find(
      (p) => String(p.id) === String(rx.patientId) ||
        (rx.patientId && String(p.registrationId) === String(rx.patientId))
    );

    if (!targetPat) {
      targetPat = {
        id: rx.patientId || `pat_${Date.now()}`,
        name: rx.patientName || "Patient",
        registrationId: rx.registrationId || "—",
        mobile: "",
      } as Patient;
    }

    const medLines = Array.isArray(rx.items) && rx.items.length > 0
      ? rx.items.map((it: any, i: number) => {
          const typeStr = it.type ? `[${it.type}] ` : "";
          const doseStr = it.dosage && it.dosage !== "—" ? ` (${it.dosage})` : "";
          const freqStr = it.frequency ? ` · ${it.frequency}` : "";
          const timingStr = it.timing ? ` · ${it.timing}` : "";
          const durationStr = it.duration ? ` · ${it.duration}` : "";
          const noteStr = it.instructions ? `\n    _Note: ${it.instructions}_` : "";
          return `  ${i + 1}. *${typeStr}${it.medicineName}*${doseStr}${freqStr}${timingStr}${durationStr}${noteStr}`;
        }).join("\n")
      : "No medications listed.";

    const liveRxUrl = `https://dr-ghule-dental-care.vercel.app/view-rx/${rx.id}`;
    const adviceText = rx.instructions ? `\n\n💡 *General Advice:* ${rx.instructions}` : "";
    const recallText = rx.nextVisit ? `\n🗓️ *Next Review / Recall:* ${rx.nextVisit}` : "";
    const downloadPdfText = `\n\n📄 *अधिकृत डिजिटल प्रिस्क्रिप्शन (Rx) व A4 PDF डाउनलोड करा:*\n${liveRxUrl}`;
    const fullPrescriptionDetails = `${medLines}${adviceText}${recallText}${downloadPdfText}`;

    setActivePatientId(targetPat.id);
    try {
      localStorage.setItem("clinic_active_patient_id", targetPat.id);
    } catch { }

    directLaunchClinicWhatsApp(targetPat, "prescription_rx", {
      prescriptionDetails: fullPrescriptionDetails,
    });

    if (rx.id) {
      recordWhatsAppDispatch(`rx_${rx.id}`);
    }
  };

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

  // 🌟 Medicine Usage Count Tracking (Frequently used come on top)
  const [medUsageCounts, setMedUsageCounts] = useState<Record<string, number>>(() => {
    try {
      const s = localStorage.getItem("clinic_medicine_usage_counts");
      return s ? JSON.parse(s) : {};
    } catch {
      return {};
    }
  });

  const recordMedicineUsage = (medName: string) => {
    const key = medName.trim().toLowerCase();
    const updated = { ...medUsageCounts, [key]: (medUsageCounts[key] || 0) + 1 };
    setMedUsageCounts(updated);
    try {
      localStorage.setItem("clinic_medicine_usage_counts", JSON.stringify(updated));
    } catch {}
  };

  // 🌟 Exhaustive Search Engine: Search by Name, Content/Strength, Type, or Category
  const filteredMedicines = useMemo(() => {
    const term = medSearch.toLowerCase().trim();
    const matched = medicinesMaster.filter((m) => {
      if (!term) return true;
      const name = (m.name || "").toLowerCase();
      const strength = (m.strength || m.dosage || "").toLowerCase();
      const type = (m.type || "").toLowerCase();
      const category = (m.therapeuticCategory || "").toLowerCase();
      return name.includes(term) || strength.includes(term) || type.includes(term) || category.includes(term);
    });

    // Sort by click/usage count (most used on top), then alphabetical
    return matched.sort((a, b) => {
      const countA = medUsageCounts[a.name.trim().toLowerCase()] || 0;
      const countB = medUsageCounts[b.name.trim().toLowerCase()] || 0;
      if (countB !== countA) return countB - countA;
      return (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" });
    });
  }, [medicinesMaster, medSearch, medUsageCounts]);

  const visibleReferenceColumns = formularyColumns.filter((col) => col.showInRxReference);

  // Filter out empty prescriptions & sort strictly by Date (Newest first) and Episode
  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();
  const validPrescriptions = useMemo(() => {
    return prescriptions
      .filter((rx) => {
        const hasItems = Array.isArray(rx.items) && rx.items.length > 0;
        const hasAdvice = Boolean(rx.instructions && rx.instructions.trim().length > 0);
        // रिकामी प्रिस्क्रिप्शन लेजरमध्ये दिसणार नाही
        return hasItems || hasAdvice;
      })
      .sort((a, b) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime());
  }, [prescriptions]);

  const filteredPrescriptions = validPrescriptions.filter((rx) => {
    if (!safeSearchTerm) return true;
    const pat = patients.find((p) => String(p.id) === String(rx.patientId));
    const patName = pat?.name || rx.patientName || "";
    const regId = pat?.registrationId || rx.registrationId || "";
    const epId = rx.episodeId || "";
    const medsText = rx.items?.map((i) => i.medicineName).join(" ").toLowerCase() || "";
    return (
      patName.toLowerCase().includes(safeSearchTerm) ||
      regId.toLowerCase().includes(safeSearchTerm) ||
      (rx.date || "").includes(safeSearchTerm) ||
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
  const activeEp = episodes.find(e => e.id === currentEpisodeId);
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
          <table className="w-full text-left text-xs mobile-card-table">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-3.5 py-3.5 w-12 text-center">#</th>
                <th className="px-5 py-3.5 min-w-[220px]">Patient Profile</th>
                <th className="px-4 py-3.5">Medicines Prescribed</th>
                <th className="px-4 py-3.5">Recall / Review</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                    Syncing prescriptions from cloud...
                  </td>
                </tr>
              ) : filteredPrescriptions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                    No valid prescriptions recorded yet. Click &quot;+ Create New Prescription&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPrescriptions.map((rx, idx) => {
                  const pat = patients.find((p) => String(p.id) === String(rx.patientId));
                  const matchedEpisode = episodes.find((e) => e.id === rx.episodeId);
                  return (
                    <tr key={rx.id} className="hover:bg-slate-50/80 transition-colors">
                      <td data-label="#" className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">
                        {idx + 1}
                      </td>
                      <td data-label="Patient Profile" className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <div className="font-extrabold text-slate-900 text-sm leading-tight">
                            {pat?.name || rx.patientName || "Unknown Patient"}
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium">
                            {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                            {(pat as any)?.weight ? ` · ${(pat as any).weight} kg` : ""}
                          </div>
                          {pat?.mobile && (
                            <div className="text-[10px] font-mono text-slate-600 flex items-center gap-1 font-semibold">
                              <Phone className="size-3 text-slate-400" />
                              {pat.mobile}
                            </div>
                          )}
                          <div className="pt-0.5">
                            <span className="inline-block bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded-md border border-blue-100 text-[10px] font-mono">
                              ID: {pat?.registrationId || rx.registrationId || "—"}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 font-semibold pt-0.5">
                            📅 Date of Prescription: <span className="text-slate-900 font-bold">{rx.date}</span>
                          </div>
                          {matchedEpisode ? (
                            <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[170px] truncate" title={matchedEpisode.chiefComplaint}>
                              Case: {matchedEpisode.chiefComplaint}
                            </div>
                          ) : rx.episodeId ? (
                            <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[170px] truncate">
                              Case: {rx.episodeId.startsWith("ep_") || rx.episodeId.includes("-") ? "1st Visit - Consultation" : rx.episodeId}
                            </div>
                          ) : null}
                          {/* WhatsApp Sent Badge */}
                          {(() => {
                            const waTime = getWhatsAppDispatchTime(`rx_${rx.id}`);
                            if (waTime) {
                              return (
                                <div className="flex items-center gap-1 text-[9px] font-sans font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded mt-1 w-fit shadow-2xs">
                                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  <span>WA Sent: {waTime}</span>
                                </div>
                              );
                            }
                            return null;
                          })()}
                        </div>
                      </td>
                      <td data-label="Medicines" className="px-4 py-3.5 text-slate-800 font-medium max-w-xs">
                        <div className="truncate font-semibold text-slate-900" title={rx.items?.map((i) => i.medicineName).join(", ") || "—"}>
                          {rx.items?.map((i) => i.medicineName).join(", ") || "—"}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {rx.items?.length || 0} medicine(s) prescribed
                        </span>
                      </td>
                      <td data-label="Recall" className="px-4 py-3.5 font-mono font-bold text-indigo-700">
                        {rx.nextVisit || (rx as any).recallPeriod || "No strict recall"}
                      </td>
                      <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => setViewingRx(rx)}
                          onEdit={() => loadExistingPrescriptionIntoForm(rx)}
                          onPrint={() => {
                            setViewingRx(rx);
                            setTimeout(() => window.print(), 200);
                          }}
                          onShare={() => {
                            handleSendPrescriptionWhatsApp(rx);
                          }}
                          onDelete={() => handleDeletePrescription(rx.id)}
                          viewTitle="View / Print Rx Slip"
                          editTitle="Edit Prescription"
                          printTitle="Print Rx"
                          shareTitle="Send Prescription via WhatsApp"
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

      {/* 4. CREATE / EDIT PRESCRIPTION MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-5xl rounded-2xl bg-card p-6 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-5 text-xs font-sans">

            {/* Phase 3 Time Machine Banner */}
            {isHistoricalReadOnly && (
              <div className="bg-amber-100 border-b border-amber-200 px-4 py-2.5 flex items-center justify-center gap-2 text-amber-900 shadow-inner rounded-xl shrink-0 -mx-2 -mt-2 mb-2">
                <Clock className="size-4 shrink-0" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  Time Machine Mode: You are viewing a historical or closed episode. This prescription is locked (Read-Only) to prevent overwriting past data.
                </span>
              </div>
            )}

            {/* COMPACT SLEEK HEADER */}
            <div className="flex items-center justify-between border-b border-border pb-2 shrink-0">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Pill className="size-3.5" />
                </div>
                <h2 className="text-xs sm:text-sm font-extrabold text-foreground">
                  {editingPrescriptionId ? "Edit Prescription" : "New Prescription"}
                </h2>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="text-muted-foreground hover:text-foreground cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className={`space-y-3 ${isHistoricalReadOnly ? "pointer-events-none opacity-90" : ""}`}>
              {/* 🌟 PERFECTLY DISTRIBUTED 3-SECTION STRIP (PATIENT, CHANGE PATIENT, EPISODE) */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-2.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center shadow-2xs text-xs">
                {/* 1. Patient Details (4.5 Cols) */}
                <div className="md:col-span-5 flex items-center gap-2 min-w-0 bg-white p-2 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="text-[10px] font-black uppercase text-slate-500 shrink-0">Patient:</span>
                  {activePatient ? (
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className="font-extrabold text-slate-900 text-xs truncate">{activePatient.name}</span>
                      <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200 shrink-0">
                        {activePatient.registrationId}
                      </span>
                      <span className="text-slate-600 font-semibold text-[11px] shrink-0">
                        ({activePatient.age}y · {activePatient.gender}{activePatientWeight ? ` · ${activePatientWeight}kg` : ""})
                      </span>
                    </div>
                  ) : (
                    <span className="text-rose-600 font-bold text-xs">No patient selected</span>
                  )}
                </div>

                {/* 2. Change Patient Dropdown (3.5 Cols) */}
                <div className="md:col-span-3">
                  <select
                    value={selectedPatientId}
                    onChange={(e) => {
                      setSelectedPatientId(e.target.value);
                      setActivePatientId(e.target.value);
                      if (typeof window !== "undefined") {
                        localStorage.setItem("clinic_active_patient_id", e.target.value);
                      }
                      const patEps = episodes.filter(ep => String(ep.patientId) === String(e.target.value));
                      const activeEp = patEps.find(ep => ep.status === "Active") ||
                        patEps.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];
                      if (activeEp) {
                        setCurrentEpisodeId(activeEp.id);
                        setActiveEpisodeId(activeEp.id);
                      } else {
                        setCurrentEpisodeId(null);
                        setActiveEpisodeId(null);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs cursor-pointer truncate"
                  >
                    <option value="">-- Change Patient --</option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.registrationId})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Associated Case / Episode Dropdown (4 Cols) */}
                <div className="md:col-span-4">
                  <select
                    value={currentEpisodeId || ""}
                    onChange={(e) => {
                      setCurrentEpisodeId(e.target.value);
                      setActiveEpisodeId(e.target.value);
                    }}
                    className="w-full rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold outline-none focus:border-amber-500 text-amber-950 shadow-2xs cursor-pointer truncate"
                  >
                    {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).length === 0 && (
                      <option value="">🟢 ACTIVE: 1st Visit - Initial Consultation</option>
                    )}
                    {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).map(ep => (
                      <option key={ep.id} value={ep.id}>
                        {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {(ep.chiefComplaint || "1st Visit - Consultation")}
                      </option>
                    ))}
                    <option value="">-- Legacy File --</option>
                  </select>
                </div>
              </div>

              {/* LIVE MEDICAL ALERT & ALLERGY WARNING STRIP */}
              {activeRxAlerts.length > 0 && (
                <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-3.5 space-y-2 shadow-sm animate-in fade-in">
                  <div className="flex items-center gap-2 text-rose-900 font-black text-xs uppercase tracking-wider">
                    <span className="size-2.5 rounded-full bg-rose-600 animate-ping" />
                    <span>क्लिनिकल मेडिकल हिस्ट्री व ॲलर्जी चेतावणी (Allergy & Medical Alerts):</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeRxAlerts.map((al, idx) => (
                      <div
                        key={idx}
                        className={`px-3 py-1.5 rounded-xl border text-xs shadow-2xs flex items-center gap-1.5 ${al.color}`}
                      >
                        <strong>{al.category}:</strong>
                        <span>{al.alert}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* STREAMLINED MEDICATION BUILDER */}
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1 md:col-span-2 relative">
                    <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                      1. Search / Select Medicine (A–Z) *
                    </label>
                    <div className="relative flex items-center">
                      <Search className="size-4 absolute left-3 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search by Medicine Name or Clinical Purpose (e.g. Astringent)..."
                        value={medSearch}
                        onFocus={() => setIsMedDropdownOpen(true)}
                        onBlur={() => setTimeout(() => setIsMedDropdownOpen(false), 200)}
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
                        className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-14 py-2.5 text-xs outline-none focus:border-blue-600 font-bold shadow-2xs text-slate-900 transition-all focus:ring-2 focus:ring-blue-100"
                      />
                      {medSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMed(null);
                            setMedSearch("");
                          }}
                          title="Clear Selection"
                          className="absolute right-8 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="size-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsMedDropdownOpen(!isMedDropdownOpen)}
                        className="absolute right-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <ChevronDown className="size-4" />
                      </button>
                    </div>
                    {isMedDropdownOpen && (
                      <div className="absolute top-full left-0 z-[100] max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 space-y-1 mt-1 shadow-2xl">
                        <div className="flex items-center justify-between px-2 py-1.5 text-[10px] text-slate-500 font-bold border-b border-slate-100">
                          <span>Formulary Directory:</span>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setIsMedDropdownOpen(false);
                            }}
                            className="hover:text-slate-900 cursor-pointer font-extrabold"
                          >
                            ✕
                          </button>
                        </div>
                        {filteredMedicines.length === 0 ? (
                          <div className="p-2.5 text-xs text-slate-500 italic">
                            Custom medicine: &quot;{medSearch}&quot; (Will be saved as new)
                          </div>
                        ) : (
                          filteredMedicines.map((m) => (
                            <div
                              key={m.id}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectMed(m);
                              }}
                              className="p-2.5 hover:bg-blue-50 rounded-lg cursor-pointer flex items-center justify-between transition-colors border border-transparent hover:border-blue-100"
                            >
                              <div className="flex flex-col gap-0.5 min-w-0 flex-1 pr-2">
                                <span className="font-bold text-slate-900">{m.name}</span>
                                {(() => {
                                  const contentText =
                                    m.strength && m.strength.toLowerCase() !== "standard"
                                      ? m.strength
                                      : m.dosage && m.dosage.toLowerCase() !== "standard"
                                        ? m.dosage
                                        : "";
                                  return contentText ? (
                                    <span className="text-[10.5px] text-indigo-700 font-semibold leading-snug break-words">
                                      {contentText}
                                    </span>
                                  ) : null;
                                })()}
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                                <span className="text-[10px] font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 whitespace-nowrap">
                                  {m.type} · {m.freq || m.frequency || "1-0-1"}
                                </span>
                              </div>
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
                      </div>
                      <select
                        value={medType}
                        onChange={(e) => setMedType(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs transition-all"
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
                      <label className="block text-[10px] text-slate-600 font-bold uppercase tracking-wider mb-1">
                        Single Dose / Volume
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 1 Tab, 5 ml, Apply locally"
                        value={medDosage}
                        onChange={(e) => setMedDosage(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-slate-900 transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* 💊 DRUG CONTENT / COMPOSITION DISPLAY & EDIT BAR */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white px-3 py-2 rounded-xl border border-indigo-200/80 shadow-2xs">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-800 shrink-0">
                    Drug Content / Composition:
                  </span>
                  <input
                    type="text"
                    placeholder="औषधाचा कंटेंट / घटक (उदा. Aceclofenac 100mg + Paracetamol 325mg किंवा Lignocaine 2% Gel)..."
                    value={medStrength}
                    onChange={(e) => setMedStrength(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 outline-none placeholder:text-slate-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2 border-t border-slate-200/80 items-stretch">
                  <div className="lg:col-span-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                        Freq *
                      </label>
                    </div>
                    <select
                      value={medFrequency}
                      onChange={(e) => setMedFrequency(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-slate-900 transition-all hover:border-blue-400"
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
                  <div className="lg:col-span-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                        Duration *
                      </label>
                    </div>
                    <select
                      value={medDuration}
                      onChange={(e) => setMedDuration(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs transition-all hover:border-blue-400"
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
                  </div>
                  <div className="lg:col-span-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                        Timing *
                      </label>
                    </div>
                    <select
                      value={medTiming}
                      onChange={(e) => setMedTiming(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 shadow-2xs transition-all hover:border-blue-400"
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
                  <div className="lg:col-span-6 flex flex-col justify-between">
                    <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider mb-1">
                      Specific Instructions / कसे वापरावे
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Apply locally on gums/ulcer, warm water, do not chew..."
                      value={medInstructions}
                      onChange={(e) => setMedInstructions(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 font-medium shadow-2xs text-slate-900 transition-all hover:border-blue-400"
                    />
                  </div>
                </div>

                {/* 🌟 1-CLICK TOPICAL GEL / PAINT / MOUTHWASH & TABLET INSTRUCTION CHIPS */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-slate-500 mr-1">
                    {medType === "Gel" || medType === "Paint" || medType === "Paste" || medType === "Spray"
                      ? "⚡ Local Gel / Paint Instructions:"
                      : medType === "Mouthwash"
                        ? "⚡ Mouthwash Instructions:"
                        : medType === "ToothPaste"
                          ? "⚡ Toothpaste Instructions:"
                          : "⚡ Quick Instructions:"}
                  </span>
                  {(medType === "Gel" || medType === "Paint" || medType === "Paste" || medType === "Spray"
                    ? [
                        "प्रभावित हिरड्यांवर/छाल्यांवर स्वच्छ बोटाने लावावे (२० मि. काही खाऊ/पिऊ नये)",
                        "हिरड्यांवर दिवसातून २-३ वेळा हळूवार मसाज करावा, लगेच चूळ भरू नये",
                        "जेवणापूर्वी १५ मिनिटे छाल्यांवर (Ulcer) लावावे",
                        "Apply locally on affected gums/ulcer 3-4 times daily; avoid eating for 20 mins",
                        "Massage gently onto spongy/bleeding gums twice daily; spit out excess",
                      ]
                    : medType === "Mouthwash"
                      ? [
                          "१० मि.ली. औषधाने १ मिनिट गुळण्या कराव्यात (पाणी न मिसळता), नंतर ३० मि. काही खाऊ/पिऊ नये",
                          "समप्रमाणात कोमट पाण्यात मिसळून दिवसातून २-३ वेळा गुळण्या कराव्यात",
                          "Swish 10 ml undiluted for 1 min twice daily; do not rinse or eat for 30 mins",
                        ]
                      : medType === "ToothPaste"
                        ? [
                            "मऊ ब्रशने दिवसातून दोनदा २ मिनिटे दात घासावेत, लगेच खळखळून चूळ भरू नये",
                            "संवेदनशील दातांवर बोटाने १ मिनिट लावून ठेवावे व नंतर घासावे",
                            "Brush gently twice daily for 2 mins; avoid immediate vigorous rinsing",
                          ]
                        : [
                            "जेवणानंतर कोमट पाण्यासोबत घेणे",
                            "सकाळी उपाशीपोटी जेवणाच्या ३० मिनिटे आधी घेणे",
                            "गोळी पूर्ण गिळावी, चावू किंवा फोडू नये",
                            "अँटीबायोटिकचा पूर्ण कोर्स न चुकता संपवावा",
                            "तीव्र दुखत असल्यासच घेणे (SOS)",
                          ]
                  ).map((chip) => {
                    const isSelected = medInstructions.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setMedInstructions(isSelected ? "" : chip)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                          isSelected
                            ? "bg-indigo-600 text-white border-indigo-700 shadow-2xs"
                            : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50"
                        }`}
                      >
                        {isSelected ? "✓ " : "+ "}{chip}
                      </button>
                    );
                  })}
                </div>

                {/* Concise Universal Clinical Reference HUD (Doctor Only - Not Printed) */}
                {selectedMed && (
                  <div className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50/70 via-white to-blue-50/60 p-3 shadow-2xs space-y-2 mt-2">
                    <div className="flex items-center justify-between border-b border-indigo-100/80 pb-1.5">
                      <div className="flex items-center gap-1.5">
                        <Activity className="size-3.5 text-indigo-600" />
                        <span className="text-[10px] font-black uppercase tracking-wider text-indigo-950">
                          Clinical Dosing Intelligence: {selectedMed.name}
                        </span>
                        {selectedMed.strength && (
                          <span className="text-[9px] font-mono text-slate-500 font-bold bg-white px-1.5 py-0.2 rounded border border-slate-200">
                            {selectedMed.strength}
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] font-bold text-slate-500">
                        Class: <strong className="text-slate-800">{selectedMed.therapeuticCategory || "Dental Therapeutic"}</strong>
                      </span>
                    </div>

                    {/* Highly Noticeable 4-Badge Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="p-2 rounded-lg bg-blue-50/80 border border-blue-200 shadow-2xs">
                        <span className="block text-[9px] font-bold text-blue-700 uppercase">Recommended Dose</span>
                        <strong className="text-[11px] text-blue-950 block truncate font-mono">
                          {selectedMed.baseDosePerKg || (selectedMed.calcDosePerKg ? `${selectedMed.calcDosePerKg} mg/kg/day` : "Standard Regimen")}
                        </strong>
                      </div>

                      <div className="p-2 rounded-lg bg-amber-50/80 border border-amber-200 shadow-2xs">
                        <span className="block text-[9px] font-bold text-amber-800 uppercase">Max Safe Dose</span>
                        <strong className="text-[11px] text-amber-950 block truncate font-mono">
                          {selectedMed.maximumDose || "Standard Safe Limit"}
                        </strong>
                      </div>

                      <div className="p-2 rounded-lg bg-emerald-50/80 border border-emerald-200 shadow-2xs">
                        <span className="block text-[9px] font-bold text-emerald-800 uppercase">Target Dose ({medFrequency})</span>
                        <strong className="text-[11px] text-emerald-950 block truncate font-mono">
                          {medDosage ? `Auto-Set: ${medDosage}` : "Calculated per wt/age"}
                        </strong>
                      </div>

                      <div className="p-2 rounded-lg bg-rose-50/80 border border-rose-200 shadow-2xs">
                        <span className="block text-[9px] font-bold text-rose-700 uppercase">Drug Interactions</span>
                        <strong className={`text-[10px] block truncate font-bold ${selectedMed.drugInteractions ? "text-rose-900" : "text-slate-500"}`}>
                          {selectedMed.drugInteractions || "No severe alert"}
                        </strong>
                      </div>
                    </div>

                    {(selectedMed.customFields as any)?.sideEffects && (
                      <div className="text-[9px] text-slate-500 pt-1 border-t border-indigo-100 flex items-center gap-1">
                        <span className="font-bold text-slate-700">Possible Effects:</span>
                        <span className="truncate">{(selectedMed.customFields as any)?.sideEffects}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/85">
                  <button
                    type="button"
                    onClick={handleSaveCurrentMedToMasterFormulary}
                    disabled={!selectedMed && !medSearch.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white hover:bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition cursor-pointer shadow-2xs disabled:opacity-40"
                    title="Save current details to Master Formulary"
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

              {/* 1-Click Smart Toggle Prescription Kits */}
              <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-blue-50/50 to-indigo-50/40 p-3 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-indigo-900 flex items-center gap-1.5 uppercase tracking-wider">
                    <Zap className="size-3.5 text-amber-500" />
                    1-Click Prescription Kits:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (items.length === 0) {
                        alert("आधी खालील स्लिपमध्ये हवी असलेली औषधे जोडा, मग 'Save Current Rx as Kit' करा.");
                        return;
                      }
                      const kitName = prompt("नवीन किटचे नाव टाका (उदा. Routine / RCT / Crown):");
                      if (kitName && kitName.trim()) {
                        const cleanName = kitName.trim();
                        const existingIdx = prescriptionKits.findIndex((k: any) => k.name.toLowerCase() === cleanName.toLowerCase());
                        let updatedKits: any[];
                        if (existingIdx >= 0) {
                          if (confirm(`'${cleanName}' नावाचे किट आधीच अस्तित्वात आहे. सध्याच्या स्लिपमधील औषधांनी ते अपडेट करायचे का?`)) {
                            updatedKits = prescriptionKits.map((k: any, i: number) => (i === existingIdx ? { ...k, items: [...items] } : k));
                          } else {
                            return;
                          }
                        } else {
                          const newKit = {
                            id: `kit_${Date.now()}`,
                            name: cleanName,
                            items: [...items],
                          };
                          updatedKits = [...prescriptionKits, newKit];
                        }
                        setPrescriptionKits(updatedKits);
                        localStorage.setItem("clinic_custom_prescription_kits", JSON.stringify(updatedKits));
                        alert(`'${cleanName}' किट यशस्वीरित्या सेव्ह झाले!`);
                      }
                    }}
                    className="text-[10px] font-bold text-indigo-700 bg-white border border-indigo-200 px-2.5 py-1 rounded-lg hover:bg-indigo-50 cursor-pointer shadow-2xs flex items-center gap-1"
                  >
                    <Plus className="size-3" /> Save Current Rx as Kit
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {prescriptionKits.map((kit: any) => {
                    // किटमधील सर्व औषधे यादीत आहेत का ते तपासणे (बटन हायलाईट करण्यासाठी)
                    const isApplied = kit.items.length > 0 && kit.items.every((kItem: any) =>
                      items.some((it) => it.medicineName.toLowerCase() === kItem.medicineName.toLowerCase())
                    );

                    return (
                      <div
                        key={kit.id}
                        className={`inline-flex items-center rounded-xl border transition shadow-2xs overflow-hidden ${
                          isApplied
                            ? "bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-300"
                            : "bg-white text-slate-800 border-slate-200 hover:border-indigo-300"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleKit(kit)}
                          title={isApplied ? "Click to remove these medicines from slip" : "Click to add medicines to slip"}
                          className="px-3 py-1.5 text-xs font-bold cursor-pointer flex items-center gap-1.5"
                        >
                          <span>{isApplied ? "✓ " : "+ "}{kit.name}</span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                            isApplied ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"
                          }`}>
                            {kit.items.length}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`'${kit.name}' किट कायमचे काढून टाकायचे आहे का?`)) {
                              const updated = prescriptionKits.filter((k: any) => k.id !== kit.id);
                              setPrescriptionKits(updated);
                              localStorage.setItem("clinic_custom_prescription_kits", JSON.stringify(updated));
                            }
                          }}
                          className={`px-2 py-1.5 text-xs border-l cursor-pointer ${
                            isApplied ? "border-indigo-500 hover:bg-indigo-700 text-indigo-200" : "border-slate-100 text-slate-300 hover:text-rose-600 hover:bg-rose-50"
                          }`}
                          title="Delete this kit preset"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kit Preview & Select / Deselect Modal */}
              {activeKitPreview && (
                <div className="p-3.5 bg-indigo-50/70 border-2 border-indigo-300 rounded-2xl space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-indigo-200 pb-2">
                    <span className="font-extrabold text-xs text-indigo-950 uppercase flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-indigo-600" />
                      {activeKitPreview.name} किटमधील औषधे निवडा (Select/Deselect):
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (previewSelectedItems.length === activeKitPreview.items.length) {
                            setPreviewSelectedItems([]);
                          } else {
                            setPreviewSelectedItems(activeKitPreview.items.map((_, idx) => idx));
                          }
                        }}
                        className="text-[10px] font-bold text-indigo-700 hover:underline cursor-pointer"
                      >
                        {previewSelectedItems.length === activeKitPreview.items.length ? "Deselect All" : "Select All"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveKitPreview(null)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeKitPreview.items.map((it: any, idx: number) => {
                      const isChecked = previewSelectedItems.includes(idx);
                      return (
                        <label
                          key={idx}
                          className={`p-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                            isChecked ? "bg-white border-indigo-400 shadow-2xs ring-1 ring-indigo-200" : "bg-slate-50/50 border-slate-200 opacity-60"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                if (isChecked) {
                                  setPreviewSelectedItems(previewSelectedItems.filter((i) => i !== idx));
                                } else {
                                  setPreviewSelectedItems([...previewSelectedItems, idx]);
                                }
                              }}
                              className="size-3.5 accent-indigo-600 rounded"
                            />
                            <div>
                              <span className="font-bold text-slate-900 text-xs block">{it.medicineName}</span>
                              <span className="text-[10px] text-slate-500 font-mono">{it.dosage} · {it.frequency} · {it.duration}</span>
                            </div>
                          </div>
                          <span className="text-[9px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                            {it.type}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex justify-end gap-2 pt-1 border-t border-indigo-200">
                    <button
                      type="button"
                      onClick={() => setActiveKitPreview(null)}
                      className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={previewSelectedItems.length === 0}
                      onClick={() => {
                        const selectedMeds = activeKitPreview.items.filter((_, idx) => previewSelectedItems.includes(idx));
                        setItems((prev) => [...prev, ...selectedMeds]);
                        setActiveKitPreview(null);
                      }}
                      className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Plus className="size-3.5" />
                      Apply Selected ({previewSelectedItems.length}) to Rx Slip
                    </button>
                  </div>
                </div>
              )}

              {/* Added Medications Table with Bulk Delete & Checkboxes */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-extrabold text-[11px] text-slate-700 uppercase tracking-wider">
                    Prescription ({items.length})
                  </span>
                  {selectedItemIndices.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`निवडलेली ${selectedItemIndices.length} औषधे प्रिस्क्रिप्शन स्लिपमधून डिलीट करायची आहेत का?`)) {
                          setItems(items.filter((_, idx) => !selectedItemIndices.includes(idx)));
                          setSelectedItemIndices([]);
                        }
                      }}
                      className="px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 rounded-lg text-[10px] font-bold cursor-pointer transition flex items-center gap-1 shadow-2xs"
                    >
                      <Trash2 className="size-3" />
                      Delete Selected ({selectedItemIndices.length})
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-2 py-2.5 w-8 text-center">
                          <input
                            type="checkbox"
                            checked={items.length > 0 && selectedItemIndices.length === items.length}
                            onChange={() => {
                              if (selectedItemIndices.length === items.length) {
                                setSelectedItemIndices([]);
                              } else {
                                setSelectedItemIndices(items.map((_, i) => i));
                              }
                            }}
                            className="size-3.5 accent-indigo-600 rounded cursor-pointer"
                            title="Select All"
                          />
                        </th>
                        <th className="px-2 py-2.5 w-6 text-center">#</th>
                        <th className="px-4 py-2.5">Medication & Content</th>
                        <th className="px-4 py-2.5">Single Dose / Volume</th>
                        <th className="px-4 py-2.5">Frequency</th>
                        <th className="px-4 py-2.5">Timing</th>
                        <th className="px-4 py-2.5">Duration</th>
                        <th className="px-4 py-2.5">Instructions</th>
                        <th className="px-4 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-8 text-center text-slate-400 font-medium">
                            No medications added yet. Use the medication builder above to add medicines.
                          </td>
                        </tr>
                      ) : (
                        items.map((item, idx) => (
                          <tr
                            key={idx}
                            className={`hover:bg-slate-50/80 transition-colors ${
                              selectedItemIndices.includes(idx) ? "bg-indigo-50/40" : editingItemIdx === idx ? "bg-amber-50/60" : ""
                            }`}
                          >
                            <td className="px-2 py-3 text-center">
                              <input
                                type="checkbox"
                                checked={selectedItemIndices.includes(idx)}
                                onChange={() => {
                                  if (selectedItemIndices.includes(idx)) {
                                    setSelectedItemIndices(selectedItemIndices.filter((i) => i !== idx));
                                  } else {
                                    setSelectedItemIndices([...selectedItemIndices, idx]);
                                  }
                                }}
                                className="size-3.5 accent-indigo-600 rounded cursor-pointer"
                              />
                            </td>
                            <td className="px-2 py-3 text-center font-bold text-slate-400">{idx + 1}</td>
                            <td className="px-4 py-3 font-bold text-slate-900">
                              <div className="flex flex-col">
                                <div>
                                  <span className="text-blue-600 mr-1.5 font-extrabold">{item.type}</span>
                                  {item.medicineName}
                                </div>
                                {(item as any).strength && (
                                  <span className="text-[10px] text-slate-500 font-normal mt-0.5 leading-tight">
                                    {(item as any).strength}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold">{item.dosage || "—"}</td>
                            <td className="px-4 py-3 font-mono font-extrabold text-blue-700">{item.frequency}</td>
                            <td className="px-4 py-3 font-semibold text-emerald-700">{(item as any).timing || "—"}</td>
                            <td className="px-4 py-3 font-semibold text-slate-700">{item.duration}</td>
                            <td className="px-4 py-3 text-slate-600 font-medium">{item.instructions || "—"}</td>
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

              {/* 🎯 पुनर्रचित संतुलित लेआउट: वर Advice + Recall आणि खाली संपूर्ण आडवी 1-Click Chips पट्टी */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3.5">
                
                {/* १. वरचा भाग: डावीकडे टेक्स्ट एरिया आणि उजवीकडे कॉम्पॅक्ट रिकॉल */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
                  
                  {/* डावी बाजू (8 Cols): General / Special Advice Textarea */}
                  <div className="md:col-span-8 space-y-1.5">
                    <label className="block font-bold text-slate-800 uppercase text-[10px] tracking-wider">
                      General / Special Advice
                    </label>
                    <textarea
                      rows={3}
                      placeholder="उदा. Soft diet for 3 days, warm saline rinses, complete full antibiotic course..."
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      className="w-full min-h-[72px] rounded-xl border border-slate-300 bg-white p-2.5 outline-none focus:border-blue-600 font-medium text-slate-900 shadow-2xs resize-none transition-all text-xs"
                    />
                  </div>

                  {/* उजवी बाजू (4 Cols): Recall / Review + Dropdown & Integrated Calendar Icon */}
                  <div className="md:col-span-4 space-y-1.5 border-t md:border-t-0 md:border-l border-slate-200 pt-2 md:pt-0 md:pl-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <CalendarCheck className="size-4 text-indigo-600" />
                        <label className="font-bold text-slate-800 uppercase text-[10px] tracking-wider">
                          Recall / Review
                        </label>
                      </div>
                      {specificRecallDate && (
                        <button
                          type="button"
                          onClick={() => {
                            setSpecificRecallDate("");
                            setRecallPeriodPreset("1 Week");
                          }}
                          className="text-[10px] text-rose-600 font-bold hover:underline cursor-pointer"
                        >
                          Reset Date
                        </button>
                      )}
                    </div>

                    {/* कायम दिसणारा ड्रॉपडाऊन + उजव्या कोपऱ्यातील थेट क्लिक होणारा कॅलेंडर आयकॉन */}
                    <div className="relative flex items-center rounded-xl border border-slate-300 bg-white shadow-2xs hover:border-indigo-400 transition-all focus-within:ring-2 focus-within:ring-indigo-100">
                      <select
                        value={specificRecallDate ? "custom" : recallPeriodPreset}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "custom") return;
                          setRecallPeriodPreset(val);
                          setSpecificRecallDate("");
                        }}
                        className="w-full bg-transparent pl-3 pr-9 py-2 text-xs font-bold text-slate-800 outline-none cursor-pointer appearance-none"
                      >
                        {specificRecallDate && (
                          <option value="custom">
                            📅 {(() => {
                              const parts = specificRecallDate.split("-");
                              return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : specificRecallDate;
                            })()}
                          </option>
                        )}
                        <option value="3 Days">3 Days</option>
                        <option value="5 Days">5 Days</option>
                        <option value="1 Week">1 Week (7 Days)</option>
                        <option value="2 Weeks">2 Weeks (14 Days)</option>
                        <option value="1 Month">1 Month (30 Days)</option>
                        <option value="6 Months">6 Months</option>
                        <option value="No strict recall">No strict recall</option>
                      </select>

                      {/* उजव्या कोपऱ्यात नेहमी कार्यरत असणारा कॅलेंडर आयकॉन */}
                      <div className="absolute right-2.5 flex items-center" title="कॅलेंडर उघडून विशिष्ट तारीख निवडा">
                        <Calendar className="size-4 text-indigo-600 pointer-events-none" />
                        <input
                          type="date"
                          min={getClinicLocalDate()}
                          value={specificRecallDate}
                          onChange={(e) => {
                            const chosen = e.target.value;
                            setSpecificRecallDate(chosen);
                            if (chosen) {
                              setRecallPeriodPreset(chosen);
                            }
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                      </div>
                    </div>

                    {/* Target Review Date प्रिव्ह्यू (DD/MM/YYYY) */}
                    <div className="flex items-center justify-between rounded-lg bg-indigo-50/70 border border-indigo-100 px-2.5 py-1 text-[10px] text-indigo-950 font-medium shadow-2xs">
                      <span className="font-bold text-indigo-700">Target Date:</span>
                      <span className="font-mono font-bold text-slate-900">
                        {(() => {
                          if (specificRecallDate) {
                            const p = specificRecallDate.split("-");
                            return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : specificRecallDate;
                          }
                          const target = calculateTargetRecallDate();
                          if (!target || target === "No strict recall") return "No strict recall";
                          const parts = target.split("-");
                          return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : target;
                        })()}
                      </span>
                    </div>
                  </div>

                </div>

                {/* 🌟 1-CLICK QUICK ADVICE ADD (ADD, EDIT, DELETE WITH X ICON, SELECT/DESELECT) */}
                {(() => {
                  const defaultAdviceList = [
                    "Soft & cool diet for 3 days",
                    "Warm saline rinses after 24 hrs (3-4 times daily)",
                    "Do not spit, rinse vigorously or use straw",
                    "Take all medicines strictly after food",
                    "Ice pack application externally (10 mins on / 5 mins off)",
                    "Avoid hot, spicy, hard foods and direct biting",
                    "Do not touch extraction/surgical site with tongue or finger",
                    "Rinse mouth gently with Chlorhexidine mouthwash after 30 mins of brushing",
                    "Drink plenty of water & stay well hydrated",
                    "Complete the full antibiotic course without skipping",
                    "Avoid tobacco, smoking, and betel nut completely",
                    "In case of unexpected bleeding or swelling, contact clinic immediately",
                  ];
                  let activeAdviceList = defaultAdviceList;
                  try {
                    const raw = localStorage.getItem("clinic_quick_advice_presets");
                    if (raw) {
                      const parsed = JSON.parse(raw);
                      if (Array.isArray(parsed) && parsed.length > 0) activeAdviceList = parsed;
                    }
                  } catch {}

                  const toggleAdviceItem = (tip: string) => {
                    if (!specialInstructions.trim()) {
                      setSpecialInstructions(tip);
                      return;
                    }
                    const parts = specialInstructions.split(", ").map(s => s.trim()).filter(Boolean);
                    if (parts.includes(tip)) {
                      setSpecialInstructions(parts.filter(p => p !== tip).join(", "));
                    } else {
                      setSpecialInstructions([...parts, tip].join(", "));
                    }
                  };

                  const handleDeleteAdvice = (tip: string) => {
                    if (!confirm(`Are you sure you want to delete the advice preset "${tip}"?`)) return;
                    const updated = activeAdviceList.filter(item => item !== tip);
                    try {
                      localStorage.setItem("clinic_quick_advice_presets", JSON.stringify(updated));
                      setSpecialInstructions((prev) => prev.split(", ").map(s => s.trim()).filter(p => p && p !== tip).join(", "));
                      setMasterSavedFeedback((v) => !v);
                    } catch {}
                  };

                  return (
                    <div className="pt-2 border-t border-slate-200/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                          <Zap className="size-3.5 text-amber-500" />
                          1-Click Quick Advice Add
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const newAdvice = prompt("Enter new Advice / Instruction preset:");
                            if (newAdvice && newAdvice.trim()) {
                              const clean = newAdvice.trim();
                              try {
                                if (!activeAdviceList.includes(clean)) {
                                  const updated = [...activeAdviceList, clean];
                                  localStorage.setItem("clinic_quick_advice_presets", JSON.stringify(updated));
                                  toggleAdviceItem(clean);
                                }
                              } catch {}
                            }
                          }}
                          className="text-[10px] font-bold text-indigo-700 bg-white border border-indigo-200 px-2 py-0.5 rounded-lg hover:bg-indigo-50 cursor-pointer shadow-2xs"
                        >
                          + Add Advice Preset
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {activeAdviceList.map((tip) => {
                          const isSelected = specialInstructions.includes(tip);
                          return (
                            <span
                              key={tip}
                              className={`inline-flex items-center rounded-lg border transition shadow-2xs overflow-hidden ${
                                isSelected
                                  ? "bg-indigo-600 border-indigo-700 text-white font-bold"
                                  : "bg-white border-slate-200 text-slate-700 hover:border-indigo-300"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleAdviceItem(tip)}
                                className="px-2.5 py-1 text-[10px] cursor-pointer flex items-center gap-1 font-semibold"
                              >
                                <span>{isSelected ? "✓ " : "+ "}</span>
                                <span>{tip}</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteAdvice(tip);
                                }}
                                title="Delete preset"
                                className={`px-1.5 py-1 text-[11px] font-black cursor-pointer border-l ${
                                  isSelected ? "border-indigo-500 hover:bg-indigo-700 text-white/80" : "border-slate-100 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                }`}
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div
            id="printable-slip-wrapper"
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <div className="flex items-center gap-2">
                <Pill className="size-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Clinic Prescription Slip</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingRx(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            {(() => {
              const pat = patients.find((p) => String(p.id) === String(viewingRx.patientId));

              // 🌟 SQA FIX: Format YYYY-MM-DD into DD-MM-YYYY
              const formatIndianDate = (dateStr?: string) => {
                if (!dateStr) return "—";
                const clean = dateStr.trim();
                const parts = clean.split(/[-/]/);
                if (parts.length === 3) {
                  if (parts[0].length === 4) {
                    return `${parts[2].padStart(2, "0")}-${parts[1].padStart(2, "0")}-${parts[0]}`;
                  }
                  return `${parts[0].padStart(2, "0")}-${parts[1].padStart(2, "0")}-${parts[2]}`;
                }
                return clean;
              };

              const formattedIssueDate = formatIndianDate(viewingRx.date);
              const formattedNextVisit = formatIndianDate(viewingRx.nextVisit);

              return (
                <div style={{ maxWidth: "185mm", margin: "0 auto", padding: "0 5mm" }}>
                  <ClinicLetterhead
                    patient={{
                      name: pat?.name || viewingRx.patientName,
                      registrationId: pat?.registrationId || viewingRx.registrationId,
                      age: pat?.age,
                      gender: pat?.gender,
                    }}
                    issueDate={formattedIssueDate}
                    episodeId={undefined} // 🌟 SQA FIX: Case ID strictly removed from letterhead
                  />

                  {/* वरची रिकामी जागा बंद करण्यासाठी -mt-4 ने थेट वर खेचले आहे */}
                  <div className="-mt-3 mb-1 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent">
                    MEDICAL PRESCRIPTION
                  </div>

                  <div className="pt-0">
                    <div className="text-xs font-serif font-black text-slate-900 leading-none mb-1">℞</div>

                    {/* कॉम्पॅक्ट टेबल: कोणत्याही ग्रे शेडशिवाय (Pure White) आणि पंचिंगसाठी समास */}
                    <table 
                      className="w-full text-left text-[11px] border-collapse border border-slate-400"
                      style={{ backgroundColor: "transparent" }}
                    >
                      <thead>
                        <tr style={{ backgroundColor: "#ffffff" }}>
                          <th className="p-1 text-center w-6 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>#</th>
                          <th className="p-1 w-14 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>TYPE</th>
                          <th className="p-1 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>MEDICATION</th>
                          <th className="p-1 w-16 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>DOSE</th>
                          <th className="p-1 w-14 text-center border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>FREQ</th>
                          <th className="p-1 w-14 text-center border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>TIMING</th>
                          <th className="p-1 w-14 text-center border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>DURATION</th>
                          <th className="p-1 border border-slate-400 font-black text-slate-900" style={{ backgroundColor: "#ffffff" }}>INSTRUCTIONS</th>
                        </tr>
                      </thead>
                      <tbody className="text-slate-900">
                        {viewingRx.items?.map((it, idx) => (
                          <tr key={idx} style={{ backgroundColor: "#ffffff" }}>
                            <td className="p-1 font-mono text-center text-slate-700 font-bold border border-slate-400">{idx + 1}</td>
                            <td className="p-1 font-bold text-slate-900 border border-slate-400">{it.type || "Tablet"}</td>
                            <td className="p-1 text-slate-950 font-bold border border-slate-400">
                              <div>{it.medicineName}</div>
                              {(it as any).strength && String((it as any).strength).toLowerCase() !== "standard" && (
                                <div className="text-[9.5px] font-medium text-slate-600 leading-tight mt-0.5">
                                  ({(it as any).strength})
                                </div>
                              )}
                            </td>
                            <td className="p-1 font-mono font-semibold text-slate-900 border border-slate-400">{it.dosage || "—"}</td>
                            <td className="p-1 font-mono font-black text-center text-slate-900 border border-slate-400">{it.frequency}</td>
                            <td className="p-1 font-medium text-center text-slate-900 border border-slate-400">{(it as any).timing || "—"}</td>
                            <td className="p-1 font-semibold text-center text-slate-900 border border-slate-400">{it.duration}</td>
                            <td className="p-1 text-slate-800 font-medium border border-slate-400">{it.instructions || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {viewingRx.instructions && (
                      <div className="pt-1 text-[11px] text-slate-900">
                        <strong className="text-slate-950 font-bold">General / Special Advice:</strong>{" "}
                        <span className="font-medium">{viewingRx.instructions}</span>
                      </div>
                    )}

                    {viewingRx.nextVisit && (
                      <div className="text-[11px] font-semibold text-slate-900 pt-0.5">
                        <strong className="text-slate-950 font-bold">Recall / Next Review:</strong>{" "}
                        <span className="font-mono font-bold text-indigo-900">{formattedNextVisit}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-6 border-t border-slate-300 flex items-end justify-end text-xs mt-4">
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

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 no-print">
              <button
                type="button"
                onClick={() => setViewingRx(null)}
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
                Print Rx
              </button>
            </div>
          </div>
        </div>
      )}  

      {/* Central Universal WhatsApp Dispatch Hub */}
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