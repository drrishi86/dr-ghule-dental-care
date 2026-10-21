import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  Database, Plus, Trash2, Edit2, Save, X, CheckCircle2, DollarSign,
  Pill, Activity, HeartPulse, Printer, Sparkles, Columns, Check, Search,
  Settings2, ArrowDownAZ, ShieldCheck, Lock, Wrench, Layers, Scissors,
  Truck, Palette, Eye, RotateCcw, Tag, Calculator, AlertTriangle, RefreshCw
} from "lucide-react";
import {
  MASTER_PROCEDURES, MASTER_CONDITIONS, getClinicLetterheadConfig, setClinicLetterheadConfig,
  LetterheadConfig, WhatsAppTemplateConfig, DEFAULT_WHATSAPP_TEMPLATES,
  getLocalWhatsAppTemplates, saveLocalWhatsAppTemplates, syncWhatsAppTemplatesFromCloud,
  upsertWhatsAppTemplatesToCloud, renderWhatsAppTemplate,
  DEFAULT_MASTER_MEDICINES, MasterMedicineRecord,
  ConsultantDoctorProfile, getLocalConsultantsDirectory, saveLocalConsultantsDirectory,
  executeMasterFactoryReset, getCurrentUserSession
} from "@/lib/clinicStore";
import { UserCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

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
const IMPLANT_LIBRARY_KEY = "clinic_implant_library_master";
const IMPLANT_PROSTHESIS_KEY = "clinic_implant_prosthesis_master";
const BONE_GRAFT_LIBRARY_KEY = "clinic_bone_graft_library_master";
const MEMBRANE_LIBRARY_KEY = "clinic_membrane_library_master";
const SUTURE_LIBRARY_KEY = "clinic_suture_library_master";
const BONE_GRAFT_TYPES_KEY = "clinic_bg_types_master";
const MEMBRANE_TYPES_KEY = "clinic_mem_types_master";
const SUTURE_TYPES_KEY = "clinic_suture_types_master";
const IMPLANT_EXTRA_COLS_KEY = "clinic_implant_extra_cols_master";
const ADMIN_PASSWORD_KEY = "clinic_admin_password";
const STAFF_PIN_KEY = "clinic_staff_pin";
const DENTAL_LABS_MASTER_KEY = "clinic_dental_labs_master";
const PROSTHESIS_TYPES_MASTER_KEY = "clinic_prosthesis_types_master";
const SHADE_GUIDE_MASTER_KEY = "clinic_shade_guide_master";

export interface DynamicColumn { id: string; label: string; }
export interface DentalLabMasterItem { id: string; name: string; contactPerson?: string; phone?: string; turnaroundDays: number; }
export interface ImplantSystemMasterItem { id: string; companyName: string; implantSystem: string; implantType?: string; sizes: string; abutmentTypes: string; prosthesisTypes?: string; notes?: string; customFields?: Record<string, string>; }
export interface BoneGraftMasterItem { id: string; brand: string; type: string; details: string; customFields?: Record<string, string>; }
export interface MembraneMasterItem { id: string; brand: string; type: string; details: string; customFields?: Record<string, string>; }
export interface SutureMasterItem { id: string; company: string; name: string; type: string; size: string; needleProfile?: string; customFields?: Record<string, string>; }
export interface FormularyColumnConfig { id: string; label: string; showInRxReference: boolean; }
export interface FormularyDropdownsConfig { types: string[]; frequencies: string[]; durations: string[]; timings: string[]; }

export const DEFAULT_BONE_GRAFT_TYPES = ["Xenograft (Bovine)", "Allograft (DFDBA / FDBA)", "Synthetic (Alloplast - Bioactive Glass)", "Synthetic (Beta-TCP / HA)", "Autograft Bone Scraping / Block"];
export const DEFAULT_MEMBRANE_TYPES = ["Resorbable Porcine Collagen", "Resorbable Bovine Collagen", "Non-Resorbable (dPTFE)", "Non-Resorbable (ePTFE)", "Titanium-Reinforced PTFE", "Titanium Mesh", "Pericardium Membrane"];
export const DEFAULT_SUTURE_TYPES = ["Braided Synthetic Absorbable (Vicryl / PGA)", "Monofilament Synthetic Absorbable (Monocryl)", "Monofilament Non-Absorbable (Prolene / Polypropylene)", "PTFE Non-Absorbable (Cytoplast)", "Natural Non-Absorbable (Black Braided Silk)"];
export const DEFAULT_DENTAL_LABS: DentalLabMasterItem[] = [
  { id: "lab_1", name: "DentCare Dental Lab", contactPerson: "Customer Care", phone: "0484-2790000", turnaroundDays: 5 },
  { id: "lab_2", name: "Katana CAD/CAM Milling Centre", contactPerson: "Lab Dispatch", phone: "9822011223", turnaroundDays: 4 },
  { id: "lab_3", name: "Illusion Dental Laboratory", contactPerson: "Coordinator", phone: "022-41122334", turnaroundDays: 5 },
  { id: "lab_4", name: "Local Prosthetics Lab", contactPerson: "Technician", phone: "9422001122", turnaroundDays: 3 },
];
export const DEFAULT_PROSTHESIS_TYPES: string[] = [
  // 1. Zirconia & Metal-Free All-Ceramic (Katara / Illusion Standard)
  "Zirconia Monolithic Crown (Multi-Layer / Katana ML)",
  "Zirconia Ultra-Translucent Anterior Aesthetic Crown",
  "Zirconia High-Strength Posterior Molar Crown (1200 MPa)",
  "Zirconia Multi-Unit Bridge (Solid Milled)",
  "PFZ - Porcelain Veneered Zirconia (E-max Ceram Layered)",
  "IPS E-max CAD Ceramic Crown / Monolithic",
  "IPS E-max Aesthetic Veneer / Laminate",
  "IPS E-max Ceramic Inlay / Onlay",
  
  // 2. Conventional Metal & PFM Restorations
  "DMLS PFM Crown (Laser Sintered Cobalt-Chrome)",
  "Premium Ceramic PFM Crown (CAD/CAM Milled)",
  "Full Cast Metal Crown (Nickel-Free / Co-Cr)",
  "Full Cast Metal Multi-Unit Bridge",
  "Temporary PMMA Milled Crown / Trial Bridge",
  "Maryland Resin-Bonded Bridge (Ceramic / Metal Wings)",

  // 3. Implant Supported Fixed & Hybrid Prostheses (Katara Czar / Illusion)
  "Implant Screw-Retained Zirconia Crown (with Ti-Base)",
  "Implant Cement-Retained Zirconia Crown",
  "Implant Screw-Retained PFM Crown",
  "Implant Cement-Retained PFM Crown",
  "Implant Custom Titanium Abutment + Zirconia Crown",
  "Implant Ti-Base Multi-Unit Bridge (Screw Retained)",
  "Implant MUA Supported Full Arch Prosthesis (All-on-4/6)",
  "Implant Czar Ti-Hybrid Milled Bar (Screw Retained)",
  "Implant Hader / Dolder Bar Supported Overdenture (Clip-retained)",
  "Implant Ball / Locator Supported Overdenture",

  // 4. Removable Partial & Complete Dentures (RPD / CD)
  "Cast Partial Denture - Bego / Wironit Framework",
  "Cast Partial Denture with Precision Attachments",
  "Flexible Partial Denture (Valplast / Lucitone FRS)",
  "Complete Denture - BPS High-Impact Injection Milled",
  "Complete Denture - Lucitone 199 Premium Acrylic",
  "Complete Denture - Standard High-Impact",
  "Clear Aligners Setup / Retainer Splint",
  "Night Guard / Occlusal Splint (Dual Laminate)"
];
export const DEFAULT_IMPLANT_PROSTHESIS = ["Screw-Retained Zirconia Crown", "Cement-Retained Zirconia Crown", "Screw-Retained PFM Crown", "Cement-Retained PFM Crown", "Implant Supported Overdenture (Ball/Locator)", "Hybrid Denture (Milled Bar/All-on-X)", "MUA Supported Full Arch Prosthesis", "Custom Titanium Abutment + Crown", "Ti-Base Supported Crown", "Temporary PMMA Crown", "Cast Partial Denture over Implants"];
export const DEFAULT_SHADE_GUIDE: string[] = ["A1", "A2", "A3", "A3.5", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "D2", "D3", "D4", "Bleach BL1", "Bleach BL2", "Bleach BL3", "Bleach BL4", "3D Master 1M1", "3D Master 2M2", "3D Master 3M2", "3D Master 4M2"];
export const DEFAULT_IMPLANT_SYSTEMS: ImplantSystemMasterItem[] = [
  { id: "imp_1", companyName: "Bredent", implantSystem: "blueSKY", implantType: "Subcrestal Internal Torq-Tite", sizes: "Ø 3.5, 4.0, 4.5, 5.5 mm | Length: 8, 10, 12, 14 mm", abutmentTypes: "Straight, 15°/25° Angled, Multi-Unit (MUA), Ti-Base, Elegance", notes: "Platform switching, Osseo Connect surface" },
  { id: "imp_2", companyName: "Bredent", implantSystem: "copaSKY", implantType: "Ultrashort / Low Bone Height", sizes: "Ø 4.0, 5.2 mm | Length: 5.2, 6.0, 8.0 mm", abutmentTypes: "Straight, Angled, Multi-Unit (MUA), copaSKY Elegance", notes: "Ideal for resorbed posterior ridges" },
  { id: "imp_3", companyName: "Osstem", implantSystem: "TS III SA", implantType: "Tapered Internal 11° Morse Taper", sizes: "Ø 3.5, 4.0, 4.5, 5.0 mm | Length: 8.5, 10, 11.5, 13 mm", abutmentTypes: "Transfer, Dual, Angled, Multi-Unit, FreeForm Custom", notes: "SA surface / 11° Morse taper connection" },
  { id: "imp_4", companyName: "Straumann", implantSystem: "BLX", implantType: "Fully Tapered Bone Level", sizes: "Ø 3.5, 3.75, 4.0, 4.5 mm | Length: 8, 10, 12, 14 mm", abutmentTypes: "Variobase, TorcTite, Multi-Unit, Novaloc", notes: "Roxolid SLActive high-performance implant alloy" },
];
export const DEFAULT_FORMULARY_DROPDOWNS: FormularyDropdownsConfig = {
  types: ["Tablet", "Capsule", "Syrup", "Mouthwash", "Gel", "Drops", "Paint", "Injection", "ToothPaste"],
  frequencies: ["1-0-1", "1-1-1", "1-0-0", "0-0-1", "0-1-0", "SOS", "Stat"],
  durations: ["3 days", "5 days", "7 days", "10 days", "14 days", "As needed (SOS)", "1 Month"],
  timings: ["After Food", "Before Food", "Anytime"],
};
const DEFAULT_FORMULARY_COLUMNS: FormularyColumnConfig[] = [];
interface TwoDoctorsLetterheadConfig extends LetterheadConfig {
  doctor1Name?: string; doctor1Qualifications?: string; doctor1RegNo?: string;
  doctor2Name?: string; doctor2Qualifications?: string; doctor2RegNo?: string;
}
const DEFAULT_TWO_DOCTORS_CONFIG: TwoDoctorsLetterheadConfig = {
  clinicName: "Dr. Ghule Dental Care & Root Canal Centre", tagline: "Centre of Excellence for Microdentistry, Root Canal Treatment & Dental Implants",
  doctorName: "Dr. Hrishikesh Ghule (M.D.S) · Dr. Ashwini Shep Ghule (B.D.S)", qualifications: "Consultant Dental Surgeons",
  regNumber: "Reg. No: A-16133 / A-35976", phone: "+91 90678 01333", email: "drghuledentalcare@gmail.com",
  address: "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai", timings: "10:00 AM - 07:00 PM (Sunday Closed)",
  doctor1Name: "Dr. Hrishikesh Ghule", doctor1Qualifications: "M.D.S. (Root Canal Specialist & Implantologist)", doctor1RegNo: "Reg. No: MSDC-A-16133",
  doctor2Name: "Dr. Ashwini Shep Ghule", doctor2Qualifications: "B.D.S. (Chief Dental Surgeon)", doctor2RegNo: "Reg. No: MSDC-A-35976",
};

const DEFAULT_MEDICAL_CONDITIONS_SEED = ["Diabetes", "Hypertension", "Hypotension", "Angiography", "Angioplasty", "CABG", "Allergy", "Anti-platelet Therapy", "Pregnancy", "Thyroid", "Anaemia", "Asthma", "Arthritis", "Epilepsy", "Hepatitis", "Carcinoma", "TB", "Leprosy", "Kidney Ailment", "Lung Ailment", "Liver Ailment", "Migraine", "HIV", "Dengue", "Myocardial Infarction"];

function sortProceduresAlphabetically(list: { name: string; defaultCost: number; cost: number }[]) {
  return [...list].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }));
}

function sortMedicinesAlphabetically(list: MasterMedicineRecord[]) {
  return [...list].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }));
}

export function MasterEntriesPage() {
  // CURRENT USER SESSION & OWNER CHECK
  const currentSession = getCurrentUserSession();
  const isOwner = currentSession?.role?.toLowerCase() !== "receptionist";

  // MASTER FACTORY RESET STATES (OWNER ONLY)
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetPasswordInput, setResetPasswordInput] = useState("");
  const [resetConfirmWord, setResetConfirmWord] = useState("");
  const [isResettingData, setIsResettingData] = useState(false);
  const [resetErrorMsg, setResetErrorMsg] = useState("");

  const handleExecuteFactoryReset = async () => {
    setResetErrorMsg("");
    const storedAdminPassword = localStorage.getItem(ADMIN_PASSWORD_KEY) || actualAdminPassword || "ADMIN123";

    if (resetPasswordInput !== storedAdminPassword) {
      setResetErrorMsg("चुकीचा ॲडमिन पासवर्ड! ॲक्सेस नाकारण्यात आला.");
      return;
    }

    if (resetConfirmWord.trim().toUpperCase() !== "RESET") {
      setResetErrorMsg("कृपया खात्री करण्यासाठी 'RESET' हा शब्द तंतोतंत टाईप करा.");
      return;
    }

    setIsResettingData(true);
    try {
      const result = await executeMasterFactoryReset();
      setIsResettingData(false);

      if (result.success) {
        alert("✅ क्लिनिक सॉफ्टवेअर पूर्णपणे फॅक्टरी रिसेट झाले आहे. आता ॲप नव्याने सुरू होईल.");
        setIsResetModalOpen(false);
        window.location.href = "/registration";
      } else {
        setResetErrorMsg(result.message);
      }
    } catch (err: any) {
      setIsResettingData(false);
      setResetErrorMsg(err?.message || "फॅक्टरी रिसेट करताना त्रुटी आली.");
    }
  };
  const [activeTab, setActiveTab] = useState<"consultants" | "dentalLabs" | "implantLibrary" | "letterhead" | "whatsappTemplates" | "procedures" | "medicines" | "conditions" | "medical" | "security">("consultants");

  // CONSULTANT DOCTORS DIRECTORY STATE
  const [consultants, setConsultants] = useState<any[]>(() => {
    return getLocalConsultantsDirectory();
  });
  const [newConsultantName, setNewConsultantName] = useState("");
  const [newConsultantSpecialty, setNewConsultantSpecialty] = useState("Oral & Maxillofacial Surgery");
  const [newConsultantMobile, setNewConsultantMobile] = useState("");
  const [newConsultantPayoutType, setNewConsultantPayoutType] = useState<"percentage" | "fixed">("percentage");
  const [newConsultantShare, setNewConsultantShare] = useState<number>(35);
  const [newConsultantFixedFee, setNewConsultantFixedFee] = useState<number>(0);
  const [editingConsultantId, setEditingConsultantId] = useState<string | null>(null);

  const SPECIALTY_OPTIONS = [
    "Oral & Maxillofacial Surgery",
    "Orthodontics",
    "Implantology",
    "Prosthodontics",
    "Pedodontics",
    "Periodontics",
    "Endodontics",
    "Oral Medicine & Radiology"
  ];

  const handleSaveConsultant = async () => {
    if (!newConsultantName.trim()) {
      alert("कृपया कन्सल्टंट डॉक्टरांचे नाव टाका.");
      return;
    }
    const item: any = {
      id: editingConsultantId || `c_${Date.now()}`,
      name: newConsultantName.trim(),
      specialty: newConsultantSpecialty.trim(),
      mobile: newConsultantMobile.trim() || undefined,
      payoutType: newConsultantPayoutType,
      defaultSharePercent: newConsultantPayoutType === "percentage" ? (Number(newConsultantShare) || 0) : undefined,
      fixedFee: newConsultantPayoutType === "fixed" ? (Number(newConsultantFixedFee) || 0) : undefined,
    };
    let updated: any[];
    if (editingConsultantId) {
      updated = consultants.map((c) => (c.id === editingConsultantId ? item : c));
    } else {
      updated = [...consultants, item];
    }
    setConsultants(updated);
    saveLocalConsultantsDirectory(updated);
    await syncSettingToCloud("consultants_directory", updated);
    // Reset Form
    setNewConsultantName("");
    setNewConsultantSpecialty(SPECIALTY_OPTIONS[0]);
    setNewConsultantMobile("");
    setNewConsultantPayoutType("percentage");
    setNewConsultantShare(35);
    setNewConsultantFixedFee(0);
    setEditingConsultantId(null);
  };

  const handleStartEditConsultant = (c: any) => {
    setEditingConsultantId(c.id);
    setNewConsultantName(c.name);
    setNewConsultantSpecialty(c.specialty);
    setNewConsultantMobile(c.mobile || "");
    setNewConsultantPayoutType(c.payoutType || (c.fixedFee ? "fixed" : "percentage"));
    setNewConsultantShare(c.defaultSharePercent ?? 35);
    setNewConsultantFixedFee(c.fixedFee ?? 0);
  };

  const handleDeleteConsultant = async (id: string) => {
    if (!confirm("Are you sure you want to remove this consultant doctor?")) return;
    const updated = consultants.filter((c) => c.id !== id);
    setConsultants(updated);
    saveLocalConsultantsDirectory(updated);
    await syncSettingToCloud("consultants_directory", updated);
  };

  // DENTAL LABS MASTER STATE
  const [dentalLabs, setDentalLabs] = useState<DentalLabMasterItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_DENTAL_LABS;
    const saved = localStorage.getItem(DENTAL_LABS_MASTER_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_DENTAL_LABS;
  });
  const [editingLabId, setEditingLabId] = useState<string | null>(null);
  const [newLabName, setNewLabName] = useState("");
  const [newLabContact, setNewLabContact] = useState("");
  const [newLabPhone, setNewLabPhone] = useState("");
  const [newLabDays, setNewLabDays] = useState(4);

  const [prosthesisTypes, setProsthesisTypes] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_PROSTHESIS_TYPES;
    const saved = localStorage.getItem(PROSTHESIS_TYPES_MASTER_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_PROSTHESIS_TYPES;
  });
  const [newProsthesisName, setNewProsthesisName] = useState("");

  const [shadeGuide, setShadeGuide] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_SHADE_GUIDE;
    const saved = localStorage.getItem(SHADE_GUIDE_MASTER_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_SHADE_GUIDE;
  });
  const [newShadeName, setNewShadeName] = useState("");

  // 1. LETTERHEAD STATE
  const [letterhead, setLetterhead] = useState<TwoDoctorsLetterheadConfig>(() => {
    const base = getClinicLetterheadConfig();
    return {
      ...DEFAULT_TWO_DOCTORS_CONFIG, ...base,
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

  // 2. PROCEDURES & COSTS STATE
  const [procedures, setProcedures] = useState<{ name: string; defaultCost: number; cost: number }[]>(() => {
    if (typeof window === "undefined") return sortProceduresAlphabetically(MASTER_PROCEDURES.map((p) => ({ name: p, defaultCost: 1000, cost: 1000 })));
    const saved = localStorage.getItem(PROCEDURES_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortProceduresAlphabetically(
            parsed.map((item: any) => {
              const c = typeof item === "string" ? 1000 : Number(item.cost ?? item.defaultCost ?? 1000);
              return { name: typeof item === "string" ? item : item.name, defaultCost: c, cost: c };
            })
          );
        }
      } catch {}
    }
    return sortProceduresAlphabetically(MASTER_PROCEDURES.map((p) => ({ name: p, defaultCost: 1000, cost: 1000 })));
  });
  const [newProcName, setNewProcName] = useState("");
  const [newProcCost, setNewProcCost] = useState<number>(1000);
  const [procSearch, setProcSearch] = useState("");
  const [editingProcIdx, setEditingProcIdx] = useState<number | null>(null);
  const [editProcName, setEditProcName] = useState("");
  const [editProcCost, setEditProcCost] = useState<number>(0);

  // 3. DENTAL IMPLANT LIBRARY STATE
  const [implantSystems, setImplantSystems] = useState<ImplantSystemMasterItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_IMPLANT_SYSTEMS;
    const saved = localStorage.getItem(IMPLANT_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_IMPLANT_SYSTEMS;
  });
  const [implantProsthesisOptions, setImplantProsthesisOptions] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_IMPLANT_PROSTHESIS;
    const saved = localStorage.getItem(IMPLANT_PROSTHESIS_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_IMPLANT_PROSTHESIS;
  });
  const [newImpProsthesis, setNewImpProsthesis] = useState("");
  const [boneGrafts, setBoneGrafts] = useState<BoneGraftMasterItem[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(BONE_GRAFT_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [membranes, setMembranes] = useState<MembraneMasterItem[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(MEMBRANE_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [sutures, setSutures] = useState<SutureMasterItem[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(SUTURE_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [boneGraftTypes, setBoneGraftTypes] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_BONE_GRAFT_TYPES;
    const saved = localStorage.getItem(BONE_GRAFT_TYPES_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_BONE_GRAFT_TYPES;
  });
  const [membraneTypes, setMembraneTypes] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_MEMBRANE_TYPES;
    const saved = localStorage.getItem(MEMBRANE_TYPES_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MEMBRANE_TYPES;
  });
  const [sutureTypes, setSutureTypes] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_SUTURE_TYPES;
    const saved = localStorage.getItem(SUTURE_TYPES_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_SUTURE_TYPES;
  });
  const [implantExtraCols, setImplantExtraCols] = useState<DynamicColumn[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(IMPLANT_EXTRA_COLS_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [impCompany, setImpCompany] = useState("");
  const [impSystem, setImpSystem] = useState("");
  const [impType, setImpType] = useState("");
  const [impSizes, setImpSizes] = useState("");
  const [impAbutments, setImpAbutments] = useState("");
  const [impNotes, setImpNotes] = useState("");
  const [impCustomFields, setImpCustomFields] = useState<Record<string, string>>({});
  const [editingImpId, setEditingImpId] = useState<string | null>(null);
  const [bgBrand, setBgBrand] = useState("");
  const [bgType, setBgType] = useState(DEFAULT_BONE_GRAFT_TYPES[0]);
  const [bgDetails, setBgDetails] = useState("");
  const [memBrand, setMemBrand] = useState("");
  const [memType, setMemType] = useState(DEFAULT_MEMBRANE_TYPES[0]);
  const [memDetails, setMemDetails] = useState("");
  const [sutCompany, setSutCompany] = useState("");
  const [sutName, setSutName] = useState("");
  const [sutType, setSutType] = useState(DEFAULT_SUTURE_TYPES[0]);
  const [sutSize, setSutSize] = useState("3-0");
  const [sutNeedle, setSutNeedle] = useState("3/8 Circle Reverse Cutting 19mm");
  const [activeTypeManager, setActiveTypeManager] = useState<"bg" | "mem" | "sut" | null>(null);
  const [newTypeOptionText, setNewTypeOptionText] = useState("");
  const [newImpColName, setNewImpColName] = useState("");
  const [showImpColModal, setShowImpColModal] = useState(false);

  // 4. TOOTH CONDITIONS STATE
  const [conditions, setConditions] = useState<string[]>(() => {
    if (typeof window === "undefined") return MASTER_CONDITIONS;
    const saved = localStorage.getItem(CONDITIONS_KEY);
    return saved ? JSON.parse(saved) : MASTER_CONDITIONS;
  });
  const [newCondition, setNewCondition] = useState("");
  const [editingConditionIdx, setEditingConditionIdx] = useState<number | null>(null);
  const [editConditionVal, setEditConditionVal] = useState("");

  // 5. MEDICAL HISTORY STATE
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

  // 6. DRUG FORMULARY STATE
  const [formularyColumns, setFormularyColumns] = useState<FormularyColumnConfig[]>(() => {
    if (typeof window === "undefined") return DEFAULT_FORMULARY_COLUMNS;
    const saved = localStorage.getItem(FORMULARY_COLUMNS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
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
      } catch {}
    }
    return DEFAULT_FORMULARY_DROPDOWNS;
  });
  const [activeDropdownManager, setActiveDropdownManager] = useState<null | "types" | "frequencies" | "durations" | "timings">(null);
  const [newDropdownOptionText, setNewDropdownOptionText] = useState("");
  const [editingDropdownIdx, setEditingDropdownIdx] = useState<number | null>(null);
  const [editingDropdownText, setEditingDropdownText] = useState("");
  const [isColumnManagerOpen, setIsColumnManagerOpen] = useState(false);
  const [newColLabel, setNewColLabel] = useState("");
  const [newColShowInRx, setNewColShowInRx] = useState(true);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editingColLabel, setEditingColLabel] = useState("");

  // 7. SECURITY & ACCESS STATE
  const [actualAdminPassword, setActualAdminPassword] = useState(() => {
    if (typeof window === "undefined") return "ADMIN123";
    return localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
  });
  const [currentPwdInput, setCurrentPwdInput] = useState("");
  const [newPwdInput, setNewPwdInput] = useState("");
  const [confirmPwdInput, setConfirmPwdInput] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState(false);
  const [actualStaffPin, setActualStaffPin] = useState(() => {
    if (typeof window === "undefined") return "CLINIC123";
    return localStorage.getItem(STAFF_PIN_KEY) || "CLINIC123";
  });
  const [adminAuthForPinInput, setAdminAuthForPinInput] = useState("");
  const [newPinInput, setNewPinInput] = useState("");
  const [confirmPinInput, setConfirmPinInput] = useState("");
  const [pinSuccess, setPinSuccess] = useState(false);

  // 8. MASTER WHATSAPP TEMPLATES STATE
  const [whatsappTemplates, setWhatsappTemplates] = useState<Record<string, WhatsAppTemplateConfig>>(() => {
    return getLocalWhatsAppTemplates();
  });
  const [editingWaKey, setEditingWaKey] = useState<string>("registration_welcome");
  const [waCategoryFilter, setWaCategoryFilter] = useState<"All" | "Registration" | "Appointment" | "Post-Op" | "Billing">("All");
  const [waSaveSuccess, setWaSaveSuccess] = useState(false);
  
  // Custom Template Creation State
  const [isCreateWaModalOpen, setIsCreateWaModalOpen] = useState(false);
  const [newWaKey, setNewWaKey] = useState("");
  const [newWaTitle, setNewWaTitle] = useState("");
  const [newWaCategory, setNewWaCategory] = useState<"Registration" | "Appointment" | "Post-Op" | "Billing">("Post-Op");
  const [newWaDesc, setNewWaDesc] = useState("");
  const [newVariableInput, setNewVariableInput] = useState("");

  const [previewValues, setPreviewValues] = useState<Record<string, string>>({
    patientName: "Hrishi Ghule", registrationId: "2026-09-5781", regDate: "09-Oct-2026",
    clinicAddress: "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai.",
    mapsUrl: "https://maps.google.com/?q=Dr+Ghule+Dental+Care+Ambajogai", phone: "+91 90678 01333",
    referrerName: "Dr. Thorat", date: "12-Oct-2026", timeSlot: "10:30 AM", doctor: "Dr. Hrishikesh Ghule (M.D.S)",
    purpose: "Root Canal Treatment (#16)", billNo: "BILL-2026-0042", consultationFee: "200",
    iopaFee: "• IOPA Radiographs: ₹200\n", itemsList: "  • RCT Molar: ₹2000\n", totalAmount: "2400",
    paidAmount: "1500", balanceDue: "900", upiLink: "upi://pay?pa=9067801333@upi&pn=Dr%20Ghule%20Dental%20Care&am=900&cu=INR", upiId: "9067801333@upi"
  });

  const normalizeMedicineRecord = (raw: any, idx: number): MasterMedicineRecord => {
    const dosageVal = raw.dosage || raw.strength || "Standard";
    const freqVal = raw.freq || raw.frequency || "1-0-1";
    const specInst = raw.specificInstructions ?? raw.instructions ?? "";
    const timingVal = raw.timing || "After Food";
    const custom: Record<string, string> = { ...(raw.customFields || {}) };
    if (raw.drugInteractions && !custom.drugInteractions) custom.drugInteractions = raw.drugInteractions;
    
    return {
      id: raw.id || `med_${Date.now()}_${idx}`, name: raw.name || "", type: raw.type || "Tablet",
      dosage: dosageVal, strength: dosageVal, freq: freqVal, frequency: freqVal, duration: raw.duration || "5 days",
      timing: timingVal, specificInstructions: specInst, instructions: specInst, 
      therapeuticCategory: raw.therapeuticCategory || "",
      baseDosePerKg: raw.baseDosePerKg || "",
      maximumDose: raw.maximumDose || "",
      drugInteractions: raw.drugInteractions || custom.drugInteractions || "",
      calcDosePerKg: raw.calcDosePerKg ? Number(raw.calcDosePerKg) : undefined,
      calcContentMg: raw.calcContentMg ? Number(raw.calcContentMg) : undefined,
      calcVolumeMl: raw.calcVolumeMl ? Number(raw.calcVolumeMl) : undefined,
      customFields: custom,
    };
  };

  const [medicines, setMedicines] = useState<MasterMedicineRecord[]>(() => {
    if (typeof window === "undefined") return sortMedicinesAlphabetically(DEFAULT_MASTER_MEDICINES);
    const saved = localStorage.getItem(MEDICINES_KEY) || localStorage.getItem(MEDICINES_DATA_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortMedicinesAlphabetically(parsed.map((m: any, i: number) => normalizeMedicineRecord(m, i)));
        }
      } catch {}
    }
    return sortMedicinesAlphabetically(DEFAULT_MASTER_MEDICINES);
  });

  const [editingMedIndex, setEditingMedIndex] = useState<number | null>(null);
  const [medName, setMedName] = useState("");
  const [medType, setMedType] = useState("Tablet");
  const [medDosage, setMedDosage] = useState("");
  const [medFreq, setMedFreq] = useState("1-0-1");
  const [medDuration, setMedDuration] = useState("5 days");
  const [medTiming, setMedTiming] = useState<string>("After Food");
  const [medSpecificInstructions, setMedSpecificInstructions] = useState("");
  const [medTherapeuticCategory, setMedTherapeuticCategory] = useState("");
  const [medBaseDosePerKg, setMedBaseDosePerKg] = useState("");
  const [medMaximumDose, setMedMaximumDose] = useState("");
  const [medDrugInteractions, setMedDrugInteractions] = useState("");
  const [medSideEffects, setMedSideEffects] = useState("");
  
  const [medCalcDosePerKg, setMedCalcDosePerKg] = useState<string>("");
  const [medCalcContentMg, setMedCalcContentMg] = useState<string>("");
  const [medCalcVolumeMl, setMedCalcVolumeMl] = useState<string>("");

  const [medCustomFields, setMedCustomFields] = useState<Record<string, string>>({});
  const [medSearch, setMedSearch] = useState("");
  const medFormRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadCloudSettings() {
      try {
        const cloudWa = await syncWhatsAppTemplatesFromCloud();
        if (cloudWa) {
          setWhatsappTemplates(cloudWa);
          if (!cloudWa[editingWaKey]) {
            setEditingWaKey(Object.keys(cloudWa)[0] || "registration_welcome");
          }
        }

        const { data, error } = await supabase.from("clinic_settings").select("*");
        if (!error && data) {
          data.forEach((row: any) => {
            if (row.key === "dental_labs" && Array.isArray(row.value)) { setDentalLabs(row.value); localStorage.setItem(DENTAL_LABS_MASTER_KEY, JSON.stringify(row.value)); }
            if (row.key === "prosthesis_types" && Array.isArray(row.value)) { setProsthesisTypes(row.value); localStorage.setItem(PROSTHESIS_TYPES_MASTER_KEY, JSON.stringify(row.value)); }
            if (row.key === "shade_guide" && Array.isArray(row.value)) { setShadeGuide(row.value); localStorage.setItem(SHADE_GUIDE_MASTER_KEY, JSON.stringify(row.value)); }
            if (row.key === "letterhead" && row.value) {
              const val = row.value;
              setLetterhead((prev) => ({
                ...prev, ...val,
                doctor1Name: val.doctor1Name || prev.doctor1Name, doctor1Qualifications: val.doctor1Qualifications || prev.doctor1Qualifications,
                doctor1RegNo: val.doctor1RegNo || prev.doctor1RegNo, doctor2Name: val.doctor2Name || prev.doctor2Name,
                doctor2Qualifications: val.doctor2Qualifications || prev.doctor2Qualifications, doctor2RegNo: val.doctor2RegNo || prev.doctor2RegNo,
                timings: val.timings || "10:00 AM - 07:00 PM (Sunday Closed)",
              }));
              setClinicLetterheadConfig(val);
            }
            if (row.key === "procedures" && Array.isArray(row.value)) {
              const normalized = sortProceduresAlphabetically(row.value.map((item: any) => { const c = typeof item === "string" ? 1000 : Number(item.cost ?? item.defaultCost ?? 1000); return { name: typeof item === "string" ? item : item.name, defaultCost: c, cost: c }; }));
              setProcedures(normalized); localStorage.setItem(PROCEDURES_KEY, JSON.stringify(normalized));
            }
            if (row.key === "implant_library" && Array.isArray(row.value)) { setImplantSystems(row.value); localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(row.value)); }
            if (row.key === "implant_prosthesis_options" && Array.isArray(row.value)) { setImplantProsthesisOptions(row.value); localStorage.setItem(IMPLANT_PROSTHESIS_KEY, JSON.stringify(row.value)); }
            if (row.key === "bone_graft_library" && Array.isArray(row.value)) { setBoneGrafts(row.value); localStorage.setItem(BONE_GRAFT_LIBRARY_KEY, JSON.stringify(row.value)); }
            if (row.key === "membrane_library" && Array.isArray(row.value)) { setMembranes(row.value); localStorage.setItem(MEMBRANE_LIBRARY_KEY, JSON.stringify(row.value)); }
            if (row.key === "suture_library" && Array.isArray(row.value)) { setSutures(row.value); localStorage.setItem(SUTURE_LIBRARY_KEY, JSON.stringify(row.value)); }
            if (row.key === "bg_types" && Array.isArray(row.value)) { setBoneGraftTypes(row.value); localStorage.setItem(BONE_GRAFT_TYPES_KEY, JSON.stringify(row.value)); }
            if (row.key === "mem_types" && Array.isArray(row.value)) { setMembraneTypes(row.value); localStorage.setItem(MEMBRANE_TYPES_KEY, JSON.stringify(row.value)); }
            if (row.key === "suture_types" && Array.isArray(row.value)) { setSutureTypes(row.value); localStorage.setItem(SUTURE_TYPES_KEY, JSON.stringify(row.value)); }
            if (row.key === "conditions" && Array.isArray(row.value)) { setConditions(row.value); localStorage.setItem(CONDITIONS_KEY, JSON.stringify(row.value)); }
            if (row.key === "medical" && Array.isArray(row.value)) { setMedicalConditions(row.value); localStorage.setItem(MEDICAL_KEY, JSON.stringify(row.value)); }
            if (row.key === "formulary_columns" && Array.isArray(row.value)) { setFormularyColumns(row.value); localStorage.setItem(FORMULARY_COLUMNS_KEY, JSON.stringify(row.value)); }
            if (row.key === "formulary_dropdowns" && row.value && typeof row.value === "object") {
              const mergedDropdowns: FormularyDropdownsConfig = {
                types: Array.isArray(row.value.types) && row.value.types.length > 0 ? row.value.types : DEFAULT_FORMULARY_DROPDOWNS.types,
                frequencies: Array.isArray(row.value.frequencies) && row.value.frequencies.length > 0 ? row.value.frequencies : DEFAULT_FORMULARY_DROPDOWNS.frequencies,
                durations: Array.isArray(row.value.durations) && row.value.durations.length > 0 ? row.value.durations : DEFAULT_FORMULARY_DROPDOWNS.durations,
                timings: Array.isArray(row.value.timings) && row.value.timings.length > 0 ? row.value.timings : DEFAULT_FORMULARY_DROPDOWNS.timings,
              };
              setFormularyDropdowns(mergedDropdowns); localStorage.setItem(FORMULARY_DROPDOWNS_KEY, JSON.stringify(mergedDropdowns));
            }
            if (row.key === "medicines" && Array.isArray(row.value)) {
              const normalizedMeds = sortMedicinesAlphabetically(row.value.map((m: any, i: number) => normalizeMedicineRecord(m, i)));
              setMedicines(normalizedMeds); localStorage.setItem(MEDICINES_KEY, JSON.stringify(normalizedMeds)); localStorage.setItem(MEDICINES_DATA_KEY, JSON.stringify(normalizedMeds));
            }
            if (row.key === "admin_password" && typeof row.value === "string") { setActualAdminPassword(row.value); localStorage.setItem(ADMIN_PASSWORD_KEY, row.value); }
            if (row.key === "staff_pin" && typeof row.value === "string") { setActualStaffPin(row.value); localStorage.setItem(STAFF_PIN_KEY, row.value); }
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
      await supabase.from("clinic_settings").upsert({ key, value, updated_at: new Date().toISOString() });
    } catch (e) {
      console.error(`Failed to push ${key} to cloud:`, e);
    }
  };

  const currentWaTemplate = whatsappTemplates[editingWaKey] || DEFAULT_WHATSAPP_TEMPLATES["registration_welcome"];
  const isDefaultTemplate = Object.keys(DEFAULT_WHATSAPP_TEMPLATES).includes(editingWaKey);

  const handleUpdateCurrentWaTemplateText = (newText: string) => {
    const updated = {
      ...whatsappTemplates,
      [editingWaKey]: {
        ...currentWaTemplate,
        template: newText,
      },
    };
    setWhatsappTemplates(updated);
  };

  const handleAddVariable = () => {
    const v = newVariableInput.trim().replace(/[^a-zA-Z0-9]/g, "");
    if (!v) return;
    if (currentWaTemplate.variables.includes(v)) {
      setNewVariableInput("");
      return;
    }
    const updated = {
      ...whatsappTemplates,
      [editingWaKey]: {
        ...currentWaTemplate,
        variables: [...currentWaTemplate.variables, v],
      },
    };
    setWhatsappTemplates(updated);
    setNewVariableInput("");
  };

  const handleInsertWaVariable = (varName: string) => {
    const tag = `{{${varName}}}`;
    const newText = (currentWaTemplate.template || "") + tag;
    handleUpdateCurrentWaTemplateText(newText);
  };

  const handleCreateWaTemplate = async () => {
    if (!newWaKey.trim() || !newWaTitle.trim()) {
      alert("Template Key and Title are required.");
      return;
    }
    const safeKey = newWaKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
    if (whatsappTemplates[safeKey]) {
      alert("A template with this key already exists. Please choose a unique key.");
      return;
    }
    const newTemplate: WhatsAppTemplateConfig = {
      key: safeKey,
      title: newWaTitle.trim(),
      category: newWaCategory,
      description: newWaDesc.trim(),
      variables: ["patientName", "clinicAddress", "phone"],
      template: `*Dr. Ghule Dental Care & Root Canal Centre*\n\nDear *{{patientName}}*,\n\n[Enter your message here...]\n\n📍 {{clinicAddress}}\n📞 Helpline: {{phone}}`
    };
    const updated = { ...whatsappTemplates, [safeKey]: newTemplate };
    setWhatsappTemplates(updated);
    setEditingWaKey(safeKey);
    setIsCreateWaModalOpen(false);
    setNewWaKey("");
    setNewWaTitle("");
    setNewWaDesc("");
    await upsertWhatsAppTemplatesToCloud(updated);
  };

  const handleDeleteWaTemplate = async (key: string) => {
    if (isDefaultTemplate) {
      alert("Cannot delete standard factory templates. You can reset or edit them instead.");
      return;
    }
    if (confirm(`Are you sure you want to delete the custom template "${whatsappTemplates[key]?.title}"?`)) {
      const updated = { ...whatsappTemplates };
      delete updated[key];
      setWhatsappTemplates(updated);
      setEditingWaKey(Object.keys(updated)[0] || "registration_welcome");
      await upsertWhatsAppTemplatesToCloud(updated);
    }
  };

  const handleSaveWaTemplates = async () => {
    await upsertWhatsAppTemplatesToCloud(whatsappTemplates);
    setWaSaveSuccess(true);
    setTimeout(() => setWaSaveSuccess(false), 3000);
  };

  const handleResetCurrentWaTemplate = () => {
    if (confirm(`Reset "${currentWaTemplate.title}" to standard clinic default?`)) {
      const updated = {
        ...whatsappTemplates,
        [editingWaKey]: DEFAULT_WHATSAPP_TEMPLATES[editingWaKey],
      };
      setWhatsappTemplates(updated);
    }
  };

  const handleResetAllWaTemplates = async () => {
    if (confirm("Reset ALL templates to original clinic defaults? Note: Custom templates will be preserved.")) {
      const merged = { ...whatsappTemplates, ...DEFAULT_WHATSAPP_TEMPLATES };
      setWhatsappTemplates(merged);
      await upsertWhatsAppTemplatesToCloud(merged);
      alert("Standard WhatsApp templates successfully reset to factory defaults.");
    }
  };

  const handleAddDentalLab = async () => {
    if (!newLabName.trim()) return;
    const item: DentalLabMasterItem = {
      id: editingLabId || `lab_${Date.now()}`,
      name: newLabName.trim(),
      contactPerson: newLabContact.trim() || undefined,
      phone: newLabPhone.trim() || undefined,
      turnaroundDays: Number(newLabDays) || 4,
    };
    let updated: DentalLabMasterItem[];
    if (editingLabId) {
      updated = dentalLabs.map((l) => (l.id === editingLabId ? item : l));
    } else {
      updated = [...dentalLabs, item];
    }
    setDentalLabs(updated);
    localStorage.setItem(DENTAL_LABS_MASTER_KEY, JSON.stringify(updated));
    await syncSettingToCloud("dental_labs", updated);
    setEditingLabId(null);
    setNewLabName("");
    setNewLabContact("");
    setNewLabPhone("");
    setNewLabDays(4);
  };

  const handleDeleteDentalLab = async (id: string) => {
    if (!confirm("Delete this dental laboratory partner from master list?")) return;
    const updated = dentalLabs.filter((l) => l.id !== id);
    setDentalLabs(updated); localStorage.setItem(DENTAL_LABS_MASTER_KEY, JSON.stringify(updated)); await syncSettingToCloud("dental_labs", updated);
  };

  const handleAddProsthesisType = async () => {
    if (!newProsthesisName.trim()) return;
    const val = newProsthesisName.trim();
    if (prosthesisTypes.includes(val)) return;
    const updated = [...prosthesisTypes, val];
    setProsthesisTypes(updated); localStorage.setItem(PROSTHESIS_TYPES_MASTER_KEY, JSON.stringify(updated)); await syncSettingToCloud("prosthesis_types", updated);
    setNewProsthesisName("");
  };

  const handleDeleteProsthesisType = async (val: string) => {
    const updated = prosthesisTypes.filter((p) => p !== val);
    setProsthesisTypes(updated); localStorage.setItem(PROSTHESIS_TYPES_MASTER_KEY, JSON.stringify(updated)); await syncSettingToCloud("prosthesis_types", updated);
  };

  const handleAddShade = async () => {
    if (!newShadeName.trim()) return;
    const val = newShadeName.trim();
    if (shadeGuide.includes(val)) return;
    const updated = [...shadeGuide, val];
    setShadeGuide(updated); localStorage.setItem(SHADE_GUIDE_MASTER_KEY, JSON.stringify(updated)); await syncSettingToCloud("shade_guide", updated);
    setNewShadeName("");
  };

  const handleDeleteShade = async (val: string) => {
    const updated = shadeGuide.filter((s) => s !== val);
    setShadeGuide(updated); localStorage.setItem(SHADE_GUIDE_MASTER_KEY, JSON.stringify(updated)); await syncSettingToCloud("shade_guide", updated);
  };

  const saveProceduresList = async (updated: { name: string; defaultCost: number; cost: number }[]) => {
    const sorted = sortProceduresAlphabetically(updated);
    setProcedures(sorted); localStorage.setItem(PROCEDURES_KEY, JSON.stringify(sorted)); await syncSettingToCloud("procedures", sorted);
  };

  const handleAddProcedure = async () => {
    if (!newProcName.trim()) return;
    const costVal = Number(newProcCost) || 0;
    const updated = [...procedures, { name: newProcName.trim(), defaultCost: costVal, cost: costVal }];
    await saveProceduresList(updated); setNewProcName(""); setNewProcCost(1000);
  };

  const handleStartEditProc = (idx: number) => {
    setEditingProcIdx(idx); setEditProcName(procedures[idx].name); setEditProcCost(procedures[idx].defaultCost);
  };

  const handleSaveEditProc = async (idx: number) => {
    if (!editProcName.trim()) return;
    const costVal = Number(editProcCost) || 0;
    const updated = procedures.map((p, i) => i === idx ? { name: editProcName.trim(), defaultCost: costVal, cost: costVal } : p);
    setEditingProcIdx(null); await saveProceduresList(updated);
  };

  const handleDeleteProcedure = async (idx: number) => {
    const updated = procedures.filter((_, i) => i !== idx);
    await saveProceduresList(updated);
  };

  const handleUpdatePassword = async () => {
    if (currentPwdInput !== actualAdminPassword) { alert("Current Master Password is incorrect."); return; }
    if (newPwdInput.length < 4) { alert("New password must be at least 4 characters long."); return; }
    if (newPwdInput !== confirmPwdInput) { alert("New passwords do not match."); return; }
    setActualAdminPassword(newPwdInput); localStorage.setItem(ADMIN_PASSWORD_KEY, newPwdInput); await syncSettingToCloud("admin_password", newPwdInput);
    setPwdSuccess(true); setCurrentPwdInput(""); setNewPwdInput(""); setConfirmPwdInput(""); setTimeout(() => setPwdSuccess(false), 3000);
  };

  const handleUpdateStaffPin = async () => {
    if (adminAuthForPinInput !== actualAdminPassword) { alert("Admin Master Password is required to authorize changing the Staff PIN."); return; }
    if (newPinInput.length < 4) { alert("New PIN must be at least 4 characters long."); return; }
    if (newPinInput !== confirmPinInput) { alert("New PINs do not match."); return; }
    setActualStaffPin(newPinInput); localStorage.setItem(STAFF_PIN_KEY, newPinInput); await syncSettingToCloud("staff_pin", newPinInput);
    setPinSuccess(true); setAdminAuthForPinInput(""); setNewPinInput(""); setConfirmPinInput(""); setTimeout(() => setPinSuccess(false), 3000);
  };

  const handleSaveLetterhead = async () => {
    const mergedDocName = `${letterhead.doctor1Name || "Dr. Hrishikesh Ghule"} · ${letterhead.doctor2Name || "Dr. Ashwini Shep Ghule"}`;
    const mergedRegNo = `${letterhead.doctor1RegNo || "A-16133"} / ${letterhead.doctor2RegNo || "A-35976"}`.replace(/Reg\. No:\s*/g, "Reg. No: ");
    const updatedConfig: TwoDoctorsLetterheadConfig = { ...letterhead, doctorName: mergedDocName, regNumber: mergedRegNo };
    setLetterhead(updatedConfig); setClinicLetterheadConfig(updatedConfig); await syncSettingToCloud("letterhead", updatedConfig);
    setLetterheadSaved(true); setTimeout(() => setLetterheadSaved(false), 3000);
  };

  const handleResetLetterhead = async () => {
    if (confirm("Reset letterhead settings to factory defaults?")) {
      setLetterhead(DEFAULT_TWO_DOCTORS_CONFIG); setClinicLetterheadConfig(DEFAULT_TWO_DOCTORS_CONFIG); await syncSettingToCloud("letterhead", DEFAULT_TWO_DOCTORS_CONFIG);
    }
  };

  const handleAddImplantExtraCol = async () => {
    const colName = newImpColName.trim();
    if (!colName) return;
    const id = `col_${Date.now()}`;
    const updated = [...implantExtraCols, { id, label: colName }];
    setImplantExtraCols(updated); localStorage.setItem(IMPLANT_EXTRA_COLS_KEY, JSON.stringify(updated)); await syncSettingToCloud("implant_extra_cols", updated);
    setNewImpColName(""); setShowImpColModal(false);
  };

  const handleSaveImplantSystem = async () => {
    if (!impCompany.trim() || !impSystem.trim()) { alert("Please enter both Implant Company and Implant System name."); return; }
    const item: ImplantSystemMasterItem = {
      id: editingImpId || `imp_${Date.now()}`, companyName: impCompany.trim(), implantSystem: impSystem.trim(), implantType: impType.trim(),
      sizes: impSizes.trim(), abutmentTypes: impAbutments.trim(), notes: impNotes.trim(), customFields: { ...impCustomFields },
    };
    let updated: ImplantSystemMasterItem[];
    if (editingImpId) { updated = implantSystems.map((m) => (m.id === editingImpId ? item : m)); } else { updated = [...implantSystems, item]; }
    setImplantSystems(updated); localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(updated)); await syncSettingToCloud("implant_library", updated);
    setImpCompany(""); setImpSystem(""); setImpType(""); setImpSizes(""); setImpAbutments(""); setImpNotes(""); setImpCustomFields({}); setEditingImpId(null);
  };

  const handleDeleteImplantSystem = async (id: string) => {
    if (!confirm("Delete this implant system from library?")) return;
    const updated = implantSystems.filter((m) => m.id !== id);
    setImplantSystems(updated); localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(updated)); await syncSettingToCloud("implant_library", updated);
  };

  const handleAddImpProsthesis = async () => {
    if (!newImpProsthesis.trim()) return;
    const val = newImpProsthesis.trim();
    if (implantProsthesisOptions.includes(val)) return;
    const updated = [...implantProsthesisOptions, val];
    setImplantProsthesisOptions(updated); localStorage.setItem(IMPLANT_PROSTHESIS_KEY, JSON.stringify(updated)); await syncSettingToCloud("implant_prosthesis_options", updated);
    setNewImpProsthesis("");
  };

  const handleDeleteImpProsthesis = async (val: string) => {
    if (!confirm(`Delete "${val}" from Prosthesis Options?`)) return;
    const updated = implantProsthesisOptions.filter((p) => p !== val);
    setImplantProsthesisOptions(updated); localStorage.setItem(IMPLANT_PROSTHESIS_KEY, JSON.stringify(updated)); await syncSettingToCloud("implant_prosthesis_options", updated);
  };

  const handleAddBoneGraft = async () => {
    if (!bgBrand.trim()) return;
    const item: BoneGraftMasterItem = { id: `bg_${Date.now()}`, brand: bgBrand.trim(), type: bgType.trim(), details: bgDetails.trim() };
    const updated = [...boneGrafts, item];
    setBoneGrafts(updated); localStorage.setItem(BONE_GRAFT_LIBRARY_KEY, JSON.stringify(updated)); await syncSettingToCloud("bone_graft_library", updated);
    setBgBrand(""); setBgDetails("");
  };

  const handleDeleteBoneGraft = async (id: string) => {
    const updated = boneGrafts.filter((m) => m.id !== id);
    setBoneGrafts(updated); localStorage.setItem(BONE_GRAFT_LIBRARY_KEY, JSON.stringify(updated)); await syncSettingToCloud("bone_graft_library", updated);
  };

  const handleAddMembrane = async () => {
    if (!memBrand.trim()) return;
    const item: MembraneMasterItem = { id: `mem_${Date.now()}`, brand: memBrand.trim(), type: memType.trim(), details: memDetails.trim() };
    const updated = [...membranes, item];
    setMembranes(updated); localStorage.setItem(MEMBRANE_LIBRARY_KEY, JSON.stringify(updated)); await syncSettingToCloud("membrane_library", updated);
    setMemBrand(""); setMemDetails("");
  };

  const handleDeleteMembrane = async (id: string) => {
    const updated = membranes.filter((m) => m.id !== id);
    setMembranes(updated); localStorage.setItem(MEMBRANE_LIBRARY_KEY, JSON.stringify(updated)); await syncSettingToCloud("membrane_library", updated);
  };

  const handleAddSuture = async () => {
    if (!sutName.trim()) return;
    const item: SutureMasterItem = { id: `sut_${Date.now()}`, company: sutCompany.trim() || "Standard", name: sutName.trim(), type: sutType, size: sutSize.trim(), needleProfile: sutNeedle.trim() };
    const updated = [...sutures, item];
    setSutures(updated); localStorage.setItem(SUTURE_LIBRARY_KEY, JSON.stringify(updated)); await syncSettingToCloud("suture_library", updated);
    setSutName(""); setSutCompany("");
  };

  const handleDeleteSuture = async (id: string) => {
    const updated = sutures.filter((s) => s.id !== id);
    setSutures(updated); localStorage.setItem(SUTURE_LIBRARY_KEY, JSON.stringify(updated)); await syncSettingToCloud("suture_library", updated);
  };

  const handleAddTypeOption = async (category: "bg" | "mem" | "sut") => {
    const text = newTypeOptionText.trim();
    if (!text) return;
    if (category === "bg") {
      const updated = Array.from(new Set([...boneGraftTypes, text]));
      setBoneGraftTypes(updated); localStorage.setItem(BONE_GRAFT_TYPES_KEY, JSON.stringify(updated)); await syncSettingToCloud("bg_types", updated); setBgType(text);
    } else if (category === "mem") {
      const updated = Array.from(new Set([...membraneTypes, text]));
      setMembraneTypes(updated); localStorage.setItem(MEMBRANE_TYPES_KEY, JSON.stringify(updated)); await syncSettingToCloud("mem_types", updated); setMemType(text);
    } else {
      const updated = Array.from(new Set([...sutureTypes, text]));
      setSutureTypes(updated); localStorage.setItem(SUTURE_TYPES_KEY, JSON.stringify(updated)); await syncSettingToCloud("suture_types", updated); setSutType(text);
    }
    setNewTypeOptionText("");
  };

  const handleDeleteTypeOption = async (category: "bg" | "mem" | "sut", optToRemove: string) => {
    if (!confirm(`Delete "${optToRemove}" from dropdown options?`)) return;
    if (category === "bg") {
      const updated = boneGraftTypes.filter((t) => t !== optToRemove);
      setBoneGraftTypes(updated); localStorage.setItem(BONE_GRAFT_TYPES_KEY, JSON.stringify(updated)); await syncSettingToCloud("bg_types", updated);
    } else if (category === "mem") {
      const updated = membraneTypes.filter((t) => t !== optToRemove);
      setMembraneTypes(updated); localStorage.setItem(MEMBRANE_TYPES_KEY, JSON.stringify(updated)); await syncSettingToCloud("mem_types", updated);
    } else {
      const updated = sutureTypes.filter((t) => t !== optToRemove);
      setSutureTypes(updated); localStorage.setItem(SUTURE_TYPES_KEY, JSON.stringify(updated)); await syncSettingToCloud("suture_types", updated);
    }
  };

  const saveConditionsList = async (updated: string[]) => {
    setConditions(updated); localStorage.setItem(CONDITIONS_KEY, JSON.stringify(updated)); await syncSettingToCloud("conditions", updated);
  };

  const handleAddCondition = async () => {
    if (!newCondition.trim()) return;
    const updated = [...conditions, newCondition.trim()];
    await saveConditionsList(updated); setNewCondition("");
  };

  const handleSaveEditCondition = async (idx: number) => {
    if (!editConditionVal.trim()) return;
    const updated = conditions.map((c, i) => (i === idx ? editConditionVal.trim() : c));
    setEditingConditionIdx(null); await saveConditionsList(updated);
  };

  const handleDeleteCondition = async (idx: number) => {
    const updated = conditions.filter((_, i) => i !== idx);
    await saveConditionsList(updated);
  };

  const saveMedicalList = async (updated: string[]) => {
    setMedicalConditions(updated); localStorage.setItem(MEDICAL_KEY, JSON.stringify(updated)); await syncSettingToCloud("medical", updated);
  };

  const handleAddMedical = async () => {
    if (!newMedical.trim()) return;
    const updated = [...medicalConditions, newMedical.trim()];
    await saveMedicalList(updated); setNewMedical("");
  };

  const handleSaveEditMedical = async (idx: number) => {
    if (!editMedicalVal.trim()) return;
    const updated = medicalConditions.map((m, i) => (i === idx ? editMedicalVal.trim() : m));
    setEditingMedicalIdx(null); await saveMedicalList(updated);
  };

  const handleDeleteMedical = async (idx: number) => {
    const updated = medicalConditions.filter((_, i) => i !== idx);
    await saveMedicalList(updated);
  };

  const saveFormularyDropdowns = async (updated: FormularyDropdownsConfig) => {
    setFormularyDropdowns(updated); localStorage.setItem(FORMULARY_DROPDOWNS_KEY, JSON.stringify(updated)); await syncSettingToCloud("formulary_dropdowns", updated);
  };

  const handleAddDropdownOption = async (category: keyof FormularyDropdownsConfig) => {
    const val = newDropdownOptionText.trim();
    if (!val) return;
    const currentList = formularyDropdowns[category] || [];
    if (currentList.includes(val)) { alert("This option already exists in the dropdown."); return; }
    const updated: FormularyDropdownsConfig = { ...formularyDropdowns, [category]: [...currentList, val] };
    await saveFormularyDropdowns(updated);
    if (category === "types") setMedType(val); if (category === "frequencies") setMedFreq(val); if (category === "durations") setMedDuration(val); if (category === "timings") setMedTiming(val);
    setNewDropdownOptionText("");
  };

  const handleSaveEditDropdownOption = async (category: keyof FormularyDropdownsConfig, idx: number) => {
    const val = editingDropdownText.trim();
    if (!val) return;
    const oldVal = formularyDropdowns[category][idx];
    const updatedList = formularyDropdowns[category].map((item, i) => (i === idx ? val : item));
    const updated: FormularyDropdownsConfig = { ...formularyDropdowns, [category]: updatedList };
    setEditingDropdownIdx(null); setEditingDropdownText(""); await saveFormularyDropdowns(updated);
    if (category === "types" && medType === oldVal) setMedType(val); if (category === "frequencies" && medFreq === oldVal) setMedFreq(val); if (category === "durations" && medDuration === oldVal) setMedDuration(val); if (category === "timings" && medTiming === oldVal) setMedTiming(val);
  };

  const handleDeleteDropdownOption = async (category: keyof FormularyDropdownsConfig, idx: number) => {
    const currentList = formularyDropdowns[category];
    if (currentList.length <= 1) { alert("At least one dropdown option must remain."); return; }
    const optToRemove = currentList[idx];
    if (!confirm(`Delete "${optToRemove}" from dropdown options?`)) return;
    const updatedList = currentList.filter((_, i) => i !== idx);
    const updated: FormularyDropdownsConfig = { ...formularyDropdowns, [category]: updatedList };
    await saveFormularyDropdowns(updated);
    if (category === "types" && medType === optToRemove) setMedType(updatedList[0] || "Tablet"); if (category === "frequencies" && medFreq === optToRemove) setMedFreq(updatedList[0] || "1-0-1"); if (category === "durations" && medDuration === optToRemove) setMedDuration(updatedList[0] || "5 days"); if (category === "timings" && medTiming === optToRemove) setMedTiming(updatedList[0] || "After Food");
  };

  const saveFormularyColumns = async (updatedCols: FormularyColumnConfig[]) => {
    setFormularyColumns(updatedCols); localStorage.setItem(FORMULARY_COLUMNS_KEY, JSON.stringify(updatedCols)); await syncSettingToCloud("formulary_columns", updatedCols);
  };

  const handleAddFormularyColumn = async () => {
    const label = newColLabel.trim();
    if (!label) return;
    const id = `col_${label.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${Date.now().toString().slice(-4)}`;
    const updated = [...formularyColumns, { id, label, showInRxReference: newColShowInRx }];
    await saveFormularyColumns(updated); setNewColLabel(""); setNewColShowInRx(true);
  };

  const handleSaveRenameColumn = async (colId: string) => {
    if (!editingColLabel.trim()) return;
    const updated = formularyColumns.map((c) => c.id === colId ? { ...c, label: editingColLabel.trim() } : c);
    setEditingColId(null); setEditingColLabel(""); await saveFormularyColumns(updated);
  };

  const handleToggleColumnShowInRx = async (colId: string) => {
    const updated = formularyColumns.map((c) => c.id === colId ? { ...c, showInRxReference: !c.showInRxReference } : c);
    await saveFormularyColumns(updated);
  };

  const handleDeleteFormularyColumn = async (colId: string) => {
    const col = formularyColumns.find((c) => c.id === colId);
    if (!confirm(`Delete column "${col?.label || colId}" from Drug Formulary?`)) return;
    const updated = formularyColumns.filter((c) => c.id !== colId);
    await saveFormularyColumns(updated);
  };

  const resetMedicineForm = () => {
    setEditingMedIndex(null); 
    setMedName(""); 
    setMedType(formularyDropdowns.types[0] || "Tablet"); 
    setMedDosage("");
    setMedFreq(formularyDropdowns.frequencies[0] || "1-0-1"); 
    setMedDuration(formularyDropdowns.durations[1] || formularyDropdowns.durations[0] || "5 days");
    setMedTiming(formularyDropdowns.timings[0] || "After Food"); 
    setMedSpecificInstructions(""); 
    setMedTherapeuticCategory("");
    setMedBaseDosePerKg("");
    setMedMaximumDose("");
    setMedDrugInteractions("");
    setMedSideEffects("");
    setMedCalcDosePerKg("");
    setMedCalcContentMg("");
    setMedCalcVolumeMl("");
    setMedCustomFields({}); 
    setActiveDropdownManager(null);
  };

  const saveMedicinesToStoreAndCloud = async (updated: MasterMedicineRecord[]) => {
    const sorted = sortMedicinesAlphabetically(updated);
    setMedicines(sorted); localStorage.setItem(MEDICINES_KEY, JSON.stringify(sorted)); localStorage.setItem(MEDICINES_DATA_KEY, JSON.stringify(sorted));
    await syncSettingToCloud("medicines", sorted);
  };

  const handleSaveMedicine = async () => {
    if (!medName.trim()) { alert("Please enter the Medicine Name."); return; }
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
      therapeuticCategory: medTherapeuticCategory.trim(),
      baseDosePerKg: medBaseDosePerKg.trim(),
      maximumDose: medMaximumDose.trim(),
      drugInteractions: medDrugInteractions.trim(),
      calcDosePerKg: medCalcDosePerKg !== "" ? Number(medCalcDosePerKg) : undefined,
      calcContentMg: medCalcContentMg !== "" ? Number(medCalcContentMg) : undefined,
      calcVolumeMl: medCalcVolumeMl !== "" ? Number(medCalcVolumeMl) : undefined,
      customFields: { ...medCustomFields, sideEffects: medSideEffects.trim() },
    };
    let updated: MasterMedicineRecord[];
    if (editingMedIndex !== null) { updated = medicines.map((m, idx) => (idx === editingMedIndex ? record : m)); } else { updated = [record, ...medicines]; }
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
    setMedTherapeuticCategory(m.therapeuticCategory || "");
    setMedBaseDosePerKg(m.baseDosePerKg || "");
    setMedMaximumDose(m.maximumDose || "");
    setMedDrugInteractions(m.drugInteractions || "");
    setMedSideEffects(m.customFields?.sideEffects || "");
    setMedCalcDosePerKg(m.calcDosePerKg ? String(m.calcDosePerKg) : "");
    setMedCalcContentMg(m.calcContentMg ? String(m.calcContentMg) : "");
    setMedCalcVolumeMl(m.calcVolumeMl ? String(m.calcVolumeMl) : "");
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
    types: "1. TYPE Dropdown Options", frequencies: "2. FREQUENCY Dropdown Options",
    durations: "3A. DURATION Dropdown Options", timings: "3B. TIMING Dropdown Options",
  };

  const allWaTemplateKeys = Object.keys(whatsappTemplates);
  const filteredWaKeys = allWaTemplateKeys.filter((k) => {
    if (waCategoryFilter === "All") return true;
    return whatsappTemplates[k]?.category === waCategoryFilter;
  });

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <Database className="size-3 text-blue-600" />
            Clinic Master Configuration & Practice Core Settings
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Master Entries & Clinic Settings</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-2xs">
            <CheckCircle2 className="size-4 text-emerald-600" />
            Live Cloud Synced
          </span>
        </div>
      </div>
      {/* 2. Elevated Sub-Module Tab Navigator */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab("consultants")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "consultants"
              ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-xs"
              : "bg-purple-50 border border-purple-200 text-purple-900 hover:bg-purple-100"
          }`}
        >
          <UserCheck className="size-3.5" />
          <span>Consultant Doctors ({consultants.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("dentalLabs")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "dentalLabs"
              ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Truck className="size-3.5" />
          <span>Dental Labs & Shades</span>
        </button>
        <button
          onClick={() => setActiveTab("implantLibrary")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "implantLibrary"
              ? "bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Wrench className="size-3.5" />
          <span>Dental Implant Library</span>
        </button>
        <button
          onClick={() => setActiveTab("letterhead")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "letterhead"
              ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Printer className="size-3.5" />
          <span>Letterhead & Print Header</span>
        </button>
        {/* Dedicated WhatsApp Templates Tab */}
        <button
          onClick={() => setActiveTab("whatsappTemplates")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "whatsappTemplates"
              ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs ring-2 ring-emerald-500/30"
              : "bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100"
          }`}
        >
          <WhatsAppIcon className="size-3.5" />
          <span>WhatsApp Templates ({allWaTemplateKeys.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("procedures")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "procedures"
              ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <DollarSign className="size-3.5" />
          <span>Procedures & Costs</span>
        </button>
        <button
          onClick={() => setActiveTab("medicines")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "medicines"
              ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Pill className="size-3.5" />
          <span>Drug Formulary</span>
        </button>
        <button
          onClick={() => setActiveTab("conditions")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "conditions"
              ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Activity className="size-3.5" />
          <span>Tooth Conditions</span>
        </button>
        <button
          onClick={() => setActiveTab("medical")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "medical"
              ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <HeartPulse className="size-3.5" />
          <span>Medical History</span>
        </button>
        <button
          onClick={() => setActiveTab("security")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "security"
              ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <ShieldCheck className="size-3.5" />
          <span>Security & Access</span>
        </button>
      </div>
      {/* TAB 0: CONSULTANT DOCTORS DIRECTORY (Add, View, Edit, Delete) */}
      {activeTab === "consultants" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-purple-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-100 shadow-2xs">
                  <UserCheck className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Consultant Doctors Master Directory
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Manage multiple consultant doctors across specialties (Oral Surgery, Ortho, Prostho, etc.) without altering code.
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-purple-800 bg-purple-50 px-3 py-1 rounded-xl border border-purple-100 shadow-2xs">
                {consultants.length} Active Consultants
              </span>
            </div>

            {/* Add / Edit Consultant Form */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5 shadow-2xs">
              <span className="font-extrabold text-xs text-slate-800 block">
                {editingConsultantId ? "Edit Consultant Doctor Profile" : "+ Register New Consultant Doctor"}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Doctor Full Name *
                  </label>
                  <input
                    type="text"
                    placeholder="उदा. Dr. Rahul Laturiya"
                    value={newConsultantName}
                    onChange={(e) => setNewConsultantName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-purple-600 shadow-2xs"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Specialty *
                  </label>
                  <select
                    value={newConsultantSpecialty}
                    onChange={(e) => setNewConsultantSpecialty(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-purple-600 shadow-2xs"
                  >
                    {SPECIALTY_OPTIONS.map((spec) => (
                      <option key={spec} value={spec}>{spec}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Contact Mobile
                  </label>
                  <input
                    type="text"
                    placeholder="उदा. 9822011223"
                    value={newConsultantMobile}
                    onChange={(e) => setNewConsultantMobile(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono outline-none focus:border-purple-600 shadow-2xs"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Payout Type & Share *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={newConsultantPayoutType}
                      onChange={(e) => setNewConsultantPayoutType(e.target.value as any)}
                      className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800 outline-none focus:border-purple-600 shadow-2xs"
                    >
                      <option value="percentage">Share (%)</option>
                      <option value="fixed">Fixed (₹)</option>
                    </select>
                    {newConsultantPayoutType === "percentage" ? (
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={newConsultantShare}
                        onChange={(e) => setNewConsultantShare(Number(e.target.value) || 0)}
                        placeholder="%"
                        className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-mono font-bold text-right outline-none focus:border-purple-600 shadow-2xs"
                      />
                    ) : (
                      <input
                        type="number"
                        min={0}
                        value={newConsultantFixedFee}
                        onChange={(e) => setNewConsultantFixedFee(Number(e.target.value) || 0)}
                        placeholder="₹"
                        className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-mono font-bold text-right outline-none focus:border-purple-600 shadow-2xs text-purple-700"
                      />
                    )}
                  </div>
                </div>
                <div className="sm:col-span-1 flex items-end gap-1.5">
                  <button
                    type="button"
                    onClick={handleSaveConsultant}
                    className="flex-1 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs shadow-2xs cursor-pointer transition"
                  >
                    {editingConsultantId ? "Update" : "+ Save Doctor"}
                  </button>
                  {editingConsultantId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingConsultantId(null);
                        setNewConsultantName("");
                        setNewConsultantMobile("");
                        setNewConsultantPayoutType("percentage");
                        setNewConsultantShare(35);
                        setNewConsultantFixedFee(0);
                      }}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer shadow-2xs"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Consultant Directory Table */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 w-12 text-center">#</th>
                    <th className="px-4 py-3">Consultant Doctor Name</th>
                    <th className="px-4 py-3">Specialty / Department</th>
                    <th className="px-4 py-3">Mobile</th>
                    <th className="px-4 py-3 text-center">Default Share</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {consultants.map((c, idx) => (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono text-center text-slate-400 font-bold">{idx + 1}</td>
                      <td className="px-4 py-3 font-bold text-slate-900 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="size-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-[10px]">
                            {c.name.charAt(0)}
                          </span>
                          <span>{c.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-0.5 rounded-md font-bold text-[11px] bg-purple-50 text-purple-800 border border-purple-200/80">
                          {c.specialty}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">{c.mobile || "—"}</td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-emerald-700">
                        {c.payoutType === "fixed" || c.fixedFee
                          ? `₹${Number(c.fixedFee || 0).toLocaleString("en-IN")} (Fixed)`
                          : `${c.defaultSharePercent || 35}%`}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStartEditConsultant(c)}
                            title="Edit Doctor Details"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 cursor-pointer shadow-2xs transition"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteConsultant(c.id)}
                            title="Remove Doctor"
                            className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer shadow-2xs transition"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {/* NEW TAB: MASTER WHATSAPP TEMPLATES STUDIO */}
      {activeTab === "whatsappTemplates" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shadow-2xs">
                  <WhatsAppIcon className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Master WhatsApp Clinical Dispatcher Templates
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Customize the pre-drafted text, Marathi translation, and dynamic parameters for all 1-click outgoing messages.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsCreateWaModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-emerald-700 border border-emerald-300 rounded-xl font-bold text-xs shadow-2xs cursor-pointer transition hover:bg-emerald-50"
                >
                  <Plus className="size-3.5" />
                  <span>New Template</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAllWaTemplates}
                  className="px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 rounded-xl font-bold text-xs cursor-pointer shadow-2xs transition"
                >
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={handleSaveWaTemplates}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl font-bold text-xs shadow-md shadow-emerald-500/20 cursor-pointer transition hover:-translate-y-0.5"
                >
                  <Save className="size-3.5" />
                  <span>Save All Templates</span>
                </button>
              </div>
            </div>
            {waSaveSuccess && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-700 font-bold text-xs flex items-center gap-2 shadow-2xs animate-in fade-in">
                <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                <span>WhatsApp templates successfully saved to cloud and synced across all devices!</span>
              </div>
            )}
            {/* Category Filter Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">Category:</span>
              {(["All", "Registration", "Appointment", "Post-Op", "Billing"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setWaCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    waCategoryFilter === cat
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            {/* Two-Column Editor Layout: Left Template List / Right Live Editor & Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
              
              {/* Left Column: Template Cards List (4 cols) */}
              <div className="lg:col-span-4 space-y-2 max-h-[620px] overflow-y-auto pr-1">
                {filteredWaKeys.map((key) => {
                  const item = whatsappTemplates[key];
                  if (!item) return null;
                  const isSelected = editingWaKey === key;
                  return (
                    <div
                      key={key}
                      onClick={() => setEditingWaKey(key)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? "bg-emerald-50/80 border-emerald-400 shadow-xs ring-1 ring-emerald-300"
                          : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`font-bold text-xs ${isSelected ? "text-emerald-950 font-extrabold" : "text-slate-900"}`}>
                          {item.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-white text-slate-600 border border-slate-200 shadow-2xs">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-1">
                        {item.description}
                      </p>
                    </div>
                  );
                })}
              </div>
              {/* Right Column: Active Template Editor & Live Preview (8 cols) */}
              <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-slate-50/40 p-4.5 space-y-4 shadow-2xs">
                {currentWaTemplate ? (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block mb-0.5">
                          Editing: {currentWaTemplate.category} Module
                        </span>
                        <h3 className="text-base font-extrabold text-slate-900">
                          {currentWaTemplate.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        {isDefaultTemplate ? (
                          <button
                            type="button"
                            onClick={handleResetCurrentWaTemplate}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer shadow-2xs"
                          >
                            <RotateCcw className="size-3" />
                            <span>Reset Default</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDeleteWaTemplate(editingWaKey)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold cursor-pointer shadow-2xs"
                          >
                            <Trash2 className="size-3" />
                            <span>Delete Template</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {/* Variable Tags Insertion Chips */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Click to Insert Variable Tag at End:
                        </label>
                      </div>
                      
                      <div className="flex flex-wrap gap-1.5">
                        {currentWaTemplate.variables.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => handleInsertWaVariable(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100/70 hover:bg-emerald-200 text-emerald-900 font-mono text-[11px] font-bold transition cursor-pointer shadow-2xs border border-emerald-200"
                            title={`Click to append {{${v}}} to template`}
                          >
                            <span>+</span>
                            <span>{`{{${v}}}`}</span>
                          </button>
                        ))}
                      </div>
                      
                      {/* Add Custom Variable Field */}
                      <div className="flex items-center gap-1.5 mt-2.5 pt-2.5 border-t border-slate-200">
                        <input 
                          type="text" 
                          value={newVariableInput} 
                          onChange={(e) => setNewVariableInput(e.target.value)} 
                          placeholder="New variable (e.g. followUpTime)..." 
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono outline-none focus:border-emerald-500 w-48 shadow-2xs" 
                        />
                        <button 
                          type="button" 
                          onClick={handleAddVariable} 
                          className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer transition shadow-2xs"
                        >
                          Add Custom Tag
                        </button>
                      </div>
                    </div>
                    {/* Template Textarea */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                        WhatsApp Message Text Body:
                      </label>
                      <textarea
                        rows={9}
                        value={currentWaTemplate.template}
                        onChange={(e) => handleUpdateCurrentWaTemplateText(e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 bg-white p-3.5 text-xs font-mono font-medium outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 shadow-inner resize-y text-slate-900 leading-relaxed"
                        placeholder="Enter message template..."
                      />
                    </div>
                    {/* Live Simulated Preview Bubble */}
                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-800 flex items-center gap-1.5">
                          <Eye className="size-3.5 text-emerald-600" />
                          Live WhatsApp Chat Bubble Preview
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">Rendered with sample clinic data</span>
                      </div>
                      <div className="rounded-2xl border border-emerald-200 bg-[#EFEAE2] p-4 shadow-inner">
                        <div className="max-w-md rounded-2xl bg-[#DCF8C6] p-3.5 text-slate-900 shadow-xs border border-emerald-300/40 text-[11px] whitespace-pre-wrap font-sans leading-relaxed">
                          {renderWhatsAppTemplate(editingWaKey, previewValues)}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center py-12 text-slate-400">
                    Select a template from the list to edit.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* NEW TEMPLATE MODAL */}
      {isCreateWaModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Plus className="size-5 text-emerald-600" />
                Create Custom Template
              </h3>
              <button onClick={() => setIsCreateWaModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="size-5" />
              </button>
            </div>
            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700">Template Title *</label>
                <input 
                  type="text" 
                  value={newWaTitle} 
                  onChange={e => setNewWaTitle(e.target.value)} 
                  placeholder="e.g. Scaling Care Instructions" 
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-emerald-500 font-semibold shadow-2xs" 
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700">Unique Key (No spaces) *</label>
                <input 
                  type="text" 
                  value={newWaKey} 
                  onChange={e => setNewWaKey(e.target.value.replace(/\s+/g, '_').toLowerCase())} 
                  placeholder="e.g. postop_scaling" 
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-emerald-500 font-mono font-bold shadow-2xs text-emerald-700" 
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700">Category *</label>
                <select 
                  value={newWaCategory} 
                  onChange={e => setNewWaCategory(e.target.value as any)} 
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-emerald-500 shadow-2xs font-semibold bg-slate-50"
                >
                  <option value="Post-Op">Post-Op</option>
                  <option value="Registration">Registration</option>
                  <option value="Appointment">Appointment</option>
                  <option value="Billing">Billing</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700">Short Description</label>
                <input 
                  type="text" 
                  value={newWaDesc} 
                  onChange={e => setNewWaDesc(e.target.value)} 
                  placeholder="e.g. Sent after deep scaling" 
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-emerald-500 shadow-2xs" 
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button 
                onClick={() => setIsCreateWaModalOpen(false)} 
                className="rounded-xl border border-slate-200 px-4 py-2.5 font-bold text-xs text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              <button 
                onClick={handleCreateWaTemplate} 
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 font-bold text-xs text-white cursor-pointer shadow-sm"
              >
                Create Template
              </button>
            </div>
          </div>
        </div>
      )}
      {/* TAB: DENTAL LABS & SHADES MASTER */}
      {activeTab === "dentalLabs" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* 1. LAB PARTNERS DIRECTORY */}
            <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLabId(lab.id);
                                setNewLabName(lab.name);
                                setNewLabPhone(lab.phone || "");
                                setNewLabContact(lab.contactPerson || "");
                                setNewLabDays(lab.turnaroundDays || 4);
                              }}
                              className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 cursor-pointer shadow-2xs"
                              title="Edit Laboratory Details"
                            >
                              <Edit2 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDentalLab(lab.id)}
                              className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer shadow-2xs"
                              title="Delete Laboratory"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
              
              {/* Add Lab Form */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-slate-50/70 p-3.5 rounded-2xl border border-slate-200/80">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Laboratory Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. DentCare, Katana CAD/CAM..."
                    value={newLabName}
                    onChange={(e) => setNewLabName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-indigo-600 shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Phone / Mobile</label>
                  <input
                    type="text"
                    placeholder="Contact number"
                    value={newLabPhone}
                    onChange={(e) => setNewLabPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono outline-none focus:border-indigo-600 shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Avg Turnaround</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={newLabDays}
                      onChange={(e) => setNewLabDays(Number(e.target.value) || 4)}
                      className="w-16 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-bold outline-none focus:border-indigo-600 shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddDentalLab}
                      className="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-2xs transition cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>
              {/* Labs Table */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Lab Name</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3 text-center">Avg Days</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {dentalLabs.map((lab) => (
                      <tr key={lab.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-bold text-slate-900">{lab.name}</td>
                        <td className="px-4 py-3 font-mono text-slate-500">{lab.phone || "—"}</td>
                        <td className="px-4 py-3 text-center font-mono font-bold text-blue-700">
                          <span className="bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                            {lab.turnaroundDays} days
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteDentalLab(lab.id)}
                            className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {/* 2. SHADE GUIDE MASTER */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 shadow-2xs">
                    <Palette className="size-4" />
                  </div>
                  <h3 className="font-extrabold text-xs text-slate-900">VITA / Tooth Shade Library</h3>
                </div>
                <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100">
                  {shadeGuide.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="New shade (e.g. BL1, 2M2)..."
                  value={newShadeName}
                  onChange={(e) => setNewShadeName(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-amber-500 shadow-2xs"
                />
                <button
                  type="button"
                  onClick={handleAddShade}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs shadow-2xs cursor-pointer"
                >
                  + Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-72 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-100">
                {shadeGuide.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-mono font-bold text-slate-800 shadow-2xs"
                  >
                    <span>{s}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteShade(s)}
                      className="text-slate-300 hover:text-rose-600 font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
          {/* 3. PROSTHESIS TYPES DIRECTORY */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">
                Prosthesis Work-Order Options ({prosthesisTypes.length})
              </h3>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Add custom prosthesis type..."
                  value={newProsthesisName}
                  onChange={(e) => setNewProsthesisName(e.target.value)}
                  className="w-64 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-600 shadow-2xs"
                />
                <button
                  type="button"
                  onClick={handleAddProsthesisType}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-2xs cursor-pointer"
                >
                  + Add
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {prosthesisTypes.map((pt) => (
                <span
                  key={pt}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 shadow-2xs"
                >
                  <span>{pt}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteProsthesisType(pt)}
                    className="text-slate-400 hover:text-rose-600 font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* TAB 2: DENTAL IMPLANT LIBRARY */}
      {activeTab === "implantLibrary" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-xs space-y-4 hover:border-sky-300 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100 shadow-2xs">
                  <Wrench className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    1. Dental Implant Systems & Dimensions Master Library
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Implant Company, Implant System, Implant Type, dimensions, abutments, and custom clinical parameters.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImpColModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 px-3.5 py-2 text-xs font-bold hover:bg-sky-100 transition cursor-pointer shadow-2xs"
                >
                  <Plus className="size-3.5" />
                  Add Custom Parameter
                </button>
                <span className="text-xs font-bold font-mono tabular-nums text-sky-800 bg-sky-100 px-3 py-1.5 rounded-xl border border-sky-200">
                  {implantSystems.length} Systems
                </span>
              </div>
            </div>
            {showImpColModal && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 backdrop-blur-md p-4.5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-sky-900 flex items-center gap-1.5">
                    <Columns className="size-3.5 text-sky-600" />
                    Add New Parameter Column to Implant Library
                  </span>
                  <button onClick={() => setShowImpColModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                    <X className="size-4" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Parameter Name (e.g. Surface Treatment, Platform Connection, Torque Limit)..."
                    value={newImpColName}
                    onChange={(e) => setNewImpColName(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-sky-500 shadow-2xs font-medium"
                  />
                  <button
                    onClick={handleAddImplantExtraCol}
                    className="px-4.5 py-2 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white rounded-xl font-bold text-xs shadow-sm transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                  >
                    Add Column
                  </button>
                </div>
              </div>
            )}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4.5 space-y-4 shadow-2xs">
              <span className="font-extrabold text-xs text-slate-900 block">
                {editingImpId ? "Edit Implant System Entry" : "+ Register New Implant System"}
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Implant Company *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Bredent, Osstem, Straumann..."
                    value={impCompany}
                    onChange={(e) => setImpCompany(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-sky-500 shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Implant System *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. blueSKY, copaSKY, TS III SA, BLX..."
                    value={impSystem}
                    onChange={(e) => setImpSystem(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-sky-700 outline-none focus:border-sky-500 shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Implant Type (Design / Connection)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Subcrestal, Ultrashort, Bone Level..."
                    value={impType}
                    onChange={(e) => setImpType(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-sky-500 shadow-2xs font-medium"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Available Sizes (Diameters & Lengths)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Ø 3.5, 4.0, 4.5 mm | Length: 8, 10, 12, 14 mm"
                    value={impSizes}
                    onChange={(e) => setImpSizes(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-sky-500 shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Compatible Abutment Types
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Straight, 15°/25° Angled, Multi-Unit (MUA), Ti-Base..."
                    value={impAbutments}
                    onChange={(e) => setImpAbutments(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-sky-500 shadow-2xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Notes / Extras
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Platform switching, SLA surface..."
                    value={impNotes}
                    onChange={(e) => setImpNotes(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-sky-500 shadow-2xs font-medium"
                  />
                </div>
              </div>
              
              <div className="flex justify-end gap-2.5 pt-1">
                {editingImpId && (
                  <button
                    onClick={() => setEditingImpId(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer shadow-2xs"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveImplantSystem}
                  className="px-5 py-2.5 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white rounded-xl font-bold text-xs shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="size-3.5" />
                  {editingImpId ? "Update System" : "Save to Implant Library"}
                </button>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold tracking-wider text-slate-600">
                    <tr>
                      <th className="px-4 py-3.5">Company</th>
                      <th className="px-4 py-3.5 text-sky-700">System</th>
                      <th className="px-4 py-3.5">Type</th>
                      <th className="px-4 py-3.5">Sizes</th>
                      <th className="px-4 py-3.5">Abutment Options</th>
                      <th className="px-4 py-3.5">Notes</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {implantSystems.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 font-bold text-slate-900">
                          <div className="flex items-center gap-2.5">
                            <div className="size-8 rounded-xl bg-gradient-to-br from-sky-50 to-blue-100 text-sky-700 font-extrabold flex items-center justify-center shrink-0 border border-sky-200/60 shadow-2xs">
                              {m.companyName.charAt(0).toUpperCase()}
                            </div>
                            <span>{m.companyName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-bold text-sky-700">
                          <span className="bg-sky-50 border border-sky-100 px-2 py-0.5 rounded-md">
                            {m.implantSystem || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 font-medium">{m.implantType || "—"}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[11px] text-slate-600 font-semibold">{m.sizes || "—"}</td>
                        <td className="px-4 py-3.5 text-slate-600 font-medium">{m.abutmentTypes || "—"}</td>
                        <td className="px-4 py-3.5 text-slate-600 font-medium">{m.notes || "—"}</td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingImpId(m.id);
                                setImpCompany(m.companyName);
                                setImpSystem(m.implantSystem || "");
                                setImpType(m.implantType || "");
                                setImpSizes(m.sizes);
                                setImpAbutments(m.abutmentTypes);
                                setImpNotes(m.notes || "");
                              }}
                              className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                            >
                              <Edit2 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteImplantSystem(m.id)}
                              className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          {/* Additional Libraries Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 2. IMPLANT PROSTHESIS OPTIONS */}
            <div className="rounded-2xl border border-orange-200 bg-white p-4.5 shadow-xs space-y-3.5 hover:border-orange-300 transition-colors">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center border border-orange-100 shadow-2xs">
                    <Palette className="size-3.5" />
                  </div>
                  2. Implant Prosthesis Options
                </span>
                <span className="text-[10px] font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-100">
                  {implantProsthesisOptions.length} Options
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="New prosthesis option (e.g. Screw-Retained)..."
                  value={newImpProsthesis}
                  onChange={(e) => setNewImpProsthesis(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddImpProsthesis();
                  }}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-orange-500 shadow-2xs"
                />
                <button
                  type="button"
                  onClick={handleAddImpProsthesis}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold text-xs shadow-2xs cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2 max-h-52 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-100">
                {implantProsthesisOptions.map(opt => (
                  <span key={opt} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 shadow-2xs">
                    {opt}
                    <button onClick={() => handleDeleteImpProsthesis(opt)} className="text-slate-400 hover:text-rose-600 font-extrabold cursor-pointer ml-1">×</button>
                  </span>
                ))}
              </div>
            </div>
            {/* 3. BONE GRAFT LIBRARY */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4.5 shadow-xs space-y-3.5 hover:border-slate-300 transition-colors">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-2xs">
                    <Layers className="size-3.5" />
                  </div>
                  3. Bone Grafts
                </span>
                <button
                  onClick={() => setActiveTypeManager(activeTypeManager === "bg" ? null : "bg")}
                  className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Edit Types ({boneGraftTypes.length})
                </button>
              </div>
              {activeTypeManager === "bg" && (
                <div className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 backdrop-blur-xs space-y-2.5 shadow-2xs">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Add new bone graft type..."
                      value={newTypeOptionText}
                      onChange={(e) => setNewTypeOptionText(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                    />
                    <button
                      onClick={() => handleAddTypeOption("bg")}
                      className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition cursor-pointer shadow-2xs"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {boneGraftTypes.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-[10px] flex items-center gap-1 font-bold text-emerald-800 shadow-2xs">
                        {t}
                        <button onClick={() => handleDeleteTypeOption("bg", t)} className="text-rose-500 font-bold ml-0.5 cursor-pointer">×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-2 bg-slate-50/60 p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
                <input
                  type="text"
                  placeholder="Brand (e.g. Bio-Oss)..."
                  value={bgBrand}
                  onChange={(e) => setBgBrand(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500 shadow-2xs"
                />
                <select
                  value={bgType}
                  onChange={(e) => setBgType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-emerald-500 shadow-2xs font-medium"
                >
                  {boneGraftTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input
                  type="text"
                  placeholder="Volume / Details..."
                  value={bgDetails}
                  onChange={(e) => setBgDetails(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-emerald-500 shadow-2xs"
                />
                <button
                  onClick={handleAddBoneGraft}
                  className="w-full py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl font-bold text-xs shadow-2xs transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  + Add Graft
                </button>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {boneGrafts.map((bg) => (
                  <div key={bg.id} className="flex justify-between items-center p-2.5 rounded-xl border border-slate-200 bg-white text-xs shadow-2xs hover:border-slate-300 transition-colors">
                    <div>
                      <p className="font-bold text-slate-900">{bg.brand}</p>
                      <p className="text-[10px] text-slate-500 font-medium">{bg.type} · {bg.details}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteBoneGraft(bg.id)}
                      className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            {/* 4. BARRIER MEMBRANE LIBRARY */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4.5 shadow-xs space-y-3.5 hover:border-slate-300 transition-colors">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-100 shadow-2xs">
                    <Layers className="size-3.5" />
                  </div>
                  4. Membranes
                </span>
                <button
                  onClick={() => setActiveTypeManager(activeTypeManager === "mem" ? null : "mem")}
                  className="text-[11px] font-bold text-purple-700 hover:underline cursor-pointer"
                >
                  Edit Types ({membraneTypes.length})
                </button>
              </div>
              {activeTypeManager === "mem" && (
                <div className="p-3 rounded-2xl border border-purple-200 bg-purple-50/60 backdrop-blur-xs space-y-2.5 shadow-2xs">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Add new membrane type..."
                      value={newTypeOptionText}
                      onChange={(e) => setNewTypeOptionText(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                    />
                    <button
                      onClick={() => handleAddTypeOption("mem")}
                      className="px-3 py-1.5 bg-purple-600 text-white rounded-xl font-bold text-xs hover:bg-purple-700 transition cursor-pointer shadow-2xs"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {membraneTypes.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-lg bg-white border border-purple-200 text-[10px] flex items-center gap-1 font-bold text-purple-800 shadow-2xs">
                        {t}
                        <button onClick={() => handleDeleteTypeOption("mem", t)} className="text-rose-500 font-bold ml-0.5 cursor-pointer">×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-2 bg-slate-50/60 p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
                <input
                  type="text"
                  placeholder="Brand (e.g. Bio-Gide)..."
                  value={memBrand}
                  onChange={(e) => setMemBrand(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-purple-500 shadow-2xs"
                />
                <select
                  value={memType}
                  onChange={(e) => setMemType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-purple-500 shadow-2xs font-medium"
                >
                  {membraneTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input
                  type="text"
                  placeholder="Dimensions / Specs..."
                  value={memDetails}
                  onChange={(e) => setMemDetails(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-purple-500 shadow-2xs"
                />
                <button
                  onClick={handleAddMembrane}
                  className="w-full py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs shadow-2xs transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  + Add Membrane
                </button>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {membranes.map((mem) => (
                  <div key={mem.id} className="flex justify-between items-center p-2.5 rounded-xl border border-slate-200 bg-white text-xs shadow-2xs hover:border-slate-300 transition-colors">
                    <div>
                      <p className="font-bold text-slate-900">{mem.brand}</p>
                      <p className="text-[10px] text-slate-500 font-medium">{mem.type} · {mem.details}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteMembrane(mem.id)}
                      className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            {/* 5. SUTURE MATERIALS LIBRARY */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4.5 shadow-xs space-y-3.5 hover:border-slate-300 transition-colors">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                    <Scissors className="size-3.5" />
                  </div>
                  5. Suture Materials
                </span>
                <button
                  onClick={() => setActiveTypeManager(activeTypeManager === "sut" ? null : "sut")}
                  className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                >
                  Edit Types ({sutureTypes.length})
                </button>
              </div>
              {activeTypeManager === "sut" && (
                <div className="p-3 rounded-2xl border border-blue-200 bg-blue-50/60 backdrop-blur-xs space-y-2.5 shadow-2xs">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Add new suture type..."
                      value={newTypeOptionText}
                      onChange={(e) => setNewTypeOptionText(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                    />
                    <button
                      onClick={() => handleAddTypeOption("sut")}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-xl font-bold text-xs hover:bg-blue-700 transition cursor-pointer shadow-2xs"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {sutureTypes.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-lg bg-white border border-blue-200 text-[10px] flex items-center gap-1 font-bold text-blue-800 shadow-2xs">
                        {t}
                        <button onClick={() => handleDeleteTypeOption("sut", t)} className="text-rose-500 font-bold ml-0.5 cursor-pointer">×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-2 bg-slate-50/60 p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Company (Ethicon)..."
                    value={sutCompany}
                    onChange={(e) => setSutCompany(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                  />
                  <input
                    type="text"
                    placeholder="Name (Vicryl)..."
                    value={sutName}
                    onChange={(e) => setSutName(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold shadow-2xs"
                  />
                </div>
                <select
                  value={sutType}
                  onChange={(e) => setSutType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs font-medium"
                >
                  {sutureTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Size (3-0, 4-0)..."
                    value={sutSize}
                    onChange={(e) => setSutSize(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums shadow-2xs"
                  />
                  <input
                    type="text"
                    placeholder="Needle Profile..."
                    value={sutNeedle}
                    onChange={(e) => setSutNeedle(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                  />
                </div>
                <button
                  onClick={handleAddSuture}
                  className="w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs shadow-2xs transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  + Add Suture
                </button>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {sutures.map((s) => (
                  <div key={s.id} className="flex justify-between items-center p-2.5 rounded-xl border border-slate-200 bg-white text-xs shadow-2xs hover:border-slate-300 transition-colors">
                    <div>
                      <p className="font-bold text-slate-900">{s.name} ({s.size})</p>
                      <p className="text-[10px] text-slate-500 font-medium">{s.company} · {s.type}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteSuture(s.id)}
                      className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* TAB 3: LETTERHEAD TAB */}
      {activeTab === "letterhead" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs space-y-3.5 hover:border-blue-300 transition-colors">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="font-bold text-blue-700 flex items-center gap-2 text-xs">
                <Sparkles className="size-4 text-amber-500" />
                Live Print Letterhead Preview
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                Synchronized across Receipts, Rx Slips, Bills, and Dossiers
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4.5 shadow-inner">
              <ClinicLetterhead customConfig={letterhead} />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 hover:border-slate-300 transition-colors">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="font-extrabold text-sm text-slate-900">Clinic Header & Doctor Settings</h2>
                <p className="text-[11px] text-slate-500 font-medium">Update branding details and qualifications shown on all patient prints.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetLetterhead}
                  className="px-3.5 py-2 border border-slate-200 bg-white rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
                >
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={handleSaveLetterhead}
                  className="px-4.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="size-3.5" />
                  Save Letterhead
                </button>
              </div>
            </div>
            {letterheadSaved && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-700 font-bold text-xs flex items-center gap-2 shadow-2xs">
                <CheckCircle2 className="size-4 text-emerald-600" />
                <span>Letterhead saved to cloud successfully!</span>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4.5 shadow-2xs">
                <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-900">1. Clinic Branding</h3>
                <div>
                  <label className="block mb-1 text-[11px] font-bold text-slate-500">Clinic Name</label>
                  <input
                    type="text"
                    value={letterhead.clinicName}
                    onChange={(e) => setLetterhead({ ...letterhead, clinicName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-blue-600 shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[11px] font-bold text-slate-500">Tagline</label>
                  <input
                    type="text"
                    value={letterhead.tagline}
                    onChange={(e) => setLetterhead({ ...letterhead, tagline: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[11px] font-bold text-slate-500">Address</label>
                  <input
                    type="text"
                    value={letterhead.address}
                    onChange={(e) => setLetterhead({ ...letterhead, address: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block mb-1 text-[11px] font-bold text-slate-500">Contact Phone</label>
                    <input
                      type="text"
                      value={letterhead.phone}
                      onChange={(e) => setLetterhead({ ...letterhead, phone: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[11px] font-bold text-slate-500">Email</label>
                    <input
                      type="text"
                      value={letterhead.email || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, email: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium"
                    />
                  </div>
                </div>
                <div>
                  <label className="block mb-1 text-[11px] font-bold text-slate-500">Clinic Timings</label>
                  <input
                    type="text"
                    value={letterhead.timings || ""}
                    onChange={(e) => setLetterhead({ ...letterhead, timings: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium"
                  />
                </div>
              </div>
              <div className="space-y-4">
                <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4.5 shadow-2xs">
                  <h3 className="font-extrabold text-xs text-blue-700 uppercase tracking-wider">Doctor 1 (Left Column)</h3>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-slate-400 font-bold">Doctor 1 Name</label>
                    <input
                      type="text"
                      value={letterhead.doctor1Name || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1Name: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-slate-400 font-bold">Doctor 1 Qualifications</label>
                    <input
                      type="text"
                      value={letterhead.doctor1Qualifications || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1Qualifications: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-slate-400 font-bold">Doctor 1 Registration No.</label>
                    <input
                      type="text"
                      value={letterhead.doctor1RegNo || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1RegNo: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 font-mono tabular-nums outline-none focus:border-blue-600 shadow-2xs"
                    />
                  </div>
                </div>
                <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4.5 shadow-2xs">
                  <h3 className="font-extrabold text-xs text-blue-700 uppercase tracking-wider">Doctor 2 (Right Column)</h3>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-slate-400 font-bold">Doctor 2 Name</label>
                    <input
                      type="text"
                      value={letterhead.doctor2Name || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2Name: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-slate-400 font-bold">Doctor 2 Qualifications</label>
                    <input
                      type="text"
                      value={letterhead.doctor2Qualifications || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2Qualifications: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-slate-400 font-bold">Doctor 2 Registration No.</label>
                    <input
                      type="text"
                      value={letterhead.doctor2RegNo || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2RegNo: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 font-mono tabular-nums outline-none focus:border-blue-600 shadow-2xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* TAB 4: PROCEDURES TAB */}
      {activeTab === "procedures" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs hover:border-slate-300 transition-colors">
            <input
              type="text"
              placeholder="New Procedure name (e.g. Laser Gingivectomy)..."
              value={newProcName}
              onChange={(e) => setNewProcName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddProcedure();
              }}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 font-medium shadow-2xs"
            />
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums font-bold text-slate-400">₹</span>
              <input
                type="number"
                min={0}
                placeholder="Default Cost"
                value={newProcCost}
                onChange={(e) => setNewProcCost(Number(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddProcedure();
                }}
                className="w-28 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-blue-600 shadow-2xs"
              />
              <button
                type="button"
                onClick={handleAddProcedure}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="size-3.5" />
                Add Procedure
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
            <Search className="size-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search procedure name..."
              value={procSearch}
              onChange={(e) => setProcSearch(e.target.value)}
              className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
            />
            {procSearch && (
              <button
                onClick={() => setProcSearch("")}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/60 shrink-0">
              <ArrowDownAZ className="size-3.5" />
              Sorted A–Z
            </span>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3.5 w-12">#</th>
                  <th className="px-4 py-3.5">Dental Procedure (A–Z)</th>
                  <th className="px-4 py-3.5 w-44 text-right">Default Cost (₹)</th>
                  <th className="px-5 py-3.5 w-28 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {procedures.map((p, idx) => {
                  if (
                    procSearch.trim() &&
                    !p.name.toLowerCase().includes(procSearch.trim().toLowerCase())
                  ) {
                    return null;
                  }
                  const isEditing = editingProcIdx === idx;
                  return (
                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 font-mono tabular-nums text-slate-400 font-semibold">{idx + 1}</td>
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editProcName}
                            onChange={(e) => setEditProcName(e.target.value)}
                            className="w-full rounded-xl border border-blue-600 bg-white px-3 py-1.5 text-xs outline-none"
                            autoFocus
                          />
                        ) : (
                          p.name
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums text-right font-extrabold text-emerald-600">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={editProcCost}
                            onChange={(e) => setEditProcCost(Number(e.target.value))}
                            className="w-28 rounded-xl border border-blue-600 bg-white px-2.5 py-1 text-xs font-mono tabular-nums text-right outline-none"
                          />
                        ) : (
                          `₹${p.defaultCost.toLocaleString("en-IN")}`
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveEditProc(idx)}
                              title="Save Changes"
                              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer shadow-2xs"
                            >
                              <Check className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProcIdx(null)}
                              title="Cancel"
                              className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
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
      {/* TAB 5: DRUG FORMULARY MASTER */}
      {activeTab === "medicines" && (
        <div className="space-y-5" ref={medFormRef}>
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-3.5 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
                  <Columns className="size-4 text-indigo-600" />
                  Drug Formulary Custom Columns ({formularyColumns.length})
                </h3>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Add, rename, or delete clinical reference columns. Columns marked{" "}
                  <strong className="text-indigo-600">&quot;Show in Rx Reference&quot;</strong> appear inside the Rx builder but are <strong>never printed</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsColumnManagerOpen(!isColumnManagerOpen)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 cursor-pointer shrink-0"
              >
                <Columns className="size-3.5" />
                {isColumnManagerOpen ? "Hide Column Manager" : "+ Add / Edit Columns"}
              </button>
            </div>
            {isColumnManagerOpen && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4.5 space-y-3.5 shadow-xs">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pb-3.5 border-b border-slate-100">
                  <input
                    type="text"
                    placeholder="New Column Name (e.g. Contraindications, Pregnancy Category)..."
                    value={newColLabel}
                    onChange={(e) => setNewColLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddFormularyColumn();
                    }}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-600 shadow-2xs font-medium"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 px-2 cursor-pointer select-none">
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-bold text-white shadow-2xs transition cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Column
                  </button>
                </div>
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Active Formulary Columns:
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {formularyColumns.map((col) => {
                      const isEditingCol = editingColId === col.id;
                      return (
                        <div
                          key={col.id}
                          className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 shadow-2xs"
                        >
                          {isEditingCol ? (
                            <div className="flex items-center gap-1.5 flex-1">
                              <input
                                type="text"
                                value={editingColLabel}
                                onChange={(e) => setEditingColLabel(e.target.value)}
                                className="flex-1 rounded-lg border border-indigo-600 bg-white px-2.5 py-1 text-xs outline-none font-medium"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveRenameColumn(col.id)}
                                className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer shadow-2xs"
                              >
                                <Check className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingColId(null)}
                                className="p-1 rounded bg-slate-200 text-slate-600 cursor-pointer"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-bold text-slate-900 truncate">{col.label}</span>
                              <button
                                type="button"
                                onClick={() => handleToggleColumnShowInRx(col.id)}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                                  col.showInRxReference
                                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                    : "bg-slate-100 text-slate-500 border-slate-200"
                                }`}
                              >
                                {col.showInRxReference ? "✓ Shown in Rx" : "Hidden"}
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
                                className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                              >
                                <Edit2 className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFormularyColumn(col.id)}
                                className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                              >
                                <Trash2 className="size-3.5" />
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
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 hover:border-slate-300 transition-colors">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3.5 gap-2">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Pill className="size-4 text-blue-600" />
                {editingMedIndex !== null
                  ? `Editing Medicine: ${medicines[editingMedIndex]?.name}`
                  : "Add New Medicine to Drug Formulary"}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-400 mr-1 uppercase tracking-wider">
                  Options:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDropdownManager(activeDropdownManager === "types" ? null : "types");
                    setEditingDropdownIdx(null);
                    setNewDropdownOptionText("");
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold border transition cursor-pointer shadow-2xs ${
                    activeDropdownManager === "types"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Settings2 className="size-3" />
                  1. Types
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
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold border transition cursor-pointer shadow-2xs ${
                    activeDropdownManager === "frequencies"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Settings2 className="size-3" />
                  2. Frequency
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
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold border transition cursor-pointer shadow-2xs ${
                    activeDropdownManager === "durations"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Settings2 className="size-3" />
                  3A. Duration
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
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold border transition cursor-pointer shadow-2xs ${
                    activeDropdownManager === "timings"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Settings2 className="size-3" />
                  3B. Timing
                </button>
                {editingMedIndex !== null && (
                  <button
                    type="button"
                    onClick={resetMedicineForm}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-50 cursor-pointer ml-1"
                  >
                    <X className="size-3.5" />
                    Cancel Edit
                  </button>
                )}
              </div>
            </div>
            {/* Glassmorphic Options Dropdown Manager */}
            {activeDropdownManager && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 backdrop-blur-md p-4 space-y-3.5 shadow-sm">
                <div className="flex items-center justify-between border-b border-blue-200/60 pb-2">
                  <span className="font-extrabold text-xs text-blue-800 flex items-center gap-2">
                    <Settings2 className="size-4 text-blue-600" />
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
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddDropdownOption(activeDropdownManager)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-blue-700 transition cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Option
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {formularyDropdowns[activeDropdownManager].map((opt, optIdx) => {
                    const isEditingOpt = editingDropdownIdx === optIdx;
                    return (
                      <span
                        key={optIdx}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-800 shadow-2xs"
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
                              className="w-28 rounded-lg border border-blue-600 bg-white px-2 py-0.5 text-xs outline-none font-medium"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEditDropdownOption(activeDropdownManager, optIdx)}
                              className="text-emerald-600 hover:text-emerald-700 cursor-pointer"
                            >
                              <Check className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDropdownIdx(null)}
                              className="text-slate-400 hover:text-slate-700 cursor-pointer"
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
                              className="text-amber-600 hover:text-amber-700 ml-1 cursor-pointer"
                            >
                              <Edit2 className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDropdownOption(activeDropdownManager, optIdx)}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Medicine Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Augmentin 625mg..."
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-blue-600 shadow-2xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Type
                </label>
                <select
                  value={medType}
                  onChange={(e) => setMedType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-semibold"
                >
                  {formularyDropdowns.types.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                  {!formularyDropdowns.types.includes(medType) && medType && (
                    <option value={medType}>{medType}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Strength / Dosage
                </label>
                <input
                  type="text"
                  placeholder="e.g. 625 mg"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-blue-600 shadow-2xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Frequency
                </label>
                <select
                  value={medFreq}
                  onChange={(e) => setMedFreq(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono tabular-nums font-bold outline-none focus:border-blue-600 shadow-2xs text-blue-700"
                >
                  {formularyDropdowns.frequencies.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                  {!formularyDropdowns.frequencies.includes(medFreq) && medFreq && (
                    <option value={medFreq}>{medFreq}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Duration & Timing
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={medDuration}
                    onChange={(e) => setMedDuration(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-[11px] outline-none focus:border-blue-600 shadow-2xs font-medium"
                  >
                    {formularyDropdowns.durations.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                    {!formularyDropdowns.durations.includes(medDuration) && medDuration && (
                      <option value={medDuration}>{medDuration}</option>
                    )}
                  </select>
                  <select
                    value={medTiming}
                    onChange={(e) => setMedTiming(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold outline-none focus:border-blue-600 shadow-2xs"
                  >
                    {formularyDropdowns.timings.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                    {!formularyDropdowns.timings.includes(medTiming) && medTiming && (
                      <option value={medTiming}>{medTiming}</option>
                    )}
                  </select>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Specific Instructions
              </label>
              <input
                type="text"
                placeholder="e.g. Dissolve in half glass of warm water..."
                value={medSpecificInstructions}
                onChange={(e) => setMedSpecificInstructions(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium text-slate-900"
              />
            </div>
            {/* Second Row: Clinical Reference & Dosage Guide (Never Printed on Patient Rx) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5 p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 mt-4 mb-4 relative">
              <div className="md:col-span-2 lg:col-span-5 pb-2 border-b border-indigo-100/60 flex items-center justify-between">
                <span className="font-extrabold text-[11px] uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                  <Activity className="size-3.5 text-indigo-600" />
                  Clinical Reference & Dosage Guide (Hidden from Patient Rx)
                </span>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Therapeutic Category *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Desensitizing Toothpaste"
                  value={medTherapeuticCategory}
                  onChange={(e) => setMedTherapeuticCategory(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-600 shadow-2xs text-indigo-950 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Standard Dose Guideline
                </label>
                <input
                  type="text"
                  placeholder="e.g. 10mg/kg divided TID"
                  value={medBaseDosePerKg}
                  onChange={(e) => setMedBaseDosePerKg(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-600 shadow-2xs text-indigo-950 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Maximum Dose
                </label>
                <input
                  type="text"
                  placeholder="e.g. Max 60mg/kg/day"
                  value={medMaximumDose}
                  onChange={(e) => setMedMaximumDose(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-600 shadow-2xs text-indigo-950 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Drug Interactions
                </label>
                <input
                  type="text"
                  placeholder="e.g. Avoid alcohol, Warfarin"
                  value={medDrugInteractions}
                  onChange={(e) => setMedDrugInteractions(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-600 shadow-2xs text-indigo-950 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Side Effects
                </label>
                <input
                  type="text"
                  placeholder="e.g. Nausea, Dizziness"
                  value={medSideEffects}
                  onChange={(e) => setMedSideEffects(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-600 shadow-2xs text-indigo-950 placeholder:text-slate-400"
                />
              </div>

              {/* NEW MATH FIELDS FOR SYRUPS/LIQUIDS */}
              {(medType === "Syrup" || medType === "Drops" || medType === "Injection") && (
                <div className="md:col-span-2 lg:col-span-5 mt-2 p-3 bg-white rounded-xl border border-indigo-100 flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 mb-1 text-indigo-700">
                    <Calculator className="size-3.5" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">
                      Pediatric Auto-Calculator Variables (For accurate ml calculation)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Target Dose per Kg (mg)</label>
                      <input 
                        type="number" 
                        placeholder="e.g. 25" 
                        value={medCalcDosePerKg} 
                        onChange={e => setMedCalcDosePerKg(e.target.value)} 
                        className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-mono font-semibold outline-none focus:border-indigo-600 shadow-2xs" 
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Syrup / Drug Content (mg)</label>
                      <input 
                        type="number" 
                        placeholder="e.g. 125" 
                        value={medCalcContentMg} 
                        onChange={e => setMedCalcContentMg(e.target.value)} 
                        className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-mono font-semibold outline-none focus:border-indigo-600 shadow-2xs" 
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Base Volume (ml)</label>
                      <input 
                        type="number" 
                        placeholder="e.g. 5" 
                        value={medCalcVolumeMl} 
                        onChange={e => setMedCalcVolumeMl(e.target.value)} 
                        className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-mono font-semibold outline-none focus:border-indigo-600 shadow-2xs" 
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
            {formularyColumns.length > 0 && (
              <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-2.5 shadow-2xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {formularyColumns.map((col) => (
                    <div key={col.id}>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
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
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-600 shadow-2xs font-medium"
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Save className="size-3.5" />
                {editingMedIndex !== null ? "Update Medicine in Formulary" : "+ Save Medicine to Formulary"}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
            <Search className="size-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Therapeutic Category (e.g. 'astringent', 'desensitizing'), or Medicine Name..."
              value={medSearch}
              onChange={(e) => setMedSearch(e.target.value)}
              className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
            />
            {medSearch && (
              <button
                onClick={() => setMedSearch("")}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/60 shrink-0">
              <ArrowDownAZ className="size-3.5" />
              Sorted A–Z
            </span>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3.5 w-12">#</th>
                    <th className="px-4 py-3.5 min-w-[200px]">Medicine Name & Type (A–Z)</th>
                    <th className="px-4 py-3.5">Therapeutic Category</th>
                    <th className="px-4 py-3.5">Dosage / Freq / Duration</th>
                    <th className="px-4 py-3.5 min-w-[150px]">Timing & Instructions</th>
                    <th className="px-4 py-3.5 min-w-[180px]">Clinical Ref & Safety Alerts</th>
                    {formularyColumns.map((col) => (
                      <th key={col.id} className="px-4 py-3.5 text-indigo-700 min-w-[160px]">
                        {col.label}
                      </th>
                    ))}
                    <th className="px-5 py-3.5 w-24 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {medicines.map((m, idx) => {
                    const searchTarget = JSON.stringify(m).toLowerCase();
                    if (
                      medSearch.trim() &&
                      !searchTarget.includes(medSearch.trim().toLowerCase())
                    ) {
                      return null;
                    }
                    const isEditing = editingMedIndex === idx;
                    return (
                      <tr
                        key={m.id || idx}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isEditing ? "bg-amber-50/60" : ""
                        }`}
                      >
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-400 font-semibold">{idx + 1}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="size-8 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 font-extrabold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                              {m.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900">{m.name}</div>
                              <span className="inline-block mt-0.5 rounded-md bg-blue-50 border border-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                                {m.type || "Tablet"}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          {m.therapeuticCategory ? (
                            <span className="inline-block font-extrabold text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-2 py-0.5">
                              {m.therapeuticCategory}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic text-[10px]">None</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono">
                          <div className="font-bold text-slate-900 tabular-nums">{m.dosage || m.strength}</div>
                          <div className="text-blue-700 font-bold mt-0.5">{m.freq || m.frequency}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{m.duration || "5 days"}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-bold text-slate-800 block text-[11px]">{m.timing || "After Food"}</span>
                          {(m.specificInstructions || m.instructions) && (
                            <span className="text-[11px] text-slate-500 block mt-0.5 font-medium">
                              {m.specificInstructions || m.instructions}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-[10px] text-slate-600 font-medium space-y-1">
                          {m.calcDosePerKg ? (
                             <div><strong className="text-indigo-800">Auto-Math:</strong> {m.calcDosePerKg} mg/kg</div>
                          ) : m.baseDosePerKg ? (
                             <div><strong className="text-indigo-800">Per Kg:</strong> {m.baseDosePerKg}</div>
                          ) : null}
                          {m.maximumDose && <div><strong className="text-indigo-800">Max:</strong> {m.maximumDose}</div>}
                          {m.drugInteractions && <div><strong className="text-rose-700">Interacts:</strong> {m.drugInteractions}</div>}
                          {m.customFields?.sideEffects && <div><strong className="text-amber-700">Side Effects:</strong> {m.customFields.sideEffects}</div>}
                        </td>
                        {formularyColumns.map((col) => (
                          <td key={col.id} className="px-4 py-3.5 text-[11px] text-slate-600 font-medium">
                            {m.customFields?.[col.id] || "—"}
                          </td>
                        ))}
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartEditMedicine(idx)}
                              className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                            >
                              <Edit2 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMedicine(idx)}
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
      {/* TAB 6: CONDITIONS */}
      {activeTab === "conditions" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs hover:border-slate-300 transition-colors">
            <input
              type="text"
              placeholder="Tooth Condition (e.g. Internal Resorption)..."
              value={newCondition}
              onChange={(e) => setNewCondition(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddCondition();
              }}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 font-medium shadow-2xs"
            />
            <button
              onClick={handleAddCondition}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Condition
            </button>
          </div>
          <div className="flex flex-wrap gap-2.5 p-5 rounded-2xl border border-slate-200 bg-white shadow-xs">
            {conditions.map((c, idx) => {
              const isEditing = editingConditionIdx === idx;
              return (
                <span
                  key={idx}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs hover:border-slate-300 hover:bg-slate-100 transition-all"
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
                        className="rounded-lg border border-blue-600 bg-white px-2.5 py-0.5 text-xs outline-none font-medium"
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
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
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
                        className="text-rose-500 hover:text-rose-700 cursor-pointer"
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
      {/* TAB 7: MEDICAL HISTORY */}
      {activeTab === "medical" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs hover:border-slate-300 transition-colors">
            <input
              type="text"
              placeholder="Medical condition (e.g. Hyperthyroidism)..."
              value={newMedical}
              onChange={(e) => setNewMedical(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddMedical();
              }}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 font-medium shadow-2xs"
            />
            <button
              onClick={handleAddMedical}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Condition
            </button>
          </div>
          <div className="flex flex-wrap gap-2.5 p-5 rounded-2xl border border-slate-200 bg-white shadow-xs">
            {medicalConditions.map((m, idx) => {
              const isEditing = editingMedicalIdx === idx;
              return (
                <span
                  key={idx}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs hover:border-slate-300 hover:bg-slate-100 transition-all"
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
                        className="rounded-lg border border-blue-600 bg-white px-2.5 py-0.5 text-xs outline-none font-medium"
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
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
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
                        className="text-rose-500 hover:text-rose-700 cursor-pointer"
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
      {/* TAB 8: SECURITY & ACCESS TAB */}
      {activeTab === "security" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card 1: Owner Admin Passphrase */}
          <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs space-y-4 hover:border-indigo-300 transition-colors">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <div className="size-10 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100 shadow-2xs">
                <Lock className="size-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-sm text-slate-900">Clinic Master Password</h2>
                <p className="text-[11px] text-slate-500 font-medium">
                  Used by the Owner Dentist to switch modes, delete patients, and delete clinical records.
                </p>
              </div>
            </div>
            {pwdSuccess && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-2 text-emerald-700 font-bold text-xs shadow-2xs">
                <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                <span>Master password successfully updated and secured across all modules!</span>
              </div>
            )}
            <div className="space-y-3.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Current Password *</label>
                <input
                  type="password"
                  placeholder="Enter your existing master password"
                  value={currentPwdInput}
                  onChange={(e) => setCurrentPwdInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-indigo-500 tracking-widest font-mono tabular-nums shadow-2xs"
                />
              </div>
              <div className="pt-1">
                <label className="block font-bold text-slate-700 mb-1">New Master Password *</label>
                <input
                  type="password"
                  placeholder="Enter new password (min 4 chars)"
                  value={newPwdInput}
                  onChange={(e) => setNewPwdInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-indigo-500 tracking-widest font-extrabold text-indigo-700 font-mono tabular-nums shadow-2xs"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Confirm New Password *</label>
                <input
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPwdInput}
                  onChange={(e) => setConfirmPwdInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-indigo-500 tracking-widest font-extrabold text-indigo-700 font-mono tabular-nums shadow-2xs"
                />
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleUpdatePassword}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <ShieldCheck className="size-4" />
                  Save & Secure New Password
                </button>
              </div>
            </div>
          </div>
          {/* Card 2: Front Desk / Staff PIN */}
          <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-xs space-y-4 hover:border-sky-300 transition-colors">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <div className="size-10 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center border border-sky-100 shadow-2xs">
                <ShieldCheck className="size-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-sm text-slate-900">Front Desk / Staff PIN</h2>
                <p className="text-[11px] text-slate-500 font-medium">
                  Used by receptionists to unlock the portal front door. Does not allow deletions.
                </p>
              </div>
            </div>
            {pinSuccess && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-2 text-emerald-700 font-bold text-xs shadow-2xs">
                <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                <span>Staff PIN successfully updated!</span>
              </div>
            )}
            <div className="space-y-3.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Owner Admin Password (Authorization) *</label>
                <input
                  type="password"
                  placeholder="Enter Admin Password to authorize change"
                  value={adminAuthForPinInput}
                  onChange={(e) => setAdminAuthForPinInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-sky-500 tracking-widest font-mono tabular-nums shadow-2xs"
                />
              </div>
              <div className="pt-1">
                <label className="block font-bold text-slate-700 mb-1">New Staff PIN *</label>
                <input
                  type="password"
                  placeholder="Enter new Staff PIN (min 4 chars)"
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-sky-500 tracking-widest font-extrabold text-sky-700 font-mono tabular-nums shadow-2xs"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Confirm New Staff PIN *</label>
                <input
                  type="password"
                  placeholder="Re-enter new Staff PIN"
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-sky-500 tracking-widest font-extrabold text-sky-700 font-mono tabular-nums shadow-2xs"
                />
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleUpdateStaffPin}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <ShieldCheck className="size-4" />
                  Save & Secure Staff PIN
                </button>
              </div>
            </div>
          </div>

          {/* Card 3: Danger Zone - Master Factory Reset (Dentist / Owner Only) */}
          {isOwner && (
            <div className="lg:col-span-2 rounded-2xl border-2 border-rose-300 bg-rose-50/40 p-5 shadow-xs space-y-4 hover:border-rose-400 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-rose-200/80 pb-3.5">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center border border-rose-200 shadow-2xs">
                    <AlertTriangle className="size-5" />
                  </div>
                  <div>
                    <h2 className="font-black text-sm text-rose-950">
                      Danger Zone: Master Factory Reset (Back to Zero)
                    </h2>
                    <p className="text-[11px] text-rose-700 font-medium">
                      सॉफ्टवेअरमधील सर्व चाचणी पेशंट्स, इनव्हॉइसेस, पावत्या आणि नंबर्स पूर्णपणे पुसून ॲप 'डे-१' सारखे कोरे करण्यासाठी.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsResetModalOpen(true);
                    setResetPasswordInput("");
                    setResetConfirmWord("");
                    setResetErrorMsg("");
                  }}
                  className="inline-flex items-center gap-1.5 px-4.5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-extrabold shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer shrink-0"
                >
                  <RefreshCw className="size-3.5" />
                  <span>Factory Reset App →</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px] text-rose-900 font-medium">
                <div className="bg-white/80 p-3 rounded-xl border border-rose-200">
                  • <strong>सर्व चाचणी डेटा शून्य:</strong> सर्व पेशंट्स, तपासण्या, एक्स-रे, प्रिस्क्रिप्शन, वर्कडन आणि बिल्स पूर्णपणे पुसले जातील.
                </div>
                <div className="bg-white/80 p-3 rounded-xl border border-rose-200">
                  • <strong>नंबर्स पूर्ववत १ वर:</strong> Reg ID (उदा. 0001), Bill No (INV-001) आणि Receipt No (REC-001) पुन्हा १ पासून सुरू होतील.
                </div>
                <div className="bg-white/80 p-3 rounded-xl border border-rose-200">
                  • <strong>मास्टर्स सुरक्षित:</strong> क्लिनिकचे प्रोसिजर्स, त्यांचे चार्जेस किंवा लेटरहेड सेटिंग्स पुसले जाणार नाहीत.
                </div>
              </div>
            </div>
          )}

          {/* DOUBLE CONFIRMATION FACTORY RESET MODAL */}
          {isResetModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
              <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-rose-200 space-y-4 text-xs font-sans">
                <div className="flex items-center gap-3 border-b border-rose-100 pb-3">
                  <div className="size-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
                    <ShieldAlert className="size-6" />
                  </div>
                  <div>
                    <h2 className="font-black text-rose-900 text-sm">कडक इशारा: फॅक्टरी डेटा रिसेट</h2>
                    <p className="text-[10px] text-slate-500">हा बदल कायमस्वरूपी असून पूर्ववत करता येणार नाही.</p>
                  </div>
                </div>

                <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl text-rose-900 space-y-1">
                  <p className="font-bold">• सर्व चाचणी पेशंट्स, फायली व पावत्या कायमच्या डिलीट होतील.</p>
                  <p className="font-bold">• रजिस्ट्रेशन, बिल आणि पावती क्रमांक पुन्हा १ वरून सुरू होतील.</p>
                </div>

                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                      १. क्लिनिक मालक / ॲडमिन पासवर्ड टाका:
                    </label>
                    <input
                      type="password"
                      value={resetPasswordInput}
                      onChange={(e) => {
                        setResetPasswordInput(e.target.value);
                        setResetErrorMsg("");
                      }}
                      placeholder="Enter Master Password..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none focus:border-rose-500 bg-white"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                      २. पुष्टी करण्यासाठी इंग्रजीत <span className="text-rose-600 font-extrabold">RESET</span> टाईप करा:
                    </label>
                    <input
                      type="text"
                      value={resetConfirmWord}
                      onChange={(e) => {
                        setResetConfirmWord(e.target.value);
                        setResetErrorMsg("");
                      }}
                      placeholder="Type RESET here..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold uppercase outline-none focus:border-rose-500 bg-white"
                    />
                  </div>

                  {resetErrorMsg && (
                    <p className="text-rose-600 font-bold text-[11px] bg-rose-50 p-2 rounded-lg border border-rose-200">
                      ⚠️ {resetErrorMsg}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isResettingData}
                    onClick={() => {
                      setIsResetModalOpen(false);
                      setResetPasswordInput("");
                      setResetConfirmWord("");
                      setResetErrorMsg("");
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    रद्द करा (Cancel)
                  </button>
                  <button
                    type="button"
                    disabled={isResettingData}
                    onClick={handleExecuteFactoryReset}
                    className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {isResettingData ? "डेटा रिसेट होत आहे..." : "होय, सर्व डेटा कायमचा पुसा"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}