import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Stethoscope,
  Plus,
  Search,
  Trash2,
  Edit,
  Printer,
  Share2,
  X,
  Lock,
  ArrowLeft,
  Save,
  Eye,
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
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated/clinical-records")({
  component: ClinicalRecordsPage,
});

const MEDICAL_HISTORY_MASTER_KEY = "clinic_medical_history_master";
const DIAGNOSIS_MASTER_KEY = "clinic_diagnosis_master";
const TOOTH_CONDITIONS_MASTER_KEY = "clinic_tooth_conditions_master";
const ADMIN_PASSWORD_KEY = "clinic_admin_password";

const DEFAULT_TOOTH_CONDITIONS = [
  "Caries",
  "Pulp Exposure",
  "Root Piece",
  "Attrition",
  "Mobility",
  "Fractured Cusp",
  "Abrasion",
  "Erosion",
  "Periapical Abscess",
  "Grossly Caries",
  "Impacted",
  "Missing",
  "Restoration Present",
  "Crown / Bridge",
];

const DEFAULT_MEDICAL_CONDITIONS = [
  "Diabetes", "Hypertension", "Hypotension", "Angiography", "Angioplasty",
  "CABG", "Allergy", "Anti-platelet Therapy", "Pregnancy", "Thyroid",
  "Anaemia", "Asthma", "Arthritis", "Epilepsy", "Hepatitis", "Carcinoma",
  "TB", "Leprosy", "Kidney Ailment", "Lung Ailment", "Liver Ailment",
  "Migraine", "HIV", "Dengue", "Myocardial Infarction"
];

// FDI Quadrants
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
  "HbA1C", "PT / INR", "LFT", "KFT"
];

export function ClinicalRecordsPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();

  // Role Guard: Redirect Receptionist back to Registration
  useEffect(() => {
    if (currentSession?.role?.toLowerCase() === "receptionist") {
      alert("Access Denied: Clinical Records are restricted to the Dentist.");
      navigate({ to: "/registration" });
    }
  }, [currentSession, navigate]);

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [records, setRecords] = useState<ClinicalRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [medicalMaster, setMedicalMaster] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_MEDICAL_CONDITIONS;
    const saved = localStorage.getItem(MEDICAL_HISTORY_MASTER_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MEDICAL_CONDITIONS;
  });

  const [diagnosisMaster, setDiagnosisMaster] = useState<string[]>(() => {
    if (typeof window === "undefined") return MASTER_CONDITIONS;
    const saved = localStorage.getItem(DIAGNOSIS_MASTER_KEY);
    return saved ? JSON.parse(saved) : MASTER_CONDITIONS;
  });

  // Tooth Condition Notes Master
  const [toothConditionsMaster, setToothConditionsMaster] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_TOOTH_CONDITIONS;
    const saved = localStorage.getItem(TOOTH_CONDITIONS_MASTER_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_TOOTH_CONDITIONS;
  });
  const [toothConditionSearch, setToothConditionSearch] = useState("");

  // State controls
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [viewRecord, setViewRecord] = useState<ClinicalRecord | null>(null);

  // Password Deletion Master Check
  const [deleteRecordId, setDeleteRecordId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  // Active locked-in patient
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  // Clinical Exam Form State
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [historyOfPresentIllness, setHistoryOfPresentIllness] = useState("");
  const [selectedMedicalHistory, setSelectedMedicalHistory] = useState<string[]>([]);
  const [newMedicalInput, setNewMedicalInput] = useState("");
  const [medications, setMedications] = useState("");
  const [physicianName, setPhysicianName] = useState("");
  const [physicianContact, setPhysicianContact] = useState("");
  const [pastDentalHistory, setPastDentalHistory] = useState("");
  const [extraoralExam, setExtraoralExam] = useState("");

  // Odontogram State
  const [chartingMode, setChartingMode] = useState<"Dentulous" | "Edentulous">("Dentulous");
  const [dentitionType, setDentitionType] = useState<"Adult" | "Deciduous" | "Mixed">("Adult");
  const [edentulousArch, setEdentulousArch] = useState<"Maxilla" | "Mandible" | "Maxilla & Mandible">("Maxilla & Mandible");
  const [odontogramData, setOdontogramData] = useState<Record<string, any>>({});
  const [activeTooth, setActiveTooth] = useState<number | null>(null);
  const [manualToothInput, setManualToothInput] = useState("");

  // Investigations & Vitals
  const [iopaToothInput, setIopaToothInput] = useState("");
  const [iopaTeeth, setIopaTeeth] = useState<string[]>([]);
  const [selectedRadiographs, setSelectedRadiographs] = useState<string[]>([]);
  const [cbctSelection, setCbctSelection] = useState<string>("");
  const [cbctToothNo, setCbctToothNo] = useState("");
  const [selectedBloodTests, setSelectedBloodTests] = useState<string[]>([]);
  const [otherBloodTest, setOtherBloodTest] = useState("");
  const [otherRadiograph, setOtherRadiograph] = useState("");

  const [vitals, setVitals] = useState({
    heartRate: "",
    pulse: "",
    bloodPressure: "",
    respiratoryRate: "",
  });

  // Soft Tissue & Orthodontic Findings
  const [periodontalNotes, setPeriodontalNotes] = useState("");
  const [occlusionNotes, setOcclusionNotes] = useState("");
  const [orthodonticFindings, setOrthodonticFindings] = useState<string[]>([]);
  const [otherOrthoFinding, setOtherOrthoFinding] = useState("");

  // Diagnosis
  const [diagnosisList, setDiagnosisList] = useState<string[]>([]);
  const [diagnosisInput, setDiagnosisInput] = useState("");

  // Prognosis
  const [prognosisData, setPrognosisData] = useState<{
    Endodontic?: { status: string; notes: string };
    Restorative?: { status: string; notes: string };
    Periodontal?: { status: string; notes: string };
  }>({});

  const [recallPeriod, setRecallPeriod] = useState<string>("");
  const [clinicalNotes, setClinicalNotes] = useState("");

  const handleOpenNewExam = (patIdToUse?: string) => {
    const pId = patIdToUse || localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    setEditingRecordId(null);
    setChiefComplaint("");
    setHistoryOfPresentIllness("");
    setSelectedMedicalHistory([]);
    setMedications("");
    setPhysicianName("");
    setPhysicianContact("");
    setPastDentalHistory("");
    setExtraoralExam("");
    setChartingMode("Dentulous");
    setDentitionType("Adult");
    setEdentulousArch("Maxilla & Mandible");
    setOdontogramData({});
    setActiveTooth(null);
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
    setRecallPeriod("");
    setClinicalNotes("");
    setToothConditionSearch("");
    setIsFormOpen(true);
  };

  // Fetch live patients and clinical records from Supabase cloud on mount
  useEffect(() => {
    async function fetchData() {
      try {
        const [cloudPts, cloudRecs] = await Promise.all([
          syncPatientsFromCloud(),
          syncClinicalRecordsFromCloud(),
        ]);
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        setRecords(cloudRecs || []);
      } catch (e) {
        console.error("Failed to sync clinical data:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  useEffect(() => {
    localStorage.setItem(MEDICAL_HISTORY_MASTER_KEY, JSON.stringify(medicalMaster));
  }, [medicalMaster]);

  useEffect(() => {
    localStorage.setItem(DIAGNOSIS_MASTER_KEY, JSON.stringify(diagnosisMaster));
  }, [diagnosisMaster]);

  useEffect(() => {
    localStorage.setItem(TOOTH_CONDITIONS_MASTER_KEY, JSON.stringify(toothConditionsMaster));
  }, [toothConditionsMaster]);

  // Listen for direct module jump from Registration
  useEffect(() => {
    const checkAutoOpen = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_exam");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_exam");
        handleOpenNewExam(lockedId || "");
      }
    };

    checkAutoOpen();
    window.addEventListener("clinic_trigger_exam_modal", checkAutoOpen);
    return () => window.removeEventListener("clinic_trigger_exam_modal", checkAutoOpen);
  }, []);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  const handleAddMedicalHistory = (cond: string) => {
    const trimmed = cond.trim();
    if (!trimmed) return;
    if (!selectedMedicalHistory.includes(trimmed)) {
      setSelectedMedicalHistory([...selectedMedicalHistory, trimmed]);
    }
    if (!medicalMaster.includes(trimmed)) {
      setMedicalMaster([...medicalMaster, trimmed]);
    }
    setNewMedicalInput("");
  };

  const handleAddDiagnosis = (diag: string) => {
    const trimmed = diag.trim();
    if (!trimmed) return;
    if (!diagnosisList.includes(trimmed)) {
      setDiagnosisList([...diagnosisList, trimmed]);
    }
    if (!diagnosisMaster.includes(trimmed)) {
      setDiagnosisMaster([...diagnosisMaster, trimmed]);
    }
    setDiagnosisInput("");
  };

  const handleDeleteMasterDiagnosis = (diag: string) => {
    setDiagnosisMaster(diagnosisMaster.filter((d) => d !== diag));
    setDiagnosisList(diagnosisList.filter((d) => d !== diag));
  };

  const handleAddConditionTagToTooth = (tag: string) => {
    if (!activeTooth) return;
    const currentNotes = odontogramData[activeTooth.toString()]?.notes || "";
    const noteItems = currentNotes ? currentNotes.split(", ").map((s: string) => s.trim()) : [];
    if (!noteItems.includes(tag)) {
      const updated = noteItems.length > 0 ? `${currentNotes}, ${tag}` : tag;
      handleUpdateToothField(activeTooth, "notes", updated);
    }
  };

  const handleRemoveConditionTagFromTooth = (tagToRemove: string) => {
    if (!activeTooth) return;
    const currentNotes = odontogramData[activeTooth.toString()]?.notes || "";
    const updated = currentNotes
      .split(", ")
      .map((s: string) => s.trim())
      .filter((s: string) => s !== tagToRemove)
      .join(", ");
    handleUpdateToothField(activeTooth, "notes", updated);
  };

  const handleDeleteMasterToothCondition = (cond: string) => {
    setToothConditionsMaster(toothConditionsMaster.filter((c) => c !== cond));
    if (activeTooth) {
      handleRemoveConditionTagFromTooth(cond);
    }
  };

  const handleSaveAsTypeCondition = () => {
    const trimmed = toothConditionSearch.trim();
    if (!trimmed) return;
    if (!toothConditionsMaster.includes(trimmed)) {
      setToothConditionsMaster([...toothConditionsMaster, trimmed]);
    }
    handleAddConditionTagToTooth(trimmed);
    setToothConditionSearch("");
  };

  const handleToothClick = (toothNo: number) => {
    const key = toothNo.toString();
    const existing = odontogramData[key];

    if (existing && existing.selected) {
      if (activeTooth === toothNo) {
        const copy = { ...odontogramData };
        delete copy[key];
        setOdontogramData(copy);
        const remainingKeys = Object.keys(copy);
        setActiveTooth(remainingKeys.length > 0 ? Number(remainingKeys[remainingKeys.length - 1]) : null);
      } else {
        setActiveTooth(toothNo);
      }
    } else {
      setOdontogramData({
        ...odontogramData,
        [key]: { selected: true, tender: false, cariousSurfaces: [], notes: "" },
      });
      setActiveTooth(toothNo);
    }
  };

  const handleAddManualTooth = () => {
    const tNum = parseInt(manualToothInput.trim(), 10);
    if (!tNum || isNaN(tNum)) return;
    const key = tNum.toString();
    if (!odontogramData[key]) {
      setOdontogramData({
        ...odontogramData,
        [key]: { selected: true, tender: false, cariousSurfaces: [], notes: "" },
      });
    }
    setActiveTooth(tNum);
    setManualToothInput("");
  };

  const handleUpdateToothField = (toothNo: number, field: string, value: any) => {
    const key = toothNo.toString();
    const existing = odontogramData[key] || { selected: true, tender: false, cariousSurfaces: [], notes: "" };
    setOdontogramData({
      ...odontogramData,
      [key]: { ...existing, [field]: value },
    });
  };

  const handleToggleSurface = (toothNo: number, surface: string) => {
    const key = toothNo.toString();
    const existing = odontogramData[key] || { selected: true, tender: false, cariousSurfaces: [], notes: "" };
    const surfaces = existing.cariousSurfaces || [];
    const updated = surfaces.includes(surface)
      ? surfaces.filter((s: string) => s !== surface)
      : [...surfaces, surface];
    handleUpdateToothField(toothNo, "cariousSurfaces", updated);
  };

  const handleRemoveToothFromChart = (toothNo: number) => {
    const key = toothNo.toString();
    const copy = { ...odontogramData };
    delete copy[key];
    setOdontogramData(copy);
    const remainingKeys = Object.keys(copy);
    setActiveTooth(remainingKeys.length > 0 ? Number(remainingKeys[remainingKeys.length - 1]) : null);
  };

  const handleSaveClinicalRecord = async (proceedToReports: boolean = false) => {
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

    const recordId = editingRecordId || `rec_${Date.now()}`;
    const newRecord: ClinicalRecord = {
      id: recordId,
      patientId: selectedPatientId,
      date: new Date().toLocaleDateString("en-IN"),
      chiefComplaint,
      historyOfPresentIllness,
      pastMedicalHistory: selectedMedicalHistory,
      medications,
      physicianName,
      physicianContact,
      pastDentalHistory,
      extraoralExamination: extraoralExam,
      dentitionType: chartingMode === "Edentulous" ? "Edentulous" : dentitionType,
      odontogramData,
      investigations: {
        radiographs: [
          ...selectedRadiographs,
          ...(iopaTeeth.length ? [`IOPA: Teeth ${iopaTeeth.join(", ")}`] : []),
          ...(cbctSelection ? [`CBCT: ${cbctSelection} ${cbctToothNo ? `(#${cbctToothNo})` : ""}`] : []),
          ...(otherRadiograph ? [otherRadiograph] : []),
        ],
        blood: [
          ...selectedBloodTests,
          ...(otherBloodTest ? [otherBloodTest] : []),
        ],
      },
      vitals,
      softTissueExamination: "",
      periodontalStatus: periodontalNotes,
      occlusion: occlusionNotes,
      orthodonticFindings: allOrthoFindings,
      diagnosis: diagnosisList,
      prognosis: Object.entries(prognosisData).map(([cat, val]) => ({
        category: cat as any,
        status: val.status as any,
        notes: val.notes,
      })),
      recallPeriod: recallPeriod || "Not Specified",
      clinicalNotes,
    };

    await upsertClinicalRecordToCloud(newRecord);
    const updatedRecords = await syncClinicalRecordsFromCloud();
    setRecords(updatedRecords);

    setActivePatientId(selectedPatientId);
    localStorage.setItem("clinic_active_patient_id", selectedPatientId);
    setIsFormOpen(false);

    if (proceedToReports) {
      localStorage.setItem("clinic_auto_open_report", "true");
      navigate({ to: "/reports" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_trigger_report_modal"));
      }, 50);
    }
  };

  const handleConfirmDelete = async () => {
    const storedPassword = localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
    if (adminPassword !== storedPassword) {
      setPasswordError(true);
      return;
    }
    if (deleteRecordId) {
      await deleteClinicalRecordFromCloud(deleteRecordId);
      const updatedRecords = await syncClinicalRecordsFromCloud();
      setRecords(updatedRecords);
      setDeleteRecordId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const filteredRecords = records.filter((r) => {
    const pat = patients.find((p) => String(p.id) === String(r.patientId)) || patients[0];
    const term = ledgerSearch.toLowerCase();
    return (
      (pat?.name || "").toLowerCase().includes(term) ||
      (pat?.registrationId || "").toLowerCase().includes(term) ||
      (r.chiefComplaint || "").toLowerCase().includes(term) ||
      (r.date || "").includes(term)
    );
  });

  const renderToothCircle = (t: number, isDeciduous: boolean = false) => {
    const isSel = odontogramData[t.toString()]?.selected;
    const isTender = odontogramData[t.toString()]?.tender;
    const isActive = activeTooth === t;

    const baseColorClass = isDeciduous
      ? "bg-purple-50 text-purple-900 border-purple-300 hover:border-purple-600 dark:bg-purple-950/30 dark:text-purple-200 dark:border-purple-800"
      : "bg-sky-50 text-sky-900 border-sky-300 hover:border-sky-600 dark:bg-sky-950/30 dark:text-sky-200 dark:border-sky-800";

    return (
      <button
        key={t}
        type="button"
        onClick={() => handleToothClick(t)}
        title={`Tooth FDI #${t} (${isDeciduous ? "Deciduous" : "Adult"})`}
        className={`grid size-8 place-items-center rounded-full font-mono text-[11px] font-bold transition border-2 cursor-pointer ${
          isActive ? "ring-2 ring-primary ring-offset-1 scale-105" : ""
        } ${
          isTender
            ? "bg-red-500 text-white border-red-600 shadow-xs"
            : isSel
            ? isDeciduous
              ? "bg-purple-600 text-white border-purple-700 shadow-xs"
              : "bg-amber-500 text-white border-amber-600 shadow-xs"
            : baseColorClass
        }`}
      >
        {t}
      </button>
    );
  };

  const selectedTeethList = Object.keys(odontogramData)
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

  if (currentSession?.role?.toLowerCase() === "receptionist") {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Stethoscope className="size-5 text-primary" />
            Clinical Records & FDI Odontogram
          </h1>
          <p className="text-xs text-muted-foreground">
            Complete clinical examination, tooth charting, investigations, and cloud-synced diagnostic records.
          </p>
        </div>
        <button
          onClick={() => handleOpenNewExam()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
        >
          <Plus className="size-4" />
          + New Clinical Examination
        </button>
      </div>

      {/* Main Ledger Search */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search clinical history by Patient Name, Registration ID, Chief Complaint, or Date..."
          value={ledgerSearch}
          onChange={(e) => setLedgerSearch(e.target.value)}
          className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        {ledgerSearch && (
          <button onClick={() => setLedgerSearch("")} className="text-muted-foreground hover:text-foreground cursor-pointer">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Clinical History Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Chief Complaint</th>
                <th className="px-4 py-3">Diagnosis</th>
                <th className="px-4 py-3">Recall</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing clinical records from cloud...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No clinical examination records found. Click &quot;+ New Clinical Examination&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const pat = patients.find((p) => String(p.id) === String(rec.patientId)) || patients[0];
                  return (
                    <tr key={rec.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{rec.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{pat?.registrationId || "2026-09-0001"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || "Dr. Ghule Patient"}</td>
                      <td className="px-4 py-3 text-foreground line-clamp-1">{rec.chiefComplaint}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {rec.diagnosis?.join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-lilac/30 px-2 py-0.5 text-[10px] font-semibold text-foreground">
                          {rec.recallPeriod || "N/A"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* 1. View: Blue */}
                          <button
                            type="button"
                            onClick={() => setViewRecord(rec)}
                            title="View Complete Exam"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

                          {/* 2. Edit: Amber */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecordId(rec.id);
                              setSelectedPatientId(rec.patientId);
                              setChiefComplaint(rec.chiefComplaint);
                              setHistoryOfPresentIllness(rec.historyOfPresentIllness || "");
                              setSelectedMedicalHistory(rec.pastMedicalHistory || []);
                              setMedications(rec.medications || "");
                              setPhysicianName(rec.physicianName || "");
                              setPhysicianContact(rec.physicianContact || "");
                              setPastDentalHistory(rec.pastDentalHistory || "");
                              setExtraoralExam(rec.extraoralExamination || "");
                              setOdontogramData(rec.odontogramData || {});
                              const keys = Object.keys(rec.odontogramData || {});
                              setActiveTooth(keys.length > 0 ? Number(keys[0]) : null);
                              setPeriodontalNotes(rec.periodontalStatus || "");
                              setOcclusionNotes(rec.occlusion || "");
                              setOrthodonticFindings(rec.orthodonticFindings || []);
                              setDiagnosisList(rec.diagnosis || []);
                              setRecallPeriod(rec.recallPeriod === "Not Specified" ? "" : rec.recallPeriod || "");
                              setClinicalNotes(rec.clinicalNotes || "");
                              setIsFormOpen(true);
                            }}
                            title="Edit Clinical Examination"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

                          {/* 3. Print: Purple */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewRecord(rec);
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Record"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>

                          {/* 4. Share: Emerald */}
                          <button
                            type="button"
                            onClick={() => {
                              const patName = pat?.name || "Patient";
                              const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Clinical Examination Record*\nPatient: ${patName} (${pat?.registrationId || ""})\nDate: ${rec.date}\nChief Complaint: ${rec.chiefComplaint}\nDiagnosis: ${rec.diagnosis?.join(", ") || "—"}\nRecall: ${rec.recallPeriod || "As advised"}`;
                              const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
                              window.open(waUrl, "_blank", "noopener,noreferrer");
                            }}
                            title="Share via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Share2 className="size-3.5" />
                          </button>

                          {/* 5. Delete: Rose */}
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteRecordId(rec.id);
                              setAdminPassword("");
                              setPasswordError(false);
                            }}
                            title="Delete Exam"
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

      {/* Full Clinical Examination Form Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4">
          <div className="w-full max-w-5xl rounded-2xl bg-card p-5 sm:p-6 shadow-2xl border border-border max-h-[95vh] overflow-y-auto space-y-6 text-xs font-sans">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3 gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Stethoscope className="size-4 text-primary" />
                  {editingRecordId ? "Edit Clinical Examination" : "New Patient Clinical Examination"}
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Dr. Ghule Dental Care & Root Canal Centre · Clinical Record
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activePatient) setActivePatientId(activePatient.id);
                    navigate({ to: "/registration" });
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  Back to Registration
                </button>
                <button onClick={() => setIsFormOpen(false)} className="text-muted-foreground hover:text-foreground p-1 cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block font-bold text-foreground mb-1">
                  Patient Name * (Locked In)
                </label>
                {activePatient ? (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-primary">{activePatient.name}</span>
                    <span className="font-mono text-muted-foreground text-xs">({activePatient.registrationId})</span>
                    <span className="text-muted-foreground text-xs">· {activePatient.age} yrs · {activePatient.gender}</span>
                  </div>
                ) : (
                  <p className="text-destructive font-semibold">No patient locked in. Select from directory below.</p>
                )}
              </div>

              <div className="w-full sm:w-72">
                <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">
                  Or Search from Directory
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
                  }}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                >
                  <option value="">-- Choose Registered Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.registrationId}) - {p.mobile}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">Chief Complaint *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Pain in lower right back tooth since 3 days"
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2.5 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">History of Present Illness</label>
                <textarea
                  rows={2}
                  placeholder="Onset, duration, intensity, radiating pain, triggers..."
                  value={historyOfPresentIllness}
                  onChange={(e) => setHistoryOfPresentIllness(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2.5 outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
              <label className="block font-semibold">Past Medical History (Search or Add New)</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {selectedMedicalHistory.map((cond) => (
                  <span
                    key={cond}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary"
                  >
                    {cond}
                    <button
                      type="button"
                      onClick={() => setSelectedMedicalHistory(selectedMedicalHistory.filter((c) => c !== cond))}
                      className="hover:text-destructive cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-1 border border-border/60 rounded-lg bg-background">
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
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold border transition cursor-pointer ${
                        isSel
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border/60 bg-muted/30 text-muted-foreground hover:bg-muted"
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
                  placeholder="Type new medical condition & press enter..."
                  value={newMedicalInput}
                  onChange={(e) => setNewMedicalInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddMedicalHistory(newMedicalInput);
                    }
                  }}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs w-64 outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => handleAddMedicalHistory(newMedicalInput)}
                  className="rounded-lg bg-secondary px-3 py-1 text-xs font-semibold cursor-pointer"
                >
                  + Add Condition
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="block font-semibold mb-1">Medications Patient is Taking</label>
                  <input
                    type="text"
                    placeholder="e.g. Metformin 500mg, Telmisartan 40mg"
                    value={medications}
                    onChange={(e) => setMedications(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Physician Name</label>
                  <input
                    type="text"
                    placeholder="Consulting Physician Dr. Name"
                    value={physicianName}
                    onChange={(e) => setPhysicianName(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Physician Contact No.</label>
                  <input
                    type="text"
                    placeholder="Doctor contact number"
                    value={physicianContact}
                    onChange={(e) => setPhysicianContact(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">Past Dental History</label>
                <input
                  type="text"
                  placeholder="Previous extractions, fillings, root canals, trauma..."
                  value={pastDentalHistory}
                  onChange={(e) => setPastDentalHistory(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Extraoral Examination</label>
                <input
                  type="text"
                  placeholder="Facial asymmetry, lymph nodes, swelling, TMJ clicking..."
                  value={extraoralExam}
                  onChange={(e) => setExtraoralExam(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2"
                />
              </div>
            </div>

            {/* Hard Tissue Odontogram */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3 gap-2">
                <div>
                  <h3 className="font-bold text-sm text-foreground">Intraoral Examination — Hard Tissue Odontogram</h3>
                  <p className="text-[11px] text-muted-foreground">
                    FDI Notations inside circle. Click tooth to toggle selection, carious surfaces & tenderness.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1">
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
                      className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={handleAddManualTooth}
                      className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold hover:opacity-90 cursor-pointer"
                    >
                      + Add Tooth
                    </button>
                  </div>

                  <div className="flex rounded-xl border border-border p-0.5 bg-muted/40">
                    <button
                      type="button"
                      onClick={() => setChartingMode("Dentulous")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        chartingMode === "Dentulous" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                      }`}
                    >
                      Dentulous
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartingMode("Edentulous")}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        chartingMode === "Edentulous" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                      }`}
                    >
                      Edentulous
                    </button>
                  </div>

                  {chartingMode === "Dentulous" ? (
                    <select
                      value={dentitionType}
                      onChange={(e) => setDentitionType(e.target.value as any)}
                      className="rounded-xl border border-border bg-background px-2.5 py-1 text-xs font-semibold"
                    >
                      <option value="Adult">Adult Dentition</option>
                      <option value="Deciduous">Deciduous Dentition</option>
                      <option value="Mixed">Mixed Dentition</option>
                    </select>
                  ) : (
                    <select
                      value={edentulousArch}
                      onChange={(e) => setEdentulousArch(e.target.value as any)}
                      className="rounded-xl border border-border bg-background px-2.5 py-1 text-xs font-semibold"
                    >
                      <option value="Maxilla">Edentulous - Maxilla</option>
                      <option value="Mandible">Edentulous - Mandible</option>
                      <option value="Maxilla & Mandible">Edentulous - Maxilla & Mandible</option>
                    </select>
                  )}
                </div>
              </div>

              {chartingMode === "Dentulous" ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="size-3 rounded-full border-2 border-sky-400 bg-sky-100 dark:bg-sky-950 inline-block" />
                      Adult Dentition
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-3 rounded-full border-2 border-purple-400 bg-purple-100 dark:bg-purple-950 inline-block" />
                      Deciduous Dentition
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-3 rounded-full border-2 border-amber-600 bg-amber-500 inline-block" />
                      Selected Tooth
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-3 rounded-full border-2 border-red-600 bg-red-500 inline-block" />
                      Tender to Percussion
                    </span>
                  </div>

                  <div className="relative rounded-2xl border border-border/80 bg-muted/10 p-4">
                    <div className="absolute inset-x-4 top-1/2 h-px bg-border/80 pointer-events-none -translate-y-1/2" />
                    <div className="absolute inset-y-4 left-1/2 w-px bg-border/80 pointer-events-none -translate-x-1/2" />

                    <div className="grid grid-cols-2 gap-4 pb-4">
                      <div className="flex flex-col items-end gap-2 pr-3">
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

                      <div className="flex flex-col items-start gap-2 pl-3">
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

                    <div className="grid grid-cols-2 gap-4 pt-4">
                      <div className="flex flex-col items-end gap-2 pr-3">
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

                      <div className="flex flex-col items-start gap-2 pl-3">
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

                  {selectedTeethList.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap bg-muted/20 p-2 rounded-xl border border-border/60">
                      <span className="font-bold text-[10px] text-muted-foreground mr-1">
                        Selected Teeth ({selectedTeethList.length}):
                      </span>
                      {selectedTeethList.map((t) => {
                        const isTender = odontogramData[t.toString()]?.tender;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setActiveTooth(t)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-mono font-bold transition flex items-center gap-1 cursor-pointer ${
                              activeTooth === t
                                ? isTender
                                  ? "bg-red-500 text-white"
                                  : "bg-primary text-primary-foreground shadow-xs"
                                : "bg-card border border-border text-foreground hover:bg-muted"
                            }`}
                          >
                            #{t}
                            {isTender && <span className="size-1.5 rounded-full bg-white animate-pulse" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeTooth && (
                    <div className="rounded-xl border border-primary/40 bg-card p-3 space-y-3">
                      <div className="flex items-center justify-between border-b border-border/60 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-foreground">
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
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                              odontogramData[activeTooth.toString()]?.tender
                                ? "bg-red-500 text-white"
                                : "bg-emerald-600 text-white hover:bg-emerald-700"
                            }`}
                          >
                            {odontogramData[activeTooth.toString()]?.tender
                              ? "Tender to Percussion"
                              : "Non-Tender"}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveToothFromChart(activeTooth)}
                          className="text-xs font-semibold text-destructive hover:underline cursor-pointer"
                        >
                          Remove tooth from chart
                        </button>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold mb-1">Carious Surfaces Involved:</label>
                        <div className="flex flex-wrap gap-1.5">
                          {CARIOUS_SURFACES.map((surf) => {
                            const isSelected = (
                              odontogramData[activeTooth.toString()]?.cariousSurfaces || []
                            ).includes(surf);
                            return (
                              <button
                                key={surf}
                                type="button"
                                onClick={() => handleToggleSurface(activeTooth, surf)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                                  isSelected
                                    ? "bg-amber-500 text-white border-amber-600"
                                    : "border-border bg-background text-muted-foreground hover:bg-muted"
                                }`}
                              >
                                {surf}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-[11px] font-semibold">
                          Tooth Condition & Notes:
                        </label>

                        <input
                          type="text"
                          placeholder="e.g. Deep occlusal caries, arrested, food impaction..."
                          value={odontogramData[activeTooth.toString()]?.notes || ""}
                          onChange={(e) =>
                            handleUpdateToothField(activeTooth, "notes", e.target.value)
                          }
                          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                        />

                        {activeToothNoteTags.length > 0 && (
                          <div className="flex flex-wrap gap-1 items-center pt-0.5">
                            <span className="text-[10px] font-semibold text-muted-foreground mr-1">
                              Applied Conditions:
                            </span>
                            {activeToothNoteTags.map((tag: string) => (
                              <span
                                key={tag}
                                className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-200"
                              >
                                {tag}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveConditionTagFromTooth(tag)}
                                  title="Remove from tooth"
                                  className="text-muted-foreground hover:text-destructive cursor-pointer font-bold ml-0.5"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 pt-1">
                          <div className="relative flex-1">
                            <Search className="size-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <input
                              type="text"
                              placeholder="Search condition or type custom..."
                              value={toothConditionSearch}
                              onChange={(e) => setToothConditionSearch(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleSaveAsTypeCondition();
                                }
                              }}
                              className="w-full rounded-lg border border-border bg-background pl-6 pr-2 py-1 text-[11px] outline-none focus:border-primary"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={handleSaveAsTypeCondition}
                            disabled={!toothConditionSearch.trim()}
                            className="rounded-lg bg-primary px-3 py-1 text-[11px] font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50 cursor-pointer shadow-xs whitespace-nowrap"
                          >
                            + Save as Type
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-1 border border-border/60 rounded-lg bg-muted/20">
                          {filteredToothConditions.map((tag) => {
                            const isApplied = activeToothNoteTags.includes(tag);
                            return (
                              <span
                                key={tag}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] transition ${
                                  isApplied
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "border-border/80 bg-background text-muted-foreground hover:bg-muted"
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleAddConditionTagToTooth(tag)}
                                  className="font-medium cursor-pointer"
                                >
                                  {isApplied ? "✓" : "+"} {tag}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteMasterToothCondition(tag);
                                  }}
                                  title="Delete from options permanently"
                                  className="text-muted-foreground hover:text-destructive cursor-pointer font-bold ml-0.5"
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
              ) : (
                <div className="rounded-xl border border-dashed border-border p-4 text-center">
                  <p className="font-semibold text-foreground">
                    Selected: Edentulous Arch ({edentulousArch})
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Complete denture / overdenture examination mode active.
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-border p-3 space-y-2.5 bg-muted/20">
                <h4 className="font-bold text-xs text-foreground">Radiographs</h4>

                <div className="space-y-1">
                  <label className="block font-semibold text-[11px]">IOPA Tooth Numbers</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Add tooth no (e.g. 16)"
                      value={iopaToothInput}
                      onChange={(e) => setIopaToothInput(e.target.value)}
                      className="rounded-lg border border-border bg-background px-2 py-1 text-xs w-32"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (iopaToothInput.trim() && !iopaTeeth.includes(iopaToothInput.trim())) {
                          setIopaTeeth([...iopaTeeth, iopaToothInput.trim()]);
                          setIopaToothInput("");
                        }
                      }}
                      className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                  {iopaTeeth.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {iopaTeeth.map((t) => (
                        <span key={t} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                          #{t}{" "}
                          <button type="button" onClick={() => setIopaTeeth(iopaTeeth.filter((x) => x !== t))} className="cursor-pointer">
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-[11px]">
                  <input
                    type="checkbox"
                    checked={selectedRadiographs.includes("OPG")}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedRadiographs([...selectedRadiographs, "OPG"]);
                      else setSelectedRadiographs(selectedRadiographs.filter((r) => r !== "OPG"));
                    }}
                  />
                  OPG
                </label>

                <div className="space-y-1 pt-0.5">
                  <label className="block font-semibold text-[11px]">CBCT</label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={cbctSelection}
                      onChange={(e) => setCbctSelection(e.target.value)}
                      className="flex-1 rounded-lg border border-border bg-background px-2 py-1 text-xs"
                    >
                      <option value="">-- Select CBCT Region --</option>
                      <option value="Single Tooth">Single Tooth</option>
                      <option value="Maxillary Anterior">Quadrant - Max. Anterior</option>
                      <option value="Maxillary Right Posterior">Quadrant - Max. Right Post.</option>
                      <option value="Maxillary Left Posterior">Quadrant - Max. Left Post.</option>
                      <option value="Mandibular Anterior">Quadrant - Mand. Anterior</option>
                      <option value="Mandibular Right Posterior">Quadrant - Mand. Right Post.</option>
                      <option value="Mandibular Left Posterior">Quadrant - Mand. Left Post.</option>
                      <option value="Maxilla">Maxilla</option>
                      <option value="Mandible">Mandible</option>
                      <option value="Full Mouth">Full Mouth</option>
                      <option value="TMJ Open/Close">TMJ Open/Close</option>
                    </select>
                    {cbctSelection === "Single Tooth" && (
                      <input
                        type="text"
                        placeholder="Tooth #"
                        value={cbctToothNo}
                        onChange={(e) => setCbctToothNo(e.target.value)}
                        className="w-20 rounded-lg border border-border bg-background px-2 py-1 text-xs"
                      />
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-[11px]">
                    <input
                      type="checkbox"
                      checked={selectedRadiographs.includes("MRI")}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedRadiographs([...selectedRadiographs, "MRI"]);
                        else setSelectedRadiographs(selectedRadiographs.filter((r) => r !== "MRI"));
                      }}
                    />
                    MRI
                  </label>
                  <input
                    type="text"
                    placeholder="Other radiograph..."
                    value={otherRadiograph}
                    onChange={(e) => setOtherRadiograph(e.target.value)}
                    className="flex-1 rounded-lg border border-border bg-background px-2 py-1 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl border border-border p-3 space-y-2 bg-muted/20">
                  <h4 className="font-bold text-xs text-foreground">Blood Investigations</h4>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BLOOD_TESTS_OPTIONS.map((bt) => {
                      const isSel = selectedBloodTests.includes(bt);
                      return (
                        <label key={bt} className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedBloodTests([...selectedBloodTests, bt]);
                              else setSelectedBloodTests(selectedBloodTests.filter((x) => x !== bt));
                            }}
                          />
                          {bt}
                        </label>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    placeholder="Other blood investigations..."
                    value={otherBloodTest}
                    onChange={(e) => setOtherBloodTest(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs mt-1"
                  />
                </div>

                <div className="rounded-xl border border-border p-3 bg-muted/20">
                  <h4 className="font-bold text-xs text-foreground mb-2">Vitals</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-muted-foreground">Heart Rate</label>
                      <input
                        type="text"
                        placeholder="e.g. 72 bpm"
                        value={vitals.heartRate}
                        onChange={(e) => setVitals({ ...vitals, heartRate: e.target.value })}
                        className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted-foreground">Pulse</label>
                      <input
                        type="text"
                        placeholder="e.g. 74/min"
                        value={vitals.pulse}
                        onChange={(e) => setVitals({ ...vitals, pulse: e.target.value })}
                        className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted-foreground">Blood Pressure</label>
                      <input
                        type="text"
                        placeholder="e.g. 120/80 mmHg"
                        value={vitals.bloodPressure}
                        onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })}
                        className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-muted-foreground">Respiratory Rate</label>
                      <input
                        type="text"
                        placeholder="e.g. 16/min"
                        value={vitals.respiratoryRate}
                        onChange={(e) => setVitals({ ...vitals, respiratoryRate: e.target.value })}
                        className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1">
                    Periodontal Status (BOP / Pocket / Mobility Grade 1,2,3 / Recession)
                  </label>
                  <input
                    type="text"
                    placeholder="Notes & findings..."
                    value={periodontalNotes}
                    onChange={(e) => setPeriodontalNotes(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Occlusion (Class 1 / 2 / 3 / Deep Bite / Open Bite / Cross Bite / Overjet)
                  </label>
                  <input
                    type="text"
                    placeholder="Occlusion assessment..."
                    value={occlusionNotes}
                    onChange={(e) => setOcclusionNotes(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Orthodontic Findings</label>
                <div className="rounded-xl border border-border bg-background p-2.5 space-y-1.5">
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {ORTHO_FINDINGS_OPTIONS.map((ortho) => {
                      const isSel = orthodonticFindings.includes(ortho);
                      return (
                        <label key={ortho} className="flex items-center gap-2 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={(e) => {
                              if (e.target.checked) setOrthodonticFindings([...orthodonticFindings, ortho]);
                              else setOrthodonticFindings(orthodonticFindings.filter((x) => x !== ortho));
                            }}
                          />
                          {ortho}
                        </label>
                      );
                    })}
                  </div>
                  <div className="border-t border-border/60 pt-2">
                    <label className="block text-[10px] font-semibold text-muted-foreground mb-1">
                      Any other Finding:
                    </label>
                    <input
                      type="text"
                      placeholder="Type other orthodontic finding..."
                      value={otherOrthoFinding}
                      onChange={(e) => setOtherOrthoFinding(e.target.value)}
                      className="w-full rounded-lg border border-border bg-muted/20 px-2.5 py-1 text-xs outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <label className="block font-semibold">Diagnosis</label>

                  <div className="flex flex-wrap gap-1.5 min-h-6">
                    {diagnosisList.map((diag) => (
                      <span
                        key={diag}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        {diag}
                        <button
                          type="button"
                          onClick={() => setDiagnosisList(diagnosisList.filter((d) => d !== diag))}
                          className="hover:text-destructive cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Type diagnosis and press Enter to save..."
                      value={diagnosisInput}
                      onChange={(e) => setDiagnosisInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddDiagnosis(diagnosisInput);
                        }
                      }}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddDiagnosis(diagnosisInput)}
                      className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs shrink-0 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/50">
                  <span className="text-[10px] text-muted-foreground block mb-1">
                    Master Directory (Click + to select, × to remove from directory):
                  </span>
                  <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto p-1">
                    {diagnosisMaster.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-muted"
                      >
                        <button
                          type="button"
                          onClick={() => handleAddDiagnosis(d)}
                          className="hover:text-foreground font-semibold cursor-pointer"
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
                          className="text-muted-foreground hover:text-destructive ml-0.5 text-[11px] cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-3">
                <label className="block font-semibold">Prognosis Assessment</label>

                <div className="flex flex-col gap-2.5">
                  {(["Endodontic", "Restorative", "Periodontal"] as const).map((cat) => {
                    const entry = prognosisData[cat];
                    return (
                      <div
                        key={cat}
                        className="rounded-lg border border-border/80 bg-background p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-foreground">{cat} Prognosis</span>
                          <select
                            value={entry?.status || ""}
                            onChange={(e) =>
                              setPrognosisData({
                                ...prognosisData,
                                [cat]: { status: e.target.value, notes: entry?.notes || "" },
                              })
                            }
                            className="rounded-lg border border-border px-2 py-1 text-xs w-44"
                          >
                            <option value="">-- Select Status --</option>
                            <option value="Excellent">Excellent</option>
                            <option value="Good">Good</option>
                            <option value="Fair">Fair</option>
                            <option value="Compromised">Compromised</option>
                            <option value="Poor">Poor</option>
                          </select>
                        </div>

                        {entry?.status && (
                          <input
                            type="text"
                            placeholder={`${cat} prognosis notes / observations...`}
                            value={entry.notes || ""}
                            onChange={(e) =>
                              setPrognosisData({
                                ...prognosisData,
                                [cat]: { status: entry.status, notes: e.target.value },
                              })
                            }
                            className="w-full rounded-lg border border-border px-2.5 py-1 text-[11px] outline-none focus:border-primary"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block font-semibold mb-1">Recall Period</label>
                <select
                  value={recallPeriod}
                  onChange={(e) => setRecallPeriod(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                >
                  <option value="">-- Select Recall Period --</option>
                  <option value="1 week">1 week</option>
                  <option value="2 week">2 week</option>
                  <option value="1 month">1 month</option>
                  <option value="6 month">6 month</option>
                  <option value="1 Year">1 Year</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block font-semibold mb-1">Clinical Notes</label>
                <input
                  type="text"
                  placeholder="Additional observations, patient preferences, post-op instructions..."
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/registration" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Patient Registration
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveClinicalRecord(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Update & Save Record
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveClinicalRecord(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  Save & Proceed to Reports →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteRecordId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a clinical history record is restricted to the clinic owner. Please enter password:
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
                onClick={() => setDeleteRecordId(null)}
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

      {viewRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Stethoscope className="size-4 text-primary" />
                Clinical Examination Record
              </h3>
              <button onClick={() => setViewRecord(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-4 space-y-3">
              <div className="text-center border-b border-border/60 pb-2">
                <p className="font-bold text-sm text-foreground">Dr. Ghule Dental Care & Root Canal Centre</p>
                <p className="text-[10px] text-muted-foreground">
                  Centre of Excellence for Microdentistry, Root Canal Treatment & Implants
                </p>
              </div>

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewRecord.patientId)) || patients[0];
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || "Dr. Ghule Patient"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || "2026-09-0001"}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Date:</span> {viewRecord.date}</p>
                      <p><span className="text-muted-foreground">Age / Gender:</span> {pat?.age || "30"} yrs · {pat?.gender || "Male"}</p>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-1.5">
                <p><strong>Chief Complaint:</strong> {viewRecord.chiefComplaint}</p>
                {viewRecord.historyOfPresentIllness && <p><strong>HPI:</strong> {viewRecord.historyOfPresentIllness}</p>}
                {viewRecord.pastMedicalHistory && viewRecord.pastMedicalHistory.length > 0 && (
                  <p><strong>Medical History:</strong> {viewRecord.pastMedicalHistory.join(", ")}</p>
                )}
                {viewRecord.medications && <p><strong>Medications:</strong> {viewRecord.medications}</p>}
                {viewRecord.diagnosis && viewRecord.diagnosis.length > 0 && (
                  <p><strong>Diagnosis:</strong> {viewRecord.diagnosis.join(", ")}</p>
                )}
                {viewRecord.recallPeriod && (
                  <p><strong>Recall Recommended:</strong> {viewRecord.recallPeriod}</p>
                )}
                {viewRecord.clinicalNotes && (
                  <p><strong>Clinical Notes:</strong> {viewRecord.clinicalNotes}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewRecord(null)}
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