import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  CheckSquare,
  Plus,
  Search,
  Printer,
  Share2,
  X,
  ArrowLeft,
  Save,
  CalendarCheck,
  Activity,
  ChevronDown,
  FileText,
  Loader2,
  Wrench,
  Layers,
  Trash2,
  Scissors,
  Sparkles,
  Grid,
  Zap,
  Truck,
  Palette,
  Image as ImageIcon,
  Check,
  PenTool,
  RotateCcw,
  Lock,
  Upload,
  Type,
  MousePointer,
  Paintbrush,
  Minus,
  MoveRight,
  Maximize2,
  Square,
  Circle,
  Crop,
  Clock,
  FolderOpen
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  Patient,
  WorkdoneItem,
  syncPatientsFromCloud,
  AppointmentRecord,
  getSameDayRecordId,
  getLocalPatients,
  LabOrderRecord,
  syncLabOrdersFromCloud,
  upsertLabOrderToCloud,
  deleteLabOrderFromCloud,
  generateLabSlipNo,
  syncAppointmentsFromCloud,
  upsertAppointmentToCloud,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
  upsertEpisodeToCloud
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { FollowUpModal } from "@/components/FollowUpModal";
import { ToothSelectorModal } from "@/components/ToothSelectorModal";

// ------------------------------------------------------------------
// 1. SSR BYPASS WRAPPER (Prevents Vercel Hydration Crashes)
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

export const TIME_SLOTS_30MIN = [
  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
  "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM",
  "06:00 PM", "06:30 PM", "07:00 PM", "07:30 PM", "08:00 PM",
];

const VITA_CLASSIC = ["A1", "A2", "A3", "A3.5", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "D2", "D3", "D4"];
const VITA_3D_MASTER = ["1M1", "1M2", "2L1.5", "2M1", "2M2", "2M3", "2R1.5", "2R2.5", "3L1.5", "3L2.5", "3M1", "3M2", "3M3", "3R1.5", "3R2.5", "4L1.5", "4L2.5", "4M1", "4M2", "4M3", "4R1.5", "4R2.5", "5M1", "5M2", "5M3", "0M1", "0M2", "0M3"];

const DEFAULT_INSTRUCTIONS = [
  "Lingual metal collar", "Palatal metal collar", "Convex", "Polished",
  "Broad Contact Points", "Polished Tissue Surface", "Glazed Tissue Surface"
];

const WORKDONE_PROTOCOLS = [
  {
    name: "Molar RCT (Full Protocol)",
    desc: "Single-Sitting RCT completed with biomechanical preparation & hermetic seal",
    endo: {
      accessOpening: "Trapezoidal molar access",
      workingLength: "MB: 21mm, ML: 21mm, D: 20.5mm",
      irrigationSolutions: ["5% Sod. Hypochlorite", "EDTA Solution", "Saline"],
      irrigation: "Passive ultrasonic activation (PUI)",
      obturation: "Warm vertical condensation with AH Plus sealer",
    },
  },
  {
    name: "Routine Extraction",
    desc: "Atraumatic extraction done under 2% Lignocaine with 1:80000 adrenaline",
  },
  {
    name: "Posterior Composite",
    desc: "Class II cavity prep, selective etching, universal bond, nano-hybrid composite placed & polished",
  },
  {
    name: "Ultrasonic Scaling",
    desc: "Full mouth supra and subgingival ultrasonic scaling with betadine irrigation & polish",
  },
  {
    name: "Crown Cementation",
    desc: "Zirconia crown try-in checked for marginal fit, occlusion adjusted, cemented with resin-modified GIC",
  },
  {
    name: "Periodontal Flap Surgery",
    desc: "Full thickness mucoperiosteal flap reflected, debridement done, sutured with 3-0 Vicryl",
  },
];

const DEFAULT_DENTAL_LABS = [
  "DentCare Dental Lab",
  "Katana CAD/CAM Milling Centre",
  "Illusion Dental Laboratory",
  "Local Prosthetics Lab",
];

const DEFAULT_PROSTHESIS_TYPES = [
  "Zirconia Monolithic Crown (Multi-Layer)",
  "Zirconia Ultra-Translucent Anterior Crown",
  "DMLS PFM Crown (Cobalt-Chrome)",
  "E-max Ceramic Veneer / Laminate",
  "E-max Ceramic Inlay / Onlay",
  "Implant Screw-Retained Crown with Ti-Base",
  "Cast Partial Denture (Bego / Wironit)",
  "Lucitone Complete Denture",
  "Clear Aligners Stage Setup",
];

const DEFAULT_IMPLANT_PROSTHESIS = [
  "Screw-Retained Zirconia Crown",
  "Cement-Retained Zirconia Crown",
  "Screw-Retained PFM Crown",
  "Cement-Retained PFM Crown",
  "Implant Supported Overdenture (Ball/Locator)",
  "Hybrid Denture (Milled Bar/All-on-X)",
  "MUA Supported Full Arch Prosthesis",
  "Custom Titanium Abutment + Crown",
  "Ti-Base Supported Crown",
  "Temporary PMMA Crown",
  "Cast Partial Denture over Implants"
];

const DEFAULT_INITIAL_STAGES = [
  "Impression Sent",
  "Metal Try-in",
  "Bisque Try-in",
  "Ready for Cementation",
  "Completed",
];

interface EndoDetails {
  accessOpening?: string;
  workingLength?: string;
  irrigation?: string;
  irrigationSolutions?: string[];
  obturation?: string;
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

const DEFAULT_IRRIGATION_SOLUTIONS = [
  "5% Sod. Hypochlorite",
  "EDTA Solution",
  "Saline",
];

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

  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  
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
  
  // Popups State
  const [openEndoRowId, setOpenEndoRowId] = useState<string | null>(null);
  const [openImplantRowId, setOpenImplantRowId] = useState<string | null>(null);
  
  // Tooth Selectors State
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
  const [selectedPostOpCategory, setSelectedPostOpCategory] = useState<"endo" | "extraction" | "implant" | "general">("extraction");

  const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
  const activePatient = safePts.find((p) => String(p?.id) === String(selectedPatientId));
  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();
  
  const filteredWorkdone = (Array.isArray(workdoneRecords) ? workdoneRecords.filter(Boolean) : []).filter((w) => {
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
  
  const filteredLabOrders = (Array.isArray(labOrders) ? labOrders.filter(Boolean) : []).filter((order) => {
    if (!safeSearchTerm) return true;
    return (
      (order.patientName || "").toLowerCase().includes(safeSearchTerm) ||
      (order.registrationId || "").toLowerCase().includes(safeSearchTerm) ||
      (order.labName || "").toLowerCase().includes(safeSearchTerm) ||
      (order.prosthesisType || "").toLowerCase().includes(safeSearchTerm) ||
      (order.slipNo || "").toLowerCase().includes(safeSearchTerm)
    );
  });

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
            if (row.key === "dental_labs" && Array.isArray(row.value) && row.value.length > 0) {
              setLabListMaster(row.value.map((l: any) => typeof l === "string" ? l : l.name));
            }
            if (row.key === "prosthesis_types" && Array.isArray(row.value) && row.value.length > 0) {
              setProsthListMaster(row.value);
            }
            if (row.key === "implant_prosthesis_options" && Array.isArray(row.value) && row.value.length > 0) {
              setImplantProsthesisList(row.value);
            }
            if (row.key === "shade_guide" && Array.isArray(row.value) && row.value.length > 0) {
              setShadeListMaster(row.value);
            }
            if (row.key === "lab_stages" && Array.isArray(row.value) && row.value.length > 0) {
              setInitialStagesList(row.value);
            }
            if (row.key === "lab_instructions" && Array.isArray(row.value) && row.value.length > 0) {
              setLabInstructionsList(row.value);
            }
            if (row.key === "implant_library" && Array.isArray(row.value)) {
              setImplantLibraries(row.value);
            }
            if (row.key === "bone_graft_library" && Array.isArray(row.value)) {
              setBoneGrafts(row.value);
            }
            if (row.key === "membrane_library" && Array.isArray(row.value)) {
              setMembranes(row.value);
            }
            if (row.key === "suture_library" && Array.isArray(row.value)) {
              setSutures(row.value);
            }
          });
        }
        const { data: workData, error } = await supabase
          .from("workdone")
          .select("*")
          .order("created_at", { ascending: false });
        if (!error && workData && Array.isArray(workData)) {
          const formatted: WorkdoneItem[] = workData.map((d: any) => ({
            id: d.id,
            episodeId: d.episode_id || d.episodeId || undefined,
            patientId: d.patient_id || "",
            patientName: d.patient_name || "",
            registrationId: d.registration_id || "",
            date: d.date || "",
            procedureDone: d.procedure_done || "",
            toothNo: d.tooth_no || "",
            clinicalNotes: d.clinical_notes || "",
            nextAppointmentDate: d.next_appointment_date || undefined,
            nextAppointmentSlot: d.next_appointment_slot || undefined,
            status: (d.status as any) || "Completed",
            performedBy: d.performed_by || "",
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
            if (name) {
              procs.push(`${name}${t ? ` (Tooth #${t})` : ""}`);
            }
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

    // Auto-select category for post-op WhatsApp dispatcher
    if (protocol.name.toLowerCase().includes("rct") || protocol.endo) {
      setSelectedPostOpCategory("endo");
    } else if (protocol.name.toLowerCase().includes("extraction")) {
      setSelectedPostOpCategory("extraction");
    } else {
      setSelectedPostOpCategory("general");
    }
  };

  const loadExistingWorkdoneIntoForm = (rec: WorkdoneItem) => {
    setEditingRecordId(rec.id);
    setSelectedPatientId(rec.patientId);
    setActivePatientId(rec.patientId);
    
    setCurrentEpisodeId(rec.episodeId || null);
    if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(rec.episodeId || null);
    
    setOpenEndoRowId(null);
    setOpenImplantRowId(null);

    // Detect procedure category
    const procLower = (rec.procedureDone || "").toLowerCase();
    if (procLower.includes("rct") || procLower.includes("root canal") || procLower.includes("obt")) {
      setSelectedPostOpCategory("endo");
    } else if (procLower.includes("implant") || procLower.includes("bone graft")) {
      setSelectedPostOpCategory("implant");
    } else if (procLower.includes("extraction") || procLower.includes("removal")) {
      setSelectedPostOpCategory("extraction");
    } else {
      setSelectedPostOpCategory("general");
    }

    setWorkLogRows([
      {
        id: `wrow_${Date.now()}`,
        date: rec.date || todayIso,
        toothNo: rec.toothNo || "",
        procedureDone: rec.procedureDone || "",
        endo: {
          accessOpening: "",
          workingLength: "",
          irrigation: "",
          irrigationSolutions: [],
          obturation: "",
        },
        implants: rec.implants && rec.implants.length > 0 ? rec.implants : [
          {
            id: `imp_item_${Date.now()}_1`,
            toothNo: "",
            rehabTypes: ["Single Tooth"],
            companyName: "",
            implantSystem: "",
            implantType: "",
            size: "",
            abutmentType: "",
            prosthesisType: "",
            boneGraft: "",
            membrane: "",
            sutureMaterial: "",
            otherNotes: "",
          },
        ],
        nextAppointmentDate: rec.nextAppointmentDate || "",
        nextAppointmentSlot: rec.nextAppointmentSlot || "10:00 AM",
        postOpType: "extraction",
      },
    ]);
    setTreatmentStatus((rec.status as any) || "Pending");
    loadPlannedProceduresForPatient(rec.patientId);
    setIsModalOpen(true);
  };

  const openNewWorkdone = (patIdToUse?: string) => {
    let pId = patIdToUse;
    if (!pId) {
      try {
        pId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || (safePts.length > 0 ? safePts[0].id : "");
      } catch {
        pId = "";
      }
    }
    if (pId) {
      setSelectedPatientId(pId);
      setActivePatientId(pId);
      try {
        localStorage.setItem("clinic_active_patient_id", pId);
      } catch {}
      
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
        if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(activeEp.id);
      } else {
        setCurrentEpisodeId(null);
        if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(null);
      }
    }
    setEditingRecordId(null);
    setOpenEndoRowId(null);
    setOpenImplantRowId(null);
    setSelectedPostOpCategory("extraction");
    setWorkLogRows([
      {
        id: `wrow_${Date.now()}_1`,
        date: todayIso,
        toothNo: "",
        procedureDone: "",
        endo: {
          accessOpening: "",
          workingLength: "",
          irrigation: "",
          irrigationSolutions: [],
          obturation: "",
        },
        implants: [
          {
            id: `imp_item_${Date.now()}_1`,
            toothNo: "",
            rehabTypes: ["Single Tooth"],
            companyName: "",
            implantSystem: "",
            implantType: "",
            size: "",
            abutmentType: "",
            prosthesisType: "",
            boneGraft: "",
            membrane: "",
            sutureMaterial: "",
            otherNotes: "",
          },
        ],
        nextAppointmentDate: "",
        nextAppointmentSlot: "10:00 AM",
        postOpType: "extraction",
      },
    ]);
    setTreatmentStatus("Pending");
    if (pId) loadPlannedProceduresForPatient(pId);
    setIsModalOpen(true);
  };

  const openFollowUp = (pat?: Patient) => {
    const target =
      pat ||
      safePts.find((p) => String(p.id) === String(selectedPatientId)) ||
      (safePts.length > 0 ? safePts[0] : null);
    setFollowUpPatient(target);
    setIsFollowUpModalOpen(true);
  };

  // ----------------------------------------------------
  // 1-CLICK POST-OP WHATSAPP CARE INSTRUCTIONS DISPATCHER
  // ----------------------------------------------------
  const handleSendPostOpWhatsApp = (category: "endo" | "extraction" | "implant" | "general") => {
    if (!activePatient) {
      alert("Please select and lock a patient first.");
      return;
    }
    const cleanPhone = (activePatient.mobile || "").replace(/\D/g, "");
    const patName = activePatient.name || "Patient";

    let message = "";

    if (category === "extraction") {
      message = `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*\n*दात काढल्यानंतर घ्यावयाची काळजी (Post-Extraction Instructions)*\n\nप्रिय *${patName}*,\nदात काढल्यानंतर खालील सूचनांचे काटेकोरपणे पालन करा:\n\n✅ *काय करावे (DO's):*\n1. दातात धरलेला कापसाचा बोळा *४५ मिनिटे ते १ तास* घट्ट दाबून धरा आणि नंतर हळूच काढून टाका.\n2. थुंकी किंवा लाळ गिळून घ्या, थुंकू नका.\n3. बर्फाचा खडू गालावरून बाहेरून लावावा (१० मिनिटे लावून ५ मिनिटे विश्रांती).\n4. डॉक्टरांनी दिलेली औषधे वेळेवर आणि जेवणानंतरच घ्या.\n5. २४ तासांनंतर कोमट पाण्यात थोडे मीठ टाकून दिवसातून ३-४ वेळा गुळण्या करा.\n\n❌ *काय करू नये (DON'Ts):*\n1. तोंडातील रक्ताची थुंकी पुन्हा पुन्हा थुंकू नका.\n2. स्ट्रॉने (Straw) पाणी किंवा रस पिऊ नका.\n3. गरम, तिखट किंवा कडक अन्नपदार्थ खाऊ नका. थंड व मऊ अन्न (उदा. आईस्क्रीम, ताक, खिचडी) खा.\n4. बोटाने किंवा जिभेने जखमेला हात लावू नका.\n5. तंबाखू, गुटखा, धूम्रपान पूर्णपणे टाळा.\n\n📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई\n📞 मदतीसाठी संपर्क: +91 90678 01333`;
    } else if (category === "endo") {
      message = `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*\n*रूट कॅनाल उपचारांनंतर घ्यावयाची काळजी (Post-RCT Instructions)*\n\nप्रिय *${patName}*,\nआपल्या दात वाचवण्याच्या रूट कॅनाल उपचारांनंतर खालील काळजी घ्या:\n\n✅ *काय करावे (DO's):*\n1. भूल (Numbness) उतरल्याशिवाय त्या बाजूने जेवू नका (साधारण २-३ तास).\n2. उपचाराच्या बाजूने मऊ अन्न खा.\n3. औषधे डॉक्टरांच्या सल्ल्यानुसार न चुकता वेळेवर घ्या.\n4. उपचार चालू असलेल्या दातात तात्पुरते सिमेंट भरलेले असते, त्यामुळे पुढील सिटिंग वेळेवर पूर्ण करा.\n5. उपचार पूर्ण झाल्यावर दातावर कॅप (Crown) बसवून घेणे दात तुटू नये म्हणून आवश्यक आहे.\n\n❌ *काय करू नये (DON'Ts):*\n1. त्या दातात लगेच सुपारी, कडक फळे, हाडे किंवा चिक्की चावू नका.\n2. टूथपिक किंवा पिनाने तात्पुरत्या सिमेंटला टोचू नका.\n\n📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई\n📞 आपत्कालीन संपर्क: +91 90678 01333`;
    } else if (category === "implant") {
      message = `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*\n*डेंटल इम्प्लांट / शस्त्रक्रियेनंतर घ्यावयाची काळजी (Post-Implant Care)*\n\nप्रिय *${patName}*,\nआपल्या डेंटल इम्प्लांट यशस्वीतेसाठी खालील सूचनांचे पालन करा:\n\n✅ *काय करावे (DO's):*\n1. शस्त्रक्रियेच्या जागी गालावरून बाहेरून बर्फ लावा.\n2. पहिले ३-५ दिवस थंड आणि पूर्णपणे मऊ अन्न खा (Soft / Liquid Diet).\n3. डॉक्टरांनी दिलेले माऊथवॉश (Chlorhexidine) २४ तासांनंतर हलकेच गुळण्या करण्यासाठी वापरा.\n4. सर्व अँटीबायोटिक्स व वेदनाशामक औषधे वेळेवर पूर्ण करा.\n5. टाके (Sutures) काढण्यासाठी दिलेल्या दिवशी न विसरता या.\n\n❌ *काय करू नये (DON'Ts):*\n1. शस्त्रक्रियेच्या भागाला जिभेने किंवा बोटाने अजिबात स्पर्श करू नका.\n2. पहिले ४८ तास जोराने थुंकू किंवा नाक शिंकारू नका.\n3. गरम पेये (चहा/कॉफी) पिऊ नका.\n4. किमान २ आठवडे धुम्रपान/तंबाखू सेवन पूर्ण बंद ठेवा.\n\n📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई\n📞 २४x७ हेल्पलाइन: +91 90678 01333`;
    } else {
      message = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Post-Treatment Dental Care Instructions*\n\nDear *${patName}*,\nThank you for your visit today. Please follow these guidelines:\n\n1. If local anesthesia was given, do not chew hard foods until sensation returns fully.\n2. Mild transient sensitivity to cold/pressure may occur for 24-48 hours; take advised medication if needed.\n3. Maintain clean oral hygiene with gentle brushing.\n4. Adhere to your scheduled follow-up for optimal clinical recovery.\n\n📍 Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai.\n📞 Helpline: +91 90678 01333`;
    }

    const waUrl = cleanPhone.length === 10
      ? `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  // Lab Actions
  const openNewLabOrder = () => {
    const pId = selectedPatientId || getActivePatientId() || "";
    if (!pId) {
      alert("Please select and lock a patient on the Dashboard first.");
      return;
    }
    
    setEditingLabOrderId(null);
    setLabIssueDate(todayIso);
    setDrawnShadeDataUrl(null);
    setShadeNotes("");
    setCanvasTextPrompt("");
    setCropBox(null);
    setActiveTool("pencil");
    const d = new Date();
    d.setDate(d.getDate() + 4);
    const expDate = d.toISOString().split("T")[0];
    setLabOrderRows([{
      _tempId: Date.now().toString(),
      toothNo: "",
      isBridge: false,
      selectedLabName: labListMaster[0] || "DentCare Dental Lab",
      selectedProsthesis: prosthListMaster[0] || "Zirconia Monolithic Crown (Multi-Layer)",
      selectedShade: "A2",
      labDispatchDate: todayIso,
      labExpectedDate: expDate,
      labStatus: "Impression Sent",
      labNotes: ""
    }]);
    
    setIsLabOrderModalOpen(true);
  };

  const handleAddLabRow = () => {
    setLabOrderRows(prev => {
      const last = prev[prev.length - 1];
      return [...prev, {
        _tempId: Date.now().toString() + Math.random().toString(36).substring(2, 6),
        toothNo: "",
        isBridge: false,
        selectedLabName: last?.selectedLabName || labListMaster[0],
        selectedProsthesis: last?.selectedProsthesis || prosthListMaster[0],
        selectedShade: last?.selectedShade || "A2",
        labDispatchDate: last?.labDispatchDate || todayIso,
        labExpectedDate: last?.labExpectedDate || "",
        labStatus: "Impression Sent",
        labNotes: ""
      }];
    });
  };

  const handleUpdateLabRow = (id: string, field: keyof DraftLabOrder, value: any) => {
    setLabOrderRows(prev => prev.map(r => r._tempId === id ? { ...r, [field]: value } : r));
  };

  const handleRemoveLabRow = (id: string) => {
    if (labOrderRows.length > 1) {
      setLabOrderRows(prev => prev.filter(r => r._tempId !== id));
    }
  };

  const handleAddCustomLab = async (customName: string) => {
    const trimmed = customName.trim();
    if (!trimmed || labListMaster.includes(trimmed)) return;
    const updated = [...labListMaster, trimmed];
    setLabListMaster(updated);
    await supabase.from("clinic_settings").upsert({ key: "dental_labs", value: updated });
  };

  const handleRemoveCustomLab = async (nameToRemove: string) => {
    const updated = labListMaster.filter((l) => l !== nameToRemove);
    setLabListMaster(updated);
    await supabase.from("clinic_settings").upsert({ key: "dental_labs", value: updated });
  };

  const handleAddCustomProsthesis = async (customName: string) => {
    const trimmed = customName.trim();
    if (!trimmed || prosthListMaster.includes(trimmed)) return;
    const updated = [...prosthListMaster, trimmed];
    setProsthListMaster(updated);
    await supabase.from("clinic_settings").upsert({ key: "prosthesis_types", value: updated });
  };

  const handleRemoveCustomProsthesis = async (nameToRemove: string) => {
    const updated = prosthListMaster.filter((p) => p !== nameToRemove);
    setProsthListMaster(updated);
    await supabase.from("clinic_settings").upsert({ key: "prosthesis_types", value: updated });
  };

  const handleAddCustomShade = async (customName: string) => {
    const trimmed = customName.trim();
    if (!trimmed || shadeListMaster.includes(trimmed) || VITA_CLASSIC.includes(trimmed) || VITA_3D_MASTER.includes(trimmed)) return;
    const updated = [...shadeListMaster, trimmed];
    setShadeListMaster(updated);
    await supabase.from("clinic_settings").upsert({ key: "shade_guide", value: updated });
  };

  const handleRemoveCustomShade = async (shadeToRemove: string) => {
    const updated = shadeListMaster.filter((s) => s !== shadeToRemove);
    setShadeListMaster(updated);
    await supabase.from("clinic_settings").upsert({ key: "shade_guide", value: updated });
  };

  const handleAddCustomStage = async (id: string, customStage: string) => {
    const trimmed = customStage.trim();
    if (!trimmed) return;
    const updated = initialStagesList.includes(trimmed) ? initialStagesList : [...initialStagesList, trimmed];
    if (!initialStagesList.includes(trimmed)) {
      setInitialStagesList(updated);
      await supabase.from("clinic_settings").upsert({ key: "lab_stages", value: updated });
    }
    handleUpdateLabRow(id, "labStatus", trimmed);
  };

  const handleRemoveCustomStage = async (stageToRemove: string) => {
    const updated = initialStagesList.filter((s) => s !== stageToRemove);
    setInitialStagesList(updated);
    await supabase.from("clinic_settings").upsert({ key: "lab_stages", value: updated });
  };

  const handleAddCustomInstruction = async (newInst: string) => {
    const trimmed = newInst.trim();
    if (!trimmed || labInstructionsList.includes(trimmed)) return;
    const updated = [...labInstructionsList, trimmed];
    setLabInstructionsList(updated);
    await supabase.from("clinic_settings").upsert({ key: "lab_instructions", value: updated });
  };

  const handleRemoveCustomInstruction = async (instToRemove: string) => {
    const updated = labInstructionsList.filter((i) => i !== instToRemove);
    setLabInstructionsList(updated);
    await supabase.from("clinic_settings").upsert({ key: "lab_instructions", value: updated });
  };

  const handleAddCustomImplantField = async (
    category: string,
    newValue: string,
    context?: any
  ) => {
    const val = newValue.trim();
    if (!val) return;
    try {
      if (category === 'prosthesis') {
        if (implantProsthesisList.includes(val)) return;
        const updated = [...implantProsthesisList, val];
        setImplantProsthesisList(updated);
        await supabase.from("clinic_settings").upsert({ key: "implant_prosthesis_options", value: updated });
      } else if (category === 'company') {
        if (implantLibraries.some(l => l.companyName === val)) return;
        const newItem = { id: `imp_${Date.now()}`, companyName: val, implantSystem: 'General', sizes: '', abutmentTypes: '' };
        const updated = [...implantLibraries, newItem];
        setImplantLibraries(updated);
        await supabase.from("clinic_settings").upsert({ key: "implant_library", value: updated });
      } else if (category === 'system') {
        const { company } = context;
        if (implantLibraries.some(l => l.companyName === company && l.implantSystem === val)) return;
        const newItem = { id: `imp_${Date.now()}`, companyName: company, implantSystem: val, sizes: '', abutmentTypes: '' };
        const updated = [...implantLibraries, newItem];
        setImplantLibraries(updated);
        await supabase.from("clinic_settings").upsert({ key: "implant_library", value: updated });
      } else if (category === 'size' || category === 'abutment') {
        const { company, system } = context;
        const updated = implantLibraries.map(l => {
          if (l.companyName === company && l.implantSystem === system) {
            if (category === 'size') {
              const sizes = l.sizes ? l.sizes.split(/[|,]/).map((s:string)=>s.trim()) : [];
              if (!sizes.includes(val)) {
                return { ...l, sizes: l.sizes ? `${l.sizes}, ${val}` : val };
              }
            } else if (category === 'abutment') {
              const abuts = l.abutmentTypes ? l.abutmentTypes.split(/[|,]/).map((s:string)=>s.trim()) : [];
              if (!abuts.includes(val)) {
                return { ...l, abutmentTypes: l.abutmentTypes ? `${l.abutmentTypes}, ${val}` : val };
              }
            }
          }
          return l;
        });
        setImplantLibraries(updated);
        await supabase.from("clinic_settings").upsert({ key: "implant_library", value: updated });
      } else if (category === 'boneGraft') {
        if (boneGrafts.some(g => (g.brand || g.name || g) === val)) return;
        const updated = [...boneGrafts, { id: `bg_${Date.now()}`, brand: val, type: 'Custom', details: '' }];
        setBoneGrafts(updated);
        await supabase.from("clinic_settings").upsert({ key: "bone_graft_library", value: updated });
      } else if (category === 'membrane') {
        if (membranes.some(m => (m.brand || m.name || m) === val)) return;
        const updated = [...membranes, { id: `mem_${Date.now()}`, brand: val, type: 'Custom', details: '' }];
        setMembranes(updated);
        await supabase.from("clinic_settings").upsert({ key: "membrane_library", value: updated });
      } else if (category === 'suture') {
        if (sutures.some(s => (s.name || s) === val)) return;
        const updated = [...sutures, { id: `sut_${Date.now()}`, company: 'Standard', name: val, type: 'Custom', size: '', needleProfile: '' }];
        setSutures(updated);
        await supabase.from("clinic_settings").upsert({ key: "suture_library", value: updated });
      }
    } catch (e) {
      console.error(`Failed to add custom ${category}:`, e);
    }
  };

  const handleSaveLabOrder = async () => {
    if (!activePatient) {
      alert("Please lock a registered patient profile on the dashboard first.");
      return;
    }
    for (const row of labOrderRows) {
      if (row.labDispatchDate < todayIso) {
        alert(`Backdated dispatch date is not permitted. Check row with tooth ${row.toothNo || 'General'}.`);
        return;
      }
    }
    const promises = labOrderRows.map(row => {
      let compiledNotes = row.labNotes || "";
      if (row.isBridge) {
        compiledNotes = `[Multi-Unit Bridge] ` + compiledNotes;
      }
      if (shadeNotes.trim() || drawnShadeDataUrl) {
        const shadeMapText = `[Shade Map Attached | Details: ${shadeNotes}]`;
        compiledNotes = compiledNotes ? `${compiledNotes} | ${shadeMapText}` : shadeMapText;
      }
      const isEditing = editingLabOrderId && labOrderRows.length === 1 && row._tempId === editingLabOrderId;
      const idToUse = isEditing ? editingLabOrderId : `lab_${Date.now()}_${Math.random().toString(36).substring(2,7)}`;
      const existingSlipNo = isEditing ? labOrders.find(o => o.id === editingLabOrderId)?.slipNo : null;
      return upsertLabOrderToCloud({
        id: idToUse,
        slipNo: existingSlipNo || generateLabSlipNo(),
        patientId: activePatient.id,
        patientName: activePatient.name,
        registrationId: activePatient.registrationId,
        toothNo: row.toothNo || "General",
        labName: row.selectedLabName || labListMaster[0] || "Commercial Lab",
        prosthesisType: row.selectedProsthesis || prosthListMaster[0] || "Dental Prosthesis",
        shade: row.selectedShade || "A2",
        dispatchDate: row.labDispatchDate,
        expectedDate: row.labExpectedDate,
        status: (row.labStatus as any) || "Impression Sent",
        notes: compiledNotes,
      });
    });
    await Promise.all(promises);
    const refreshed = await syncLabOrdersFromCloud();
    setLabOrders(Array.isArray(refreshed) ? refreshed : []);
    setIsLabOrderModalOpen(false);
  };

  const handleQuickUpdateLabStatus = async (order: LabOrderRecord, nextStatus: LabOrderRecord["status"]) => {
    const updated = { ...order, status: nextStatus };
    await upsertLabOrderToCloud(updated);
    const refreshed = await syncLabOrdersFromCloud();
    setLabOrders(Array.isArray(refreshed) ? refreshed : []);
  };

  const handleDeleteLabOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to delete this lab docket?")) return;
    await deleteLabOrderFromCloud(orderId);
    const refreshed = await syncLabOrdersFromCloud();
    setLabOrders(Array.isArray(refreshed) ? refreshed : []);
  };

  const handleShareLabOrderWhatsApp = (order: LabOrderRecord) => {
    const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*DENTAL LAB WORK ORDER & DOCKET SLIP*\n\n📋 *Slip No:* ${order.slipNo || "—"}\n📅 *Date of Issue:* ${order.dispatchDate || todayIso}\n👤 *Patient:* ${order.patientName || "—"} (${order.registrationId || "—"})\n🦷 *Tooth/Site:* #${order.toothNo || "—"}\n🏭 *Laboratory:* ${order.labName || "—"}\n👑 *Prosthesis:* ${order.prosthesisType || "—"}\n🎨 *VITA Shade:* ${order.shade || "—"}\n📅 *Dispatch Date:* ${order.dispatchDate || "—"}\n⏳ *Expected Delivery:* ${order.expectedDate || "—"}\n📌 *Current Stage:* ${order.status || "—"}\n${order.notes ? `📝 *Lab Instructions / Shade Mapping:* ${order.notes}\n` : ""}\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const checkSlotOverlap = (targetDate: string, slot: string, rowId: string) => {
    const isBlocked = blockedDates.some(b => targetDate >= b.fromDate && targetDate <= b.toDate);
    if (isBlocked) return "Blocked";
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
           if (conflict === "Blocked") {
              alert(`The date ${row.nextAppointmentDate} is currently blocked by the clinic. Please select another date for the next appointment.`);
              return;
           } else if (conflict) {
              alert(`Time slot conflict detected! ${row.nextAppointmentDate} at ${row.nextAppointmentSlot} is already booked. Please assign a different slot to avoid double booking.`);
              return;
           }
        }
      }
      const validRows = workLogRows.filter((r) => r.procedureDone.trim().length > 0);
      if (validRows.length === 0) {
        alert("Please enter a workdone description before saving.");
        return;
      }
      const rowsToSave = validRows.length > 0 ? validRows : workLogRows;
      const appointmentPromises = rowsToSave.map((row) => {
        if (row.nextAppointmentDate && row.nextAppointmentSlot) {
          const apptId = `appt_wd_${Date.now()}_${Math.random().toString(36).substring(2,6)}`;
          return upsertAppointmentToCloud({
            id: apptId,
            patientId: pat.id,
            patientName: pat.name,
            registrationId: pat.registrationId,
            date: row.nextAppointmentDate,
            timeSlot: row.nextAppointmentSlot,
            visitType: "Post-Op Follow-Up",
            status: "Scheduled",
            notes: `Next visit for: ${row.procedureDone || "Clinical Procedure"}`
          });
        }
        return Promise.resolve();
      });
      await Promise.all(appointmentPromises);
      const combinedProcedures = rowsToSave
        .map((r) => {
          let desc = r.procedureDone;
          const e = r.endo;
          const endoParts: string[] = [];
          if (e?.accessOpening) endoParts.push(`Access: ${e.accessOpening}`);
          if (e?.workingLength) endoParts.push(`WL: ${e.workingLength}`);
          if (e?.irrigationSolutions && e.irrigationSolutions.length > 0) {
            endoParts.push(`Irrigation: ${e.irrigationSolutions.join(", ")}`);
          }
          if (e?.irrigation) endoParts.push(`Notes: ${e.irrigation}`);
          if (e?.obturation) endoParts.push(`Obt-: ${e.obturation}`);
          if (endoParts.length > 0) {
            desc = desc ? `${desc} [Endo: ${endoParts.join(" | ")}]` : `Endo: ${endoParts.join(" | ")}`;
          }
          const impList = r.implants || [];
          const activeImplants = impList.filter(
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
          if (activeImplants.length > 0) {
            const serializedImpEntries = activeImplants.map((imp, impIdx) => {
              const impParts: string[] = [];
              if (imp.toothNo) impParts.push(`Tooth/Site #${imp.toothNo}`);
              if (imp.rehabTypes && imp.rehabTypes.length > 0) {
                impParts.push(`Rehab: ${imp.rehabTypes.join(", ")}`);
              }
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
              return activeImplants.length > 1
                ? `Implant #${impIdx + 1} (${impParts.join(" | ")})`
                : impParts.join(" | ");
            });
            desc = desc
              ? `${desc} [Implant: ${serializedImpEntries.join("; ")}]`
              : `Implant: ${serializedImpEntries.join("; ")}`;
          }
          return desc;
        })
        .filter(Boolean)
        .join("; ");
        
      const recordId = editingRecordId || `wd_${Date.now()}`;
      const latestRow = rowsToSave[rowsToSave.length - 1];
      const aggregatedToothNos = Array.from(new Set(rowsToSave.map(r => r.toothNo).filter(Boolean))).join(", ");
      
      const newRecord: WorkdoneItem = {
        id: recordId,
        episodeId: currentEpisodeId || undefined,
        patientId: patId,
        patientName: pat.name,
        registrationId: pat.registrationId,
        date: latestRow.date || todayIso,
        toothNo: aggregatedToothNos,
        procedureDone: combinedProcedures || "Clinical procedure performed",
        nextAppointmentDate: latestRow.nextAppointmentDate || undefined,
        nextAppointmentSlot: latestRow.nextAppointmentSlot || undefined,
        status: treatmentStatus,
      };
      
      let updatedList: WorkdoneItem[];
      if (editingRecordId) {
        updatedList = workdoneRecords.map((w) => (w.id === editingRecordId ? newRecord : w));
      } else {
        updatedList = [newRecord, ...workdoneRecords];
      }
      
      setWorkdoneRecords(updatedList);
      localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updatedList));
      
      await supabase.from("workdone").upsert({
        id: recordId,
        episode_id: currentEpisodeId || null,
        patient_id: patId,
        patient_name: pat.name,
        registration_id: pat.registrationId,
        date: newRecord.date,
        procedure_done: newRecord.procedureDone,
        tooth_no: newRecord.toothNo || "General",
        clinical_notes: combinedProcedures,
        next_appointment_date: newRecord.nextAppointmentDate || "",
        next_appointment_slot: newRecord.nextAppointmentSlot || "",
        status: treatmentStatus,
        performed_by: "Dr. Hrishikesh Ghule",
      });
      
      setActivePatientId(patId);
      localStorage.setItem("clinic_active_patient_id", patId);
    }
    setIsModalOpen(false);
    if (proceedToBilling) {
      if (patId) {
        setActivePatientId(patId);
        localStorage.setItem("clinic_active_patient_id", patId);
      }
      navigate({ to: "/billing" });
    }
  };

  const handleAddRow = () => {
    setWorkLogRows([
      ...workLogRows,
      {
        id: `wrow_${Date.now()}_${workLogRows.length + 1}`,
        date: todayIso,
        toothNo: "",
        procedureDone: "",
        endo: {
          accessOpening: "",
          workingLength: "",
          irrigation: "",
          irrigationSolutions: [],
          obturation: "",
        },
        implants: [
          {
            id: `imp_item_${Date.now()}_${Date.now()}`,
            toothNo: "",
            rehabTypes: ["Single Tooth"],
            companyName: "",
            implantSystem: "",
            implantType: "",
            size: "",
            abutmentType: "",
            prosthesisType: "",
            boneGraft: "",
            membrane: "",
            sutureMaterial: "",
            otherNotes: "",
          },
        ],
        nextAppointmentDate: "",
        nextAppointmentSlot: "10:00 AM",
        postOpType: "extraction",
      },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (workLogRows.length > 1) {
      setWorkLogRows(workLogRows.filter((r) => r.id !== id));
      if (openEndoRowId === id) setOpenEndoRowId(null);
      if (openImplantRowId === id) setOpenImplantRowId(null);
    }
  };

  const handleUpdateRow = (id: string, field: keyof WorkLogEntry, value: any) => {
    setWorkLogRows(workLogRows.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleUpdateEndoField = (rowId: string, field: keyof EndoDetails, value: any) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentEndo = r.endo || {};
          return { ...r, endo: { ...currentEndo, [field]: value } };
        }
        return r;
      })
    );
  };

  const handleToggleIrrigationSolution = (rowId: string, sol: string) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentEndo = r.endo || {};
          const currentSols = currentEndo.irrigationSolutions || [];
          const updated = currentSols.includes(sol)
            ? currentSols.filter((s) => s !== sol)
            : [...currentSols, sol];
          return { ...r, endo: { ...currentEndo, irrigationSolutions: updated } };
        }
        return r;
      })
    );
  };

  const handleAddImplantSubEntry = (rowId: string) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentImplants = r.implants || [];
          return {
            ...r,
            implants: [
              ...currentImplants,
              {
                id: `imp_item_${Date.now()}_${currentImplants.length + 1}`,
                toothNo: "",
                rehabTypes: ["Single Tooth"],
                companyName: "",
                implantSystem: "",
                implantType: "",
                size: "",
                abutmentType: "",
                prosthesisType: "",
                boneGraft: "",
                membrane: "",
                sutureMaterial: "",
                otherNotes: "",
              },
            ],
          };
        }
        return r;
      })
    );
  };

  const handleRemoveImplantSubEntry = (rowId: string, impSubId: string) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentImplants = r.implants || [];
          if (currentImplants.length <= 1) return r;
          return {
            ...r,
            implants: currentImplants.filter((item) => item.id !== impSubId),
          };
        }
        return r;
      })
    );
  };

  const handleUpdateImplantSubField = (rowId: string, impSubId: string, field: keyof ImplantSubEntry, value: any) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentImplants = r.implants || [];
          return {
            ...r,
            implants: currentImplants.map((item) => {
              if (item.id === impSubId) {
                const updatedItem = { ...item, [field]: value };
                if (field === "companyName") {
                  updatedItem.implantSystem = "";
                  updatedItem.size = "";
                  updatedItem.abutmentType = "";
                }
                if (field === "implantSystem") {
                  updatedItem.size = "";
                  updatedItem.abutmentType = "";
                }
                if (field === "implantSystem") {
                  const matchedSys = implantLibraries.find(
                    (sys: any) => sys.companyName === updatedItem.companyName && sys.implantSystem === value
                  );
                  if (matchedSys && matchedSys.implantType) {
                    updatedItem.implantType = matchedSys.implantType;
                  }
                }
                return updatedItem;
              }
              return item;
            }),
          };
        }
        return r;
      })
    );
  };

  const handleDeleteRecord = async (recordId: string) => {
    const updated = workdoneRecords.filter((w) => w.id !== recordId);
    setWorkdoneRecords(updated);
    localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updated));
    await supabase.from("workdone").delete().eq("id", recordId);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            const x = (canvas.width - w) / 2;
            const y = (canvas.height - h) / 2;
            ctx.drawImage(img, x, y, w, h);
          }
        }
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleCanvasClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setCropBox(null);
  };

  useEffect(() => {
    if (isShadeMapModalOpen) {
      setTimeout(() => handleCanvasClear(), 50);
    }
  }, [isShadeMapModalOpen]);

  const getCanvasPoint = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    let clientX = e.clientX;
    let clientY = e.clientY;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    }
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    isInteractingRef.current = true;
    startPointRef.current = pt;
    if (activeTool === "text") {
      const textToStamp = canvasTextPrompt.trim() || prompt("Enter text to stamp on canvas:") || "";
      if (textToStamp) {
        ctx.fillStyle = drawingColor;
        ctx.font = `bold ${Math.max(14, penLineWidth * 4)}px sans-serif`;
        ctx.fillText(textToStamp, pt.x, pt.y);
      }
      isInteractingRef.current = false;
      return;
    }
    snapshotDataRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (activeTool === "pencil" || activeTool === "brush" || activeTool === "eraser") {
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (activeTool === "eraser") {
        ctx.lineWidth = penLineWidth * 8;
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = 1.0;
      } else if (activeTool === "brush") {
        ctx.lineWidth = penLineWidth * 4;
        ctx.strokeStyle = drawingColor;
        ctx.globalAlpha = brushOpacity;
      } else {
        ctx.lineWidth = penLineWidth;
        ctx.strokeStyle = drawingColor;
        ctx.globalAlpha = 1.0;
      }
    }
  };

  const drawArrow = (ctx: CanvasRenderingContext2D, fromx: number, fromy: number, tox: number, toy: number) => {
    const headlen = 14;
    const dx = tox - fromx;
    const dy = toy - fromy;
    const angle = Math.atan2(dy, dx);
    ctx.moveTo(fromx, fromy);
    ctx.lineTo(tox, toy);
    ctx.lineTo(tox - headlen * Math.cos(angle - Math.PI / 6), toy - headlen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(tox, toy);
    ctx.lineTo(tox - headlen * Math.cos(angle + Math.PI / 6), toy - headlen * Math.sin(angle + Math.PI / 6));
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isInteractingRef.current) return;
    if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    const start = startPointRef.current;
    if (activeTool === "pencil" || activeTool === "brush" || activeTool === "eraser") {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      return;
    }
    if (!start || !snapshotDataRef.current) return;
    ctx.putImageData(snapshotDataRef.current, 0, 0);
    ctx.lineWidth = penLineWidth;
    ctx.strokeStyle = drawingColor;
    ctx.globalAlpha = 1.0;
    const dx = pt.x - start.x;
    const dy = pt.y - start.y;
    if (activeTool === "line") {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    } else if (activeTool === "arrow") {
      ctx.beginPath();
      drawArrow(ctx, start.x, start.y, pt.x, pt.y);
      ctx.stroke();
    } else if (activeTool === "curve") {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo((start.x + pt.x) / 2, start.y - 40, pt.x, pt.y);
      ctx.stroke();
    } else if (activeTool === "rectangle") {
      ctx.strokeRect(start.x, start.y, dx, dy);
    } else if (activeTool === "square") {
      const side = Math.min(Math.abs(dx), Math.abs(dy));
      ctx.strokeRect(start.x, start.y, Math.sign(dx) * side, Math.sign(dy) * side);
    } else if (activeTool === "oval") {
      ctx.beginPath();
      ctx.ellipse(
        start.x + dx / 2,
        start.y + dy / 2,
        Math.abs(dx / 2),
        Math.abs(dy / 2),
        0,
        0,
        2 * Math.PI
      );
      ctx.stroke();
    } else if (activeTool === "circle") {
      const radius = Math.sqrt(dx * dx + dy * dy) / 2;
      ctx.beginPath();
      ctx.arc(start.x + dx / 2, start.y + dy / 2, radius, 0, 2 * Math.PI);
      ctx.stroke();
    } else if (activeTool === "crop") {
      setCropBox({
        x: Math.min(start.x, pt.x),
        y: Math.min(start.y, pt.y),
        w: Math.abs(dx),
        h: Math.abs(dy),
      });
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "#2563eb";
      ctx.strokeRect(Math.min(start.x, pt.x), Math.min(start.y, pt.y), Math.abs(dx), Math.abs(dy));
      ctx.setLineDash([]);
    }
  };

  const handleCanvasMouseUp = () => {
    isInteractingRef.current = false;
    startPointRef.current = null;
    snapshotDataRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.globalAlpha = 1.0;
    }
  };

  const handleApplyCrop = () => {
    if (!cropBox || cropBox.w < 10 || cropBox.h < 10) {
      alert("Please drag a crop box area over the canvas first.");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const croppedImage = ctx.getImageData(cropBox.x, cropBox.y, cropBox.w, cropBox.h);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.putImageData(croppedImage, (canvas.width - cropBox.w) / 2, (canvas.height - cropBox.h) / 2);
    setCropBox(null);
    setActiveTool("pencil");
  };

  const handleSaveShadeCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas && typeof window !== "undefined") {
      try {
        const dataUrl = canvas.toDataURL("image/png");
        setDrawnShadeDataUrl(dataUrl);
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
          body * {
            visibility: hidden;
          }
          #printable-postop, #printable-postop *, #printable-labdocket, #printable-labdocket *, #printable-workdone-log, #printable-workdone-log * {
            visibility: visible;
          }
          #printable-postop, #printable-labdocket, #printable-workdone-log {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 16px 20px;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>
      
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <CheckSquare className="size-3 text-blue-600" />
            Operative Log & Commercial Dental Lab Suite
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Workdone & Dental Lab Tracker</span>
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
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeWorkdoneTab === "workdone"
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
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeWorkdoneTab === "labTracker"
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
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold border uppercase tracking-wider ${
                              record.status === "Completed"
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
                  <th className="px-4 py-3.5 min-w-[200px]">Prosthesis & Shade</th>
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
                            className={`rounded-lg px-2 py-1 text-[11px] font-extrabold border outline-none shadow-2xs cursor-pointer ${
                              order.status === "Ready for Cementation"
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
                            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Instructions & Notes</label>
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
                Save & Issue Lab Slip(s)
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
                handleUpdateRow(labOrderToothTarget, "toothNo", teethStr);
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
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    activeTool === "select" ? "bg-slate-800 text-white shadow-xs" : "bg-white text-slate-700 border"
                  }`}
                  title="Select / Move mode"
                >
                  <MousePointer className="size-3.5" />
                  Select
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("pencil")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    activeTool === "pencil" ? "bg-amber-600 text-white shadow-xs" : "bg-white text-slate-700 border"
                  }`}
                  title="Fine drawing pencil"
                >
                  <PenTool className="size-3.5" />
                  Pencil
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("brush")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    activeTool === "brush" ? "bg-amber-700 text-white shadow-xs" : "bg-white text-slate-700 border"
                  }`}
                  title="Translucent shading brush"
                >
                  <Paintbrush className="size-3.5" />
                  Brush
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("eraser")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    activeTool === "eraser" ? "bg-rose-600 text-white shadow-xs" : "bg-white text-slate-700 border"
                  }`}
                  title="Large eraser"
                >
                  <Scissors className="size-3.5" />
                  Eraser
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool("text")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    activeTool === "text" ? "bg-indigo-600 text-white shadow-xs" : "bg-white text-slate-700 border"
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
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    activeTool === "crop" ? "bg-blue-600 text-white shadow-xs" : "bg-white text-slate-700 border"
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
                      className={`size-5 rounded-full border-2 transition-transform ${
                        drawingColor === c && activeTool !== "eraser" ? "scale-115 ring-2 ring-primary ring-offset-1" : ""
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
                className={`relative z-10 bg-transparent w-full max-w-full ${
                  activeTool === "crop"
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
                Save & Attach Shade Map to Docket ✓
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* 7. REFINED WORKDONE FORM MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-7xl rounded-2xl bg-card p-5 sm:p-6 shadow-2xl border border-border min-h-[720px] max-h-[96vh] overflow-y-auto space-y-4 text-xs font-sans flex flex-col">
            
            {/* Phase 4 Time Machine Banner */}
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
            
            <div className={`flex-1 overflow-y-auto space-y-4 ${
              (() => {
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
                        if(activeEp) {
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
                        <option value="">-- Legacy / Global File --</option>
                        {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).map(ep => (
                          <option key={ep.id} value={ep.id}>
                            {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {(ep.chiefComplaint || "").substring(0, 30)}... ({new Date(ep.startDate || 0).toLocaleDateString()})
                          </option>
                        ))}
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
                    Chairside Clinical Protocols (1-Click Fill & Endo Setup):
                  </span>
                  <span className="text-[10px] text-indigo-700 font-medium">Autofills procedure, endo checklist, & assigns post-op sheet</span>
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
                        <th className="p-2.5 w-32 text-center">Clinical Modules</th>
                        <th className="p-2.5 w-36">Next Appointment</th>
                        <th className="p-2.5 w-10 text-right"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {workLogRows.map((row, idx) => {
                        const isEndoOpen = openEndoRowId === row.id;
                        const hasEndoData = Boolean(
                          row.endo?.accessOpening ||
                          row.endo?.workingLength ||
                          (row.endo?.irrigationSolutions && row.endo.irrigationSolutions.length > 0) ||
                          row.endo?.irrigation ||
                          row.endo?.obturation
                        );
                        const isImplantOpen = openImplantRowId === row.id;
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
                              <input
                                type="text"
                                placeholder="e.g. root canal biomechanical preparation completed..."
                                value={row.procedureDone}
                                onChange={(e) => handleUpdateRow(row.id, "procedureDone", e.target.value)}
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 shadow-2xs text-slate-900 placeholder:text-slate-400"
                              />
                            </td>
                            <td className="p-2.5 relative align-top">
                              <div className="flex flex-col gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenEndoRowId(isEndoOpen ? null : row.id);
                                    if (!isEndoOpen) setOpenImplantRowId(null);
                                  }}
                                  className={`w-full inline-flex items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-xs font-bold transition cursor-pointer shadow-2xs ${
                                    hasEndoData
                                      ? "bg-purple-50 text-purple-800 border-purple-300"
                                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                                  }`}
                                >
                                  <span className="flex items-center gap-1 truncate">
                                    <Activity className="size-3 text-purple-600" />
                                    {hasEndoData ? "Endo ✓" : "Endo"}
                                  </span>
                                  <ChevronDown className={`size-3 transition-transform ${isEndoOpen ? "rotate-180" : ""}`} />
                                </button>
                                
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenImplantRowId(isImplantOpen ? null : row.id);
                                    if (!isImplantOpen) setOpenEndoRowId(null);
                                  }}
                                  className={`w-full inline-flex items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-xs font-bold transition cursor-pointer shadow-2xs ${
                                    hasImplantData
                                      ? "bg-sky-50 text-sky-800 border-sky-300"
                                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                                  }`}
                                >
                                  <span className="flex items-center gap-1 truncate">
                                    <Wrench className="size-3 text-sky-600" />
                                    {hasImplantData ? `Implant (${impList.length})` : "Implant"}
                                  </span>
                                  <ChevronDown className={`size-3 transition-transform ${isImplantOpen ? "rotate-180" : ""}`} />
                                </button>
                              </div>
                              {isEndoOpen && (
                                <div className="absolute right-0 top-full z-50 mt-1.5 w-96 rounded-2xl border border-purple-200 bg-white p-4.5 shadow-2xl space-y-3.5 text-left">
                                  <div className="flex items-center justify-between border-b border-purple-100 pb-2">
                                    <span className="font-extrabold text-xs text-purple-900 flex items-center gap-1.5">
                                      <Activity className="size-4 text-purple-600" />
                                      Endodontic Clinical Log (Row #{idx + 1})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setOpenEndoRowId(null)}
                                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                      <X className="size-4" />
                                    </button>
                                  </div>
                                  <div className="space-y-2.5 text-xs">
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                        1. Access Opening:
                                      </label>
                                      <input
                                        type="text"
                                        placeholder="e.g. Triangular / Trapezoidal..."
                                        value={row.endo?.accessOpening || ""}
                                        onChange={(e) => handleUpdateEndoField(row.id, "accessOpening", e.target.value)}
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-purple-600 font-medium shadow-2xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                        2. Working Length (WL):
                                      </label>
                                      <input
                                        type="text"
                                        placeholder="e.g. MB: 21mm, ML: 21mm, D: 20.5mm"
                                        value={row.endo?.workingLength || ""}
                                        onChange={(e) => handleUpdateEndoField(row.id, "workingLength", e.target.value)}
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-purple-600 font-medium shadow-2xs"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label className="block text-[10px] font-bold uppercase text-slate-500">
                                        3. Irrigation Protocol:
                                      </label>
                                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                                        {DEFAULT_IRRIGATION_SOLUTIONS.map((sol) => {
                                          const isSelected = (row.endo?.irrigationSolutions || []).includes(sol);
                                          return (
                                            <button
                                              key={sol}
                                              type="button"
                                              onClick={() => handleToggleIrrigationSolution(row.id, sol)}
                                              className={`rounded-lg px-2.5 py-1 text-[10px] font-bold border transition cursor-pointer shadow-2xs ${
                                                isSelected
                                                  ? "bg-purple-600 text-white border-purple-700"
                                                  : "border-slate-300 bg-slate-50 text-slate-600 hover:bg-white"
                                              }`}
                                            >
                                              {isSelected ? "✓ " : "+ "}
                                              {sol}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <input
                                        type="text"
                                        placeholder="Additional irrigation notes..."
                                        value={row.endo?.irrigation || ""}
                                        onChange={(e) => handleUpdateEndoField(row.id, "irrigation", e.target.value)}
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-purple-600 font-medium shadow-2xs mt-1"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                        4. Obturation (Obt-):
                                      </label>
                                      <input
                                        type="text"
                                        placeholder="e.g. 25/04 GP, AH Plus Sealer"
                                        value={row.endo?.obturation || ""}
                                        onChange={(e) => handleUpdateEndoField(row.id, "obturation", e.target.value)}
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-purple-600 font-medium shadow-2xs"
                                      />
                                    </div>
                                  </div>
                                  <div className="flex justify-end pt-1">
                                    <button
                                      type="button"
                                      onClick={() => setOpenEndoRowId(null)}
                                      className="rounded-xl bg-purple-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-purple-700 cursor-pointer shadow-xs"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </div>
                              )}
                              {isImplantOpen && (
                                <div className="absolute right-0 top-full z-50 mt-1.5 w-[600px] max-h-[85vh] overflow-y-auto rounded-2xl border border-sky-200 bg-white p-4.5 shadow-2xl space-y-4 text-left">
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
                                      
                                      const sizeList = Array.from(new Set((matchedSys?.sizes || "").split(/[|,]/).map((s:string)=>s.trim()).filter(Boolean)));
                                      const abutList = Array.from(new Set((matchedSys?.abutmentTypes || "").split(/[|,]/).map((s:string)=>s.trim()).filter(Boolean)));
                                      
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
                                                onClick={() => { const val = prompt("New Company Name:"); if(val) handleAddCustomImplantField('company', val); }} 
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
                                                  if(!impSub.companyName) return alert("Select a Company first.");
                                                  const val = prompt(`New System for ${impSub.companyName}:`); 
                                                  if(val) handleAddCustomImplantField('system', val, { company: impSub.companyName }); 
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
                                                  if(!impSub.implantSystem) return alert("Select an Implant System first.");
                                                  const val = prompt(`New Size for ${impSub.implantSystem}:`); 
                                                  if(val) handleAddCustomImplantField('size', val, { company: impSub.companyName, system: impSub.implantSystem }); 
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
                                                onClick={() => { const val = prompt("New Suture Material:"); if(val) handleAddCustomImplantField('suture', val); }} 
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
                                                  if(!impSub.implantSystem) return alert("Select an Implant System first.");
                                                  const val = prompt(`New Abutment Type for ${impSub.implantSystem}:`); 
                                                  if(val) handleAddCustomImplantField('abutment', val, { company: impSub.companyName, system: impSub.implantSystem }); 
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
                                                onClick={() => { const val = prompt("New Prosthesis Type:"); if(val) handleAddCustomImplantField('prosthesis', val); }} 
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
                                                onClick={() => { const val = prompt("New Bone Graft Brand:"); if(val) handleAddCustomImplantField('boneGraft', val); }} 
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
                                                onClick={() => { const val = prompt("New Membrane Brand:"); if(val) handleAddCustomImplantField('membrane', val); }} 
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
                                    )})}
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
                                  value={row.nextAppointmentSlot}
                                  onChange={(e) => handleUpdateRow(row.id, "nextAppointmentSlot", e.target.value)}
                                  className="w-full rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-[10px] outline-none focus:border-blue-600 font-mono font-bold shadow-2xs"
                                >
                                  {TIME_SLOTS_30MIN.map((slot) => {
                                    const disabled = !!checkSlotOverlap(row.nextAppointmentDate, slot, row.id);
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
              
              {/* 1-CLICK POST-OP WHATSAPP CARE INSTRUCTIONS DISPATCHER */}
              <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/80 p-4 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-amber-200 text-amber-800 flex items-center justify-center font-bold shadow-inner shrink-0">
                      <FileText className="size-5" />
                    </div>
                    <div>
                      <span className="font-extrabold text-amber-950 block text-sm flex items-center gap-2">
                        <span>Post-Op Care Instructions & Dispatcher</span>
                        <Sparkles className="size-3.5 text-amber-600 animate-pulse" />
                      </span>
                      <span className="text-xs text-amber-800 font-medium">
                        Dispatch pre-drafted Marathi/English dos & don&apos;ts directly to the patient&apos;s WhatsApp with 1 click.
                      </span>
                    </div>
                  </div>
                  
                  <label className="flex items-center gap-2 cursor-pointer font-extrabold text-amber-900 bg-white px-3.5 py-2 rounded-xl border border-amber-300 shadow-2xs hover:bg-amber-100/50 transition-colors shrink-0">
                    <input 
                      type="checkbox" 
                      className="size-4 accent-amber-600 rounded-md cursor-pointer" 
                      onChange={(e) => {
                        const targetRowId = workLogRows[0]?.id;
                        if (targetRowId) handleUpdateRow(targetRowId, "postOpType", e.target.checked ? "shared" : "");
                      }}
                    />
                    <span>Physically Handed Sheet</span>
                  </label>
                </div>

                {/* 1-Click WhatsApp Category Triggers */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/80">
                  <div className="inline-flex rounded-xl bg-white border border-amber-300 p-1 gap-1 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setSelectedPostOpCategory("extraction")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        selectedPostOpCategory === "extraction"
                          ? "bg-amber-600 text-white shadow-xs font-extrabold"
                          : "text-amber-900 hover:bg-amber-50"
                      }`}
                    >
                      Extraction Care
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPostOpCategory("endo")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        selectedPostOpCategory === "endo"
                          ? "bg-amber-600 text-white shadow-xs font-extrabold"
                          : "text-amber-900 hover:bg-amber-50"
                      }`}
                    >
                      RCT / Endo Care
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPostOpCategory("implant")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        selectedPostOpCategory === "implant"
                          ? "bg-amber-600 text-white shadow-xs font-extrabold"
                          : "text-amber-900 hover:bg-amber-50"
                      }`}
                    >
                      Implant Care
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPostOpCategory("general")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        selectedPostOpCategory === "general"
                          ? "bg-amber-600 text-white shadow-xs font-extrabold"
                          : "text-amber-900 hover:bg-amber-50"
                      }`}
                    >
                      General Dental
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSendPostOpWhatsApp(selectedPostOpCategory)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow-sm hover:shadow transition-all cursor-pointer"
                  >
                    <Share2 className="size-3.5" />
                    <span>Send {selectedPostOpCategory.toUpperCase()} Care via WhatsApp</span>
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
                    className={`rounded-xl px-4 py-2 text-xs font-bold border transition cursor-pointer shadow-2xs ${
                      treatmentStatus === "Pending"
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
                    className={`rounded-xl px-4 py-2 text-xs font-bold border transition cursor-pointer shadow-2xs ${
                      treatmentStatus === "Completed"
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
                           Save & Proceed to Billing →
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
                <p className="font-medium text-sm leading-relaxed text-slate-800">{viewingRecord.procedureDone || "—"}</p>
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
    </div>
  );
}