import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  CheckSquare, Plus, Search, Printer, Share2, X, ArrowLeft, Save, CalendarCheck,
  Activity, ChevronDown, FileText, Loader2, Wrench, Layers, Trash2, Scissors,
  Sparkles, Grid, Zap, Truck, Palette, Image as ImageIcon, Check, PenTool,
  RotateCcw, Lock, Upload, Type, MousePointer, Paintbrush, Minus, MoveRight,
  Maximize2, Square, Circle, Crop, Clock, FolderOpen, Edit2, BookmarkPlus, CheckCircle2,
  Phone
} from "lucide-react";
import {
  getActivePatientId, setActivePatientId, Patient, WorkdoneItem, syncPatientsFromCloud, syncWorkdoneFromCloud,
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
  upsertPatientToCloud,
  safeGetItem,
  hydrateClinicStore
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { FollowUpModal } from "@/components/FollowUpModal";
import { ToothSelectorModal } from "@/components/ToothSelectorModal";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { UniversalWhatsAppHub, directLaunchClinicWhatsApp } from "@/components/UniversalWhatsAppHub";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { getClinicLocalDate } from "@/lib/clinicalDecisionRules";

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

const WORKDONE_PROTOCOLS_STORAGE_KEY = "clinic_workdone_custom_protocols";

const DEFAULT_WORKDONE_PROTOCOLS = [
  { 
    id: "p1", 
    name: "Molar RCT", 
    desc: "Procedure Steps:\n• Local anesthesia - Infiltration / Nerve Block IANB / Mental / Infra-Orbital Nerve Block with 2% Lignocaine with 1:80,000 Adrenaline or 4% Articaine with 1:1,00,000 Adrenaline.\n• Isolation - Rubber dam isolation achieved.\n• Access opening & all canal orifices located under Dental Operating Microscope / Loupes (3x Magnification).\n• Pre-Endo - Build up done with Liquid-dam.\n• Working length established using #8/#10K-Files & J Morita Electronic Apex Locator (EAL) and verified with RVG.\n• BMP - completed up to 4% / 6% Taper Rotary files with copious irrigation of 5% NaOCl with Intra-Canal Heating and 17% EDTA with sonic activation - 1min/Canal. Canals dried with sterile paper points.\n• Obturation - done using Resin Based / Bioceramic Root Canal Sealer and single-cone / warm vertical technique with Downpack and Backfill method.\n• Chamber cleaned with 99% Iso-Propyl Alcohol.\n• Deep Margin Acquisition - Cervical tooth margins acquired with Gingivectomy with RF Cautery.\n• Haemostasis - AlCl3 Hemostatic liquid.\n• Matricing - Sectional Matrix / Saddle Matrix / Tofflemire with adapted Straight metal Band Adapted with Wedge & Teflon and Palodent V3 Ring.\n• Post-Obturative Composite restoration – 1. Purple Flow on Floor & Orifices + 2. 3M Filtek Supreme Flow 3. Shofu Bulkfill / 3M Filtek Z350 XT for core build up.\n\nPost-Op Advise:\n• Avoid hard/sticky food for 24 hours.\n• Prescribed Analgesics SOS.\n• Explained need for full coverage crown." 
  },
  { 
    id: "p2", 
    name: "Routine Extraction", 
    desc: "Procedure Done:\n• Local anesthesia (Lignocaine 2% with Adrenaline) given.\n• Atraumatic extraction completed under aseptic conditions without fracture of cortical plates.\n• Socket debridement done, irrigated with sterile saline.\n• Firm pressure pack placed with sterile gauze.\n\nPost-Op Instructions:\n• Keep gauze pack pressed for 45 minutes.\n• Do not spit, rinse, or drink hot fluids for 24 hours.\n• Soft and cold diet advised.\n• Cold compress externally.\n• Prescribed antibiotics and analgesics." 
  },
  { 
    id: "p3", 
    name: "Composite Restoration", 
    desc: "Procedure Steps:\n• Caries Excavation under Dental operating Microscope / Magnification Loupes (3X).\n• Deep Caries close to pulp is excavated with sharp Spoon Excavator until all soft dentin could be removed and hard Dentin is exposed.\n• No Direct pulp Exposure / Pulpal Exposure noted - Informed to patient.\n• Cavity disinfected with 2% CHX pellet for 1min.\n• Pulp capping completed with Theracal LC and light cured for 40sec.\n• DME - Gingivectomy with RF Cautery to expose cervical subgingival tooth margin.\n• Hemostasis - AlCl3 liquid.\n• Matricing - Sectional / Saddle / Mylar Matrix / Tofflemire band with modified Straight metal band adapted with wedge and Teflon.\n• Etching - Selective Enamel Etching - 20sec.\n• Bonding - 3M Universal Bond applied with microbrush, scrubbed for 10sec, air dried, cured for 20sec.\n• Composite - 3M Filtek Supreme Flow + 3M Z350XT A2B - Incremental build up - cured for 20sec.\n• High points removed.\n• Finishing & Polishing - Shofu Composite Polishing Kit + 3M Soflex Yellow (Fine) discs in slow speed Handpiece." 
  },
  { 
    id: "p4", 
    name: "Ultrasonic Scaling", 
    desc: "Procedure Done:\n• Full mouth ultrasonic supra and subgingival scaling done to remove calculus and extrinsic stains.\n• Polishing completed with fine prophylaxis paste.\n• Advised chlorhexidine mouthwash 0.2% twice daily for 7 days.\n• Instructed proper modified Bass brushing technique." 
  },
  { 
    id: "p5", 
    name: "Crown Cementation", 
    desc: "Procedure Steps:\n• Try-in checked for marginal fit, contacts & occlusion.\n• Cemented with Type I resin-modified GIC." 
  },
  { 
    id: "p6", 
    name: "Flap Surgery", 
    desc: "Procedure Steps:\n• Full thickness flap reflected.\n• Debridement done.\n• Irrigated with betadine/saline.\n• Sutured with 3-0 silk." 
  }
];

const DEFAULT_DENTAL_LABS = ["Sai Dental Lab Latur", "Creative Dental Lab Ambajogai", "Pearl Dental Lab Mumbai", "DentCare Dental Lab"];
const DEFAULT_PROSTHESIS_TYPES = [
  "Zirconia Monolithic Crown (Multi-Layer / Katana ML)", "Zirconia Ultra-Translucent Anterior Aesthetic Crown", "Zirconia High-Strength Posterior Molar Crown (1200 MPa)", "Zirconia Multi-Unit Bridge (Solid Milled)", "PFZ - Porcelain Veneered Zirconia (E-max Ceram Layered)", "IPS E-max CAD Ceramic Crown / Monolithic", "IPS E-max Aesthetic Veneer / Laminate", "IPS E-max Ceramic Inlay / Onlay", "DMLS PFM Crown (Laser Sintered Cobalt-Chrome)", "Premium Ceramic PFM Crown (CAD/CAM Milled)", "Full Cast Metal Crown (Nickel-Free / Co-Cr)", "Full Cast Metal Multi-Unit Bridge", "Temporary PMMA Milled Crown / Trial Bridge", "Maryland Resin-Bonded Bridge (Ceramic / Metal Wings)", "Implant Screw-Retained Zirconia Crown (with Ti-Base)", "Implant Cement-Retained Zirconia Crown", "Implant Screw-Retained PFM Crown", "Implant Cement-Retained PFM Crown", "Implant Custom Titanium Abutment + Zirconia Crown", "Implant Ti-Base Multi-Unit Bridge (Screw Retained)", "Implant MUA Supported Full Arch Prosthesis (All-on-4/6)", "Implant Czar Ti-Hybrid Milled Bar (Screw Retained)", "Implant Hader / Dolder Bar Supported Overdenture", "Implant Ball / Locator Supported Overdenture", "Cast Partial Denture - Bego / Wironit Framework", "Cast Partial Denture with Precision Attachments", "Flexible Partial Denture (Valplast / Lucitone FRS)", "Complete Denture - BPS High-Impact Injection Milled", "Complete Denture - Lucitone 199 Premium Acrylic", "Complete Denture - Standard High-Impact", "Clear Aligners Setup / Retainer Splint", "Night Guard / Occlusal Splint (Dual Laminate)"
];

// 🌟 MasterEntries शी थेट जोडणाऱ्या अचूक कीज (Exact Single Source of Truth Keys)
export const getStoredLabs = (): string[] => {
  try {
    const raw = localStorage.getItem("clinic_dental_labs_master") || localStorage.getItem("clinic_dental_labs");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((l: any) => typeof l === "string" ? l : (l.name || l.labName)).filter(Boolean);
      }
    }
  } catch {}
  return DEFAULT_DENTAL_LABS;
};

export const getStoredProsthesis = (): string[] => {
  try {
    const raw = localStorage.getItem("clinic_prosthesis_types_master") || localStorage.getItem("clinic_prosthesis_types");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((p: any) => typeof p === "string" ? p : (p.name || p.title)).filter(Boolean);
      }
    }
  } catch {}
  return DEFAULT_PROSTHESIS_TYPES;
};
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
// EMAX (LiDiSi) ONLAY / VENEER BONDING PRESETS
const EMAX_TRY_IN = [
  "Dry fit Try-in checked for marginal adaptation & contacts"
];
const EMAX_ISOLATION = [
  "Strict Rubber Dam Isolation applied for adhesive bonding"
];
const EMAX_RESTORATION_PREP = [
  "Cleaned with Ivoclean, washed & air-dried",
  "Etched with 5% buffered HF Acid for 20 sec",
  "Etched with 10% buffered HF Acid for 10 sec",
  "Cleaned with 37% Phosphoric Acid for 60 sec to clear salts, washed & dried",
  "Silane Coupling Agent applied & air-dried"
];
const EMAX_TOOTH_PREP = [
  "Tooth cleaned with pumice & prophy cup",
  "Air-blasted with Aluminium Tri-Hydroxide",
  "Etching with 37% Phosphoric Acid, washed & air-dried",
  "Silane applied & air-dried on exposed ceramic/tooth",
  "Dual-cure bonding agent mixed & applied",
  "Light-cure adhesive bond applied & air-thinned"
];
const EMAX_BONDING_FINISH = [
  "Bonding with Dual Cure Resin Cement",
  "Bonding with Light Cure Veneer Resin",
  "Interdental cleaning done with dental floss",
  "Light-cured all surfaces (Facial, Lingual, Occlusal) for 60 sec each",
  "Excess resin removed with sharp #12 BP blade & dental floss",
  "Finishing & polishing completed with fine diamond burs & polishing paste"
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
  splintChoice?: "Splinted" | "Separate" | "";
  selectedLabName: string;
  selectedCategory: string;
  selectedProsthesis: string;
  teethType: string;
  shadeSystem?: "classical" | "3dmaster" | "custom";
  selectedShade: string;
  shadeCervical: string;
  shadeMiddle: string;
  shadeIncisal: string;
  characterization: string;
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
  // 🛡️ SQA TIMEZONE FIX: Extract strict IST local date 
  const _d = new Date();
  const todayIso = `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, "0")}-${String(_d.getDate()).padStart(2, "0")}`;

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
      // 🌟 SQA FIX: Use safeGetItem to read from IndexedDB/Memory instead of raw localStorage
      const saved = safeGetItem(LAB_ORDERS_KEY);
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

  // 🌟 Work Done आणि Lab Tracker स्विच करण्यासाठी टॅब स्टेट
  const [activeMainTab, setActiveMainTab] = useState<"workdone" | "labTracker">("workdone");
  const [labFilterStatus, setLabFilterStatus] = useState<string>("All");
  const [labSearchTerm, setLabSearchTerm] = useState<string>("");

  // ⚡ डायनामिक क्लिनिकल प्रोटोकॉल्स स्टेट (डॉक्टरांच्या स्वतःच्या भाषेनुसार एडिटेबल व प्राधान्यक्रम बदलण्यासाठी)
  const [protocolsList, setProtocolsList] = useState<Array<{ id: string; name: string; desc: string }>>(() => {
    try {
      const saved = localStorage.getItem(WORKDONE_PROTOCOLS_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_WORKDONE_PROTOCOLS;
    } catch {
      return DEFAULT_WORKDONE_PROTOCOLS;
    }
  });

  const [isProtocolManagerOpen, setIsProtocolManagerOpen] = useState(false);
  const [editingProtocolId, setEditingProtocolId] = useState<string | null>(null);
  const [protoFormName, setProtoFormName] = useState("");
  const [protoFormDesc, setProtoFormDesc] = useState("");

  const saveProtocolsToDisk = (updated: Array<{ id: string; name: string; desc: string }>) => {
    setProtocolsList(updated);
    try {
      localStorage.setItem(WORKDONE_PROTOCOLS_STORAGE_KEY, JSON.stringify(updated));
      supabase.from("clinic_settings").upsert({ key: "workdone_custom_protocols", value: updated }).then();
    } catch (e) {}
  };

  // Interactive Clinical Module UI States
  const [fileRetrievalMasterSteps, setFileRetrievalMasterSteps] = useState<string[]>(FILE_RETRIEVAL_DEFAULT_STEPS);
  const [compositeDmeMasterSteps, setCompositeDmeMasterSteps] = useState<string[]>(COMPOSITE_DME_DEFAULT_STEPS);
  const [openEndoRowId, setOpenEndoRowId] = useState<string | null>(null);
  const [openFileRetrievalRowId, setOpenFileRetrievalRowId] = useState<string | null>(null);
  // 🎯 ज्या ओळीवर कर्सर आहे ती ओळ लक्षात ठेवण्यासाठी ॲक्टिव्ह रो आयडी
  const [activeFocusedRowId, setActiveFocusedRowId] = useState<string | null>(null);
  const [openCompositeDmeRowId, setOpenCompositeDmeRowId] = useState<string | null>(null);
  const [openReRctRowId, setOpenReRctRowId] = useState<string | null>(null);
  const [openEmaxRowId, setOpenEmaxRowId] = useState<string | null>(null);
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

  // Searchable Master Lists (सर्व संभाव्य कीज तपासणारा खात्रीशीर कोड)
  const getStoredLabs = (): string[] => {
    try {
      const keys = ["clinic_dental_labs_master", "clinic_commercial_dental_labs", "clinic_dental_labs", "clinic_dental_labs_list"];
      for (const k of keys) {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const list = parsed.map((l: any) => typeof l === "string" ? l : (l.name || l.labName || l.title)).filter(Boolean);
            if (list.length > 0) return list;
          }
        }
      }
    } catch {}
    return DEFAULT_DENTAL_LABS;
  };

  const getStoredProsthesis = (): string[] => {
    try {
      const keys = [
        "clinic_prosthesis_types_master",
        "clinic_prosthesis_work_order_options",
        "clinic_prosthesis_options",
        "clinic_prosthesis_types",
        "clinic_custom_prosthesis_types",
        "clinic_prosthesis_master",
        "clinic_master_prosthesis"
      ];
      for (const k of keys) {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const list = parsed.map((p: any) => {
              if (typeof p === "string") return p;
              return p?.name || p?.title || p?.label || p?.prosthesis || "";
            }).filter(Boolean);
            if (list.length > 0) return list;
          }
        }
      }
    } catch {}
    return DEFAULT_PROSTHESIS_TYPES;
  };

  const [labListMaster, setLabListMaster] = useState<string[]>(getStoredLabs);
  const [prosthListMaster, setProsthListMaster] = useState<string[]>(getStoredProsthesis);
  const [shadeListMaster, setShadeListMaster] = useState<string[]>([]);
  const [initialStagesList, setInitialStagesList] = useState<string[]>(DEFAULT_INITIAL_STAGES);
  const [labInstructionsList, setLabInstructionsList] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("clinic_lab_instructions");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_INSTRUCTIONS;
  });
  const [implantProsthesisList, setImplantProsthesisList] = useState<string[]>(DEFAULT_IMPLANT_PROSTHESIS);

  // Canvas Shade Mapper State with Undo & 9-Part Grid
  const [isShadeMapModalOpen, setIsShadeMapModalOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<
    "select" | "pencil" | "brush" | "eraser" | "text" | "line" | "arrow" | "curve" | "rectangle" | "square" | "oval" | "circle" | "crop" | "grid9"
  >("pencil");
  const [drawingColor, setDrawingColor] = useState("#d97706");
  const [penLineWidth, setPenLineWidth] = useState(3);
  const [brushOpacity, setBrushOpacity] = useState(0.4);
  const [drawnShadeDataUrl, setDrawnShadeDataUrl] = useState<string | null>(null);
  const [shadeNotes, setShadeNotes] = useState("");
  const [canvasTextPrompt, setCanvasTextPrompt] = useState("");
  const [cropBox, setCropBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [undoStack, setUndoStack] = useState<ImageData[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isInteractingRef = useRef(false);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotDataRef = useRef<ImageData | null>(null);

  // Form State (Synced with Master Entries Library)
  const [isSavingWorkdone, setIsSavingWorkdone] = useState(false);
  const [implantLibraries, setImplantLibraries] = useState<any[]>(() => {
    try {
      const s = localStorage.getItem("clinic_implant_library_master");
      return s ? JSON.parse(s) : [];
    } catch { return []; }
  });
  const [boneGrafts, setBoneGrafts] = useState<any[]>(() => {
    try {
      const s = localStorage.getItem("clinic_bone_graft_library_master");
      return s ? JSON.parse(s) : [];
    } catch { return []; }
  });
  const [membranes, setMembranes] = useState<any[]>(() => {
    try {
      const s = localStorage.getItem("clinic_membrane_library_master");
      return s ? JSON.parse(s) : [];
    } catch { return []; }
  });
  const [sutures, setSutures] = useState<any[]>(() => {
    try {
      const s = localStorage.getItem("clinic_suture_library_master");
      return s ? JSON.parse(s) : [];
    } catch { return []; }
  });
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
    return Array.isArray(workdoneRecords) ? workdoneRecords.filter(Boolean) : [];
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

    // 🌟 MasterEntries मधून सर्व लॅब्स आणि प्रोस्थेसिस थेट लोड व सिंक करणे
    const syncMasterEntriesData = () => {
      try {
        const cleanLabs = getStoredLabs();
        if (cleanLabs.length > 0) setLabListMaster(cleanLabs);

        const cleanProsth = getStoredProsthesis();
        if (cleanProsth.length > 0) setProsthListMaster(cleanProsth);
      } catch (err) {
        console.error("Failed to sync master entries to lab work order:", err);
      }
    };

    syncMasterEntriesData();
    window.addEventListener("storage", syncMasterEntriesData);
    window.addEventListener("clinic_master_entries_updated", syncMasterEntriesData);

    async function loadCloudData() {
      try {
        // स्थानिक डेटा आधी सुरक्षितपणे लोड करणे
        const localSaved = localStorage.getItem(WORKDONE_STORAGE_KEY);
        let localItems: WorkdoneItem[] = [];
        if (localSaved) {
          try {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed) && parsed.length > 0) {
              localItems = parsed.filter(Boolean);
              setWorkdoneRecords(localItems); // स्क्रीनवर लगेच दाखवा
            }
          } catch {}
        }

        // 🌟 SQA FIX: Fetch Custom Protocols from Cloud
        const { data: cloudProts } = await supabase.from("clinic_settings").select("value").eq("key", "workdone_custom_protocols").maybeSingle();
        if (cloudProts?.value && Array.isArray(cloudProts.value) && cloudProts.value.length > 0) {
          setProtocolsList(cloudProts.value);
          localStorage.setItem(WORKDONE_PROTOCOLS_STORAGE_KEY, JSON.stringify(cloudProts.value));
        } else {
          // Fallback to defaults if list is completely empty or deleted
          setProtocolsList(DEFAULT_WORKDONE_PROTOCOLS);
          localStorage.setItem(WORKDONE_PROTOCOLS_STORAGE_KEY, JSON.stringify(DEFAULT_WORKDONE_PROTOCOLS));
        }
        
        // 🌟 SQA FIX: Fetch Custom Lab Instructions from Cloud
        const { data: cloudInst } = await supabase.from("clinic_settings").select("value").eq("key", "lab_instructions").maybeSingle();
        if (cloudInst?.value && Array.isArray(cloudInst.value)) {
          setLabInstructionsList(cloudInst.value);
          localStorage.setItem("clinic_lab_instructions", JSON.stringify(cloudInst.value));
        }

        // सुप्राबेस क्लाऊडवरून फेच करणे
        const { data: workData, error } = await supabase
          .from("workdone")
          .select("*")
          .order("date", { ascending: false });

        if (!error && Array.isArray(workData) && workData.length > 0) {
          const cloudFormatted: WorkdoneItem[] = workData.map((d: any) => ({
            id: String(d.id),
            episodeId: d.episode_id || d.episodeId || undefined,
            patientId: String(d.patient_id || d.patientId || ""),
            patientName: d.patient_name || d.patientName || "",
            registrationId: d.registration_id || d.registrationId || "",
            date: d.date || (d.created_at ? d.created_at.split("T")[0] : todayIso),
            toothNo: d.tooth_no || d.toothNo || "General",
            procedureDone: d.procedure_done || d.procedureDone || d.clinical_notes || "Dental Treatment",
            clinicalNotes: d.clinical_notes || d.clinicalNotes || d.procedure_done || "",
            nextAppointmentDate: d.next_appointment_date || d.nextAppointmentDate || undefined,
            nextAppointmentSlot: d.next_appointment_slot || d.nextAppointmentSlot || d.nextAppointmentsSlot || undefined,
            status: d.status || "Completed",
            performedBy: d.performed_by || d.performedBy || "Dr. Hrishikesh Ghule",
            workLogRows: Array.isArray(d.work_log_rows) ? d.work_log_rows : []
          }));

          // क्लाऊड आणि लोकल एकत्र करणे
          const map = new Map<string, WorkdoneItem>();
          localItems.forEach((it) => { if (it?.id) map.set(String(it.id), it); });
          cloudFormatted.forEach((it) => { if (it?.id) map.set(String(it.id), it); });

          const finalMerged = Array.from(map.values()).sort(
            (a, b) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime()
          );

          setWorkdoneRecords(finalMerged);
          localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(finalMerged));
        }

        // 🌟 SQA FIX: Also sync Lab Orders from cloud when loading the workspace
        const freshAppts = await syncAppointmentsFromCloud().catch(() => []);
        if (Array.isArray(freshAppts)) setGlobalAppointments(freshAppts);
        const freshLabOrders = await syncLabOrdersFromCloud();
        if (Array.isArray(freshLabOrders) && freshLabOrders.length > 0) {
           setLabOrders(freshLabOrders);
        }

      } catch (err) {
        console.error("Cloud fetch network error, retaining local items:", err);
      } finally {
        setLoading(false);
      }
    }
    loadCloudData();
    return () => {
      window.removeEventListener("storage", syncMasterEntriesData);
      window.removeEventListener("clinic_master_entries_updated", syncMasterEntriesData);
    };
  }, [todayIso]);

  // Handle Event Triggers (बिना रिफ्रेश पेशंट व एपिसोड तात्काळ सिंक होणारे अचूक लिसनर्स)
  useEffect(() => {
    const handleTrigger = () => {
      let lockedId = "";
      if (typeof window !== "undefined") {
        lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      }
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        loadPlannedProceduresForPatient(lockedId);
      }
      if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
      openNewWorkdone(lockedId || "");
    };
    const handlePatientChange = () => {
      let lockedId = "";
      if (typeof window !== "undefined") {
        lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      }
      if (lockedId) {
        setSelectedPatientId(lockedId);
        loadPlannedProceduresForPatient(lockedId);
      }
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
      const directEditWorkdoneId = localStorage.getItem("clinic_direct_edit_workdone_id");
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
      }

      if (directEditWorkdoneId) {
        localStorage.removeItem("clinic_direct_edit_workdone_id");
        const matchWd = workdoneRecords.find((w) => String(w.id) === String(directEditWorkdoneId));
        if (matchWd) {
          loadExistingWorkdoneIntoForm(matchWd);
        } else {
          openNewWorkdone(lockedId || "");
        }
      } else if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_workdone");
        openNewWorkdone(lockedId || "");
      }
    }
  }, [loading]);

  const [structuredPlannedProcs, setStructuredPlannedProcs] = useState<{ id: string; name: string; tooth: string; status: string; planId: string }[]>([]);

  const loadPlannedProceduresForPatient = (patId: string) => {
    if (!patId) {
      setPlannedProcedures([]);
      setStructuredPlannedProcs([]);
      return;
    }
    try {
      const savedPlans = localStorage.getItem(TREATMENT_PLANS_KEY);
      if (!savedPlans) return;
      const plans = JSON.parse(savedPlans);
      if (!Array.isArray(plans)) return;
      const patientPlans = plans.filter((p: any) => String(p.patient_id || p.patientId) === String(patId));
      const procsList: { id: string; name: string; tooth: string; status: string; planId: string }[] = [];
      const labelStrings: string[] = [];

      patientPlans.forEach((plan: any) => {
        let procsArray = plan.procedures;
        if (!Array.isArray(procsArray) && Array.isArray(plan.items)) procsArray = plan.items;
        if (!Array.isArray(procsArray) && Array.isArray(plan.patientPreferredProcedures)) procsArray = plan.patientPreferredProcedures;

        if (Array.isArray(procsArray)) {
          procsArray.forEach((pr: any, pIdx: number) => {
            const name = pr.procedure || pr.procedureName || pr.treatmentName || "Dental Procedure";
            const tooth = String(pr.toothNo || pr.tooth || "").trim();
            const status = pr.status || "Pending";
            const id = pr.id || `pl_pr_${plan.id}_${pIdx}`;
            
            procsList.push({ id, name, tooth, status, planId: String(plan.id) });
            labelStrings.push(`${name}${tooth ? ` (#${tooth})` : ""}`);
          });
        }
      });

      setStructuredPlannedProcs(procsList);
      setPlannedProcedures(Array.from(new Set(labelStrings)));
    } catch (e) {
      console.error("Error loading planned procedures:", e);
    }
  };

  const handleApplyPlannedProcedure = (planned: { id: string; name: string; tooth: string }) => {
    setWorkLogRows((prevRows) => {
      if (prevRows.length === 0) return prevRows;

      // १. कर्सर असलेली ओळ शोधणे, किंवा पहिली रिकामी ओळ, किंवा पहिली ओळ
      let targetId = activeFocusedRowId;
      if (!targetId || !prevRows.some((r) => r.id === targetId)) {
        const emptyRow = prevRows.find((r) => !r.procedureDone || r.procedureDone.trim() === "");
        targetId = emptyRow ? emptyRow.id : prevRows[0].id;
      }

      return prevRows.map((r) => {
        if (r.id === targetId) {
          const currentDesc = r.procedureDone ? `${r.procedureDone}\n• ${planned.name}` : planned.name;
          const mergedTooth = r.toothNo
            ? (planned.tooth && !r.toothNo.includes(planned.tooth) ? `${r.toothNo}, ${planned.tooth}` : r.toothNo)
            : planned.tooth;
          return { ...r, toothNo: mergedTooth, procedureDone: currentDesc };
        }
        return r;
      });
    });
  };

  const applyWorkdoneProtocol = (protocol: { id: string; name: string; desc: string; endo?: any }) => {
    if (workLogRows.length === 0) return;

    // १. कर्सर असलेली ओळ शोधणे, किंवा पहिली रिकामी ओळ
    let targetId = activeFocusedRowId;
    if (!targetId || !workLogRows.some((r) => r.id === targetId)) {
      const emptyRow = workLogRows.find((r) => !r.procedureDone || r.procedureDone.trim() === "");
      targetId = emptyRow ? emptyRow.id : workLogRows[0].id;
    }

    const targetRow = workLogRows.find((r) => r.id === targetId);
    const isAlreadyApplied = (targetRow?.procedureDone || "").trim() === protocol.desc.trim();

    setWorkLogRows((prevRows: any) =>
      prevRows.map((r: any) => {
        if (r.id === targetId) {
          if (isAlreadyApplied) {
            return {
              ...r,
              procedureDone: "",
              endo: {
                accessOpening: "",
                workingLength: "",
                irrigation: "",
                irrigationSolutions: [],
                obturation: "",
              },
            };
          }
          return {
            ...r,
            procedureDone: protocol.desc,
            endo: protocol.endo ? { ...r.endo, ...protocol.endo } : r.endo,
          };
        }
        return r;
      })
    );

    if (!isAlreadyApplied) {
      const protNameLower = protocol.name.toLowerCase();
      if (protNameLower.includes("rct") || protocol.endo) {
        const key = postOpTemplates.find((t) => t.key.includes("endo") || t.key.includes("rct"))?.key;
        if (key) setSelectedPostOpKey(key);
      } else if (protNameLower.includes("extraction")) {
        const key = postOpTemplates.find((t) => t.key.includes("extraction"))?.key;
        if (key) setSelectedPostOpKey(key);
      } else if (protNameLower.includes("scaling")) {
        const key = postOpTemplates.find((t) => t.key.includes("scaling"))?.key;
        if (key) setSelectedPostOpKey(key);
      }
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

    if (Array.isArray((rec as any).rawWorkLogRows) && (rec as any).rawWorkLogRows.length > 0) {
      setWorkLogRows((rec as any).rawWorkLogRows);
    } else {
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
    }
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
    // 🧠 ट्रीटमेंट प्लॅन / कन्सेंटमधून ठरलेले दात व प्रोसिजर्स थेट वर्क डनमध्ये ट्रान्सफर करणे
    let autoFilledRows: WorkLogEntry[] = [];
    try {
      const consentRaw = localStorage.getItem("clinic_active_consent_treatment_items");
      if (consentRaw) {
        const parsed = JSON.parse(consentRaw);
        // 🌟 कडक पडताळणी: चालू रुग्ण आणि बफरमधील रुग्ण अगदी एकच असेल तरच डेटा भरा, अन्यथा जुना कचरा नष्ट करा
        if (String(parsed.patientId).trim() === String(pId).trim() && Array.isArray(parsed.items) && parsed.items.length > 0) {
          autoFilledRows = parsed.items.map((item: any, idx: number) => ({
            id: `wrow_${Date.now()}_${idx + 1}`,
            date: todayIso,
            toothNo: item.toothNo && item.toothNo !== "—" ? String(item.toothNo) : "",
            procedureDone: item.procedure || "",
            endo: { accessOpening: "", workingLength: "", irrigation: "", irrigationSolutions: [], obturation: "" },
            fileRetrievalSteps: [],
            compositeDmeSteps: [],
            customModuleSteps: {},
            implants: [{ id: `imp_item_${Date.now()}_${idx + 1}`, toothNo: item.toothNo && item.toothNo !== "—" ? String(item.toothNo) : "", rehabTypes: ["Single Tooth"], companyName: "", implantSystem: "", implantType: "", size: "", abutmentType: "", prosthesisType: "", boneGraft: "", membrane: "", sutureMaterial: "", otherNotes: "" }],
            nextAppointmentDate: "",
            nextAppointmentSlot: "",
            postOpType: "shared",
          }));
          // वापरून झाल्यावर ट्रान्सफर बफर रिकामे करा जेणेकरून पुढील रुग्णाला त्रास होणार नाही
          localStorage.removeItem("clinic_active_consent_treatment_items");
        } else if (String(parsed.patientId).trim() !== String(pId).trim()) {
          localStorage.removeItem("clinic_active_consent_treatment_items");
        }
      }
    } catch (e) {
      console.warn("Auto-fill workdone from consent error:", e);
    }

    if (autoFilledRows.length > 0) {
      setWorkLogRows(autoFilledRows);
    } else {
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
    }
    setTreatmentStatus("Pending");
    if (pId) {
      loadPlannedProceduresForPatient(pId);
    } else {
      try {
        localStorage.removeItem("clinic_active_consent_treatment_items");
      } catch {}
    }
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
    // 🌟 SQA FIX: If no patient is locked, gracefully prompt the user to lock one via the UI instead of blocking them abruptly.
    let pId = selectedPatientId || (typeof getActivePatientId === "function" ? getActivePatientId() : "");
    if (!pId && safePts.length > 0) {
      pId = safePts[0].id;
      setSelectedPatientId(pId);
      setActivePatientId(pId);
      try { localStorage.setItem("clinic_active_patient_id", pId); } catch {}
    } else if (!pId) {
      alert("No registered patients found. Please register a patient first.");
      return;
    }

    // 🌟 MasterEntries मधून ताज्या लॅब्स आणि प्रोस्थेसिस याद्या तात्काळ लोड करणे
    const freshLabs = getStoredLabs();
    const freshProsth = getStoredProsthesis();
    setLabListMaster(freshLabs);
    setProsthListMaster(freshProsth);

    setEditingLabOrderId(null); 
    setLabIssueDate(todayIso); 
    setDrawnShadeDataUrl(null); 
    setShadeNotes(""); 
    setCanvasTextPrompt(""); 
    setCropBox(null); 
    setActiveTool("pencil");
    
    const d = new Date(); 
    d.setDate(d.getDate() + 4); 
    const expDate = getClinicLocalDate(d);

    setLabOrderRows([{ 
      _tempId: Date.now().toString(), 
      toothNo: "", 
      isBridge: false, 
      splintChoice: "", 
      selectedLabName: freshLabs[0] || "Sai Dental Lab Latur",
      selectedCategory: "Zirconia Prosthesis",
      selectedProsthesis: freshProsth[0] || "Zirconia Monolithic Crown (Multi-Layer / Katana ML)",
      teethType: "N/A",
      selectedShade: "A2", 
      shadeCervical: "A2",
      shadeMiddle: "A2",
      shadeIncisal: "A2",
      characterization: "",
      labStatus: "Impression Sent", 
      labDispatchDate: todayIso, 
      labExpectedDate: expDate, 
      labNotes: "" 
    }]);

    setIsLabOrderModalOpen(true);
  };

  const handleAddLabRow = () => {
    setLabOrderRows(prev => {
      const last = prev[prev.length - 1];
      return [...prev, { _tempId: Date.now().toString() + Math.random().toString(36).substring(2, 6), toothNo: "", isBridge: false, selectedCategory: last?.selectedCategory || "Zirconia Prosthesis", selectedLabName: last?.selectedLabName || labListMaster[0], selectedProsthesis: last?.selectedProsthesis || prosthListMaster[0], teethType: last?.teethType || "N/A", selectedShade: last?.selectedShade || "A2", shadeCervical: last?.shadeCervical || "A2", shadeMiddle: last?.shadeMiddle || "A2", shadeIncisal: last?.shadeIncisal || "A2", characterization: last?.characterization || "", labDispatchDate: last?.labDispatchDate || todayIso, labExpectedDate: last?.labExpectedDate || "", labStatus: "Impression Sent", labNotes: "" }];
    });
  };

  const handleUpdateLabRow = (id: string, field: keyof DraftLabOrder, value: any) => { setLabOrderRows(prev => prev.map(r => r._tempId === id ? { ...r, [field]: value } : r)); };
  const handleSplintChoiceChange = (rowId: string, choice: "Splinted" | "Separate") => {
    setLabOrderRows(prev => prev.map(r => {
      if (r._tempId === rowId) {
        // बॉक्समधील जुने आलेले सर्व टॅग्ज पूर्णपणे काढून टाकणे
        const cleanedNotes = (r.labNotes || "")
          .replace(/\[Units:\s*(SPLINTED|SEPARATE)\]/gi, "")
          .trim();
        return {
          ...r,
          splintChoice: choice,
          labNotes: cleanedNotes, // बॉक्समध्ये कचरा दिसणार नाही
        };
      }
      return r;
    }));
  };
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
    const updated = [...labInstructionsList, trimmed]; 
    setLabInstructionsList(updated); 
    localStorage.setItem("clinic_lab_instructions", JSON.stringify(updated));
    await supabase.from("clinic_settings").upsert({ key: "lab_instructions", value: updated });
  };
  const handleRemoveCustomInstruction = async (instToRemove: string) => {
    const updated = labInstructionsList.filter((i) => i !== instToRemove); 
    setLabInstructionsList(updated); 
    localStorage.setItem("clinic_lab_instructions", JSON.stringify(updated));
    await supabase.from("clinic_settings").upsert({ key: "lab_instructions", value: updated });
  };
  const handleEditCustomInstruction = async (oldInst: string, newInst: string) => {
    const trimmed = newInst.trim(); if (!trimmed || oldInst === trimmed) return;
    const updated = labInstructionsList.map(i => i === oldInst ? trimmed : i);
    setLabInstructionsList(updated);
    localStorage.setItem("clinic_lab_instructions", JSON.stringify(updated));
    await supabase.from("clinic_settings").upsert({ key: "lab_instructions", value: updated });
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
    await supabase.from("clinic_settings").upsert({ key: "dynamic_custom_modules", value: updated });
    setNewModuleName("");
    setNewModuleFirstStep("");
    setIsCreatingNewModule(false);
  };

  const handleDeleteCustomModule = async (moduleId: string) => {
    if (!confirm("Are you sure you want to delete this custom module template?")) return;
    const updated = customModules.filter(m => m.id !== moduleId);
    setCustomModules(updated);
    localStorage.setItem(DYNAMIC_CLINICAL_MODULES_KEY, JSON.stringify(updated));
    await supabase.from("clinic_settings").upsert({ key: "dynamic_custom_modules", value: updated });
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
    await supabase.from("clinic_settings").upsert({ key: "dynamic_custom_modules", value: updated });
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
    await supabase.from("clinic_settings").upsert({ key: "dynamic_custom_modules", value: updated });  };

  const handleSaveLabOrder = async () => {
    if (isSavingWorkdone) return;
    if (!activePatient) { alert("Please lock a registered patient profile on the dashboard first."); return; }
    if (!editingLabOrderId) {
      for (const row of labOrderRows) {
        if (row.labDispatchDate < todayIso) { alert(`Backdated dispatch date is not permitted. Check row with tooth ${row.toothNo || 'General'}.`); return; }
      }
    }

    // ADJACENT TEETH SPLINTING CHECK
    for (const row of labOrderRows) {
      const teethArr = (row.toothNo || "")
        .replace(/[^0-9, -]/g, "")
        .split(/[,-]/)
        .map(t => parseInt(t.trim(), 10))
        .filter(t => !isNaN(t))
        .sort((a, b) => a - b);

      let isAdjacent = false;
      if (teethArr.length === 2 && Math.abs(teethArr[0] - teethArr[1]) === 1) {
        isAdjacent = true;
      }

      if (isAdjacent && !row.labNotes.includes("Splinted") && !row.labNotes.includes("Isolated/Separate")) {
        const choice = confirm(
          `Adjacent teeth detected (#${row.toothNo})!\n\nDo you want these 2 adjacent units SPLINTED together?\n\n• Click OK for SPLINTED TOGETHER\n• Click Cancel for ISOLATED / SEPARATE UNITS`
        );
        const splintStatus = choice ? "[Units: SPLINTED TOGETHER]" : "[Units: ISOLATED / SEPARATE]";
        row.labNotes = row.labNotes ? `${splintStatus} | ${row.labNotes}` : splintStatus;
      }
    }

    const promises = labOrderRows.map(row => {
      let compiledNotes = row.labNotes || "";
      // जुना कोणताही टॅग काढून फक्त सध्या निवडलेला एकच टॅग लावणे
      compiledNotes = compiledNotes.replace(/\[Units:\s*(SPLINTED|SEPARATE)\]/gi, "").trim();
      const isMulti = (row.toothNo || "").includes(",") || (row.toothNo || "").includes("-") || (row.toothNo || "").trim().length > 2;
      if (isMulti) {
        const choiceTag = row.splintChoice === "Separate" ? "[Units: SEPARATE]" : "[Units: SPLINTED]";
        compiledNotes = `${choiceTag} ${compiledNotes}`.trim();
      }
      
      // Mandatory Noticeable Glazed Tissue Surface Note for All & Multi-Unit Prosthesis
      const glazedNotice = "✨ [TISSUE SURFACE: HIGHLY GLAZED & POLISHED (MANDATORY)]";
      if (!compiledNotes.includes("GLAZED")) {
        compiledNotes = compiledNotes ? `${glazedNotice} | ${compiledNotes}` : glazedNotice;
      }

      if (row.isBridge) {
        compiledNotes = `🌉 [MULTI-UNIT BRIDGE DOCKET: #${row.toothNo}] | ` + compiledNotes;
      }

      if (shadeNotes.trim() || drawnShadeDataUrl) {
        const shadeMapText = `[Shade Map Attached | Details: ${shadeNotes}]`;
        compiledNotes = compiledNotes ? `${compiledNotes} | ${shadeMapText}` : shadeMapText;
      }

      const isEditing = editingLabOrderId && labOrderRows.length === 1 && row._tempId === editingLabOrderId;
      const idToUse = isEditing ? editingLabOrderId : `lab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const existingSlipNo = isEditing ? labOrders.find(o => o.id === editingLabOrderId)?.slipNo : null;
      return upsertLabOrderToCloud({
        id: idToUse,
        slipNo: existingSlipNo || generateLabSlipNo(),
        patientId: activePatient.id,
        patientName: activePatient.name,
        registrationId: activePatient.registrationId,
        toothNo: row.toothNo || "General",
        labName: row.selectedLabName || labListMaster[0] || "Commercial Lab",
        prosthesisType: row.selectedProsthesis || (row as any).prosthesisType || (row as any).prosthesis || prosthListMaster[0] || "Dental Prosthesis",
        shade: `Cervical: ${row.shadeCervical} | Middle: ${row.shadeMiddle} | Incisal: ${row.shadeIncisal}`,
        shadeCervical: row.shadeCervical,
        shadeMiddle: row.shadeMiddle,
        shadeIncisal: row.shadeIncisal,
        teethType: row.teethType,
        characterization: row.characterization,
        dispatchDate: row.labDispatchDate,
        expectedDate: row.labExpectedDate,
        status: (row.labStatus as any) || "Impression Sent",
        notes: compiledNotes,
      });
    });
    setIsSavingWorkdone(true);
    try {
      await Promise.all(promises);
      const refreshed = await syncLabOrdersFromCloud();
      setLabOrders(Array.isArray(refreshed) ? refreshed : []);
      setIsLabOrderModalOpen(false);
    } finally {
      setIsSavingWorkdone(false);
    }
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
    const formatDate = (d: string) => {
      if (!d) return "—";
      if (d.includes("-")) {
        const parts = d.split("-");
        if (parts[0].length === 4) return `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
      return d;
    };
    const cleanNotes = (() => {
      let rawNotes = order.notes || "";
      const bullets: string[] = [];
      if (rawNotes.includes("MULTI-UNIT BRIDGE DOCKET")) {
         const match = rawNotes.match(/\[MULTI-UNIT BRIDGE DOCKET: #[^\]]+\]/);
         if (match) { bullets.push(match[0].replace(/[\[\]]/g, "")); rawNotes = rawNotes.replace(match[0], ""); }
      }
      if (rawNotes.includes("TISSUE SURFACE: HIGHLY GLAZED & POLISHED (MANDATORY)")) {
         bullets.push("TISSUE SURFACE: HIGHLY GLAZED & POLISHED (MANDATORY)"); rawNotes = rawNotes.replace(/\[TISSUE SURFACE:[^\]]+\]/, "");
      }
      const splintMatch = rawNotes.match(/\[Units:\s*(SPLINTED|SEPARATE)\]/i);
      if (splintMatch) {
         bullets.push(`Units: ${splintMatch[1].toUpperCase()}`); rawNotes = rawNotes.replace(splintMatch[0], "");
      }
      rawNotes = rawNotes.replace(/✨|🌉|\|/g, "").trim();
      if (rawNotes) {
         const customParts = rawNotes.split(",").map(s => s.trim()).filter(Boolean);
         bullets.push(...customParts);
      }
      return bullets.map(n => `• ${n}`).join("\n");
    })();
    const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*DENTAL LAB WORK ORDER & DOCKET SLIP*\n\n📋 *Slip No:* ${order.slipNo || "—"}\n📅 *Date of Issue:* ${formatDate(order.dispatchDate || todayIso)}\n👤 *Patient:* ${order.patientName || "—"} (${order.registrationId || "—"})\n🦷 *Tooth/Site:* #${order.toothNo || "—"}\n🏭 *Laboratory:* ${order.labName || "—"}\n👑 *Prosthesis:* ${order.prosthesisType || "—"}\n${order.teethType && order.teethType !== "N/A" ? `🦷 *Teeth Type:* ${order.teethType}\n` : ""}🎨 *Shade (Cerv/Mid/Inc):* ${order.shadeCervical || order.shade} / ${order.shadeMiddle || order.shade} / ${order.shadeIncisal || order.shade}\n✨ *Characterization:* ${order.characterization || "N/A"}\n📅 *Dispatch Date:* ${formatDate(order.dispatchDate || "")}\n⏳ *Expected Delivery:* ${formatDate(order.expectedDate || "")}\n📌 *Current Stage:* ${order.status || "—"}\n${cleanNotes ? `📝 *Lab Instructions / Notes:*\n${cleanNotes}\n` : ""}\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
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
    if (isSavingWorkdone) return;
    const patId = selectedPatientId || (safePts.length > 0 ? safePts[0].id : "");
    const pat = safePts.find((p) => String(p.id) === String(patId));
    try {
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
      setIsSavingWorkdone(true);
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

      // १. "Patient Preferred Final Treatment Plan" आणि मास्टर एन्ट्रीजमधून दर व डिस्काउंट शोधणे
      let planDiscount = 0;
      const procedureCostMap = new Map<string, number>();

      try {
        const savedPlansRaw = localStorage.getItem(TREATMENT_PLANS_KEY);
        if (savedPlansRaw) {
          const allPlans = JSON.parse(savedPlansRaw);
          if (Array.isArray(allPlans)) {
            const patPlans = allPlans.filter((p: any) => String(p.patient_id || p.patientId) === String(patId));
            if (patPlans.length > 0) {
              patPlans.sort((a: any, b: any) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime());
              const latestPlan = patPlans[0];
              planDiscount = Number(latestPlan.patientPreferredDiscount ?? latestPlan.discount ?? 0);

              const prefItems = Array.isArray(latestPlan.patientPreferredProcedures) && latestPlan.patientPreferredProcedures.length > 0
                ? latestPlan.patientPreferredProcedures
                : (Array.isArray(latestPlan.procedures) ? latestPlan.procedures : []);

              prefItems.forEach((it: any) => {
                const name = String(it.procedure || it.procedureName || it.name || "").trim().toLowerCase();
                const cost = Number(it.cost ?? it.charges ?? 0);
                if (name && cost > 0) procedureCostMap.set(name, cost);
              });
            }
          }
        }
      } catch (err) {
        console.error("Treatment plan read error:", err);
      }

      // मास्टर एन्ट्रीजमधील दरांचा बॅकअप
      try {
        const masterRaw = localStorage.getItem("clinic_procedures_master") || localStorage.getItem("clinic_master_procedures");
        if (masterRaw) {
          const mList = JSON.parse(masterRaw);
          if (Array.isArray(mList)) {
            mList.forEach((m: any) => {
              const mName = String(typeof m === "string" ? m : (m.name || m.procedureName || "")).trim().toLowerCase();
              const mCost = typeof m === "object" ? Number(m.cost ?? m.defaultCost ?? 0) : 0;
              if (mName && !procedureCostMap.has(mName) && mCost > 0) {
                procedureCostMap.set(mName, mCost);
              }
            });
          }
        }
      } catch (err) {
        console.error("Master catalog fallback error:", err);
      }

      const cleanItemizedRows = rowsToSave.map((r) => {
        const rawProc = (r.procedureDone || "").split("[")[0].replace(/^•\s*/, "").trim();
        const matchedCost = procedureCostMap.get(rawProc.toLowerCase()) || 0;
        return {
          toothNo: r.toothNo || "",
          procedure: rawProc || r.procedureDone,
          cost: matchedCost,
          fullDetails: r.procedureDone,
        };
      });

      // बिलिंग (Collect Payment) साठी ट्रीटमेंट तपशील आणि डिस्काउंट थेट सिंक करणे
      localStorage.setItem("clinic_last_workdone_transfer", JSON.stringify({
        patientId: patId,
        items: cleanItemizedRows,
        discount: planDiscount,
      }));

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
        implants: latestRow.implants,
        nextAppointmentDate: latestRow.nextAppointmentDate || undefined,
        nextAppointmentSlot: latestRow.nextAppointmentSlot || undefined,
        status: treatmentStatus,
        performedBy: "Dr. Hrishikesh Ghule",
        rawWorkLogRows: rowsToSave,
        ...(cleanItemizedRows && cleanItemizedRows.length > 0 ? { workLogRows: cleanItemizedRows } : {})
      } as any;

      let updatedList: WorkdoneItem[];
      if (editingRecordId) { updatedList = workdoneRecords.map((w) => (w.id === editingRecordId ? newRecord : w)); } else { updatedList = [newRecord, ...workdoneRecords]; }
      setWorkdoneRecords(updatedList); localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updatedList));

      // १. आधी स्थानिक पातळीवर कायमस्वरूपी सेव्ह करणे (स्थानिक बॅकअप कधीही नष्ट होणार नाही)
      let currentLocalList: WorkdoneItem[] = [];
      try {
        const rawLocal = localStorage.getItem(WORKDONE_STORAGE_KEY);
        if (rawLocal) {
          const parsed = JSON.parse(rawLocal);
          if (Array.isArray(parsed)) currentLocalList = parsed.filter(Boolean);
        }
      } catch {}

      const existingIdx = currentLocalList.findIndex((w) => String(w.id) === String(recordId));
      if (existingIdx >= 0) {
        currentLocalList[existingIdx] = newRecord;
      } else {
        currentLocalList = [newRecord, ...currentLocalList];
      }

      setWorkdoneRecords(currentLocalList);
      localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(currentLocalList));

      // 🌟 PHASE 4 AUDIT FIX: Safely queue workdone records if offline
      const cloudPayload: any = {
        id: String(recordId),
        episode_id: safeEpId || null,
        patient_id: String(patId),
        patient_name: pat.name || "",
        registration_id: pat.registrationId || "",
        date: newRecord.date || todayIso,
        tooth_no: newRecord.toothNo || "General",
        procedure_done: newRecord.procedureDone || "",
        clinical_notes: newRecord.clinicalNotes || "",
        next_appointment_date: newRecord.nextAppointmentDate || null,
        next_appointment_slot: (newRecord as any).nextAppointmentSlot || (newRecord as any).nextAppointmentsSlot || null,
        status: newRecord.status || "Completed",
        performed_by: newRecord.performedBy || "Dr. Hrishikesh Ghule",
      };

      try {
        const { error: supaErr } = await supabase.from("workdone").upsert(cloudPayload);
        if (supaErr) throw supaErr;
      } catch (cloudErr) {
        const qRaw = localStorage.getItem("clinic_pending_sync_queue");
        const queue = qRaw ? JSON.parse(qRaw) : [];
        queue.push({ id: `q_${Date.now()}`, table: "workdone", payload: cloudPayload, timestamp: Date.now() });
        localStorage.setItem("clinic_pending_sync_queue", JSON.stringify(queue));
      }

      const hasExtraction = rowsToSave.some((r) => {
        const cls = classifyProcedureText(r.procedureDone);
        return cls.isExtraction;
      });
      if (hasExtraction) {
        try {
          const rawDate = newRecord.date || todayIso;
          const parsedParts = String(rawDate).includes("/") ? rawDate.split("/").reverse().join("-") : rawDate;
          const extDate = new Date(parsedParts);
          const validDate = isNaN(extDate.getTime()) ? new Date() : extDate;
          const recallDateObj = new Date(validDate);
          recallDateObj.setDate(recallDateObj.getDate() + 75);
          const autoRecallDate = getClinicLocalDate(recallDateObj);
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
      setActivePatientId(patId); 
      localStorage.setItem("clinic_active_patient_id", patId);
      if (safeEpId) {
        setActiveEpisodeId(safeEpId);
        localStorage.setItem("clinic_active_episode_id", safeEpId);
      }
    }
    } finally {
      setIsSavingWorkdone(false);
    }
    setIsModalOpen(false);
    if (proceedToBilling) {
      if (patId) { 
        setActivePatientId(patId); 
        localStorage.setItem("clinic_active_patient_id", patId); 
        const epToUse = currentEpisodeId || (typeof getActiveEpisodeId === "function" ? getActiveEpisodeId() : null);
        if (epToUse) {
          setActiveEpisodeId(epToUse);
          localStorage.setItem("clinic_active_episode_id", epToUse);
        }
        localStorage.setItem("clinic_auto_open_billing", "true");
        window.dispatchEvent(new Event("clinic_active_patient_changed"));
        window.dispatchEvent(new Event("clinic_bills_updated"));
      }
      navigate({ to: "/billing" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_trigger_billing_modal"));
      }, 100);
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
  // Toggle Clinical Text & Auto-scroll textarea to bottom so latest entry is always visible
  const handleToggleDescriptionNote = (rowId: string, textToToggle: string) => {
    // 🛡️ SQA RACE CONDITION FIX: Use functional state update to safely stack rapid multi-clicks
    setWorkLogRows(prevRows => prevRows.map(r => {
      if (r.id === rowId) {
        const clean = textToToggle.trim();
        const lines = (r.procedureDone || "").split("\n").map(l => l.trim()).filter(Boolean);
        const bulletItem = `• ${clean}`;
        
        let updatedLines: string[];
        if (lines.includes(bulletItem) || lines.includes(clean)) {
          updatedLines = lines.filter(l => l !== bulletItem && l !== clean);
        } else {
          updatedLines = [...lines, bulletItem];
        }
        
        // Auto-scroll textarea after state update
        setTimeout(() => {
          const textareas = document.querySelectorAll("textarea");
          textareas.forEach(ta => {
            if (ta.placeholder?.includes("Access opening")) {
              ta.scrollTop = ta.scrollHeight;
            }
          });
        }, 50);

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

  // कॅनव्हासची चालू स्थिती Undo स्टॅकमध्ये सेव्ह करणे
  const pushToUndoStack = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setUndoStack((prev) => [...prev.slice(-25), current]); // शेवटच्या २५ ॲक्शन्स लक्षात ठेवेल
  };

  const handleCanvasUndo = () => {
    if (undoStack.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const previous = undoStack[undoStack.length - 1];
    ctx.putImageData(previous, 0, 0);
    setUndoStack((prev) => prev.slice(0, -1));
  };

  const handleCanvasClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    pushToUndoStack();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setCropBox(null);
  };

  useEffect(() => {
    if (isShadeMapModalOpen) {
      setTimeout(() => {
        handleCanvasClear();
        setUndoStack([]);
      }, 50);
    } else {
      setUndoStack([]);
    }
  }, [isShadeMapModalOpen]);

  // हाय-प्रिसिजन टच व माऊस कॅलिब्रेशन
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
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  // ९-पार्ट्स डेंटल ग्रिड ड्रॉ करणे
  const draw9PartToothGrid = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number
  ) => {
    const dx = w / 3;
    const dy = h / 3;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = drawingColor;
    ctx.setLineDash([4, 4]);

    // बाहेरील चौकट
    ctx.strokeRect(x, y, w, h);

    // उभे २ कॉलम्स
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.lineTo(x + dx, y + h);
    ctx.moveTo(x + 2 * dx, y);
    ctx.lineTo(x + 2 * dx, y + h);

    // आडव्या २ रेषा (Cervical, Middle, Incisal third)
    ctx.moveTo(x, y + dy);
    ctx.lineTo(x + w, y + dy);
    ctx.moveTo(x, y + 2 * dy);
    ctx.lineTo(x + w, y + 2 * dy);
    ctx.stroke();
    ctx.setLineDash([]);

    // लहान झोन लेबल्स (डॉक्टर व लॅबच्या संदर्भासाठी)
    ctx.font = "bold 9px sans-serif";
    ctx.fillStyle = drawingColor;
    ctx.fillText("Cervical", x + 3, y + 10);
    ctx.fillText("Middle", x + 3, y + dy + 10);
    ctx.fillText("Incisal", x + 3, y + 2 * dy + 10);
  };

  const handleCanvasMouseDown = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (activeTool !== "select") pushToUndoStack();
    const pt = getCanvasPoint(e);
    isInteractingRef.current = true;
    startPointRef.current = pt;

    if (activeTool === "text") {
      const textToStamp =
        canvasTextPrompt.trim() || prompt("कॅनव्हासवर नोंदवण्यासाठी शेड / नोट टाईप करा:") || "";
      if (textToStamp) {
        ctx.fillStyle = drawingColor;
        ctx.font = `bold ${Math.max(13, penLineWidth * 4)}px sans-serif`;
        // बॅकग्राउंडसाठी हलका पांढरा पॅच जेणेकरून मजकूर स्पष्ट वाचता येईल
        const textMetrics = ctx.measureText(textToStamp);
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.fillRect(pt.x - 2, pt.y - 12, textMetrics.width + 4, 16);
        ctx.fillStyle = drawingColor;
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
        ctx.lineWidth = penLineWidth * 7;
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
    if (activeTool === "line") { ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(pt.x, pt.y); ctx.stroke(); } else if (activeTool === "arrow") { ctx.beginPath(); drawArrow(ctx, start.x, start.y, pt.x, pt.y); ctx.stroke(); } else if (activeTool === "curve") { ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.quadraticCurveTo((start.x + pt.x) / 2, start.y - 40, pt.x, pt.y); ctx.stroke(); } else if (activeTool === "rectangle") { ctx.strokeRect(start.x, start.y, dx, dy); } else if (activeTool === "square") { const side = Math.min(Math.abs(dx), Math.abs(dy)); ctx.strokeRect(start.x, start.y, Math.sign(dx) * side, Math.sign(dy) * side); } else if (activeTool === "oval") { ctx.beginPath(); ctx.ellipse(start.x + dx / 2, start.y + dy / 2, Math.abs(dx / 2), Math.abs(dy / 2), 0, 0, 2 * Math.PI); ctx.stroke(); } else if (activeTool === "circle") { const radius = Math.sqrt(dx * dx + dy * dy) / 2; ctx.beginPath(); ctx.arc(start.x + dx / 2, start.y + dy / 2, radius, 0, 2 * Math.PI); ctx.stroke(); } else if (activeTool === "crop") { setCropBox({ x: Math.min(start.x, pt.x), y: Math.min(start.y, pt.y), w: Math.abs(dx), h: Math.abs(dy) }); ctx.setLineDash([6, 6]); ctx.strokeStyle = "#2563eb"; ctx.strokeRect(Math.min(start.x, pt.x), Math.min(start.y, pt.y), Math.abs(dx), Math.abs(dy)); ctx.setLineDash([]); }else if (activeTool === "grid9") {
  draw9PartToothGrid(ctx, Math.min(start.x, pt.x), Math.min(start.y, pt.y), Math.abs(dx), Math.abs(dy));
}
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
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
        if (blob) {
          const publicUrl = await uploadClinicAssetToStorage(blob, "shades");
          if (publicUrl) {
            setDrawnShadeDataUrl(publicUrl);
          } else {
            setDrawnShadeDataUrl(canvas.toDataURL("image/png"));
          }
        }
      } catch (err) {
        console.error("Canvas export exception:", err);
      }
    }
    setIsShadeMapModalOpen(false);
  };
  return (
    <div className="space-y-6 font-sans text-xs">
      {/* Print isolation handled cleanly by global src/styles.css */}
      
      {/* TOP HEADER WITH UNIFIED MODULE SWITCHER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <span className="text-xs">📋</span>
            Clinical Operative Suites & Dental Lab Logistics
          </div>
          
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
            <table className="w-full text-left text-xs mobile-card-table">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-3.5 py-3.5 w-12 text-center">#</th>
                  <th className="px-5 py-3.5 min-w-[220px]">Patient Profile</th>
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
                  filteredWorkdone.map((record, index) => {
                    const pat = safePts.find((p) => String(p?.id) === String(record.patientId)) || safePts[0];
                    return (
                      <tr key={record.id} className="hover:bg-slate-50/80 transition-colors">
                        <td data-label="#" className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">
                          {index + 1}
                        </td>
                        <td data-label="Patient Profile" className="px-5 py-3.5">
                          <div className="space-y-0.5">
                            <div className="font-extrabold text-slate-900 text-sm leading-tight">
                              {pat?.name || record.patientName || "Unknown Patient"}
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
                                ID: {pat?.registrationId || record.registrationId || "—"}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-600 font-semibold pt-0.5">
                              📅 Date of Work: <span className="text-slate-900 font-bold">{record.date || "—"}</span>
                            </div>
                            {record.episodeId && (
                              <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[170px] truncate" title={record.episodeId}>
                                Case: {record.episodeId.startsWith("ep_") || record.episodeId.includes("-") ? "1st Visit - Consultation" : record.episodeId}
                              </div>
                            )}
                          </div>
                        </td>
                        <td data-label="Description" className="px-4 py-3.5 text-slate-800 font-medium max-w-xs truncate" title={record.procedureDone}>
                          {record.toothNo ? <span className="font-bold text-blue-600 mr-1">[#{record.toothNo}]</span> : ""}
                          {record.procedureDone || "—"}
                        </td>
                        <td data-label="Next Appt" className="px-4 py-3.5 font-mono text-slate-600">
                          {record.nextAppointmentDate ? (
                            <span className="inline-flex flex-col items-start gap-0.5 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold px-2 py-1 text-[10px] shadow-2xs">
                              <span>{record.nextAppointmentDate}</span>
                              <span className="text-indigo-500 font-semibold">{record.nextAppointmentSlot}</span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td data-label="Status" className="px-4 py-3.5 text-center">
                          <span
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold border uppercase tracking-wider ${record.status === "Completed"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                          >
                            {record.status === "Completed" ? "Completed" : "Pending"}
                          </span>
                        </td>
                        <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const allPts = Array.isArray(safePts) ? safePts : [];
                                const targetKey = String(record.patientId || record.registrationId || "").trim();
                                const recName = String(pat?.name || record.patientName || "").trim().toLowerCase();
                                let matchedPat = allPts.find(
                                  (p) => String(p.id).trim() === targetKey || 
                                         String(p.registrationId || "").trim() === targetKey
                                );
                                if (!matchedPat && recName) {
                                  matchedPat = allPts.find((p) => (p.name || "").trim().toLowerCase() === recName);
                                }
                                if (matchedPat) {
                                  directLaunchClinicWhatsApp(matchedPat, "digital_passbook");
                                } else {
                                  alert("रुग्णाचा प्रोफाइल डेटा सापडला नाही.");
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-[10.5px] font-extrabold shadow-2xs transition cursor-pointer"
                              title="उपचारानंतर रुग्णाला त्यांचे अपडेटेड डिजिटल पासबुक WhatsApp वर पाठवा"
                            >
                              <FileText className="size-3 text-blue-600" />
                              <span>Passbook</span>
                            </button>
                            <ActionSuiteButtons
                              onView={() => setViewingRecord(record)}
                              onEdit={() => loadExistingWorkdoneIntoForm(record)}
                              onPrint={() => {
                                setViewingRecord(record);
                                setTimeout(() => window.print(), 250);
                              }}
                              onShare={() => {
                                const allPts = Array.isArray(safePts) ? safePts : [];
                                const targetKey = String(record.patientId || record.registrationId || "").trim();
                                const recName = String(pat?.name || record.patientName || "").trim().toLowerCase();

                                let matchedPat = allPts.find(
                                  (p) => String(p.id).trim() === targetKey || 
                                         String(p.registrationId || "").trim() === targetKey
                                );

                                if (!matchedPat && recName) {
                                  matchedPat = allPts.find((p) => (p.name || "").trim().toLowerCase() === recName);
                                }

                                let finalMobile = matchedPat?.mobile || pat?.mobile || (record as any).mobile || "";
                                finalMobile = String(finalMobile).replace(/\D/g, "");
                                if (finalMobile.length > 10) finalMobile = finalMobile.slice(-10);

                                if (finalMobile.length !== 10) {
                                  const entered = prompt(
                                    `रुग्णाचा (${record.patientName || "Patient"}) १० अंकी मोबाईल नंबर सापडला नाही.\nकृपया १० अंकी WhatsApp नंबर टाका:`,
                                    ""
                                  );
                                  if (!entered) return;
                                  finalMobile = entered.replace(/\D/g, "").slice(-10);
                                  if (finalMobile.length !== 10) {
                                    alert("कृपया वैध १० अंकी मोबाईल नंबर टाका.");
                                    return;
                                  }
                                }

                                const patientToSend: Patient = {
                                  id: matchedPat?.id || record.patientId || `pat_${Date.now()}`,
                                  name: matchedPat?.name || record.patientName || "Patient",
                                  registrationId: matchedPat?.registrationId || record.registrationId || "—",
                                  mobile: finalMobile,
                                } as Patient;

                                setActivePatientId(patientToSend.id);
                                try {
                                  localStorage.setItem("clinic_active_patient_id", patientToSend.id);
                                } catch { }

                                const procSummary = `${record.toothNo ? `[Tooth #${record.toothNo}] ` : ""}${record.procedureDone || "Dental Treatment Completed"}`;

                                directLaunchClinicWhatsApp(patientToSend, "workdone_summary", {
                                  treatmentName: procSummary,
                                });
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
            <table className="w-full text-left text-xs mobile-card-table">
              <thead className="border-b border-indigo-100 bg-indigo-50/50 text-indigo-900 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-3.5 py-3.5 w-12 text-center">#</th>
                  <th className="px-5 py-3.5 min-w-[220px]">Patient Profile</th>
                  <th className="px-4 py-3.5 w-28">Slip No</th>
                  <th className="px-3.5 py-3.5 w-24 text-center">Tooth #</th>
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
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                      No dental lab dockets created yet. Click &quot;+ Create Lab Slip&quot; to log a crown/bridge case.
                    </td>
                  </tr>
                ) : (
                  filteredLabOrders.map((order, index) => {
                    const pat = safePts.find((p) => String(p?.id) === String(order.patientId)) || safePts[0];
                    const isDueSoon = order.expectedDate
                      ? new Date(order.expectedDate).getTime() <= new Date().getTime() + 86400000 && order.status !== "Completed"
                      : false;
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                        <td data-label="#" className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">
                          {index + 1}
                        </td>
                        <td data-label="Patient Profile" className="px-5 py-3.5">
                          <div className="space-y-0.5">
                            <div className="font-extrabold text-slate-900 text-sm leading-tight">
                              {order.patientName || pat?.name || "Unknown Patient"}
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
                                ID: {order.registrationId || pat?.registrationId || "—"}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-600 font-semibold pt-0.5">
                              📅 Sent: <span className="text-slate-900 font-bold">{order.dispatchDate || "—"}</span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Slip No" className="px-4 py-3.5 font-mono font-bold text-indigo-700">
                          <span className="bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                            {order.slipNo || "—"}
                          </span>
                        </td>
                        <td data-label="Tooth #" className="px-3.5 py-3.5 text-center font-mono font-extrabold text-blue-700">
                          #{order.toothNo || "—"}
                        </td>
                        <td data-label="Lab Partner" className="px-4 py-3.5 font-bold text-slate-800">{order.labName || "—"}</td>
                        <td data-label="Prosthesis & Shade" className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900 leading-tight">{order.prosthesisType || "—"}</div>
                          <div className="text-[10px] font-mono font-bold text-amber-700 flex items-center gap-1 mt-0.5">
                            <Palette className="size-3 text-amber-500" />
                            <span>Shade: {order.shade || "—"}</span>
                          </div>
                        </td>
                        <td data-label="Dates (Sent/Due)" className="px-4 py-3.5 font-mono text-[11px]">
                          <div className="text-slate-500">Sent: {order.dispatchDate || "—"}</div>
                          <div className={`font-bold ${isDueSoon ? "text-rose-600 animate-pulse font-extrabold" : "text-indigo-700"}`}>
                            Due: {order.expectedDate || "—"}
                          </div>
                        </td>
                        <td data-label="Status" className="px-4 py-3.5">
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
                        <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                          <ActionSuiteButtons
                            onView={() => setViewingLabOrder(order)}
                            onEdit={() => {
                              // 🌟 SQA FIX: Wire the exact Lab Slip into the master editing modal
                              const pId = order.patientId;
                              if (pId) {
                                setSelectedPatientId(pId);
                                setActivePatientId(pId);
                                localStorage.setItem("clinic_active_patient_id", pId);
                              }
                              setEditingLabOrderId(order.id);
                              setLabIssueDate(order.dispatchDate || todayIso);
                              setLabOrderRows([
                                {
                                  _tempId: order.id,
                                  toothNo: order.toothNo || "",
                                  isBridge: (order.notes || "").includes("MULTI-UNIT BRIDGE"),
                                  splintChoice: (order.notes || "").includes("SEPARATE") ? "Separate" : "Splinted",
                                  selectedLabName: order.labName || labListMaster[0],
                                  selectedCategory: "Zirconia Prosthesis",
                                  selectedProsthesis: order.prosthesisType || prosthListMaster[0],
                                  teethType: order.teethType || "N/A",
                                  selectedShade: order.shade || "A2",
                                  shadeCervical: order.shadeCervical || order.shade || "A2",
                                  shadeMiddle: order.shadeMiddle || order.shade || "A2",
                                  shadeIncisal: order.shadeIncisal || order.shade || "A2",
                                  characterization: order.characterization || "",
                                  labDispatchDate: order.dispatchDate || todayIso,
                                  labExpectedDate: order.expectedDate || "",
                                  labStatus: order.status || "Impression Sent",
                                  labNotes: order.notes ? order.notes.replace(/✨ \[TISSUE SURFACE: HIGHLY GLAZED & POLISHED \(MANDATORY\)\] \| /g, "").replace(/🌉 \[MULTI-UNIT BRIDGE DOCKET: #[^\]]+\] \| /g, "") : "",
                                } as any
                              ]);
                              setIsLabOrderModalOpen(true);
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

      {/* 5. MULTI-ROW LAB SLIP CREATION MODAL (Maximized Full Screen Width Layout) */}
      {isLabOrderModalOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-[96vw] w-[96vw] rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[96vh]">
            <div className="flex items-center justify-between bg-slate-50 px-6 py-4 border-b border-slate-200 shrink-0">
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
                <span className="font-mono text-[10px] font-bold bg-white text-slate-700 px-3 py-1 rounded-md border border-slate-200 shadow-2xs">
                  Issue Date: {labIssueDate || todayIso}
                </span>
                <button onClick={() => setIsLabOrderModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1">
                  <X className="size-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto font-sans text-xs bg-slate-50/30">
              <div className="p-3.5 bg-gradient-to-r from-indigo-50/50 to-white border border-indigo-100 rounded-2xl shadow-2xs">
                <span className="flex items-center gap-1 text-[10px] uppercase font-bold text-indigo-400 block mb-0.5 tracking-wider">
                  <Lock className="size-3" /> Locked Patient Profile
                </span>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-extrabold text-indigo-950 text-base">{activePatient?.name || "No Patient Locked"}</span>
                  <span className="text-[11px] font-mono text-indigo-700 font-bold bg-white border border-indigo-200 px-2.5 py-0.5 rounded-md shadow-2xs">
                    ID: {activePatient?.registrationId || "—"} {activePatient?.mobile ? `· 📞 ${activePatient.mobile}` : ""}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-extrabold text-slate-700 uppercase tracking-wider text-xs">
                  Restorations Units ({labOrderRows.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsShadeMapModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 text-amber-700 font-bold border border-amber-200 hover:bg-amber-100 shadow-2xs cursor-pointer text-xs"
                  >
                    <ImageIcon className="size-4 text-amber-500" />
                    HD Shade Map Studio
                  </button>
                  <button
                    type="button"
                    onClick={handleAddLabRow}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold border border-indigo-200 hover:bg-indigo-100 shadow-2xs cursor-pointer text-xs"
                  >
                    <Plus className="size-4" />
                    Add Unit / Tooth
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {labOrderRows.map((row, idx) => {
                  const customShades = shadeListMaster.filter(s => !VITA_CLASSIC.includes(s) && !VITA_3D_MASTER.includes(s) && !["BL1", "BL2", "BL3", "BL4"].includes(s));

                  return (
                    <div key={row._tempId} className="p-5 bg-white border border-slate-200 shadow-sm rounded-3xl space-y-3.5 relative">
                      <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 flex-wrap gap-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-bold text-slate-800 text-xs uppercase">
                            Unit #{idx + 1}
                          </span>
                          <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-lg border border-indigo-100">
                            <input
                              type="checkbox"
                              checked={row.isBridge}
                              onChange={(e) => handleUpdateLabRow(row._tempId, "isBridge", e.target.checked)}
                              className="accent-indigo-600 size-3.5"
                            />
                            Multi-Unit Bridge
                          </label>

                          <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 p-1.5 rounded-xl">
                            <span className="text-[10px] font-bold text-amber-900">
                              Joint:
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSplintChoiceChange(row._tempId, "Splinted")}
                              className={`px-3 py-0.5 rounded-lg text-[10.5px] font-bold cursor-pointer transition ${
                                (row.splintChoice || "Splinted") === "Splinted"
                                  ? "bg-amber-600 text-white shadow-xs ring-1 ring-amber-400"
                                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              🔗 Splinted
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSplintChoiceChange(row._tempId, "Separate")}
                              className={`px-3 py-0.5 rounded-lg text-[10.5px] font-bold cursor-pointer transition ${
                                row.splintChoice === "Separate"
                                  ? "bg-indigo-600 text-white shadow-xs ring-1 ring-indigo-400"
                                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              ✂️ Separate
                            </button>
                          </div>
                        </div>

                        {labOrderRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLabRow(row._tempId)}
                            className="text-rose-500 hover:text-rose-700 p-1.5 bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <X className="size-4" />
                          </button>
                        )}
                      </div>

                      {/* Expanded Grid Layout for Full Visibility without clipping */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                        <div className="sm:col-span-2">
                          <label className="block text-[10.5px] font-bold uppercase text-slate-500 mb-1">Tooth / Site # *</label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              placeholder="e.g. 16, 21-22"
                              value={row.toothNo}
                              onChange={(e) => handleUpdateLabRow(row._tempId, "toothNo", e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-mono font-bold outline-none focus:border-indigo-600 shadow-2xs"
                            />
                            <button
                              type="button"
                              onClick={() => setLabOrderToothTarget(row._tempId)}
                              title="Arch Selector"
                              className="p-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer shadow-2xs shrink-0"
                            >
                              <Grid className="size-4 text-indigo-600" />
                            </button>
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[10.5px] font-bold uppercase text-slate-700 mb-1">
                            Dental Laboratory *
                          </label>
                          <select
                            value={row.selectedLabName}
                            onChange={(e) => handleUpdateLabRow(row._tempId, "selectedLabName", e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold outline-none focus:border-indigo-600 shadow-2xs cursor-pointer truncate"
                          >
                            {labListMaster.map((lab) => (
                              <option key={lab} value={lab}>{lab}</option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                          <div>
                            <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">
                              1. Main Category *
                            </label>
                            <select
                              value={row.selectedCategory || "Zirconia Prosthesis"}
                              onChange={(e) => {
                                const newCat = e.target.value;
                                handleUpdateLabRow(row._tempId, "selectedCategory", newCat);
                                import('@/lib/clinicStore').then(m => {
                                  const tempFallbackMap: any = {
                                      "Zirconia Prosthesis": "Zirconia Monolithic Crown (Multi-Layer / Katana ML)",
                                      "E-Max (Lithium Disilicate)": "IPS E-max CAD / Pressable Ceramic Crown",
                                      "PFM & Metal Prosthesis": "DMLS PFM Crown (Laser Sintered Cobalt-Chrome)",
                                      "Implant Prosthesis": "Implant Screw-Retained Zirconia Crown (with Ti-Base)",
                                      "Removable Dentures & Acrylics": "Complete Denture - BPS High-Impact Injection Milled",
                                      "Removable Partial Denture": "Regular with Metal Clasp",
                                      "Composite & Temporaries": "Composite Crown / Onlay (Lab Milled)",
                                      "Orthodontic Appliances": "Clear Aligners Setup / Retainer Splint",
                                      "Aesthetic Trial": "Digital Mock-Up",
                                      "Repair": "Complete Denture"
                                  };
                                  const firstOpt = tempFallbackMap[newCat] || "Zirconia Prosthesis";
                                  handleUpdateLabRow(row._tempId, "selectedProsthesis", firstOpt);
                                  handleUpdateLabRow(row._tempId, "prosthesisType" as any, firstOpt);
                                });
                              }}
                              className="w-full rounded-xl border border-slate-300 bg-indigo-50/50 px-3.5 py-2.5 text-xs font-extrabold text-indigo-950 outline-none focus:border-blue-500 shadow-2xs cursor-pointer truncate"
                            >
                              <option value="Zirconia Prosthesis">Zirconia Prosthesis</option>
                              <option value="E-Max (Lithium Disilicate)">E-Max (Lithium Disilicate)</option>
                              <option value="PFM & Metal Prosthesis">PFM & Metal Prosthesis</option>
                              <option value="Implant Prosthesis">Implant Prosthesis</option>
                              <option value="Removable Dentures & Acrylics">Removable Dentures & Acrylics</option>
                              <option value="Removable Partial Denture">Removable Partial Denture</option>
                              <option value="Composite & Temporaries">Composite & Temporaries</option>
                              <option value="Orthodontic Appliances">Orthodontic Appliances</option>
                              <option value="Aesthetic Trial">Aesthetic Trial</option>
                              <option value="Repair">Repair</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">
                              2. Specific Type *
                            </label>
                            <select
                              value={(row as any).prosthesisType || row.selectedProsthesis || ""}
                              onChange={(e) => {
                                handleUpdateLabRow(row._tempId, "selectedProsthesis", e.target.value);
                                handleUpdateLabRow(row._tempId, "prosthesisType" as any, e.target.value);
                              }}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs cursor-pointer truncate"
                            >
                              {(() => {
                                const currentCat = row.selectedCategory || "Zirconia Prosthesis";
                                let options: string[] = [];
                                const fallbackMap: Record<string, string[]> = {
                                  "Zirconia Prosthesis": [
                                    "Zirconia Monolithic Crown (Multi-Layer / Katana ML)",
                                    "Zirconia Ivoclar Segmax Monolithic Crown",
                                    "Zirconia Ultra-Translucent Anterior Aesthetic Crown",
                                    "Zirconia High-Strength Posterior Molar Crown (1200 MPa)",
                                    "Zirconia Standard Monolithic Crown",
                                    "Zirconia Premium Monolithic Crown",
                                    "Zirconia Dentsply Cercon Monolithic Crown",
                                    "Zirconia Multi-Unit Bridge (Solid Milled)",
                                    "Zirconia Inlay / Onlay / Veneer (Multilayered)"
                                  ],
                                  "E-Max (Lithium Disilicate)": [
                                    "IPS E-max CAD / Pressable Ceramic Crown",
                                    "IPS E-max Aesthetic Veneer / Laminate",
                                    "IPS E-max Ceramic Inlay / Onlay",
                                    "IPS E-max TableTop / Endocrown",
                                    "IPS E-max ZirCAD Monolithic Crown",
                                    "IPS E-max ZirCAD with E-max Layering"
                                  ],
                                  "PFM & Metal Prosthesis": [
                                    "DMLS PFM Crown (Laser Sintered Cobalt-Chrome)",
                                    "Premium Ceramic PFM Crown (CAD/CAM Milled)",
                                    "Standard PFM Crown / PFM Facing",
                                    "Tilite PFM Crown",
                                    "PFM Inlay",
                                    "Full Cast Metal Crown (Nickel-Free / Co-Cr)",
                                    "Full Cast Metal Multi-Unit Bridge",
                                    "CAD/CAM Milled Metal Crown"
                                  ],
                                  "Implant Prosthesis": [
                                    "Implant Screw-Retained Zirconia Crown (with Ti-Base)",
                                    "Implant Cement-Retained Zirconia Crown",
                                    "Implant Screw-Retained PFM / DMLS Crown",
                                    "Implant Cement-Retained PFM Crown",
                                    "Implant Ti-Base or Cement Retained E-max Crown",
                                    "Implant Custom Titanium Abutment + Zirconia Crown",
                                    "Implant Ti-Base Multi-Unit Bridge (Screw Retained)",
                                    "Implant MUA Supported Full Arch Zirconia / PFM (All-on-4/6)",
                                    "Implant Czar Ti-Hybrid Milled Bar (Screw Retained)",
                                    "Implant Hader / Dolder Bar Supported Overdenture",
                                    "Implant Ball / Locator Supported Overdenture",
                                    "Implant Temporary Crown (PMMA / Acrylic)"
                                  ],
                                  "Removable Dentures & Acrylics": [
                                    "Complete Denture - BPS High-Impact Injection Milled",
                                    "Complete Denture - Lucitone 199 Premium Acrylic",
                                    "Complete Denture - Standard High-Impact",
                                    "Flexible Partial Denture (Valplast / Lucitone FRS) - Bilateral",
                                    "Flexible Partial Denture - Unilateral",
                                    "Cast Partial Denture - Bego / Wironit Framework",
                                    "Cast Partial Denture (Only Framework)",
                                    "Cast Partial Denture with Precision Attachments"
                                  ],
                                  "Removable Partial Denture": [
                                    "Regular with Metal Clasp",
                                    "Flexible with Metal Clasp",
                                    "Flexible with Flexible Clasp"
                                  ],
                                  "Composite & Temporaries": [
                                    "Composite Crown / Onlay (Lab Milled)",
                                    "Composite Inlay",
                                    "Acrylic Restoration",
                                    "Temporary PMMA Milled Crown / Trial Bridge",
                                    "Maryland Resin-Bonded Bridge (Ceramic / Metal Wings)"
                                  ],
                                  "Orthodontic Appliances": [
                                    "Clear Aligners Setup / Retainer Splint",
                                    "Ortho Retainer - Transparent 3M (1.5mm / 1mm)",
                                    "Night Guard / Occlusal Splint (Dual Laminate) / 3mm",
                                    "Ortho Plate (Basic)",
                                    "Retention / Retraction Plate (with / without T.T Spikes)",
                                    "Anterior / Posterior Bite Plate",
                                    "Twin Block (Standard / With Expansion)",
                                    "Activator / Bionator",
                                    "Hyrax Screw (RME)",
                                    "Expansion Plate with Screws",
                                    "Band & Loop Space Maintainer"
                                  ],
                                  "Aesthetic Trial": [
                                    "Digital Mock-Up"
                                  ],
                                  "Repair": [
                                    "Complete Denture",
                                    "Removable Partial Denture"
                                  ]
                                };
                                options = fallbackMap[currentCat] || fallbackMap["Zirconia Prosthesis"];
                                return options.map(opt => <option key={opt} value={opt}>{opt}</option>);
                              })()}
                            </select>
                          </div>
                          
                          <div>
                            <label className="text-[10.5px] font-bold uppercase text-slate-500 block mb-1">
                              3. Teeth Type *
                            </label>
                            <select
                              value={row.teethType || "N/A"}
                              onChange={(e) => {
                                handleUpdateLabRow(row._tempId, "teethType", e.target.value);
                              }}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs cursor-pointer truncate"
                            >
                              <option value="N/A">Not Applicable</option>
                              <option value="Basic teeth set">Basic teeth set</option>
                              <option value="Acryroc teeth set">Acryroc teeth set</option>
                              <option value="Ivoclar teeth set">Ivoclar teeth set</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* 🌟 Elaborate VITA Shade System with 3-Zone Shade & Characterization */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 pt-1 border-t border-slate-100 mt-2">
                        
                        {/* System & 3-Zone Shades */}
                        <div className="sm:col-span-5 space-y-1 mt-1">
                          <div className="flex items-center justify-between mb-0.5">
                            <label className="text-[10.5px] font-bold uppercase text-amber-950">VITA Shade Matching</label>
                            <button
                              type="button"
                              onClick={() => {
                                const val = prompt("Enter new Custom Shade:");
                                if (val) handleAddCustomShade(val);
                              }}
                              className="text-[10px] text-amber-600 font-bold hover:underline cursor-pointer"
                            >
                              + Custom Shade
                            </button>
                          </div>

                          <div className="grid grid-cols-4 gap-1.5">
                            <div>
                              <span className="block text-[9px] font-bold text-amber-700 uppercase mb-0.5">System</span>
                              <select
                                value={row.shadeSystem || (/^[0-5][LMR]/i.test(row.shadeMiddle) ? "3dmaster" : ["BL1","BL2","BL3","BL4"].includes(row.shadeMiddle) ? "bleach" : "classical")}
                                onChange={(e) => {
                                  const sys = e.target.value as "classical" | "3dmaster" | "bleach" | "custom";
                                  handleUpdateLabRow(row._tempId, "shadeSystem", sys);
                                  const defaultVal = sys === "3dmaster" ? "2M2" : sys === "bleach" ? "BL1" : sys === "custom" ? "Custom1" : "A2";
                                  handleUpdateLabRow(row._tempId, "shadeCervical", defaultVal);
                                  handleUpdateLabRow(row._tempId, "shadeMiddle", defaultVal);
                                  handleUpdateLabRow(row._tempId, "shadeIncisal", defaultVal);
                                }}
                                className="w-full rounded-xl border border-amber-300 bg-amber-100/70 px-1 py-2 text-[10px] font-bold text-amber-950 outline-none cursor-pointer"
                              >
                                <option value="classical">Classical</option>
                                <option value="3dmaster">3D-Master</option>
                                <option value="bleach">Bleach</option>
                                <option value="custom">Custom</option>
                              </select>
                            </div>
                            
                            {["shadeCervical", "shadeMiddle", "shadeIncisal"].map((shadeField, i) => (
                              <div key={shadeField}>
                                <span className="block text-[9px] font-bold text-amber-700 uppercase mb-0.5">
                                  {i === 0 ? "Cervical" : i === 1 ? "Middle" : "Incisal/Occ."}
                                </span>
                                <select
                                  title={i === 0 ? "Cervical" : i === 1 ? "Middle" : "Incisal/Occlusal"}
                                  value={(row as any)[shadeField] || "A2"}
                                  onChange={(e) => handleUpdateLabRow(row._tempId, shadeField as any, e.target.value)}
                                  className="w-full rounded-xl border border-amber-300 bg-white px-1.5 py-2 text-xs font-mono font-black text-amber-900 outline-none shadow-inner cursor-pointer"
                                >
                                  {(() => {
                                    const currentSys = row.shadeSystem || (/^[0-5][LMR]/i.test(row.shadeMiddle) ? "3dmaster" : ["BL1","BL2","BL3","BL4"].includes(row.shadeMiddle) ? "bleach" : "classical");
                                    if (currentSys === "3dmaster") {
                                      return VITA_3D_MASTER.map((sh) => <option key={sh} value={sh}>{sh}</option>);
                                    } else if (currentSys === "bleach") {
                                      return ["BL1", "BL2", "BL3", "BL4"].map((sh) => <option key={sh} value={sh}>{sh}</option>);
                                    } else if (currentSys === "custom") {
                                      return customShades.map((sh) => <option key={sh} value={sh}>{sh}</option>);
                                    } else {
                                      return VITA_CLASSIC.map((sh) => <option key={sh} value={sh}>{sh}</option>);
                                    }
                                  })()}
                                </select>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Characterization */}
                        <div className="sm:col-span-3 space-y-1 mt-1">
                          <label className="text-[10.5px] font-bold uppercase text-amber-950 block mb-1">Characterization</label>
                          <input
                            type="text"
                            placeholder="e.g. Translucent incisal edge, halo effect..."
                            value={row.characterization}
                            onChange={(e) => handleUpdateLabRow(row._tempId, "characterization", e.target.value)}
                            className="w-full rounded-xl border border-amber-300 bg-white px-2.5 py-2 text-[11px] font-semibold outline-none focus:border-amber-600 shadow-inner"
                          />
                        </div>

                        {/* Stage */}
                        <div className="sm:col-span-2 mt-1">
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[10.5px] font-bold uppercase text-indigo-900">Stage *</label>
                            <button
                              type="button"
                              onClick={() => {
                                const val = prompt("Enter new Custom Stage to add (उदा. Wax Try-in):");
                                if (val) handleAddCustomStage(row._tempId, val);
                              }}
                              className="text-[10px] text-indigo-600 font-extrabold hover:underline cursor-pointer"
                            >
                              + Stage
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <select
                              value={row.labStatus}
                              onChange={(e) => handleUpdateLabRow(row._tempId, "labStatus", e.target.value)}
                              className="w-full rounded-xl border border-indigo-200 bg-indigo-50/50 px-2 py-2 text-[11px] font-bold outline-none focus:border-indigo-600 shadow-2xs text-indigo-950 cursor-pointer"
                            >
                              {initialStagesList.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                              {row.labStatus && !initialStagesList.includes(row.labStatus) && (
                                <option value={row.labStatus}>{row.labStatus}</option>
                              )}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomStage(row.labStatus)}
                              title="Remove stage option"
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg border border-slate-200 cursor-pointer bg-white"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Dates */}
                        <div className="sm:col-span-1 mt-1">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Sent</label>
                          <input
                            type="date"
                            min={todayIso}
                            value={row.labDispatchDate}
                            onChange={(e) => handleUpdateLabRow(row._tempId, "labDispatchDate", e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-1.5 py-2 text-[10px] font-mono outline-none focus:border-indigo-600 shadow-2xs"
                          />
                        </div>
                        <div className="sm:col-span-1 mt-1">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Due</label>
                          <input
                            type="date"
                            min={row.labDispatchDate || todayIso}
                            value={row.labExpectedDate}
                            onChange={(e) => handleUpdateLabRow(row._tempId, "labExpectedDate", e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-1.5 py-2 text-[10px] font-mono font-bold text-indigo-700 outline-none focus:border-indigo-600 shadow-2xs"
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="block text-[10.5px] font-extrabold uppercase text-slate-700 tracking-wider">
                            ⚡ Instructions &amp; Presets (Click to Add/Remove):
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const val = prompt("Enter new custom lab instruction preset:");
                              if (val) handleAddCustomInstruction(val);
                            }}
                            className="text-[10px] font-extrabold text-indigo-600 hover:underline cursor-pointer"
                          >
                            + Add Preset
                          </button>
                        </div>
                        
                        <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50/80 rounded-xl border border-slate-200">
                          {labInstructionsList.map((inst) => {
                            const isSelected = (row.labNotes || "").includes(inst);
                            return (
                              <div key={inst} className={`flex items-stretch rounded-xl transition shadow-2xs border ${
                                  isSelected
                                    ? "bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-300"
                                    : "bg-white text-slate-700 border-slate-200 hover:bg-indigo-50"
                                }`}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const currentNotes = (row.labNotes || "").split(", ").map(s => s.trim()).filter(Boolean);
                                    let updated: string[];
                                    if (currentNotes.includes(inst)) {
                                      updated = currentNotes.filter(s => s !== inst);
                                    } else {
                                      updated = [...currentNotes, inst];
                                    }
                                    handleUpdateLabRow(row._tempId, "labNotes", updated.join(", "));
                                  }}
                                  title="Click to toggle note in box"
                                  className="px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer rounded-l-xl"
                                >
                                  <span>{isSelected ? "✓" : "+"}</span>
                                  <span>{inst}</span>
                                </button>
                                
                                {/* Edit Preset Button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const newVal = prompt("Edit this preset:", inst);
                                    if (newVal && newVal.trim() !== "" && newVal.trim() !== inst) {
                                      // Properly edit in place (No duplicates, no jumping)
                                      handleEditCustomInstruction(inst, newVal);
                                      // If it was selected, update the text area too
                                      if (isSelected) {
                                        const currentNotes = (row.labNotes || "").split(", ").map(s => s.trim()).filter(Boolean);
                                        const updated = currentNotes.map(s => s === inst ? newVal.trim() : s);
                                        handleUpdateLabRow(row._tempId, "labNotes", updated.join(", "));
                                      }
                                    }
                                  }}
                                  title="Edit preset text"
                                  className="px-1.5 flex items-center justify-center border-l border-white/20 hover:bg-black/10 cursor-pointer"
                                >
                                  <Edit2 className="size-3 opacity-70" />
                                </button>

                                {/* Delete Preset Button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (confirm(`Do you want to permanently delete preset "${inst}" from list?`)) {
                                      handleRemoveCustomInstruction(inst);
                                      // Also remove from current text area if present
                                      if (isSelected) {
                                        const currentNotes = (row.labNotes || "").split(", ").map(s => s.trim()).filter(Boolean);
                                        const updated = currentNotes.filter(s => s !== inst);
                                        handleUpdateLabRow(row._tempId, "labNotes", updated.join(", "));
                                      }
                                    }
                                  }}
                                  title="Delete preset"
                                  className="px-1.5 flex items-center justify-center border-l border-white/20 rounded-r-xl hover:bg-rose-500 hover:text-white cursor-pointer"
                                >
                                  <Trash2 className="size-3 opacity-70" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                        
                        <textarea
                          placeholder="Instructions auto-populate here on clicking above pills, or type custom notes..."
                          value={row.labNotes}
                          onChange={(e) => handleUpdateLabRow(row._tempId, "labNotes", e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs outline-none focus:border-indigo-600 shadow-inner font-medium resize-y min-h-[70px]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-3 bg-slate-50 px-6 py-4 border-t border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setIsLabOrderModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveLabOrder}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 font-bold text-white shadow-md cursor-pointer text-xs"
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
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-4">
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
                {/* 9-Part Tooth Shade Grid Tool */}
                <button
                  type="button"
                  onClick={() => setActiveTool("grid9")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    activeTool === "grid9"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50"
                  }`}
                  title="3x3 Tooth Zone Matrix (Cervical, Middle, Incisal third)"
                >
                  <Grid className="size-3.5" />
                  9-Zone Grid
                </button>

                {/* Undo Button */}
                <button
                  type="button"
                  onClick={handleCanvasUndo}
                  disabled={undoStack.length === 0}
                  className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-800 font-bold flex items-center gap-1 cursor-pointer shadow-2xs text-[11px] disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Undo last action"
                >
                  <RotateCcw className="size-3" />
                  Undo ({undoStack.length})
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

      {/* 7. REFINED WORKDONE FORM MODAL (MAXIMIZED OPERATIVE WORKSPACE) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-7xl rounded-2xl bg-card p-4 sm:p-5 shadow-2xl border border-border h-[96vh] max-h-[96vh] overflow-hidden text-xs font-sans flex flex-col justify-between">
            {/* Time Machine Banner */}
            {(() => {
              const safeEps = Array.isArray(episodes) ? episodes.filter(Boolean) : [];
              const activeEp = safeEps.find(e => e?.id === currentEpisodeId);
              const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingRecordId && !currentEpisodeId);
              if (isHistoricalReadOnly) {
                return (
                  <div className="bg-amber-100 border-b border-amber-200 px-4 py-2 flex items-center justify-center gap-2 text-amber-900 shadow-inner rounded-t-2xl shrink-0 -mx-5 -mt-5 mb-2">
                    <Clock className="size-4 shrink-0" />
                    <span className="text-[11px] font-extrabold uppercase tracking-wider">
                      Time Machine Mode: You are viewing a historical or closed episode. This record is locked (Read-Only) to prevent overwriting past data.
                    </span>
                  </div>
                );
              }
              return null;
            })()}

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border pb-2.5 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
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

            {/* TOP COMPACT PATIENT & EPISODE STRIP WITH BALANCED SPACING */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex flex-wrap items-center gap-3 shadow-2xs text-xs shrink-0 mt-2">
              {/* 1. Patient Profile Info */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Patient:</span>
                <span className="font-extrabold text-slate-900">{activePatient?.name || "No Patient"}</span>
                <span className="font-mono text-[10px] font-bold text-blue-700 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                  {activePatient?.registrationId || "—"}
                </span>
                <span className="text-[11px] text-slate-500 font-semibold">
                  ({activePatient?.age || "—"}y · {activePatient?.gender || "—"})
                </span>
              </div>

              {/* 2. Change Patient Dropdown */}
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-300 shadow-2xs">
                <span className="text-[10px] font-extrabold uppercase text-slate-600 whitespace-nowrap">Change Patient:</span>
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
                  className="bg-transparent text-[11px] font-semibold outline-none focus:border-blue-600 cursor-pointer"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.registrationId})
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Associated Episode / Case Selector (Shifted Left & Full Width Visibility) */}
              {selectedPatientId && (
                <div className="flex-1 min-w-[280px]">
                  <select
                    value={currentEpisodeId || ""}
                    onChange={(e) => {
                      setCurrentEpisodeId(e.target.value);
                      if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(e.target.value);
                    }}
                    className="w-full rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold outline-none text-amber-950 shadow-2xs cursor-pointer"
                  >
                    {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).length === 0 && (
                      <option value="">🟢 ACTIVE: 1st Visit - Initial Consultation</option>
                    )}
                    {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).map(ep => (
                      <option key={ep.id} value={ep.id}>
                        {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {ep.chiefComplaint || "1st Visit Record"}
                      </option>
                    ))}
                    <option value="">-- Legacy File --</option>
                  </select>
                </div>
              )}
            </div>

            {/* PROTOCOLS & PLANNED STRIP (Editable & Priority Ordered) */}
            <div className="flex items-center gap-2 overflow-x-auto py-1 shrink-0 scrollbar-none">
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">⚡ Protocols:</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProtocolId(null);
                    setProtoFormName("");
                    setProtoFormDesc("");
                    setIsProtocolManagerOpen(true);
                  }}
                  title="क्लिनिकल प्रोटोकॉल्स एडिट करा / क्रम बदला / नवीन जोडा"
                  className="px-1.5 py-0.5 rounded bg-slate-200/80 hover:bg-slate-300 text-slate-700 text-[10px] font-extrabold cursor-pointer transition shadow-2xs"
                >
                  ⚙️ Manage
                </button>
              </div>

              {protocolsList.map((prot) => (
                <button
                  key={prot.id || prot.name}
                  type="button"
                  onClick={() => applyWorkdoneProtocol(prot as any)}
                  title={prot.desc}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold text-[10px] hover:bg-indigo-100 hover:border-indigo-400 whitespace-nowrap cursor-pointer shadow-2xs transition"
                >
                  {prot.name}
                </button>
              ))}
              {structuredPlannedProcs.length > 0 && (
                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                  <span className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider shrink-0">📋 Planned:</span>
                  {structuredPlannedProcs.map((item, idx) => (
                    <button
                      key={item.id || idx}
                      type="button"
                      onClick={() => handleApplyPlannedProcedure(item)}
                      title={`Click to auto-fill ${item.name} into workdone`}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[10px] whitespace-nowrap cursor-pointer shadow-2xs transition flex items-center gap-1 border ${
                        item.status === "Done" || item.status === "Completed"
                          ? "bg-slate-100 text-slate-500 border-slate-200 line-through"
                          : "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 ring-1 ring-emerald-200"
                      }`}
                    >
                      <span>+ {item.name}</span>
                      {item.tooth ? <span className="font-mono text-emerald-950 font-black">#{item.tooth}</span> : null}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* MAXIMIZED MAIN OPERATIVE ENTRIES WORKSPACE */}
            <div className="flex-1 overflow-y-auto space-y-2 border border-slate-200 rounded-2xl p-2.5 bg-white shadow-inner">
              {/* 🌟 ऑटो लॅब वर्क डिटेक्टर बॅनर & १-क्लिक लॅब स्लिप जनरेटर */}
              {(() => {
                const labKeywords = ["crown", "bridge", "zirconia", "pfm", "emax", "onlay", "inlay", "denture", "implant supported", "prosthesis", "veneer", "कॅप", "कवळी"];
                const detectedLabRows = workLogRows.filter((r) =>
                  labKeywords.some((kw) => (r.procedureDone || "").toLowerCase().includes(kw))
                );

                if (detectedLabRows.length === 0) return null;

                return (
                  <div className="rounded-xl border border-purple-200 bg-gradient-to-r from-purple-50 via-indigo-50 to-white p-2.5 flex items-center justify-between gap-2 shadow-2xs">
                    <div className="flex items-center gap-2">
                      <div className="size-7 rounded-lg bg-purple-600 text-white flex items-center justify-center font-bold shadow-2xs">
                        <Truck className="size-3.5" />
                      </div>
                      <div>
                        <span className="text-[11px] font-extrabold text-purple-950 block">
                          लॅब वर्क आवश्यक प्रोसिजर्स आढळल्या आहेत ({detectedLabRows.length} दात/उपचार)
                        </span>
                        <span className="text-[10px] text-purple-700 font-medium line-clamp-1">
                          {detectedLabRows.map((r) => `#${r.toothNo || "General"}: ${(r.procedureDone || "").split("\n")[0]}`).join(" | ")}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        // १. चालू पेशंट आयडी सुरक्षित करणे
                        const pId = selectedPatientId || (typeof getActivePatientId === "function" ? getActivePatientId() : "") || (safePts.length > 0 ? safePts[0].id : "");
                        if (pId) {
                          setSelectedPatientId(pId);
                          setActivePatientId(pId);
                        }

                        // २. लॅब स्टेट्स रिसेट करणे व ताजी यादी लोड करणे
                        const freshLabs = getStoredLabs();
                        const freshProsth = getStoredProsthesis();
                        setLabListMaster(freshLabs);
                        setProsthListMaster(freshProsth);

                        setEditingLabOrderId(null);
                        setLabIssueDate(todayIso);
                        setDrawnShadeDataUrl(null);
                        setShadeNotes("");
                        setCanvasTextPrompt("");
                        setCropBox(null);
                        setActiveTool("pencil");

                        const d = new Date();
                        d.setDate(d.getDate() + 4);
                        const expDate = getClinicLocalDate(d);

                        // ३. डिटेक्ट झालेल्या दातांचे रो तयार करणे
                        const generatedLabRows: DraftLabOrder[] = detectedLabRows.map((r, idx) => {
                          const procLower = (r.procedureDone || "").toLowerCase();
                          const isBridge = procLower.includes("bridge");
                          let defaultProsth = prosthListMaster[0] || "Zirconia Monolithic Crown (Multi-Layer)";
                          if (procLower.includes("emax")) defaultProsth = "E-max Ceramic Veneer / Laminate";
                          else if (procLower.includes("denture") || procLower.includes("कवळी")) defaultProsth = "Lucitone Complete Denture";
                          else if (procLower.includes("pfm")) defaultProsth = "DMLS PFM Crown (Cobalt-Chrome)";
                          else if (procLower.includes("implant")) defaultProsth = "Implant Screw-Retained Crown with Ti-Base";

                          return {
                            _tempId: `lab_row_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 5)}`,
                            toothNo: r.toothNo || "",
                            isBridge,
                            splintChoice: isBridge ? "Splinted" : "",
                            selectedLabName: labListMaster[0] || "DentCare Dental Lab",
                            selectedCategory: "Zirconia Prosthesis",
                            selectedProsthesis: defaultProsth,
                            teethType: "N/A",
                            selectedShade: "A2",
                            shadeCervical: "A2",
                            shadeMiddle: "A2",
                            shadeIncisal: "A2",
                            characterization: "",
                            labDispatchDate: todayIso,
                            labExpectedDate: expDate,
                            labStatus: "Impression Sent",
                            labNotes: "",
                          };
                        });

                        setLabOrderRows(generatedLabRows.length > 0 ? generatedLabRows : [
                          {
                            _tempId: Date.now().toString(),
                            toothNo: "",
                            isBridge: false,
                            splintChoice: "",
                            selectedLabName: labListMaster[0] || "DentCare Dental Lab",
                            selectedCategory: "Zirconia Prosthesis",
                            selectedProsthesis: prosthListMaster[0] || "Zirconia Monolithic Crown (Multi-Layer / Katana ML)",
                            teethType: "N/A",
                            selectedShade: "A2",
                            shadeCervical: "A2",
                            shadeMiddle: "A2",
                            shadeIncisal: "A2",
                            characterization: "",
                            labDispatchDate: todayIso,
                            labExpectedDate: expDate,
                            labStatus: "Impression Sent",
                            labNotes: "",
                          }
                        ]);

                        // ४. लॅब मोडल लगेच उघडणे
                        setIsLabOrderModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md shadow-purple-500/20 hover:shadow-lg transition cursor-pointer shrink-0"
                    >
                      <Sparkles className="size-3.5 text-amber-300" />
                      <span>१-क्लिक लॅब स्लिप जनरेट करा →</span>
                    </button>
                  </div>
                );
              })()}

              <div className="flex items-center justify-between pb-1">
                <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                  Workdone Operative Entries ({workLogRows.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 px-3 py-1 text-xs font-bold shadow-2xs cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  + Add Row
                </button>
              </div>

              <div className="overflow-visible">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                    <tr>
                      <th className="p-2 w-8 text-center">#</th>
                      <th className="p-2 w-36">Date</th>
                      <th className="p-2 w-24">Tooth #</th>
                      <th className="p-2">Workdone Description</th>
                      <th className="p-2 w-52 text-center">Clinical Operative Suites</th>
                      <th className="p-2 w-32">Next Appointment</th>
                      <th className="p-2 w-8 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {workLogRows.map((row, idx) => {
                      const isEndoOpen = openEndoRowId === row.id;
                      const isFileRetOpen = openFileRetrievalRowId === row.id;
                      const isCompDmeOpen = openCompositeDmeRowId === row.id;
                      const isEmaxOpen = openEmaxRowId === row.id;
                      const isImplantOpen = openImplantRowId === row.id;
                      const activeCustomMod = openCustomModuleId?.rowId === row.id ? customModules.find(m => m.id === openCustomModuleId.moduleId) : null;

                      const impList = row.implants || [];
                      const hasImplantData = impList.some(
                        (imp) => imp.toothNo || imp.companyName || imp.implantSystem || imp.size || imp.abutmentType || imp.prosthesisType || imp.boneGraft || imp.membrane || imp.sutureMaterial || imp.otherNotes
                      );

                      return (
                        <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="p-2 font-mono text-center text-slate-400 font-bold">{idx + 1}</td>
                          <td className="p-2">
                            <input
                              type="date"
                              value={row.date}
                              onChange={(e) => handleUpdateRow(row.id, "date", e.target.value)}
                              className="w-36 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-blue-600 shadow-2xs font-mono"
                            />
                          </td>
                          <td className="p-2">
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
                          <td className="p-2">
                            <textarea
                              rows={5}
                              placeholder="Access opening done, BMP, irrigation, dressing given, composites placed..."
                              value={row.procedureDone}
                              onFocus={() => setActiveFocusedRowId(row.id)}
                              onClick={() => setActiveFocusedRowId(row.id)}
                              onChange={(e) => handleUpdateRow(row.id, "procedureDone", e.target.value)}
                              className={`w-full min-h-[125px] rounded-xl border p-3 text-xs font-medium text-slate-800 outline-none shadow-2xs resize-y leading-relaxed transition-all ${
                                activeFocusedRowId === row.id
                                  ? "border-blue-600 ring-2 ring-blue-100 bg-blue-50/10"
                                  : "border-slate-300 bg-white focus:border-blue-600"
                              }`}
                            />
                          </td>

                          {/* CLINICAL SUITES BUTTON MATRIX */}
                          <td className="p-2 relative align-top">
                            <div className="grid grid-cols-3 gap-1 w-52">
                              {/* 1. ENDO MASTER SUITE */}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenEndoRowId(isEndoOpen ? null : row.id);
                                  setOpenReRctRowId(null);
                                  setOpenEmaxRowId(null);
                                  setOpenFileRetrievalRowId(null);
                                  setOpenCompositeDmeRowId(null);
                                  setOpenCustomModuleId(null);
                                  setOpenImplantRowId(null);
                                }}
                                className={`inline-flex items-center justify-between gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition cursor-pointer shadow-2xs ${isEndoOpen ? "bg-purple-600 text-white border-purple-700" : "bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100"}`}
                              >
                                <span>Endo</span>
                                <ChevronDown className={`size-2.5 transition-transform ${isEndoOpen ? "rotate-180" : ""}`} />
                              </button>

                              {/* 2. RE-RCT MASTER SUITE */}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenReRctRowId(openReRctRowId === row.id ? null : row.id);
                                  setOpenEndoRowId(null);
                                  setOpenEmaxRowId(null);
                                  setOpenFileRetrievalRowId(null);
                                  setOpenCompositeDmeRowId(null);
                                  setOpenCustomModuleId(null);
                                  setOpenImplantRowId(null);
                                }}
                                className={`inline-flex items-center justify-between gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition cursor-pointer shadow-2xs ${openReRctRowId === row.id ? "bg-indigo-600 text-white border-indigo-700" : "bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100"}`}
                              >
                                <span>Re-RCT</span>
                                <ChevronDown className={`size-2.5 transition-transform ${openReRctRowId === row.id ? "rotate-180" : ""}`} />
                              </button>

                              {/* 3. EMAX (LiDiSi) BONDING SUITE */}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenEmaxRowId(isEmaxOpen ? null : row.id);
                                  setOpenEndoRowId(null);
                                  setOpenReRctRowId(null);
                                  setOpenFileRetrievalRowId(null);
                                  setOpenCompositeDmeRowId(null);
                                  setOpenCustomModuleId(null);
                                  setOpenImplantRowId(null);
                                }}
                                className={`inline-flex items-center justify-between gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition cursor-pointer shadow-2xs ${isEmaxOpen ? "bg-cyan-600 text-white border-cyan-700" : "bg-cyan-50 text-cyan-900 border-cyan-200 hover:bg-cyan-100"}`}
                              >
                                <span>EMax</span>
                                <ChevronDown className={`size-2.5 transition-transform ${isEmaxOpen ? "rotate-180" : ""}`} />
                              </button>

                              {/* 4. FILE RETRIEVAL SUITE (NOW 100% OPERATIONAL) */}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenFileRetrievalRowId(isFileRetOpen ? null : row.id);
                                  setOpenEndoRowId(null);
                                  setOpenReRctRowId(null);
                                  setOpenEmaxRowId(null);
                                  setOpenCompositeDmeRowId(null);
                                  setOpenCustomModuleId(null);
                                  setOpenImplantRowId(null);
                                }}
                                className={`inline-flex items-center justify-between gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition cursor-pointer shadow-2xs ${isFileRetOpen ? "bg-rose-600 text-white border-rose-700" : "bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100"}`}
                              >
                                <span>File Ret</span>
                                <ChevronDown className={`size-2.5 transition-transform ${isFileRetOpen ? "rotate-180" : ""}`} />
                              </button>

                              {/* 5. COMPOSITE & DME SUITE (NOW 100% OPERATIONAL) */}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenCompositeDmeRowId(isCompDmeOpen ? null : row.id);
                                  setOpenEndoRowId(null);
                                  setOpenReRctRowId(null);
                                  setOpenEmaxRowId(null);
                                  setOpenFileRetrievalRowId(null);
                                  setOpenCustomModuleId(null);
                                  setOpenImplantRowId(null);
                                }}
                                className={`inline-flex items-center justify-between gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition cursor-pointer shadow-2xs ${isCompDmeOpen ? "bg-amber-600 text-white border-amber-700" : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"}`}
                              >
                                <span>Comp/DME</span>
                                <ChevronDown className={`size-2.5 transition-transform ${isCompDmeOpen ? "rotate-180" : ""}`} />
                              </button>

                              {/* 6. IMPLANT SUITE */}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenImplantRowId(isImplantOpen ? null : row.id);
                                  setOpenEndoRowId(null);
                                  setOpenReRctRowId(null);
                                  setOpenEmaxRowId(null);
                                  setOpenFileRetrievalRowId(null);
                                  setOpenCompositeDmeRowId(null);
                                  setOpenCustomModuleId(null);
                                }}
                                className={`inline-flex items-center justify-between gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-bold transition cursor-pointer shadow-2xs ${hasImplantData ? "bg-sky-50 text-sky-800 border-sky-300 font-extrabold" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}
                              >
                                <span>{hasImplantData ? `Imp (${impList.length})` : "Implant"}</span>
                                <ChevronDown className={`size-2.5 transition-transform ${isImplantOpen ? "rotate-180" : ""}`} />
                              </button>
                            </div>

                            {/* DYNAMIC CUSTOM MODULES ROW */}
                            <div className="flex flex-wrap gap-1 mt-1.5 w-52">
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
                                      setOpenEmaxRowId(null);
                                      setOpenFileRetrievalRowId(null);
                                      setOpenCompositeDmeRowId(null);
                                      setOpenImplantRowId(null);
                                    }
                                  }}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition shadow-2xs cursor-pointer flex items-center gap-0.5 ${openCustomModuleId?.rowId === row.id && openCustomModuleId.moduleId === mod.id ? "bg-teal-700 text-white" : mod.badgeColor}`}
                                >
                                  <BookmarkPlus className="size-2.5" />
                                  <span className="truncate max-w-[60px]">{mod.name}</span>
                                </button>
                              ))}

                              <button
                                type="button"
                                onClick={() => setIsCreatingNewModule(true)}
                                className="px-1.5 py-0.5 rounded text-[9px] font-bold border border-dashed border-indigo-300 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-100 flex items-center gap-0.5 cursor-pointer"
                                title="Create custom clinical suite"
                              >
                                <Plus className="size-2.5" />
                                <span>+ Custom</span>
                              </button>
                            </div>

                            {/* POPUPS RENDERING (Endo, Re-RCT, EMax, File Retrieval, Composite, Implant) */}
                            {/* 1. ENDO MASTER SUITE */}
                            {isEndoOpen && (
                              <div className="absolute right-0 top-full z-[80] mt-1.5 w-[540px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-purple-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                <div className="flex items-center justify-between border-b border-purple-100 pb-2">
                                  <div className="flex items-center gap-2">
                                    <Activity className="size-4 text-purple-600" />
                                    <span className="font-extrabold text-xs text-purple-950 uppercase tracking-wider">Endodontic Operative Suite</span>
                                  </div>
                                  <button type="button" onClick={() => setOpenEndoRowId(null)} className="text-slate-400 hover:text-slate-700 p-1"><X className="size-4" /></button>
                                </div>
                                <div className="space-y-3 text-xs">
                                  {/* 1. Local Anesthesia */}
                                  <div className="bg-purple-50/50 p-2.5 rounded-xl border border-purple-100 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-purple-900 uppercase block">1. Local Anesthesia &amp; Mode:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {ENDO_LA_DRUGS.map(d => {
                                        const isSel = (row.procedureDone || "").includes(d);
                                        return (
                                          <button key={d} type="button" onClick={() => handleToggleDescriptionNote(row.id, `LA: ${d}`)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer shadow-2xs transition ${isSel ? "bg-purple-700 text-white border-purple-800 ring-2 ring-purple-300" : "bg-white border-purple-200 text-purple-900 hover:bg-purple-100"}`}>
                                            {isSel ? "✓ " : "+ "}{d}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    <div className="flex flex-wrap gap-1 pt-1">
                                      {ENDO_LA_MODES.map(m => {
                                        const isSel = (row.procedureDone || "").includes(m);
                                        return (
                                          <button key={m} type="button" onClick={() => handleToggleDescriptionNote(row.id, `LA Mode: ${m}`)} className={`px-2 py-0.5 rounded-md border font-semibold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-600 text-white border-purple-700 ring-1 ring-purple-300" : "bg-white border-slate-200 text-slate-700 hover:bg-purple-50"}`}>
                                            {isSel ? "✓ " : "+ "}{m}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* 2. Isolation */}
                                  <div className="bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-emerald-950 uppercase block">2. Isolation &amp; Pre-Endo Build-up:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {ENDO_RUBBER_DAM.map(rd => {
                                        const isSel = (row.procedureDone || "").includes(rd);
                                        return (
                                          <button key={rd} type="button" onClick={() => handleToggleDescriptionNote(row.id, rd)} className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] cursor-pointer shadow-2xs transition ${isSel ? "bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300" : "bg-white border-emerald-200 text-emerald-900 hover:bg-emerald-100"}`}>
                                            {isSel ? "✓ " : "+ "}{rd}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* 3. Access Opening */}
                                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-slate-700 uppercase block">3. Access Opening &amp; Magnification:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {ENDO_MAGNIFICATIONS.map(mag => {
                                        const isSel = (row.procedureDone || "").includes(mag);
                                        return (
                                          <button key={mag} type="button" onClick={() => handleToggleDescriptionNote(row.id, `Conservative access opening done under ${mag}`)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-300 text-slate-800 hover:bg-indigo-50"}`}>
                                            {isSel ? "✓ " : "+ "}{mag}
                                          </button>
                                        );
                                      })}
                                      {(() => {
                                        const text = "Pulp chamber calcification removed with ultrasonics";
                                        const isSel = (row.procedureDone || "").includes(text);
                                        return (
                                          <button key="calc" type="button" onClick={() => handleToggleDescriptionNote(row.id, text)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-amber-600 text-white border-amber-700 ring-2 ring-amber-300" : "bg-white border-amber-300 text-amber-800 hover:bg-amber-50"}`}>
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
                                          <button key={cn} type="button" onClick={() => handleToggleDescriptionNote(row.id, `${cn} located and negotiated`)} className={`px-2 py-0.5 rounded-md font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-700 text-white ring-1 ring-purple-300" : "bg-purple-100 text-purple-900 hover:bg-purple-200"}`}>
                                            {isSel ? "✓ " : "+ "}{cn}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* 4 & 5. INTEGRATED WORKING LENGTH & CHEMO-MECHANICAL BMP MATRIX */}
                                  <div className="bg-indigo-50/50 p-3 rounded-2xl border border-indigo-100 space-y-3">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-extrabold text-indigo-950 uppercase tracking-wide">
                                        4. Working Length &amp; Chemo-Mechanical BMP:
                                      </span>
                                    </div>

                                    {/* Glyde Path Presets */}
                                    <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-xl border border-indigo-100">
                                      {ENDO_GLIDE_PATH.map((gp) => {
                                        const isSel = (row.procedureDone || "").includes(gp);
                                        return (
                                          <button
                                            key={gp}
                                            type="button"
                                            onClick={() => handleToggleDescriptionNote(row.id, gp)}
                                            className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition shadow-2xs ${
                                              isSel
                                                ? "bg-amber-600 text-white border-amber-700 ring-2 ring-amber-300"
                                                : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
                                            }`}
                                          >
                                            {isSel ? "✓ " : "+ "}{gp}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {/* Unified 1-Line Canal Matrix (Canal + WL mm + Taper + File Size + Ref Point) */}
                                    <div className="grid grid-cols-1 gap-2">
                                      {ENDO_CANAL_NAMES.map((c) => {
                                        const lines = (row.procedureDone || "").split("\n");
                                        const existingLine = lines.find((l) => l.startsWith(`• ${c}:`) || l.includes(`WL ${c}:`)) || "";

                                        const lenMatch = existingLine.match(/WL\s*([0-9.]+)\s*mm/i) || (row.procedureDone || "").match(new RegExp(`WL ${c}:\\s*([0-9.]+)\\s*mm`));
                                        const curLen = lenMatch && lenMatch[1] ? lenMatch[1] : "";

                                        const prepMatch = existingLine.match(/Prep:\s*([0-9/]+)/i) || (row.procedureDone || "").match(new RegExp(`${c} Prep:\\s*([0-9/]+)`));
                                        const curPrep = prepMatch && prepMatch[1] ? prepMatch[1] : "";

                                        const refMatch = existingLine.match(/Ref:\s*([^|•\n]+)/i);
                                        const curRef = refMatch && refMatch[1] ? refMatch[1].trim() : "";

                                        let detectedTaper = "4%";
                                        if (curPrep.endsWith("/02")) detectedTaper = "2%";
                                        else if (curPrep.endsWith("/06")) detectedTaper = "6%";

                                        const isSet = Boolean(curLen || curPrep || curRef);

                                        const sizes2Taper = [
                                          "15/02", "20/02", "25/02", "30/02", "35/02", "40/02", "45/02", "50/02", "55/02",
                                          "60/02", "70/02", "80/02", "90/02", "100/02", "110/02", "120/02", "130/02",
                                          "140/02", "150/02", "160/02", "170/02", "180/02"
                                        ];
                                        const sizes4Taper = [
                                          "15/04", "20/04", "25/04", "30/04", "35/04", "40/04", "45/04", "50/04", "55/04",
                                          "60/04", "70/04", "80/04"
                                        ];
                                        const sizes6Taper = [
                                          "20/06", "25/06", "30/06", "35/06", "40/06", "45/06", "50/06", "55/06"
                                        ];

                                        const currentOptions = detectedTaper === "2%" ? sizes2Taper : (detectedTaper === "6%" ? sizes6Taper : sizes4Taper);

                                        const updateCanalLine = (newLen?: string, newPrep?: string, newRef?: string) => {
                                          const lVal = typeof newLen === "string" ? newLen.trim() : curLen;
                                          const pVal = typeof newPrep === "string" ? newPrep.trim() : curPrep;
                                          const rVal = typeof newRef === "string" ? newRef.trim() : curRef;

                                          const parts: string[] = [];
                                          if (lVal) parts.push(`WL ${lVal}mm`);
                                          if (pVal) parts.push(`Prep: ${pVal}`);
                                          if (rVal) parts.push(`Ref: ${rVal}`);

                                          const filtered = lines.filter(
                                            (l) => !l.startsWith(`• ${c}:`) && !l.includes(`WL ${c}:`) && !l.includes(`${c} Prep:`)
                                          );

                                          if (parts.length > 0) {
                                            filtered.push(`• ${c}: ${parts.join(" | ")}`);
                                          }

                                          handleUpdateRow(row.id, "procedureDone", filtered.join("\n"));
                                        };

                                        return (
                                          <div
                                            key={c}
                                            className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 rounded-xl border p-2 bg-white transition shadow-2xs ${
                                              isSet ? "border-indigo-500 ring-1 ring-indigo-300 bg-indigo-50/20" : "border-slate-200"
                                            }`}
                                          >
                                            <span className="font-extrabold text-[11px] text-indigo-950 w-11 text-center bg-indigo-50 border border-indigo-200 py-1 rounded-lg shrink-0">
                                              {c}
                                            </span>

                                            <div className="flex items-center gap-1 shrink-0">
                                              <input
                                                type="number"
                                                step="0.5"
                                                placeholder="mm"
                                                value={curLen}
                                                onChange={(e) => updateCanalLine(e.target.value, curPrep, curRef)}
                                                className="w-13 rounded-lg border border-slate-300 px-1 py-1 text-xs font-mono font-bold text-slate-900 outline-none focus:border-indigo-600 bg-white shadow-inner text-center"
                                              />
                                              <span className="text-[10px] text-slate-400 font-bold">mm</span>
                                            </div>

                                            <select
                                              value={detectedTaper}
                                              onChange={(e) => {
                                                const newTaper = e.target.value;
                                                const defaultSize = newTaper === "2%" ? "20/02" : (newTaper === "6%" ? "25/06" : "25/04");
                                                updateCanalLine(curLen, defaultSize, curRef);
                                              }}
                                              className="rounded-lg border border-slate-300 bg-slate-50 px-1 py-1 text-[11px] font-bold text-slate-800 outline-none shadow-2xs cursor-pointer shrink-0"
                                            >
                                              <option value="2%">2%</option>
                                              <option value="4%">4%</option>
                                              <option value="6%">6%</option>
                                            </select>

                                            <select
                                              value={curPrep}
                                              onChange={(e) => updateCanalLine(curLen, e.target.value, curRef)}
                                              className="w-22 rounded-lg border border-indigo-300 bg-indigo-50/50 px-1.5 py-1 text-[11px] font-mono font-bold text-indigo-900 outline-none focus:border-indigo-600 shadow-2xs cursor-pointer shrink-0"
                                            >
                                              <option value="">-- Size --</option>
                                              {currentOptions.map((sz) => (
                                                <option key={sz} value={sz}>{sz}</option>
                                              ))}
                                            </select>

                                            <select
                                              value={curRef}
                                              onChange={(e) => updateCanalLine(curLen, curPrep, e.target.value)}
                                              className="w-28 rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-[10px] font-bold text-slate-700 outline-none focus:border-indigo-600 shadow-2xs cursor-pointer shrink-0"
                                            >
                                              <option value="">-- Ref Point --</option>
                                              {ENDO_REF_POINTS.map((rf) => (
                                                <option key={rf} value={rf}>{rf}</option>
                                              ))}
                                            </select>
                                          </div>
                                        );
                                      })}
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
                                          <button key={ir} type="button" onClick={() => handleToggleDescriptionNote(row.id, ir)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-blue-200 text-blue-800 hover:bg-blue-50"}`}>
                                            {isSel ? "✓ " : "+ "}{ir}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* 7. Interim & Temporary Dressing */}
                                  <div className="bg-teal-50/50 p-2.5 rounded-xl border border-teal-200 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-teal-950 uppercase block">7. Intracanal / Temporary Dressing:</span>
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-1">
                                        <span className="text-[10px] font-bold text-teal-900 mr-1">Interim:</span>
                                        {["7 days", "15 days", "1 month"].map(period => {
                                          const phrase = `Interim Dressing: Aqueous Calcium Hydroxide Dressing given. Recalled after ${period}.`;
                                          const isSel = (row.procedureDone || "").includes(phrase);
                                          return (
                                            <button key={period} type="button" onClick={() => handleToggleDescriptionNote(row.id, phrase)} className={`px-2 py-0.5 rounded border text-[10px] font-bold transition cursor-pointer ${isSel ? "bg-teal-700 text-white border-teal-800 ring-2 ring-teal-300" : "bg-white border-teal-300 text-teal-900 hover:bg-teal-100"}`}>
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
                                            <button type="button" onClick={() => handleToggleDescriptionNote(row.id, phrase)} className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition cursor-pointer ${isSel ? "bg-teal-700 text-white border-teal-800 ring-2 ring-teal-300" : "bg-white border-teal-300 text-teal-900 hover:bg-teal-100"}`}>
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
                                          <button type="button" onClick={() => handleToggleDescriptionNote(row.id, text)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer shadow-2xs transition ${isSel ? "bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"}`}>
                                            {isSel ? "✓ " : "+ "}1. IPA Chamber Clean
                                          </button>
                                        );
                                      })()}
                                      {(() => {
                                        const text = "Canals dried with sterile paper points";
                                        const isSel = (row.procedureDone || "").includes(text);
                                        return (
                                          <button type="button" onClick={() => handleToggleDescriptionNote(row.id, text)} className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"}`}>
                                            {isSel ? "✓ " : "+ "}Dry Paper Points
                                          </button>
                                        );
                                      })()}
                                      {(() => {
                                        const text = "Obturation with single cone GP with Downpack & Backfill";
                                        const isSel = (row.procedureDone || "").includes(text);
                                        return (
                                          <button key="sc_gp" type="button" onClick={() => handleToggleDescriptionNote(row.id, text)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-800 text-white border-purple-900 ring-2 ring-purple-300" : "bg-white border-purple-300 text-purple-900 hover:bg-purple-100"}`}>
                                            {isSel ? "✓ " : "+ "}Single Cone GP (Downpack &amp; Backfill)
                                          </button>
                                        );
                                      })()}
                                      {(() => {
                                        const text = "MTA Putty Obturation / Root-end Barrier placed";
                                        const isSel = (row.procedureDone || "").includes(text);
                                        return (
                                          <button key="mta_p" type="button" onClick={() => handleToggleDescriptionNote(row.id, text)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-800 text-white border-purple-900 ring-2 ring-purple-300" : "bg-white border-purple-300 text-purple-900 hover:bg-purple-100"}`}>
                                            {isSel ? "✓ " : "+ "}MTA Putty
                                          </button>
                                        );
                                      })()}
                                      {ENDO_SEALERS.map(s => {
                                        const isSel = (row.procedureDone || "").includes(s);
                                        return (
                                          <button key={s} type="button" onClick={() => handleToggleDescriptionNote(row.id, `Obturation with ${s}`)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-purple-700 text-white border-purple-800 ring-2 ring-purple-300" : "bg-white border-purple-200 text-purple-800 hover:bg-purple-100"}`}>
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
                                            <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-0.5 rounded border text-[10px] font-medium transition cursor-pointer ${isSel ? "bg-amber-700 text-white border-amber-800 ring-1 ring-amber-300" : "bg-white border-amber-200 text-amber-900 hover:bg-amber-100"}`}>
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <div className="flex flex-wrap gap-1">
                                        {["Sectional Band + Anatomic Wedge + Teflon", "Customised SS band with Tofflemire Retainer", "Palodent V3 Ring adapted"].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, `Matrixing: ${t}`)} className={`px-2 py-0.5 rounded border text-[10px] font-medium transition cursor-pointer ${isSel ? "bg-amber-700 text-white border-amber-800 ring-1 ring-amber-300" : "bg-white border-amber-200 text-amber-900 hover:bg-amber-100"}`}>
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <div className="flex flex-wrap gap-1">
                                        {["Purple Flow on Floor", "3M Z350 XT Flow", "GC EverX Flow", "Shofu Bulkfill", "3M Z350 XT A2B"].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, `Composite: ${t}`)} className={`px-2 py-0.5 rounded border text-[10px] font-medium transition cursor-pointer ${isSel ? "bg-amber-700 text-white border-amber-800 ring-1 ring-amber-300" : "bg-white border-amber-200 text-amber-900 hover:bg-amber-100"}`}>
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <div className="flex flex-wrap gap-1">
                                        {["High Points Checked & Relieved", "Post-operative instructions Delivered", "Recalled after 3-4 days for Crown/Onlay Prep"].map(t => {
                                          const isSel = (row.procedureDone || "").includes(t);
                                          return (
                                            <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-0.5 rounded border text-[10px] font-medium transition cursor-pointer ${isSel ? "bg-slate-800 text-white border-slate-900 ring-1 ring-slate-400" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"}`}>
                                              {isSel ? "✓ " : "+ "}{t}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex justify-end pt-2 border-t border-purple-100">
                                  <button type="button" onClick={() => setOpenEndoRowId(null)} className="rounded-xl bg-purple-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-purple-700 cursor-pointer shadow-xs">Done / Close</button>
                                </div>
                              </div>
                            )}

                            {/* 2. RE-RCT MASTER SUITE */}
                            {openReRctRowId === row.id && (
                              <div className="absolute right-0 top-full z-[80] mt-1.5 w-[540px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-indigo-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                <div className="flex items-center justify-between border-b border-indigo-100 pb-2">
                                  <div className="flex items-center gap-2">
                                    <RotateCcw className="size-4 text-indigo-600" />
                                    <span className="font-extrabold text-xs text-indigo-950 uppercase tracking-wider">Re-Treatment (Re-RCT) Suite</span>
                                  </div>
                                  <button type="button" onClick={() => setOpenReRctRowId(null)} className="text-slate-400 hover:text-slate-700 p-1"><X className="size-4" /></button>
                                </div>
                                <div className="space-y-3 text-xs">
                                  <div className="bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-indigo-950 uppercase block">1. Access &amp; De-obturation:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {RERCT_DEOBTURATION.map(t => {
                                        const isSel = (row.procedureDone || "").includes(t);
                                        return (
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-indigo-700 text-white border-indigo-800 ring-2 ring-indigo-300" : "bg-white border-indigo-200 text-indigo-900 hover:bg-indigo-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-blue-200 text-blue-900 hover:bg-blue-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-200 text-slate-800 hover:bg-slate-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                  <div className="pt-2 border-t border-indigo-100 flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-slate-500">Need full canal instrumentation?</span>
                                    <button type="button" onClick={() => { setOpenReRctRowId(null); setOpenEndoRowId(row.id); }} className="px-3 py-1 bg-purple-600 text-white rounded-lg font-bold text-[10px] hover:bg-purple-700 shadow-sm cursor-pointer">Open Full Endo Suite →</button>
                                  </div>
                                </div>
                                <div className="flex justify-end pt-1 border-t border-indigo-100">
                                  <button type="button" onClick={() => setOpenReRctRowId(null)} className="rounded-xl bg-indigo-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer shadow-xs">Done</button>
                                </div>
                              </div>
                            )}

                            {/* 3. EMAX (LiDiSi) BONDING SUITE */}
                            {isEmaxOpen && (
                              <div className="absolute right-0 top-full z-[80] mt-1.5 w-[540px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-cyan-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                <div className="flex items-center justify-between border-b border-cyan-100 pb-2">
                                  <div className="flex items-center gap-2">
                                    <Sparkles className="size-4 text-cyan-600" />
                                    <span className="font-extrabold text-xs text-cyan-950 uppercase tracking-wider">EMax (LiDiSi) Onlay / Veneer Bonding Suite</span>
                                  </div>
                                  <button type="button" onClick={() => setOpenEmaxRowId(null)} className="text-slate-400 hover:text-slate-700 p-1"><X className="size-4" /></button>
                                </div>
                                <div className="space-y-3 text-xs">
                                  <div className="bg-cyan-50/50 p-2.5 rounded-xl border border-cyan-100 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-cyan-950 uppercase block">1. Try-in &amp; Isolation:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {[...EMAX_TRY_IN, ...EMAX_ISOLATION].map(t => {
                                        const isSel = (row.procedureDone || "").includes(t);
                                        return (
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-cyan-700 text-white border-cyan-800 ring-2 ring-cyan-300" : "bg-white border-cyan-200 text-cyan-900 hover:bg-cyan-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-slate-700 uppercase block">2. Onlay / Veneer Surface Preparation (Intaglio):</span>
                                    <div className="flex flex-wrap gap-1">
                                      {EMAX_RESTORATION_PREP.map(t => {
                                        const isSel = (row.procedureDone || "").includes(t);
                                        return (
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-300 text-slate-800 hover:bg-slate-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                  <div className="bg-blue-50/50 p-2.5 rounded-xl border border-blue-100 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-blue-950 uppercase block">3. Tooth Surface Conditioning &amp; Bonding:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {EMAX_TOOTH_PREP.map(t => {
                                        const isSel = (row.procedureDone || "").includes(t);
                                        return (
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-blue-200 text-blue-900 hover:bg-blue-50"}`}>{isSel ? "✓ " : "+ "}{t}</button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                  <div className="bg-amber-50/50 p-2.5 rounded-xl border border-amber-200 space-y-1.5">
                                    <span className="text-[10px] font-extrabold text-amber-950 uppercase block">4. Adhesive Luting, Cure &amp; Finishing:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {EMAX_BONDING_FINISH.map(t => {
                                        const isSel = (row.procedureDone || "").includes(t);
                                        return (
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-amber-700 text-white border-amber-800 ring-2 ring-amber-300" : "bg-white border-amber-300 text-amber-900 hover:bg-amber-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex justify-end pt-2 border-t border-cyan-100">
                                  <button type="button" onClick={() => setOpenEmaxRowId(null)} className="rounded-xl bg-cyan-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-cyan-700 cursor-pointer shadow-xs">Done</button>
                                </div>
                              </div>
                            )}

                            {/* 4. BROKEN FILE RETRIEVAL SUITE (EXACTLY ARRANGED LIKE ENDO) */}
                            {isFileRetOpen && (
                              <div className="absolute right-0 top-full z-[80] mt-1.5 w-[540px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-rose-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                <div className="flex items-center justify-between border-b border-rose-100 pb-2">
                                  <div className="flex items-center gap-2">
                                    <Scissors className="size-4 text-rose-600" />
                                    <span className="font-extrabold text-xs text-rose-950 uppercase tracking-wider">Broken File Retrieval Suite</span>
                                  </div>
                                  <button type="button" onClick={() => setOpenFileRetrievalRowId(null)} className="text-slate-400 hover:text-slate-700 p-1"><X className="size-4" /></button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-rose-700 text-white border-rose-800 ring-2 ring-rose-300" : "bg-white border-rose-200 text-rose-900 hover:bg-rose-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300" : "bg-white border-blue-200 text-blue-900 hover:bg-blue-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-amber-700 text-white border-amber-800 ring-2 ring-amber-300" : "bg-white border-amber-300 text-amber-900 hover:bg-amber-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
                                        );
                                      })}
                                    </div>
                                  </div>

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
                                  <button type="button" onClick={() => setOpenFileRetrievalRowId(null)} className="rounded-xl bg-rose-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer shadow-xs">Done</button>
                                </div>
                              </div>
                            )}

                            {/* 5. COMPOSITE & DME SUITE (EXACTLY ARRANGED LIKE ENDO) */}
                            {isCompDmeOpen && (
                              <div className="absolute right-0 top-full z-[80] mt-1.5 w-[540px] max-h-[84vh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-white p-4.5 shadow-2xl space-y-3.5 text-left font-sans">
                                <div className="flex items-center justify-between border-b border-amber-100 pb-2">
                                  <div className="flex items-center gap-2">
                                    <Sparkles className="size-4 text-amber-600" />
                                    <span className="font-extrabold text-xs text-amber-950 uppercase tracking-wider">Direct Composite &amp; DME Suite</span>
                                  </div>
                                  <button type="button" onClick={() => setOpenCompositeDmeRowId(null)} className="text-slate-400 hover:text-slate-700 p-1"><X className="size-4" /></button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-300 text-slate-800 hover:bg-slate-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300" : "bg-white border-emerald-200 text-emerald-900 hover:bg-emerald-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-amber-700 text-white border-amber-800 ring-2 ring-amber-300" : "bg-white border-amber-200 text-amber-900 hover:bg-amber-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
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
                                          <button key={t} type="button" onClick={() => handleToggleDescriptionNote(row.id, t)} className={`px-2 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition ${isSel ? "bg-slate-800 text-white border-slate-900 ring-2 ring-slate-400" : "bg-white border-slate-300 text-slate-800 hover:bg-slate-100"}`}>{isSel ? "✓ " : "+ "}{t}</button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex justify-end pt-2 border-t border-amber-100">
                                  <button type="button" onClick={() => setOpenCompositeDmeRowId(null)} className="rounded-xl bg-amber-600 px-5 py-1.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer shadow-xs">Done</button>
                                </div>
                              </div>
                            )}

                            {/* 6. FULL RESTORED IMPLANT CLINICAL SPECIFICATIONS SUITE */}
                            {isImplantOpen && (
                              <div className="absolute right-0 top-full z-[80] mt-1.5 w-[640px] max-h-[85vh] overflow-y-auto rounded-2xl border-2 border-sky-400 bg-white p-4.5 shadow-2xl space-y-4 text-left font-sans">
                                <div className="flex items-center justify-between border-b border-sky-100 pb-2.5">
                                  <div className="flex items-center gap-2">
                                    <Wrench className="size-4 text-sky-600" />
                                    <span className="font-extrabold text-sm text-sky-950 uppercase tracking-wide">
                                      Implant Clinical Specifications &amp; Surgical Log
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleAddImplantSubEntry(row.id)}
                                      className="px-2.5 py-1 bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 rounded-lg text-[10px] font-bold shadow-2xs cursor-pointer"
                                    >
                                      + Add Implant Site
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setOpenImplantRowId(null)}
                                      className="text-slate-400 hover:text-slate-700 p-1"
                                    >
                                      <X className="size-4" />
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-4">
                                  {impList.map((impSub, subIdx) => (
                                    <div
                                      key={impSub.id}
                                      className="rounded-2xl border border-sky-200 bg-gradient-to-b from-sky-50/50 to-white p-3.5 space-y-3 shadow-2xs relative"
                                    >
                                      <div className="flex items-center justify-between border-b border-sky-100 pb-1.5">
                                        <div className="flex items-center gap-2">
                                          <span className="font-extrabold text-xs text-sky-900 font-mono bg-sky-100/80 px-2 py-0.5 rounded">
                                            Implant #{subIdx + 1}
                                          </span>
                                          <div className="flex items-center gap-1">
                                            <input
                                              type="text"
                                              placeholder="Tooth #"
                                              value={impSub.toothNo || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "toothNo", e.target.value)}
                                              className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-mono font-bold text-center outline-none focus:border-sky-600 shadow-inner"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => setImplantToothTarget({ rowId: row.id, subId: impSub.id })}
                                              title="Select from Arch"
                                              className="p-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sky-700 shadow-2xs cursor-pointer"
                                            >
                                              <Grid className="size-3.5" />
                                            </button>
                                          </div>
                                        </div>

                                        {impList.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveImplantSubEntry(row.id, impSub.id)}
                                            className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                                            title="Remove Site"
                                          >
                                            <Trash2 className="size-3.5" />
                                          </button>
                                        )}
                                      </div>

                                      {/* Rehab Scope Checklist */}
                                      <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Rehabilitation Scheme:</span>
                                        <div className="flex flex-wrap gap-1.5">
                                          {["Single Tooth", "Multi-Unit Bridge", "All-on-4 / All-on-6", "Overdenture", "Delayed Loading", "Immediate Loading"].map((rh) => {
                                            const activeList = impSub.rehabTypes || [];
                                            const isSel = activeList.includes(rh);
                                            return (
                                              <button
                                                key={rh}
                                                type="button"
                                                onClick={() => {
                                                  const updated = isSel ? activeList.filter((x: string) => x !== rh) : [...activeList, rh];
                                                  handleUpdateImplantSubField(row.id, impSub.id, "rehabTypes", updated);
                                                }}
                                                className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold transition cursor-pointer ${
                                                  isSel ? "bg-sky-600 text-white border-sky-700 shadow-2xs" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                                }`}
                                              >
                                                {isSel ? "✓ " : "+ "}{rh}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>

                                      {/* Dimensions, System & Hardware Details */}
                                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        <div>
                                          <label className="text-[9px] font-bold text-slate-500 block uppercase mb-0.5">Company / Brand</label>
                                          <input
                                            type="text"
                                            placeholder="e.g. Bredent, Osstem, Nobel"
                                            value={impSub.companyName || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "companyName", e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold outline-none focus:border-sky-600 shadow-inner"
                                          />
                                        </div>
                                        <div>
                                          <label className="text-[9px] font-bold text-slate-500 block uppercase mb-0.5">Implant System</label>
                                          <input
                                            type="text"
                                            placeholder="e.g. SKY, copaSKY, Active"
                                            value={impSub.implantSystem || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "implantSystem", e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold outline-none focus:border-sky-600 shadow-inner"
                                          />
                                        </div>
                                        <div>
                                          <label className="text-[9px] font-bold text-slate-500 block uppercase mb-0.5">Size (Dia x Length)</label>
                                          <input
                                            type="text"
                                            placeholder="e.g. 4.0 x 10 mm"
                                            value={impSub.size || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "size", e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-mono font-bold outline-none focus:border-sky-600 shadow-inner"
                                          />
                                        </div>
                                        <div>
                                          <label className="text-[9px] font-bold text-slate-500 block uppercase mb-0.5">Abutment Type</label>
                                          <input
                                            type="text"
                                            placeholder="Ti-Base / Multi-Unit / Angled"
                                            value={impSub.abutmentType || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "abutmentType", e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold outline-none focus:border-sky-600 shadow-inner"
                                          />
                                        </div>
                                      </div>

                                      {/* Biomaterials & Sutures */}
                                      <div className="grid grid-cols-3 gap-2">
                                        <div>
                                          <label className="text-[9px] font-bold text-slate-500 block uppercase mb-0.5">Bone Graft</label>
                                          <input
                                            type="text"
                                            placeholder="e.g. Bio-Oss / DMBM 0.5g"
                                            value={impSub.boneGraft || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "boneGraft", e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium outline-none focus:border-sky-600 shadow-inner"
                                          />
                                        </div>
                                        <div>
                                          <label className="text-[9px] font-bold text-slate-500 block uppercase mb-0.5">Membrane (GBR)</label>
                                          <input
                                            type="text"
                                            placeholder="e.g. Bio-Gide / Collagen"
                                            value={impSub.membrane || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "membrane", e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium outline-none focus:border-sky-600 shadow-inner"
                                          />
                                        </div>
                                        <div>
                                          <label className="text-[9px] font-bold text-slate-500 block uppercase mb-0.5">Suture Material</label>
                                          <input
                                            type="text"
                                            placeholder="e.g. 4-0 PTFE / 3-0 Silk"
                                            value={impSub.sutureMaterial || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "sutureMaterial", e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium outline-none focus:border-sky-600 shadow-inner"
                                          />
                                        </div>
                                      </div>

                                      {/* Clinical Surgical Notes */}
                                      <div>
                                        <input
                                          type="text"
                                          placeholder="Clinical details: Torque 35 Ncm, ISQ 74, Submerged/Non-submerged, Healing Abutment placed..."
                                          value={impSub.otherNotes || ""}
                                          onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "otherNotes", e.target.value)}
                                          className="w-full rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-medium outline-none focus:border-sky-600 shadow-2xs"
                                        />
                                      </div>
                                    </div>
                                  ))}
                                </div>

                                <div className="flex justify-end pt-2 border-t border-slate-200">
                                  <button
                                    type="button"
                                    onClick={() => setOpenImplantRowId(null)}
                                    className="px-5 py-1.5 bg-sky-600 text-white rounded-xl font-bold text-xs hover:bg-sky-700 shadow-xs cursor-pointer"
                                  >
                                    Done / Close
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>

                          <td className="p-2">
                            <div className="flex flex-col gap-1 w-32">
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
                          <td className="p-2 text-right">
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

            {/* INTEGRATED BOTTOM ACTION SUITE: POST-OP DISPATCHER, STATUS & FINAL SAVE (NO MORE LARGE BLOCKS) */}
            <div className="border-t border-slate-200 pt-2.5 mt-2 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 bg-slate-50/80 p-2.5 rounded-xl">
              {/* Left: Compact WhatsApp Dispatcher */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase text-amber-900 flex items-center gap-1">
                  <FileText className="size-3 text-amber-600" /> Post-Op Dispatch:
                </span>
                <select
                  value={selectedPostOpKey}
                  onChange={(e) => setSelectedPostOpKey(e.target.value)}
                  className="rounded-lg border border-amber-300 bg-white px-2 py-1 text-[11px] font-bold text-amber-900 outline-none shadow-2xs cursor-pointer max-w-[180px]"
                >
                  {postOpTemplates.map(t => (
                    <option key={t.key} value={t.key}>{t.title}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleSendPostOpWhatsApp(selectedPostOpKey)}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg shadow-2xs cursor-pointer"
                >
                  <Share2 className="size-3" />
                  <span>Send WA</span>
                </button>
              </div>

              {/* Middle: Treatment Status Toggles */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setTreatmentStatus("Pending")}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer shadow-2xs ${treatmentStatus === "Pending" ? "bg-amber-500 text-white border-amber-600" : "border-slate-300 bg-white text-slate-700"}`}
                >
                  Pending
                </button>
                <button
                  type="button"
                  onClick={() => openFollowUp()}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 text-[11px] font-bold shadow-2xs transition cursor-pointer"
                >
                  <CalendarCheck className="size-3" />
                  <span>Follow-Up</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTreatmentStatus("Completed")}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer shadow-2xs ${treatmentStatus === "Completed" ? "bg-emerald-600 text-white border-emerald-700" : "border-slate-300 bg-white text-slate-700"}`}
                >
                  Completed
                </button>
              </div>

              {/* Right: Save Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveWorkdone(false)}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs"
                >
                  <Save className="size-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveWorkdone(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-1.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
                >
                  Save &amp; Bill →
                </button>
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
            setImplantToothTarget(null);
          }}
        />
      )}

      {/* 8. REFINED CLINICAL VIEWER FOR WORKDONE RECORD */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:p-0 print:static print:bg-white print:block">
          <div
            id="printable-slip-wrapper"
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full"
          >
            <div className="no-print flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
                  <Check className="size-4" />
                </span>
                Operative Workdone Record
              </h3>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Standardized Master ClinicLetterhead */}
            <ClinicLetterhead
              patient={{
                name: (safePts.find((p) => String(p?.id) === String(viewingRecord.patientId)))?.name || viewingRecord.patientName,
                registrationId: (safePts.find((p) => String(p?.id) === String(viewingRecord.patientId)))?.registrationId || viewingRecord.registrationId,
                age: (safePts.find((p) => String(p?.id) === String(viewingRecord.patientId)))?.age,
                gender: (safePts.find((p) => String(p?.id) === String(viewingRecord.patientId)))?.gender,
              }}
              issueDate={viewingRecord.date}
              episodeId={undefined} // 🌟 SQA FIX: Removed internal Case/Episode ID from patient-facing print
            >
              <div className="space-y-3 pt-2 text-xs text-slate-850">
                <div className="py-1 border-y border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                  <span>OPERATIVE WORK DONE &amp; TREATMENT SUMMARY</span>
                  <span className="font-mono font-bold">DATE: {viewingRecord.date}</span>
                </div>

                <div className="space-y-3 py-1 text-slate-800">
                  <div className="flex items-center gap-2 border-b border-slate-200 pb-1 mb-2">
                    <strong className="text-slate-900 font-bold uppercase tracking-wider text-[10px]">Tooth / Region:</strong>{" "}
                    <span className="font-mono font-extrabold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-[11px]">
                      {viewingRecord.toothNo ? `#${viewingRecord.toothNo}` : "General / Multiple"}
                    </span>
                  </div>
                  
                  <div>
                    <strong className="text-slate-900 font-extrabold uppercase tracking-wider block mb-1.5 text-[10px]">
                      Procedure Performed &amp; Clinical Notes:
                    </strong>
                    <div className="p-3.5 border border-slate-300 rounded-xl bg-slate-50/50 shadow-inner">
                      {(() => {
                        const rawProc = viewingRecord.procedureDone || "—";
                        // 🌟 Extract headings dynamically to make them bold and break lines
                        let formattedProc = String(rawProc || "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;");
                        formattedProc = formattedProc.replace(/(Diagnosis:)/gi, "\n<strong class='text-slate-900 font-black uppercase text-[10.5px]'>$1</strong> ");
                        formattedProc = formattedProc.replace(/(Procedure Done:)/gi, "\n\n<strong class='text-slate-900 font-black uppercase text-[10.5px]'>$1</strong>\n");
                        formattedProc = formattedProc.replace(/(Post-Op Advise:|Post-Operative Instructions:)/gi, "\n\n<strong class='text-slate-900 font-black uppercase text-[10.5px]'>$1</strong>\n");
                        
                        formattedProc = formattedProc.replace(/ • /g, "\n• ");

                        return (
                          <div 
                            className="whitespace-pre-wrap leading-relaxed text-slate-800 text-[11px]"
                            dangerouslySetInnerHTML={{ __html: formattedProc.trim() }}
                          />
                        );
                      })()}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2 text-xs">
                  <div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Next Scheduled Appointment:</p>
                    <p className="font-bold text-indigo-700">
                      {viewingRecord.nextAppointmentDate
                        ? `${viewingRecord.nextAppointmentDate} at ${viewingRecord.nextAppointmentSlot || "10:00 AM"}`
                        : "Not Scheduled / As Advised"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Treatment Status:</p>
                    <p className="font-extrabold uppercase text-[11px] text-emerald-600">
                      {viewingRecord.status || "Completed"}
                    </p>
                  </div>
                </div>

                <div className="pt-8 flex justify-end items-end border-t border-slate-300 mt-6 text-[10px]">
                  <div className="text-right">
                    <p className="font-extrabold text-slate-900 text-xs">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
                    <p className="text-slate-600 font-medium">Authorized Signature &amp; Stamp</p>
                  </div>
                </div>
              </div>
            </ClinicLetterhead>

            <div className="no-print flex items-center justify-between pt-2 border-t border-slate-200 mt-4">
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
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
                Print Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 VIEWING LAB ORDER / PRINT MODAL */}
      {viewingLabOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <div className="flex items-center gap-2">
                <Truck className="size-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">Dental Lab Docket & Work Order</h3>
              </div>
              <button type="button" onClick={() => setViewingLabOrder(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1">
                <X className="size-4" />
              </button>
            </div>
            
            <div id="printable-labdocket" className="p-4 bg-white space-y-4 print:p-0">
              {(() => {
                const pat = safePts.find(p => String(p.id) === String(viewingLabOrder.patientId));
                const formatDate = (d: string) => {
                  if (!d) return "—";
                  if (d.includes("-")) {
                    const parts = d.split("-");
                    if (parts[0].length === 4) return `${parts[2]}-${parts[1]}-${parts[0]}`;
                  }
                  return d;
                };
                return (
                  <>
                    <ClinicLetterhead 
                      patient={{
                        name: viewingLabOrder.patientName,
                        registrationId: viewingLabOrder.registrationId,
                        age: pat?.age,
                        gender: pat?.gender,
                      }}
                      issueDate={formatDate(viewingLabOrder.dispatchDate)}
                      episodeId={undefined}
                    />
                    <div className="-mt-3 mb-2 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                      <span>OFFICIAL DENTAL LAB WORK ORDER</span>
                      <span className="font-mono font-bold">SLIP NO: {viewingLabOrder.slipNo}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 border border-slate-200 p-3 rounded-xl bg-slate-50/50">
                      <div className="col-span-2"><span className="text-slate-500 font-semibold block text-[10px]">Dental Laboratory:</span><strong className="text-sm text-slate-900">{viewingLabOrder.labName}</strong></div>
                      <div><span className="text-slate-500 font-semibold block text-[10px]">Dispatch Date:</span><strong className="font-mono text-sm">{formatDate(viewingLabOrder.dispatchDate)}</strong></div>
                      <div><span className="text-slate-500 font-semibold block text-[10px]">Expected Delivery:</span><strong className="font-mono text-sm">{formatDate(viewingLabOrder.expectedDate)}</strong></div>
                    </div>

                    <div className="border border-slate-200 p-3 rounded-xl bg-white space-y-3">
                      <div className="grid grid-cols-2 gap-2 pb-3 border-b border-slate-100">
                        <div><span className="text-slate-500 font-semibold block text-[10px]">Tooth / Site #:</span><strong className="text-sm text-indigo-700 font-mono">#{viewingLabOrder.toothNo}</strong></div>
                        <div className="col-span-2"><span className="text-slate-500 font-semibold block text-[10px]">Prosthesis Type:</span><strong className="text-slate-900 text-sm">{viewingLabOrder.prosthesisType}</strong></div>
                        {viewingLabOrder.teethType && viewingLabOrder.teethType !== "N/A" && (
                          <div className="col-span-2"><span className="text-slate-500 font-semibold block text-[10px]">Teeth Type:</span><strong className="text-slate-900">{viewingLabOrder.teethType}</strong></div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <span className="text-slate-500 font-semibold block text-[10.5px]">Shade Details & Characterization:</span>
                        <div className="grid grid-cols-3 gap-2 bg-amber-50 p-2 rounded-lg border border-amber-200 font-mono text-[11px]">
                          <div><span className="block text-[9px] text-amber-700">Cervical Shade:</span><strong className="text-slate-900">{viewingLabOrder.shadeCervical || viewingLabOrder.shade || "A2"}</strong></div>
                          <div><span className="block text-[9px] text-amber-700">Middle Shade:</span><strong className="text-slate-900">{viewingLabOrder.shadeMiddle || viewingLabOrder.shade || "A2"}</strong></div>
                          <div><span className="block text-[9px] text-amber-700">Incisal Shade:</span><strong className="text-slate-900">{viewingLabOrder.shadeIncisal || viewingLabOrder.shade || "A2"}</strong></div>
                          <div className="col-span-3 pt-1 border-t border-amber-200 mt-1">
                            <span className="block text-[9px] text-amber-700">Characterization:</span>
                            <strong className="font-sans text-slate-900">{viewingLabOrder.characterization || "None"}</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="border border-slate-200 p-3 rounded-xl bg-white space-y-1.5 min-h-[80px]">
                      <span className="text-slate-500 font-semibold block text-[10.5px]">Lab Instructions & Notes:</span>
                      <div className="font-medium text-slate-800 text-[11px] space-y-1">
                        {(() => {
                          let rawNotes = viewingLabOrder.notes || "";
                          const bullets: string[] = [];
                          
                          if (rawNotes.includes("MULTI-UNIT BRIDGE DOCKET")) {
                             const match = rawNotes.match(/\[MULTI-UNIT BRIDGE DOCKET: #[^\]]+\]/);
                             if (match) {
                                 bullets.push(match[0].replace(/[\[\]]/g, ""));
                                 rawNotes = rawNotes.replace(match[0], "");
                             }
                          }
                          if (rawNotes.includes("TISSUE SURFACE: HIGHLY GLAZED & POLISHED (MANDATORY)")) {
                             bullets.push("TISSUE SURFACE: HIGHLY GLAZED & POLISHED (MANDATORY)");
                             rawNotes = rawNotes.replace(/\[TISSUE SURFACE:[^\]]+\]/, "");
                          }
                          const splintMatch = rawNotes.match(/\[Units:\s*(SPLINTED|SEPARATE)\]/i);
                          if (splintMatch) {
                             bullets.push(`Units: ${splintMatch[1].toUpperCase()}`);
                             rawNotes = rawNotes.replace(splintMatch[0], "");
                          }
                          
                          rawNotes = rawNotes.replace(/✨|🌉|\|/g, "").trim();
                          
                          if (rawNotes) {
                             const customParts = rawNotes.split(",").map(s => s.trim()).filter(Boolean);
                             bullets.push(...customParts);
                          }

                          if (bullets.length === 0) return "None";

                          return bullets.map((b, idx) => (
                            <div key={idx} className="flex items-start gap-1.5">
                              <span className="text-slate-400 mt-0.5">•</span>
                              <span className="leading-relaxed">{b}</span>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                  </>
                );
              })()}

              <div className="pt-8 flex justify-end items-end border-t border-slate-300 mt-6 text-[10px]">
                <div className="text-right">
                  <p className="font-extrabold text-slate-900 text-xs">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
                  <p className="text-slate-600 font-medium">Authorized Clinic Signature & Stamp</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 no-print mt-4">
              <button type="button" onClick={() => setViewingLabOrder(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
                Close
              </button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer">
                <Printer className="size-3.5" />
                Print Lab Docket
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 CUSTOM PROTOCOL MANAGER MODAL */}
      {isProtocolManagerOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-300 flex flex-col max-h-[90vh] overflow-hidden text-xs font-sans">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span>⚡ क्लिनिकल प्रोटोकॉल्स व्यवस्थापन (Manage & Order Protocols)</span>
                </h3>
                <p className="text-[10.5px] text-slate-500 mt-0.5">
                  वारंवार लागणारे प्रोटोकॉल वर (Priority) ठेवा, स्वतःच्या क्लिनिकच्या नोंदींनुसार एडिट करा.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsProtocolManagerOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 flex-1">
              {/* Add / Edit Form */}
              <div className="p-3.5 bg-indigo-50/50 rounded-xl border border-indigo-200 space-y-2.5">
                <span className="font-extrabold text-indigo-950 text-[11px] block">
                  {editingProtocolId ? "प्रोटोकॉल एडिट करा:" : "+ नवीन क्लिनिकल प्रोटोकॉल जोडा:"}
                </span>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="प्रोटोकॉलचे नाव (उदा. Single Sitting Molar RCT)..."
                    value={protoFormName}
                    onChange={(e) => setProtoFormName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-indigo-600 shadow-2xs"
                  />
                  <textarea
                    rows={3}
                    placeholder="क्लिनिकमध्ये तुम्ही ज्या शब्दात नोट्स टाकता तो संपूर्ण मजकूर येथे टाईप करा..."
                    value={protoFormDesc}
                    onChange={(e) => setProtoFormDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs font-medium outline-none focus:border-indigo-600 shadow-2xs resize-y"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {editingProtocolId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProtocolId(null);
                        setProtoFormName("");
                        setProtoFormDesc("");
                      }}
                      className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                    >
                      रद्द करा
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (!protoFormName.trim()) {
                        alert("कृपया प्रोटोकॉलचे नाव टाका.");
                        return;
                      }
                      if (editingProtocolId) {
                        const updated = protocolsList.map((p) =>
                          p.id === editingProtocolId
                            ? { ...p, name: protoFormName.trim(), desc: protoFormDesc.trim() }
                            : p
                        );
                        saveProtocolsToDisk(updated);
                        setEditingProtocolId(null);
                      } else {
                        const newProto = {
                          id: `proto_${Date.now()}`,
                          name: protoFormName.trim(),
                          desc: protoFormDesc.trim() || protoFormName.trim(),
                        };
                        saveProtocolsToDisk([newProto, ...protocolsList]); // नवीन सर्वात पुढे जोडला जाईल
                      }
                      setProtoFormName("");
                      setProtoFormDesc("");
                    }}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-2xs cursor-pointer"
                  >
                    {editingProtocolId ? "बदल सेव्ह करा ✓" : "+ सेव्ह करा"}
                  </button>
                </div>
              </div>

              {/* Protocol List with Reorder Buttons */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-700 text-[11px] block">
                    चालू प्रोटोकॉल्स यादी (क्रम बदलण्यासाठी बाण वापरा):
                  </span>
                  {protocolsList.length === 0 && (
                    <button
                      type="button"
                      onClick={() => saveProtocolsToDisk(DEFAULT_WORKDONE_PROTOCOLS)}
                      className="px-3 py-1 bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-300 rounded-lg text-[10px] font-bold cursor-pointer transition"
                    >
                      ↺ Restore Defaults
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {protocolsList.length === 0 && (
                    <div className="p-4 text-center text-slate-400 text-xs italic bg-slate-50 border border-dashed border-slate-200 rounded-xl">
                      सध्या कोणताही प्रोटोकॉल उपलब्ध नाही. कृपया नवीन जोडा किंवा वरील 'Restore Defaults' वर क्लिक करा.
                    </div>
                  )}
                  {protocolsList.map((prot, idx) => (
                    <div
                      key={prot.id || idx}
                      className="flex items-start justify-between gap-2 p-2.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition shadow-2xs"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-slate-400 font-bold">#{idx + 1}</span>
                          <span className="font-extrabold text-slate-900 text-xs">{prot.name}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                          {prot.desc}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        {/* Move Up Button */}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            if (idx === 0) return;
                            const copy = [...protocolsList];
                            const temp = copy[idx - 1];
                            copy[idx - 1] = copy[idx];
                            copy[idx] = temp;
                            saveProtocolsToDisk(copy);
                          }}
                          title="सर्वात पुढे आणा"
                          className="px-1.5 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed font-bold text-slate-700 cursor-pointer"
                        >
                          ↑
                        </button>

                        {/* Move Down Button */}
                        <button
                          type="button"
                          disabled={idx === protocolsList.length - 1}
                          onClick={() => {
                            if (idx === protocolsList.length - 1) return;
                            const copy = [...protocolsList];
                            const temp = copy[idx + 1];
                            copy[idx + 1] = copy[idx];
                            copy[idx] = temp;
                            saveProtocolsToDisk(copy);
                          }}
                          title="मागे पाठवा"
                          className="px-1.5 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed font-bold text-slate-700 cursor-pointer"
                        >
                          ↓
                        </button>

                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProtocolId(prot.id);
                            setProtoFormName(prot.name);
                            setProtoFormDesc(prot.desc);
                          }}
                          title="मजकूर बदला"
                          className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-bold hover:bg-blue-100 border border-blue-200 cursor-pointer ml-1"
                        >
                          Edit
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`"${prot.name}" हा प्रोटोकॉल काढून टाकायचा आहे का?`)) {
                              const updated = protocolsList.filter((_, i) => i !== idx);
                              saveProtocolsToDisk(updated);
                            }
                          }}
                          title="काढून टाका"
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setIsProtocolManagerOpen(false)}
                className="px-4 py-1.5 bg-slate-900 text-white font-bold rounded-xl hover:bg-black cursor-pointer shadow-2xs"
              >
                पूर्ण झाले (Done)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Clinical Module Creator Modal */}
      {isCreatingNewModule && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-3 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-extrabold text-slate-900">Create Custom Clinical Suite</h3>
              <button type="button" onClick={() => setIsCreatingNewModule(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="size-4" /></button>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Module Name (e.g. Veneer Bonding, Sinus Lift)"
                value={newModuleName}
                onChange={(e) => setNewModuleName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold outline-none focus:border-indigo-600"
              />
              <input
                type="text"
                placeholder="First Clinical Step..."
                value={newModuleFirstStep}
                onChange={(e) => setNewModuleFirstStep(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-600"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setIsCreatingNewModule(false)} className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button type="button" onClick={handleCreateNewModule} className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 cursor-pointer">Create Module</button>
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