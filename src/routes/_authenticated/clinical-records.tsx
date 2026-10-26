import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect, useRef, useMemo, Component, ErrorInfo, ReactNode } from "react";
import {
  Stethoscope,
  Plus,
  Search,
  Printer,
  X,
  ArrowLeft,
  Save,
  Sparkles,
  Calendar,
  Activity,
  HeartPulse,
  Eye,
  FileText,
  Layers,
  Thermometer,
  ShieldAlert,
  ChevronRight,
  CheckSquare,
  Edit2,
  Trash2,
  Check,
  Wrench,
  User,
  Scissors,
  CheckCircle2,
  TestTube,
  ArrowRight,
  Clock,
  Phone,
  Share2,
  Loader2,
  FolderOpen,
  AlertTriangle,
  RefreshCw,
  FlaskConical,
  Radio,
  Settings,
  Sparkle,
  Tag,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  ClinicalRecord,
  MASTER_CONDITIONS,
  getCurrentUserSession,
  syncClinicalRecordsFromCloud,
  upsertClinicalRecordToCloud,
  deleteClinicalRecordFromCloud,
  syncPatientsFromCloud,
  upsertPatientToCloud,
  findPatientMatch,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";
import { ModblOdontogramView } from "@/components/ModblOdontogramView";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/clinical-records")({
  component: ClinicalRecordsWrapper,
  errorComponent: ClinicalRecordsErrorFallback,
});

function ClinicalRecordsErrorFallback({ error, reset }: { error: any; reset: () => void }) {
  return (
    <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-rose-200 shadow-xl space-y-4 text-center font-sans">
      <div className="size-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
        <AlertTriangle className="size-6" />
      </div>
      <div>
        <h2 className="text-base font-extrabold text-slate-900">Clinical Records Recovery</h2>
        <p className="text-xs text-slate-500 mt-1">
          A temporary data conflict occurred.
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

class ClinicalRecordsErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Clinical Records component error caught:", error, errorInfo);
  }
  override render() {
    if (this.state.hasError) {
      return <ClinicalRecordsErrorFallback error={this.state.error} reset={() => this.setState({ hasError: false, error: null })} />;
    }
    return this.props.children;
  }
}

function ClinicalRecordsWrapper() {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);
  if (!isClient) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-3 text-blue-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-sm">Loading Diagnostic Suite...</p>
        </div>
      </div>
    );
  }
  return (
    <ClinicalRecordsErrorBoundary>
      <ClinicalRecordsClientOnly />
    </ClinicalRecordsErrorBoundary>
  );
}

function getSameDayClinicalRecordId(records: ClinicalRecord[], patientId: string): string | null {
  if (!patientId || !Array.isArray(records)) return null;
  const todayStr = new Date().toISOString().split("T")[0];
  const existing = records.find(
    (r) => String(r.patientId) === String(patientId) && r.date === todayStr
  );
  return existing ? existing.id : null;
}

const MEDICAL_HISTORY_MASTER_KEY = "clinic_medical_history_master";
const DIAGNOSIS_MASTER_KEY = "clinic_diagnosis_master";
const TOOTH_CONDITIONS_MASTER_KEY = "clinic_tooth_conditions_master";
const IMPLANT_CHECKLIST_TEMPLATE_KEY = "clinic_implant_checklist_template";
const CLINICAL_RECORDS_KEY = "clinic_clinical_records_data";
const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const CHARTED_TEETH_KEY = "clinic_active_charted_teeth";
const CC_PILLS_STORAGE_KEY = "clinic_cc_pills_master";
const HOPI_PILLS_STORAGE_KEY = "clinic_hopi_pills_master";

const DEFAULT_CC_PILLS = [
  { id: "cc1", label: "Night Pain", text: "Severe throbbing pain keeping awake at night" },
  { id: "cc2", label: "Cold Sensitivity", text: "Sharp sensitivity on cold drinks / ice" },
  { id: "cc3", label: "Pain on Chewing", text: "Sharp pain on biting and mastication" },
  { id: "cc4", label: "Food Lodgement", text: "Food lodgement between teeth causing discomfort" },
  { id: "cc5", label: "Bleeding Gums", text: "Bleeding from gums while brushing" },
  { id: "cc6", label: "Broken Tooth", text: "Chipped / fractured tooth cusp" },
  { id: "cc7", label: "Dislodged Cap", text: "Crown / bridge dislodged and loose" },
  { id: "cc8", label: "Swelling / Pus", text: "Localized gingival swelling with pus discharge" },
  { id: "cc9", label: "Teeth Cleaning", text: "Routine scaling and stain removal desired" },
];

const DEFAULT_HOPI_PILLS = [
  { id: "hp1", label: "2-3 Days Ago", text: "Pain started 2 to 3 days ago" },
  { id: "hp2", label: "1-2 Weeks", text: "Discomfort noticed since 1-2 weeks" },
  { id: "hp3", label: "Sudden Onset", text: "Sudden acute onset following eating hard food" },
  { id: "hp4", label: "Hot Triggers", text: "Pain markedly aggravates on hot beverages" },
  { id: "hp5", label: "Cold Triggers", text: "Sharp pain triggers on drinking cold water" },
  { id: "hp6", label: "Radiating to Ear", text: "Pain radiates to temporal area and ear" },
  { id: "hp7", label: "Analgesic Relief", text: "Temporarily relieved by painkiller tablets" },
  { id: "hp8", label: "Spontaneous", text: "Spontaneous unprovoked pain episodes" },
];

export interface ImplantChecklistItem {
  id: string;
  category: "Extra-Oral" | "Intra-Oral" | "Soft Tissue" | "Hard Tissue";
  label: string;
  checked: boolean;
  value: string;
}

const DEFAULT_IMPLANT_CHECKLIST: ImplantChecklistItem[] = [
  { id: "eo_1", category: "Extra-Oral", label: "Facial Symmetry", checked: false, value: "" },
  { id: "eo_2", category: "Extra-Oral", label: "Lip Line", checked: false, value: "" },
  { id: "eo_3", category: "Extra-Oral", label: "Smile Line - High / Low Smile Line", checked: false, value: "" },
  { id: "eo_4", category: "Extra-Oral", label: "Lip Support", checked: false, value: "" },
  { id: "eo_5", category: "Extra-Oral", label: "Interincisal Mouth Opening (mm)", checked: false, value: "" },
  { id: "eo_6", category: "Extra-Oral", label: "Parafunctional Habits (Bruxism / Clenching)", checked: false, value: "" },
  { id: "io_1", category: "Intra-Oral", label: "Interarch Prosthetic Space (Vertical Clearance)", checked: false, value: "" },
  { id: "io_2", category: "Intra-Oral", label: "Mesiodistal Space (Horizontal Clearance)", checked: false, value: "" },
  { id: "io_3", category: "Intra-Oral", label: "Oral Hygiene Status (Plaque Index)", checked: false, value: "" },
  { id: "io_4", category: "Intra-Oral", label: "Patient Compliance Evaluation", checked: false, value: "" },
  { id: "io_5", category: "Intra-Oral", label: "Caries/Endo in Adjacent or Opposing Teeth", checked: false, value: "" },
  { id: "st_1", category: "Soft Tissue", label: "Keratinized Tissue Width (Attached Gingiva Band)", checked: false, value: "" },
  { id: "st_2", category: "Soft Tissue", label: "Gingival Biotype - Thin Scalloped / Thick Flat", checked: false, value: "" },
  { id: "st_3", category: "Soft Tissue", label: "Interdental Papilla Height & Tissue Contour", checked: false, value: "" },
  { id: "st_4", category: "Soft Tissue", label: "Frenum Attachments (High Muscle Pull)", checked: false, value: "" },
  { id: "st_5", category: "Soft Tissue", label: "Mucosal Pathology / Stomatitis / Lichen Planus", checked: false, value: "" },
  { id: "ht_1", category: "Hard Tissue", label: "Bone Quantity - Height & Ridge Width (CBCT)", checked: false, value: "" },
  { id: "ht_2", category: "Hard Tissue", label: "Bone Quality - Misch Density (D1 / D2 / D3 / D4)", checked: false, value: "" },
  { id: "ht_3", category: "Hard Tissue", label: "Vital Structures Safety Zone (IAN / Foramen / Sinus)", checked: false, value: "" },
  { id: "ht_4", category: "Hard Tissue", label: "Skeletal Relationships - VDO & Ridge Morphology", checked: false, value: "" },
];

const DEFAULT_TOOTH_CONDITIONS = [
  "Caries", "Grossly Decayed", "Pulp Exposure", "Root Piece", "Attrition",
  "Generalised Attrition", "Abrasion", "Erosion", "Mobility", "Grade I Mobility",
  "Grade II Mobility", "Grade III Mobility", "Generalised Periodontitis", "Recession",
  "Generalised Recession", "Fractured Cusp", "Periapical Abscess", "Impacted",
  "Missing", "Restoration Present", "Crown / Bridge",
];

const DEFAULT_MEDICAL_CONDITIONS = [
  "Allergy",
  "Anaemia",
  "Angiography",
  "Angioplasty",
  "Anti-platelet Therapy",
  "Arthritis",
  "Asthma",
  "Bisphosphonates / BRONJ",
  "CABG",
  "Carcinoma",
  "Dengue",
  "Diabetes",
  "Epilepsy",
  "Hepatitis",
  "HIV",
  "Hypertension",
  "Hypotension",
  "Kidney Ailment",
  "Leprosy",
  "Liver Ailment",
  "Lung Ailment",
  "Migraine",
  "Myocardial Infarction",
  "Pregnancy",
  "Steroid Therapy",
  "TB",
  "Thyroid"
];

const ADULT_TEETH = {
  q1: [18, 17, 16, 15, 14, 13, 12, 11],
  q2: [21, 22, 23, 24, 25, 26, 27, 28],
  q4: [48, 47, 46, 45, 44, 43, 42, 41],
  q3: [31, 32, 33, 34, 35, 36, 37, 38],
};

const DECIDUOUS_TEETH = {
  q5: [55, 54, 53, 52, 51],
  q6: [61, 62, 63, 64, 65],
  q8: [85, 84, 83, 82, 81],
  q7: [71, 72, 73, 74, 75],
};

const CARIOUS_SURFACES = [
  "Mesial", "Distal", "Buccal/Labial", "Lingual/Palatal", "Occlusal", "Root Surface"
];

const ORTHO_FINDINGS_OPTIONS = [
  "Crowding in Maxillary teeth",
  "Crowding in Mandibular Teeth",
  "Crowding in Maxillary & Mandibular Teeth",
  "Spacing in Maxillary teeth",
  "Spacing in Mandibular Teeth",
  "Spacing in Maxillary & Mandibular Teeth",
  "Proclined Maxillary teeth",
  "Proclined Mandibular Teeth",
  "Proclined Maxillary & Mandibular Teeth",
];

const BLOOD_TESTS_OPTIONS = [
  "CBC", "BSL (Random)", "BSL (Fasting)", "BSL (Post Prandial)",
  "HbA1C", "PT / INR", "LFT", "KFT", "Vit.D Level", "HBsAg", "HIV"
];

function ClinicalRecordsClientOnly() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();
  useEffect(() => {
    if (currentSession?.role?.toLowerCase() === "receptionist") {
      alert("Access Denied: Clinical Records are restricted to the Dentist.");
      navigate({ to: "/registration" });
    }
  }, [currentSession, navigate]);

  const [patients, setPatients] = useState<Patient[]>(() => {
    const pts = getLocalPatients();
    return Array.isArray(pts) ? pts : [];
  });
  const [records, setRecords] = useState<ClinicalRecord[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSendingWa, setIsSendingWa] = useState<string | null>(null);
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);
  const [universalWaPatient, setUniversalWaPatient] = useState<Patient | null>(null);

  const [ccPills, setCcPills] = useState(() => {
    try {
      const s = localStorage.getItem(CC_PILLS_STORAGE_KEY);
      return s ? JSON.parse(s) : DEFAULT_CC_PILLS;
    } catch { return DEFAULT_CC_PILLS; }
  });
  const [hopiPills, setHopiPills] = useState(() => {
    try {
      const s = localStorage.getItem(HOPI_PILLS_STORAGE_KEY);
      return s ? JSON.parse(s) : DEFAULT_HOPI_PILLS;
    } catch { return DEFAULT_HOPI_PILLS; }
  });
  const [isManagingPills, setIsManagingPills] = useState(false);
  const [newPillLabel, setNewPillLabel] = useState("");
  const [newPillText, setNewPillText] = useState("");
  const [newPillType, setNewPillType] = useState<"cc" | "hopi">("cc");

  const [medicalMaster, setMedicalMaster] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(MEDICAL_HISTORY_MASTER_KEY);
      const parsed = saved ? JSON.parse(saved) : DEFAULT_MEDICAL_CONDITIONS;
      return Array.isArray(parsed) ? parsed : DEFAULT_MEDICAL_CONDITIONS;
    } catch { return DEFAULT_MEDICAL_CONDITIONS; }
  });
  const [diagnosisMaster, setDiagnosisMaster] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(DIAGNOSIS_MASTER_KEY);
      const parsed = saved ? JSON.parse(saved) : MASTER_CONDITIONS;
      return Array.isArray(parsed) ? parsed : MASTER_CONDITIONS;
    } catch { return MASTER_CONDITIONS; }
  });
  const [toothConditionsMaster, setToothConditionsMaster] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(TOOTH_CONDITIONS_MASTER_KEY);
      const parsed = saved ? JSON.parse(saved) : DEFAULT_TOOTH_CONDITIONS;
      return Array.isArray(parsed) ? parsed : DEFAULT_TOOTH_CONDITIONS;
    } catch { return DEFAULT_TOOTH_CONDITIONS; }
  });
  const [toothConditionSearch, setToothConditionSearch] = useState("");

  const [implantChecklist, setImplantChecklist] = useState<ImplantChecklistItem[]>(() => {
    try {
      const saved = localStorage.getItem(IMPLANT_CHECKLIST_TEMPLATE_KEY);
      const parsed = saved ? JSON.parse(saved) : DEFAULT_IMPLANT_CHECKLIST;
      return Array.isArray(parsed) ? parsed : DEFAULT_IMPLANT_CHECKLIST;
    } catch { return DEFAULT_IMPLANT_CHECKLIST; }
  });
  const [editingChecklistId, setEditingChecklistId] = useState<string | null>(null);
  const [editingChecklistLabel, setEditingChecklistLabel] = useState("");
  const [newChecklistLabels, setNewChecklistLabels] = useState<Record<string, string>>({
    "Extra-Oral": "", "Intra-Oral": "", "Soft Tissue": "", "Hard Tissue": "",
  });

  const [examActiveTab, setExamActiveTab] = useState<"history" | "odontogram" | "implant" | "perio" | "investigations" | "diagnosis">("history");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [viewRecord, setViewRecord] = useState<ClinicalRecord | null>(null);

  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    return localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
  });

  // 🦷 रुग्णाच्या भूतकाळातील उपचारांचा रंगीत व्हिज्युअल इतिहास (सुरक्षित क्रमाने लोड)
  const patientToothHistoryMap = useMemo(() => {
    const map: Record<number, { type: "rct" | "extraction" | "crown" | "restoration"; label: string }> = {};
    if (!selectedPatientId || typeof window === "undefined") return map;
    try {
      const rawWd = localStorage.getItem("clinic_workdone_data");
      const list = rawWd ? JSON.parse(rawWd) : [];
      if (Array.isArray(list)) {
        list.forEach((w: any) => {
          if (String(w.patientId) === String(selectedPatientId)) {
            const toothNo = parseInt(String(w.toothNo || "").replace(/\D/g, ""), 10);
            if (!isNaN(toothNo) && toothNo > 10) {
              const text = String(w.procedureDone || "").toLowerCase();
              if (text.includes("extract") || text.includes("removal") || text.includes("दात काढणे")) {
                map[toothNo] = { type: "extraction", label: "Extracted" };
              } else if (text.includes("rct") || text.includes("root canal") || text.includes("रूट कॅनाल")) {
                map[toothNo] = { type: "rct", label: "RCT Done" };
              } else if (text.includes("crown") || text.includes("cap") || text.includes("bridge") || text.includes("कॅप")) {
                map[toothNo] = { type: "crown", label: "Crown / Cap" };
              } else if (text.includes("restoration") || text.includes("filling") || text.includes("composite") || text.includes("gic")) {
                map[toothNo] = { type: "restoration", label: "Restored" };
              }
            }
          }
        });
      }
    } catch (e) {
      console.error("Tooth history parse error:", e);
    }
    return map;
  }, [selectedPatientId]);
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => getActiveEpisodeId());

  const [chiefComplaint, setChiefComplaint] = useState("");
  const [historyOfPresentIllness, setHistoryOfPresentIllness] = useState("");
  const [selectedMedicalHistory, setSelectedMedicalHistory] = useState<string[]>([]);
  const [newMedicalInput, setNewMedicalInput] = useState("");
  const [medications, setMedications] = useState("");
  const [physicianName, setPhysicianName] = useState("");
  const [physicianContact, setPhysicianContact] = useState("");
  const [pastDentalHistory, setPastDentalHistory] = useState("");
  const [extraoralExam, setExtraoralExam] = useState("");
  const [dentitionType, setDentitionType] = useState<"Adult" | "Deciduous" | "Mixed">("Adult");
  const [maxillaArchState, setMaxillaArchState] = useState<"Dentulous" | "Edentulous">("Dentulous");
  const [mandibleArchState, setMandibleArchState] = useState<"Dentulous" | "Edentulous">("Dentulous");

  const [odontogramData, setOdontogramData] = useState<Record<string, any>>({});
  const [activeTooth, setActiveTooth] = useState<number | null>(null);
  const [batchSelectedTeeth, setBatchSelectedTeeth] = useState<number[]>([]);
  const [odontogramViewMode, setOdontogramViewMode] = useState<"classic" | "modbl">("classic");
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [editingConditionName, setEditingConditionName] = useState<string | null>(null);
  const [editingConditionValue, setEditingConditionValue] = useState("");
  const [manualToothInput, setManualToothInput] = useState("");
  const [iopaToothInput, setIopaToothInput] = useState("");
  const [iopaTeeth, setIopaTeeth] = useState<string[]>([]);
  const [selectedRadiographs, setSelectedRadiographs] = useState<string[]>([]);
  const [cbctSelection, setCbctSelection] = useState<string>("");
  const [cbctToothNo, setCbctToothNo] = useState("");
  const [selectedBloodTests, setSelectedBloodTests] = useState<string[]>([]);
  const [otherBloodTest, setOtherBloodTest] = useState("");
  const [otherRadiograph, setOtherRadiograph] = useState("");
  const [vitals, setVitals] = useState({ heartRate: "", pulse: "", bloodPressure: "", respiratoryRate: "" });
  const [periodontalNotes, setPeriodontalNotes] = useState("");
  const [occlusionNotes, setOcclusionNotes] = useState("");
  const [orthodonticFindings, setOrthodonticFindings] = useState<string[]>([]);
  const [otherOrthoFinding, setOtherOrthoFinding] = useState("");
  const [diagnosisList, setDiagnosisList] = useState<string[]>([]);
  const [diagnosisInput, setDiagnosisInput] = useState("");
  const [prognosisData, setPrognosisData] = useState<{ Endodontic?: { status: string; notes: string }; Restorative?: { status: string; notes: string }; Periodontal?: { status: string; notes: string }; }>({});
  const [clinicalNotes, setClinicalNotes] = useState("");

  const broadcastChartedTeeth = (data: Record<string, any>) => {
    const activeTeeth = Object.keys(data || {})
      .filter((k) => data[k]?.selected)
      .map(Number)
      .sort((a, b) => a - b);
    localStorage.setItem(CHARTED_TEETH_KEY, JSON.stringify(activeTeeth));
    window.dispatchEvent(new Event("clinic_charted_teeth_changed"));
  };

  const handleShareRecordWhatsApp = (rec: ClinicalRecord) => {
    if (!rec) return;
    const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
    let targetPat = findPatientMatch(safePts, rec.patientId);
    if (!targetPat) {
      targetPat = {
        id: rec.patientId || `pat_${Date.now()}`,
        name: "Patient",
        registrationId: "—",
        mobile: "",
      } as Patient;
    }
    setActivePatientId(targetPat.id);
    localStorage.setItem("clinic_active_patient_id", targetPat.id);
    setUniversalWaPatient(targetPat);
    setIsUniversalWaOpen(true);
  };

  const syncGlobalPatientId = (patId: string) => {
    setSelectedPatientId(patId);
    setActivePatientId(patId);
    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", patId);
      window.dispatchEvent(new Event("clinic_active_patient_changed"));
    }
  };

  const loadExistingRecordIntoForm = (rec: ClinicalRecord) => {
    try {
      setEditingRecordId(rec.id);
      syncGlobalPatientId(rec.patientId);
      setCurrentEpisodeId(rec.episodeId || null);
      setActiveEpisodeId(rec.episodeId || null);
      setExamActiveTab("history");
      setChiefComplaint(rec.chiefComplaint || "");
      setHistoryOfPresentIllness(rec.historyOfPresentIllness || "");
      setSelectedMedicalHistory(Array.isArray(rec.pastMedicalHistory) ? rec.pastMedicalHistory : []);
      setMedications(rec.medications || "");
      setPhysicianName(rec.physicianName || "");
      setPhysicianContact(rec.physicianContact || "");
      setPastDentalHistory(rec.pastDentalHistory || "");
      setExtraoralExam(rec.extraoralExamination || "");
      const oData = rec.odontogramData || {};
      setOdontogramData(oData);
      broadcastChartedTeeth(oData);
      const keys = Object.keys(oData);
      setActiveTooth(keys.length > 0 ? Number(keys[0]) : null);
      setBatchSelectedTeeth([]);
      setIsBatchMode(false);
      if (rec.dentitionType === "Edentulous") {
        setMaxillaArchState("Edentulous");
        setMandibleArchState("Edentulous");
      } else {
        setMaxillaArchState(rec.softTissueExamination?.includes("Maxilla: Edentulous") ? "Edentulous" : "Dentulous");
        setMandibleArchState(rec.softTissueExamination?.includes("Mandible: Edentulous") ? "Edentulous" : "Dentulous");
      }
      setPeriodontalNotes(rec.periodontalStatus || "");
      setOcclusionNotes(rec.occlusion || "");
      setOrthodonticFindings(Array.isArray(rec.orthodonticFindings) ? rec.orthodonticFindings : []);
      setDiagnosisList(Array.isArray(rec.diagnosis) ? rec.diagnosis : []);
      setClinicalNotes(rec.clinicalNotes || "");
      setVitals({
        heartRate: rec.vitals?.heartRate || "",
        pulse: rec.vitals?.pulse || "",
        bloodPressure: rec.vitals?.bloodPressure || "",
        respiratoryRate: rec.vitals?.respiratoryRate || "",
      });
      const rads = Array.isArray(rec.investigations?.radiographs) ? rec.investigations!.radiographs : [];
      const plainRads = rads.filter((r) => r && typeof r === 'string' && !r.startsWith("IOPA:") && !r.startsWith("CBCT:"));
      setSelectedRadiographs(plainRads);
      const iopaEntry = rads.find((r) => r && typeof r === 'string' && r.startsWith("IOPA:"));
      if (iopaEntry) {
        const teethStr = iopaEntry.replace("IOPA: Teeth ", "").trim();
        setIopaTeeth(teethStr ? teethStr.split(", ") : []);
      } else {
        setIopaTeeth([]);
      }
      const cbctEntry = rads.find((r) => r && typeof r === 'string' && r.startsWith("CBCT:"));
      if (cbctEntry) {
        setCbctSelection(cbctEntry.replace("CBCT: ", "").trim());
      } else {
        setCbctSelection("");
      }
      setSelectedBloodTests(Array.isArray(rec.investigations?.blood) ? rec.investigations!.blood : []);
    } catch (e) {
      console.error("Clinical Record Map Error:", e);
    } finally {
      setIsFormOpen(true);
    }
  };

  const handleOpenNewExam = (patIdToUse?: string, currentRecs = records) => {
    try {
      let localPts = patients;
      try {
        const rawPts = localStorage.getItem("clinic_patients_data");
        if (rawPts) {
          const parsed = JSON.parse(rawPts);
          if (Array.isArray(parsed) && parsed.length > 0) {
            localPts = parsed;
            setPatients(parsed);
          }
        }
      } catch {}

      const pId = patIdToUse || localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
      if (pId) {
        setSelectedPatientId(pId);
        syncGlobalPatientId(pId);
        
        let safeEps = Array.isArray(episodes) ? episodes : [];
        try {
          const rawEps = localStorage.getItem("clinic_episodes_data");
          if (rawEps) safeEps = JSON.parse(rawEps);
        } catch {}
        
        const patEps = safeEps.filter(e => String(e.patientId) === String(pId));
        const activeEp = patEps.find(e => e.status === "Active") ||
          (patEps.length > 0 ? [...patEps].sort((a, b) => new Date(b.startDate || 0).getTime() - new Date(a.startDate || 0).getTime())[0] : undefined);
        if (activeEp) {
          setCurrentEpisodeId(activeEp.id);
          setActiveEpisodeId(activeEp.id);
        }
        const safeRecs = Array.isArray(currentRecs) ? currentRecs : [];
        const existingTodayId = getSameDayClinicalRecordId(safeRecs, pId);
        if (existingTodayId) {
          const existingRecord = safeRecs.find((r) => r.id === existingTodayId);
          if (existingRecord) {
            loadExistingRecordIntoForm(existingRecord);
            return;
          }
        }
      }
      setEditingRecordId(null);
      setExamActiveTab("history");
      setChiefComplaint("");
      setHistoryOfPresentIllness("");
      const safePts = Array.isArray(patients) ? patients : [];
      const existingPat = safePts.find(p => String(p.id) === String(pId));
      let prefilledMedical: string[] = [];
      if (existingPat && (existingPat as any).medicalHistory) {
        const mHist = (existingPat as any).medicalHistory;
        if (Array.isArray(mHist)) prefilledMedical = mHist;
        else if (typeof mHist === "string") {
          prefilledMedical = mHist.replace(/[\[\]"']/g, "").split(/[,;]+/).map((s: string) => s.trim()).filter(Boolean);
        }
      }
      setSelectedMedicalHistory(prefilledMedical);
      setMedications("");
      setPhysicianName("");
      setPhysicianContact("");
      setPastDentalHistory("");
      setExtraoralExam("");
      setDentitionType("Adult");
      setMaxillaArchState("Dentulous");
      setMandibleArchState("Dentulous");
      setOdontogramData({});
      broadcastChartedTeeth({});
      setActiveTooth(null);
      setBatchSelectedTeeth([]);
      setIsBatchMode(false);
      setManualToothInput("");
      setIopaTeeth([]);
      setSelectedRadiographs([]);
      setCbctSelection("");
      setCbctToothNo("");
      setSelectedBloodTests([]);
      setOtherBloodTest("");
      setOtherRadiograph("");
      setVitals({ heartRate: "", pulse: "", bloodPressure: "", respiratoryRate: "" });
      setPeriodontalNotes("");
      setOcclusionNotes("");
      setOrthodonticFindings([]);
      setOtherOrthoFinding("");
      setDiagnosisList([]);
      setPrognosisData({});
      setClinicalNotes("");
      setToothConditionSearch("");
      setImplantChecklist(implantChecklist.map((item) => ({ ...item, checked: false, value: "" })));
    } catch (err) {
      console.error("Clinical Record Init Error:", err);
    } finally {
      setIsFormOpen(true);
    }
  };

  useEffect(() => {
    async function fetchData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        const cloudRecs = await syncClinicalRecordsFromCloud().catch(() => []);
        const cloudEps = await syncEpisodesFromCloud().catch(() => []);
        setPatients(Array.isArray(cloudPts) ? cloudPts : []);
        setRecords(Array.isArray(cloudRecs) ? cloudRecs : []);
        setEpisodes(Array.isArray(cloudEps) ? cloudEps : []);
      } catch (e) {
        console.error("Failed to sync clinical data:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  useEffect(() => {
    localStorage.setItem(CC_PILLS_STORAGE_KEY, JSON.stringify(ccPills));
  }, [ccPills]);
  useEffect(() => {
    localStorage.setItem(HOPI_PILLS_STORAGE_KEY, JSON.stringify(hopiPills));
  }, [hopiPills]);
  useEffect(() => {
    localStorage.setItem(MEDICAL_HISTORY_MASTER_KEY, JSON.stringify(medicalMaster));
  }, [medicalMaster]);
  useEffect(() => {
    localStorage.setItem(DIAGNOSIS_MASTER_KEY, JSON.stringify(diagnosisMaster));
  }, [diagnosisMaster]);
  useEffect(() => {
    localStorage.setItem(TOOTH_CONDITIONS_MASTER_KEY, JSON.stringify(toothConditionsMaster));
  }, [toothConditionsMaster]);

  useEffect(() => {
    if (!loading) {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        syncGlobalPatientId(lockedId);
        setCurrentEpisodeId(getActiveEpisodeId());
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_exam");
      const directEditId = localStorage.getItem("clinic_direct_edit_clinical_id");

      if (directEditId) {
        localStorage.removeItem("clinic_direct_edit_clinical_id");
        const matchRec = records.find((r) => String(r.id) === String(directEditId));
        if (matchRec) {
          loadExistingRecordIntoForm(matchRec);
        } else {
          handleOpenNewExam(lockedId || "", records);
        }
      } else if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_exam");
        handleOpenNewExam(lockedId || "", records);
      }
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) syncGlobalPatientId(lockedId);
      setCurrentEpisodeId(getActiveEpisodeId());
      handleOpenNewExam(lockedId || "", records);
    };
    const handlePatientChange = () => {
      setCurrentEpisodeId(getActiveEpisodeId());
    };
    window.addEventListener("clinic_active_patient_changed", handlePatientChange);
    window.addEventListener("clinic_trigger_exam_modal", handleTrigger);
    return () => {
      window.removeEventListener("clinic_trigger_exam_modal", handleTrigger);
      window.removeEventListener("clinic_active_patient_changed", handlePatientChange);
    };
  }, [records]);

  const handleAddCustomPill = () => {
    if (!newPillLabel.trim() || !newPillText.trim()) return;
    const item = {
      id: `pill_${Date.now()}`,
      label: newPillLabel.trim(),
      text: newPillText.trim(),
    };
    if (newPillType === "cc") setCcPills([...ccPills, item]);
    else setHopiPills([...hopiPills, item]);
    setNewPillLabel("");
    setNewPillText("");
  };

  const handleDeletePill = (type: "cc" | "hopi", id: string) => {
    if (type === "cc") setCcPills(ccPills.filter((p: any) => p.id !== id));
    else setHopiPills(hopiPills.filter((p: any) => p.id !== id));
  };

  const handleAddMedicalHistory = (cond: string) => {
    const trimmed = cond.trim();
    if (!trimmed) return;
    if (!selectedMedicalHistory.includes(trimmed)) setSelectedMedicalHistory([...selectedMedicalHistory, trimmed]);
    if (!medicalMaster.includes(trimmed)) setMedicalMaster([...medicalMaster, trimmed]);
    setNewMedicalInput("");
  };

  const handleAddDiagnosis = (diag: string) => {
    const trimmed = diag.trim();
    if (!trimmed) return;
    if (!diagnosisList.includes(trimmed)) setDiagnosisList([...diagnosisList, trimmed]);
    if (!diagnosisMaster.includes(trimmed)) setDiagnosisMaster([...diagnosisMaster, trimmed]);
    setDiagnosisInput("");
  };

  const handleDeleteMasterDiagnosis = (diag: string) => {
    setDiagnosisMaster(diagnosisMaster.filter((d) => d !== diag));
    setDiagnosisList(diagnosisList.filter((d) => d !== diag));
  };

  const handleAddConditionTagToTooth = (toothNo: number, tag: string) => {
    const key = toothNo.toString();
    const existing = odontogramData[key] || { selected: true, tender: false, cariousSurfaces: [], notes: "" };
    const currentNotes = existing.notes || "";
    const noteItems = currentNotes ? currentNotes.split(", ").map((s: string) => s.trim()) : [];
    if (!noteItems.includes(tag)) {
      const updatedNotes = noteItems.length > 0 ? `${currentNotes}, ${tag}` : tag;
      const updatedData = {
        ...odontogramData,
        [key]: { ...existing, selected: true, notes: updatedNotes },
      };
      setOdontogramData(updatedData);
      broadcastChartedTeeth(updatedData);
    }
  };

  const handleRemoveConditionTagFromTooth = (toothNo: number, tagToRemove: string) => {
    const key = toothNo.toString();
    const existing = odontogramData[key];
    if (!existing) return;
    const currentNotes = existing.notes || "";
    const updatedNotes = currentNotes
      .split(", ")
      .map((s: string) => s.trim())
      .filter((s: string) => s !== tagToRemove)
      .join(", ");
    const shouldKeep = updatedNotes || existing.tender || (existing.cariousSurfaces && existing.cariousSurfaces.length > 0);
    let updatedData = { ...odontogramData };
    if (!shouldKeep) {
      delete updatedData[key];
    } else {
      updatedData[key] = { ...existing, notes: updatedNotes };
    }
    setOdontogramData(updatedData);
    broadcastChartedTeeth(updatedData);
  };

  const handleRemoveConditionFromAllTeeth = (conditionTag: string) => {
    if (!confirm(`Remove "${conditionTag}" from all assigned teeth?`)) return;
    let updatedData = { ...odontogramData };
    Object.keys(updatedData).forEach((k) => {
      const existing = updatedData[k];
      if (existing?.notes && existing.notes.includes(conditionTag)) {
        const remaining = existing.notes
          .split(", ")
          .map((s: string) => s.trim())
          .filter((s: string) => s !== conditionTag)
          .join(", ");
        const shouldKeep = remaining || existing.tender || (existing.cariousSurfaces && existing.cariousSurfaces.length > 0);
        if (!shouldKeep) {
          delete updatedData[k];
        } else {
          updatedData[k] = { ...existing, notes: remaining };
        }
      }
    });
    setOdontogramData(updatedData);
    broadcastChartedTeeth(updatedData);
  };

  const handleDeleteMasterToothCondition = (cond: string) => {
    setToothConditionsMaster(toothConditionsMaster.filter((c) => c !== cond));
    if (activeTooth) handleRemoveConditionTagFromTooth(activeTooth, cond);
  };

  const handleSaveAsTypeCondition = () => {
    const trimmed = toothConditionSearch.trim();
    if (!trimmed) return;
    if (!toothConditionsMaster.includes(trimmed)) setToothConditionsMaster([...toothConditionsMaster, trimmed]);
    if (activeTooth) handleAddConditionTagToTooth(activeTooth, trimmed);
    setToothConditionSearch("");
  };

  const handleBatchStampCondition = (conditionTag: string) => {
    if (batchSelectedTeeth.length === 0) {
      alert("Please select one or more teeth on the arch first.");
      return;
    }
    let updatedData = { ...odontogramData };
    batchSelectedTeeth.forEach((t) => {
      const k = t.toString();
      const existing = updatedData[k] || { selected: true, tender: false, cariousSurfaces: [], notes: "" };
      const currentNotes = existing.notes || "";
      const noteItems = currentNotes ? currentNotes.split(", ").map((s: string) => s.trim()) : [];
      if (!noteItems.includes(conditionTag)) {
        const newNotes = noteItems.length > 0 ? `${currentNotes}, ${conditionTag}` : conditionTag;
        updatedData[k] = { ...existing, selected: true, notes: newNotes };
      }
    });
    setOdontogramData(updatedData);
    broadcastChartedTeeth(updatedData);
    setBatchSelectedTeeth([]);
  };

  const handleBatchSelectArch = (arch: "upper" | "lower" | "anteriors" | "all" | "clear") => {
    if (arch === "clear") {
      setBatchSelectedTeeth([]);
      return;
    }
    let teeth: number[] = [];
    if (arch === "upper") teeth = [...ADULT_TEETH.q1, ...ADULT_TEETH.q2];
    else if (arch === "lower") teeth = [...ADULT_TEETH.q4, ...ADULT_TEETH.q3];
    else if (arch === "anteriors") teeth = [13, 12, 11, 21, 22, 23, 43, 42, 41, 31, 32, 33];
    else if (arch === "all") teeth = [...ADULT_TEETH.q1, ...ADULT_TEETH.q2, ...ADULT_TEETH.q4, ...ADULT_TEETH.q3];
    setBatchSelectedTeeth(Array.from(new Set([...batchSelectedTeeth, ...teeth])));
    setIsBatchMode(true);
  };

  const handleToothClick = (toothNo: number) => {
    if (isBatchMode) {
      if (batchSelectedTeeth.includes(toothNo)) {
        setBatchSelectedTeeth(batchSelectedTeeth.filter((t) => t !== toothNo));
      } else {
        setBatchSelectedTeeth([...batchSelectedTeeth, toothNo]);
      }
    } else {
      const key = toothNo.toString();
      const existing = odontogramData[key];

      if (activeTooth === toothNo) {
        // जर या दातावर काहीही नोंद केली नसेल, तर पूर्णपणे डी-सिलेक्ट करून डिलीट करणे
        const hasSurfaces = existing?.cariousSurfaces && existing.cariousSurfaces.length > 0;
        const hasNotes = Boolean(existing?.notes?.trim());
        const isTender = Boolean(existing?.tender);

        if (!hasSurfaces && !hasNotes && !isTender) {
          const copy = { ...odontogramData };
          delete copy[key];
          setOdontogramData(copy);
          broadcastChartedTeeth(copy);
        }
        setActiveTooth(null);
      } else {
        if (!existing) {
          const updated = {
            ...odontogramData,
            [key]: { selected: true, tender: false, cariousSurfaces: [], notes: "" },
          };
          setOdontogramData(updated);
          broadcastChartedTeeth(updated);
        }
        setActiveTooth(toothNo);
      }
    }
  };

  const handleAddManualTooth = () => {
    const tNum = parseInt(manualToothInput.trim(), 10);
    if (!tNum || isNaN(tNum)) return;
    const key = tNum.toString();
    const updated = {
      ...odontogramData,
      [key]: { selected: true, tender: false, cariousSurfaces: [], notes: "" },
    };
    setOdontogramData(updated);
    broadcastChartedTeeth(updated);
    setActiveTooth(tNum);
    setManualToothInput("");
  };

  const handleUpdateToothField = (toothNo: number, field: string, value: any) => {
    const key = toothNo.toString();
    const existing = odontogramData[key] || { selected: true, tender: false, cariousSurfaces: [], notes: "" };
    const updated = {
      ...odontogramData,
      [key]: { ...existing, [field]: value },
    };
    setOdontogramData(updated);
    broadcastChartedTeeth(updated);
  };

  const handleToggleSurface = (toothNo: number, surface: string) => {
    const key = toothNo.toString();
    const existing = odontogramData[key] || { selected: true, tender: false, cariousSurfaces: [], notes: "" };
    const surfaces = Array.isArray(existing.cariousSurfaces) ? existing.cariousSurfaces : [];
    const updatedSurfaces = surfaces.includes(surface)
      ? surfaces.filter((s: string) => s !== surface)
      : [...surfaces, surface];

    const updatedData = {
      ...odontogramData,
      [key]: {
        ...existing,
        selected: true,
        cariousSurfaces: updatedSurfaces,
      },
    };

    setOdontogramData(updatedData);
    broadcastChartedTeeth(updatedData);
    setActiveTooth(toothNo);
  };

  const handleRemoveToothFromChart = (toothNo: number) => {
    const key = toothNo.toString();
    const copy = { ...odontogramData };
    delete copy[key];
    setOdontogramData(copy);
    broadcastChartedTeeth(copy);
    const remainingKeys = Object.keys(copy).filter((k) => copy[k]?.selected);
    setActiveTooth(remainingKeys.length > 0 ? Number(remainingKeys[remainingKeys.length - 1]) : null);
  };

  const handleToggleToothIopa = (toothNo: number) => {
    const tStr = toothNo.toString();
    if (iopaTeeth.includes(tStr)) {
      setIopaTeeth(iopaTeeth.filter((t) => t !== tStr));
    } else {
      setIopaTeeth([...iopaTeeth, tStr]);
    }
  };

  const handleSyncChartedTeethToIOPA = () => {
    const teeth = Object.keys(odontogramData).filter((k) => odontogramData[k]?.selected);
    if (teeth.length === 0) {
      alert("No teeth charted in Odontogram yet.");
      return;
    }
    const combined = Array.from(new Set([...iopaTeeth, ...teeth]));
    setIopaTeeth(combined);
  };

  const handleToggleChecklistItem = (id: string) => {
    setImplantChecklist(implantChecklist.map((item) => item.id === id ? { ...item, checked: !item.checked } : item));
  };

  const handleUpdateChecklistValue = (id: string, value: string) => {
    setImplantChecklist(implantChecklist.map((item) => item.id === id ? { ...item, value } : item));
  };

  const handleAddNewChecklistParameter = async (cat: "Extra-Oral" | "Intra-Oral" | "Soft Tissue" | "Hard Tissue") => {
    const label = (newChecklistLabels[cat] || "").trim();
    if (!label) return;
    const newItem: ImplantChecklistItem = {
      id: `ic_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      category: cat,
      label,
      checked: false,
      value: "",
    };
    const updated = [...implantChecklist, newItem];
    setImplantChecklist(updated);
    localStorage.setItem(IMPLANT_CHECKLIST_TEMPLATE_KEY, JSON.stringify(updated));
    setNewChecklistLabels({ ...newChecklistLabels, [cat]: "" });
    try {
      await supabase.from("clinic_settings").upsert({
        key: "implant_checklist_template",
        value: updated,
        updated_at: new Date().toISOString(),
      });
    } catch (e) { }
  };

  const handleSaveEditChecklistLabel = async (id: string) => {
    if (!editingChecklistLabel.trim()) return;
    const updated = implantChecklist.map((item) =>
      item.id === id ? { ...item, label: editingChecklistLabel.trim() } : item
    );
    setImplantChecklist(updated);
    localStorage.setItem(IMPLANT_CHECKLIST_TEMPLATE_KEY, JSON.stringify(updated));
    setEditingChecklistId(null);
    setEditingChecklistLabel("");
    try {
      await supabase.from("clinic_settings").upsert({
        key: "implant_checklist_template",
        value: updated,
        updated_at: new Date().toISOString(),
      });
    } catch (e) { }
  };

  const handleDeleteChecklistItem = async (item: ImplantChecklistItem) => {
    const confirmation = prompt(`SAFETY CHECK: Are you sure you want to permanently delete "${item.label}" from this checklist template?\n\nType YES to confirm:`);
    if (confirmation !== "YES" && confirmation !== "yes") {
      return;
    }
    const updated = implantChecklist.filter((i) => i.id !== item.id);
    setImplantChecklist(updated);
    localStorage.setItem(IMPLANT_CHECKLIST_TEMPLATE_KEY, JSON.stringify(updated));
    try {
      await supabase.from("clinic_settings").upsert({
        key: "implant_checklist_template",
        value: updated,
        updated_at: new Date().toISOString(),
      });
    } catch (e) { }
  };

  const handleSaveClinicalRecord = async (targetDestination: "none" | "reports" | "treatment_plan" = "none") => {
    if (!selectedPatientId) {
      alert("Please select or search a registered patient first.");
      return;
    }
    if (!chiefComplaint.trim()) {
      alert("Chief Complaint is mandatory (*).");
      return;
    }

    const allOrthoFindings = [
      ...orthodonticFindings,
      ...(otherOrthoFinding.trim() ? [otherOrthoFinding.trim()] : []),
    ];

    const activeChecklistEntries = implantChecklist
      .filter((item) => item.checked || item.value.trim().length > 0)
      .map((item) => `${item.label}: ${item.value || (item.checked ? "Checked (OK)" : "N/A")}`);

    let compiledClinicalNotes = clinicalNotes;
    if (activeChecklistEntries.length > 0) {
      const checklistSummary = `[Implant Pre-requisites: ${activeChecklistEntries.join("; ")}]`;
      compiledClinicalNotes = compiledClinicalNotes ? `${compiledClinicalNotes} | ${checklistSummary}` : checklistSummary;
    }

    compiledClinicalNotes = compiledClinicalNotes.replace(/\|\s*\[Arch Status - [^\]]+\]/gi, "").replace(/\[Arch Status - [^\]]+\]/gi, "").trim();
    if (maxillaArchState === "Edentulous" || mandibleArchState === "Edentulous") {
      const archStatusSummary = `[Arch Status - Maxilla: ${maxillaArchState}, Mandible: ${mandibleArchState}]`;
      compiledClinicalNotes = compiledClinicalNotes ? `${compiledClinicalNotes} | ${archStatusSummary}` : archStatusSummary;
    }

    const recordId = editingRecordId || `rec_${Date.now()}`;
    const originalRecord = records.find(r => r.id === editingRecordId);
    const recordDate = originalRecord ? originalRecord.date : new Date().toISOString().split("T")[0];

    const currentChartedTeeth = Object.keys(odontogramData || {})
      .filter((k) => odontogramData[k]?.selected)
      .map(Number)
      .sort((a, b) => a - b);
    localStorage.setItem(CHARTED_TEETH_KEY, JSON.stringify(currentChartedTeeth));

    const newRecord: ClinicalRecord = {
      id: recordId,
      episodeId: currentEpisodeId || undefined,
      patientId: selectedPatientId,
      date: recordDate,
      chiefComplaint: chiefComplaint.trim(),
      historyOfPresentIllness: historyOfPresentIllness.trim(),
      pastMedicalHistory: Array.isArray(selectedMedicalHistory) ? selectedMedicalHistory : [],
      medications: medications.trim(),
      physicianName: physicianName.trim(),
      physicianContact: physicianContact.trim(),
      pastDentalHistory: pastDentalHistory.trim(),
      extraoralExamination: extraoralExam.trim(),
      dentitionType: maxillaArchState === "Edentulous" && mandibleArchState === "Edentulous" ? "Edentulous" : dentitionType,
      odontogramData: odontogramData || {},
      investigations: {
        radiographs: [
          ...selectedRadiographs,
          ...(iopaTeeth.length ? [`IOPA: Teeth ${iopaTeeth.join(", ")}`] : []),
          ...(cbctSelection ? [`CBCT: ${cbctSelection} ${cbctToothNo ? `(#${cbctToothNo})` : ""}`] : []),
          ...(otherRadiograph.trim() ? [otherRadiograph.trim()] : []),
        ],
        blood: [
          ...selectedBloodTests,
          ...(otherBloodTest.trim() ? [otherBloodTest.trim()] : []),
        ],
      },
      vitals: vitals || { heartRate: "", pulse: "", bloodPressure: "", respiratoryRate: "" },
      softTissueExamination: `Maxilla: ${maxillaArchState}, Mandible: ${mandibleArchState}`,
      periodontalStatus: periodontalNotes.trim(),
      occlusion: occlusionNotes.trim(),
      orthodonticFindings: allOrthoFindings,
      diagnosis: Array.isArray(diagnosisList) ? diagnosisList : [],
      prognosis: Object.entries(prognosisData || {}).map(([cat, val]) => ({
        category: cat as any,
        status: (val as any).status as any,
        notes: (val as any).notes || "",
      })),
      recallPeriod: "Not Specified",
      clinicalNotes: compiledClinicalNotes,
    };

    let updatedRecords: ClinicalRecord[];
    if (editingRecordId) {
      updatedRecords = records.map((r) => (r.id === editingRecordId ? newRecord : r));
    } else {
      updatedRecords = [newRecord, ...records];
    }
    setRecords(updatedRecords);
    localStorage.setItem(CLINICAL_RECORDS_KEY, JSON.stringify(updatedRecords));

    const activePat = patients.find(p => String(p.id) === String(selectedPatientId));
    if (activePat) {
      const updatedPat: any = {
        ...activePat,
        medicalHistory: selectedMedicalHistory,
        chartedTeeth: currentChartedTeeth,
        treatmentCharges: activePat.treatmentCharges ?? 0,
      };
      const updatedPts = patients.map((p) => (p.id === updatedPat.id ? updatedPat : p));
      setPatients(updatedPts);
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPts));
      upsertPatientToCloud(updatedPat).catch(e => console.error("Cloud patient sync failed", e));
    }

    syncGlobalPatientId(selectedPatientId);
    window.dispatchEvent(new Event("clinic_charted_teeth_changed"));
    setIsFormOpen(false);

    try {
      await upsertClinicalRecordToCloud(newRecord);
    } catch (e) {
      console.error("Cloud clinical record sync failed", e);
    }

    if (targetDestination === "reports") {
      setActivePatientId(selectedPatientId);
      setActiveEpisodeId(currentEpisodeId || null);
      localStorage.setItem("clinic_active_patient_id", selectedPatientId);
      if (currentEpisodeId) localStorage.setItem("clinic_active_episode_id", currentEpisodeId);
      localStorage.setItem("clinic_auto_open_report", "true");
      navigate({ to: "/reports" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_active_patient_changed"));
        window.dispatchEvent(new Event("clinic_trigger_report_modal"));
      }, 60);
    } else if (targetDestination === "treatment_plan") {
      // 🦷 ओडोन्टोग्राममधील दात, पृष्ठभाग आणि उपचार ड्राफ्ट पेलोड तयार करणे
      try {
        const odontDraftPayload = {
          patientId: selectedPatientId,
          timestamp: Date.now(),
          teethData: odontogramData || {},
        };
        localStorage.setItem("clinic_pending_odontogram_treatment_draft", JSON.stringify(odontDraftPayload));
      } catch (e) {
        console.error("Failed to save odontogram draft payload:", e);
      }

      setActivePatientId(selectedPatientId);
      setActiveEpisodeId(currentEpisodeId || null);
      localStorage.setItem("clinic_active_patient_id", selectedPatientId);
      if (currentEpisodeId) localStorage.setItem("clinic_active_episode_id", currentEpisodeId);
      localStorage.setItem("clinic_auto_open_treatment_plan", "true");
      navigate({ to: "/treatment-plan" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_active_patient_changed"));
        window.dispatchEvent(new Event("clinic_trigger_treatment_plan_modal"));
      }, 60);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    await deleteClinicalRecordFromCloud(recordId);
    const updatedRecords = await syncClinicalRecordsFromCloud();
    setRecords(Array.isArray(updatedRecords) ? updatedRecords : []);
    localStorage.setItem(CLINICAL_RECORDS_KEY, JSON.stringify(updatedRecords));
    window.dispatchEvent(new Event("clinic_active_patient_changed"));
  };

  const safeSearchTerm = ledgerSearch.toLowerCase().trim();
  const filteredRecords = records.filter((r) => {
    if (!safeSearchTerm) return true;
    const pat = patients.find((p) => String(p.id) === String(r.patientId));
    return (
      (pat?.name || "").toLowerCase().includes(safeSearchTerm) ||
      (pat?.registrationId || "").toLowerCase().includes(safeSearchTerm) ||
      (r.chiefComplaint || "").toLowerCase().includes(safeSearchTerm) ||
      (r.date || "").includes(safeSearchTerm)
    );
  });

  const renderToothCircle = (t: number, isDeciduous: boolean = false) => {
    const toothEntry = odontogramData[t.toString()];
    const isCharted = toothEntry?.selected;
    const isTender = toothEntry?.tender;
    const hasIopa = iopaTeeth.includes(t.toString());
    const isFocused = activeTooth === t;
    const isInBatch = batchSelectedTeeth.includes(t);
    const notesLower = (toothEntry?.notes || "").toLowerCase();

    // 🎨 थेट फॉर्ममध्ये चिन्हांकित केलेली स्थिती किंवा जुना इतिहास तपासणे
    const isRct = notesLower.includes("rct done") || notesLower.includes("root canal done");
    const isCrown = notesLower.includes("crown present") || notesLower.includes("cap present") || notesLower.includes("bridge present");
    const isExtracted = notesLower.includes("missing") || notesLower.includes("extracted");
    const isRestored = notesLower.includes("restoration present") || notesLower.includes("filled");

    let dynamicColorClass = isDeciduous
      ? "bg-purple-50 text-purple-900 border-purple-300 hover:border-purple-600"
      : "bg-sky-50 text-sky-900 border-sky-300 hover:border-sky-600";

    if (isRct) {
      dynamicColorClass = "bg-emerald-500 text-white border-emerald-600 font-extrabold shadow-xs";
    } else if (isCrown) {
      dynamicColorClass = "bg-purple-600 text-white border-purple-700 font-extrabold shadow-xs";
    } else if (isExtracted) {
      dynamicColorClass = "bg-slate-300 text-slate-500 border-slate-400 line-through opacity-60";
    } else if (isRestored) {
      dynamicColorClass = "bg-blue-600 text-white border-blue-700 font-extrabold shadow-xs";
    }

    return (
      <div key={t} className="relative">
        <button
          type="button"
          onClick={() => handleToothClick(t)}
          title={`Tooth FDI #${t} ${history ? `· History: ${history.label}` : ""}`}
          className={`grid size-8 place-items-center rounded-full font-mono text-[11px] font-bold transition border-2 cursor-pointer ${
            isFocused
              ? "ring-2 ring-primary ring-offset-1 scale-105"
              : isInBatch
                ? "ring-2 ring-amber-500 ring-offset-1 scale-105 bg-amber-400 text-white border-amber-600 shadow-sm"
                : ""
          } ${
            isTender
              ? "bg-red-500 text-white border-red-600 shadow-xs ring-2 ring-red-400 animate-pulse"
              : isCharted && !isInBatch
                ? isDeciduous
                  ? "bg-purple-600 text-white border-purple-700 shadow-xs"
                  : "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                : !isInBatch
                  ? dynamicColorClass
                  : ""
          }`}
        >
          {t}
        </button>
        {hasIopa && (
          <span className="absolute -top-1 -right-1 size-3 bg-blue-600 border border-white rounded-full flex items-center justify-center text-[7px] text-white font-black" title="IOPA Ordered">
            X
          </span>
        )}
        
      </div>
    );
  };

  const selectedTeethList = Object.keys(odontogramData || {})
    .filter((k) => odontogramData[k]?.selected)
    .map(Number)
    .sort((a, b) => a - b);

  const activeToothNotes = activeTooth ? odontogramData[activeTooth.toString()]?.notes || "" : "";
  const activeToothNoteTags = activeToothNotes
    ? activeToothNotes.split(", ").map((s: string) => s.trim()).filter(Boolean)
    : [];

  const filteredToothConditions = toothConditionsMaster.filter((c) =>
    c.toLowerCase().includes(toothConditionSearch.toLowerCase())
  );

  const groupedConditionsMap = useMemo(() => {
    const map: Record<string, number[]> = {};
    selectedTeethList.forEach((t) => {
      const notes = odontogramData[t.toString()]?.notes || "";
      const tags = notes.split(", ").map((s: string) => s.trim()).filter(Boolean);
      tags.forEach((tag: string) => {
        if (!map[tag]) map[tag] = [];
        if (!map[tag].includes(t)) map[tag].push(t);
      });
    });
    return map;
  }, [odontogramData, selectedTeethList]);

  const activeEp = episodes.find(e => e.id === currentEpisodeId);
  const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingRecordId && !currentEpisodeId);

  const activeMedicalAlerts = useMemo(() => {
    const alerts: { category: string; alert: string; color: string }[] = [];
    selectedMedicalHistory.forEach((cond) => {
      const lower = cond.toLowerCase();
      if (lower.includes("anti-platelet") || lower.includes("aspirin") || lower.includes("clopidogrel") || lower.includes("warfarin") || lower.includes("dengue") || lower.includes("blood thinner")) {
        alerts.push({
          category: "Bleeding Diathesis",
          alert: `${cond}: Avoid block injections without INR check. Prepare local hemostatics (Gelfoam/Tranexamic/Sutures). Do NOT stop anticoagulants without physician consult.`,
          color: "bg-red-50 text-red-950 border-red-300",
        });
      } else if (lower.includes("pregnancy")) {
        alerts.push({
          category: "Obstetric Safety",
          alert: "Pregnancy: 2nd trimester optimal for elective work. Lead apron + thyroid collar mandatory for X-rays. Avoid NSAIDs in 3rd trimester; Paracetamol is first-line.",
          color: "bg-purple-50 text-purple-950 border-purple-300",
        });
      } else if (lower.includes("hypertension") || lower.includes("bp")) {
        alerts.push({
          category: "Hypertension",
          alert: "Hypertension: Verify pre-op BP. Limit Adrenaline (max 2 carpules of 1:200,000). Avoid sudden chair recline/elevation (orthostatic hypotension).",
          color: "bg-rose-50 text-rose-950 border-rose-300",
        });
      } else if (lower.includes("myocardial") || lower.includes("angioplasty") || lower.includes("cabg") || lower.includes("angiography")) {
        alerts.push({
          category: "Cardiovascular / Post-MI",
          alert: `${cond}: Defer elective dental surgeries until 6 months post-MI / cardiac intervention. Keep appointments short, morning, and stress-free. Have Glyceryl Trinitrate handy.`,
          color: "bg-rose-100 text-rose-950 border-rose-400",
        });
      } else if (lower.includes("diabetes")) {
        alerts.push({
          category: "Diabetes Mellitus",
          alert: "Diabetes: Impaired polymorphonuclear function & delayed bone healing. Confirm patient took meals + morning insulin to prevent hypoglycemia. Prophylactic antibiotics for surgical cases.",
          color: "bg-amber-50 text-amber-950 border-amber-300",
        });
      } else if (lower.includes("allergy") || lower.includes("penicillin")) {
        alerts.push({
          category: "🚨 DRUG ALLERGY / अतिसंवेदनशीलता",
          alert: "औषध ॲलर्जी इशारा: पेनिसिलिन, सेफॅलोस्पोरिन किंवा NSAIDs देण्यापूर्वी रुग्णाची ॲलर्जी नक्की तपासा. इमर्जन्सी किट उपलब्ध ठेवा.",
          color: "bg-red-100 text-red-950 border-red-500 font-black",
        });
      } else if (lower.includes("asthma") || lower.includes("copd") || lower.includes("lung")) {
        alerts.push({
          category: "Respiratory Alert",
          alert: "Asthma: Confirm patient brought emergency Salbutamol inhaler to operatory. Avoid Aspirin/NSAIDs (risk of bronchospasm/Samter's triad). Avoid ultrasonic scaling in severe COPD.",
          color: "bg-cyan-50 text-cyan-950 border-cyan-300",
        });
      } else if (lower.includes("epilepsy") || lower.includes("seizure")) {
        alerts.push({
          category: "Neurological Alert",
          alert: "Epilepsy: Minimize strong dental operatory light glare in patient eyes. Avoid hyperventilation/stress. Inspect for Phenytoin-induced gingival enlargement.",
          color: "bg-blue-50 text-blue-950 border-blue-300",
        });
      } else if (lower.includes("kidney") || lower.includes("renal") || lower.includes("dialysis")) {
        alerts.push({
          category: "Renal Impairment",
          alert: "Kidney Disease: Adjust dosage for renally cleared antibiotics/NSAIDs. For dialysis patients, treat on non-dialysis days (after heparin effect clears). Avoid BP cuff on shunt arm.",
          color: "bg-indigo-50 text-indigo-950 border-indigo-300",
        });
      } else if (lower.includes("liver") || lower.includes("hepatitis") || lower.includes("cirrhosis")) {
        alerts.push({
          category: "Hepatic Impairment",
          alert: "Liver Pathology: Reduced synthesis of clotting factors + altered drug metabolism. Caution with amide local anesthetics & Paracetamol/NSAIDs. Strict barrier precautions.",
          color: "bg-amber-100 text-amber-950 border-amber-400",
        });
      } else if (lower.includes("bisphosphonate") || lower.includes("bronj") || lower.includes("osteoporosis") || lower.includes("zoledron")) {
        alerts.push({
          category: "BRONJ / MRONJ High Risk",
          alert: "Bisphosphonate Therapy: High risk of Medication-Related Osteonecrosis of the Jaw (MRONJ). Strictly avoid invasive extractions / implant osteotomies without drug holiday & consent.",
          color: "bg-red-100 text-red-950 border-red-500",
        });
      } else if (lower.includes("thyroid")) {
        alerts.push({
          category: "Endocrine Alert",
          alert: "Thyroid Disease: Hyperthyroidism: avoid adrenaline (risk of thyroid storm). Hypothyroidism: sensitive to sedatives, opioids, and CNS depressants.",
          color: "bg-emerald-50 text-emerald-950 border-emerald-300",
        });
      } else if (lower.includes("anaemia") || lower.includes("anemia")) {
        alerts.push({
          category: "Hematologic Alert",
          alert: "Anaemia: Tissue hypoxia & poor tolerance to chairside stress. Postpone elective surgical extractions if Hb < 10 g/dL. Check for oral glossitis / angular cheilitis.",
          color: "bg-stone-50 text-stone-950 border-stone-300",
        });
      } else if (lower.includes("hiv") || lower.includes("tb") || lower.includes("tuberculosis")) {
        alerts.push({
          category: "Infectious Precaution",
          alert: `${cond}: Strict standard cross-infection barriers. Evaluate CD4 count and platelet count prior to surgical flap / extractions.`,
          color: "bg-yellow-50 text-yellow-950 border-yellow-400",
        });
      } else if (lower.includes("steroid") || lower.includes("cortisone")) {
        alerts.push({
          category: "Adrenal Insufficiency",
          alert: "Corticosteroid Use: Risk of secondary acute adrenal crisis under clinical stress. Evaluate requirement for steroid supplementation before major oral surgery.",
          color: "bg-orange-100 text-orange-950 border-orange-400",
        });
      }
    });
    return alerts;
  }, [selectedMedicalHistory]);

  return (
    <div className="space-y-6 font-sans text-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <Stethoscope className="size-3 text-blue-600" />
            Diagnostic Suite &amp; FDI Tooth Charting
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Clinical Records</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => handleOpenNewExam()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>+ New Clinical Examination</span>
          </button>
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search clinical history by Patient Name, Registration ID, Chief Complaint, or Date..."
          value={ledgerSearch}
          onChange={(e) => setLedgerSearch(e.target.value)}
          className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
        />
        {ledgerSearch && (
          <button type="button" onClick={() => setLedgerSearch("")} className="text-slate-400 hover:text-slate-700 cursor-pointer">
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
                <th className="px-4 py-3.5 min-w-[200px]">Patient Profile</th>
                <th className="px-4 py-3.5 min-w-[220px]">Chief Complaint &amp; History</th>
                <th className="px-4 py-3.5 min-w-[190px]">Diagnosis &amp; Charted Teeth</th>
                <th className="px-5 py-3.5 text-right min-w-[130px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400 font-medium">
                    Syncing clinical records from cloud...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400 font-medium">
                    No clinical examination records found. Click &quot;+ New Clinical Examination&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec, index) => {
                  const pat = patients.find((p) => String(p.id) === String(rec.patientId));
                  const teethKeys = Object.keys(rec.odontogramData || {})
  .filter((k) => (rec.odontogramData as any)?.[k]?.selected)
  .map((k) => `#${k}`);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">
                        {index + 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <div className="text-sm font-bold text-slate-900 leading-tight">
                            {pat?.name || "Unknown Patient"}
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
                              ID: {pat?.registrationId || "—"}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 font-semibold pt-0.5">
                            📅 Exam Date: <span className="text-slate-900 font-bold">{rec.date}</span>
                          </div>
                          {rec.episodeId && (
                            <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[160px] truncate" title={rec.episodeId}>
                              Case: {rec.episodeId.startsWith("ep_") || rec.episodeId.includes("-") ? "1st Visit - Consultation" : rec.episodeId}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          <p className="font-semibold text-slate-900 text-xs line-clamp-2" title={rec.chiefComplaint}>
                            {rec.chiefComplaint}
                          </p>
                          {rec.historyOfPresentIllness && (
                            <p className="text-[10px] text-slate-400 line-clamp-1 italic" title={rec.historyOfPresentIllness}>
                              HoPI: {rec.historyOfPresentIllness}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          {Array.isArray(rec.diagnosis) && rec.diagnosis.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {rec.diagnosis.slice(0, 2).map((d) => (
                                <span
                                  key={d}
                                  className="rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold"
                                >
                                  {d}
                                </span>
                              ))}
                              {rec.diagnosis.length > 2 && (
                                <span className="text-[10px] text-slate-400 font-bold self-center">
                                  +{rec.diagnosis.length - 2}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {teethKeys.length > 0 && (
                            <div className="text-[10px] font-mono text-indigo-700 font-bold flex items-center gap-1">
                              <span>Teeth:</span>
                              <span className="bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-100">
                                {teethKeys.join(", ")}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => setViewRecord(rec)}
                          onEdit={() => loadExistingRecordIntoForm(rec)}
                          onPrint={() => {
                            setViewRecord(rec);
                            setTimeout(() => window.print(), 200);
                          }}
                          onShare={() => handleShareRecordWhatsApp(rec)}
                          onDelete={() => handleDeleteRecord(rec.id)}
                          deleteDescription={`Deleting clinical examination for ${pat?.name || "Patient"} (${rec.date}) is restricted to the clinic owner. Please enter administrator password:`}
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
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-[98vw] max-w-[98vw] h-[94vh] max-h-[94vh] rounded-3xl bg-card shadow-2xl border border-border flex flex-col overflow-hidden text-xs font-sans">
            {isHistoricalReadOnly && (
              <div className="bg-amber-100 border-b border-amber-200 px-4 py-2.5 flex items-center justify-center gap-2 text-amber-900 shadow-inner shrink-0">
                <Clock className="size-4 shrink-0" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  Time Machine Mode: You are viewing a historical or closed episode. This record is locked (Read-Only) to prevent overwriting past data.
                </span>
              </div>
            )}
            <div className="p-4 sm:p-5 border-b border-border bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs shrink-0">
                  <Stethoscope className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-foreground flex items-center gap-2">
                    <span>{editingRecordId ? "Edit Clinical Examination" : "New Patient Clinical Examination"}</span>
                  </h2>
                  <p className="text-[11px] text-muted-foreground font-medium">
                    Dr. Ghule Dental Care &amp; Root Canal Centre · Sequential Diagnostic &amp; Odontogram Suite
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedPatientId) syncGlobalPatientId(selectedPatientId);
                    navigate({ to: "/registration" });
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  <ArrowLeft className="size-3.5" />
                  Registration
                </button>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            {activeMedicalAlerts.length > 0 && (
              <div className="bg-rose-50/90 border-b border-rose-200 px-4 py-2.5 flex items-center gap-3 overflow-x-auto shrink-0 shadow-inner">
                <div className="flex items-center gap-1.5 text-rose-800 font-extrabold shrink-0 text-[11px] uppercase tracking-wider">
                  <ShieldAlert className="size-4 text-rose-600 animate-pulse" />
                  <span>Clinical Dental Precautions:</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {activeMedicalAlerts.map((al, idx) => (
                    <span
                      key={idx}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-bold shadow-2xs ${al.color}`}
                    >
                      <strong>{al.category}:</strong> {al.alert}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="px-4 sm:px-5 pt-3 pb-2.5 border-b border-border bg-white flex items-center gap-1.5 overflow-x-auto shrink-0 shadow-2xs">
              <button
                type="button"
                onClick={() => setExamActiveTab("history")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition-all cursor-pointer whitespace-nowrap ${
                  examActiveTab === "history"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <User className="size-3.5" />
                <span>1. History &amp; Vitals</span>
              </button>
              <button
                type="button"
                onClick={() => setExamActiveTab("odontogram")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition-all cursor-pointer whitespace-nowrap ${
                  examActiveTab === "odontogram"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Layers className="size-3.5" />
                <span>2. FDI Odontogram</span>
                {selectedTeethList.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-white text-indigo-700">
                    {selectedTeethList.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setExamActiveTab("implant")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition-all cursor-pointer whitespace-nowrap ${
                  examActiveTab === "implant"
                    ? "bg-sky-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Wrench className="size-3.5" />
                <span>3. Implant Pre-requisites</span>
                <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-sky-100 text-sky-800">
                  {implantChecklist.filter((i) => i.checked).length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setExamActiveTab("perio")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition-all cursor-pointer whitespace-nowrap ${
                  examActiveTab === "perio"
                    ? "bg-amber-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Activity className="size-3.5" />
                <span>4. Perio &amp; Ortho</span>
              </button>
              <button
                type="button"
                onClick={() => setExamActiveTab("investigations")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition-all cursor-pointer whitespace-nowrap ${
                  examActiveTab === "investigations"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <TestTube className="size-3.5" />
                <span>5. Investigations</span>
              </button>
              <button
                type="button"
                onClick={() => setExamActiveTab("diagnosis")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition-all cursor-pointer whitespace-nowrap ${
                  examActiveTab === "diagnosis"
                    ? "bg-purple-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <FileText className="size-3.5" />
                <span>6. Diagnosis &amp; Prognosis</span>
                {diagnosisList.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-white text-purple-700">
                    {diagnosisList.length}
                  </span>
                )}
              </button>
            </div>
            <div className={`flex-1 overflow-y-auto p-5 bg-slate-50/40 ${isHistoricalReadOnly ? "pointer-events-none opacity-90" : ""}`}>
              {examActiveTab === "history" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                        Patient Identity
                      </span>
                      {selectedPatientId ? (() => {
                        const p = patients.find(pat => String(pat.id) === String(selectedPatientId));
                        if (p) return (
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-extrabold text-base text-primary">{p.name}</span>
                            <span className="font-mono text-muted-foreground text-xs bg-white px-2 py-0.5 rounded-md border border-border/80">
                              Reg: {p.registrationId}
                            </span>
                            <span className="text-slate-600 font-semibold text-xs">
                              · {p.age} yrs · {p.gender} · 📞 {p.mobile || "—"}
                            </span>
                          </div>
                        );
                        return <p className="text-destructive font-bold">Patient profile not found.</p>;
                      })() : (
                        <p className="text-destructive font-bold">No patient locked in.</p>
                      )}
                    </div>
                    <div className="flex flex-col gap-2 w-full sm:w-72">
                      <select
                        value={selectedPatientId}
                        onChange={(e) => syncGlobalPatientId(e.target.value)}
                        className="w-full rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold outline-none focus:border-primary shadow-2xs pointer-events-auto"
                      >
                        <option value="">-- Choose Registered Patient --</option>
                        {patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.registrationId}) - {p.mobile}
                          </option>
                        ))}
                      </select>
                      {selectedPatientId && (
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
                          {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).map(ep => {
                            let displayComplaint = ep.chiefComplaint || "1st Visit - Initial Consultation";
                            const lower = displayComplaint.toLowerCase();
                            if (
                              lower.includes("initial consultation") ||
                              lower.includes("admission") ||
                              lower.includes("1st visit") ||
                              lower.includes("first visit")
                            ) {
                              displayComplaint = "1st Visit - Initial Consultation";
                            }
                            return (
                              <option key={ep.id} value={ep.id}>
                                {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {displayComplaint} ({new Date(ep.startDate || Date.now()).toLocaleDateString()})
                              </option>
                            );
                          })}
                          <option value="">-- Legacy / Global File --</option>
                        </select>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    <div className="rounded-2xl border border-border bg-white p-4 flex flex-col justify-between shadow-xs">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block font-bold text-foreground">
                            Chief Complaint * <span className="text-[10px] font-normal text-muted-foreground ml-1">(Patient's words)</span>
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setNewPillType("cc");
                                setIsManagingPills(!isManagingPills);
                              }}
                              className="px-2 py-0.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold text-slate-600 flex items-center gap-1 cursor-pointer"
                              title="Add or Edit Quick-Pills"
                            >
                              <Settings className="size-3" />
                              <span>Edit Pills</span>
                            </button>
                          </div>
                        </div>
                        <div className="mb-2">
                          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                            {ccPills.map((pill: any) => (
                              <span key={pill.id} className="inline-flex items-center rounded-lg bg-blue-50 border border-blue-200 overflow-hidden shadow-2xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setChiefComplaint((prev) => prev ? `${prev}, ${pill.text}` : pill.text);
                                  }}
                                  className="px-2 py-0.5 text-blue-800 text-[10px] font-bold hover:bg-blue-100 cursor-pointer"
                                >
                                  + {pill.label}
                                </button>
                                {isManagingPills && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePill("cc", pill.id)}
                                    className="px-1 text-rose-500 hover:bg-rose-100 font-extrabold cursor-pointer"
                                    title="Delete pill"
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                        <textarea
                          required
                          placeholder="e.g. Pain in lower right back tooth since 3 days, unable to chew..."
                          value={chiefComplaint}
                          onChange={(e) => setChiefComplaint(e.target.value)}
                          className="w-full min-h-[90px] rounded-xl border border-border bg-slate-50 p-3 outline-none focus:border-primary font-medium resize-none text-xs"
                        />
                      </div>
                    </div>
                    <div className="rounded-2xl border border-border bg-white p-4 flex flex-col justify-between shadow-xs">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block font-bold text-foreground">History of Present Illness (HoPI)</label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setNewPillType("hopi");
                                setIsManagingPills(!isManagingPills);
                              }}
                              className="px-2 py-0.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold text-slate-600 flex items-center gap-1 cursor-pointer"
                              title="Add or Edit HoPI Pills"
                            >
                              <Settings className="size-3" />
                              <span>Edit Pills</span>
                            </button>
                          </div>
                        </div>
                        <div className="mb-2">
                          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                            {hopiPills.map((pill: any) => (
                              <span key={pill.id} className="inline-flex items-center rounded-lg bg-indigo-50 border border-indigo-200 overflow-hidden shadow-2xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHistoryOfPresentIllness((prev) => prev ? `${prev}, ${pill.text}` : pill.text);
                                  }}
                                  className="px-2 py-0.5 text-indigo-800 text-[10px] font-bold hover:bg-indigo-100 cursor-pointer"
                                >
                                  + {pill.label}
                                </button>
                                {isManagingPills && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePill("hopi", pill.id)}
                                    className="px-1 text-rose-500 hover:bg-rose-100 font-extrabold cursor-pointer"
                                    title="Delete pill"
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                        <textarea
                          placeholder="Onset, duration, intensity, radiating pain, triggers, night pain..."
                          value={historyOfPresentIllness}
                          onChange={(e) => setHistoryOfPresentIllness(e.target.value)}
                          className="w-full min-h-[90px] rounded-xl border border-border bg-slate-50 p-3 outline-none focus:border-primary font-medium resize-none text-xs"
                        />
                      </div>
                    </div>
                  </div>
                  {isManagingPills && (
                    <div className="p-3 bg-slate-100 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[10px] text-slate-700 uppercase">Add New Quick-Pill to:</span>
                      <select
                        value={newPillType}
                        onChange={(e) => setNewPillType(e.target.value as any)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold"
                      >
                        <option value="cc">Chief Complaint</option>
                        <option value="hopi">History of Present Illness (HoPI)</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Button Label (e.g. Sharp Cold)"
                        value={newPillLabel}
                        onChange={(e) => setNewPillLabel(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs w-36 font-semibold"
                      />
                      <input
                        type="text"
                        placeholder="Full phrase to insert..."
                        value={newPillText}
                        onChange={(e) => setNewPillText(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs flex-1 min-w-[200px]"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomPill}
                        className="px-3 py-1 bg-slate-900 text-white rounded-lg font-bold text-xs hover:bg-black cursor-pointer"
                      >
                        + Save Pill
                      </button>
                    </div>
                  )}
                  <div className="rounded-2xl border border-border bg-white p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-foreground uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <HeartPulse className="size-3.5 text-rose-600" />
                        Past Medical History &amp; Systemic Conditions
                      </span>
                      <span className="text-[10px] text-muted-foreground font-semibold">Select tags or add new</span>
                    </div>
                    {selectedMedicalHistory.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedMedicalHistory.map((cond) => (
                          <span
                            key={cond}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-800 shadow-2xs"
                          >
                            {cond}
                            <button
                              type="button"
                              onClick={() => setSelectedMedicalHistory(selectedMedicalHistory.filter((c) => c !== cond))}
                              className="hover:text-destructive cursor-pointer font-bold ml-0.5"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-2 border border-border/60 rounded-xl bg-slate-50 shadow-inner">
                      {medicalMaster.map((cond) => {
                        const isSel = selectedMedicalHistory.includes(cond);
                        return (
                          <button
                            key={cond}
                            type="button"
                            onClick={() => {
                              if (isSel) {
                                setSelectedMedicalHistory(selectedMedicalHistory.filter((c) => c !== cond));
                              } else {
                                setSelectedMedicalHistory([...selectedMedicalHistory, cond]);
                              }
                            }}
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold border transition cursor-pointer ${
                              isSel
                                ? "bg-rose-600 text-white border-rose-700 shadow-2xs"
                                : "border-border/60 bg-white text-muted-foreground hover:bg-slate-100"
                            }`}
                          >
                            {cond}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Type new medical condition &amp; press enter..."
                        value={newMedicalInput}
                        onChange={(e) => setNewMedicalInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddMedicalHistory(newMedicalInput);
                          }
                        }}
                        className="rounded-xl border border-border bg-slate-50 px-3 py-1.5 text-xs w-64 outline-none focus:border-primary shadow-2xs font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddMedicalHistory(newMedicalInput)}
                        className="rounded-xl bg-secondary px-3.5 py-1.5 text-xs font-bold cursor-pointer hover:opacity-90 shadow-2xs"
                      >
                        + Add Condition
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
                      <div>
                        <label className="block font-bold mb-1.5 text-slate-700">Medications Currently Taking</label>
                        <input
                          type="text"
                          placeholder="e.g. Metformin 500mg, Telmisartan 40mg"
                          value={medications}
                          onChange={(e) => setMedications(e.target.value)}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3 py-2 text-xs font-medium"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1.5 text-slate-700">Consulting Physician</label>
                        <input
                          type="text"
                          placeholder="Physician / Dr. Name"
                          value={physicianName}
                          onChange={(e) => setPhysicianName(e.target.value)}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3 py-2 text-xs font-medium"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1.5 text-slate-700">Physician Contact No.</label>
                        <input
                          type="text"
                          placeholder="Phone number"
                          value={physicianContact}
                          onChange={(e) => setPhysicianContact(e.target.value)}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3 py-2 font-mono text-xs font-bold"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-border bg-white p-4 shadow-xs space-y-3">
                    <h4 className="font-extrabold text-xs text-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <HeartPulse className="size-3.5 text-rose-600" />
                      Patient Vitals
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[10px] text-muted-foreground font-bold mb-1">Heart Rate</label>
                        <input
                          type="text"
                          placeholder="e.g. 72 bpm"
                          value={vitals.heartRate}
                          onChange={(e) => setVitals({ ...vitals, heartRate: e.target.value })}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3 py-2 text-xs font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-muted-foreground font-bold mb-1">Pulse</label>
                        <input
                          type="text"
                          placeholder="e.g. 74/min"
                          value={vitals.pulse}
                          onChange={(e) => setVitals({ ...vitals, pulse: e.target.value })}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3 py-2 text-xs font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-muted-foreground font-bold mb-1">Blood Pressure</label>
                        <input
                          type="text"
                          placeholder="e.g. 120/80 mmHg"
                          value={vitals.bloodPressure}
                          onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3 py-2 text-xs font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-muted-foreground font-bold mb-1">Respiratory Rate</label>
                        <input
                          type="text"
                          placeholder="e.g. 16/min"
                          value={vitals.respiratoryRate}
                          onChange={(e) => setVitals({ ...vitals, respiratoryRate: e.target.value })}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3 py-2 text-xs font-medium"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    <div className="rounded-2xl border border-border bg-white p-4 flex flex-col justify-between shadow-xs">
                      <div>
                        <label className="block font-bold text-foreground mb-1.5">Past Dental History</label>
                        <input
                          type="text"
                          placeholder="Previous extractions, fillings, root canals, trauma..."
                          value={pastDentalHistory}
                          onChange={(e) => setPastDentalHistory(e.target.value)}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3.5 py-2.5 font-medium"
                        />
                      </div>
                    </div>
                    <div className="rounded-2xl border border-border bg-white p-4 flex flex-col justify-between shadow-xs">
                      <div>
                        <label className="block font-bold text-foreground mb-1.5">Extraoral Examination</label>
                        <input
                          type="text"
                          placeholder="Facial asymmetry, lymph nodes, swelling, TMJ clicking..."
                          value={extraoralExam}
                          onChange={(e) => setExtraoralExam(e.target.value)}
                          className="w-full rounded-xl border border-border bg-slate-50 px-3.5 py-2.5 font-medium"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {examActiveTab === "odontogram" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-white p-5 space-y-4 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 gap-3">
                      <div>
                        <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                          <span className="p-1.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                            <Layers className="size-4" />
                          </span>
                          Intraoral Examination — Hard Tissue Odontogram &amp; Arch Status
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-1 font-medium">
                          Select single teeth for surface inspection, or toggle Multi-Tooth Batch to stamp common conditions across random teeth.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 p-1.5 rounded-xl">
                          <input
                            type="number"
                            placeholder="Tooth #"
                            value={manualToothInput}
                            onChange={(e) => setManualToothInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddManualTooth();
                              }
                            }}
                            className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-indigo-500 shadow-2xs"
                          />
                          <button
                            type="button"
                            onClick={handleAddManualTooth}
                            className="rounded-lg bg-indigo-600 text-white px-3 py-1.5 text-xs font-bold hover:bg-indigo-700 cursor-pointer shadow-2xs"
                          >
                            + Add
                          </button>
                        </div>
                        <select
                          value={dentitionType}
                          onChange={(e) => setDentitionType(e.target.value as any)}
                          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold shadow-2xs text-slate-700 outline-none focus:border-indigo-500 cursor-pointer"
                        >
                          <option value="Adult">Adult Dentition</option>
                          <option value="Deciduous">Deciduous Dentition</option>
                          <option value="Mixed">Mixed Dentition</option>
                        </select>
                        <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 px-3 py-2 rounded-xl shadow-2xs">
                          <span className="text-[10px] font-extrabold text-indigo-900 uppercase tracking-wider">Edentulous Arch:</span>
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-800 cursor-pointer hover:text-indigo-900">
                            <input
                              type="checkbox"
                              checked={maxillaArchState === "Edentulous"}
                              onChange={(e) => setMaxillaArchState(e.target.checked ? "Edentulous" : "Dentulous")}
                              className="rounded size-3.5 text-indigo-600"
                            />
                            Maxilla
                          </label>
                          <span className="text-indigo-300 font-bold">|</span>
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-800 cursor-pointer hover:text-indigo-900">
                            <input
                              type="checkbox"
                              checked={mandibleArchState === "Edentulous"}
                              onChange={(e) => setMandibleArchState(e.target.checked ? "Edentulous" : "Dentulous")}
                              className="rounded size-3.5 text-indigo-600"
                            />
                            Mandible
                          </label>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-2xl border border-slate-200 flex-wrap gap-2.5">
                      <div className="flex items-center bg-slate-200/80 p-0.5 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setIsBatchMode(false);
                            setBatchSelectedTeeth([]);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            !isBatchMode ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          Single Tooth
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsBatchMode(true);
                            setActiveTooth(null);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                            isBatchMode ? "bg-amber-500 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <Sparkle className="size-3" />
                          <span>Multi-Tooth</span>
                          {batchSelectedTeeth.length > 0 && (
                            <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-white text-amber-700 text-[10px] font-black">
                              {batchSelectedTeeth.length}
                            </span>
                          )}
                        </button>
                      </div>

                      {(() => {
                        const upperTeeth = [...ADULT_TEETH.q1, ...ADULT_TEETH.q2];
                        const lowerTeeth = [...ADULT_TEETH.q4, ...ADULT_TEETH.q3];
                        const antTeeth = [13, 12, 11, 21, 22, 23, 43, 42, 41, 31, 32, 33];
                        const all32Teeth = [...upperTeeth, ...lowerTeeth];

                        const isAllSelected = (arr: number[]) => arr.length > 0 && arr.every((t) => batchSelectedTeeth.includes(t));

                        const toggleGroup = (arr: number[]) => {
                          setIsBatchMode(true);
                          setActiveTooth(null);
                          if (isAllSelected(arr)) {
                            setBatchSelectedTeeth(batchSelectedTeeth.filter((t) => !arr.includes(t)));
                          } else {
                            setBatchSelectedTeeth(Array.from(new Set([...batchSelectedTeeth, ...arr])));
                          }
                        };

                        return (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Arch:</span>
                            <button
                              type="button"
                              onClick={() => toggleGroup(upperTeeth)}
                              className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] transition cursor-pointer shadow-2xs ${
                                isAllSelected(upperTeeth) ? "bg-blue-600 text-white border-blue-700 shadow-xs" : "bg-white border-slate-200 text-blue-700 hover:bg-blue-50"
                              }`}
                            >
                              {isAllSelected(upperTeeth) ? "✓ Upper Arch" : "+ Upper Arch"}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleGroup(lowerTeeth)}
                              className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] transition cursor-pointer shadow-2xs ${
                                isAllSelected(lowerTeeth) ? "bg-blue-600 text-white border-blue-700 shadow-xs" : "bg-white border-slate-200 text-blue-700 hover:bg-blue-50"
                              }`}
                            >
                              {isAllSelected(lowerTeeth) ? "✓ Lower Arch" : "+ Lower Arch"}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleGroup(antTeeth)}
                              className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] transition cursor-pointer shadow-2xs ${
                                isAllSelected(antTeeth) ? "bg-indigo-600 text-white border-indigo-700 shadow-xs" : "bg-white border-slate-200 text-indigo-700 hover:bg-indigo-50"
                              }`}
                            >
                              {isAllSelected(antTeeth) ? "✓ Anteriors" : "+ Anteriors"}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleGroup(all32Teeth)}
                              className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] transition cursor-pointer shadow-2xs ${
                                isAllSelected(all32Teeth) ? "bg-slate-900 text-white border-slate-900 shadow-xs" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              {isAllSelected(all32Teeth) ? "✓ All 32" : "+ All 32"}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                    {/* 🌟 RICH INTERACTIVE STATUS INDEX & 1-CLICK PAST/PRESENT WORK 🌟 */}
                    <div className="flex items-center justify-between bg-slate-50 px-3.5 py-2 rounded-2xl border border-slate-200 shadow-2xs flex-wrap gap-2 text-xs font-bold">
                      <span className="text-slate-500 uppercase tracking-wider text-[10px] font-black shrink-0">
                        {activeTooth ? `सेट करा (#${activeTooth}):` : "स्टेटस इंडेक्स:"}
                      </span>

                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        {/* 1. Dental Implant */}
                        <button
                          type="button"
                          onClick={() => activeTooth && handleAddConditionTagToTooth(activeTooth, "Implant Present")}
                          title={activeTooth ? `मार्क करा: #${activeTooth} Dental Implant` : "Dental Implant"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold transition border cursor-pointer ${
                            activeToothNotes.includes("Implant")
                              ? "bg-cyan-600 text-white border-cyan-700 shadow-xs"
                              : "bg-white text-cyan-900 border-cyan-200 hover:bg-cyan-50"
                          }`}
                        >
                          <span className="size-2.5 rounded-full bg-cyan-500 border border-cyan-600" />
                          <span>Implant</span>
                        </button>

                        {/* 2. Crown / Cap */}
                        <button
                          type="button"
                          onClick={() => activeTooth && handleAddConditionTagToTooth(activeTooth, "Crown Present")}
                          title={activeTooth ? `मार्क करा: #${activeTooth} Crown / Cap` : "Crown / Cap"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold transition border cursor-pointer ${
                            activeToothNotes.includes("Crown Present")
                              ? "bg-purple-600 text-white border-purple-700 shadow-xs"
                              : "bg-white text-purple-900 border-purple-200 hover:bg-purple-50"
                          }`}
                        >
                          <span className="size-2.5 rounded-full bg-purple-500 border border-purple-600" />
                          <span>Crown / Cap</span>
                        </button>

                        {/* 3. RCT Done */}
                        <button
                          type="button"
                          onClick={() => activeTooth && handleAddConditionTagToTooth(activeTooth, "RCT Done")}
                          title={activeTooth ? `मार्क करा: #${activeTooth} RCT Done` : "RCT Done"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold transition border cursor-pointer ${
                            activeToothNotes.includes("RCT Done")
                              ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                              : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                          }`}
                        >
                          <span className="size-2.5 rounded-full bg-emerald-500 border border-emerald-600" />
                          <span>RCT Done</span>
                        </button>

                        {/* 4. Restoration / Filling */}
                        <button
                          type="button"
                          onClick={() => activeTooth && handleAddConditionTagToTooth(activeTooth, "Restoration Present")}
                          title={activeTooth ? `मार्क करा: #${activeTooth} Restoration` : "Restoration"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold transition border cursor-pointer ${
                            activeToothNotes.includes("Restoration Present")
                              ? "bg-blue-600 text-white border-blue-700 shadow-xs"
                              : "bg-white text-blue-900 border-blue-200 hover:bg-blue-50"
                          }`}
                        >
                          <span className="size-2.5 rounded-full bg-blue-500 border border-blue-600" />
                          <span>Restoration</span>
                        </button>

                        {/* 5. Missing / Extracted */}
                        <button
                          type="button"
                          onClick={() => activeTooth && handleAddConditionTagToTooth(activeTooth, "Extracted")}
                          title={activeTooth ? `मार्क करा: #${activeTooth} Missing / Extracted` : "Missing / Extracted"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold transition border cursor-pointer ${
                            activeToothNotes.includes("Extracted")
                              ? "bg-slate-700 text-white border-slate-800 shadow-xs"
                              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                          }`}
                        >
                          <span className="size-2.5 rounded-full bg-slate-400 border border-slate-500" />
                          <span className="line-through">Missing</span>
                        </button>

                        {/* 6. Impacted Tooth */}
                        <button
                          type="button"
                          onClick={() => activeTooth && handleAddConditionTagToTooth(activeTooth, "Impacted")}
                          title={activeTooth ? `मार्क करा: #${activeTooth} Impacted` : "Impacted"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold transition border cursor-pointer ${
                            activeToothNotes.includes("Impacted")
                              ? "bg-amber-600 text-white border-amber-700 shadow-xs"
                              : "bg-white text-amber-900 border-amber-200 hover:bg-amber-50"
                          }`}
                        >
                          <span className="size-2.5 rounded-full bg-amber-500 border border-amber-600" />
                          <span>Impacted</span>
                        </button>

                        {/* 7. Grade Mobility */}
                        <button
                          type="button"
                          onClick={() => activeTooth && handleAddConditionTagToTooth(activeTooth, "Mobility")}
                          title={activeTooth ? `मार्क करा: #${activeTooth} Mobility` : "Mobility"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold transition border cursor-pointer ${
                            activeToothNotes.includes("Mobility")
                              ? "bg-rose-600 text-white border-rose-700 shadow-xs"
                              : "bg-white text-rose-900 border-rose-200 hover:bg-rose-50"
                          }`}
                        >
                          <span className="size-2.5 rounded-full bg-rose-500 border border-rose-600" />
                          <span>Mobility</span>
                        </button>

                        <div className="h-4 w-px bg-slate-300 mx-0.5" />

                        <div className="flex items-center gap-1 text-[11px] text-indigo-900 font-black">
                          <span className="size-2 rounded-full bg-indigo-600 border border-indigo-700" />
                          <span>Active</span>
                        </div>
                      </div>
                    </div>

                    {/* Odontogram View Switcher Toggle */}
                    <div className="flex items-center justify-end mb-2">
                      <div className="inline-flex rounded-xl border border-indigo-200 bg-white p-0.5 text-xs font-bold shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setOdontogramViewMode("classic")}
                          className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                            odontogramViewMode === "classic"
                              ? "bg-indigo-50 text-indigo-700 font-extrabold shadow-2xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          Classic View
                        </button>
                        <button
                          type="button"
                          onClick={() => setOdontogramViewMode("modbl")}
                          className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                            odontogramViewMode === "modbl"
                              ? "bg-indigo-600 text-white font-extrabold shadow-xs"
                              : "text-slate-600 hover:text-indigo-900"
                          }`}
                        >
                          2D MODBL View
                        </button>
                      </div>
                    </div>

                    {odontogramViewMode === "modbl" ? (
                      <ModblOdontogramView
                        dentitionType={dentitionType}
                        odontogramData={odontogramData}
                        activeTooth={activeTooth}
                        batchSelectedTeeth={batchSelectedTeeth}
                        iopaTeeth={iopaTeeth}
                        onSelectTooth={(t) => handleToothClick(t)}
                        onToggleSurface={(t, surf) => handleToggleSurface(t, surf)}
                      />
                    ) : (
                    <div className="relative rounded-3xl border border-slate-200 bg-slate-50/50 p-6 shadow-inner">
                      <div className="absolute inset-x-6 top-1/2 h-px bg-slate-300 pointer-events-none -translate-y-1/2" />
                      <div className="absolute inset-y-6 left-1/2 w-px bg-slate-300 pointer-events-none -translate-x-1/2" />
                      <div className="grid grid-cols-2 gap-4 pb-5">
                        <div className="flex flex-col items-end gap-2 pr-5">
                          {(dentitionType === "Adult" || dentitionType === "Mixed") && (
                            <div className="flex justify-end gap-1.5 flex-wrap">
                              {ADULT_TEETH.q1.map((t) => renderToothCircle(t, false))}
                            </div>
                          )}
                          {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
                            <div className="flex justify-end gap-1.5 flex-wrap">
                              {DECIDUOUS_TEETH.q5.map((t) => renderToothCircle(t, true))}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-start gap-2 pl-5">
                          {(dentitionType === "Adult" || dentitionType === "Mixed") && (
                            <div className="flex justify-start gap-1.5 flex-wrap">
                              {ADULT_TEETH.q2.map((t) => renderToothCircle(t, false))}
                            </div>
                          )}
                          {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
                            <div className="flex justify-start gap-1.5 flex-wrap">
                              {DECIDUOUS_TEETH.q6.map((t) => renderToothCircle(t, true))}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 pt-5">
                        <div className="flex flex-col items-end gap-2 pr-5">
                          {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
                            <div className="flex justify-end gap-1.5 flex-wrap">
                              {DECIDUOUS_TEETH.q8.map((t) => renderToothCircle(t, true))}
                            </div>
                          )}
                          {(dentitionType === "Adult" || dentitionType === "Mixed") && (
                            <div className="flex justify-end gap-1.5 flex-wrap">
                              {ADULT_TEETH.q4.map((t) => renderToothCircle(t, false))}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-start gap-2 pl-5">
                          {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
                            <div className="flex justify-start gap-1.5 flex-wrap">
                              {DECIDUOUS_TEETH.q7.map((t) => renderToothCircle(t, true))}
                            </div>
                          )}
                          {(dentitionType === "Adult" || dentitionType === "Mixed") && (
                            <div className="flex justify-start gap-1.5 flex-wrap">
                              {ADULT_TEETH.q3.map((t) => renderToothCircle(t, false))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    )}
                    {isBatchMode && (
                      <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/80 p-4 space-y-3 shadow-2xs animate-in fade-in">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="font-extrabold text-xs text-amber-950 flex items-center gap-1.5 uppercase tracking-wider">
                            <Sparkle className="size-4 text-amber-600" />
                            Multi-Tooth Batch Basket ({batchSelectedTeeth.length} Selected Teeth: {batchSelectedTeeth.length > 0 ? batchSelectedTeeth.map(t => `#${t}`).join(", ") : "Click teeth on the arch"}):
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const combined = Array.from(new Set([...iopaTeeth, ...batchSelectedTeeth.map(String)]));
                                setIopaTeeth(combined);
                              }}
                              disabled={batchSelectedTeeth.length === 0}
                              className="px-3 py-1 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Radio className="size-3.5" />
                              <span>Order IOPA for Selected</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setBatchSelectedTeeth([])}
                              className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                            >
                              Clear Basket
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-amber-800 font-medium">
                          Click any condition tag below to stamp it onto <strong>all {batchSelectedTeeth.length} selected teeth</strong>:
                        </p>
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <button
                            type="button"
                            onClick={() => {
                              const newTag = prompt("Enter new Condition Tag:");
                              if (newTag && newTag.trim()) {
                                const clean = newTag.trim();
                                if (!toothConditionsMaster.includes(clean)) {
                                  setToothConditionsMaster([...toothConditionsMaster, clean]);
                                }
                              }
                            }}
                            title="Add New Condition Tag"
                            className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs cursor-pointer"
                          >
                            <Plus className="size-3.5" />
                          </button>

                          {toothConditionsMaster.map((cond) => {
                            const isBeingEdited = editingConditionName === cond;
                            return (
                              <div
                                key={cond}
                                className="inline-flex items-center gap-1 bg-white border border-amber-200 rounded-lg px-2 py-1 shadow-2xs text-[10px] font-bold text-slate-800"
                              >
                                {isBeingEdited ? (
                                  <input
                                    type="text"
                                    value={editingConditionValue}
                                    onChange={(e) => setEditingConditionValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        const trimmed = editingConditionValue.trim();
                                        if (trimmed && trimmed !== cond) {
                                          setToothConditionsMaster(
                                            toothConditionsMaster.map((c) => (c === cond ? trimmed : c))
                                          );
                                        }
                                        setEditingConditionName(null);
                                      }
                                    }}
                                    autoFocus
                                    className="w-24 border border-amber-400 rounded px-1 text-[10px] outline-none"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleBatchStampCondition(cond)}
                                    disabled={batchSelectedTeeth.length === 0}
                                    title="Click to stamp condition on selected teeth"
                                    className="cursor-pointer hover:text-amber-700 disabled:opacity-50"
                                  >
                                    {cond}
                                  </button>
                                )}

                                {isBeingEdited ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const trimmed = editingConditionValue.trim();
                                      if (trimmed && trimmed !== cond) {
                                        setToothConditionsMaster(
                                          toothConditionsMaster.map((c) => (c === cond ? trimmed : c))
                                        );
                                      }
                                      setEditingConditionName(null);
                                    }}
                                    className="text-emerald-600 hover:text-emerald-800 p-0.5 cursor-pointer"
                                    title="Save"
                                  >
                                    <Check className="size-3" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingConditionName(cond);
                                      setEditingConditionValue(cond);
                                    }}
                                    className="text-slate-400 hover:text-indigo-600 p-0.5 cursor-pointer ml-1"
                                    title="Edit Tag"
                                  >
                                    <Edit2 className="size-2.5" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm(`Are you sure you want to delete the tag "${cond}"?`)) {
                                      setToothConditionsMaster(toothConditionsMaster.filter((c) => c !== cond));
                                    }
                                  }}
                                  className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer font-bold"
                                  title="Delete Tag"
                                >
                                  <X className="size-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {Object.keys(groupedConditionsMap).length > 0 && (
                      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-2.5 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-xs text-indigo-950 uppercase tracking-wider flex items-center gap-1.5">
                            <Tag className="size-3.5 text-indigo-600" />
                            Grouped Conditions in This Patient:
                          </span>
                          <span className="text-[10px] text-indigo-600 font-semibold">
                            Click any tooth badge to inspect · Click × to remove
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {Object.entries(groupedConditionsMap).map(([condName, toothNos]) => (
                            <div
                              key={condName}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-indigo-200 px-3 py-1.5 text-xs shadow-2xs"
                            >
                              <span className="font-extrabold text-indigo-900">{condName} ({toothNos.length}):</span>
                              <div className="flex items-center gap-1 flex-wrap">
                                {toothNos.map((t) => (
                                  <span
                                    key={t}
                                    className="inline-flex items-center rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 text-[11px] font-mono font-bold text-indigo-800 transition cursor-pointer"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setIsBatchMode(false);
                                        setActiveTooth(t);
                                      }}
                                      title="Focus tooth in inspector"
                                      className="cursor-pointer"
                                    >
                                      #{t}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveConditionTagFromTooth(t, condName)}
                                      title={`Remove ${condName} from tooth #${t}`}
                                      className="text-indigo-400 hover:text-rose-600 font-black ml-1 cursor-pointer"
                                    >
                                      ×
                                    </button>
                                  </span>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveConditionFromAllTeeth(condName)}
                                title={`Remove ${condName} from all assigned teeth`}
                                className="ml-1 p-0.5 rounded text-slate-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* 🦷 सर्व चार्ट केलेल्या दातांची आडवी टॅब पट्टी */}
                    {!isBatchMode && Object.keys(odontogramData).filter(
                      (k) =>
                        odontogramData[k]?.selected ||
                        (odontogramData[k]?.cariousSurfaces && odontogramData[k].cariousSurfaces.length > 0) ||
                        odontogramData[k]?.notes ||
                        odontogramData[k]?.tender
                    ).length > 0 && (
                      <div className="flex items-center gap-2 overflow-x-auto p-2.5 bg-slate-50 border border-slate-200 rounded-2xl shadow-2xs">
                        <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider shrink-0 mr-1">
                          नोंद केलेले दात:
                        </span>
                        {Object.keys(odontogramData)
                          .filter(
                            (k) =>
                              odontogramData[k]?.selected ||
                              (odontogramData[k]?.cariousSurfaces && odontogramData[k].cariousSurfaces.length > 0) ||
                              odontogramData[k]?.notes ||
                              odontogramData[k]?.tender
                          )
                          .sort((a, b) => parseInt(a, 10) - parseInt(b, 10))
                          .map((toothStr) => {
                            const tNum = parseInt(toothStr, 10);
                            const isCurrent = activeTooth === tNum;
                            const surfs = odontogramData[toothStr]?.cariousSurfaces || [];
                            const surfStr = surfs.length > 0 ? ` (${surfs.map((s: string) => s[0]).join("")})` : "";
                            return (
                              <button
                                key={toothStr}
                                type="button"
                                onClick={() => setActiveTooth(tNum)}
                                className={`px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shrink-0 border ${
                                  isCurrent
                                    ? "bg-blue-600 text-white border-blue-700 shadow-xs scale-105"
                                    : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-white"
                                }`}
                              >
                                <span>#{toothStr}{surfStr}</span>
                                {odontogramData[toothStr]?.tender && (
                                  <span className="size-1.5 rounded-full bg-red-400 animate-ping" />
                                )}
                              </button>
                            );
                          })}
                      </div>
                    )}

                    {!isBatchMode && activeTooth && (
                      <div className="rounded-2xl border border-indigo-200 bg-white p-5 space-y-4 shadow-md">
                        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-base text-slate-900 bg-indigo-50 px-3 py-1 rounded-lg border border-indigo-100">
                              Tooth FDI #{activeTooth}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateToothField(
                                  activeTooth,
                                  "tender",
                                  !odontogramData[activeTooth.toString()]?.tender
                                )
                              }
                              className={`rounded-xl px-4 py-1.5 text-xs font-bold transition cursor-pointer shadow-2xs ${
                                odontogramData[activeTooth.toString()]?.tender
                                  ? "bg-red-500 text-white hover:bg-red-600"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                              }`}
                            >
                              {odontogramData[activeTooth.toString()]?.tender
                                ? "Tender to Percussion"
                                : "Non-Tender"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleToothIopa(activeTooth)}
                              className={`rounded-xl px-4 py-1.5 text-xs font-bold transition cursor-pointer shadow-2xs flex items-center gap-1.5 ${
                                iopaTeeth.includes(activeTooth.toString())
                                  ? "bg-blue-600 text-white border-blue-700"
                                  : "bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                              }`}
                            >
                              <Radio className="size-3.5" />
                              <span>{iopaTeeth.includes(activeTooth.toString()) ? "✓ IOPA Prescribed" : "+ Order IOPA"}</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveToothFromChart(activeTooth)}
                            className="text-xs font-bold text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition cursor-pointer"
                          >
                            Remove from Chart
                          </button>
                        </div>
                        

                        <div>
                          <label className="block text-[11px] font-extrabold mb-2 uppercase text-slate-500 tracking-wider">Carious Surfaces Involved:</label>
                          <div className="flex flex-wrap gap-2">
                            {CARIOUS_SURFACES.map((surf) => {
                              const isSelected = (
                                odontogramData[activeTooth.toString()]?.cariousSurfaces || []
                              ).includes(surf);
                              return (
                                <button
                                  key={surf}
                                  type="button"
                                  onClick={() => handleToggleSurface(activeTooth, surf)}
                                  className={`rounded-xl px-3.5 py-1.5 text-[11px] font-bold border transition cursor-pointer shadow-2xs ${
                                    isSelected
                                      ? "bg-amber-500 text-white border-amber-600 shadow-md"
                                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white hover:border-amber-400 hover:text-amber-700"
                                  }`}
                                >
                                  {surf}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                          <label className="block text-[11px] font-extrabold uppercase text-slate-500 tracking-wider">
                            Tooth Condition &amp; Clinical Notes:
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Deep occlusal caries, arrested, food impaction..."
                            value={odontogramData[activeTooth.toString()]?.notes || ""}
                            onChange={(e) =>
                              handleUpdateToothField(activeTooth, "notes", e.target.value)
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 font-medium shadow-2xs"
                          />
                          {activeToothNoteTags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 items-center pt-1">
                              <span className="text-[10px] font-extrabold uppercase text-slate-400 mr-2">
                                Applied Tags on Tooth #{activeTooth}:
                              </span>
                              {activeToothNoteTags.map((tag: string) => (
                                <span
                                  key={tag}
                                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-100 border border-indigo-200 px-2.5 py-1 text-[10px] font-bold text-indigo-800 shadow-2xs"
                                >
                                  {tag}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveConditionTagFromTooth(activeTooth, tag)}
                                    title="Remove from tooth"
                                    className="text-indigo-400 hover:text-rose-600 cursor-pointer font-bold ml-1"
                                  >
                                    ×
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                            <div className="relative flex-1">
                              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                              <input
                                type="text"
                                placeholder="Search master condition directory or type custom..."
                                value={toothConditionSearch}
                                onChange={(e) => setToothConditionSearch(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleSaveAsTypeCondition();
                                  }
                                }}
                                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs outline-none focus:border-indigo-500 shadow-2xs font-medium"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleSaveAsTypeCondition}
                              disabled={!toothConditionSearch.trim()}
                              className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-900 disabled:opacity-50 cursor-pointer shadow-xs whitespace-nowrap transition-colors"
                            >
                              + Save to Directory
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 border border-slate-200 rounded-xl bg-white shadow-inner">
                            {filteredToothConditions.map((tag) => {
                              const isApplied = activeToothNoteTags.includes(tag);
                              return (
                                <span
                                  key={tag}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] transition shadow-2xs ${
                                    isApplied
                                      ? "bg-indigo-600 text-white border-indigo-700"
                                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white hover:border-indigo-300 hover:text-indigo-700"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleAddConditionTagToTooth(activeTooth, tag)}
                                    className="font-bold cursor-pointer"
                                  >
                                    {isApplied ? "✓" : "+"} {tag}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteMasterToothCondition(tag);
                                    }}
                                    title="Remove from options permanently"
                                    className={`${isApplied ? "text-indigo-300 hover:text-white" : "text-slate-400 hover:text-rose-600"} cursor-pointer font-bold ml-1`}
                                  >
                                    ×
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {examActiveTab === "implant" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border-2 border-sky-300 bg-sky-50/20 p-4 space-y-3.5 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-sky-200 pb-2.5 gap-2">
                      <div>
                        <h3 className="font-extrabold text-sm text-sky-950 flex items-center gap-2">
                          <span className="p-1.5 rounded-xl bg-sky-600 text-white shadow-2xs">
                            <Wrench className="size-4" />
                          </span>
                          Implant Pre-requisite Checklist &amp; Clinical Parameter Assessment
                        </h3>
                        <p className="text-[11px] text-sky-700 mt-0.5 font-medium">
                          Concise diagnostic matrix: Extra-Oral Aesthetics, Intra-Oral Space, Soft Tissue Biotype, and Hard Tissue Bone.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-sky-800 bg-sky-100 px-3 py-1 rounded-xl border border-sky-200 shrink-0 shadow-2xs">
                        {implantChecklist.filter((i) => i.checked).length} / {implantChecklist.length} Evaluated
                      </span>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                      {(["Extra-Oral", "Intra-Oral", "Soft Tissue", "Hard Tissue"] as const).map((cat) => {
                        const itemsInCat = implantChecklist.filter((item) => item.category === cat);
                        return (
                          <div
                            key={cat}
                            className="rounded-2xl border border-sky-200 bg-white p-3.5 shadow-2xs space-y-2"
                          >
                            <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-sky-100 text-sky-900 uppercase tracking-wider">
                                {cat} Matrix
                              </span>
                              <span className="text-[10px] text-slate-400 font-bold">
                                {itemsInCat.length} Parameters
                              </span>
                            </div>
                            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                              {itemsInCat.map((item) => {
                                const isEditing = editingChecklistId === item.id;
                                return (
                                  <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-slate-50 border border-slate-100 hover:border-sky-200 transition-all"
                                  >
                                    <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={item.checked}
                                        onChange={() => handleToggleChecklistItem(item.id)}
                                        className="rounded size-3.5 text-sky-600 shrink-0 cursor-pointer"
                                      />
                                      {isEditing ? (
                                        <div className="flex items-center gap-1 flex-1">
                                          <input
                                            type="text"
                                            value={editingChecklistLabel}
                                            onChange={(e) => setEditingChecklistLabel(e.target.value)}
                                            className="flex-1 rounded border border-sky-300 px-2 py-0.5 text-[11px] font-bold outline-none"
                                            autoFocus
                                          />
                                          <button
                                            type="button"
                                            onClick={() => handleSaveEditChecklistLabel(item.id)}
                                            className="p-1 rounded bg-emerald-600 text-white font-bold text-xs"
                                          >
                                            <Check className="size-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setEditingChecklistId(null)}
                                            className="p-1 rounded bg-slate-200 text-slate-600 text-xs"
                                          >
                                            <X className="size-3" />
                                          </button>
                                        </div>
                                      ) : (
                                        <span className="text-[11px] font-bold text-slate-800 truncate" title={item.label}>
                                          {item.label}
                                        </span>
                                      )}
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="Findings..."
                                      value={item.value}
                                      onChange={(e) => handleUpdateChecklistValue(item.id, e.target.value)}
                                      className="w-32 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] outline-none focus:border-sky-500 shadow-2xs font-medium"
                                    />
                                    {!isEditing && (
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingChecklistId(item.id);
                                            setEditingChecklistLabel(item.label);
                                          }}
                                          title="Rename parameter"
                                          className="text-slate-400 hover:text-amber-600 p-0.5 cursor-pointer"
                                        >
                                          <Edit2 className="size-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteChecklistItem(item)}
                                          title="Delete parameter (with confirmation)"
                                          className="text-slate-300 hover:text-rose-600 p-0.5 cursor-pointer font-black"
                                        >
                                          <Trash2 className="size-3" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-100">
                              <input
                                type="text"
                                placeholder={`+ Add custom ${cat} item...`}
                                value={newChecklistLabels[cat] || ""}
                                onChange={(e) => setNewChecklistLabels({ ...newChecklistLabels, [cat]: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddNewChecklistParameter(cat);
                                  }
                                }}
                                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs outline-none focus:border-sky-500"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddNewChecklistParameter(cat)}
                                className="px-3 py-1 bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-slate-900 cursor-pointer"
                              >
                                + Add
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {examActiveTab === "perio" && (
                <div className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    <div className="space-y-4 flex flex-col justify-between">
                      <div className="rounded-2xl border border-border bg-white p-5 shadow-xs flex flex-col justify-center">
                        <label className="block font-extrabold text-foreground uppercase tracking-wider text-[11px] mb-2 text-amber-700">
                          Periodontal Status
                        </label>
                        <p className="text-[10px] text-slate-500 mb-2 font-semibold">BOP / Pocket Depth / Mobility Grade / Recession</p>
                        <textarea
                          rows={3}
                          placeholder="Detailed periodontal findings..."
                          value={periodontalNotes}
                          onChange={(e) => setPeriodontalNotes(e.target.value)}
                          className="w-full rounded-xl border border-border bg-slate-50 p-3 font-medium outline-none focus:border-amber-500 resize-none text-xs"
                        />
                      </div>
                      <div className="rounded-2xl border border-border bg-white p-5 shadow-xs flex flex-col justify-center">
                        <label className="block font-extrabold text-foreground uppercase tracking-wider text-[11px] mb-2 text-amber-700">
                          Occlusal Analysis
                        </label>
                        <p className="text-[10px] text-slate-500 mb-2 font-semibold">Class I/II/III / Deep Bite / Open Bite / Cross Bite / Overjet</p>
                        <textarea
                          rows={3}
                          placeholder="Occlusal relationship and findings..."
                          value={occlusionNotes}
                          onChange={(e) => setOcclusionNotes(e.target.value)}
                          className="w-full rounded-xl border border-border bg-slate-50 p-3 font-medium outline-none focus:border-amber-500 resize-none text-xs"
                        />
                      </div>
                    </div>
                    <div className="rounded-2xl border border-border bg-white p-5 shadow-xs flex flex-col justify-between">
                      <div>
                        <label className="block font-extrabold text-foreground uppercase tracking-wider text-[11px] mb-3 text-amber-700">
                          Orthodontic Findings Checklist
                        </label>
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 max-h-56 overflow-y-auto space-y-2 mb-3">
                          {ORTHO_FINDINGS_OPTIONS.map((ortho) => {
                            const isSel = orthodonticFindings.includes(ortho);
                            return (
                              <label key={ortho} className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer hover:bg-white p-1.5 rounded-lg transition-colors border border-transparent hover:border-slate-200">
                                <input
                                  type="checkbox"
                                  checked={isSel}
                                  onChange={(e) => {
                                    if (e.target.checked) setOrthodonticFindings([...orthodonticFindings, ortho]);
                                    else setOrthodonticFindings(orthodonticFindings.filter((x) => x !== ortho));
                                  }}
                                  className="rounded size-4 text-amber-600"
                                />
                                {ortho}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                      <div className="border-t border-border pt-3">
                        <label className="block text-[10px] font-extrabold text-slate-500 mb-1.5 uppercase">
                          Additional Ortho Findings:
                        </label>
                        <input
                          type="text"
                          placeholder="Type specific orthodontic observation..."
                          value={otherOrthoFinding}
                          onChange={(e) => setOtherOrthoFinding(e.target.value)}
                          className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs outline-none focus:border-amber-500 font-medium shadow-2xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {examActiveTab === "investigations" && (
                <div className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    <div className="rounded-2xl border border-border bg-white p-5 shadow-xs flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                          <h4 className="font-extrabold text-sm text-foreground uppercase tracking-wider flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-blue-50">
                              <Eye className="size-4 text-blue-600" />
                            </span>
                            Radiographic Investigations
                          </h4>
                          <button
                            type="button"
                            onClick={handleSyncChartedTeethToIOPA}
                            className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-[10px] font-bold border border-blue-200 cursor-pointer shadow-2xs"
                            title="Import teeth marked in Odontogram directly into IOPA"
                          >
                            Sync Charted Teeth → IOPA
                          </button>
                        </div>
                        <div className="space-y-2 mb-4 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                          <div className="flex items-center justify-between">
                            <label className="block font-extrabold text-xs text-slate-700 uppercase tracking-wider">
                               1. IOPA
                            </label>
                            <span className="text-[10px] text-slate-400 font-medium">Or toggle directly on Odontogram</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Tooth No (e.g. 16, 21)"
                              value={iopaToothInput}
                              onChange={(e) => setIopaToothInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  if (iopaToothInput.trim() && !iopaTeeth.includes(iopaToothInput.trim())) {
                                    setIopaTeeth([...iopaTeeth, iopaToothInput.trim()]);
                                    setIopaToothInput("");
                                  }
                                }
                              }}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs w-40 font-mono font-bold shadow-2xs focus:border-blue-500 outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (iopaToothInput.trim() && !iopaTeeth.includes(iopaToothInput.trim())) {
                                  setIopaTeeth([...iopaTeeth, iopaToothInput.trim()]);
                                  setIopaToothInput("");
                                }
                              }}
                              className="rounded-xl bg-slate-800 text-white px-4 py-1.5 text-xs font-bold cursor-pointer shadow-2xs hover:bg-slate-900"
                            >
                              + Add
                            </button>
                          </div>
                          {iopaTeeth.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1.5">
                              {iopaTeeth.map((t) => (
                                <span key={t} className="rounded-lg bg-blue-100 border border-blue-200 px-2.5 py-1 text-[11px] font-bold text-blue-900 font-mono shadow-2xs flex items-center gap-1">
                                  #{t}
                                  <button type="button" onClick={() => setIopaTeeth(iopaTeeth.filter((x) => x !== t))} className="cursor-pointer text-blue-400 hover:text-rose-600 font-extrabold">
                                    ×
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="mb-4 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                          <label className="flex items-center gap-2.5 cursor-pointer font-bold text-xs text-slate-800">
                            <input
                              type="checkbox"
                              checked={selectedRadiographs.includes("OPG")}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedRadiographs([...selectedRadiographs, "OPG"]);
                                else setSelectedRadiographs(selectedRadiographs.filter((r) => r !== "OPG"));
                              }}
                              className="rounded size-4 text-blue-600"
                            />
                            <span> 2. OPG</span>
                          </label>
                        </div>
                        <div className="bg-sky-50/70 p-3.5 rounded-xl border border-sky-200 space-y-2">
                          <label className="block font-extrabold text-xs text-sky-950 uppercase tracking-wider">
                             3. CBCT
                          </label>
                          <div className="flex items-center gap-2 flex-wrap">
                            <select
                              value={cbctSelection}
                              onChange={(e) => setCbctSelection(e.target.value)}
                              className="rounded-xl border border-sky-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-2xs focus:border-sky-500 outline-none flex-1 min-w-[200px]"
                            >
                              <option value="">-- No CBCT Scan Ordered --</option>
                              <option value="Single Tooth / Endodontic FOV">Single Tooth (High Resolution FOV)</option>
                              <option value="Maxillary Anterior Segment">Quadrant - Maxillary Anterior</option>
                              <option value="Maxillary Right Posterior">Quadrant - Maxillary Right Posterior</option>
                              <option value="Maxillary Left Posterior">Quadrant - Maxillary Left Posterior</option>
                              <option value="Mandibular Anterior Segment">Quadrant - Mandibular Anterior</option>
                              <option value="Mandibular Right Posterior">Quadrant - Mandibular Right Posterior</option>
                              <option value="Mandibular Left Posterior">Quadrant - Mandibular Left Posterior</option>
                              <option value="Full Maxilla Arch">Full Maxillary Arch</option>
                              <option value="Full Mandible Arch">Full Mandibular Arch</option>
                              <option value="Dual Arch (Both Jaws)">Dual Arch (Full Bimaxillary FOV)</option>
                              <option value="TMJ Bilateral (Open/Closed)">TMJ Bilateral (Open &amp; Closed Mouth)</option>
                            </select>
                            {cbctSelection.includes("Single Tooth") && (
                              <input
                                type="text"
                                placeholder="Tooth #"
                                value={cbctToothNo}
                                onChange={(e) => setCbctToothNo(e.target.value)}
                                className="w-20 rounded-xl border border-sky-300 bg-white px-2.5 py-2 text-xs font-mono font-bold shadow-2xs focus:border-sky-500 outline-none text-center"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="border-t border-slate-100 pt-3">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-800 mb-2">
                          <input
                            type="checkbox"
                            checked={selectedRadiographs.includes("MRI")}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedRadiographs([...selectedRadiographs, "MRI"]);
                              else setSelectedRadiographs(selectedRadiographs.filter((r) => r !== "MRI"));
                            }}
                            className="rounded size-4 text-blue-600"
                          />
                          <span> MRI TMJ</span>
                        </label>
                        <input
                          type="text"
                          placeholder="Other imaging (e.g. Lateral Ceph, Occlusal Radiograph)..."
                          value={otherRadiograph}
                          onChange={(e) => setOtherRadiograph(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium shadow-2xs outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div className="rounded-2xl border border-border bg-white p-5 shadow-xs flex flex-col justify-between">
                      <div>
                        <h4 className="font-extrabold text-sm text-foreground uppercase tracking-wider flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                          <span className="p-1.5 rounded-lg bg-emerald-50">
                            <TestTube className="size-4 text-emerald-600" />
                          </span>
                          Blood &amp; Serology Investigations
                        </h4>
                        <div className="grid grid-cols-2 gap-y-3 gap-x-2 bg-slate-50 p-4 rounded-xl border border-slate-100">
                          {BLOOD_TESTS_OPTIONS.map((bt) => {
                            const isSel = selectedBloodTests.includes(bt);
                            return (
                              <label key={bt} className="flex items-center gap-2.5 text-xs font-bold text-slate-700 cursor-pointer hover:bg-white p-1 rounded-lg transition-colors border border-transparent hover:border-slate-200">
                                <input
                                  type="checkbox"
                                  checked={isSel}
                                  onChange={(e) => {
                                    if (e.target.checked) setSelectedBloodTests([...selectedBloodTests, bt]);
                                    else setSelectedBloodTests(selectedBloodTests.filter((x) => x !== bt));
                                  }}
                                  className="rounded size-4 text-emerald-600"
                                />
                                {bt}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                      <div className="mt-4 border-t border-slate-100 pt-4">
                        <label className="block text-[10px] font-extrabold text-slate-500 mb-1.5 uppercase tracking-wider">
                          Additional Lab Pathology Tests:
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Thyroid Profile, Serum Calcium, Vitamin B12..."
                          value={otherBloodTest}
                          onChange={(e) => setOtherBloodTest(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium shadow-2xs focus:border-emerald-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {examActiveTab === "diagnosis" && (
                <div className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    <div className="rounded-2xl border border-border bg-white p-5 shadow-xs flex flex-col justify-between">
                      <div className="space-y-3">
                        <label className="block font-extrabold text-sm text-foreground uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3 mb-3">
                          <span className="p-1.5 bg-purple-50 rounded-lg">
                            <FileText className="size-4 text-purple-600" />
                          </span>
                          Definitive Diagnosis
                        </label>
                        <div className="flex flex-wrap gap-2 min-h-[40px] bg-slate-50 p-3 rounded-xl border border-slate-100">
                          {diagnosisList.length === 0 && (
                            <span className="text-xs text-slate-400 italic">No diagnosis selected...</span>
                          )}
                          {diagnosisList.map((diag) => (
                            <span
                              key={diag}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-purple-100 border border-purple-200 px-3 py-1.5 text-xs font-bold text-purple-800 shadow-2xs"
                            >
                              {diag}
                              <button
                                type="button"
                                onClick={() => setDiagnosisList(diagnosisList.filter((d) => d !== diag))}
                                className="hover:text-rose-600 text-purple-400 cursor-pointer font-extrabold ml-1"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 pt-2">
                          <input
                            type="text"
                            placeholder="Type new diagnosis and press Enter..."
                            value={diagnosisInput}
                            onChange={(e) => setDiagnosisInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddDiagnosis(diagnosisInput);
                              }
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-purple-500 font-medium shadow-2xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddDiagnosis(diagnosisInput)}
                            className="rounded-xl bg-slate-800 px-5 py-2.5 text-xs font-bold text-white shadow-xs shrink-0 cursor-pointer hover:bg-slate-900 transition-colors"
                          >
                            + Add
                          </button>
                        </div>
                      </div>
                      <div className="pt-4 mt-4 border-t border-slate-100">
                        <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-2">
                          Master Directory Quick-Select:
                        </span>
                        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-100 shadow-inner">
                          {diagnosisMaster.map((d) => (
                            <span
                              key={d}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] text-slate-600 hover:border-purple-300 shadow-2xs"
                            >
                              <button
                                type="button"
                                onClick={() => handleAddDiagnosis(d)}
                                className="hover:text-purple-700 font-bold cursor-pointer"
                              >
                                + {d}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteMasterDiagnosis(d);
                                }}
                                title="Remove from directory"
                                className="text-slate-300 hover:text-rose-600 ml-1 text-[11px] cursor-pointer font-extrabold"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-2xl border border-border bg-white p-5 shadow-xs flex flex-col justify-between">
                      <div>
                        <label className="block font-extrabold text-sm text-foreground uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
                          <span className="p-1.5 bg-amber-50 rounded-lg">
                            <Activity className="size-4 text-amber-600" />
                          </span>
                           Prognosis Assessment
                        </label>
                        <div className="flex flex-col gap-3">
                          {(["Endodontic", "Restorative", "Periodontal"] as const).map((cat) => {
                            const entry = (prognosisData as any)?.[cat];
                            return (
                              <div
                                key={cat}
                                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 shadow-2xs"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <span className="font-extrabold text-xs text-slate-800">{cat} Matrix</span>
                                  <select
                                    value={entry?.status || ""}
                                    onChange={(e) =>
                                      setPrognosisData({
                                        ...prognosisData,
                                        [cat]: { status: e.target.value, notes: entry?.notes || "" },
                                      })
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 w-full sm:w-48 outline-none focus:border-amber-500 shadow-2xs"
                                  >
                                    <option value="">-- Unassessed --</option>
                                    <option value="Excellent">Excellent</option>
                                    <option value="Good">Good</option>
                                    <option value="Fair">Fair</option>
                                    <option value="Compromised">Compromised</option>
                                    <option value="Poor">Poor / Hopeless</option>
                                  </select>
                                </div>
                                {entry?.status && (
                                  <input
                                    type="text"
                                    placeholder={`Specific ${cat} notes / observations...`}
                                    value={entry.notes || ""}
                                    onChange={(e) =>
                                      setPrognosisData({
                                        ...prognosisData,
                                        [cat]: { status: entry.status, notes: e.target.value },
                                      })
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-amber-500 font-medium shadow-2xs"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                    <div className="mb-1.5">
                      <label className="block font-extrabold text-slate-700 uppercase text-[10px] tracking-wider"> Clinical Notes</label>
                    </div>
                    <input
                      type="text"
                      placeholder="Additional observations, patient preferences, strict chairside instructions..."
                      value={clinicalNotes}
                      onChange={(e) => setClinicalNotes(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium shadow-2xs outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 sm:px-6 border-t border-border bg-white flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 shadow-[0_-4px_10px_rgba(0,0,0,0.03)] z-10">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 font-extrabold uppercase tracking-wider">Active Workspace:</span>
                <span className="px-3 py-1 rounded-xl bg-blue-50 text-blue-700 font-bold uppercase text-[10px] border border-blue-100 shadow-2xs">
                  Phase {examActiveTab === "history" ? "1" : examActiveTab === "odontogram" ? "2" : examActiveTab === "implant" ? "3" : examActiveTab === "perio" ? "4" : examActiveTab === "investigations" ? "5" : "6"}: {examActiveTab}
                </span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shadow-2xs transition-colors"
                >
                  Cancel / Close
                </button>
                {!isHistoricalReadOnly ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSaveClinicalRecord("none")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-md transition-colors"
                    >
                      <Save className="size-4" />
                      Save Record Only
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveClinicalRecord("treatment_plan")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
                    >
                      <FlaskConical className="size-4" />
                      <span>Save &amp; Proceed to Treatment Plan →</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveClinicalRecord("reports")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all cursor-pointer"
                    >
                      Save &amp; Proceed to Reports
                      <ArrowRight className="size-4 ml-1" />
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
      {viewRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="no-print flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
                  <Stethoscope className="size-4" />
                </span>
                Clinical Examination Record
              </h3>
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {(() => {
              const pat = patients.find((p) => String(p.id) === String(viewRecord.patientId)) || patients[0];
              return (
                <ClinicLetterhead
                  patient={pat}
                  issueDate={viewRecord.date}
                  episodeId={viewRecord.episodeId}
                >
                  <div className="space-y-2.5 text-slate-800 text-xs pt-2">
                    <div className="py-1  border-y border-slate-300 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-800">
                      Clinical Examination &amp; Diagnostic Findings
                    </div>

                    <div className="space-y-1.5">
                      <p>
                        <strong className="text-slate-900 font-bold">Chief Complaint:</strong>{" "}
                        <span className="text-slate-800 font-medium">{viewRecord.chiefComplaint || "—"}</span>
                      </p>
                      {viewRecord.historyOfPresentIllness && (
                        <p>
                          <strong className="text-slate-900 font-bold">History of Present Illness (HoPI):</strong>{" "}
                          <span className="text-slate-700">{viewRecord.historyOfPresentIllness}</span>
                        </p>
                      )}
                      {Array.isArray(viewRecord.pastMedicalHistory) && viewRecord.pastMedicalHistory.length > 0 && (
                        <p>
                          <strong className="text-slate-900 font-bold">Past Medical History:</strong>{" "}
                          <span className="text-rose-700 font-bold">{viewRecord.pastMedicalHistory.join(", ")}</span>
                        </p>
                      )}
                      {viewRecord.medications && (
                        <p>
                          <strong className="text-slate-900 font-bold">Current Medications:</strong>{" "}
                          <span className="text-slate-700">{viewRecord.medications}</span>
                        </p>
                      )}
                      {Array.isArray(viewRecord.diagnosis) && viewRecord.diagnosis.length > 0 && (
                        <p>
                          <strong className="text-slate-900 font-bold">Provisional / Definitive Diagnosis:</strong>{" "}
                          <span className="text-emerald-800 font-bold">{viewRecord.diagnosis.join(", ")}</span>
                        </p>
                      )}
                      {viewRecord.clinicalNotes && (
                        <p>
                          <strong className="text-slate-900 font-bold">Clinical Examination Notes:</strong>{" "}
                          <span className="text-slate-700">{viewRecord.clinicalNotes}</span>
                        </p>
                      )}
                    </div>

                    <div className="pt-8 flex justify-end items-end border-t border-slate-300 mt-6 text-[10px]">
              <div className="text-right">
                <p className="font-extrabold text-slate-900 text-xs">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
                <p className="text-slate-600 font-medium">Authorized Signature &amp; Stamp</p>
              </div>
            </div>
                  </div>
                </ClinicLetterhead>
              );
            })()}

            <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 mt-4">
              <button
                type="button"
                disabled={isSendingWa === viewRecord.id}
                onClick={() => handleShareRecordWhatsApp(viewRecord)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSendingWa === viewRecord.id ? <Loader2 className="size-3.5 animate-spin" /> : <Share2 className="size-3.5" />}
                <span>{isSendingWa === viewRecord.id ? "Sending..." : "Share via WhatsApp"}</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewRecord(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Close / Exit
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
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