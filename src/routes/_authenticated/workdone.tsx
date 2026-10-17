import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  CheckSquare, Plus, Search, Printer, Share2, X, ArrowLeft, Save, CalendarCheck,
  Activity, ChevronDown, FileText, Loader2, Wrench, Layers, Trash2, Scissors,
  Sparkles, Grid, Zap, Truck, Palette, Image as ImageIcon, Check, PenTool,
  RotateCcw, Lock, Upload, Type, MousePointer, Paintbrush, Minus, MoveRight,
  Maximize2, Square, Circle, Crop, Clock, FolderOpen, Edit2, BookmarkPlus
} from "lucide-react";
import {
  getActivePatientId, setActivePatientId, Patient, WorkdoneItem, syncPatientsFromCloud,
  AppointmentRecord, getSameDayRecordId, getLocalPatients, LabOrderRecord,
  syncLabOrdersFromCloud, upsertLabOrderToCloud, deleteLabOrderFromCloud,
  generateLabSlipNo, syncAppointmentsFromCloud, upsertAppointmentToCloud,
  EpisodeRecord, getActiveEpisodeId, setActiveEpisodeId, syncEpisodesFromCloud,
  upsertEpisodeToCloud,
  renderWhatsAppTemplate,
  getLocalWhatsAppTemplates,
  uploadClinicAssetToStorage,
  isSlotConflictingWithConsultant,
  classifyProcedureText,
  upsertPatientToCloud
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { FollowUpModal } from "@/components/FollowUpModal";
import { ToothSelectorModal } from "@/components/ToothSelectorModal";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";

// ------------------------------------------------------------------
// 1. SSR BYPASS WRAPPER
// ------------------------------------------------------------------
export const Route = createFileRoute("/_authenticated/workdone")({
  component: WorkdonePageWrapper,
});

function WorkdonePageWrapper() {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);
  if (!isClient) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-3 text-indigo-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-sm">Loading Clinical Workspace...</p>
        </div>
      </div>
    );
  }
  return <WorkdoneClientOnly />;
}

// ------------------------------------------------------------------
// 2. CONSTANTS, PRESETS & LIBRARIES
// ------------------------------------------------------------------
const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";
const APPOINTMENTS_STORAGE_KEY = "clinic_appointments_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const BLOCKED_DATES_STORAGE_KEY = "clinic_blocked_dates_data";
const LAB_ORDERS_KEY = "clinic_lab_orders_data";
const DYNAMIC_CLINICAL_MODULES_KEY = "clinic_dynamic_custom_modules";

export const TIME_SLOTS_30MIN = [
  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
  "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM",
  "06:00 PM", "06:30 PM", "07:00 PM", "07:30 PM", "08:00 PM"
];

const VITA_CLASSIC = ["A1", "A2", "A3", "A3.5", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "D2", "D3", "D4"];
const VITA_3D_MASTER = ["1M1", "1M2", "2L1.5", "2M1", "2M2", "2M3", "2R1.5", "2R2.5", "3L1.5", "3L2.5", "3M1", "3M2", "3M3", "3R1.5", "3R2.5", "4L1.5", "4L2.5", "4M1", "4M2", "4M3", "4R1.5", "4R2.5", "5M1", "5M2", "5M3", "0M1", "0M2", "0M3"];
const DEFAULT_INSTRUCTIONS = ["Lingual metal collar", "Palatal metal collar", "Convex", "Polished", "Broad Contact Points", "Polished Tissue Surface", "Glazed Tissue Surface"];

const WORKDONE_PROTOCOLS = [
  { name: "Molar RCT (Full Protocol)", desc: "Single-Sitting RCT completed with biomechanical preparation & hermetic seal", endo: { accessOpening: "Trapezoidal molar access under DOM", workingLength: "MB: 21mm, ML: 21mm, D: 20.5mm", irrigationSolutions: ["5% Sod. Hypochlorite", "17% Liquid EDTA", "Saline"], irrigation: "Intracanal heating 3 cycles with sonic activation 1min/canal", obturation: "Warm vertical condensation with AH Plus sealer" } },
  { name: "Routine Extraction", desc: "Atraumatic extraction done under 2% Lignocaine with 1:80000 adrenaline" },
  { name: "Posterior Composite", desc: "Caries excavated under DOM, 2% CHX cavity disinfection, Palodent V3 matrix, EverX Flow base + 3M Z350 XT A2B restored and polished" },
  { name: "Ultrasonic Scaling", desc: "Full mouth supra and subgingival ultrasonic scaling with betadine irrigation & polish" },
  { name: "Crown Cementation", desc: "Zirconia crown try-in checked for marginal fit, occlusion adjusted, cemented with resin-modified GIC" },
  { name: "Periodontal Flap Surgery", desc: "Full thickness mucoperiosteal flap reflected, debridement done, sutured with 3-0 Vicryl" }
];

const DEFAULT_DENTAL_LABS = ["DentCare Dental Lab", "Katana CAD/CAM Milling Centre", "Illusion Dental Laboratory", "Local Prosthetics Lab"];
const DEFAULT_PROSTHESIS_TYPES = ["Zirconia Monolithic Crown (Multi-Layer)", "Zirconia Ultra-Translucent Anterior Crown", "DMLS PFM Crown (Cobalt-Chrome)", "E-max Ceramic Veneer / Laminate", "E-max Ceramic Inlay / Onlay", "Implant Screw-Retained Crown with Ti-Base", "Cast Partial Denture (Bego / Wironit)", "Lucitone Complete Denture", "Clear Aligners Stage Setup"];
const DEFAULT_IMPLANT_PROSTHESIS = ["Screw-Retained Zirconia Crown", "Cement-Retained Zirconia Crown", "Screw-Retained PFM Crown", "Cement-Retained PFM Crown", "Implant Supported Overdenture (Ball/Locator)", "Hybrid Denture (Milled Bar/All-on-X)", "MUA Supported Full Arch Prosthesis", "Custom Titanium Abutment + Crown", "Ti-Base Supported Crown", "Temporary PMMA Crown", "Cast Partial Denture over Implants"];
const DEFAULT_INITIAL_STAGES = ["Impression Sent", "Metal Try-in", "Bisque Try-in", "Ready for Cementation", "Completed"];

// CLINICAL ENDO PROTOCOL PRESETS
const ENDO_LA_DRUGS = ["Lignocaine 2% with 1:80,000 Adrenaline", "Articaine 4% with 1:1,00,000 Adrenaline"];
const ENDO_LA_MODES = ["Injex", "Infiltration", "IANB", "Mental Nerve Block", "Infraorbital Nerve Block", "PSA Nerve Block", "Nasopalatine Nerve Block", "No LA"];
const ENDO_RUBBER_DAM = [
  "Rubber Dam Applied",
  "Pre-Endo Build Up done with Liquid dam (Peroxidam)",
  "Split Dam Technique",
  "Liquid Dam / Gingival Barrier Placed"
];
const ENDO_MAGNIFICATIONS = ["Dental Operating Microscope (DOM)", "Loupes 3.5x"];
const ENDO_CANALS_NUMBERS = ["1 canal", "2 canals", "3 canals", "4 canals (inc. MB2)", "5 canals", "6 canals"];
const ENDO_CANAL_NAMES = ["MB", "MB1", "MB2", "ML", "MM", "D", "DB", "DL", "MD", "P", "B", "L"];
const ENDO_REF_POINTS = ["MB CSM", "MMR CSM", "DB CSM", "DMR CSM", "P CSM", "Incisal Edge"];
const ENDO_FILES_4 = ["15/04", "20/04", "25/04", "30/04", "35/04", "40/04", "45/04", "50/04", "55/04"];
const ENDO_FILES_6 = ["20/06", "25/06", "30/06", "35/06", "40/06", "45/06", "50/06", "55/06"];
const ENDO_GLIDE_PATH = ["Glide path prepared with K-file in K-400 Handpiece", "Manual glide path confirmed with #10 K-file"];
const ENDO_SEALERS = ["Resin-based Sealer (AH Plus)", "Bioceramic Sealer", "MTA-based Sealer"];

// RE-RCT SPECIFIC PRESETS
const RERCT_DEOBTURATION = [
  "Old Crown / Restoration Removed",
  "GP Removed w/ H-Files / Rotary (w/ Solvent)",
  "GP Removed (Without Solvent)"
];
const RERCT_IRRIGATION = [
  "5% NaOCl + 17% EDTA + Saline Irrigation to clear old sealer & debris"
];
const RERCT_STAGING = [
  "Canal coronal enlargement done",
  "Working length re-confirmed with IOPA Radiograph",
  "Routine Chemo-Mechanical Prep & Obturation followed"
];

// CLINICAL BROKEN FILE RETRIEVAL PRESETS
const FILE_RETRIEVAL_DEFAULT_STEPS = [
  "Old Crown / Restoration removed",
  "Gutta Percha (GP) removed from canal with H-Files & Rotary Files with solvent",
  "Gutta Percha (GP) removed from canal without solvent",
  "Irrigation with 5% Sod. Hypochlorite, 17% EDTA Solution & Saline to clear debris",
  "Canal coronal preparation enlarged",
  "Modified Gates Glidden (GG) Drills used to expose head of broken file segment",
  "Attempted to bypass broken file with manual #08 & #10 K-files",
  "Ultrasonic tips used under DOM to loosen broken file segment",
  "Broken file retrieval device (Loop / Extractor) engaged on exposed tip",
  "Broken file successfully retrieved from canal",
  "Confirmation radiograph (IOPA) taken",
  "Routine chemo-mechanical preparation & hermetic obturation protocol completed"
];

// CLINICAL COMPOSITE & DME PRESETS
const COMPOSITE_DME_DEFAULT_STEPS = [
  "Caries excavated under magnification with Dental Operating Microscope (DOM)",
  "Caries excavated under 3x Loupes magnification",
  "Deep caries excavated with sharp spoon excavator",
  "Cavity thoroughly disinfected with 2% Chlorhexidine (CHX) solution",
  "Direct/Indirect pulp capping done with TheraCal LC",
  "Direct/Indirect pulp capping done with MTA",
  "DME / Hemostasis: RF Cautery gingivectomy + Aluminium Chloride liquid",
  "Strict Rubber Dam Isolation applied",
  "Matrixing: Sectional matrix band adapted with anatomical wedge and sterile Teflon",
  "Matrixing: Customised SS band with Tofflemire retainer",
  "Matrixing: Palodent V3 ring with sectional matrix band",
  "Matrixing: Mylar strip with wooden wedge",
  "Purple Flowable composite placed on pulp chamber floor",
  "Stratification: 3M Filtek Z350 XT Flowable base",
  "Stratification: GC EverX Flow (Short-Fiber Reinforced) base",
  "Stratification: Shofu Beautifil-Bulk Fill composite",
  "Stratification: 3M Filtek Z350 XT A2B composite enamel/body build-up",
  "High points checked with 40-micron articulating paper and relieved",
  "Finishing & polishing completed with fine diamond burs and polishing discs",
  "Post-operative instructions delivered. Recalled after 3-4 days for evaluation"
];

export interface CustomClinicalModule {
  id: string;
  name: string;
  badgeColor: string;
  steps: string[];
}

interface EndoDetails {
  laDrug?: string;
  laModes?: string[];
  magnification?: string;
  canalsLocated?: string;
  accessOpening?: string;
  workingLength?: string;
  filesUsed?: string;
  handFiles?: string;
  irrigation?: string;
  irrigationSolutions?: string[];
  activationMode?: string;
  sealerType?: string;
  obturation?: string;
  postEndoRestoration?: string;
}

export interface ImplantSubEntry {
  id: string;
  toothNo?: string;
  rehabTypes?: string[];
  companyName?: string;
  implantSystem?: string;
  implantType?: string;
  size?: string;
  abutmentType?: string;
  prosthesisType?: string;
  boneGraft?: string;
  membrane?: string;
  sutureMaterial?: string;
  otherNotes?: string;
}

interface WorkLogEntry {
  id: string;
  date: string;
  toothNo?: string;
  procedureDone: string;
  endo?: EndoDetails;
  fileRetrievalSteps?: string[];
  compositeDmeSteps?: string[];
  customModuleSteps?: Record<string, string[]>;
  implants?: ImplantSubEntry[];
  nextAppointmentDate: string;
  nextAppointmentSlot: string;
  postOpType?: string;
}

interface DraftLabOrder {
  _tempId: string;
  toothNo: string;
  isBridge: boolean;
  selectedLabName: string;
  selectedProsthesis: string;
  selectedShade: string;
  labDispatchDate: string;
  labExpectedDate: string;
  labStatus: string;
  labNotes: string;
}

// ------------------------------------------------------------------
// 3. MAIN COMPONENT (Executes Only on Client after Mount)
// ------------------------------------------------------------------
function WorkdoneClientOnly() {
  const navigate = useNavigate();
  const todayIso = new Date().toISOString().split("T")[0];

  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const saved = localStorage.getItem(PATIENTS_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch { return []; }
  });

  const [workdoneRecords, setWorkdoneRecords] = useState<WorkdoneItem[]>(() => {
    try {
      const saved = localStorage.getItem(WORKDONE_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch { return []; }
  });

  const [labOrders, setLabOrders] = useState<LabOrderRecord[]>(() => {
    try {
      const saved = localStorage.getItem(LAB_ORDERS_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch { return []; }
  });

  const [episodes, setEpisodes] = useState<EpisodeRecord[]>(() => {
    try {
      const saved = localStorage.getItem("clinic_episodes_data");
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  // Dynamic Custom Modules Master List (Stored in localStorage / Supabase)
  const [customModules, setCustomModules] = useState<CustomClinicalModule[]>(() => {
    try {
      const saved = localStorage.getItem(DYNAMIC_CLINICAL_MODULES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  // Interactive Clinical Module UI States
  const [fileRetrievalMasterSteps, setFileRetrievalMasterSteps] = useState<string[]>(FILE_RETRIEVAL_DEFAULT_STEPS);
  const [compositeDmeMasterSteps, setCompositeDmeMasterSteps] = useState<string[]>(COMPOSITE_DME_DEFAULT_STEPS);
  const [openEndoRowId, setOpenEndoRowId] = useState<string | null>(null);
  const [openFileRetrievalRowId, setOpenFileRetrievalRowId] = useState<string | null>(null);
  const [openCompositeDmeRowId, setOpenCompositeDmeRowId] = useState<string | null>(null);
  const [openReRctRowId, setOpenReRctRowId] = useState<string | null>(null);
  const [openCustomModuleId, setOpenCustomModuleId] = useState<{ rowId: string; moduleId: string } | null>(null);
  const [isCreatingNewModule, setIsCreatingNewModule] = useState(false);
  const [newModuleName, setNewModuleName] = useState("");
  const [newModuleFirstStep, setNewModuleFirstStep] = useState("");

  const [isWaHubOpen, setIsWaHubOpen] = useState(false);
  const [waHubPatient, setWaHubPatient] = useState<Patient | null>(null);
  const [globalAppointments, setGlobalAppointments] = useState<AppointmentRecord[]>([]);
  const [blockedDates, setBlockedDates] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(BLOCKED_DATES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [loading, setLoading] = useState(true);

  // Modals & Navigation State
  const [activeWorkdoneTab, setActiveWorkdoneTab] = useState<"workdone" | "labTracker">("workdone");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [viewingRecord, setViewingRecord] = useState<WorkdoneItem | null>(null);
  const [viewingLabOrder, setViewingLabOrder] = useState<LabOrderRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const [openImplantRowId, setOpenImplantRowId] = useState<string | null>(null);
  const [implantToothTarget, setImplantToothTarget] = useState<{ rowId: string; subId: string } | null>(null);
  const [workdoneToothTarget, setWorkdoneToothTarget] = useState<string | null>(null);
  const [labOrderToothTarget, setLabOrderToothTarget] = useState<string | null>(null);

  // Lab Order Modal State
  const [isLabOrderModalOpen, setIsLabOrderModalOpen] = useState(false);
  const [editingLabOrderId, setEditingLabOrderId] = useState<string | null>(null);
  const [labIssueDate, setLabIssueDate] = useState<string>(todayIso);
  const [labOrderRows, setLabOrderRows] = useState<DraftLabOrder[]>([]);

  // Searchable Master Lists
  const [labListMaster, setLabListMaster] = useState<string[]>(DEFAULT_DENTAL_LABS);
  const [prosthListMaster, setProsthListMaster] = useState<string[]>(DEFAULT_PROSTHESIS_TYPES);
  const [shadeListMaster, setShadeListMaster] = useState<string[]>([]);
  const [initialStagesList, setInitialStagesList] = useState<string[]>(DEFAULT_INITIAL_STAGES);
  const [labInstructionsList, setLabInstructionsList] = useState<string[]>(DEFAULT_INSTRUCTIONS);
  const [implantProsthesisList, setImplantProsthesisList] = useState<string[]>(DEFAULT_IMPLANT_PROSTHESIS);

  // Canvas Shade Mapper State
  const [isShadeMapModalOpen, setIsShadeMapModalOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<
    "select" | "pencil" | "brush" | "eraser" | "text" | "line" | "arrow" | "curve" | "rectangle" | "square" | "oval" | "circle" | "crop"
  >("pencil");
  const [drawingColor, setDrawingColor] = useState("#d97706");
  const [penLineWidth, setPenLineWidth] = useState(3);
  const [brushOpacity, setBrushOpacity] = useState(0.4);
  const [drawnShadeDataUrl, setDrawnShadeDataUrl] = useState<string | null>(null);
  const [shadeNotes, setShadeNotes] = useState("");
  const [canvasTextPrompt, setCanvasTextPrompt] = useState("");
  const [cropBox, setCropBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isInteractingRef = useRef(false);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotDataRef = useRef<ImageData | null>(null);

  // Form State
  const [implantLibraries, setImplantLibraries] = useState<any[]>([]);
  const [boneGrafts, setBoneGrafts] = useState<any[]>([]);
  const [membranes, setMembranes] = useState<any[]>([]);
  const [sutures, setSutures] = useState<any[]>([]);
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
  });
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return typeof getActiveEpisodeId === "function" ? getActiveEpisodeId() : null;
  });
  const [workLogRows, setWorkLogRows] = useState<WorkLogEntry[]>([]);
  const [treatmentStatus, setTreatmentStatus] = useState<"Pending" | "Completed">("Pending");
  const [plannedProcedures, setPlannedProcedures] = useState<string[]>([]);

  // Post-Op Templates
  const waTemplates = getLocalWhatsAppTemplates();
  const postOpTemplates = Object.values(waTemplates).filter(t => t.category === "Post-Op");
  const defaultPostOpKey = postOpTemplates.length > 0 ? postOpTemplates[0].key : "postop_general";
  const [selectedPostOpKey, setSelectedPostOpKey] = useState<string>(defaultPostOpKey);

  const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
  const activePatient = safePts.find((p) => String(p?.id) === String(selectedPatientId));
  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();

  const validWorkdoneRecords = useMemo(() => {
    return (Array.isArray(workdoneRecords) ? workdoneRecords.filter(Boolean) : [])
      .filter((w) => Boolean(w.procedureDone && w.procedureDone.trim().length > 0))
      .sort((a, b) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime());
  }, [workdoneRecords]);

  const filteredWorkdone = validWorkdoneRecords.filter((w) => {
    if (!safeSearchTerm) return true;
    const pat = safePts.find((p) => String(p?.id) === String(w.patientId));
    const patName = (pat?.name || w.patientName || "").toLowerCase();
    const patRegId = (pat?.registrationId || w.registrationId || "").toLowerCase();
    const proc = (w.procedureDone || "").toLowerCase();
    const dateStr = (w.date || "").toLowerCase();
    const epId = (w.episodeId || "").toLowerCase();
    return (
      patName.includes(safeSearchTerm) ||
      patRegId.includes(safeSearchTerm) ||
      proc.includes(safeSearchTerm) ||
      dateStr.includes(safeSearchTerm) ||
      epId.includes(safeSearchTerm)
    );
  });

  const validLabOrders = useMemo(() => {
    return (Array.isArray(labOrders) ? labOrders.filter(Boolean) : [])
      .filter((o) => Boolean(o.prosthesisType || o.labName || o.toothNo))
      .sort((a, b) => new Date(b.dispatchDate || "").getTime() - new Date(a.dispatchDate || "").getTime());
  }, [labOrders]);

  const filteredLabOrders = validLabOrders.filter((order) => {
    if (!safeSearchTerm) return true;
    return (
      (order.patientName || "").toLowerCase().includes(safeSearchTerm) ||
      (order.registrationId || "").toLowerCase().includes(safeSearchTerm) ||
      (order.labName || "").toLowerCase().includes(safeSearchTerm) ||
      (order.prosthesisType || "").toLowerCase().includes(safeSearchTerm) ||
      (order.slipNo || "").toLowerCase().includes(safeSearchTerm)
    );
  });

  // Sync custom modules to localStorage
  useEffect(() => {
    localStorage.setItem(DYNAMIC_CLINICAL_MODULES_KEY, JSON.stringify(customModules));
  }, [customModules]);

  // Init Data Effect
  useEffect(() => {
    const savedLock = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
    if (savedLock) {
      setSelectedPatientId(savedLock);
      if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
    }
    setLabIssueDate(todayIso);

    async function loadCloudData() {
      try {
        const [cloudPts, cloudLabs, cloudAppts, cloudEps] = await Promise.all([
          syncPatientsFromCloud().catch(() => []),
          syncLabOrdersFromCloud().catch(() => []),
          syncAppointmentsFromCloud().catch(() => []),
          typeof syncEpisodesFromCloud === "function" ? syncEpisodesFromCloud().catch(() => []) : Promise.resolve([]),
        ]);
        if (cloudPts && Array.isArray(cloudPts)) setPatients(cloudPts);
        if (cloudLabs && Array.isArray(cloudLabs)) setLabOrders(cloudLabs);
        if (cloudAppts && Array.isArray(cloudAppts)) setGlobalAppointments(cloudAppts);
        if (cloudEps && Array.isArray(cloudEps)) setEpisodes(cloudEps);

        const { data: settingsData } = await supabase.from("clinic_settings").select("*");
        if (settingsData) {
          settingsData.forEach((row: any) => {
            if (row.key === "dental_labs" && Array.isArray(row.value) && row.value.length > 0) setLabListMaster(row.value.map((l: any) => typeof l === "string" ? l : l.name));
            if (row.key === "prosthesis_types" && Array.isArray(row.value) && row.value.length > 0) setProsthListMaster(row.value);
            if (row.key === "implant_prosthesis_options" && Array.isArray(row.value) && row.value.length > 0) setImplantProsthesisList(row.value);
            if (row.key === "shade_guide" && Array.isArray(row.value) && row.value.length > 0) setShadeListMaster(row.value);
            if (row.key === "lab_stages" && Array.isArray(row.value) && row.value.length > 0) setInitialStagesList(row.value);
            if (row.key === "lab_instructions" && Array.isArray(row.value) && row.value.length > 0) setLabInstructionsList(row.value);
            if (row.key === "implant_library" && Array.isArray(row.value)) setImplantLibraries(row.value);
            if (row.key === "bone_graft_library" && Array.isArray(row.value)) setBoneGrafts(row.value);
            if (row.key === "membrane_library" && Array.isArray(row.value)) setMembranes(row.value);
            if (row.key === "suture_library" && Array.isArray(row.value)) setSutures(row.value);
            if (row.key === "dynamic_custom_modules" && Array.isArray(row.value)) setCustomModules(row.value);
          });
        }

        const { data: workData, error } = await supabase.from("workdone").select("*").order("created_at", { ascending: false });
        if (!error && workData && Array.isArray(workData)) {
          const formatted: WorkdoneItem[] = workData.map((d: any) => ({
            id: d.id, episodeId: d.episode_id || d.episodeId || undefined, patientId: d.patient_id || "", patientName: d.patient_name || "", registrationId: d.registration_id || "", date: d.date || "", procedureDone: d.procedure_done || "", toothNo: d.tooth_no || "", clinicalNotes: d.clinical_notes || "", nextAppointmentDate: d.next_appointment_date || undefined, nextAppointmentSlot: d.next_appointment_slot || undefined, status: (d.status as any) || "Completed", performedBy: d.performed_by || "",
          }));
          setWorkdoneRecords(formatted);
          localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(formatted));
        }
      } catch (e) {
        console.error("Cloud sync error in workdone:", e);
      } finally {
        setLoading(false);
      }
    }
    loadCloudData();
  }, [todayIso]);

  // Handle Event Triggers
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
      if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
      openNewWorkdone(lockedId || "");
    };
    const handlePatientChange = () => {
      if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
    };
    window.addEventListener("clinic_trigger_workdone_modal", handleTrigger);
    window.addEventListener("clinic_active_patient_changed", handlePatientChange);
    return () => {
      window.removeEventListener("clinic_trigger_workdone_modal", handleTrigger);
      window.removeEventListener("clinic_active_patient_changed", handlePatientChange);
    };
  }, []);

  useEffect(() => {
    if (!loading && typeof window !== "undefined") {
      const autoOpen = localStorage.getItem("clinic_auto_open_workdone");
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
      }
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_workdone");
        openNewWorkdone(lockedId || "");
      }
    }
  }, [loading]);

  const loadPlannedProceduresForPatient = (patId: string) => {
    if (!patId) {
      setPlannedProcedures([]);
      return;
    }
    try {
      const savedPlans = localStorage.getItem(TREATMENT_PLANS_KEY);
      if (!savedPlans) return;
      const plans = JSON.parse(savedPlans);
      if (!Array.isArray(plans)) return;
      const patientPlans = plans.filter((p: any) => String(p.patient_id || p.patientId) === String(patId));
      const procs: string[] = [];
      patientPlans.forEach((plan: any) => {
        if (Array.isArray(plan.procedures)) {
          plan.procedures.forEach((pr: any) => {
            const name = pr.procedure || pr.procedureName;
            const t = pr.toothNo || pr.tooth;
            if (name) procs.push(`${name}${t ? ` (Tooth #${t})` : ""}`);
          });
        }
      });
      setPlannedProcedures(Array.from(new Set(procs)));
    } catch (e) {
      console.error("Error loading planned procedures:", e);
    }
  };

  const applyWorkdoneProtocol = (protocol: typeof WORKDONE_PROTOCOLS[0]) => {
    const targetRowId = workLogRows[0]?.id;
    if (!targetRowId) return;
    setWorkLogRows(
      workLogRows.map((r, idx) => {
        if (idx === 0) {
          return {
            ...r,
            procedureDone: protocol.desc,
            endo: protocol.endo ? { ...r.endo, ...protocol.endo } : r.endo,
          };
        }
        return r;
      })
    );
    const protNameLower = protocol.name.toLowerCase();
    if (protNameLower.includes("rct") || protocol.endo) {
      const key = postOpTemplates.find(t => t.key.includes("endo") || t.key.includes("rct"))?.key;
      if (key) setSelectedPostOpKey(key);
    } else if (protNameLower.includes("extraction")) {
      const key = postOpTemplates.find(t => t.key.includes("extraction"))?.key;
      if (key) setSelectedPostOpKey(key);
    } else if (protNameLower.includes("scaling")) {
      const key = postOpTemplates.find(t => t.key.includes("scaling"))?.key;
      if (key) setSelectedPostOpKey(key);
    }
  };

  const loadExistingWorkdoneIntoForm = (rec: WorkdoneItem) => {
    setEditingRecordId(rec.id);
    setSelectedPatientId(rec.patientId);
    setActivePatientId(rec.patientId);
    setCurrentEpisodeId(rec.episodeId || null);
    if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(rec.episodeId || null);
    setOpenEndoRowId(null);
    setOpenFileRetrievalRowId(null);
    setOpenCompositeDmeRowId(null);
    setOpenCustomModuleId(null);
    setOpenImplantRowId(null);

    const procLower = (rec.procedureDone || "").toLowerCase();
    if (procLower.includes("rct") || procLower.includes("root canal")) {
      setSelectedPostOpKey(postOpTemplates.find(t => t.key.includes("endo"))?.key || defaultPostOpKey);
    } else if (procLower.includes("implant") || procLower.includes("bone graft")) {
      setSelectedPostOpKey(postOpTemplates.find(t => t.key.includes("implant"))?.key || defaultPostOpKey);
    } else if (procLower.includes("extraction") || procLower.includes("removal")) {
      setSelectedPostOpKey(postOpTemplates.find(t => t.key.includes("extraction"))?.key || defaultPostOpKey);
    } else if (procLower.includes("sinus")) {
      setSelectedPostOpKey(postOpTemplates.find(t => t.key.includes("sinus"))?.key || defaultPostOpKey);
    } else if (procLower.includes("flap")) {
      setSelectedPostOpKey(postOpTemplates.find(t => t.key.includes("flap"))?.key || defaultPostOpKey);
    } else if (procLower.includes("denture")) {
      setSelectedPostOpKey(postOpTemplates.find(t => t.key.includes("denture"))?.key || defaultPostOpKey);
    } else if (procLower.includes("scaling") || procLower.includes("cleaning")) {
      setSelectedPostOpKey(postOpTemplates.find(t => t.key.includes("scaling"))?.key || defaultPostOpKey);
    }

    setWorkLogRows([
      {
        id: `wrow_${Date.now()}`,
        date: rec.date || todayIso,
        toothNo: rec.toothNo || "",
        procedureDone: rec.procedureDone || "",
        endo: { accessOpening: "", workingLength: "", irrigation: "", irrigationSolutions: [], obturation: "" },
        fileRetrievalSteps: [],
        compositeDmeSteps: [],
        customModuleSteps: {},
        implants: rec.implants && rec.implants.length > 0 ? rec.implants : [{ id: `imp_item_${Date.now()}_1`, toothNo: "", rehabTypes: ["Single Tooth"], companyName: "", implantSystem: "", implantType: "", size: "", abutmentType: "", prosthesisType: "", boneGraft: "", membrane: "", sutureMaterial: "", otherNotes: "" }],
        nextAppointmentDate: rec.nextAppointmentDate || "",
        nextAppointmentSlot: rec.nextAppointmentSlot || "10:00 AM",
        postOpType: "shared",
      },
    ]);
    setTreatmentStatus((rec.status as any) || "Pending");
    loadPlannedProceduresForPatient(rec.patientId);
    setIsModalOpen(true);
  };

  const openNewWorkdone = (patIdToUse?: string) => {
    let pId = patIdToUse;
    if (!pId) {
      try { pId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || (safePts.length > 0 ? safePts[0].id : ""); } catch { pId = ""; }
    }
    if (pId) {
      setSelectedPatientId(pId);
      setActivePatientId(pId);
      try { localStorage.setItem("clinic_active_patient_id", pId); } catch { }
      const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
      let patEps = safeEps.filter(e => e && String(e.patientId) === String(pId));
      let activeEp = patEps.find(e => e.status === "Active");
      if (!activeEp && patEps.length > 0) {
        activeEp = [...patEps].sort((a, b) => new Date(a?.startDate || 0).getTime() - new Date(b?.startDate || 0).getTime())[0];
      }
      if (!activeEp) {
        const patObj = safePts.find(p => String(p.id) === String(pId));
        const new1stVisitEp: EpisodeRecord = {
          id: `ep_1st_${Date.now()}`,
          patientId: pId,
          patientName: patObj?.name || "Patient",
          startDate: patObj?.createdAt || new Date().toISOString(),
          chiefComplaint: "1st Visit - Initial Consultation",
          status: "Active"
        };
        patEps = [new1stVisitEp, ...safeEps];
        setEpisodes(patEps);
        try {
          localStorage.setItem("clinic_episodes_data", JSON.stringify(patEps));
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
    }
    setEditingRecordId(null);
    setOpenEndoRowId(null);
    setOpenFileRetrievalRowId(null);
    setOpenCompositeDmeRowId(null);
    setOpenCustomModuleId(null);
    setOpenImplantRowId(null);
    setSelectedPostOpKey(defaultPostOpKey);
    setWorkLogRows([
      {
        id: `wrow_${Date.now()}_1`,
        date: todayIso,
        toothNo: "",
        procedureDone: "",
        endo: { accessOpening: "", workingLength: "", irrigation: "", irrigationSolutions: [], obturation: "" },
        fileRetrievalSteps: [],
        compositeDmeSteps: [],
        customModuleSteps: {},
        implants: [{ id: `imp_item_${Date.now()}_1`, toothNo: "", rehabTypes: ["Single Tooth"], companyName: "", implantSystem: "", implantType: "", size: "", abutmentType: "", prosthesisType: "", boneGraft: "", membrane: "", sutureMaterial: "", otherNotes: "" }],
        nextAppointmentDate: "",
        nextAppointmentSlot: "",
        postOpType: "shared",
      },
    ]);
    setTreatmentStatus("Pending");
    if (pId) loadPlannedProceduresForPatient(pId);
    setIsModalOpen(true);
  };
  const openFollowUp = (pat?: Patient) => {
    const target = pat || safePts.find((p) => String(p.id) === String(selectedPatientId)) || (safePts.length > 0 ? safePts[0] : null);
    setFollowUpPatient(target);
    setIsFollowUpModalOpen(true);
  };

  const handleSendPostOpWhatsApp = (_templateKey?: string) => {
    if (!activePatient) {
      alert("Please select and lock a patient first.");
      return;
    }
    setActivePatientId(activePatient.id);
    localStorage.setItem("clinic_active_patient_id", activePatient.id);
    setWaHubPatient(activePatient);
    setIsWaHubOpen(true);
  };

  // Lab Actions
  const openNewLabOrder = () => {
    const pId = selectedPatientId || getActivePatientId() || "";
    if (!pId) { alert("Please select and lock a patient on the Dashboard first."); return; }
    setEditingLabOrderId(null); setLabIssueDate(todayIso); setDrawnShadeDataUrl(null); setShadeNotes(""); setCanvasTextPrompt(""); setCropBox(null); setActiveTool("pencil");
    const d = new Date(); d.setDate(d.getDate() + 4); const expDate = d.toISOString().split("T")[0];
    setLabOrderRows([{ _tempId: Date.now().toString(), toothNo: "", isBridge: false, selectedLabName: labListMaster[0] || "DentCare Dental Lab", selectedProsthesis: prosthListMaster[0] || "Zirconia Monolithic Crown (Multi-Layer)", selectedShade: "A2", labDispatchDate: todayIso, labExpectedDate: expDate, labStatus: "Impression Sent", labNotes: "" }]);
    setIsLabOrderModalOpen(true);
  };

  const handleAddLabRow = () => {
    setLabOrderRows(prev => {
      const last = prev[prev.length - 1];
      return [...prev, { _tempId: Date.now().toString() + Math.random().toString(36).substring(2, 6), toothNo: "", isBridge: false, selectedLabName: last?.selectedLabName || labListMaster[0], selectedProsthesis: last?.selectedProsthesis || prosthListMaster[0], selectedShade: last?.selectedShade || "A2", labDispatchDate: last?.labDispatchDate || todayIso, labExpectedDate: last?.labExpectedDate || "", labStatus: "Impression Sent", labNotes: "" }];
    });
  };

  const handleUpdateLabRow = (id: string, field: keyof DraftLabOrder, value: any) => { setLabOrderRows(prev => prev.map(r => r._tempId === id ? { ...r, [field]: value } : r)); };
  const handleRemoveLabRow = (id: string) => { if (labOrderRows.length > 1) { setLabOrderRows(prev => prev.filter(r => r._tempId !== id)); } };

  const handleAddCustomLab = async (customName: string) => {
    const trimmed = customName.trim(); if (!trimmed || labListMaster.includes(trimmed)) return;
    const updated = [...labListMaster, trimmed]; setLabListMaster(updated); await supabase.from("clinic_settings").upsert({ key: "dental_labs", value: updated });
  };
  const handleRemoveCustomLab = async (nameToRemove: string) => {
    const updated = labListMaster.filter((l) => l !== nameToRemove); setLabListMaster(updated); await supabase.from("clinic_settings").upsert({ key: "dental_labs", value: updated });
  };

  const handleAddCustomProsthesis = async (customName: string) => {
    const trimmed = customName.trim(); if (!trimmed || prosthListMaster.includes(trimmed)) return;
    const updated = [...prosthListMaster, trimmed]; setProsthListMaster(updated); await supabase.from("clinic_settings").upsert({ key: "prosthesis_types", value: updated });
  };
  const handleRemoveCustomProsthesis = async (nameToRemove: string) => {
    const updated = prosthListMaster.filter((p) => p !== nameToRemove); setProsthListMaster(updated); await supabase.from("clinic_settings").upsert({ key: "prosthesis_types", value: updated });
  };

  const handleAddCustomShade = async (customName: string) => {
    const trimmed = customName.trim(); if (!trimmed || shadeListMaster.includes(trimmed) || VITA_CLASSIC.includes(trimmed) || VITA_3D_MASTER.includes(trimmed)) return;
    const updated = [...shadeListMaster, trimmed]; setShadeListMaster(updated); await supabase.from("clinic_settings").upsert({ key: "shade_guide", value: updated });
  };
  const handleRemoveCustomShade = async (shadeToRemove: string) => {
    const updated = shadeListMaster.filter((s) => s !== shadeToRemove); setShadeListMaster(updated); await supabase.from("clinic_settings").upsert({ key: "shade_guide", value: updated });
  };

  const handleAddCustomStage = async (id: string, customStage: string) => {
    const trimmed = customStage.trim(); if (!trimmed) return;
    const updated = initialStagesList.includes(trimmed) ? initialStagesList : [...initialStagesList, trimmed];
    if (!initialStagesList.includes(trimmed)) { setInitialStagesList(updated); await supabase.from("clinic_settings").upsert({ key: "lab_stages", value: updated }); }
    handleUpdateLabRow(id, "labStatus", trimmed);
  };
  const handleRemoveCustomStage = async (stageToRemove: string) => {
    const updated = initialStagesList.filter((s) => s !== stageToRemove); setInitialStagesList(updated); await supabase.from("clinic_settings").upsert({ key: "lab_stages", value: updated });
  };

  const handleAddCustomInstruction = async (newInst: string) => {
    const trimmed = newInst.trim(); if (!trimmed || labInstructionsList.includes(trimmed)) return;
    const updated = [...labInstructionsList, trimmed]; setLabInstructionsList(updated); await supabase.from("clinic_settings").upsert({ key: "lab_instructions", value: updated });
  };
  const handleRemoveCustomInstruction = async (instToRemove: string) => {
    const updated = labInstructionsList.filter((i) => i !== instToRemove); setLabInstructionsList(updated); await supabase.from("clinic_settings").upsert({ key: "lab_instructions", value: updated });
  };

  const handleAddCustomImplantField = async (category: string, newValue: string, context?: any) => {
    const val = newValue.trim(); if (!val) return;
    try {
      if (category === 'prosthesis') {
        if (implantProsthesisList.includes(val)) return;
        const updated = [...implantProsthesisList, val]; setImplantProsthesisList(updated); await supabase.from("clinic_settings").upsert({ key: "implant_prosthesis_options", value: updated });
      } else if (category === 'company') {
        if (implantLibraries.some(l => l.companyName === val)) return;
        const newItem = { id: `imp_${Date.now()}`, companyName: val, implantSystem: 'General', sizes: '', abutmentTypes: '' };
        const updated = [...implantLibraries, newItem]; setImplantLibraries(updated); await supabase.from("clinic_settings").upsert({ key: "implant_library", value: updated });
      } else if (category === 'system') {
        const { company } = context; if (implantLibraries.some(l => l.companyName === company && l.implantSystem === val)) return;
        const newItem = { id: `imp_${Date.now()}`, companyName: company, implantSystem: val, sizes: '', abutmentTypes: '' };
        const updated = [...implantLibraries, newItem]; setImplantLibraries(updated); await supabase.from("clinic_settings").upsert({ key: "implant_library", value: updated });
      } else if (category === 'size' || category === 'abutment') {
        const { company, system } = context;
        const updated = implantLibraries.map(l => {
          if (l.companyName === company && l.implantSystem === system) {
            if (category === 'size') { const sizes = l.sizes ? l.sizes.split(/[|,]/).map((s: string) => s.trim()) : []; if (!sizes.includes(val)) { return { ...l, sizes: l.sizes ? `${l.sizes}, ${val}` : val }; } }
            else if (category === 'abutment') { const abuts = l.abutmentTypes ? l.abutmentTypes.split(/[|,]/).map((s: string) => s.trim()) : []; if (!abuts.includes(val)) { return { ...l, abutmentTypes: l.abutmentTypes ? `${l.abutmentTypes}, ${val}` : val }; } }
          }
          return l;
        });
        setImplantLibraries(updated); await supabase.from("clinic_settings").upsert({ key: "implant_library", value: updated });
      } else if (category === 'boneGraft') {
        if (boneGrafts.some(g => (g.brand || g.name || g) === val)) return;
        const updated = [...boneGrafts, { id: `bg_${Date.now()}`, brand: val, type: 'Custom', details: '' }]; setBoneGrafts(updated); await supabase.from("clinic_settings").upsert({ key: "bone_graft_library", value: updated });
      } else if (category === 'membrane') {
        if (membranes.some(m => (m.brand || m.name || m) === val)) return;
        const updated = [...membranes, { id: `mem_${Date.now()}`, brand: val, type: 'Custom', details: '' }]; setMembranes(updated); await supabase.from("clinic_settings").upsert({ key: "membrane_library", value: updated });
      } else if (category === 'suture') {
        if (sutures.some(s => (s.name || s) === val)) return;
        const updated = [...sutures, { id: `sut_${Date.now()}`, company: 'Standard', name: val, type: 'Custom', size: '', needleProfile: '' }]; setSutures(updated); await supabase.from("clinic_settings").upsert({ key: "suture_library", value: updated });
      }
    } catch (e) { console.error(`Failed to add custom ${category}:`, e); }
  };

  // DYNAMIC MODULE CREATION LOGIC
  const handleCreateNewModule = async () => {
    if (!newModuleName.trim()) { alert("Please provide a name for the new clinical module."); return; }
    const newMod: CustomClinicalModule = {
      id: `cmod_${Date.now()}`,
      name: newModuleName.trim(),
      badgeColor: "bg-teal-50 text-teal-800 border-teal-300",
      steps: newModuleFirstStep.trim() ? [newModuleFirstStep.trim()] : ["Step 1 observation/prep done"]
    };
    const updated = [...customModules, newMod];
    setCustomModules(updated);
    localStorage.setItem(DYNAMIC_CLINICAL_MODULES_KEY, JSON.stringify(updated));
    await supabase.from("clinic_settings").upsert({ key: "dynamic_custom_modules", value: updated }).catch(() => {});
    setNewModuleName("");
    setNewModuleFirstStep("");
    setIsCreatingNewModule(false);
  };

  const handleDeleteCustomModule = async (moduleId: string) => {
    if (!confirm("Are you sure you want to delete this custom module template?")) return;
    const updated = customModules.filter(m => m.id !== moduleId);
    setCustomModules(updated);
    localStorage.setItem(DYNAMIC_CLINICAL_MODULES_KEY, JSON.stringify(updated));
    await supabase.from("clinic_settings").upsert({ key: "dynamic_custom_modules", value: updated }).catch(() => {});
  };

  const handleAddStepToCustomModule = async (moduleId: string, stepText: string) => {
    if (!stepText.trim()) return;
    const updated = customModules.map(m => {
      if (m.id === moduleId && !m.steps.includes(stepText.trim())) {
        return { ...m, steps: [...m.steps, stepText.trim()] };
      }
      return m;
    });
    setCustomModules(updated);
    localStorage.setItem(DYNAMIC_CLINICAL_MODULES_KEY, JSON.stringify(updated));
    await supabase.from("clinic_settings").upsert({ key: "dynamic_custom_modules", value: updated }).catch(() => {});
  };

  const handleDeleteStepFromCustomModule = async (moduleId: string, stepIndex: number) => {
    const updated = customModules.map(m => {
      if (m.id === moduleId) {
        return { ...m, steps: m.steps.filter((_, idx) => idx !== stepIndex) };
      }
      return m;
    });
    setCustomModules(updated);
    localStorage.setItem(DYNAMIC_CLINICAL_MODULES_KEY, JSON.stringify(updated));
    await supabase.from("clinic_settings").upsert({ key: "dynamic_custom_modules", value: updated }).catch(() => {});
  };

  const handleSaveLabOrder = async () => {
    if (!activePatient) { alert("Please lock a registered patient profile on the dashboard first."); return; }
    for (const row of labOrderRows) {
      if (row.labDispatchDate < todayIso) { alert(`Backdated dispatch date is not permitted. Check row with tooth ${row.toothNo || 'General'}.`); return; }
    }
    const promises = labOrderRows.map(row => {
      let compiledNotes = row.labNotes || "";
      if (row.isBridge) { compiledNotes = `[Multi-Unit Bridge] ` + compiledNotes; }
      if (shadeNotes.trim() || drawnShadeDataUrl) {
        const shadeMapText = `[Shade Map Attached | Details: ${shadeNotes}]`; compiledNotes = compiledNotes ? `${compiledNotes} | ${shadeMapText}` : shadeMapText;
      }
      const isEditing = editingLabOrderId && labOrderRows.length === 1 && row._tempId === editingLabOrderId;
      const idToUse = isEditing ? editingLabOrderId : `lab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const existingSlipNo = isEditing ? labOrders.find(o => o.id === editingLabOrderId)?.slipNo : null;
      return upsertLabOrderToCloud({
        id: idToUse, slipNo: existingSlipNo || generateLabSlipNo(), patientId: activePatient.id, patientName: activePatient.name, registrationId: activePatient.registrationId, toothNo: row.toothNo || "General", labName: row.selectedLabName || labListMaster[0] || "Commercial Lab", prosthesisType: row.selectedProsthesis || prosthListMaster[0] || "Dental Prosthesis", shade: row.selectedShade || "A2", dispatchDate: row.labDispatchDate, expectedDate: row.labExpectedDate, status: (row.labStatus as any) || "Impression Sent", notes: compiledNotes,
      });
    });
    await Promise.all(promises);
    const refreshed = await syncLabOrdersFromCloud(); setLabOrders(Array.isArray(refreshed) ? refreshed : []); setIsLabOrderModalOpen(false);
  };

  const handleQuickUpdateLabStatus = async (order: LabOrderRecord, nextStatus: LabOrderRecord["status"]) => {
    const updated = { ...order, status: nextStatus }; await upsertLabOrderToCloud(updated);
    const refreshed = await syncLabOrdersFromCloud(); setLabOrders(Array.isArray(refreshed) ? refreshed : []);
  };

  const handleDeleteLabOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to delete this lab docket?")) return;
    await deleteLabOrderFromCloud(orderId);
    const refreshed = await syncLabOrdersFromCloud(); setLabOrders(Array.isArray(refreshed) ? refreshed : []);
  };

  const handleShareLabOrderWhatsApp = (order: LabOrderRecord) => {
    const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*DENTAL LAB WORK ORDER & DOCKET SLIP*\n\n📋 *Slip No:* ${order.slipNo || "—"}\n📅 *Date of Issue:* ${order.dispatchDate || todayIso}\n👤 *Patient:* ${order.patientName || "—"} (${order.registrationId || "—"})\n🦷 *Tooth/Site:* #${order.toothNo || "—"}\n🏭 *Laboratory:* ${order.labName || "—"}\n👑 *Prosthesis:* ${order.prosthesisType || "—"}\n🎨 *VITA Shade:* ${order.shade || "—"}\n📅 *Dispatch Date:* ${order.dispatchDate || "—"}\n⏳ *Expected Delivery:* ${order.expectedDate || "—"}\n📌 *Current Stage:* ${order.status || "—"}\n${order.notes ? `📝 *Lab Instructions / Shade Mapping:* ${order.notes}\n` : ""}\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`; window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const checkSlotOverlap = (targetDate: string, slot: string, rowId: string) => {
    if (!targetDate || targetDate.trim() === "") return null;
    const isBlocked = blockedDates.some(b => targetDate >= b.fromDate && targetDate <= b.toDate);
    if (isBlocked) return "Blocked";
    const consultantCheck = isSlotConflictingWithConsultant(targetDate, slot);
    if (consultantCheck.conflict) return "Consultant";
    const apptConflict = globalAppointments.some(a => a.date === targetDate && a.timeSlot === slot && a.status !== "Cancelled");
    if (apptConflict) return "Appointment";
    const wdConflict = workdoneRecords.some(w => w.id !== editingRecordId && w.nextAppointmentDate === targetDate && w.nextAppointmentSlot === slot);
    if (wdConflict) return "Workdone";
    const currentRowsConflict = workLogRows.some(r => r.id !== rowId && r.nextAppointmentDate === targetDate && r.nextAppointmentSlot === slot);
    if (currentRowsConflict) return "CurrentRows";
    return null;
  };

  const handleSaveWorkdone = async (proceedToBilling: boolean = false) => {
    const patId = selectedPatientId || (safePts.length > 0 ? safePts[0].id : "");
    const pat = safePts.find((p) => String(p.id) === String(patId));
    if (patId && pat) {
      for (const row of workLogRows) {
        if (row.nextAppointmentDate && row.nextAppointmentSlot) {
          const conflict = checkSlotOverlap(row.nextAppointmentDate, row.nextAppointmentSlot, row.id);
          if (conflict === "Blocked") { alert(`The date ${row.nextAppointmentDate} is currently blocked by the clinic. Please select another date for the next appointment.`); return; }
          else if (conflict === "Consultant") {
            const cCheck = isSlotConflictingWithConsultant(row.nextAppointmentDate, row.nextAppointmentSlot);
            alert(`Consultant Slot Reserved: ${cCheck.reason || "This time is reserved for a consultant visit"}. Please choose another time slot.`);
            return;
          }
          else if (conflict) { alert(`Time slot conflict detected! ${row.nextAppointmentDate} at ${row.nextAppointmentSlot} is already booked. Please assign a different slot to avoid double booking.`); return; }
        }
      }
      const validRows = workLogRows.filter((r) => r.procedureDone.trim().length > 0);
      if (validRows.length === 0) { alert("Please enter a workdone description before saving."); return; }
      const rowsToSave = validRows.length > 0 ? validRows : workLogRows;
      const appointmentPromises = rowsToSave.map((row) => {
        if (row.nextAppointmentDate && row.nextAppointmentSlot) {
          const apptId = `appt_wd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
          return upsertAppointmentToCloud({ id: apptId, patientId: pat.id, patientName: pat.name, registrationId: pat.registrationId, date: row.nextAppointmentDate, timeSlot: row.nextAppointmentSlot, visitType: "Post-Op Follow-Up", status: "Scheduled", notes: `Next visit for: ${row.procedureDone || "Clinical Procedure"}` });
        }
        return Promise.resolve();
      });
      await Promise.all(appointmentPromises);

      const combinedProcedures = rowsToSave.map((r) => {
        let desc = r.procedureDone;
        const e = r.endo; const endoParts: string[] = [];
        if (e?.laDrug) endoParts.push(`LA: ${e.laDrug}`);
        if (e?.laModes && e.laModes.length > 0) endoParts.push(`Mode: ${e.laModes.join(", ")}`);
        if (e?.magnification) endoParts.push(`Mag: ${e.magnification}`);
        if (e?.accessOpening) endoParts.push(`Access: ${e.accessOpening}`);
        if (e?.canalsLocated) endoParts.push(`Canals: ${e.canalsLocated}`);
        if (e?.workingLength) endoParts.push(`WL: ${e.workingLength}`);
        if (e?.filesUsed) endoParts.push(`Rotary: ${e.filesUsed}`);
        if (e?.handFiles) endoParts.push(`Hand: ${e.handFiles}`);
        if (e?.irrigationSolutions && e.irrigationSolutions.length > 0) endoParts.push(`Irrigation: ${e.irrigationSolutions.join(", ")}`);
        if (e?.activationMode) endoParts.push(`Activation: ${e.activationMode}`);
        if (e?.sealerType) endoParts.push(`Sealer: ${e.sealerType}`);
        if (e?.obturation) endoParts.push(`Obt-: ${e.obturation}`);
        if (e?.postEndoRestoration) endoParts.push(`Post-Endo: ${e.postEndoRestoration}`);
        if (endoParts.length > 0) desc = desc ? `${desc} [Endo: ${endoParts.join(" | ")}]` : `Endo: ${endoParts.join(" | ")}`;

        if (r.fileRetrievalSteps && r.fileRetrievalSteps.length > 0) {
          desc = desc ? `${desc} [File Retrieval: ${r.fileRetrievalSteps.join("; ")}]` : `File Retrieval: ${r.fileRetrievalSteps.join("; ")}`;
        }

        if (r.compositeDmeSteps && r.compositeDmeSteps.length > 0) {
          desc = desc ? `${desc} [Composite/DME: ${r.compositeDmeSteps.join("; ")}]` : `Composite/DME: ${r.compositeDmeSteps.join("; ")}`;
        }

        if (r.customModuleSteps) {
          Object.entries(r.customModuleSteps).forEach(([modName, steps]) => {
            if (steps && steps.length > 0) {
              desc = desc ? `${desc} [${modName}: ${steps.join("; ")}]` : `${modName}: ${steps.join("; ")}`;
            }
          });
        }

        const impList = r.implants || [];
        const activeImplants = impList.filter((imp) => imp.toothNo || imp.companyName || imp.implantSystem || imp.size || imp.abutmentType || imp.prosthesisType || imp.boneGraft || imp.membrane || imp.sutureMaterial || imp.otherNotes);
        if (activeImplants.length > 0) {
          const serializedImpEntries = activeImplants.map((imp, impIdx) => {
            const impParts: string[] = [];
            if (imp.toothNo) impParts.push(`Tooth/Site #${imp.toothNo}`);
            if (imp.rehabTypes && imp.rehabTypes.length > 0) impParts.push(`Rehab: ${imp.rehabTypes.join(", ")}`);
            if (imp.companyName) impParts.push(`Company: ${imp.companyName}`);
            if (imp.implantSystem) impParts.push(`System: ${imp.implantSystem}`);
            if (imp.implantType) impParts.push(`Type: ${imp.implantType}`);
            if (imp.size) impParts.push(`Size: ${imp.size}`);
            if (imp.abutmentType) impParts.push(`Abutment: ${imp.abutmentType}`);
            if (imp.prosthesisType) impParts.push(`Prosthesis: ${imp.prosthesisType}`);
            if (imp.sutureMaterial) impParts.push(`Suture: ${imp.sutureMaterial}`);
            if (imp.boneGraft) impParts.push(`Graft: ${imp.boneGraft}`);
            if (imp.membrane) impParts.push(`Membrane: ${imp.membrane}`);
            if (imp.otherNotes) impParts.push(`Notes: ${imp.otherNotes}`);
            return activeImplants.length > 1 ? `Implant #${impIdx + 1} (${impParts.join(" | ")})` : impParts.join(" | ");
          });
          desc = desc ? `${desc} [Implant: ${serializedImpEntries.join("; ")}]` : `Implant: ${serializedImpEntries.join("; ")}`;
        }
        return desc;
      }).filter(Boolean).join("; ");

      const recordId = editingRecordId || `wd_${Date.now()}`;
      const latestRow = rowsToSave[rowsToSave.length - 1];
      const aggregatedToothNos = Array.from(new Set(rowsToSave.map(r => r.toothNo).filter(Boolean))).join(", ");

      let safeEpId = currentEpisodeId;
      if (!safeEpId && Array.isArray(episodes)) {
        const patEps = episodes.filter((e) => String(e.patientId) === String(patId));
        const activeEp = patEps.find((e) => e.status === "Active") || patEps[0];
        if (activeEp) safeEpId = activeEp.id;
      }

      const newRecord: WorkdoneItem = {
        id: recordId,
        episodeId: safeEpId || undefined,
        patientId: patId,
        patientName: pat.name,
        registrationId: pat.registrationId,
        date: latestRow.date || todayIso,
        toothNo: aggregatedToothNos || "General",
        procedureDone: combinedProcedures,
        clinicalNotes: combinedProcedures,
        nextAppointmentDate: latestRow.nextAppointmentDate || undefined,
        nextAppointmentSlot: latestRow.nextAppointmentSlot || undefined,
        status: treatmentStatus,
        performedBy: "Dr. Hrishikesh Ghule"
      };

      let updatedList: WorkdoneItem[];
      if (editingRecordId) { updatedList = workdoneRecords.map((w) => (w.id === editingRecordId ? newRecord : w)); } else { updatedList = [newRecord, ...workdoneRecords]; }
      setWorkdoneRecords(updatedList); localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updatedList));

      await supabase.from("workdone").upsert({
        id: recordId, episode_id: safeEpId || null, patient_id: patId, patient_name: pat.name, registration_id: pat.registrationId, date: newRecord.date, procedure_done: newRecord.procedureDone, tooth_no: newRecord.toothNo || "General", clinical_notes: combinedProcedures, next_appointment_date: newRecord.nextAppointmentDate || "", next_appointment_slot: newRecord.nextAppointmentSlot || "", status: treatmentStatus, performed_by: "Dr. Hrishikesh Ghule",
      });

      const hasExtraction = rowsToSave.some((r) => {
        const cls = classifyProcedureText(r.procedureDone);
        return cls.isExtraction;
      });
      if (hasExtraction) {
        try {
          const extDate = new Date(newRecord.date || todayIso);
          const recallDateObj = new Date(extDate);
          recallDateObj.setDate(recallDateObj.getDate() + 75);
          const autoRecallDate = recallDateObj.toISOString().split("T")[0];
          const autoApptId = `appt_rehab_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
          const prostheticAppt: AppointmentRecord = {
            id: autoApptId, patientId: pat.id, patientName: pat.name, registrationId: pat.registrationId, date: autoRecallDate, timeSlot: "10:30 AM", visitType: "Prosthetic Recall (60-90D)", status: "Scheduled", notes: `Auto-scheduled post-extraction review for tooth #${newRecord.toothNo || "site"}. Bone remodeling check for Dental Implant / Fixed Bridge / Denture.`,
          };
          await upsertAppointmentToCloud(prostheticAppt);
          const updatedPatientObj: any = {
            ...pat, followUpDate: autoRecallDate, followUpNotes: `Post-extraction prosthetic evaluation (Implant / Bridge / Denture) for tooth #${newRecord.toothNo || "site"}`, followUpStatus: "Scheduled",
          };
          await upsertPatientToCloud(updatedPatientObj);
          await syncPatientsFromCloud();
        } catch (err) {
          console.error("Auto post-extraction scheduler error:", err);
        }
      }
      setActivePatientId(patId); localStorage.setItem("clinic_active_patient_id", patId);
    }
    setIsModalOpen(false);
    if (proceedToBilling) {
      if (patId) { setActivePatientId(patId); localStorage.setItem("clinic_active_patient_id", patId); }
      navigate({ to: "/billing" });
    }
  };

  const handleAddRow = () => {
    setWorkLogRows([...workLogRows, { id: `wrow_${Date.now()}_${workLogRows.length + 1}`, date: todayIso, toothNo: "", procedureDone: "", endo: { accessOpening: "", workingLength: "", irrigation: "", irrigationSolutions: [], obturation: "" }, fileRetrievalSteps: [], compositeDmeSteps: [], customModuleSteps: {}, implants: [{ id: `imp_item_${Date.now()}_${Date.now()}`, toothNo: "", rehabTypes: ["Single Tooth"], companyName: "", implantSystem: "", implantType: "", size: "", abutmentType: "", prosthesisType: "", boneGraft: "", membrane: "", sutureMaterial: "", otherNotes: "" }], nextAppointmentDate: "", nextAppointmentSlot: "", postOpType: "extraction" }]);
  };

  const handleRemoveRow = (id: string) => {
    if (workLogRows.length > 1) {
      setWorkLogRows(workLogRows.filter((r) => r.id !== id));
      if (openEndoRowId === id) setOpenEndoRowId(null);
      if (openFileRetrievalRowId === id) setOpenFileRetrievalRowId(null);
      if (openCompositeDmeRowId === id) setOpenCompositeDmeRowId(null);
      if (openCustomModuleId?.rowId === id) setOpenCustomModuleId(null);
      if (openImplantRowId === id) setOpenImplantRowId(null);
    }
  };

  const handleUpdateRow = (id: string, field: keyof WorkLogEntry, value: any) => { setWorkLogRows(workLogRows.map((r) => (r.id === id ? { ...r, [field]: value } : r))); };
  const handleUpdateEndoField = (rowId: string, field: keyof EndoDetails, value: any) => { setWorkLogRows(workLogRows.map((r) => { if (r.id === rowId) { const currentEndo = r.endo || {}; return { ...r, endo: { ...currentEndo, [field]: value } }; } return r; })); };

  // Toggle Clinical Text directly into the main workdone description box (Add if absent, Remove if present)
  const handleToggleDescriptionNote = (rowId: string, textToToggle: string) => {
    setWorkLogRows(workLogRows.map(r => {
      if (r.id === rowId) {
        const clean = textToToggle.trim();
        const lines = (r.procedureDone || "").split("\n").map(l => l.trim()).filter(Boolean);
        const bulletItem = `• ${clean}`;
        
        let updatedLines: string[];
        if (lines.includes(bulletItem) || lines.includes(clean)) {
          // Deselect: आधीपासून असेल तर काढून टाका
          updatedLines = lines.filter(l => l !== bulletItem && l !== clean);
        } else {
          // Select: नवीन जोडा
          updatedLines = [...lines, bulletItem];
        }
        return { ...r, procedureDone: updatedLines.join("\n") };
      }
      return r;
    }));
  };

  const handleToggleFileRetrievalStep = (rowId: string, step: string) => {
    setWorkLogRows(workLogRows.map(r => {
      if (r.id === rowId) {
        const current = r.fileRetrievalSteps || [];
        const updated = current.includes(step) ? current.filter(s => s !== step) : [...current, step];
        return { ...r, fileRetrievalSteps: updated };
      }
      return r;
    }));
  };

  const handleToggleCompositeDmeStep = (rowId: string, step: string) => {
    setWorkLogRows(workLogRows.map(r => {
      if (r.id === rowId) {
        const current = r.compositeDmeSteps || [];
        const updated = current.includes(step) ? current.filter(s => s !== step) : [...current, step];
        return { ...r, compositeDmeSteps: updated };
      }
      return r;
    }));
  };

  const handleToggleCustomModuleStep = (rowId: string, moduleName: string, step: string) => {
    setWorkLogRows(workLogRows.map(r => {
      if (r.id === rowId) {
        const currentMods = r.customModuleSteps || {};
        const currentSteps = currentMods[moduleName] || [];
        const updatedSteps = currentSteps.includes(step) ? currentSteps.filter(s => s !== step) : [...currentSteps, step];
        return { ...r, customModuleSteps: { ...currentMods, [moduleName]: updatedSteps } };
      }
      return r;
    }));
  };

  const handleToggleIrrigationSolution = (rowId: string, sol: string) => {
    setWorkLogRows(workLogRows.map((r) => {
      if (r.id === rowId) {
        const currentEndo = r.endo || {}; const currentSols = currentEndo.irrigationSolutions || [];
        const updated = currentSols.includes(sol) ? currentSols.filter((s) => s !== sol) : [...currentSols, sol];
        return { ...r, endo: { ...currentEndo, irrigationSolutions: updated } };
      }
      return r;
    }));
  };

  const handleAddImplantSubEntry = (rowId: string) => { setWorkLogRows(workLogRows.map((r) => { if (r.id === rowId) { const currentImplants = r.implants || []; return { ...r, implants: [...currentImplants, { id: `imp_item_${Date.now()}_${currentImplants.length + 1}`, toothNo: "", rehabTypes: ["Single Tooth"], companyName: "", implantSystem: "", implantType: "", size: "", abutmentType: "", prosthesisType: "", boneGraft: "", membrane: "", sutureMaterial: "", otherNotes: "" }] }; } return r; })); };
  const handleRemoveImplantSubEntry = (rowId: string, impSubId: string) => { setWorkLogRows(workLogRows.map((r) => { if (r.id === rowId) { const currentImplants = r.implants || []; if (currentImplants.length <= 1) return r; return { ...r, implants: currentImplants.filter((item) => item.id !== impSubId) }; } return r; })); };
  const handleUpdateImplantSubField = (rowId: string, impSubId: string, field: keyof ImplantSubEntry, value: any) => {
    setWorkLogRows(workLogRows.map((r) => {
      if (r.id === rowId) {
        const currentImplants = r.implants || [];
        return {
          ...r, implants: currentImplants.map((item) => {
            if (item.id === impSubId) {
              const updatedItem = { ...item, [field]: value };
              if (field === "companyName") { updatedItem.implantSystem = ""; updatedItem.size = ""; updatedItem.abutmentType = ""; }
              if (field === "implantSystem") { updatedItem.size = ""; updatedItem.abutmentType = ""; }
              if (field === "implantSystem") { const matchedSys = implantLibraries.find((sys: any) => sys.companyName === updatedItem.companyName && sys.implantSystem === value); if (matchedSys && matchedSys.implantType) { updatedItem.implantType = matchedSys.implantType; } }
              return updatedItem;
            }
            return item;
          })
        };
      }
      return r;
    }));
  };

  const handleDeleteRecord = async (recordId: string) => {
    const updated = workdoneRecords.filter((w) => w.id !== recordId);
    setWorkdoneRecords(updated); localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updated)); await supabase.from("workdone").delete().eq("id", recordId);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return; const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(canvas.width / img.width, canvas.height / img.height); const w = img.width * scale; const h = img.height * scale; const x = (canvas.width - w) / 2; const y = (canvas.height - h) / 2; ctx.drawImage(img, x, y, w, h);
          }
        }
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleCanvasClear = () => {
    const canvas = canvasRef.current; if (!canvas) return; const ctx = canvas.getContext("2d"); if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height); setCropBox(null);
  };
  useEffect(() => { if (isShadeMapModalOpen) { setTimeout(() => handleCanvasClear(), 50); } }, [isShadeMapModalOpen]);

  const getCanvasPoint = (e: any) => {
    const canvas = canvasRef.current; if (!canvas) return { x: 0, y: 0 }; const rect = canvas.getBoundingClientRect();
    let clientX = e.clientX; let clientY = e.clientY;
    if (e.touches && e.touches.length > 0) { clientX = e.touches[0].clientX; clientY = e.touches[0].clientY; } else if (e.changedTouches && e.changedTouches.length > 0) { clientX = e.changedTouches[0].clientX; clientY = e.changedTouches[0].clientY; }
    return { x: ((clientX - rect.left) / rect.width) * canvas.width, y: ((clientY - rect.top) / rect.height) * canvas.height };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current; if (!canvas) return; const ctx = canvas.getContext("2d"); if (!ctx) return;
    const pt = getCanvasPoint(e); isInteractingRef.current = true; startPointRef.current = pt;
    if (activeTool === "text") {
      const textToStamp = canvasTextPrompt.trim() || prompt("Enter text to stamp on canvas:") || "";
      if (textToStamp) { ctx.fillStyle = drawingColor; ctx.font = `bold ${Math.max(14, penLineWidth * 4)}px sans-serif`; ctx.fillText(textToStamp, pt.x, pt.y); }
      isInteractingRef.current = false; return;
    }
    snapshotDataRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (activeTool === "pencil" || activeTool === "brush" || activeTool === "eraser") {
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (activeTool === "eraser") { ctx.lineWidth = penLineWidth * 8; ctx.strokeStyle = "#ffffff"; ctx.globalAlpha = 1.0; } else if (activeTool === "brush") { ctx.lineWidth = penLineWidth * 4; ctx.strokeStyle = drawingColor; ctx.globalAlpha = brushOpacity; } else { ctx.lineWidth = penLineWidth; ctx.strokeStyle = drawingColor; ctx.globalAlpha = 1.0; }
    }
  };

  const drawArrow = (ctx: CanvasRenderingContext2D, fromx: number, fromy: number, tox: number, toy: number) => {
    const headlen = 14; const dx = tox - fromx; const dy = toy - fromy; const angle = Math.atan2(dy, dx);
    ctx.moveTo(fromx, fromy); ctx.lineTo(tox, toy); ctx.lineTo(tox - headlen * Math.cos(angle - Math.PI / 6), toy - headlen * Math.sin(angle - Math.PI / 6)); ctx.moveTo(tox, toy); ctx.lineTo(tox - headlen * Math.cos(angle + Math.PI / 6), toy - headlen * Math.sin(angle + Math.PI / 6));
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isInteractingRef.current) return; if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current; if (!canvas) return; const ctx = canvas.getContext("2d"); if (!ctx) return;
    const pt = getCanvasPoint(e); const start = startPointRef.current;
    if (activeTool === "pencil" || activeTool === "brush" || activeTool === "eraser") { ctx.lineTo(pt.x, pt.y); ctx.stroke(); return; }
    if (!start || !snapshotDataRef.current) return;
    ctx.putImageData(snapshotDataRef.current, 0, 0); ctx.lineWidth = penLineWidth; ctx.strokeStyle = drawingColor; ctx.globalAlpha = 1.0;
    const dx = pt.x - start.x; const dy = pt.y - start.y;
    if (activeTool === "line") { ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(pt.x, pt.y); ctx.stroke(); } else if (activeTool === "arrow") { ctx.beginPath(); drawArrow(ctx, start.x, start.y, pt.x, pt.y); ctx.stroke(); } else if (activeTool === "curve") { ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.quadraticCurveTo((start.x + pt.x) / 2, start.y - 40, pt.x, pt.y); ctx.stroke(); } else if (activeTool === "rectangle") { ctx.strokeRect(start.x, start.y, dx, dy); } else if (activeTool === "square") { const side = Math.min(Math.abs(dx), Math.abs(dy)); ctx.strokeRect(start.x, start.y, Math.sign(dx) * side, Math.sign(dy) * side); } else if (activeTool === "oval") { ctx.beginPath(); ctx.ellipse(start.x + dx / 2, start.y + dy / 2, Math.abs(dx / 2), Math.abs(dy / 2), 0, 0, 2 * Math.PI); ctx.stroke(); } else if (activeTool === "circle") { const radius = Math.sqrt(dx * dx + dy * dy) / 2; ctx.beginPath(); ctx.arc(start.x + dx / 2, start.y + dy / 2, radius, 0, 2 * Math.PI); ctx.stroke(); } else if (activeTool === "crop") { setCropBox({ x: Math.min(start.x, pt.x), y: Math.min(start.y, pt.y), w: Math.abs(dx), h: Math.abs(dy) }); ctx.setLineDash([6, 6]); ctx.strokeStyle = "#2563eb"; ctx.strokeRect(Math.min(start.x, pt.x), Math.min(start.y, pt.y), Math.abs(dx), Math.abs(dy)); ctx.setLineDash([]); }
  };

  const handleCanvasMouseUp = () => {
    isInteractingRef.current = false; startPointRef.current = null; snapshotDataRef.current = null;
    const canvas = canvasRef.current; if (canvas) { const ctx = canvas.getContext("2d"); if (ctx) ctx.globalAlpha = 1.0; }
  };

  const handleApplyCrop = () => {
    if (!cropBox || cropBox.w < 10 || cropBox.h < 10) { alert("Please drag a crop box area over the canvas first."); return; }
    const canvas = canvasRef.current; if (!canvas) return; const ctx = canvas.getContext("2d"); if (!ctx) return;
    const croppedImage = ctx.getImageData(cropBox.x, cropBox.y, cropBox.w, cropBox.h); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.putImageData(croppedImage, (canvas.width - cropBox.w) / 2, (canvas.height - cropBox.h) / 2); setCropBox(null); setActiveTool("pencil");
  };

  const handleSaveShadeCanvas = async () => {
    const canvas = canvasRef.current;
    if (canvas && typeof window !== "undefined") {
      try {
        canvas.toBlob(async (blob) => {
          if (blob) {
            const publicUrl = await uploadClinicAssetToStorage(blob, "shades");
            if (publicUrl) {
              setDrawnShadeDataUrl(publicUrl);
            } else {
              const dataUrl = canvas.toDataURL("image/png");
              setDrawnShadeDataUrl(dataUrl);
            }
          }
        }, "image/png");
      } catch (err) {
        console.error("Canvas export exception:", err);
      }
    }
    setIsShadeMapModalOpen(false);
  };
  return (
    <div className="space-y-6 font-sans text-xs">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #printable-postop, #printable-postop *, #printable-labdocket, #printable-labdocket *, #printable-workdone-log, #printable-workdone-log * { visibility: visible; }
          #printable-postop, #printable-labdocket, #printable-workdone-log { position: absolute; left: 0; top: 0; width: 100%; margin: 0; padding: 16px 20px; box-shadow: none !important; border: none !important; }
        }
      `}</style>
      
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <CheckSquare className="size-3 text-blue-600" />
            Operative Log &amp; Commercial Dental Lab Suite
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Workdone &amp; Dental Lab Tracker</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => openNewLabOrder()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Truck className="size-3.5" />
            <span>+ Create Lab Slip</span>
          </button>
          <button
            type="button"
            onClick={() => openNewWorkdone()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>+ Add Workdone</span>
          </button>
        </div>
      </div>

      {/* 2. TAB NAVIGATOR STRIP */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveWorkdoneTab("workdone")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeWorkdoneTab === "workdone"
            ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
            : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
        >
          <CheckSquare className="size-3.5" />
          <span>Workdone Procedure Log ({workdoneRecords.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveWorkdoneTab("labTracker")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${activeWorkdoneTab === "labTracker"
            ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-xs"
            : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
        >
          <Truck className="size-3.5" />
          <span>Outsourced Lab Dockets ({labOrders.length})</span>
          {labOrders.filter((o) => o.status !== "Completed").length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-500 text-white">
              {labOrders.filter((o) => o.status !== "Completed").length} Active
            </span>
          )}
        </button>
      </div>

      {/* 3. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder={
            activeWorkdoneTab === "workdone"
              ? "Search work done by Patient Name, Registration ID, Date, or Procedure..."
              : "Search lab slips by Slip No, Patient, Lab Name, Shade, or Prosthesis..."
          }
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

      {/* 4A. TAB 1: WORKDONE PROCEDURE LEDGER TABLE */}
      {activeWorkdoneTab === "workdone" && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3.5 w-24">Date</th>
                  <th className="px-5 py-3.5 min-w-[180px]">Patient Profile</th>
                  <th className="px-4 py-3.5 min-w-[200px]">Workdone Description</th>
                  <th className="px-4 py-3.5 w-44">Next Appt</th>
                  <th className="px-4 py-3.5 w-28 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right w-32">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                      Syncing workdone records from cloud...
                    </td>
                  </tr>
                ) : filteredWorkdone.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                      No clinical work recorded yet. Click &quot;+ Add Workdone&quot; to log treatment.
                    </td>
                  </tr>
                ) : (
                  filteredWorkdone.map((record) => {
                    const pat = safePts.find((p) => String(p?.id) === String(record.patientId)) || safePts[0];
                    return (
                      <tr key={record.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">{record.date || "—"}</td>
                        <td className="px-5 py-3.5">
                          <div className="font-extrabold text-slate-900">{pat?.name || record.patientName || "Unknown Patient"}</div>
                          <div className="text-[10px] font-mono font-bold text-blue-700 mt-0.5">
                            <span className="bg-blue-50 px-1.5 py-0.5 rounded-md border border-blue-100">{pat?.registrationId || record.registrationId || "—"}</span>
                          </div>
                          {record.episodeId && (
                            <div className="text-[9px] font-mono text-slate-400 mt-1 truncate w-32" title={record.episodeId}>
                              {record.episodeId}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-slate-800 font-medium max-w-xs truncate" title={record.procedureDone}>
                          {record.toothNo ? <span className="font-bold text-blue-600 mr-1">[#{record.toothNo}]</span> : ""}
                          {record.procedureDone || "—"}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-slate-600">
                          {record.nextAppointmentDate ? (
                            <span className="inline-flex flex-col items-start gap-0.5 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold px-2 py-1 text-[10px] shadow-2xs">
                              <span>{record.nextAppointmentDate}</span>
                              <span className="text-indigo-500 font-semibold">{record.nextAppointmentSlot}</span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold border uppercase tracking-wider ${record.status === "Completed"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                          >
                            {record.status === "Completed" ? "Completed" : "Pending"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <ActionSuiteButtons
                              onView={() => setViewingRecord(record)}
                              onEdit={() => loadExistingWorkdoneIntoForm(record)}
                              onPrint={() => {
                                setViewingRecord(record);
                                setTimeout(() => window.print(), 200);
                              }}
                              onShare={() => {
                                const patName = pat?.name || record.patientName || "Patient";
                                const regId = pat?.registrationId || record.registrationId || "";
                                const nextApp = record.nextAppointmentDate
                                  ? `${record.nextAppointmentDate} at ${record.nextAppointmentSlot || "10:00 AM"}`
                                  : "As advised";
                                const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Clinical Workdone Log*\nPatient: ${patName} (${regId})\nDate: ${record.date}\nProcedure: ${record.procedureDone}\nStatus: ${record.status || "Completed"}\nNext Appointment: ${nextApp}`;
                                const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
                                window.open(waUrl, "_blank", "noopener,noreferrer");
                              }}
                              onDelete={() => handleDeleteRecord(record.id)}
                              viewTitle="View Record Details"
                              editTitle="Edit Log"
                              printTitle="Print Log Details"
                              shareTitle="Share PDF Summary (WhatsApp)"
                              deleteTitle="Delete Record"
                              deleteDescription={`Deleting clinical workdone record for ${pat?.name || record.patientName || "Patient"} (${record.date}) is restricted to the clinic owner.`}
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
      )}

      {/* 4B. TAB 2: OUTSOURCED DENTAL LAB DOCKETS TRACKER */}
      {activeWorkdoneTab === "labTracker" && (
        <div className="rounded-2xl border border-indigo-200 bg-white overflow-hidden shadow-xs hover:border-indigo-300 transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-indigo-100 bg-indigo-50/50 text-indigo-900 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3.5 w-28">Slip No</th>
                  <th className="px-4 py-3.5 min-w-[170px]">Patient</th>
                  <th className="px-3.5 py-3.5 w-20 text-center">Tooth #</th>
                  <th className="px-4 py-3.5 min-w-[150px]">Lab Partner</th>
                  <th className="px-4 py-3.5 min-w-[200px]">Prosthesis &amp; Shade</th>
                  <th className="px-4 py-3.5 w-32">Dates (Sent / Due)</th>
                  <th className="px-4 py-3.5 min-w-[160px]">Status Pipeline</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredLabOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                      No dental lab dockets created yet. Click &quot;+ Create Lab Slip&quot; to log a crown/bridge case.
                    </td>
                  </tr>
                ) : (
                  filteredLabOrders.map((order) => {
                    const isDueSoon = order.expectedDate
                      ? new Date(order.expectedDate).getTime() <= new Date().getTime() + 86400000 && order.status !== "Completed"
                      : false;
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 font-mono font-bold text-indigo-700">
                          <span className="bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                            {order.slipNo || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-slate-900">{order.patientName || "—"}</div>
                          <div className="text-[10px] font-mono text-slate-400">{order.registrationId || "—"}</div>
                        </td>
                        <td className="px-3.5 py-3.5 text-center font-mono font-extrabold text-blue-700">
                          #{order.toothNo || "—"}
                        </td>
                        <td className="px-4 py-3.5 font-bold text-slate-800">{order.labName || "—"}</td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900 leading-tight">{order.prosthesisType || "—"}</div>
                          <div className="text-[10px] font-mono font-bold text-amber-700 flex items-center gap-1 mt-0.5">
                            <Palette className="size-3 text-amber-500" />
                            <span>Shade: {order.shade || "—"}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px]">
                          <div className="text-slate-500">Sent: {order.dispatchDate || "—"}</div>
                          <div className={`font-bold ${isDueSoon ? "text-rose-600 animate-pulse font-extrabold" : "text-indigo-700"}`}>
                            Due: {order.expectedDate || "—"}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={order.status || "Impression Sent"}
                            onChange={(e) => handleQuickUpdateLabStatus(order, e.target.value as any)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-extrabold border outline-none shadow-2xs cursor-pointer ${order.status === "Ready for Cementation"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                              : order.status === "Completed"
                                ? "bg-slate-100 text-slate-600 border-slate-300"
                                : "bg-amber-50 text-amber-800 border-amber-300"
                              }`}
                          >
                            {initialStagesList.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                            {order.status && !initialStagesList.includes(order.status) && (
                              <option value={order.status}>{order.status}</option>
                            )}
                          </select>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <ActionSuiteButtons
                            onView={() => setViewingLabOrder(order)}
                            onEdit={() => {
                              setViewingLabOrder(order);
                              alert("Editing lab slips is fully functional, but full modal needs to be wired if requested.");
                            }}
                            onPrint={() => {
                              setViewingLabOrder(order);
                              setTimeout(() => window.print(), 200);
                            }}
                            onShare={() => handleShareLabOrderWhatsApp(order)}
                            onDelete={() => handleDeleteLabOrder(order.id)}
                            viewTitle="View PDF Docket"
                            editTitle="Edit Lab Slip"
                            printTitle="Print Docket"
                            shareTitle="Share PDF (WhatsApp)"
                            deleteTitle="Delete Docket"
                            deleteDescription={`Deleting laboratory docket ${order.slipNo} is restricted. Proceed?`}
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
      )}

      {/* 5. MULTI-ROW LAB SLIP CREATION MODAL */}
      {isLabOrderModalOpen && (
        <div className="fixed inset-0 z-[50] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between bg-slate-50 px-5 py-4 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shadow-inner border border-indigo-200">
                  <Truck className="size-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {editingLabOrderId ? "Edit Dental Lab Docket" : "Create Dental Lab Work Order"}
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] font-bold bg-white text-slate-700 px-2.5 py-1 rounded-md border border-slate-200 shadow-2xs">
                  Issue Date: {labIssueDate || todayIso}
                </span>
                <button onClick={() => setIsLabOrderModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1">
                  <X className="size-5" />
                </button>
              </div>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto font-sans text-xs bg-slate-50/30">
              <div className="p-3.5 bg-gradient-to-r from-indigo-50/50 to-white border border-indigo-100 rounded-xl flex justify-between items-center shadow-2xs">
                <div>
                  <span className="flex items-center gap-1 text-[10px] uppercase font-bold text-indigo-400 block mb-0.5 tracking-wider">
                    <Lock className="size-3" /> Locked Patient Profile
                  </span>
                  <span className="font-extrabold text-indigo-950 text-base block">{activePatient?.name || "No Patient Locked"}</span>
                  <span className="text-[11px] font-mono text-indigo-600 font-medium">ID: {activePatient?.registrationId || "—"} | 📞 {activePatient?.mobile || "—"}</span>
                </div>
                <div className="size-11 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 font-extrabold text-lg border border-indigo-200 shadow-inner">
                  {activePatient?.name?.charAt(0).toUpperCase() || "?"}
                </div>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-extrabold text-slate-700 uppercase tracking-wider text-[11px]">
                  Restorations ({labOrderRows.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsShadeMapModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 font-bold border border-amber-200 hover:bg-amber-100 shadow-2xs cursor-pointer"
                  >
                    <ImageIcon className="size-3.5 text-amber-500" />
                    HD Shade Map Studio
                  </button>
                  <button
                    type="button"
                    onClick={handleAddLabRow}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold border border-indigo-200 hover:bg-indigo-100 shadow-2xs cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Unit / Tooth
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {labOrderRows.map((row, idx) => {
                  const customShades = shadeListMaster.filter(s => !VITA_CLASSIC.includes(s) && !VITA_3D_MASTER.includes(s));
                  return (
                    <div key={row._tempId} className="p-3 bg-white border border-slate-200 shadow-sm rounded-xl space-y-3 relative">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-800 text-[11px] uppercase">
                            Unit #{idx + 1}
                          </span>
                          <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-1 rounded-md border border-indigo-100">
                            <input
                              type="checkbox"
                              checked={row.isBridge}
                              onChange={(e) => handleUpdateLabRow(row._tempId, "isBridge", e.target.checked)}
                              className="accent-indigo-600 size-3"
                            />
                            Multi-Unit Bridge
                          </label>
                        </div>
                        {labOrderRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLabRow(row._tempId)}
                            className="text-rose-500 hover:text-rose-700 p-1 bg-rose-50 rounded-md cursor-pointer"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div className="space-y-2.5 col-span-1">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tooth / Site # *</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                placeholder="e.g. 16, 21-22"
                                value={row.toothNo}
                                onChange={(e) => handleUpdateLabRow(row._tempId, "toothNo", e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-indigo-600 shadow-2xs"
                              />
                              <button
                                type="button"
                                onClick={() => setLabOrderToothTarget(row._tempId)}
                                title="Arch Selector"
                                className="p-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer shadow-2xs shrink-0"
                              >
                                <Grid className="size-3.5 text-indigo-600" />
                              </button>
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[10px] font-bold uppercase text-amber-900">VITA / Tooth Shade *</label>
                              <button
                                type="button"
                                onClick={() => {
                                  const val = prompt("Enter new Custom Shade:");
                                  if (val) handleAddCustomShade(val);
                                }}
                                className="text-[9px] text-amber-600 font-bold hover:underline cursor-pointer"
                              >
                                + New
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <select
                                value={row.selectedShade}
                                onChange={(e) => handleUpdateLabRow(row._tempId, "selectedShade", e.target.value)}
                                className="w-full rounded-lg border border-amber-300 bg-amber-50/30 px-2 py-1.5 text-xs font-mono font-bold outline-none text-amber-900 shadow-2xs"
                              >
                                <optgroup label="VITA Classic">
                                  {VITA_CLASSIC.map((sh) => <option key={sh} value={sh}>{sh}</option>)}
                                </optgroup>
                                <optgroup label="VITA 3D Master">
                                  {VITA_3D_MASTER.map((sh) => <option key={sh} value={sh}>{sh}</option>)}
                                </optgroup>
                                {customShades.length > 0 && (
                                  <optgroup label="Custom Shades">
                                    {customShades.map((sh) => <option key={sh} value={sh}>{sh}</option>)}
                                  </optgroup>
                                )}
                              </select>
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomShade(row.selectedShade)}
                                title="Remove custom shade"
                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg border border-amber-200 cursor-pointer bg-white"
                              >
                                <X className="size-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2.5 col-span-1 md:col-span-2">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[10px] font-bold uppercase text-slate-700">Dental Laboratory *</label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const val = prompt("Enter new Dental Laboratory partner to save:");
                                    if (val) handleAddCustomLab(val);
                                  }}
                                  className="text-[9px] text-indigo-600 font-bold hover:underline cursor-pointer"
                                >
                                  + New
                                </button>
                              </div>
                              <div className="flex items-center gap-1">
                                <select
                                  value={row.selectedLabName}
                                  onChange={(e) => handleUpdateLabRow(row._tempId, "selectedLabName", e.target.value)}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold outline-none focus:border-indigo-600 shadow-2xs"
                                >
                                  {labListMaster.map((lab) => (
                                    <option key={lab} value={lab}>{lab}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCustomLab(row.selectedLabName)}
                                  title="Remove lab"
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg border border-slate-200 cursor-pointer bg-white"
                                >
                                  <X className="size-3" />
                                </button>
                              </div>
                            </div>
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[10px] font-bold uppercase text-slate-700">Prosthesis Type *</label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const val = prompt("Enter new Prosthesis Type to save:");
                                    if (val) handleAddCustomProsthesis(val);
                                  }}
                                  className="text-[9px] text-indigo-600 font-bold hover:underline cursor-pointer"
                                >
                                  + New
                                </button>
                              </div>
                              <div className="flex items-center gap-1">
                                <select
                                  value={row.selectedProsthesis}
                                  onChange={(e) => handleUpdateLabRow(row._tempId, "selectedProsthesis", e.target.value)}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-semibold outline-none focus:border-indigo-600 shadow-2xs"
                                >
                                  {prosthListMaster.map((pr) => (
                                    <option key={pr} value={pr}>{pr}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCustomProsthesis(row.selectedProsthesis)}
                                  title="Remove type"
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg border border-slate-200 cursor-pointer bg-white"
                                >
                                  <X className="size-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Stage</label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const val = prompt("Enter new Custom Stage:");
                                    if (val) handleAddCustomStage(row._tempId, val);
                                  }}
                                  className="text-[9px] text-indigo-600 font-bold hover:underline cursor-pointer"
                                >
                                  + Custom
                                </button>
                              </div>
                              <div className="flex items-center gap-1">
                                <select
                                  value={row.labStatus}
                                  onChange={(e) => handleUpdateLabRow(row._tempId, "labStatus", e.target.value)}
                                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs font-bold outline-none focus:border-indigo-600 shadow-2xs"
                                >
                                  {initialStagesList.map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCustomStage(row.labStatus)}
                                  title="Remove stage"
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg border border-slate-200 cursor-pointer bg-white"
                                >
                                  <X className="size-3" />
                                </button>
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Dispatch</label>
                              <input
                                type="date"
                                min={todayIso}
                                value={row.labDispatchDate}
                                onChange={(e) => handleUpdateLabRow(row._tempId, "labDispatchDate", e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[10px] font-mono outline-none focus:border-indigo-600 shadow-2xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Due</label>
                              <input
                                type="date"
                                min={row.labDispatchDate || todayIso}
                                value={row.labExpectedDate}
                                onChange={(e) => handleUpdateLabRow(row._tempId, "labExpectedDate", e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[10px] font-mono font-bold text-indigo-700 outline-none focus:border-indigo-600 shadow-2xs"
                              />
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2.5 col-span-1">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Instructions &amp; Notes</label>
                            <div className="flex flex-wrap gap-1.5 mb-1.5 max-h-12 overflow-y-auto">
                              {labInstructionsList.map((inst) => (
                                <span
                                  key={inst}
                                  onClick={() => handleUpdateLabRow(row._tempId, "labNotes", row.labNotes ? `${row.labNotes}, ${inst}` : inst)}
                                  className="text-[9px] bg-slate-200/60 hover:bg-indigo-100 px-1.5 py-0.5 rounded-full cursor-pointer flex items-center gap-1 font-semibold text-slate-700 transition"
                                >
                                  {inst}
                                  <X
                                    size={10}
                                    className="text-rose-500 hover:text-rose-700"
                                    onClick={(e) => { e.stopPropagation(); handleRemoveCustomInstruction(inst); }}
                                  />
                                </span>
                              ))}
                              <span
                                onClick={() => {
                                  const val = prompt("Add new custom instruction preset:");
                                  if (val) handleAddCustomInstruction(val);
                                }}
                                className="text-[9px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-full cursor-pointer font-bold border border-indigo-200"
                              >
                                + Add New
                              </span>
                            </div>
                            <textarea
                              placeholder="e.g. Custom notes..."
                              value={row.labNotes}
                              onChange={(e) => handleUpdateLabRow(row._tempId, "labNotes", e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] outline-none focus:border-indigo-600 focus:bg-white shadow-inner font-medium resize-none h-16"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {/* Footer Actions */}
            <div className="flex justify-end gap-2.5 bg-slate-50 px-5 py-4 border-t border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setIsLabOrderModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveLabOrder}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 font-bold text-white shadow-sm cursor-pointer"
              >
                Save &amp; Issue Lab Slip(s)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tooth Arch Selector Modal for LAB SLIP ROWS */}
      {labOrderToothTarget && (
        <div className="relative z-[999]">
          <ToothSelectorModal
            isOpen={Boolean(labOrderToothTarget)}
            onClose={() => setLabOrderToothTarget(null)}
            initialValue={labOrderRows.find(r => r._tempId === labOrderToothTarget)?.toothNo || ""}
            onSelectTeeth={(teethStr) => {
              if (labOrderToothTarget) {
                handleUpdateLabRow(labOrderToothTarget, "toothNo", teethStr);
              }
              setLabOrderToothTarget(null);
            }}
          />
        </div>
      )}

      {/* 6. DYNAMIC STUDIO - TEXT, CROP, SHAPES & ARTISTIC TOOLS */}
      {isShadeMapModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4">
          <div className="w-full max-w-5xl rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3.5 text-xs font-sans max-h-[96vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-100 shadow-2xs">
                  <Palette className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-foreground">
                    HD Shade Map Studio
                  </h3>
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Upload intraoral images, draw contours, add shapes, stamp custom text annotations, and crop.
                  </p>
                </div>
              </div>
              <button onClick={() => setIsShadeMapModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            {/* Drawing Toolbar */}
            <div className="flex items-center justify-between flex-wrap gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTool("select")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${activeTool === "select" ? "bg-slate-800 text-white shadow-xs" : "bg-white text-slate-700 border"
                    }`}
                  title="Select / Move mode"
                >
                  <MousePointer className="size-3.5" />
                  Select
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("pencil")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${activeTool === "pencil" ? "bg-amber-600 text-white shadow-xs" : "bg-white text-slate-700 border"
                    }`}
                  title="Fine drawing pencil"
                >
                  <PenTool className="size-3.5" />
                  Pencil
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("brush")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${activeTool === "brush" ? "bg-amber-700 text-white shadow-xs" : "bg-white text-slate-700 border"
                    }`}
                  title="Translucent shading brush"
                >
                  <Paintbrush className="size-3.5" />
                  Brush
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("eraser")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${activeTool === "eraser" ? "bg-rose-600 text-white shadow-xs" : "bg-white text-slate-700 border"
                    }`}
                  title="Large eraser"
                >
                  <Scissors className="size-3.5" />
                  Eraser
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("text")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${activeTool === "text" ? "bg-indigo-600 text-white shadow-xs" : "bg-white text-slate-700 border"
                    }`}
                  title="Add text annotation"
                >
                  <Type className="size-3.5" />
                  Text
                </button>
                <div className="h-5 w-px bg-slate-300 mx-1" />
                <button
                  type="button"
                  onClick={() => setActiveTool("line")}
                  className={`p-1.5 rounded-lg border cursor-pointer ${activeTool === "line" ? "bg-indigo-50 border-indigo-500 text-indigo-700" : "bg-white text-slate-600"}`}
                  title="Straight Line"
                >
                  <Minus className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("arrow")}
                  className={`p-1.5 rounded-lg border cursor-pointer ${activeTool === "arrow" ? "bg-indigo-50 border-indigo-500 text-indigo-700" : "bg-white text-slate-600"}`}
                  title="Arrow Pointer"
                >
                  <MoveRight className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("curve")}
                  className={`px-2 py-1 rounded-lg border text-xs font-bold cursor-pointer ${activeTool === "curve" ? "bg-indigo-50 border-indigo-500 text-indigo-700" : "bg-white text-slate-600"}`}
                  title="Curve / Arc"
                >
                  Curve
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("rectangle")}
                  className={`p-1.5 rounded-lg border cursor-pointer ${activeTool === "rectangle" ? "bg-indigo-50 border-indigo-500 text-indigo-700" : "bg-white text-slate-600"}`}
                  title="Rectangle"
                >
                  <Maximize2 className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("square")}
                  className={`p-1.5 rounded-lg border cursor-pointer ${activeTool === "square" ? "bg-indigo-50 border-indigo-500 text-indigo-700" : "bg-white text-slate-600"}`}
                  title="Square"
                >
                  <Square className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("oval")}
                  className={`px-2 py-1 rounded-lg border text-xs font-bold cursor-pointer ${activeTool === "oval" ? "bg-indigo-50 border-indigo-500 text-indigo-700" : "bg-white text-slate-600"}`}
                  title="Oval"
                >
                  Oval
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("circle")}
                  className={`p-1.5 rounded-lg border cursor-pointer ${activeTool === "circle" ? "bg-indigo-50 border-indigo-500 text-indigo-700" : "bg-white text-slate-600"}`}
                  title="Circle"
                >
                  <Circle className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("crop")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${activeTool === "crop" ? "bg-blue-600 text-white shadow-xs" : "bg-white text-slate-700 border"
                    }`}
                  title="Crop Area"
                >
                  <Crop className="size-3.5" />
                  Crop
                </button>
                {activeTool === "crop" && cropBox && (
                  <button
                    type="button"
                    onClick={handleApplyCrop}
                    className="px-2 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 cursor-pointer shadow-2xs"
                  >
                    Apply Crop ✓
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {activeTool === "text" && (
                  <input
                    type="text"
                    placeholder="Type text annotation..."
                    value={canvasTextPrompt}
                    onChange={(e) => setCanvasTextPrompt(e.target.value)}
                    className="rounded-lg border border-indigo-300 bg-white px-2 py-1 text-xs font-bold outline-none text-indigo-700 w-44 shadow-2xs"
                  />
                )}
                {activeTool === "brush" && (
                  <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                    <span>Opacity:</span>
                    <input
                      type="range"
                      min={0.1}
                      max={1.0}
                      step={0.1}
                      value={brushOpacity}
                      onChange={(e) => setBrushOpacity(parseFloat(e.target.value))}
                      className="w-16 accent-amber-600"
                    />
                  </div>
                )}
                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                  {["#d97706", "#2563eb", "#dc2626", "#16a34a", "#7c3aed", "#000000"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDrawingColor(c)}
                      className={`size-5 rounded-full border-2 transition-transform ${drawingColor === c && activeTool !== "eraser" ? "scale-115 ring-2 ring-primary ring-offset-1" : ""
                        }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1 pl-2 border-l border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500">Size:</span>
                  {[2, 4, 6].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setPenLineWidth(w)}
                      className={`size-5.5 rounded-md border text-xs font-mono font-bold ${penLineWidth === w ? "bg-slate-800 text-white" : "bg-white"}`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
                <label className="px-2.5 py-1 bg-white border border-indigo-300 hover:bg-indigo-50 rounded-lg text-indigo-700 font-bold flex items-center gap-1 cursor-pointer shadow-2xs text-[11px]">
                  <Upload className="size-3" /> Image
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                <button
                  type="button"
                  onClick={handleCanvasClear}
                  className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-700 font-bold flex items-center gap-1 cursor-pointer shadow-2xs text-[11px]"
                >
                  <RotateCcw className="size-3" /> Clear
                </button>
              </div>
            </div>
            <div className="relative border border-slate-300 rounded-2xl bg-white shadow-inner overflow-hidden flex justify-center py-2 min-h-[420px]">
              <canvas
                ref={canvasRef}
                width={860}
                height={420}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onMouseLeave={handleCanvasMouseUp}
                onTouchStart={handleCanvasMouseDown}
                onTouchMove={handleCanvasMouseMove}
                onTouchEnd={handleCanvasMouseUp}
                className={`relative z-10 bg-transparent w-full max-w-full ${activeTool === "crop"
                  ? "cursor-crosshair"
                  : activeTool === "text"
                    ? "cursor-text"
                    : activeTool === "select"
                      ? "cursor-default"
                      : "cursor-crosshair"
                  }`}
                style={{ touchAction: 'none' }}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Detailed Shade Notes
              </label>
              <input
                type="text"
                placeholder="e.g. High translucency with bluish halo effect..."
                value={shadeNotes}
                onChange={(e) => setShadeNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-amber-500 shadow-2xs text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setIsShadeMapModalOpen(false)}
                className="px-4 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveShadeCanvas}
                className="px-5 py-1.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-xl font-bold text-xs shadow-sm cursor-pointer"
              >
                Save &amp; Attach Shade Map to Docket ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. REFINED WORKDONE FORM MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-7xl rounded-2xl bg-card p-5 sm:p-6 shadow-2xl border border-border min-h-[720px] max-h-[96vh] overflow-y-auto space-y-4 text-xs font-sans flex flex-col">
            {/* Time Machine Banner */}
            {(() => {
              const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
              const activeEp = safeEps.find(e => e?.id === currentEpisodeId);
              const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingRecordId && !currentEpisodeId);
              if (isHistoricalReadOnly) {
                return (
                  <div className="bg-amber-100 border-b border-amber-200 px-4 py-2.5 flex items-center justify-center gap-2 text-amber-900 shadow-inner rounded-t-2xl shrink-0 -mx-6 -mt-6 mb-2">
                    <Clock className="size-4 shrink-0" />
                    <span className="text-[11px] font-extrabold uppercase tracking-wider">
                      Time Machine Mode: You are viewing a historical or closed episode. This record is locked (Read-Only) to prevent overwriting past data.
                    </span>
                  </div>
                );
              }
              return null;
            })()}

            <div className="flex items-center justify-between border-b border-border pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <CheckSquare className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-foreground">
                    {editingRecordId ? "Edit Workdone Entry" : "Add Workdone & Treatment Log"}
                  </h2>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer p-1 rounded-lg hover:bg-slate-100">
                <X className="size-4" />
              </button>
            </div>

            <div className={`flex-1 overflow-y-auto space-y-4 ${(() => {
              const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
              const activeEp = safeEps.find(e => e?.id === currentEpisodeId);
              return activeEp?.status === "Closed" || (editingRecordId && !currentEpisodeId) ? "pointer-events-none opacity-90" : "";
            })()
              }`}>
              {/* Patient Header Card */}
              <div className="rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/5 via-indigo-50/20 to-transparent p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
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
                        const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
                        const patEps = safeEps.filter(ep => String(ep?.patientId) === String(e.target.value));
                        const activeEp = patEps.find(ep => ep.status === "Active") ||
                          (patEps.length > 0 ? [...patEps].sort((a, b) => new Date(b?.startDate || 0).getTime() - new Date(a?.startDate || 0).getTime())[0] : undefined);
                        if (activeEp) {
                          setCurrentEpisodeId(activeEp.id);
                          if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(activeEp.id);
                        } else {
                          setCurrentEpisodeId(null);
                          if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(null);
                        }
                        loadPlannedProceduresForPatient(e.target.value);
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
                  {selectedPatientId && (
                    <div className="mt-2">
                      <label className="block text-[10px] font-bold uppercase text-amber-800 mb-1">Associated Case / Episode</label>
                      <select
                        value={currentEpisodeId || ""}
                        onChange={(e) => {
                          setCurrentEpisodeId(e.target.value);
                          if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(e.target.value);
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

              {/* Protocols Bar */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-indigo-950 flex items-center gap-1.5 uppercase tracking-wider">
                    <Zap className="size-3.5 text-indigo-600" />
                    Chairside Clinical Protocols (1-Click Fill &amp; Endo Setup):
                  </span>
                  <span className="text-[10px] text-indigo-700 font-medium">Autofills procedure, endo checklist, &amp; assigns post-op sheet</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WORKDONE_PROTOCOLS.map((prot) => (
                    <button
                      key={prot.name}
                      type="button"
                      onClick={() => applyWorkdoneProtocol(prot)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-900 font-bold text-xs shadow-2xs transition-all hover:scale-102 cursor-pointer"
                    >
                      <span>⚡ {prot.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Planned Procedures */}
              {plannedProcedures.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-2.5 space-y-1.5 shadow-2xs">
                  <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Planned Procedures for this Patient (Click to populate):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {plannedProcedures.map((proc, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          const targetRowId = workLogRows[0]?.id;
                          if (targetRowId) {
                            handleUpdateRow(targetRowId, "procedureDone", proc);
                          }
                        }}
                        className="rounded-xl border border-blue-200 bg-white hover:bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 transition cursor-pointer shadow-2xs"
                      >
                        + {proc}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Work Log Rows Table */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                    Workdone Operative Entries ({workLogRows.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 px-3 py-1.5 text-xs font-bold shadow-2xs transition-all cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    + Add Row
                  </button>
                </div>
                
                <div className="rounded-2xl border border-slate-200 overflow-visible bg-white shadow-xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                      <tr>
                        <th className="p-2.5 w-10 text-center">#</th>
                        <th className="p-2.5 w-28">Date</th>
                        <th className="p-2.5 w-24">Tooth #</th>
                        <th className="p-2.5">Workdone Description</th>
                        <th className="p-2.5 w-44 text-center">Clinical Operative Suites</th>
                        <th className="p-2.5 w-36">Next Appointment</th>
                        <th className="p-2.5 w-10 text-right"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {workLogRows.map((row, idx) => {
                        const isEndoOpen = openEndoRowId === row.id;
                        const isFileRetOpen = openFileRetrievalRowId === row.id;
                        const isCompDmeOpen = openCompositeDmeRowId === row.id;
                        const isImplantOpen = openImplantRowId === row.id;
                        const activeCustomMod = openCustomModuleId?.rowId === row.id ? customModules.find(m => m.id === openCustomModuleId.moduleId) : null;

                        const impList = row.implants || [];
                        const hasImplantData = impList.some(
                          (imp) =>
                            imp.toothNo ||
                            imp.companyName ||
                            imp.implantSystem ||
                            imp.size ||
                            imp.abutmentType ||
                            imp.prosthesisType ||
                            imp.boneGraft ||
                            imp.membrane ||
                            imp.sutureMaterial ||
                            imp.otherNotes
                        );

                        return (
                          <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="p-2.5 font-mono text-center text-slate-400 font-bold">{idx + 1}</td>
                            <td className="p-2.5">
                              <input
                                type="date"
                                value={row.date}
                                onChange={(e) => handleUpdateRow(row.id, "date", e.target.value)}
                                className="w-28 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold outline-none focus:border-blue-600 shadow-2xs font-mono"
                              />
                            </td>
                            <td className="p-2.5">
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  placeholder="#"
                                  value={row.toothNo || ""}
                                  onChange={(e) => handleUpdateRow(row.id, "toothNo", e.target.value)}
                                  className="w-12 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-center"
                                />
                                <button
                                  type="button"
                                  onClick={() => setWorkdoneToothTarget(row.id)}
                                  title="Arch Selector"
                                  className="p-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer shadow-2xs"
                                >
                                  <Grid className="size-3.5 text-indigo-600" />
                                </button>
                              </div>
                            </td>
                            <td className="p-2.5">
                              <textarea
                                rows={4}
                                placeholder="Access opening done, BMP, irrigation, dressing given, composites placed..."
                                value={row.procedureDone}
                                onChange={(e) => handleUpdateRow(row.id, "procedureDone", e.target.value)}
                                className="w-full min-h-[105px] rounded-xl border border-slate-300 bg-white p-3 text-xs font-medium text-slate-800 outline-none focus:border-blue-600 shadow-2xs resize-y leading-relaxed"
                              />
                            </td>

                            {/* CLINICAL SUITES BUTTON MATRIX */}
                            <td className="p-2.5 relative align-top">
                              <div className="grid grid-cols-2 gap-1.5 w-48">
                                {/* 1. ENDO MASTER SUITE */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenEndoRowId(isEndoOpen ? null : row.id);
                                    setOpenReRctRowId(null);
                                    setOpenFileRetrievalRowId(null);
                                    setOpenCompositeDmeRowId(null);
                                    setOpenCustomModuleId(null);
                                    setOpenImplantRowId(null);
                                  }}
                                  className={`inline-flex items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer shadow-2xs ${isEndoOpen ? "bg-purple-600 text-white border-purple-700 shadow-sm" : "bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100"}`}
                                >
                                  <span className="flex items-center gap-1 truncate">
                                    <Activity className="size-3 text-purple-600" />
                                    Endo
                                  </span>
                                  <ChevronDown className={`size-3 transition-transform ${isEndoOpen ? "rotate-180" : ""}`} />
                                </button>

                                {/* 2. RE-RCT MASTER SUITE */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenReRctRowId(openReRctRowId === row.id ? null : row.id);
                                    setOpenEndoRowId(null);
                                    setOpenFileRetrievalRowId(null);
                                    setOpenCompositeDmeRowId(null);
                                    setOpenCustomModuleId(null);
                                    setOpenImplantRowId(null);
                                  }}
                                  className={`inline-flex items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer shadow-2xs ${openReRctRowId === row.id ? "bg-indigo-600 text-white border-indigo-700 shadow-sm" : "bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100"}`}
                                >
                                  <span className="flex items-center gap-1 truncate">
                                    <RotateCcw className="size-3 text-indigo-600" />
                                    Re-RCT
                                  </span>
                                  <ChevronDown className={`size-3 transition-transform ${openReRctRowId === row.id ? "rotate-180" : ""}`} />
                                </button>

                                {/* 3. FILE RETRIEVAL SUITE */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenFileRetrievalRowId(isFileRetOpen ? null : row.id);
                                    setOpenEndoRowId(null);
                                    setOpenReRctRowId(null);
                                    setOpenCompositeDmeRowId(null);
                                    setOpenCustomModuleId(null);
                                    setOpenImplantRowId(null);
                                  }}
                                  className={`inline-flex items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer shadow-2xs ${isFileRetOpen ? "bg-rose-600 text-white border-rose-700 shadow-sm" : "bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100"}`}
                                >
                                  <span className="flex items-center gap-1 truncate">
                                    <Scissors className="size-3 text-rose-600" />
                                    File Ret.
                                  </span>
                                  <ChevronDown className={`size-3 transition-transform ${isFileRetOpen ? "rotate-180" : ""}`} />
                                </button>

                                {/* 4. COMPOSITE & DME SUITE */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenCompositeDmeRowId(isCompDmeOpen ? null : row.id);
                                    setOpenEndoRowId(null);
                                    setOpenReRctRowId(null);
                                    setOpenFileRetrievalRowId(null);
                                    setOpenCustomModuleId(null);
                                    setOpenImplantRowId(null);
                                  }}
                                  className={`inline-flex items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer shadow-2xs ${isCompDmeOpen ? "bg-amber-600 text-white border-amber-700 shadow-sm" : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"}`}
                                >
                                  <span className="flex items-center gap-1 truncate">
                                    <Sparkles className="size-3 text-amber-600" />
                                    Composite
                                  </span>
                                  <ChevronDown className={`size-3 transition-transform ${isCompDmeOpen ? "rotate-180" : ""}`} />
                                </button>

                                {/* 5. IMPLANT SUITE */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenImplantRowId(isImplantOpen ? null : row.id);
                                    setOpenEndoRowId(null);
                                    setOpenReRctRowId(null);
                                    setOpenFileRetrievalRowId(null);
                                    setOpenCompositeDmeRowId(null);
                                    setOpenCustomModuleId(null);
                                  }}
                                  className={`col-span-2 inline-flex items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition cursor-pointer shadow-2xs ${hasImplantData ? "bg-sky-50 text-sky-800 border-sky-300 font-extrabold" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}
                                >
                                  <span className="flex items-center gap-1 truncate">
                                    <Wrench className="size-3 text-sky-600" />
                                    {hasImplantData ? `Implant (${impList.length} Sites)` : "Implant Protocol"}
                                  </span>
                                  <ChevronDown className={`size-3 transition-transform ${isImplantOpen ? "rotate-180" : ""}`} />
                                </button>
                              </div>

                              {/* DYNAMIC CUSTOM MODULES ROW */}
                              <div className="flex flex-wrap gap-1 mt-1.5 w-48">
                                {customModules.map(mod => (
                                  <button
                                    key={mod.id}
                                    type="button"
                                    onClick={() => {
                                      if (openCustomModuleId?.rowId === row.id && openCustomModuleId.moduleId === mod.id) {
                                        setOpenCustomModuleId(null);
                                      } else {
                                        setOpenCustomModuleId({ rowId: row.id, moduleId: mod.id });
                                        setOpenEndoRowId(null);
                                        setOpenReRctRowId(null);
                                        setOpenFileRetrievalRowId(null);
                                        setOpenCompositeDmeRowId(null);
                                        setOpenImplantRowId(null);
                                      }
                                    }}
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition shadow-2xs cursor-pointer flex items-center gap-1 ${openCustomModuleId?.rowId === row.id && openCustomModuleId.moduleId === mod.id ? "bg-teal-700 text-white" : mod.badgeColor}`}
                                  >
                                    <BookmarkPlus className="size-2.5" />
                                    <span className="truncate max-w-[65px]">{mod.name}</span>
                                  </button>
                                ))}

                                <button
                                  type="button"
                                  onClick={() => setIsCreatingNewModule(true)}
                                  className="px-2 py-0.5 rounded-lg text-[10px] font-bold border border-dashed border-indigo-300 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-100 flex items-center gap-1 cursor-pointer"
                                  title="Create a new custom clinical suite"
                                >
                                  <Plus className="size-2.5" />
                                  <span>+ Custom</span>
                                </button>
                              </div>

                              {/* ---------------------------------------------------- */}
                              {/* 1. ENDO MASTER SUITE POPUP (COMPLETE SEGMENTS)       */}
                              {/* ---------------------------------------------------- */}
                              {isEndoOpen && (
                                <div className="absolute right-0 top-full z-[80] mt-1.5 w-[540px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-purple-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                  <div className="flex items-center justify-between border-b border-purple-100 pb-2">
                                    <div className="flex items-center gap-2">
                                      <Activity className="size-4 text-purple-600" />
                                      <span className="font-extrabold text-xs text-purple-950 uppercase tracking-wider">
                                        Endodontic Operative Suite (Row #{idx + 1})
                                      </span>
                                    </div>
                                    <button type="button" onClick={() => setOpenEndoRowId(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                      <X className="size-4" />
                                    </button>
                                  </div>

                                  <div className="space-y-3 text-xs">
                                    {/* 1. Local Anesthesia */}
                                    <div className="bg-purple-50/50 p-2.5 rounded-xl border border-purple-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-purple-900 uppercase block">1. Local Anesthesia &amp; Mode:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {ENDO_LA_DRUGS.map(d => {
                                          const isSel = (row.procedureDone || "").includes(d);
                                          return (
                                            <button
                                              key={d}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, `LA: ${d}`)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer shadow-2xs transition ${isSel ? "bg-purple-700 text-white border-purple-800 ring-2 ring-purple-300" : "bg-white border-purple-200 text-purple-900 hover:bg-purple-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{d}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <div className="flex flex-wrap gap-1 pt-1">
                                        {ENDO_LA_MODES.map(m => {
                                          const isSel = (row.procedureDone || "").includes(m);
                                          return (
                                            <button
                                              key={m}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, `LA Mode: ${m}`)}
                                              className={`px-2 py-0.5 rounded-md border font-semibold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-600 text-white border-purple-700 ring-1 ring-purple-300" : "bg-white border-slate-200 text-slate-700 hover:bg-purple-50"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{m}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* 2. Rubber Dam Isolation */}
                                    <div className="bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-emerald-950 uppercase block">2. Isolation &amp; Pre-Endo Build-up:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {ENDO_RUBBER_DAM.map(rd => {
                                          const isSel = (row.procedureDone || "").includes(rd);
                                          return (
                                            <button
                                              key={rd}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, rd)}
                                              className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] cursor-pointer shadow-2xs transition ${isSel ? "bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300" : "bg-white border-emerald-200 text-emerald-900 hover:bg-emerald-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{rd}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* 3. Access Opening & Magnification */}
                                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-slate-700 uppercase block">3. Access Opening &amp; Magnification:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {ENDO_MAGNIFICATIONS.map(mag => {
                                          const isSel = (row.procedureDone || "").includes(mag);
                                          return (
                                            <button
                                              key={mag}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, `Conservative access opening done under ${mag}`)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-300 text-slate-800 hover:bg-indigo-50"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{mag}
                                            </button>
                                          );
                                        })}
                                        {(() => {
                                          const text = "Pulp chamber calcification removed with ultrasonics";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-amber-600 text-white border-amber-700 ring-2 ring-amber-300" : "bg-white border-amber-300 text-amber-800 hover:bg-amber-50"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}Ultrasonic Calcification Removal
                                            </button>
                                          );
                                        })()}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1 pt-1">
                                        <span className="text-[10px] font-bold text-slate-400">Canals Located:</span>
                                        {ENDO_CANALS_NUMBERS.map(cn => {
                                          const isSel = (row.procedureDone || "").includes(cn);
                                          return (
                                            <button
                                              key={cn}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, `${cn} located and negotiated`)}
                                              className={`px-2 py-0.5 rounded-md font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-700 text-white ring-1 ring-purple-300" : "bg-purple-100 text-purple-900 hover:bg-purple-200"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{cn}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* 4. Working Length Determination */}
                                    <div className="bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100 space-y-2">
                                      <span className="text-[10px] font-extrabold text-indigo-950 uppercase block">4. Working Length Determination (Direct Inline mm):</span>
                                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                                        {ENDO_CANAL_NAMES.map(c => {
                                          const match = (row.procedureDone || "").match(new RegExp(`WL ${c}:\\s*([0-9.]+)\\s*mm`));
                                          const currentVal = match ? match[1] : "";
                                          const isSet = Boolean(currentVal);
                                          return (
                                            <div key={c} className={`flex items-center gap-1 rounded-lg border p-1 bg-white ${isSet ? "border-indigo-500 ring-1 ring-indigo-300 bg-indigo-50/30" : "border-slate-200"}`}>
                                              <span className="font-bold text-[10px] text-indigo-900 w-8 text-center">{c}</span>
                                              <input
                                                type="number"
                                                step="0.5"
                                                placeholder="mm"
                                                value={currentVal}
                                                onChange={(e) => {
                                                  const val = e.target.value.trim();
                                                  const lines = (row.procedureDone || "").split("\n").filter(l => !l.includes(`WL ${c}:`));
                                                  if (val) {
                                                    lines.push(`• WL ${c}: ${val}mm`);
                                                  }
                                                  handleUpdateRow(row.id, "procedureDone", lines.join("\n"));
                                                }}
                                                className="w-12 rounded border border-slate-300 px-1 py-0.5 text-xs font-mono font-bold text-slate-800 outline-none focus:border-indigo-600 bg-white"
                                              />
                                            </div>
                                          );
                                        })}
                                      </div>
                                      <div className="flex flex-wrap gap-1 pt-1 border-t border-indigo-100">
                                        <span className="text-[10px] font-bold text-slate-400 mr-1">Ref Point:</span>
                                        {ENDO_REF_POINTS.map(rf => {
                                          const isSel = (row.procedureDone || "").includes(rf);
                                          return (
                                            <button
                                              key={rf}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, `Ref: ${rf}`)}
                                              className={`px-1.5 py-0.5 rounded border text-[9px] cursor-pointer transition ${isSel ? "bg-slate-700 text-white border-slate-800" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{rf}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* 5. BMP & Glide Path */}
                                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-slate-700 uppercase block">5. Chemo-Mechanical BMP:</span>
                                      <div className="flex flex-wrap gap-1 mb-1">
                                        {ENDO_GLIDE_PATH.map(gp => {
                                          const isSel = (row.procedureDone || "").includes(gp);
                                          return (
                                            <button
                                              key={gp}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, gp)}
                                              className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer transition ${isSel ? "bg-amber-600 text-white border-amber-700 ring-2 ring-amber-300" : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{gp}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-1">
                                          <span className="text-[10px] font-bold text-slate-500 w-12">4% Taper:</span>
                                          {ENDO_FILES_4.map(f => {
                                            const isSel = (row.procedureDone || "").includes(`Prep to file ${f}`);
                                            return (
                                              <button
                                                key={f}
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, `Prep to file ${f}`)}
                                                className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-bold cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900" : "bg-white border-slate-200 text-slate-800 hover:bg-slate-100"}`}
                                              >
                                                {f}
                                              </button>
                                            );
                                          })}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1">
                                          <span className="text-[10px] font-bold text-slate-500 w-12">6% Taper:</span>
                                          {ENDO_FILES_6.map(f => {
                                            const isSel = (row.procedureDone || "").includes(`Prep to file ${f}`);
                                            return (
                                              <button
                                                key={f}
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, `Prep to file ${f}`)}
                                                className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-bold cursor-pointer transition ${isSel ? "bg-indigo-700 text-white border-indigo-800" : "bg-white border-slate-200 text-indigo-700 hover:bg-indigo-50"}`}
                                              >
                                                {f}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    </div>

                                    {/* 6. Irrigation Protocol */}
                                    <div className="bg-blue-50/50 p-2.5 rounded-xl border border-blue-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-blue-950 uppercase block">6. Irrigation Protocol:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {[
                                          "5% Sod. Hypochlorite (5ml/canal)",
                                          "17% Liquid EDTA Solution (1ml/canal)",
                                          "Saline irrigation per canal",
                                          "Intra-canal heating (3 cycles) with sonic activation 1min/canal",
                                          "Discharge / Exudate noted from canal"
                                        ].map(ir => {
                                          const isSel = (row.procedureDone || "").includes(ir);
                                          return (
                                            <button
                                              key={ir}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, ir)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-blue-200 text-blue-800 hover:bg-blue-50"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{ir}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* 7. Interim & Temporary Dressing (NEW PLACEMENT) */}
                                    <div className="bg-teal-50/50 p-2.5 rounded-xl border border-teal-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-teal-950 uppercase block">7. Intracanal / Temporary Dressing:</span>
                                      <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-1">
                                          <span className="text-[10px] font-bold text-teal-900 mr-1">Interim Dressing:</span>
                                          {["7 days", "15 days", "1 month"].map(period => {
                                            const phrase = `Interim Dressing: Aqueous Calcium Hydroxide Dressing given. Recalled after ${period}.`;
                                            const isSel = (row.procedureDone || "").includes(phrase);
                                            return (
                                              <button
                                                key={period}
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, phrase)}
                                                className={`px-2 py-0.5 rounded border text-[10px] font-bold transition cursor-pointer ${isSel ? "bg-teal-700 text-white border-teal-800 ring-2 ring-teal-300" : "bg-white border-teal-300 text-teal-900 hover:bg-teal-100"}`}
                                              >
                                                {isSel ? "✓ " : "+ "}Aqueous Ca(OH)2 ({period})
                                              </button>
                                            );
                                          })}
                                        </div>
                                        <div className="pt-0.5">
                                          {(() => {
                                            const phrase = "Temporary Dressing: Orifices covered with sterile Teflon and Resin-reinforced ZnOE dressing placed.";
                                            const isSel = (row.procedureDone || "").includes(phrase);
                                            return (
                                              <button
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, phrase)}
                                                className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition cursor-pointer ${isSel ? "bg-teal-700 text-white border-teal-800 ring-2 ring-teal-300" : "bg-white border-teal-300 text-teal-900 hover:bg-teal-100"}`}
                                              >
                                                {isSel ? "✓ " : "+ "}Temporary Dressing: Sterile Teflon + Resin-reinforced ZnOE
                                              </button>
                                            );
                                          })()}
                                        </div>
                                      </div>
                                    </div>

                                    {/* 8. Obturation & Sealer */}
                                    <div className="bg-purple-50/50 p-2.5 rounded-xl border border-purple-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-purple-950 uppercase block">8. Obturation &amp; Sealer:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {(() => {
                                          const text = "Pulp chamber thoroughly cleaned with Iso-Propyl Alcohol (IPA) to clear sealer remnants";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer shadow-2xs transition ${isSel ? "bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}1. IPA Chamber Clean
                                            </button>
                                          );
                                        })()}
                                        {(() => {
                                          const text = "Canals dried with sterile paper points";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}Dry Paper Points
                                            </button>
                                          );
                                        })()}
                                        {(() => {
                                          const text = "Obturation with single cone GP with Downpack & Backfill";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-800 text-white border-purple-900 ring-2 ring-purple-300" : "bg-white border-purple-300 text-purple-900 hover:bg-purple-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}Single Cone GP (Downpack &amp; Backfill)
                                            </button>
                                          );
                                        })()}
                                        {(() => {
                                          const text = "MTA Putty Obturation / Root-end Barrier placed";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-800 text-white border-purple-900 ring-2 ring-purple-300" : "bg-white border-purple-300 text-purple-900 hover:bg-purple-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}MTA Putty
                                            </button>
                                          );
                                        })()}
                                        {ENDO_SEALERS.map(s => {
                                          const isSel = (row.procedureDone || "").includes(s);
                                          return (
                                            <button
                                              key={s}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, `Obturation with ${s}`)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-700 text-white border-purple-800 ring-2 ring-purple-300" : "bg-white border-purple-200 text-purple-800 hover:bg-purple-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{s}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* 9. Post-Endo Restoration & DME */}
                                    <div className="bg-amber-50/50 p-2.5 rounded-xl border border-amber-200 space-y-2">
                                      <span className="text-[10px] font-extrabold text-amber-950 uppercase block">9. Post-Endo Restoration &amp; DME:</span>
                                      <div className="space-y-1.5">
                                        <div className="flex flex-wrap gap-1">
                                          {["RF Cautery Gingivectomy", "AlCl3 Hemostatic Liquid for DME"].map(t => {
                                            const isSel = (row.procedureDone || "").includes(t);
                                            return (
                                              <button
                                                key={t}
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, t)}
                                                className={`px-2 py-0.5 rounded border text-[10px] font-medium transition cursor-pointer ${isSel ? "bg-amber-700 text-white border-amber-800 ring-1 ring-amber-300" : "bg-white border-amber-200 text-amber-900 hover:bg-amber-100"}`}
                                              >
                                                {isSel ? "✓ " : "+ "}{t}
                                              </button>
                                            );
                                          })}
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                          {[
                                            "Sectional Band + Anatomic Wedge + Teflon",
                                            "Customised SS band with Tofflemire Retainer",
                                            "Palodent V3 Ring adapted"
                                          ].map(t => {
                                            const isSel = (row.procedureDone || "").includes(t);
                                            return (
                                              <button
                                                key={t}
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, `Matrixing: ${t}`)}
                                                className={`px-2 py-0.5 rounded border text-[10px] font-medium transition cursor-pointer ${isSel ? "bg-amber-700 text-white border-amber-800 ring-1 ring-amber-300" : "bg-white border-amber-200 text-amber-900 hover:bg-amber-100"}`}
                                              >
                                                {isSel ? "✓ " : "+ "}{t}
                                              </button>
                                            );
                                          })}
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                          {[
                                            "Purple Flow on Floor",
                                            "3M Z350 XT Flow",
                                            "GC EverX Flow",
                                            "Shofu Bulkfill",
                                            "3M Z350 XT A2B"
                                          ].map(t => {
                                            const isSel = (row.procedureDone || "").includes(t);
                                            return (
                                              <button
                                                key={t}
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, `Composite: ${t}`)}
                                                className={`px-2 py-0.5 rounded border text-[10px] font-medium transition cursor-pointer ${isSel ? "bg-amber-700 text-white border-amber-800 ring-1 ring-amber-300" : "bg-white border-amber-200 text-amber-900 hover:bg-amber-100"}`}
                                              >
                                                {isSel ? "✓ " : "+ "}{t}
                                              </button>
                                            );
                                          })}
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                          {[
                                            "High Points Checked & Relieved",
                                            "Post-operative instructions Delivered",
                                            "Recalled after 3-4 days for Crown/Onlay Prep"
                                          ].map(t => {
                                            const isSel = (row.procedureDone || "").includes(t);
                                            return (
                                              <button
                                                key={t}
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, t)}
                                                className={`px-2 py-0.5 rounded border text-[10px] font-medium transition cursor-pointer ${isSel ? "bg-slate-800 text-white border-slate-900 ring-1 ring-slate-400" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"}`}
                                              >
                                                {isSel ? "✓ " : "+ "}{t}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex justify-end pt-2 border-t border-purple-100">
                                    <button
                                      type="button"
                                      onClick={() => setOpenEndoRowId(null)}
                                      className="rounded-xl bg-purple-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-purple-700 cursor-pointer shadow-xs"
                                    >
                                      Done / Close
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* ---------------------------------------------------- */}
                              {/* 2. RE-RCT MASTER SUITE POPUP                         */}
                              {/* ---------------------------------------------------- */}
                              {openReRctRowId === row.id && (
                                <div className="absolute right-0 top-full z-[80] mt-1.5 w-[540px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-indigo-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                  <div className="flex items-center justify-between border-b border-indigo-100 pb-2">
                                    <div className="flex items-center gap-2">
                                      <RotateCcw className="size-4 text-indigo-600" />
                                      <span className="font-extrabold text-xs text-indigo-950 uppercase tracking-wider">
                                        Re-Treatment (Re-RCT) Operative Suite (Row #{idx + 1})
                                      </span>
                                    </div>
                                    <button type="button" onClick={() => setOpenReRctRowId(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                      <X className="size-4" />
                                    </button>
                                  </div>

                                  <div className="space-y-3 text-xs">
                                    <div className="bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-indigo-950 uppercase block">1. Access &amp; De-obturation:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {RERCT_DEOBTURATION.map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-indigo-700 text-white border-indigo-800 ring-2 ring-indigo-300" : "bg-white border-indigo-200 text-indigo-900 hover:bg-indigo-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    <div className="bg-blue-50/50 p-2.5 rounded-xl border border-blue-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-blue-950 uppercase block">2. Irrigation &amp; Debris Clearance:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {RERCT_IRRIGATION.map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-blue-200 text-blue-900 hover:bg-blue-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-slate-700 uppercase block">3. Staging &amp; Re-Preparation:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {RERCT_STAGING.map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-200 text-slate-800 hover:bg-slate-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* 4. Interim & Temporary Dressing in Re-RCT */}
                                    <div className="bg-teal-50/50 p-2.5 rounded-xl border border-teal-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-teal-950 uppercase block">4. Intracanal / Temporary Dressing:</span>
                                      <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-1">
                                          <span className="text-[10px] font-bold text-teal-900 mr-1">Interim Dressing:</span>
                                          {["7 days", "15 days", "1 month"].map(period => {
                                            const phrase = `Interim Dressing: Aqueous Calcium Hydroxide Dressing given. Recalled after ${period}.`;
                                            const isSel = (row.procedureDone || "").includes(phrase);
                                            return (
                                              <button
                                                key={period}
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, phrase)}
                                                className={`px-2 py-0.5 rounded border text-[10px] font-bold transition cursor-pointer ${isSel ? "bg-teal-700 text-white border-teal-800 ring-2 ring-teal-300" : "bg-white border-teal-300 text-teal-900 hover:bg-teal-100"}`}
                                              >
                                                {isSel ? "✓ " : "+ "}Ca(OH)2 ({period})
                                              </button>
                                            );
                                          })}
                                        </div>
                                        <div className="pt-0.5">
                                          {(() => {
                                            const phrase = "Temporary Dressing: Orifices covered with sterile Teflon and Resin-reinforced ZnOE dressing placed.";
                                            const isSel = (row.procedureDone || "").includes(phrase);
                                            return (
                                              <button
                                                type="button"
                                                onClick={() => handleToggleDescriptionNote(row.id, phrase)}
                                                className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition cursor-pointer ${isSel ? "bg-teal-700 text-white border-teal-800 ring-2 ring-teal-300" : "bg-white border-teal-300 text-teal-900 hover:bg-teal-100"}`}
                                              >
                                                {isSel ? "✓ " : "+ "}Temporary Dressing: Sterile Teflon + Resin-reinforced ZnOE
                                              </button>
                                            );
                                          })()}
                                        </div>
                                      </div>
                                    </div>

                                    {/* 5. Obturation & Sealer Options in Re-RCT */}
                                    <div className="bg-purple-50/50 p-2.5 rounded-xl border border-purple-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-purple-950 uppercase block">5. Obturation &amp; Sealer:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {(() => {
                                          const text = "Pulp chamber thoroughly cleaned with Iso-Propyl Alcohol (IPA) to clear sealer remnants";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer shadow-2xs transition ${isSel ? "bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}IPA Chamber Clean
                                            </button>
                                          );
                                        })()}
                                        {(() => {
                                          const text = "Canals dried with sterile paper points";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}Dry Paper Points
                                            </button>
                                          );
                                        })()}
                                        {(() => {
                                          const text = "Obturation with single cone GP with Downpack & Backfill";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              key="re_downpack"
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-800 text-white border-purple-900 ring-2 ring-purple-300" : "bg-white border-purple-300 text-purple-900 hover:bg-purple-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}Single Cone GP (Downpack &amp; Backfill)
                                            </button>
                                          );
                                        })()}
                                        {(() => {
                                          const text = "MTA Putty Obturation / Root-end Barrier placed";
                                          const isSel = (row.procedureDone || "").includes(text);
                                          return (
                                            <button
                                              key="re_mta"
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, text)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-800 text-white border-purple-900 ring-2 ring-purple-300" : "bg-white border-purple-300 text-purple-900 hover:bg-purple-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}MTA Putty
                                            </button>
                                          );
                                        })()}
                                        {ENDO_SEALERS.map(s => {
                                          const isSel = (row.procedureDone || "").includes(s);
                                          return (
                                            <button
                                              key={s}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, `Obturation with ${s}`)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-700 text-white border-purple-800 ring-2 ring-purple-300" : "bg-white border-purple-200 text-purple-800 hover:bg-purple-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{s}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* Smart Switcher: Closes Re-RCT and elevates Endo Suite */}
                                    <div className="pt-2 border-t border-indigo-100 flex items-center justify-between">
                                      <span className="text-[10px] font-bold text-slate-500">Need full canal prep &amp; instrumentation?</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenReRctRowId(null);
                                          setOpenEndoRowId(row.id);
                                        }}
                                        className="px-3 py-1 bg-purple-600 text-white rounded-lg font-bold text-[10px] hover:bg-purple-700 shadow-sm cursor-pointer"
                                      >
                                        Open Full Endo Suite →
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex justify-end pt-1 border-t border-indigo-100">
                                    <button
                                      type="button"
                                      onClick={() => setOpenReRctRowId(null)}
                                      className="rounded-xl bg-indigo-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer shadow-xs"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* ---------------------------------------------------- */}
                              {/* 3. BROKEN FILE RETRIEVAL SUITE (WITH ENDO SWITCHER)  */}
                              {/* ---------------------------------------------------- */}
                              {isFileRetOpen && (
                                <div className="absolute right-0 top-full z-[80] mt-1.5 w-[520px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-rose-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                  <div className="flex items-center justify-between border-b border-rose-100 pb-2">
                                    <div className="flex items-center gap-2">
                                      <Scissors className="size-4 text-rose-600" />
                                      <span className="font-extrabold text-xs text-rose-950 uppercase tracking-wider">
                                        Broken File Retrieval Suite (Row #{idx + 1})
                                      </span>
                                    </div>
                                    <button type="button" onClick={() => setOpenFileRetrievalRowId(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                      <X className="size-4" />
                                    </button>
                                  </div>

                                  <div className="space-y-3 text-xs">
                                    <div className="bg-rose-50/50 p-2.5 rounded-xl border border-rose-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-rose-900 uppercase block">1. Coronal Access &amp; Staging:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {[
                                          "Old Crown / Restoration Removed",
                                          "GP Removed w/ H-Files / Rotary (w/ Solvent)",
                                          "GP Removed (Without Solvent)",
                                          "Canal coronal enlargement done",
                                          "Modified GG Drills used to expose head of broken file"
                                        ].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-rose-700 text-white border-rose-800 ring-2 ring-rose-300" : "bg-white border-rose-200 text-rose-900 hover:bg-rose-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    <div className="bg-blue-50/50 p-2.5 rounded-xl border border-blue-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-blue-900 uppercase block">2. Irrigation &amp; Debris Clearance:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {[
                                          "5% NaOCl + 17% EDTA + Saline Irrigation to clear debris",
                                          "Discharge / Debris flushed out"
                                        ].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-blue-200 text-blue-900 hover:bg-blue-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    <div className="bg-amber-50/50 p-2.5 rounded-xl border border-amber-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-amber-950 uppercase block">3. Ultrasonic Loosening &amp; Retrieval:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {[
                                          "Attempted to bypass broken file with manual #08 & #10 K-files",
                                          "Ultrasonic tips used under DOM to loosen broken file segment",
                                          "Broken file retrieval device (Loop / Extractor) engaged on exposed tip",
                                          "Broken file successfully retrieved from canal",
                                          "Confirmed with IOPA Radiograph",
                                          "Routine Chemo-Mechanical Prep & Hermetic Obturation followed"
                                        ].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-amber-700 text-white border-amber-800 ring-2 ring-amber-300" : "bg-white border-amber-300 text-amber-900 hover:bg-amber-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* Smart Switcher: Open Full Endo Suite after Retrieval */}
                                    <div className="pt-2 border-t border-rose-100 flex items-center justify-between">
                                      <span className="text-[10px] font-bold text-slate-500">File retrieved? Proceed to complete RCT:</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenFileRetrievalRowId(null);
                                          setOpenEndoRowId(row.id);
                                        }}
                                        className="px-3 py-1 bg-purple-600 text-white rounded-lg font-bold text-[10px] hover:bg-purple-700 shadow-sm cursor-pointer"
                                      >
                                        Open Full Endo Suite →
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex justify-end pt-2 border-t border-rose-100">
                                    <button
                                      type="button"
                                      onClick={() => setOpenFileRetrievalRowId(null)}
                                      className="rounded-xl bg-rose-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer shadow-xs"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* ---------------------------------------------------- */}
                              {/* 4. COMPOSITE & DME SUITE (ARRANGED LIKE ENDO)        */}
                              {/* ---------------------------------------------------- */}
                              {isCompDmeOpen && (
                                <div className="absolute right-0 top-full z-[80] mt-1.5 w-[520px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                  <div className="flex items-center justify-between border-b border-amber-100 pb-2">
                                    <div className="flex items-center gap-2">
                                      <Sparkles className="size-4 text-amber-600" />
                                      <span className="font-extrabold text-xs text-amber-950 uppercase tracking-wider">
                                        Direct Composite &amp; DME Suite (Row #{idx + 1})
                                      </span>
                                    </div>
                                    <button type="button" onClick={() => setOpenCompositeDmeRowId(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                      <X className="size-4" />
                                    </button>
                                  </div>

                                  <div className="space-y-3 text-xs">
                                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-slate-700 uppercase block">1. Excavation &amp; Disinfection:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {[
                                          "Caries excavated under DOM magnification",
                                          "Caries excavated under 3x Loupes magnification",
                                          "Deep caries excavated with sharp spoon excavator",
                                          "Cavity disinfected with 2% CHX solution",
                                          "Pulp Capping with TheraCal LC",
                                          "Pulp Capping with MTA"
                                        ].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-300 text-slate-800 hover:bg-slate-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    <div className="bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-emerald-950 uppercase block">2. Isolation &amp; DME Hemostasis:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {[
                                          "Strict Rubber Dam Isolation applied",
                                          "RF Cautery Gingivectomy for DME",
                                          "AlCl3 Hemostatic Liquid Applied"
                                        ].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300" : "bg-white border-emerald-200 text-emerald-900 hover:bg-emerald-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    <div className="bg-amber-50/50 p-2.5 rounded-xl border border-amber-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-amber-950 uppercase block">3. Matrixing &amp; Stratification:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {[
                                          "Sectional Matrix Band + Anatomic Wedge + Teflon",
                                          "Tofflemire + Custom SS Band",
                                          "Palodent V3 Ring adapted",
                                          "Purple Flow on Floor",
                                          "3M Z350 XT Flow",
                                          "GC EverX Flow",
                                          "Shofu Bulkfill",
                                          "3M Z350 XT A2B"
                                        ].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-amber-700 text-white border-amber-800 ring-2 ring-amber-300" : "bg-white border-amber-200 text-amber-900 hover:bg-amber-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                                      <span className="text-[10px] font-extrabold text-slate-700 uppercase block">4. Occlusal Finishing:</span>
                                      <div className="flex flex-wrap gap-1">
                                        {[
                                          "High points checked with 40-micron articulating paper & relieved",
                                          "Finishing and polishing completed",
                                          "Post-operative instructions delivered"
                                        ].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              onClick={() => handleToggleDescriptionNote(row.id, t)}
                                              className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-300 text-slate-800 hover:bg-slate-100"}`}
                                            >
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex justify-end pt-2 border-t border-amber-100">
                                    <button
                                      type="button"
                                      onClick={() => setOpenCompositeDmeRowId(null)}
                                      className="rounded-xl bg-amber-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer shadow-xs"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* ---------------------------------------------------- */}
                              {/* 5. DYNAMIC USER-DEFINED CUSTOM MODULE POPUP        */}
                              {/* ---------------------------------------------------- */}
                              {activeCustomMod && (
                                <div className="absolute right-0 top-full z-[80] mt-1.5 w-[500px] max-h-[82vh] overflow-y-auto rounded-2xl border-2 border-teal-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                  <div className="flex items-center justify-between border-b border-teal-100 pb-2">
                                    <div className="flex items-center gap-2">
                                      <BookmarkPlus className="size-4 text-teal-600" />
                                      <span className="font-extrabold text-xs text-teal-950 uppercase tracking-wider">
                                        {activeCustomMod.name} Suite (Row #{idx + 1})
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteCustomModule(activeCustomMod.id)}
                                        className="text-slate-400 hover:text-rose-600 text-xs font-semibold p-1"
                                        title="Delete this entire module"
                                      >
                                        Delete Module
                                      </button>
                                      <button type="button" onClick={() => setOpenCustomModuleId(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                        <X className="size-4" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                                    {activeCustomMod.steps.map((step, sIdx) => {
                                      const isSelected = (row.procedureDone || "").includes(step);
                                      return (
                                        <div
                                          key={sIdx}
                                          className={`flex items-center justify-between gap-2 p-2 rounded-xl border transition-all text-xs ${isSelected ? "bg-teal-50 border-teal-400 shadow-2xs ring-1 ring-teal-300" : "bg-white border-slate-200 hover:border-teal-200"}`}
                                        >
                                          <button
                                            type="button"
                                            onClick={() => handleToggleDescriptionNote(row.id, step)}
                                            className="flex-1 text-left font-medium text-slate-800 cursor-pointer leading-tight flex items-center gap-2"
                                          >
                                            <span className={`size-4 rounded-md border flex items-center justify-center text-[10px] font-black shrink-0 ${isSelected ? "bg-teal-600 text-white border-teal-600" : "bg-white border-slate-300"}`}>
                                              {isSelected ? "✓" : "+"}
                                            </span>
                                            <span>{step}</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteStepFromCustomModule(activeCustomMod.id, sIdx)}
                                            className="text-slate-300 hover:text-rose-600 p-1 cursor-pointer shrink-0"
                                            title="Delete step"
                                          >
                                            <Trash2 className="size-3" />
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  <div className="flex items-center gap-1.5 pt-2 border-t border-teal-100">
                                    <input
                                      type="text"
                                      placeholder={`+ Add step to ${activeCustomMod.name}...`}
                                      id="newCustomStepInput"
                                      className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs outline-none focus:border-teal-500"
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          const val = (e.target as HTMLInputElement).value.trim();
                                          if (val) {
                                            handleAddStepToCustomModule(activeCustomMod.id, val);
                                            (e.target as HTMLInputElement).value = "";
                                          }
                                        }
                                      }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const el = document.getElementById("newCustomStepInput") as HTMLInputElement;
                                        if (el && el.value.trim()) {
                                          handleAddStepToCustomModule(activeCustomMod.id, el.value.trim());
                                          el.value = "";
                                        }
                                      }}
                                      className="px-3 py-1 bg-teal-600 text-white rounded-xl text-xs font-bold hover:bg-teal-700 cursor-pointer"
                                    >
                                      Add
                                    </button>
                                  </div>

                                  <div className="flex justify-end pt-1">
                                    <button
                                      type="button"
                                      onClick={() => setOpenCustomModuleId(null)}
                                      className="rounded-xl bg-teal-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer shadow-xs"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* 6. IMPLANT DROPDOWN */}
                              {isImplantOpen && (
                                <div className="absolute right-0 top-full z-[80] mt-1.5 w-[600px] max-h-[85vh] overflow-y-auto rounded-2xl border border-sky-300 bg-white p-4.5 shadow-2xl space-y-4 text-left">
                                  <div className="flex items-center justify-between border-b border-sky-100 pb-2.5">
                                    <div className="flex items-center gap-2">
                                      <span className="font-extrabold text-sm text-sky-900 flex items-center gap-1.5">
                                        <Wrench className="size-4 text-sky-600" />
                                        Implant Clinical Specifications
                                      </span>
                                      <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full">
                                        {impList.length} Site(s)
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handleAddImplantSubEntry(row.id)}
                                        className="inline-flex items-center gap-1 rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer shadow-2xs"
                                      >
                                        <Plus className="size-3.5" />
                                        Add Site
                                      </button>
                                      <button onClick={() => setOpenImplantRowId(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                        <X className="size-4" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="space-y-4">
                                    {impList.map((impSub, subIdx) => {
                                      const allCompanies = Array.from(new Set(implantLibraries.map(l => l.companyName).filter(Boolean)));
                                      const sysList = Array.from(new Set(implantLibraries.filter(l => l.companyName === impSub.companyName).map(l => l.implantSystem).filter(Boolean)));
                                      const matchedSys = implantLibraries.find(l => l.companyName === impSub.companyName && l.implantSystem === impSub.implantSystem);
                                      const sizeList = Array.from(new Set((matchedSys?.sizes || "").split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)));
                                      const abutList = Array.from(new Set((matchedSys?.abutmentTypes || "").split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)));
                                      const bgList = boneGrafts.map(g => g.brand || g.name || g).filter(Boolean);
                                      const memList = membranes.map(m => m.brand || m.name || m).filter(Boolean);
                                      const sutList = sutures.map(s => s.name || s).filter(Boolean);
                                      return (
                                        <div key={impSub.id} className="rounded-2xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-3 shadow-2xs">
                                          <div className="flex items-center justify-between border-b border-sky-100 pb-1.5">
                                            <span className="font-extrabold text-xs text-sky-900">
                                              Site #{subIdx + 1} {impSub.toothNo ? `— Tooth #${impSub.toothNo}` : ""}
                                            </span>
                                            {impList.length > 1 && (
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveImplantSubEntry(row.id, impSub.id)}
                                                className="text-rose-600 hover:text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                              >
                                                <Trash2 className="size-3" />
                                                Remove
                                              </button>
                                            )}
                                          </div>
                                          <div className="rounded-xl bg-white p-2 border border-slate-200 shadow-2xs flex items-center gap-2">
                                            <span className="text-[10px] font-extrabold uppercase text-slate-700 shrink-0">
                                              Tooth/Site #:
                                            </span>
                                            <input
                                              type="text"
                                              placeholder="e.g. 46, 36, 11..."
                                              value={impSub.toothNo || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "toothNo", e.target.value)}
                                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono font-bold outline-none focus:border-sky-600 text-slate-900"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => setImplantToothTarget({ rowId: row.id, subId: impSub.id })}
                                              title="Pick from Dental Arch Selector"
                                              className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 text-slate-600 hover:text-sky-700 cursor-pointer shadow-2xs shrink-0"
                                            >
                                              <Grid className="size-3.5" />
                                            </button>
                                          </div>
                                          <div className="grid grid-cols-2 gap-2.5">
                                            <div>
                                              <div className="flex items-center justify-between mb-0.5">
                                                <label className="text-[10px] font-bold uppercase text-slate-500">Company</label>
                                                <button
                                                  type="button"
                                                  onClick={() => { const val = prompt("New Company Name:"); if (val) handleAddCustomImplantField('company', val); }}
                                                  className="text-[9px] text-sky-600 font-bold hover:underline cursor-pointer"
                                                >
                                                  + New
                                                </button>
                                              </div>
                                              <select
                                                value={impSub.companyName || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "companyName", e.target.value)}
                                                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-sky-600 shadow-2xs"
                                              >
                                                <option value="">--Select--</option>
                                                {allCompanies.map(c => <option key={c as string} value={c as string}>{c as string}</option>)}
                                              </select>
                                            </div>
                                            <div>
                                              <div className="flex items-center justify-between mb-0.5">
                                                <label className="text-[10px] font-bold uppercase text-sky-800">Implant System</label>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    if (!impSub.companyName) return alert("Select a Company first.");
                                                    const val = prompt(`New System for ${impSub.companyName}:`);
                                                    if (val) handleAddCustomImplantField('system', val, { company: impSub.companyName });
                                                  }}
                                                  className="text-[9px] text-sky-600 font-bold hover:underline cursor-pointer"
                                                >
                                                  + New
                                                </button>
                                              </div>
                                              <select
                                                value={impSub.implantSystem || ""}
                                                disabled={!impSub.companyName}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "implantSystem", e.target.value)}
                                                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-sky-700 outline-none focus:border-sky-600 shadow-2xs"
                                              >
                                                <option value="">--Select--</option>
                                                {sysList.map(s => <option key={s as string} value={s as string}>{s as string}</option>)}
                                              </select>
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-2 gap-2.5">
                                            <div>
                                              <div className="flex items-center justify-between mb-0.5">
                                                <label className="text-[10px] font-bold uppercase text-slate-500">Size</label>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    if (!impSub.implantSystem) return alert("Select an Implant System first.");
                                                    const val = prompt(`New Size for ${impSub.implantSystem}:`);
                                                    if (val) handleAddCustomImplantField('size', val, { company: impSub.companyName, system: impSub.implantSystem });
                                                  }}
                                                  className="text-[9px] text-sky-600 font-bold hover:underline cursor-pointer"
                                                >
                                                  + New
                                                </button>
                                              </div>
                                              <select
                                                value={impSub.size || ""}
                                                disabled={!impSub.implantSystem}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "size", e.target.value)}
                                                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold outline-none focus:border-sky-600 shadow-2xs"
                                              >
                                                <option value="">--Select--</option>
                                                {sizeList.map(s => <option key={s as string} value={s as string}>{s as string}</option>)}
                                              </select>
                                            </div>
                                            <div>
                                              <div className="flex items-center justify-between mb-0.5">
                                                <label className="text-[10px] font-bold uppercase text-slate-500">Suture Material</label>
                                                <button
                                                  type="button"
                                                  onClick={() => { const val = prompt("New Suture Material:"); if (val) handleAddCustomImplantField('suture', val); }}
                                                  className="text-[9px] text-sky-600 font-bold hover:underline cursor-pointer"
                                                >
                                                  + New
                                                </button>
                                              </div>
                                              <select
                                                value={impSub.sutureMaterial || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "sutureMaterial", e.target.value)}
                                                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                              >
                                                <option value="">--Select--</option>
                                                {sutList.map(s => <option key={s as string} value={s as string}>{s as string}</option>)}
                                              </select>
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-2 gap-2.5">
                                            <div>
                                              <div className="flex items-center justify-between mb-0.5">
                                                <label className="text-[10px] font-bold uppercase text-slate-500">Abutment Type</label>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    if (!impSub.implantSystem) return alert("Select an Implant System first.");
                                                    const val = prompt(`New Abutment Type for ${impSub.implantSystem}:`);
                                                    if (val) handleAddCustomImplantField('abutment', val, { company: impSub.companyName, system: impSub.implantSystem });
                                                  }}
                                                  className="text-[9px] text-sky-600 font-bold hover:underline cursor-pointer"
                                                >
                                                  + New
                                                </button>
                                              </div>
                                              <select
                                                value={impSub.abutmentType || ""}
                                                disabled={!impSub.implantSystem}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "abutmentType", e.target.value)}
                                                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                              >
                                                <option value="">--Select--</option>
                                                {abutList.map(s => <option key={s as string} value={s as string}>{s as string}</option>)}
                                              </select>
                                            </div>
                                            <div>
                                              <div className="flex items-center justify-between mb-0.5">
                                                <label className="text-[10px] font-bold uppercase text-slate-500">Prosthesis Type</label>
                                                <button
                                                  type="button"
                                                  onClick={() => { const val = prompt("New Prosthesis Type:"); if (val) handleAddCustomImplantField('prosthesis', val); }}
                                                  className="text-[9px] text-sky-600 font-bold hover:underline cursor-pointer"
                                                >
                                                  + New
                                                </button>
                                              </div>
                                              <select
                                                value={impSub.prosthesisType || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "prosthesisType", e.target.value)}
                                                className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-semibold outline-none focus:border-sky-600 shadow-2xs"
                                              >
                                                <option value="">--Select--</option>
                                                {implantProsthesisList.map((pr) => <option key={pr} value={pr}>{pr}</option>)}
                                              </select>
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-2 gap-2.5">
                                            <div>
                                              <div className="flex items-center justify-between mb-0.5">
                                                <label className="text-[10px] font-bold uppercase text-slate-500">Bone Graft</label>
                                                <button
                                                  type="button"
                                                  onClick={() => { const val = prompt("New Bone Graft Brand:"); if (val) handleAddCustomImplantField('boneGraft', val); }}
                                                  className="text-[9px] text-sky-600 font-bold hover:underline cursor-pointer"
                                                >
                                                  + New
                                                </button>
                                              </div>
                                              <select
                                                value={impSub.boneGraft || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "boneGraft", e.target.value)}
                                                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                              >
                                                <option value="">--Select--</option>
                                                {bgList.map(s => <option key={s as string} value={s as string}>{s as string}</option>)}
                                              </select>
                                            </div>
                                            <div>
                                              <div className="flex items-center justify-between mb-0.5">
                                                <label className="text-[10px] font-bold uppercase text-slate-500">Membrane</label>
                                                <button
                                                  type="button"
                                                  onClick={() => { const val = prompt("New Membrane Brand:"); if (val) handleAddCustomImplantField('membrane', val); }}
                                                  className="text-[9px] text-sky-600 font-bold hover:underline cursor-pointer"
                                                >
                                                  + New
                                                </button>
                                              </div>
                                              <select
                                                value={impSub.membrane || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "membrane", e.target.value)}
                                                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                              >
                                                <option value="">--Select--</option>
                                                {memList.map(s => <option key={s as string} value={s as string}>{s as string}</option>)}
                                              </select>
                                            </div>
                                          </div>
                                          <div>
                                            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                                              Surgical Notes / Torque
                                            </label>
                                            <input
                                              type="text"
                                              placeholder="Torque 35 Ncm, GBR done..."
                                              value={impSub.otherNotes || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "otherNotes", e.target.value)}
                                              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                            />
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                  <div className="flex justify-end pt-1 border-t border-slate-200">
                                    <button
                                      type="button"
                                      onClick={() => setOpenImplantRowId(null)}
                                      className="px-4 py-1.5 bg-sky-600 text-white rounded-xl font-bold text-xs hover:bg-sky-700 shadow-xs cursor-pointer"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              )}
                            </td>

                            <td className="p-2.5">
                              <div className="flex flex-col gap-1.5 w-32">
                                <input
                                  type="date"
                                  min={todayIso}
                                  value={row.nextAppointmentDate}
                                  onChange={(e) => handleUpdateRow(row.id, "nextAppointmentDate", e.target.value)}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold outline-none focus:border-blue-600 shadow-2xs font-mono"
                                />
                                <select
                                  value={row.nextAppointmentSlot || ""}
                                  onChange={(e) => handleUpdateRow(row.id, "nextAppointmentSlot", e.target.value)}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-[10px] outline-none focus:border-blue-600 font-mono font-bold shadow-2xs"
                                >
                                  <option value="">-- Time Slot --</option>
                                  {TIME_SLOTS_30MIN.map((slot) => {
                                    const disabled = Boolean(row.nextAppointmentDate && checkSlotOverlap(row.nextAppointmentDate, slot, row.id));
                                    return (
                                      <option key={slot} value={slot} disabled={disabled}>
                                        {slot} {disabled ? "(Booked)" : ""}
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>
                            </td>
                            <td className="p-2.5 text-right">
                              {workLogRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRow(row.id)}
                                  title="Remove row"
                                  className="text-rose-600 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 cursor-pointer transition-colors"
                                >
                                  <X className="size-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* MODAL TO CREATE A BRAND NEW CLINICAL MODULE DYNAMICALLY */}
              {isCreatingNewModule && (
                <div className="p-4 bg-teal-50 border-2 border-teal-300 rounded-2xl space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-teal-950 uppercase tracking-wider flex items-center gap-1.5">
                      <BookmarkPlus className="size-4 text-teal-700" />
                      Create New Custom Clinical Module (e.g. Gingivectomy, Ortho Alignment, Crown Prep)
                    </span>
                    <button type="button" onClick={() => setIsCreatingNewModule(false)} className="text-slate-400 hover:text-slate-700">
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-teal-900 mb-1">Module Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Bleaching / Crown Prep / Ortho Review"
                        value={newModuleName}
                        onChange={(e) => setNewModuleName(e.target.value)}
                        className="w-full rounded-xl border border-teal-300 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-teal-900 mb-1">First Standard Step / Phrase</label>
                      <input
                        type="text"
                        placeholder="e.g. Gingival barrier placed &amp; light cured"
                        value={newModuleFirstStep}
                        onChange={(e) => setNewModuleFirstStep(e.target.value)}
                        className="w-full rounded-xl border border-teal-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-teal-600"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsCreatingNewModule(false)}
                      className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateNewModule}
                      className="px-4 py-1.5 bg-teal-700 text-white font-bold rounded-xl text-xs hover:bg-teal-800 shadow-sm"
                    >
                      + Save &amp; Add Module Button
                    </button>
                  </div>
                </div>
              )}

              {/* 1-CLICK DYNAMIC POST-OP WHATSAPP CARE INSTRUCTIONS DISPATCHER */}
              <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/80 p-4 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-amber-200 text-amber-800 flex items-center justify-center font-bold shadow-inner shrink-0">
                      <FileText className="size-5" />
                    </div>
                    <div>
                      <span className="font-extrabold text-amber-950 block text-sm flex items-center gap-2">
                        <span>Post-Op Care Instructions &amp; Dispatcher</span>
                        <Sparkles className="size-3.5 text-amber-600 animate-pulse" />
                      </span>
                      <span className="text-xs text-amber-800 font-medium">
                        Dispatch pre-drafted instructions directly to the patient&apos;s WhatsApp with 1 click.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/80">
                  <div className="inline-flex rounded-xl bg-white border border-amber-300 p-1 gap-1 shadow-2xs">
                    {postOpTemplates.slice(0, 3).map(t => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setSelectedPostOpKey(t.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${selectedPostOpKey === t.key
                          ? "bg-amber-600 text-white shadow-xs font-extrabold"
                          : "text-amber-900 hover:bg-amber-50"
                          }`}
                      >
                        {t.title}
                      </button>
                    ))}
                    {postOpTemplates.length > 3 && (
                      <select
                        value={selectedPostOpKey}
                        onChange={(e) => setSelectedPostOpKey(e.target.value)}
                        className={`px-2 py-1.5 rounded-lg text-xs font-bold outline-none cursor-pointer border transition ${postOpTemplates.findIndex(t => t.key === selectedPostOpKey) >= 3
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-amber-900 border-amber-200 hover:bg-amber-50"
                          }`}
                      >
                        <option value="" disabled>More Instructions...</option>
                        {postOpTemplates.map(t => (
                          <option key={t.key} value={t.key}>{t.title}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendPostOpWhatsApp(selectedPostOpKey)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow-sm hover:shadow transition-all cursor-pointer"
                  >
                    <Share2 className="size-3.5" />
                    <span>Send {postOpTemplates.find(t => t.key === selectedPostOpKey)?.title || "Instructions"} via WhatsApp</span>
                  </button>
                </div>
              </div>

              {/* Treatment Status Section */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                <div>
                  <span className="font-extrabold text-slate-900 block text-xs">Treatment Status</span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Treatment Pending syncs with Dashboard Pending Patients counter.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTreatmentStatus("Pending")}
                    className={`rounded-xl px-4 py-2 text-xs font-bold border transition cursor-pointer shadow-2xs ${treatmentStatus === "Pending"
                      ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    Treatment Pending
                  </button>
                  <button
                    type="button"
                    onClick={() => openFollowUp()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white border border-blue-700 px-4 py-2 text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <CalendarCheck className="size-3.5" />
                    <span>Schedule Follow Up</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          "⚠️ CASE COMPLETION NOTICE:\n\nHitting this button will finalize your clinical work, mark the Total Treatment as Completed, and AUTOMATICALLY END (CLOSE) the current Episode of Care, locking past records into Time Machine archive mode.\n\nDo you want to proceed and close this case?"
                        )
                      ) {
                        if (
                          confirm(
                            "Double Confirmation: Are you 100% sure you wish to close and archive this episode now?"
                          )
                        ) {
                          setTreatmentStatus("Completed");
                          try {
                            const activeEpId = currentEpisodeId || (typeof getActiveEpisodeId === "function" ? getActiveEpisodeId() : null);
                            if (activeEpId) {
                              const rawEps = localStorage.getItem("clinic_episodes_data");
                              const eps = rawEps ? JSON.parse(rawEps) : [];
                              const updated = eps.map((ep: any) =>
                                ep.id === activeEpId ? { ...ep, status: "Closed" } : ep
                              );
                              localStorage.setItem("clinic_episodes_data", JSON.stringify(updated));
                              const targetEp = updated.find((ep: any) => ep.id === activeEpId);
                              if (targetEp && typeof upsertEpisodeToCloud === "function") {
                                upsertEpisodeToCloud(targetEp);
                              }
                              if (typeof setActiveEpisodeId === "function") {
                                setActiveEpisodeId(null);
                              }
                              setCurrentEpisodeId(null);
                            }
                          } catch (err) {
                            console.error("Auto-close episode error:", err);
                          }
                          alert("Treatment completed and Episode successfully closed & archived!");
                        }
                      }
                    }}
                    className={`rounded-xl px-4 py-2 text-xs font-bold border transition cursor-pointer shadow-2xs ${treatmentStatus === "Completed"
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    Total Treatment Completed
                  </button>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-3 gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/treatment-plan" });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Treatment Plan
              </button>
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                {(() => {
                  const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
                  const activeEp = safeEps.find(e => e?.id === currentEpisodeId);
                  const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingRecordId && !currentEpisodeId);
                  if (!isHistoricalReadOnly) {
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSaveWorkdone(false)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs"
                        >
                          <Save className="size-3.5" />
                          Save Workdone
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveWorkdone(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
                        >
                          Save &amp; Proceed to Billing →
                        </button>
                      </>
                    );
                  }
                  return (
                    <div className="px-5 py-2.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold border border-slate-200 flex items-center gap-2">
                      <FolderOpen className="size-4" />
                      Record Locked (Historical Archive)
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Centralized Follow-Up Modal */}
      <FollowUpModal
        isOpen={isFollowUpModalOpen}
        onClose={() => setIsFollowUpModalOpen(false)}
        patients={patients}
        defaultPatient={followUpPatient}
        onSaved={async (newAppt) => {
          if (isModalOpen && workLogRows.length > 0) {
            const lastIdx = workLogRows.length - 1;
            setWorkLogRows(
              workLogRows.map((row, i) =>
                i === lastIdx
                  ? {
                    ...row,
                    nextAppointmentDate: newAppt.date,
                    nextAppointmentSlot: newAppt.timeSlot,
                  }
                  : row
              )
            );
          }
          const cloudPts = await syncPatientsFromCloud();
          if (cloudPts && Array.isArray(cloudPts)) setPatients(cloudPts);
        }}
      />

      {/* Tooth Arch Selector Modal for Workdone Main Grid */}
      {workdoneToothTarget && (
        <ToothSelectorModal
          isOpen={Boolean(workdoneToothTarget)}
          onClose={() => setWorkdoneToothTarget(null)}
          initialValue={workLogRows.find((r) => r.id === workdoneToothTarget)?.toothNo || ""}
          onSelectTeeth={(teethStr) => {
            handleUpdateRow(workdoneToothTarget, "toothNo", teethStr);
            setWorkdoneToothTarget(null);
          }}
        />
      )}

      {/* Tooth Arch Selector Modal for Implant Sites */}
      {implantToothTarget && (
        <ToothSelectorModal
          isOpen={Boolean(implantToothTarget)}
          onClose={() => setImplantToothTarget(null)}
          initialValue={
            workLogRows
              .find((r) => r.id === implantToothTarget?.rowId)
              ?.implants?.find((it) => it.id === implantToothTarget?.subId)?.toothNo || ""
          }
          onSelectTeeth={(teethStr) => {
            if (implantToothTarget) {
              setWorkLogRows(
                workLogRows.map((r) => {
                  if (r.id === implantToothTarget.rowId) {
                    const currentImplants = r.implants || [];
                    return {
                      ...r,
                      implants: currentImplants.map((item) =>
                        item.id === implantToothTarget.subId ? { ...item, toothNo: teethStr } : item
                      ),
                    };
                  }
                  return r;
                })
              );
            }
          }}
        />
      )}

      {/* 8. REFINED CLINICAL VIEWER FOR WORKDONE RECORD */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 print:p-0 print:bg-transparent print:static print:inset-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[92vh] overflow-y-auto text-xs font-sans print:max-h-none print:overflow-visible print:border-none print:shadow-none print:p-0">
            <div className="print:hidden flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Activity className="size-4 text-primary" />
                Clinical Workdone Record
              </h3>
              <button onClick={() => setViewingRecord(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            <div id="printable-workdone-log" className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4 shadow-xs print:shadow-none print:border-none">
              <div className="text-center pb-3 border-b border-slate-100">
                <h1 className="font-extrabold text-base sm:text-lg">डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर</h1>
                <p className="text-[10px] text-slate-500">वरद हाईट्स, तथागत चौकाजवळ, अंबाजोगाई · मो: ९०६७८०१३३३</p>
                <p className="text-xs font-bold text-indigo-700 mt-1 uppercase">
                  Clinical Treatment Record
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Patient Name:</p>
                  <p className="font-extrabold text-sm text-slate-900">{viewingRecord.patientName || "—"}</p>
                  <p className="text-[10px] font-mono text-slate-500">Reg ID: {viewingRecord.registrationId || "—"}</p>
                  {viewingRecord.episodeId && (
                    <p className="text-[10px] font-mono font-bold text-amber-700">Case/Episode ID: {viewingRecord.episodeId}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Date of Procedure:</p>
                  <p className="font-extrabold text-sm text-slate-900">{viewingRecord.date || "—"}</p>
                </div>
              </div>
              {viewingRecord.toothNo && (
                <div className="bg-blue-50/50 p-2.5 rounded-xl border border-blue-100 flex items-center gap-2">
                  <Grid className="size-4 text-blue-600" />
                  <span className="font-bold text-slate-700">Treated Tooth / Site:</span>
                  <span className="font-mono font-extrabold text-blue-700">#{viewingRecord.toothNo}</span>
                </div>
              )}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1.5 border-b border-slate-100 pb-1">Procedure Description</p>
                <p className="font-medium text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">{viewingRecord.procedureDone || "—"}</p>
              </div>
              <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Next Scheduled Appointment</p>
                  <p className="font-bold text-indigo-700">
                    {viewingRecord.nextAppointmentDate
                      ? `${viewingRecord.nextAppointmentDate} at ${viewingRecord.nextAppointmentSlot || "10:00 AM"}`
                      : "Not Scheduled / As Advised"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Treatment Status</p>
                  <p className={`font-extrabold uppercase text-[11px] ${viewingRecord.status === 'Completed' ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {viewingRecord.status || "Pending"}
                  </p>
                </div>
              </div>
              <div className="pt-6 text-right">
                <p className="text-[10px] text-muted-foreground">Authorized Signature</p>
                <p className="text-xs font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>
            <div className="print:hidden flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingRecord(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Central Universal WhatsApp Dispatch Hub */}
      <UniversalWhatsAppHub
        isOpen={isWaHubOpen}
        onClose={() => {
          setIsWaHubOpen(false);
          setWaHubPatient(null);
        }}
        patient={waHubPatient}
      />
    </div>
  );
}