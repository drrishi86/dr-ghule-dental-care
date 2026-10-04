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
  Columns,
  Check,
  Search,
  Settings2,
  ArrowDownAZ,
  ShieldCheck,
  Lock,
  Wrench,
  Layers,
  Scissors,
  CheckCircle,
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
const IMPLANT_LIBRARY_KEY = "clinic_implant_library_master";
const BONE_GRAFT_LIBRARY_KEY = "clinic_bone_graft_library_master";
const MEMBRANE_LIBRARY_KEY = "clinic_membrane_library_master";
const SUTURE_LIBRARY_KEY = "clinic_suture_library_master";
const BONE_GRAFT_TYPES_KEY = "clinic_bg_types_master";
const MEMBRANE_TYPES_KEY = "clinic_mem_types_master";
const SUTURE_TYPES_KEY = "clinic_suture_types_master";
const IMPLANT_EXTRA_COLS_KEY = "clinic_implant_extra_cols_master";
const BONE_GRAFT_EXTRA_COLS_KEY = "clinic_bg_extra_cols_master";
const MEMBRANE_EXTRA_COLS_KEY = "clinic_mem_extra_cols_master";
const SUTURE_EXTRA_COLS_KEY = "clinic_suture_extra_cols_master";
const ADMIN_PASSWORD_KEY = "clinic_admin_password";
const STAFF_PIN_KEY = "clinic_staff_pin";

export interface DynamicColumn {
  id: string;
  label: string;
}

export interface ImplantSystemMasterItem {
  id: string;
  companyName: string;
  implantSystem: string;
  implantType?: string;
  sizes: string;
  abutmentTypes: string;
  prosthesisTypes: string;
  notes?: string;
  customFields?: Record<string, string>;
}

export interface BoneGraftMasterItem {
  id: string;
  brand: string;
  type: string;
  details: string;
  customFields?: Record<string, string>;
}

export interface MembraneMasterItem {
  id: string;
  brand: string;
  type: string;
  details: string;
  customFields?: Record<string, string>;
}

export interface SutureMasterItem {
  id: string;
  company: string;
  name: string;
  type: string;
  size: string;
  needleProfile?: string;
  customFields?: Record<string, string>;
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

export const DEFAULT_BONE_GRAFT_TYPES = [
  "Xenograft (Bovine)",
  "Allograft (DFDBA / FDBA)",
  "Synthetic (Alloplast - Bioactive Glass)",
  "Synthetic (Beta-TCP / HA)",
  "Autograft Bone Scraping / Block",
];

export const DEFAULT_MEMBRANE_TYPES = [
  "Resorbable Porcine Collagen",
  "Resorbable Bovine Collagen",
  "Non-Resorbable (dPTFE)",
  "Non-Resorbable (ePTFE)",
  "Titanium-Reinforced PTFE",
  "Titanium Mesh",
  "Pericardium Membrane",
];

export const DEFAULT_SUTURE_TYPES = [
  "Braided Synthetic Absorbable (Vicryl / PGA)",
  "Monofilament Synthetic Absorbable (Monocryl)",
  "Monofilament Non-Absorbable (Prolene / Polypropylene)",
  "PTFE Non-Absorbable (Cytoplast)",
  "Natural Non-Absorbable (Black Braided Silk)",
];

export const DEFAULT_IMPLANT_SYSTEMS: ImplantSystemMasterItem[] = [
  {
    id: "imp_1",
    companyName: "Bredent",
    implantSystem: "blueSKY",
    implantType: "Subcrestal Internal Torq-Tite",
    sizes: "Ø 3.5, 4.0, 4.5, 5.5 mm | Length: 8, 10, 12, 14 mm",
    abutmentTypes: "Straight, 15°/25° Angled, Multi-Unit (MUA), Ti-Base, Elegance",
    prosthesisTypes: "Screw-Retained Crown, Cement-Retained, Hybrid Bridge, Overdenture",
    notes: "Platform switching, Osseo Connect surface",
  },
  {
    id: "imp_2",
    companyName: "Bredent",
    implantSystem: "copaSKY",
    implantType: "Ultrashort / Low Bone Height",
    sizes: "Ø 4.0, 5.2 mm | Length: 5.2, 6.0, 8.0 mm",
    abutmentTypes: "Straight, Angled, Multi-Unit (MUA), copaSKY Elegance",
    prosthesisTypes: "Screw-Retained Crown, Cement-Retained, Overdenture",
    notes: "Ideal for resorbed posterior ridges",
  },
  {
    id: "imp_3",
    companyName: "Osstem",
    implantSystem: "TS III SA",
    implantType: "Tapered Internal 11° Morse Taper",
    sizes: "Ø 3.5, 4.0, 4.5, 5.0 mm | Length: 8.5, 10, 11.5, 13 mm",
    abutmentTypes: "Transfer, Dual, Angled, Multi-Unit, FreeForm Custom",
    prosthesisTypes: "Screw-Retained, Cement-Retained, Bar Overdenture",
    notes: "SA surface / 11° Morse taper connection",
  },
  {
    id: "imp_4",
    companyName: "Straumann",
    implantSystem: "BLX",
    implantType: "Fully Tapered Bone Level",
    sizes: "Ø 3.5, 3.75, 4.0, 4.5 mm | Length: 8, 10, 12, 14 mm",
    abutmentTypes: "Variobase, TorcTite, Multi-Unit, Novaloc",
    prosthesisTypes: "Screw-Retained Crown, Zirconia Full Arch Framework",
    notes: "Roxolid SLActive high-performance implant alloy",
  },
];

export const DEFAULT_BONE_GRAFTS: BoneGraftMasterItem[] = [
  {
    id: "bg_1",
    brand: "Geistlich Bio-Oss",
    type: "Xenograft (Bovine)",
    details: "Small granules (0.25 - 1 mm), 0.5g / 1.0g / 2.0g vial",
  },
  {
    id: "bg_2",
    brand: "NovaBone Dental Putty",
    type: "Synthetic (Alloplast - Bioactive Glass)",
    details: "Osteostimulative putty in cartridge, 0.5cc / 1.0cc syringe",
  },
  {
    id: "bg_3",
    brand: "Osseograft (DMBM)",
    type: "Demineralized Bone Matrix (Xenograft)",
    details: "Gamma-irradiated, osteoconductive bone mineral granules",
  },
];

export const DEFAULT_MEMBRANES: MembraneMasterItem[] = [
  {
    id: "mem_1",
    brand: "Geistlich Bio-Gide",
    type: "Resorbable Porcine Collagen",
    details: "Bilayer membrane, 13x25mm & 25x25mm (Degrades in 16–24 weeks)",
  },
  {
    id: "mem_2",
    brand: "Healiguide",
    type: "Resorbable Bovine Collagen",
    details: "High purity type-I collagen, 15x20mm & 20x30mm, GBR certified",
  },
  {
    id: "mem_3",
    brand: "Cytoplast TXT-200",
    type: "Non-Resorbable (dPTFE)",
    details: "Impermeable to bacteria, open-healing extraction preservation",
  },
];

export const DEFAULT_SUTURES: SutureMasterItem[] = [
  {
    id: "sut_1",
    company: "Ethicon",
    name: "Vicryl (Polyglactin 910)",
    type: "Braided Synthetic Absorbable (Vicryl / PGA)",
    size: "3-0 / 4-0",
    needleProfile: "3/8 Circle Reverse Cutting 19mm",
  },
  {
    id: "sut_2",
    company: "Ethicon",
    name: "Prolene",
    type: "Monofilament Non-Absorbable (Prolene / Polypropylene)",
    size: "5-0 / 6-0",
    needleProfile: "3/8 Circle Round Bodied / Cutting 16mm",
  },
  {
    id: "sut_3",
    company: "Lotus / Centennial",
    name: "Black Braided Silk",
    type: "Natural Non-Absorbable (Black Braided Silk)",
    size: "3-0",
    needleProfile: "1/2 Circle Reverse Cutting 20mm",
  },
  {
    id: "sut_4",
    company: "Cytoplast",
    name: "PTFE Suture",
    type: "PTFE Non-Absorbable (Cytoplast)",
    size: "4-0 / 5-0",
    needleProfile: "3/8 Circle Precision Reverse Cutting 13mm",
  },
];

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
];

const DEFAULT_MEDICAL_CONDITIONS_SEED = [
  "Diabetes", "Hypertension", "Hypotension", "Angiography", "Angioplasty",
  "CABG", "Allergy", "Anti-platelet Therapy", "Pregnancy", "Thyroid",
  "Anaemia", "Asthma", "Arthritis", "Epilepsy", "Hepatitis", "Carcinoma",
  "TB", "Leprosy", "Kidney Ailment", "Lung Ailment", "Liver Ailment",
  "Migraine", "HIV", "Dengue", "Myocardial Infarction",
];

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
    "implantLibrary" | "letterhead" | "procedures" | "medicines" | "conditions" | "medical" | "security"
  >("implantLibrary");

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

  // 2. PROCEDURES & COSTS STATE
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

  // 3. DENTAL IMPLANT LIBRARY STATE
  const [implantSystems, setImplantSystems] = useState<ImplantSystemMasterItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_IMPLANT_SYSTEMS;
    const saved = localStorage.getItem(IMPLANT_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_IMPLANT_SYSTEMS;
  });
  const [boneGrafts, setBoneGrafts] = useState<BoneGraftMasterItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_BONE_GRAFTS;
    const saved = localStorage.getItem(BONE_GRAFT_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_BONE_GRAFTS;
  });
  const [membranes, setMembranes] = useState<MembraneMasterItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_MEMBRANES;
    const saved = localStorage.getItem(MEMBRANE_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MEMBRANES;
  });
  const [sutures, setSutures] = useState<SutureMasterItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_SUTURES;
    const saved = localStorage.getItem(SUTURE_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_SUTURES;
  });

  // Dropdown Types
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

  // Dynamic Parameter Columns
  const [implantExtraCols, setImplantExtraCols] = useState<DynamicColumn[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(IMPLANT_EXTRA_COLS_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [bgExtraCols, setBgExtraCols] = useState<DynamicColumn[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(BONE_GRAFT_EXTRA_COLS_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [memExtraCols, setMemExtraCols] = useState<DynamicColumn[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(MEMBRANE_EXTRA_COLS_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [sutureExtraCols, setSutureExtraCols] = useState<DynamicColumn[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(SUTURE_EXTRA_COLS_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  // Form Fields
  const [impCompany, setImpCompany] = useState("");
  const [impSystem, setImpSystem] = useState("");
  const [impType, setImpType] = useState("");
  const [impSizes, setImpSizes] = useState("");
  const [impAbutments, setImpAbutments] = useState("");
  const [impProsthesis, setImpProsthesis] = useState("");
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

  // 7. SECURITY & ACCESS STATE
  const [actualAdminPassword, setActualAdminPassword] = useState(() => {
    if (typeof window === "undefined") return "ADMIN123";
    return localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
  });
  const [currentPwdInput, setCurrentPwdInput] = useState("");
  const [newPwdInput, setNewPwdInput] = useState("");
  const [confirmPwdInput, setConfirmPwdInput] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState(false);

  // STAFF PIN STATE
  const [actualStaffPin, setActualStaffPin] = useState(() => {
    if (typeof window === "undefined") return "CLINIC123";
    return localStorage.getItem(STAFF_PIN_KEY) || "CLINIC123";
  });
  const [adminAuthForPinInput, setAdminAuthForPinInput] = useState("");
  const [newPinInput, setNewPinInput] = useState("");
  const [confirmPinInput, setConfirmPinInput] = useState("");
  const [pinSuccess, setPinSuccess] = useState(false);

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
            if (row.key === "implant_library" && Array.isArray(row.value)) {
              setImplantSystems(row.value);
              localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(row.value));
            }
            if (row.key === "bone_graft_library" && Array.isArray(row.value)) {
              setBoneGrafts(row.value);
              localStorage.setItem(BONE_GRAFT_LIBRARY_KEY, JSON.stringify(row.value));
            }
            if (row.key === "membrane_library" && Array.isArray(row.value)) {
              setMembranes(row.value);
              localStorage.setItem(MEMBRANE_LIBRARY_KEY, JSON.stringify(row.value));
            }
            if (row.key === "suture_library" && Array.isArray(row.value)) {
              setSutures(row.value);
              localStorage.setItem(SUTURE_LIBRARY_KEY, JSON.stringify(row.value));
            }
            if (row.key === "bg_types" && Array.isArray(row.value)) {
              setBoneGraftTypes(row.value);
              localStorage.setItem(BONE_GRAFT_TYPES_KEY, JSON.stringify(row.value));
            }
            if (row.key === "mem_types" && Array.isArray(row.value)) {
              setMembraneTypes(row.value);
              localStorage.setItem(MEMBRANE_TYPES_KEY, JSON.stringify(row.value));
            }
            if (row.key === "suture_types" && Array.isArray(row.value)) {
              setSutureTypes(row.value);
              localStorage.setItem(SUTURE_TYPES_KEY, JSON.stringify(row.value));
            }
            if (row.key === "implant_extra_cols" && Array.isArray(row.value)) {
              setImplantExtraCols(row.value);
              localStorage.setItem(IMPLANT_EXTRA_COLS_KEY, JSON.stringify(row.value));
            }
            if (row.key === "bg_extra_cols" && Array.isArray(row.value)) {
              setBgExtraCols(row.value);
              localStorage.setItem(BONE_GRAFT_EXTRA_COLS_KEY, JSON.stringify(row.value));
            }
            if (row.key === "mem_extra_cols" && Array.isArray(row.value)) {
              setMemExtraCols(row.value);
              localStorage.setItem(MEMBRANE_EXTRA_COLS_KEY, JSON.stringify(row.value));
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
            if (row.key === "admin_password" && typeof row.value === "string") {
              setActualAdminPassword(row.value);
              localStorage.setItem(ADMIN_PASSWORD_KEY, row.value);
            }
            if (row.key === "staff_pin" && typeof row.value === "string") {
              setActualStaffPin(row.value);
              localStorage.setItem(STAFF_PIN_KEY, row.value);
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

  // Security Handlers
  const handleUpdatePassword = async () => {
    if (currentPwdInput !== actualAdminPassword) {
      alert("Current Master Password is incorrect.");
      return;
    }
    if (newPwdInput.length < 4) {
      alert("New password must be at least 4 characters long.");
      return;
    }
    if (newPwdInput !== confirmPwdInput) {
      alert("New passwords do not match.");
      return;
    }

    setActualAdminPassword(newPwdInput);
    localStorage.setItem(ADMIN_PASSWORD_KEY, newPwdInput);
    await syncSettingToCloud("admin_password", newPwdInput);

    setPwdSuccess(true);
    setCurrentPwdInput("");
    setNewPwdInput("");
    setConfirmPwdInput("");
    setTimeout(() => setPwdSuccess(false), 3000);
  };

  const handleUpdateStaffPin = async () => {
    if (adminAuthForPinInput !== actualAdminPassword) {
      alert("Admin Master Password is required to authorize changing the Staff PIN.");
      return;
    }
    if (newPinInput.length < 4) {
      alert("New PIN must be at least 4 characters long.");
      return;
    }
    if (newPinInput !== confirmPinInput) {
      alert("New PINs do not match.");
      return;
    }

    setActualStaffPin(newPinInput);
    localStorage.setItem(STAFF_PIN_KEY, newPinInput);
    await syncSettingToCloud("staff_pin", newPinInput);

    setPinSuccess(true);
    setAdminAuthForPinInput("");
    setNewPinInput("");
    setConfirmPinInput("");
    setTimeout(() => setPinSuccess(false), 3000);
  };

  // Letterhead Handlers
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

  // Procedures Handlers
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

  // Implant Library Handlers
  const handleSaveImplantSystem = async () => {
    if (!impCompany.trim() || !impSystem.trim()) {
      alert("Please enter both Implant Company and Implant System name.");
      return;
    }
    const item: ImplantSystemMasterItem = {
      id: editingImpId || `imp_${Date.now()}`,
      companyName: impCompany.trim(),
      implantSystem: impSystem.trim(),
      implantType: impType.trim(),
      sizes: impSizes.trim(),
      abutmentTypes: impAbutments.trim(),
      prosthesisTypes: impProsthesis.trim(),
      notes: impNotes.trim(),
      customFields: { ...impCustomFields },
    };

    let updated: ImplantSystemMasterItem[];
    if (editingImpId) {
      updated = implantSystems.map((m) => (m.id === editingImpId ? item : m));
    } else {
      updated = [...implantSystems, item];
    }
    setImplantSystems(updated);
    localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(updated));
    await syncSettingToCloud("implant_library", updated);

    setImpCompany("");
    setImpSystem("");
    setImpType("");
    setImpSizes("");
    setImpAbutments("");
    setImpProsthesis("");
    setImpNotes("");
    setImpCustomFields({});
    setEditingImpId(null);
  };

  const handleDeleteImplantSystem = async (id: string) => {
    if (!confirm("Delete this implant system from library?")) return;
    const updated = implantSystems.filter((m) => m.id !== id);
    setImplantSystems(updated);
    localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(updated));
    await syncSettingToCloud("implant_library", updated);
  };

  const handleAddImplantExtraCol = async () => {
    if (!newImpColName.trim()) return;
    const colId = `col_${Date.now()}`;
    const updated = [...implantExtraCols, { id: colId, label: newImpColName.trim() }];
    setImplantExtraCols(updated);
    localStorage.setItem(IMPLANT_EXTRA_COLS_KEY, JSON.stringify(updated));
    await syncSettingToCloud("implant_extra_cols", updated);
    setNewImpColName("");
    setShowImpColModal(false);
  };

  const handleDeleteImplantExtraCol = async (colId: string) => {
    if (!confirm("Delete this parameter column from the Implant library?")) return;
    const updated = implantExtraCols.filter((c) => c.id !== colId);
    setImplantExtraCols(updated);
    localStorage.setItem(IMPLANT_EXTRA_COLS_KEY, JSON.stringify(updated));
    await syncSettingToCloud("implant_extra_cols", updated);
  };

  const handleAddBoneGraft = async () => {
    if (!bgBrand.trim()) return;
    const item: BoneGraftMasterItem = {
      id: `bg_${Date.now()}`,
      brand: bgBrand.trim(),
      type: bgType.trim(),
      details: bgDetails.trim(),
    };
    const updated = [...boneGrafts, item];
    setBoneGrafts(updated);
    localStorage.setItem(BONE_GRAFT_LIBRARY_KEY, JSON.stringify(updated));
    await syncSettingToCloud("bone_graft_library", updated);
    setBgBrand("");
    setBgDetails("");
  };

  const handleDeleteBoneGraft = async (id: string) => {
    const updated = boneGrafts.filter((m) => m.id !== id);
    setBoneGrafts(updated);
    localStorage.setItem(BONE_GRAFT_LIBRARY_KEY, JSON.stringify(updated));
    await syncSettingToCloud("bone_graft_library", updated);
  };

  const handleAddMembrane = async () => {
    if (!memBrand.trim()) return;
    const item: MembraneMasterItem = {
      id: `mem_${Date.now()}`,
      brand: memBrand.trim(),
      type: memType.trim(),
      details: memDetails.trim(),
    };
    const updated = [...membranes, item];
    setMembranes(updated);
    localStorage.setItem(MEMBRANE_LIBRARY_KEY, JSON.stringify(updated));
    await syncSettingToCloud("membrane_library", updated);
    setMemBrand("");
    setMemDetails("");
  };

  const handleDeleteMembrane = async (id: string) => {
    const updated = membranes.filter((m) => m.id !== id);
    setMembranes(updated);
    localStorage.setItem(MEMBRANE_LIBRARY_KEY, JSON.stringify(updated));
    await syncSettingToCloud("membrane_library", updated);
  };

  const handleAddSuture = async () => {
    if (!sutName.trim()) return;
    const item: SutureMasterItem = {
      id: `sut_${Date.now()}`,
      company: sutCompany.trim() || "Standard",
      name: sutName.trim(),
      type: sutType,
      size: sutSize.trim(),
      needleProfile: sutNeedle.trim(),
    };
    const updated = [...sutures, item];
    setSutures(updated);
    localStorage.setItem(SUTURE_LIBRARY_KEY, JSON.stringify(updated));
    await syncSettingToCloud("suture_library", updated);
    setSutName("");
    setSutCompany("");
  };

  const handleDeleteSuture = async (id: string) => {
    const updated = sutures.filter((s) => s.id !== id);
    setSutures(updated);
    localStorage.setItem(SUTURE_LIBRARY_KEY, JSON.stringify(updated));
    await syncSettingToCloud("suture_library", updated);
  };

  const handleAddTypeOption = async (category: "bg" | "mem" | "sut") => {
    const text = newTypeOptionText.trim();
    if (!text) return;
    if (category === "bg") {
      const updated = Array.from(new Set([...boneGraftTypes, text]));
      setBoneGraftTypes(updated);
      localStorage.setItem(BONE_GRAFT_TYPES_KEY, JSON.stringify(updated));
      await syncSettingToCloud("bg_types", updated);
      setBgType(text);
    } else if (category === "mem") {
      const updated = Array.from(new Set([...membraneTypes, text]));
      setMembraneTypes(updated);
      localStorage.setItem(MEMBRANE_TYPES_KEY, JSON.stringify(updated));
      await syncSettingToCloud("mem_types", updated);
      setMemType(text);
    } else {
      const updated = Array.from(new Set([...sutureTypes, text]));
      setSutureTypes(updated);
      localStorage.setItem(SUTURE_TYPES_KEY, JSON.stringify(updated));
      await syncSettingToCloud("suture_types", updated);
      setSutType(text);
    }
    setNewTypeOptionText("");
  };

  const handleDeleteTypeOption = async (category: "bg" | "mem" | "sut", optToRemove: string) => {
    if (!confirm(`Delete "${optToRemove}" from dropdown options?`)) return;
    if (category === "bg") {
      const updated = boneGraftTypes.filter((t) => t !== optToRemove);
      setBoneGraftTypes(updated);
      localStorage.setItem(BONE_GRAFT_TYPES_KEY, JSON.stringify(updated));
      await syncSettingToCloud("bg_types", updated);
    } else if (category === "mem") {
      const updated = membraneTypes.filter((t) => t !== optToRemove);
      setMembraneTypes(updated);
      localStorage.setItem(MEMBRANE_TYPES_KEY, JSON.stringify(updated));
      await syncSettingToCloud("mem_types", updated);
    } else {
      const updated = sutureTypes.filter((t) => t !== optToRemove);
      setSutureTypes(updated);
      localStorage.setItem(SUTURE_TYPES_KEY, JSON.stringify(updated));
      await syncSettingToCloud("suture_types", updated);
    }
  };

  // Conditions Handlers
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

  // Medical History Handlers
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

  // Formulary Dropdown Options Handlers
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

  // Dynamic Formulary Columns Handlers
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

  // Drug Formulary Medicines Handlers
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
    types: "1. TYPE Dropdown Options",
    frequencies: "2. FREQUENCY Dropdown Options",
    durations: "3A. DURATION Dropdown Options",
    timings: "3B. TIMING Dropdown Options",
  };

  return (
    <div className="space-y-5 text-xs text-foreground">
      {/* 1. Module Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/70 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <span className="p-2 bg-primary/10 text-primary rounded-xl">
              <Database className="size-5" />
            </span>
            Master Entries & Clinic Settings
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Configure letterhead, dental implant master library, procedures, drug formulary, and clinical security locks with real-time cloud sync.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle className="size-3.5" />
            Live Cloud Synced
          </span>
        </div>
      </div>

      {/* 2. Elevated Sub-Module Tab Navigator */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/70 pb-3">
        <button
          onClick={() => setActiveTab("implantLibrary")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition cursor-pointer text-xs ${
            activeTab === "implantLibrary"
              ? "bg-sky-600 text-white shadow-xs"
              : "bg-card border border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <Wrench className="size-3.5" />
          <span>Dental Implant Library</span>
        </button>

        <button
          onClick={() => setActiveTab("letterhead")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition cursor-pointer text-xs ${
            activeTab === "letterhead"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-card border border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <Printer className="size-3.5" />
          <span>Letterhead & Print Header</span>
        </button>

        <button
          onClick={() => setActiveTab("procedures")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition cursor-pointer text-xs ${
            activeTab === "procedures"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-card border border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <DollarSign className="size-3.5" />
          <span>Procedures & Costs</span>
        </button>

        <button
          onClick={() => setActiveTab("medicines")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition cursor-pointer text-xs ${
            activeTab === "medicines"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-card border border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <Pill className="size-3.5" />
          <span>Drug Formulary</span>
        </button>

        <button
          onClick={() => setActiveTab("conditions")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition cursor-pointer text-xs ${
            activeTab === "conditions"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-card border border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <Activity className="size-3.5" />
          <span>Tooth Conditions</span>
        </button>

        <button
          onClick={() => setActiveTab("medical")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition cursor-pointer text-xs ${
            activeTab === "medical"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-card border border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <HeartPulse className="size-3.5" />
          <span>Medical History</span>
        </button>

        <button
          onClick={() => setActiveTab("security")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition cursor-pointer text-xs ${
            activeTab === "security"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-card border border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <ShieldCheck className="size-3.5" />
          <span>Security & Access</span>
        </button>
      </div>

      {/* TAB 1: DENTAL IMPLANT LIBRARY */}
      {activeTab === "implantLibrary" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-sky-300/80 dark:border-sky-800 bg-card p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
              <div>
                <h2 className="font-bold text-sm text-foreground flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-600">
                    <Wrench className="size-4" />
                  </span>
                  1. Dental Implant Systems & Dimensions Master Library
                </h2>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Implant Company, Implant System, Implant Type, dimensions, abutments, and custom clinical parameters.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImpColModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-300/80 px-3.5 py-1.5 text-xs font-bold hover:bg-sky-100 transition cursor-pointer shadow-2xs"
                >
                  <Plus className="size-3.5" />
                  Add Custom Parameter
                </button>
                <span className="text-xs font-bold font-mono tabular-nums text-sky-700 bg-sky-100 dark:bg-sky-950 px-3 py-1 rounded-xl border border-sky-200 dark:border-sky-800">
                  {implantSystems.length} Systems
                </span>
              </div>
            </div>

            {showImpColModal && (
              <div className="rounded-xl border border-sky-300 bg-sky-50/50 dark:bg-sky-950/20 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-sky-800 dark:text-sky-300">
                    Add New Parameter Column to Implant Library
                  </span>
                  <button onClick={() => setShowImpColModal(false)} className="text-muted-foreground hover:text-foreground">
                    <X className="size-4" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Parameter Name (e.g. Surface Treatment, Platform Connection, Torque Limit)..."
                    value={newImpColName}
                    onChange={(e) => setNewImpColName(e.target.value)}
                    className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-sky-500"
                  />
                  <button
                    onClick={handleAddImplantExtraCol}
                    className="px-4 py-2 bg-sky-600 text-white rounded-xl font-bold text-xs hover:bg-sky-700 transition cursor-pointer"
                  >
                    Add Column
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3.5">
              <span className="font-bold text-xs text-foreground block">
                {editingImpId ? "Edit Implant System Entry" : "+ Register New Implant System"}
              </span>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Implant Company *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Bredent, Osstem, Straumann..."
                    value={impCompany}
                    onChange={(e) => setImpCompany(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Implant System *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. blueSKY, copaSKY, TS III SA, BLX..."
                    value={impSystem}
                    onChange={(e) => setImpSystem(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Implant Type (Design / Connection)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Subcrestal, Ultrashort, Bone Level..."
                    value={impType}
                    onChange={(e) => setImpType(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Available Sizes (Diameters & Lengths)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Ø 3.5, 4.0, 4.5 mm | Length: 8, 10, 12, 14 mm"
                    value={impSizes}
                    onChange={(e) => setImpSizes(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Compatible Abutment Types
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Straight, 15°/25° Angled, Multi-Unit (MUA), Ti-Base..."
                    value={impAbutments}
                    onChange={(e) => setImpAbutments(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Supported Prosthesis Types
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Screw-Retained Crown, Cement-Retained, Hybrid Bridge..."
                    value={impProsthesis}
                    onChange={(e) => setImpProsthesis(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                {editingImpId && (
                  <button
                    onClick={() => setEditingImpId(null)}
                    className="px-3.5 py-1.5 rounded-xl border border-border text-muted-foreground hover:bg-muted text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveImplantSystem}
                  className="px-5 py-2 bg-sky-600 text-white rounded-xl font-bold text-xs shadow-xs hover:bg-sky-700 transition cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="size-3.5" />
                  {editingImpId ? "Update System" : "Save to Implant Library"}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-border overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/60 border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="p-3">Company</th>
                      <th className="p-3 text-sky-700 dark:text-sky-300">System</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">Sizes</th>
                      <th className="p-3">Abutment Options</th>
                      <th className="p-3">Prosthesis Options</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {implantSystems.map((m) => (
                      <tr key={m.id} className="hover:bg-muted/30 transition">
                        <td className="p-3 font-bold text-foreground">{m.companyName}</td>
                        <td className="p-3 font-bold text-sky-700 dark:text-sky-300">{m.implantSystem || "—"}</td>
                        <td className="p-3 text-muted-foreground">{m.implantType || "—"}</td>
                        <td className="p-3 font-mono tabular-nums text-[11px] text-muted-foreground">{m.sizes || "—"}</td>
                        <td className="p-3 text-muted-foreground">{m.abutmentTypes || "—"}</td>
                        <td className="p-3 text-muted-foreground">{m.prosthesisTypes || "—"}</td>
                        <td className="p-3 text-right whitespace-nowrap">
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
                                setImpProsthesis(m.prosthesisTypes);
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

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* 2. BONE GRAFT LIBRARY */}
            <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                  <span className="p-1 rounded-md bg-emerald-50 dark:bg-emerald-950 text-emerald-600">
                    <Layers className="size-3.5" />
                  </span>
                  2. Bone Grafts
                </span>
                <button
                  onClick={() => setActiveTypeManager(activeTypeManager === "bg" ? null : "bg")}
                  className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Edit Types ({boneGraftTypes.length})
                </button>
              </div>

              {activeTypeManager === "bg" && (
                <div className="p-2.5 rounded-xl border border-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Add new bone graft type..."
                      value={newTypeOptionText}
                      onChange={(e) => setNewTypeOptionText(e.target.value)}
                      className="flex-1 rounded-lg border border-border bg-background px-2 py-1 text-xs"
                    />
                    <button
                      onClick={() => handleAddTypeOption("bg")}
                      className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold text-xs hover:bg-emerald-700 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {boneGraftTypes.map((t) => (
                      <span key={t} className="px-1.5 py-0.5 rounded-md bg-background border text-[10px] flex items-center gap-1 font-medium">
                        {t}
                        <button onClick={() => handleDeleteTypeOption("bg", t)} className="text-red-500 font-bold ml-0.5">×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 bg-muted/20 p-2.5 rounded-xl border border-border/60">
                <input
                  type="text"
                  placeholder="Brand (e.g. Bio-Oss)..."
                  value={bgBrand}
                  onChange={(e) => setBgBrand(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-emerald-500"
                />
                <select
                  value={bgType}
                  onChange={(e) => setBgType(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500"
                >
                  {boneGraftTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input
                  type="text"
                  placeholder="Volume / Details..."
                  value={bgDetails}
                  onChange={(e) => setBgDetails(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-mono tabular-nums outline-none focus:border-emerald-500"
                />
                <button
                  onClick={handleAddBoneGraft}
                  className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-2xs transition cursor-pointer"
                >
                  + Add Graft
                </button>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {boneGrafts.map((bg) => (
                  <div key={bg.id} className="flex justify-between items-center p-2 rounded-xl border border-border bg-background text-xs shadow-2xs">
                    <div>
                      <p className="font-bold text-foreground">{bg.brand}</p>
                      <p className="text-[10px] text-muted-foreground">{bg.type} · {bg.details}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteBoneGraft(bg.id)}
                      className="p-1 rounded text-red-500 hover:bg-red-50 transition cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. BARRIER MEMBRANE LIBRARY */}
            <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                  <span className="p-1 rounded-md bg-purple-50 dark:bg-purple-950 text-purple-600">
                    <Layers className="size-3.5" />
                  </span>
                  3. Membranes
                </span>
                <button
                  onClick={() => setActiveTypeManager(activeTypeManager === "mem" ? null : "mem")}
                  className="text-[10px] font-bold text-purple-700 dark:text-purple-400 hover:underline cursor-pointer"
                >
                  Edit Types ({membraneTypes.length})
                </button>
              </div>

              {activeTypeManager === "mem" && (
                <div className="p-2.5 rounded-xl border border-purple-300 bg-purple-50/50 dark:bg-purple-950/20 space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Add new membrane type..."
                      value={newTypeOptionText}
                      onChange={(e) => setNewTypeOptionText(e.target.value)}
                      className="flex-1 rounded-lg border border-border bg-background px-2 py-1 text-xs"
                    />
                    <button
                      onClick={() => handleAddTypeOption("mem")}
                      className="px-2.5 py-1 bg-purple-600 text-white rounded-lg font-bold text-xs hover:bg-purple-700 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {membraneTypes.map((t) => (
                      <span key={t} className="px-1.5 py-0.5 rounded-md bg-background border text-[10px] flex items-center gap-1 font-medium">
                        {t}
                        <button onClick={() => handleDeleteTypeOption("mem", t)} className="text-red-500 font-bold ml-0.5">×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 bg-muted/20 p-2.5 rounded-xl border border-border/60">
                <input
                  type="text"
                  placeholder="Brand (e.g. Bio-Gide)..."
                  value={memBrand}
                  onChange={(e) => setMemBrand(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-purple-500"
                />
                <select
                  value={memType}
                  onChange={(e) => setMemType(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-purple-500"
                >
                  {membraneTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input
                  type="text"
                  placeholder="Dimensions / Specs..."
                  value={memDetails}
                  onChange={(e) => setMemDetails(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-mono tabular-nums outline-none focus:border-purple-500"
                />
                <button
                  onClick={handleAddMembrane}
                  className="w-full py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-bold text-xs shadow-2xs transition cursor-pointer"
                >
                  + Add Membrane
                </button>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {membranes.map((mem) => (
                  <div key={mem.id} className="flex justify-between items-center p-2 rounded-xl border border-border bg-background text-xs shadow-2xs">
                    <div>
                      <p className="font-bold text-foreground">{mem.brand}</p>
                      <p className="text-[10px] text-muted-foreground">{mem.type} · {mem.details}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteMembrane(mem.id)}
                      className="p-1 rounded text-red-500 hover:bg-red-50 transition cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. SUTURE MATERIALS LIBRARY */}
            <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                  <span className="p-1 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-600">
                    <Scissors className="size-3.5" />
                  </span>
                  4. Suture Materials
                </span>
                <button
                  onClick={() => setActiveTypeManager(activeTypeManager === "sut" ? null : "sut")}
                  className="text-[10px] font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Edit Types ({sutureTypes.length})
                </button>
              </div>

              {activeTypeManager === "sut" && (
                <div className="p-2.5 rounded-xl border border-blue-300 bg-blue-50/50 dark:bg-blue-950/20 space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Add new suture type..."
                      value={newTypeOptionText}
                      onChange={(e) => setNewTypeOptionText(e.target.value)}
                      className="flex-1 rounded-lg border border-border bg-background px-2 py-1 text-xs"
                    />
                    <button
                      onClick={() => handleAddTypeOption("sut")}
                      className="px-2.5 py-1 bg-blue-600 text-white rounded-lg font-bold text-xs hover:bg-blue-700 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {sutureTypes.map((t) => (
                      <span key={t} className="px-1.5 py-0.5 rounded-md bg-background border text-[10px] flex items-center gap-1 font-medium">
                        {t}
                        <button onClick={() => handleDeleteTypeOption("sut", t)} className="text-red-500 font-bold ml-0.5">×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 bg-muted/20 p-2.5 rounded-xl border border-border/60">
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Company (Ethicon)..."
                    value={sutCompany}
                    onChange={(e) => setSutCompany(e.target.value)}
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Name (Vicryl)..."
                    value={sutName}
                    onChange={(e) => setSutName(e.target.value)}
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs font-semibold"
                  />
                </div>
                <select
                  value={sutType}
                  onChange={(e) => setSutType(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs"
                >
                  {sutureTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Size (3-0, 4-0)..."
                    value={sutSize}
                    onChange={(e) => setSutSize(e.target.value)}
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono tabular-nums"
                  />
                  <input
                    type="text"
                    placeholder="Needle Profile..."
                    value={sutNeedle}
                    onChange={(e) => setSutNeedle(e.target.value)}
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                  />
                </div>
                <button
                  onClick={handleAddSuture}
                  className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs shadow-2xs transition cursor-pointer"
                >
                  + Add Suture
                </button>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {sutures.map((s) => (
                  <div key={s.id} className="flex justify-between items-center p-2 rounded-xl border border-border bg-background text-xs shadow-2xs">
                    <div>
                      <p className="font-bold text-foreground">{s.name} ({s.size})</p>
                      <p className="text-[10px] text-muted-foreground">{s.company} · {s.type}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteSuture(s.id)}
                      className="p-1 rounded text-red-500 hover:bg-red-50 transition cursor-pointer"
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

      {/* TAB 2: LETTERHEAD TAB */}
      {activeTab === "letterhead" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-primary/30 bg-card p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-border/60">
              <span className="font-bold text-primary flex items-center gap-2 text-xs">
                <Sparkles className="size-4" />
                Live Print Letterhead Preview
              </span>
              <span className="text-[11px] text-muted-foreground">
                Synchronized across Receipts, Rx Slips, Bills, and Dossiers
              </span>
            </div>
            <div className="rounded-xl border border-border/70 bg-background p-4 shadow-inner">
              <ClinicLetterhead customConfig={letterhead} />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div>
                <h2 className="font-bold text-sm text-foreground">Clinic Header & Doctor Settings</h2>
                <p className="text-[11px] text-muted-foreground">Update branding details and qualifications shown on all patient prints.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetLetterhead}
                  className="px-3.5 py-1.5 border border-border rounded-xl text-xs font-semibold hover:bg-muted transition cursor-pointer"
                >
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={handleSaveLetterhead}
                  className="px-4 py-1.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold shadow-xs hover:opacity-90 transition cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="size-3.5" />
                  Save Letterhead
                </button>
              </div>
            </div>

            {letterheadSaved && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-2.5 text-emerald-700 dark:text-emerald-300 font-semibold text-xs flex items-center gap-2">
                <CheckCircle2 className="size-4" />
                <span>Letterhead saved to cloud successfully!</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3 rounded-xl border border-border bg-muted/10 p-4">
                <h3 className="font-bold text-xs uppercase tracking-wider text-foreground">1. Clinic Branding</h3>
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-muted-foreground">Clinic Name</label>
                  <input
                    type="text"
                    value={letterhead.clinicName}
                    onChange={(e) => setLetterhead({ ...letterhead, clinicName: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-muted-foreground">Tagline</label>
                  <input
                    type="text"
                    value={letterhead.tagline}
                    onChange={(e) => setLetterhead({ ...letterhead, tagline: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-muted-foreground">Address</label>
                  <input
                    type="text"
                    value={letterhead.address}
                    onChange={(e) => setLetterhead({ ...letterhead, address: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block mb-1 text-[11px] font-semibold text-muted-foreground">Contact Phone</label>
                    <input
                      type="text"
                      value={letterhead.phone}
                      onChange={(e) => setLetterhead({ ...letterhead, phone: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[11px] font-semibold text-muted-foreground">Email</label>
                    <input
                      type="text"
                      value={letterhead.email || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, email: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-muted-foreground">Clinic Timings</label>
                  <input
                    type="text"
                    value={letterhead.timings || ""}
                    onChange={(e) => setLetterhead({ ...letterhead, timings: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2.5 rounded-xl border border-border bg-muted/10 p-4">
                  <h3 className="font-bold text-xs text-primary uppercase tracking-wider">Doctor 1 (Left Column)</h3>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-muted-foreground font-semibold">Doctor 1 Name</label>
                    <input
                      type="text"
                      value={letterhead.doctor1Name || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1Name: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-muted-foreground font-semibold">Doctor 1 Qualifications</label>
                    <input
                      type="text"
                      value={letterhead.doctor1Qualifications || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1Qualifications: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-muted-foreground font-semibold">Doctor 1 Registration No.</label>
                    <input
                      type="text"
                      value={letterhead.doctor1RegNo || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1RegNo: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-primary font-mono tabular-nums outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-border bg-muted/10 p-4">
                  <h3 className="font-bold text-xs text-primary uppercase tracking-wider">Doctor 2 (Right Column)</h3>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-muted-foreground font-semibold">Doctor 2 Name</label>
                    <input
                      type="text"
                      value={letterhead.doctor2Name || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2Name: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-muted-foreground font-semibold">Doctor 2 Qualifications</label>
                    <input
                      type="text"
                      value={letterhead.doctor2Qualifications || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2Qualifications: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block mb-0.5 text-[10px] text-muted-foreground font-semibold">Doctor 2 Registration No.</label>
                    <input
                      type="text"
                      value={letterhead.doctor2RegNo || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2RegNo: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-primary font-mono tabular-nums outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PROCEDURES TAB */}
      {activeTab === "procedures" && (
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border border-border bg-card p-3.5 shadow-xs">
            <input
              type="text"
              placeholder="New Procedure name (e.g. Laser Gingivectomy)..."
              value={newProcName}
              onChange={(e) => setNewProcName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddProcedure();
              }}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary font-medium"
            />
            <div className="flex items-center gap-1.5">
              <span className="font-mono tabular-nums font-bold text-muted-foreground">₹</span>
              <input
                type="number"
                min={0}
                placeholder="Default Cost"
                value={newProcCost}
                onChange={(e) => setNewProcCost(Number(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddProcedure();
                }}
                className="w-28 rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={handleAddProcedure}
                className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer whitespace-nowrap transition"
              >
                <Plus className="size-3.5" />
                Add Procedure
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2 shadow-xs">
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
                <button
                  onClick={() => setProcSearch("")}
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >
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
              <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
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
                    <tr key={idx} className="hover:bg-muted/30 transition">
                      <td className="p-3 font-mono tabular-nums text-muted-foreground">{idx + 1}</td>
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
                      <td className="p-3 font-mono tabular-nums text-right font-bold text-emerald-600">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={editProcCost}
                            onChange={(e) => setEditProcCost(Number(e.target.value))}
                            className="w-28 rounded-lg border border-primary bg-background px-2 py-1 text-xs font-mono tabular-nums text-right outline-none"
                          />
                        ) : (
                          `₹${p.defaultCost.toLocaleString("en-IN")}`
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

      {/* TAB 4: DRUG FORMULARY MASTER */}
      {activeTab === "medicines" && (
        <div className="space-y-4" ref={medFormRef}>
          <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-xs text-foreground flex items-center gap-2">
                  <Columns className="size-4 text-indigo-600" />
                  Drug Formulary Custom Columns ({formularyColumns.length})
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Add, rename, or delete clinical reference columns. Columns marked{" "}
                  <strong className="text-indigo-600">&quot;Show in Rx Reference&quot;</strong> appear inside the Rx builder but are <strong>never printed</strong>.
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
              <div className="rounded-xl border border-border bg-card p-4 space-y-3 shadow-xs">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pb-3 border-b border-border">
                  <input
                    type="text"
                    placeholder="New Column Name (e.g. Contraindications, Pregnancy Category)..."
                    value={newColLabel}
                    onChange={(e) => setNewColLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddFormularyColumn();
                    }}
                    className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-indigo-600"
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
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Column
                  </button>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Active Formulary Columns:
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
                                className="p-1 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                              >
                                <Edit2 className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFormularyColumn(col.id)}
                                className="p-1 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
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

          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between border-b border-border/60 pb-3 gap-2">
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <Pill className="size-4 text-primary" />
                {editingMedIndex !== null
                  ? `Editing Medicine: ${medicines[editingMedIndex]?.name}`
                  : "Add New Medicine to Drug Formulary"}
              </h3>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-muted-foreground mr-1">
                  Customize Options:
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
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                    activeDropdownManager === "frequencies"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border bg-muted/40 text-foreground hover:bg-muted"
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
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                    activeDropdownManager === "durations"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border bg-muted/40 text-foreground hover:bg-muted"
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
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                    activeDropdownManager === "timings"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border bg-muted/40 text-foreground hover:bg-muted"
                  }`}
                >
                  <Settings2 className="size-3" />
                  3B. Timing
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
                            >
                              <Check className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDropdownIdx(null)}
                              className="text-muted-foreground hover:text-foreground cursor-pointer"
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
                              onClick={() =>
                                handleDeleteDropdownOption(activeDropdownManager, optIdx)
                              }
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Medicine Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Augmentin 625mg..."
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Type
                </label>
                <select
                  value={medType}
                  onChange={(e) => setMedType(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs outline-none focus:border-primary"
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
                <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Strength / Dosage
                </label>
                <input
                  type="text"
                  placeholder="e.g. 625 mg"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Frequency
                </label>
                <select
                  value={medFreq}
                  onChange={(e) => setMedFreq(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs font-mono tabular-nums font-bold outline-none focus:border-primary"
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
                <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Duration & Timing
                </label>
                <div className="grid grid-cols-2 gap-1">
                  <select
                    value={medDuration}
                    onChange={(e) => setMedDuration(e.target.value)}
                    className="rounded-xl border border-border bg-background px-1.5 py-2 text-[11px] outline-none focus:border-primary"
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
                    className="rounded-xl border border-border bg-background px-1.5 py-2 text-[11px] font-semibold outline-none focus:border-primary"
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
              <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                Specific Instructions
              </label>
              <input
                type="text"
                placeholder="e.g. Dissolve in half glass of warm water..."
                value={medSpecificInstructions}
                onChange={(e) => setMedSpecificInstructions(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              />
            </div>

            {formularyColumns.length > 0 && (
              <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-900 bg-indigo-50/30 dark:bg-indigo-950/20 p-3.5 space-y-2">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
              >
                <Save className="size-3.5" />
                {editingMedIndex !== null ? "Update Medicine in Formulary" : "+ Save Medicine to Formulary"}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2 shadow-xs">
            <div className="flex items-center gap-2 flex-1">
              <Search className="size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search medicine by name, dosage..."
                value={medSearch}
                onChange={(e) => setMedSearch(e.target.value)}
                className="w-full bg-transparent text-xs outline-none"
              />
              {medSearch && (
                <button
                  onClick={() => setMedSearch("")}
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >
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
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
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
                        <td className="p-3 font-mono tabular-nums text-muted-foreground">{idx + 1}</td>
                        <td className="p-3">
                          <div className="font-bold text-foreground">{m.name}</div>
                          <span className="inline-block mt-0.5 rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                            {m.type || "Tablet"}
                          </span>
                        </td>
                        <td className="p-3 font-mono tabular-nums font-semibold">{m.dosage || m.strength}</td>
                        <td className="p-3">
                          <div className="font-mono tabular-nums font-bold text-primary">{m.freq || m.frequency}</div>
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

      {/* TAB 5: TOOTH CONDITIONS MASTER */}
      {activeTab === "conditions" && (
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-3.5 shadow-xs">
            <input
              type="text"
              placeholder="Tooth Condition (e.g. Internal Resorption)..."
              value={newCondition}
              onChange={(e) => setNewCondition(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddCondition();
              }}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary font-medium"
            />
            <button
              onClick={handleAddCondition}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Condition
            </button>
          </div>

          <div className="flex flex-wrap gap-2 p-5 rounded-2xl border border-border bg-card shadow-xs">
            {conditions.map((c, idx) => {
              const isEditing = editingConditionIdx === idx;
              return (
                <span
                  key={idx}
                  className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-muted/30 px-3 py-1.5 text-xs font-semibold hover:border-primary/40 transition"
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

      {/* TAB 6: MEDICAL HISTORY MASTER */}
      {activeTab === "medical" && (
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-3.5 shadow-xs">
            <input
              type="text"
              placeholder="Medical condition (e.g. Hyperthyroidism)..."
              value={newMedical}
              onChange={(e) => setNewMedical(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddMedical();
              }}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary font-medium"
            />
            <button
              onClick={handleAddMedical}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Condition
            </button>
          </div>

          <div className="flex flex-wrap gap-2 p-5 rounded-2xl border border-border bg-card shadow-xs">
            {medicalConditions.map((m, idx) => {
              const isEditing = editingMedicalIdx === idx;
              return (
                <span
                  key={idx}
                  className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-muted/30 px-3 py-1.5 text-xs font-semibold hover:border-primary/40 transition"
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

      {/* TAB 7: SECURITY & ACCESS TAB */}
      {activeTab === "security" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-card p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-3 border-b border-border/60 pb-3">
              <span className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <Lock className="size-5" />
              </span>
              <div>
                <h2 className="font-bold text-sm text-foreground">Clinic Master Password</h2>
                <p className="text-[11px] text-muted-foreground">
                  Used by the Owner Dentist to switch modes, delete patients, and delete clinical records.
                </p>
              </div>
            </div>

            {pwdSuccess && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-2.5 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Master password successfully updated and secured across all modules!</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Current Password *</label>
                <input
                  type="password"
                  placeholder="Enter your existing master password"
                  value={currentPwdInput}
                  onChange={(e) => setCurrentPwdInput(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-indigo-500 tracking-widest font-mono tabular-nums"
                />
              </div>

              <div className="pt-2">
                <label className="block font-semibold mb-1">New Master Password *</label>
                <input
                  type="password"
                  placeholder="Enter new password (min 4 chars)"
                  value={newPwdInput}
                  onChange={(e) => setNewPwdInput(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-indigo-500 tracking-widest font-bold text-indigo-700 font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Confirm New Password *</label>
                <input
                  type="password"
                  placeholder="Re-enter new password"
                  value={confirmPwdInput}
                  onChange={(e) => setConfirmPwdInput(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-indigo-500 tracking-widest font-bold text-indigo-700 font-mono tabular-nums"
                />
              </div>

              <div className="pt-3">
                <button
                  type="button"
                  onClick={handleUpdatePassword}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer"
                >
                  <ShieldCheck className="size-4" />
                  Save & Secure New Password
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-200 dark:border-sky-900 bg-card p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-3 border-b border-border/60 pb-3">
              <span className="p-2.5 rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <h2 className="font-bold text-sm text-foreground">Front Desk / Staff PIN</h2>
                <p className="text-[11px] text-muted-foreground">
                  Used by receptionists to unlock the portal front door. Does not allow deletions.
                </p>
              </div>
            </div>

            {pinSuccess && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-2.5 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Staff PIN successfully updated!</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1 text-foreground">Owner Admin Password (Authorization) *</label>
                <input
                  type="password"
                  placeholder="Enter Admin Password to authorize change"
                  value={adminAuthForPinInput}
                  onChange={(e) => setAdminAuthForPinInput(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-sky-500 tracking-widest font-mono tabular-nums"
                />
              </div>

              <div className="pt-2">
                <label className="block font-semibold mb-1 text-foreground">New Staff PIN *</label>
                <input
                  type="password"
                  placeholder="Enter new Staff PIN (min 4 chars)"
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-sky-500 tracking-widest font-bold text-sky-700 font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-foreground">Confirm New Staff PIN *</label>
                <input
                  type="password"
                  placeholder="Re-enter new Staff PIN"
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-sky-500 tracking-widest font-bold text-sky-700 font-mono tabular-nums"
                />
              </div>

              <div className="pt-3">
                <button
                  type="button"
                  onClick={handleUpdateStaffPin}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-sky-700 transition cursor-pointer"
                >
                  <ShieldCheck className="size-4" />
                  Save & Secure Staff PIN
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}