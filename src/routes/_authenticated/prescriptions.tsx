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
  Calculator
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
  getCurrentUserSession,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
  DEFAULT_MASTER_MEDICINES,
  MasterMedicineRecord,
  recordWhatsAppDispatch,
  getWhatsAppDispatchTime,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  component: PrescriptionsPage,
});

function getSameDayPrescriptionIdFallback(records: PrescriptionRecord[], patientId: string): string | null {
  if (!patientId) return null;
  const todayStr = new Date().toISOString().split("T")[0];
  const existing = records.find(
    (r) => String(r.patientId) === String(patientId) && r.date === todayStr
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
    id: "kit_extraction",
    name: "Extraction / Surgery",
    items: [
      { medicineName: "Augmentin (Amoxicillin + Clavulanate)", type: "Tablet" as any, dosage: "625 mg", frequency: "1-0-1", timing: "After Food", duration: "5 days", instructions: "Complete full antibiotic course" },
      { medicineName: "Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)", type: "Tablet" as any, dosage: "100mg + 325mg + 15mg", frequency: "1-0-1", timing: "After Food", duration: "5 days", instructions: "" },
      { medicineName: "Omee (Omeprazole)", type: "Capsule" as any, dosage: "20 mg", frequency: "1-0-0", timing: "Before Food", duration: "5 days", instructions: "Take 30 mins before morning meal" },
      { medicineName: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash" as any, dosage: "10 ml", frequency: "1-0-1", timing: "After Food", duration: "7 days", instructions: "Start 24hrs after extraction. Do not spit vigorously." }
    ]
  },
  {
    id: "kit_pulpitis",
    name: "Acute Pulpitis / Severe Pain",
    items: [
      { medicineName: "Amoxicillin", type: "Capsule" as any, dosage: "500 mg", frequency: "1-1-1", timing: "After Food", duration: "5 days", instructions: "Swallow whole with water" },
      { medicineName: "Combiflam (Ibuprofen + Paracetamol)", type: "Tablet" as any, dosage: "400mg + 325mg", frequency: "1-0-1", timing: "After Food", duration: "3 days", instructions: "" },
      { medicineName: "Pan-D (Pantoprazole + Domperidone)", type: "Capsule" as any, dosage: "40 mg", frequency: "1-0-0", timing: "Before Food", duration: "5 days", instructions: "Take 30 mins before breakfast" }
    ]
  },
  {
    id: "kit_perio",
    name: "Gingivitis / Perio",
    items: [
      { medicineName: "Metronidazole (Flagyl)", type: "Tablet" as any, dosage: "400 mg", frequency: "1-1-1", timing: "After Food", duration: "5 days", instructions: "Avoid alcohol completely" },
      { medicineName: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash" as any, dosage: "10 ml", frequency: "1-0-1", timing: "After Food", duration: "14 days", instructions: "Rinse undiluted for 1 min twice daily" },
      { medicineName: "Hexigel (Chlorhexidine Gluconate)", type: "Gel" as any, dosage: "1%", frequency: "1-0-1", timing: "After Food", duration: "14 days", instructions: "Apply topically over gums after brushing" }
    ]
  },
  {
    id: "kit_pedo",
    name: "Pediatric (Child) Infection",
    items: [
      { medicineName: "Clavam Forte Dry Syrup", type: "Syrup" as any, dosage: "400mg/5ml", frequency: "1-1-1", timing: "After Food", duration: "5 days", instructions: "Shake well before use" },
      { medicineName: "Meftagesic DS", type: "Syrup" as any, dosage: "100mg/5ml", frequency: "1-1-1", timing: "After Food", duration: "3 days", instructions: "SOS for pain or fever" }
    ]
  }
];

const DEFAULT_FORMULARY_DROPDOWNS: FormularyDropdownsConfig = {
  types: ["Tablet", "Capsule", "Syrup", "Mouthwash", "Gel", "Drops", "Paint", "Injection", "ToothPaste"],
  frequencies: ["1-0-1", "1-1-1", "1-0-0", "0-0-1", "0-1-0", "SOS", "Stat"],
  durations: ["3 days", "5 days", "7 days", "10 days", "14 days", "As needed (SOS)", "1 Month"],
  timings: ["After Food", "Before Food", "Anytime"],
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
  return {
    id: raw.id || `med_${idx}_${Date.now()}`,
    name: raw.name || "",
    type: raw.type || "Tablet",
    dosage: dosageVal,
    strength: raw.strength || dosageVal,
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
          types: Array.isArray(parsed.types) && parsed.types.length > 0 ? parsed.types : DEFAULT_FORMULARY_DROPDOWNS.types,
          frequencies: Array.isArray(parsed.frequencies) && parsed.frequencies.length > 0 ? parsed.frequencies : DEFAULT_FORMULARY_DROPDOWNS.frequencies,
          durations: Array.isArray(parsed.durations) && parsed.durations.length > 0 ? parsed.durations : DEFAULT_FORMULARY_DROPDOWNS.durations,
          timings: Array.isArray(parsed.timings) && parsed.timings.length > 0 ? parsed.timings : DEFAULT_FORMULARY_DROPDOWNS.timings,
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
    setEditingPrescriptionId(rx.id);
    setSelectedPatientId(rx.patientId);
    setActivePatientId(rx.patientId);

    setCurrentEpisodeId(rx.episodeId || null);
    if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(rx.episodeId || null);

    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", rx.patientId);
    }
    setItems(rx.items || []);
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
      let patEps = safeEps.filter(e => e && String(e.patientId) === String(pId));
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
    setSpecialInstructions("");
    setRecallPeriodPreset("1 week");
    setSpecificRecallDate("");
    resetMedBuilder();
    setIsModalOpen(true);
  };

  const handleApplyKit = (kitItems: any[]) => {
    setItems((prev) => [...prev, ...kitItems]);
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

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));
  const activePatientWeight = activePatient
    ? (activePatient as any).weight || patientWeights[activePatient.id] || ""
    : "";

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
    const updatedMedObj: MedicineMasterItem = {
      id: selectedMed?.id || `med_${Date.now()}`,
      name: medNameClean,
      type: medType || "Tablet",
      dosage: medDosage || "Standard",
      strength: selectedMed?.strength || medDosage || "Standard",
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

    const newItem: any = {
      medicineName: medName,
      type: (medType || "Tablet") as any,
      dosage: medDosage || "As directed",
      frequency: medFrequency,
      timing: medTiming,
      duration: medDuration,
      instructions: medInstructions.trim(),
      strength: selectedMed?.strength || "",
    };

    if (editingItemIdx !== null) {
      setItems(items.map((it, idx) => (idx === editingItemIdx ? newItem : it)));
    } else {
      setItems([...items, newItem]);
    }
    resetMedBuilder();
  };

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

    setMedBaseDosePerKg(med.baseDosePerKg || "");
    setMedMaximumDose(med.maximumDose || "");
    setMedDrugInteractions(med.drugInteractions || "");
    setMedSideEffects(med.customFields?.sideEffects || "");
    setMedCalcDosePerKg(med.calcDosePerKg ? String(med.calcDosePerKg) : "");
    setMedCalcContentMg(med.calcContentMg ? String(med.calcContentMg) : "");
    setMedCalcVolumeMl(med.calcVolumeMl ? String(med.calcVolumeMl) : "");

    setMedCustomFields({ ...(med.customFields || {}) });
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
      setMedSideEffects(matchedMaster.customFields?.sideEffects || "");
      setMedCalcDosePerKg(matchedMaster.calcDosePerKg ? String(matchedMaster.calcDosePerKg) : "");
      setMedCalcContentMg(matchedMaster.calcContentMg ? String(matchedMaster.calcContentMg) : "");
      setMedCalcVolumeMl(matchedMaster.calcVolumeMl ? String(matchedMaster.calcVolumeMl) : "");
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
    const calculatedRecall = calculateTargetRecallDate();
    const rxId = editingPrescriptionId || `rx_${Date.now()}`;
    const newRx: any = {
      id: rxId,
      episodeId: currentEpisodeId || undefined,
      patientId: patId,
      patientName: pat?.name || "",
      registrationId: pat?.registrationId || "—",
      date: new Date().toISOString().split("T")[0],
      items,
      instructions: specialInstructions,
      nextVisit: calculatedRecall,
      recallPeriod: recallPeriodPreset,
    };
    await supabase.from("prescriptions").upsert({
      id: newRx.id,
      episode_id: currentEpisodeId || null, // <--- ही ओळ Supabase साठी
      patient_id: patId,
      patient_name: newRx.patientName,
      date: newRx.date,
      items: newRx.items,
      instructions: newRx.instructions,
      next_visit: newRx.nextVisit,
    });

    await upsertPrescriptionToCloud(newRx);
    const updatedList = await syncPrescriptionsFromCloud();
    setPrescriptions(updatedList);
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
    setPrescriptions(updatedList);
  };

  const sendPrescriptionWhatsApp = async (rx: PrescriptionRecord) => {
    if (!rx) return;
    const pat = patients.find((p) => String(p.id) === String(rx.patientId));
    const rawPhone = pat?.mobile || "";
    const phone = rawPhone.replace(/\D/g, "").slice(-10);
    const itemsList = (rx.items || [])
      .map(
        (m: any, idx) =>
          `${idx + 1}. *${m.medicineName}* ${m.strength ? `\n   • Content: ${m.strength}` : ""}\n   • Dose: ${m.dosage || "Std"} | Type: ${m.type || "Tablet"} | Freq: ${m.frequency} | Timing: ${m.timing || "As directed"} | Duration: ${m.duration}\n   • Instructions: ${m.instructions || "None"}`
      )
      .join("\n\n");
    const message = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Centre of Excellence for Microdentistry & Implants*\n\n*PATIENT PRESCRIPTION (℞)*\n👤 *Patient:* ${pat?.name || rx.patientName || "Patient"}\n🆔 *Reg No:* ${pat?.registrationId || "—"}\n📅 *Date:* ${rx.date}\n\n*PRESCRIBED MEDICINES:*\n${itemsList}\n\n${rx.instructions ? `*Special Advice:* ${rx.instructions}\n` : ""
      }${rx.nextVisit ? `*Recall / Next Review:* ${rx.nextVisit}\n` : ""
      }\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
    setIsSendingWa(rx.id);
    const success = await sendHeadlessWhatsApp(phone, message);
    setIsSendingWa(null);

    if (success) {
      if (rx?.id) {
        recordWhatsAppDispatch(`rx_${rx.id}`);
      }
      alert("WhatsApp prescription successfully sent in the background!");
    }
  };

  const handleDownloadPDF = () => {
    window.print();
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

  // Upgraded Search Engine: Queries both Medicine Name and Therapeutic Category
  const filteredMedicines = sortMedicinesAlphabetically(
    medicinesMaster.filter((m) => {
      const target = `${m.name} ${m.therapeuticCategory || ""} ${m.strength || ""}`.toLowerCase();
      return target.includes(medSearch.toLowerCase());
    })
  );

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
    const regId = pat?.registrationId || "";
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
                    No valid prescriptions recorded yet. Click &quot;+ Create New Prescription&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPrescriptions.map((rx, idx) => {
                  const pat = patients.find((p) => String(p.id) === String(rx.patientId));
                  const matchedEpisode = episodes.find((e) => e.id === rx.episodeId);

                  return (
                    <tr key={rx.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-slate-700 font-semibold">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 font-bold">#{filteredPrescriptions.length - idx}</span>
                          <span>{rx.date}</span>
                        </div>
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
                      </td>
                      <td className="px-4 py-3.5 font-mono">
                        <span className="inline-block bg-blue-50 font-bold text-blue-700 px-2 py-0.5 rounded-md border border-blue-100 text-xs">
                          {pat?.registrationId || rx.registrationId || "—"}
                        </span>
                        <div className="mt-1">
                          {matchedEpisode ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50/80 border border-indigo-200/60 px-1.5 py-0.2 rounded" title={matchedEpisode.chiefComplaint}>
                              <FolderOpen className="size-2.5" />
                              <span className="truncate max-w-[140px]">{matchedEpisode.chiefComplaint}</span>
                            </span>
                          ) : rx.episodeId ? (
                            <span className="text-[9px] font-mono text-slate-400 block truncate max-w-[130px]">
                              {rx.episodeId}
                            </span>
                          ) : (
                            <span className="text-[9px] text-slate-400 italic">Primary Episode</span>
                          )}
                        </div>
                      </td>
                      {/* Avatar Removed: Clean and Direct Patient Details */}
                      <td className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900 text-xs sm:text-sm">
                            {pat?.name || rx.patientName || "Unknown Patient"}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                            {(pat as any)?.weight ? ` · ${(pat as any).weight} kg` : ""}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-800 font-medium max-w-xs">
                        <div className="truncate font-semibold text-slate-900" title={rx.items?.map((i) => i.medicineName).join(", ") || "—"}>
                          {rx.items?.map((i) => i.medicineName).join(", ") || "—"}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {rx.items?.length || 0} medicine(s) prescribed
                        </span>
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
                          onShare={() => {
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

                            setActivePatientId(targetPat.id);
                            localStorage.setItem("clinic_active_patient_id", targetPat.id);
                            setUniversalWaPatient(targetPat);
                            setIsUniversalWaOpen(true);
                          }}
                          onDelete={() => handleDeletePrescription(rx.id)}
                          viewTitle="View / Print Rx Slip"
                          editTitle="Edit Prescription"
                          printTitle="Print Rx"
                          shareTitle="Open WhatsApp Hub"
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

                        // Auto-sync episode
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
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-primary shadow-2xs pointer-events-auto"
                    >
                      <option value="">-- Choose Patient --</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.registrationId})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Phase 3 Episode Context Selector */}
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
                        {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).length === 0 && (
                          <option value="">🟢 ACTIVE: 1st Visit - Initial Consultation</option>
                        )}
                        {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).map(ep => (
                          <option key={ep.id} value={ep.id}>
                            {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {(ep.chiefComplaint || "1st Visit Record").substring(0, 35)} ({new Date(ep.startDate || Date.now()).toLocaleDateString()})
                          </option>
                        ))}
                        <option value="">-- Legacy / Global File --</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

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
                              <div className="flex flex-col gap-0.5">
                                <span className="font-bold text-slate-900">{m.name}</span>
                                {m.strength && (
                                  <span className="text-[10px] text-slate-500 font-medium max-w-sm truncate">
                                    {m.strength}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                                <span className="text-[10px] font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 whitespace-nowrap">
                                  {m.type} · {m.freq || m.frequency || "1-0-1"}
                                </span>
                                {m.dosage && m.dosage !== "Standard" && (
                                  <span className="text-[9px] text-slate-500 font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded">
                                    {m.dosage}
                                  </span>
                                )}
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
                        placeholder="e.g. 1 Tab, 5 ml"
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

                {/* Inline Clinical Reference Card (Hidden from Print) */}
                {selectedMed && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 shadow-inner space-y-3 mt-3">
                    <div className="flex items-center justify-between border-b border-indigo-100 pb-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                        <Activity className="size-4 text-indigo-600" />
                        Clinical Reference & Dosage Guide (Doctor Only - Not Printed)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs font-medium text-slate-700">
                      <div className="md:col-span-2">
                        <strong className="block text-indigo-900 mb-0.5">Content / Strength:</strong>
                        <span>{selectedMed.strength || "—"}</span>
                      </div>
                      <div>
                        <strong className="block text-indigo-900 mb-0.5">Therapeutic Class:</strong>
                        <span>{selectedMed.therapeuticCategory || "—"}</span>
                      </div>
                      <div className="md:col-span-1">
                        <strong className="block text-indigo-900 mb-0.5">Recommended Dose:</strong>
                        <span>{selectedMed.baseDosePerKg ? selectedMed.baseDosePerKg : (selectedMed.calcDosePerKg ? `${selectedMed.calcDosePerKg} mg/kg/day` : "—")}</span>
                      </div>
                      <div>
                        <strong className="block text-indigo-900 mb-0.5">Max Dose:</strong>
                        <span>{selectedMed.maximumDose || "—"}</span>
                      </div>
                      <div className="md:col-span-3">
                        <strong className="block text-indigo-900 mb-0.5">Drug Interactions:</strong>
                        <span className={selectedMed.drugInteractions ? "text-rose-600 font-bold" : ""}>
                          {selectedMed.drugInteractions || "—"}
                        </span>
                      </div>
                      {selectedMed.customFields?.sideEffects && (
                        <div className="sm:col-span-2 md:col-span-4 mt-1 pt-2 border-t border-indigo-100/50">
                          <strong className="block text-amber-700 mb-0.5">Possible Side Effects:</strong>
                          <span>{selectedMed.customFields.sideEffects}</span>
                        </div>
                      )}
                    </div>

                    {/* Universal Weight-Based Dose Helper */}
                    {activePatientWeight && selectedMed.calcDosePerKg && (
                      <div className="mt-3 p-3.5 bg-white rounded-xl border border-indigo-100 shadow-2xs relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>
                        <h4 className="font-extrabold text-[11px] text-emerald-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <Calculator className="size-3.5" />
                          Weight-Based Dose Calculator
                        </h4>
                        {(() => {
                          const wt = Number(activePatientWeight);
                          const baseDose = selectedMed.calcDosePerKg!;
                          const contentMg = selectedMed.calcContentMg;
                          const volMl = selectedMed.calcVolumeMl;
                          const isLiquid = !!(contentMg && volMl && (medType === "Syrup" || medType === "Drops" || medType === "Injection"));

                          let dosesPerDay = 2; // Default BD
                          if (medFrequency.includes("1-1-1") || medFrequency.toLowerCase().includes("tid")) dosesPerDay = 3;
                          if (medFrequency.includes("1-1-1-1") || medFrequency.toLowerCase().includes("qid")) dosesPerDay = 4;
                          if (medFrequency === "1-0-0" || medFrequency === "0-0-1" || medFrequency === "0-1-0" || medFrequency.toLowerCase().includes("od")) dosesPerDay = 1;

                          const dailyDoseMg = wt * baseDose;
                          const singleDoseMg = dailyDoseMg / dosesPerDay;

                          let finalDisplay = `${singleDoseMg.toFixed(0)} mg`;
                          let finalDosageValue = finalDisplay;

                          if (isLiquid) {
                            const calculatedVolume = (singleDoseMg / contentMg!) * volMl!;
                            const safeVolume = calculatedVolume > 0 ? calculatedVolume.toFixed(1) : "0.0";
                            finalDisplay = `${safeVolume} ml`;
                            finalDosageValue = finalDisplay;
                          }

                          return (
                            <div className="space-y-2.5">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                  <span className="block text-slate-500 mb-0.5">Weight / Base Dose</span>
                                  <strong className="text-slate-800">{wt} kg × {baseDose} mg/kg</strong>
                                </div>
                                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                  <span className="block text-slate-500 mb-0.5">Target Single Dose ({dosesPerDay}x/day)</span>
                                  <strong className="text-indigo-700">{singleDoseMg.toFixed(0)} mg</strong>
                                </div>
                                {isLiquid && (
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                    <span className="block text-slate-500 mb-0.5">Formulation</span>
                                    <strong className="text-slate-800">{contentMg} mg / {volMl} ml</strong>
                                  </div>
                                )}
                                <div className="bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                                  <span className="block text-emerald-600 mb-0.5 font-bold">Calculated {isLiquid ? "Volume" : "Dose"}</span>
                                  <strong className="text-emerald-800 text-sm">{finalDisplay}</strong>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setMedDosage(finalDosageValue)}
                                className="mt-1 inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-4 py-2 text-[11px] font-bold shadow-sm cursor-pointer transition-all active:scale-95"
                              >
                                <Check className="size-3.5" />
                                Apply {finalDisplay} to Dose
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Legacy Text-based Auto-Calculate Fallback (for non-liquid or older entries) */}
                    {activePatientWeight && selectedMed.baseDosePerKg && !selectedMed.calcDosePerKg && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => handleAutoCalculateDoseLegacy(selectedMed.baseDosePerKg!, activePatientWeight)}
                          className="inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded px-2.5 py-1.5 text-[10px] font-bold shadow-2xs cursor-pointer"
                        >
                          <Calculator className="size-3" />
                          Auto-Calculate Dose (Legacy parser)
                        </button>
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

              {/* Added Medications Table */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-extrabold text-[11px] text-slate-700 uppercase tracking-wider">
                    Prescription ({items.length})
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">Verified for print & WhatsApp sharing</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-4 py-2.5 w-10 text-center">#</th>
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
                          <td colSpan={8} className="px-4 py-8 text-center text-slate-400 font-medium">
                            No medications added yet. Use the medication builder above to add medicines.
                          </td>
                        </tr>
                      ) : (
                        items.map((item, idx) => (
                          <tr
                            key={idx}
                            className={`hover:bg-slate-50/80 transition-colors ${editingItemIdx === idx ? "bg-amber-50/60" : ""
                              }`}
                          >
                            <td className="px-4 py-3 text-center font-bold text-slate-400">{idx + 1}</td>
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

              {/* General Advice & Recall Layout */}
              <div className="flex flex-col md:flex-row gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="flex-1">
                  <label className="block font-bold text-slate-800 mb-1.5 uppercase text-[10px] tracking-wider">General / Special Advice</label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Drink plenty of water, soft diet for 3 days, do not spit vigorously..."
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    className="w-full h-full min-h-[80px] rounded-xl border border-slate-300 bg-white p-3 outline-none focus:border-blue-600 font-medium text-slate-900 shadow-2xs resize-none transition-all"
                  />
                </div>
                <div className="w-full md:w-56 space-y-3 flex flex-col justify-center border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-4">
                  <div className="flex items-center gap-1.5">
                    <CalendarCheck className="size-4 text-indigo-600" />
                    <label className="font-bold text-slate-800 uppercase text-[10px] tracking-wider">
                      Recall Period
                    </label>
                  </div>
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
                  <input
                    type="date"
                    min={new Date().toISOString().split("T")[0]}
                    value={specificRecallDate}
                    onChange={(e) => setSpecificRecallDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-mono font-bold text-indigo-700 outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
                  />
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
                const pat = patients.find((p) => String(p.id) === String(viewingRx.patientId));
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
                      <th className="p-2 w-24">Single Dose / Volume</th>
                      <th className="p-2 w-20">Frequency</th>
                      <th className="p-2 w-20">Timing</th>
                      <th className="p-2 w-20">Duration</th>
                      <th className="p-2">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {viewingRx.items?.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-mono text-center text-muted-foreground">{idx + 1}</td>
                        <td className="p-2 font-bold text-blue-700">{it.type || "Tablet"}</td>
                        <td className="p-2 text-foreground">
                          <div className="font-bold">{it.medicineName}</div>
                          {(it as any).strength && (
                            <div className="text-[10px] text-muted-foreground font-normal mt-0.5 leading-tight">
                              {(it as any).strength}
                            </div>
                          )}
                        </td>
                        <td className="p-2 font-mono font-semibold">{it.dosage || "—"}</td>
                        <td className="p-2 font-mono font-bold text-primary">{it.frequency}</td>
                        <td className="p-2 font-semibold text-emerald-700">{(it as any).timing || "—"}</td>
                        <td className="p-2 font-semibold text-foreground">{it.duration}</td>
                        <td className="p-2 text-muted-foreground">{it.instructions || "—"}</td>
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