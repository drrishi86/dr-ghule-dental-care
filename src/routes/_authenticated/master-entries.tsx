import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  Database, Plus, Trash2, Edit2, Save, X, CheckCircle2, DollarSign,
  Pill, Activity, HeartPulse, Printer, Sparkles, Columns, Check, Search,
  Settings2, ArrowDownAZ, ShieldCheck, Lock, Wrench, Layers, Scissors,
  Truck, Palette, Eye, RotateCcw, Tag
} from "lucide-react";
import {
  MASTER_PROCEDURES, MASTER_CONDITIONS, getClinicLetterheadConfig, setClinicLetterheadConfig,
  LetterheadConfig, WhatsAppTemplateConfig, DEFAULT_WHATSAPP_TEMPLATES,
  getLocalWhatsAppTemplates, syncWhatsAppTemplatesFromCloud,
  upsertWhatsAppTemplatesToCloud, renderWhatsAppTemplate,
  MasterMedicineRecord
} from "@/lib/clinicStore";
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
export const DEFAULT_PROSTHESIS_TYPES: string[] = ["Zirconia Monolithic Crown (Multi-Layer)", "Zirconia Ultra-Translucent Anterior Crown", "DMLS PFM Crown (Cobalt-Chrome)", "E-max Ceramic Veneer / Laminate", "E-max Ceramic Inlay / Onlay", "Implant Screw-Retained Crown with Ti-Base", "Implant Custom Titanium Abutment + Crown", "Cast Partial Denture (Bego / Wironit)", "Lucitone Complete Denture", "Clear Aligners Stage Setup"];
export const DEFAULT_IMPLANT_PROSTHESIS = ["Screw-Retained Zirconia Crown", "Cement-Retained Zirconia Crown", "Screw-Retained PFM Crown", "Cement-Retained PFM Crown", "Implant Supported Overdenture (Ball/Locator)", "Hybrid Denture (Milled Bar/All-on-X)", "MUA Supported Full Arch Prosthesis", "Custom Titanium Abutment + Crown", "Ti-Base Supported Crown", "Temporary PMMA Crown", "Cast Partial Denture over Implants"];
export const DEFAULT_SHADE_GUIDE: string[] = ["A1", "A2", "A3", "A3.5", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "D2", "D3", "D4", "Bleach BL1", "Bleach BL2", "Bleach BL3", "Bleach BL4", "3D Master 1M1", "3D Master 2M2", "3D Master 3M2", "3D Master 4M2"];
export const DEFAULT_IMPLANT_SYSTEMS: ImplantSystemMasterItem[] = [
  { id: "imp_1", companyName: "Bredent", implantSystem: "blueSKY", implantType: "Subcrestal Internal Torq-Tite", sizes: "Ø 3.5, 4.0, 4.5, 5.5 mm | Length: 8, 10, 12, 14 mm", abutmentTypes: "Straight, 15°/25° Angled, Multi-Unit (MUA), Ti-Base, Elegance", notes: "Platform switching, Osseo Connect surface" },
  { id: "imp_2", companyName: "Bredent", implantSystem: "copaSKY", implantType: "Ultrashort / Low Bone Height", sizes: "Ø 4.0, 5.2 mm | Length: 5.2, 6.0, 8.0 mm", abutmentTypes: "Straight, Angled, Multi-Unit (MUA), copaSKY Elegance", notes: "Ideal for resorbed posterior ridges" },
  { id: "imp_3", companyName: "Osstem", implantSystem: "TS III SA", implantType: "Tapered Internal 11° Morse Taper", sizes: "Ø 3.5, 4.0, 4.5, 5.0 mm | Length: 8.5, 10, 11.5, 13 mm", abutmentTypes: "Transfer, Dual, Angled, Multi-Unit, FreeForm Custom", notes: "SA surface / 11° Morse taper connection" },
  { id: "imp_4", companyName: "Straumann", implantSystem: "BLX", implantType: "Fully Tapered Bone Level", sizes: "Ø 3.5, 3.75, 4.0, 4.5 mm | Length: 8, 10, 12, 14 mm", abutmentTypes: "Variobase, TorcTite, Multi-Unit, Novaloc", notes: "Roxolid SLActive high-performance implant alloy" },
];
export const DEFAULT_BONE_GRAFTS: BoneGraftMasterItem[] = [
  { id: "bg_1", brand: "Geistlich Bio-Oss", type: "Xenograft (Bovine)", details: "Small granules (0.25 - 1 mm), 0.5g / 1.0g / 2.0g vial" },
  { id: "bg_2", brand: "NovaBone Dental Putty", type: "Synthetic (Alloplast - Bioactive Glass)", details: "Osteostimulative putty in cartridge, 0.5cc / 1.0cc syringe" },
  { id: "bg_3", brand: "Osseograft (DMBM)", type: "Demineralized Bone Matrix (Xenograft)", details: "Gamma-irradiated, osteoconductive bone mineral granules" },
];
export const DEFAULT_MEMBRANES: MembraneMasterItem[] = [
  { id: "mem_1", brand: "Geistlich Bio-Gide", type: "Resorbable Porcine Collagen", details: "Bilayer membrane, 13x25mm & 25x25mm (Degrades in 16–24 weeks)" },
  { id: "mem_2", brand: "Healiguide", type: "Resorbable Bovine Collagen", details: "High purity type-I collagen, 15x20mm & 20x30mm, GBR certified" },
  { id: "mem_3", brand: "Cytoplast TXT-200", type: "Non-Resorbable (dPTFE)", details: "Impermeable to bacteria, open-healing extraction preservation" },
];
export const DEFAULT_SUTURES: SutureMasterItem[] = [
  { id: "sut_1", company: "Ethicon", name: "Vicryl (Polyglactin 910)", type: "Braided Synthetic Absorbable (Vicryl / PGA)", size: "3-0 / 4-0", needleProfile: "3/8 Circle Reverse Cutting 19mm" },
  { id: "sut_2", company: "Ethicon", name: "Prolene", type: "Monofilament Non-Absorbable (Prolene / Polypropylene)", size: "5-0 / 6-0", needleProfile: "3/8 Circle Round Bodied / Cutting 16mm" },
  { id: "sut_3", company: "Lotus / Centennial", name: "Black Braided Silk", type: "Natural Non-Absorbable (Black Braided Silk)", size: "3-0", needleProfile: "1/2 Circle Reverse Cutting 20mm" },
  { id: "sut_4", company: "Cytoplast", name: "PTFE Suture", type: "PTFE Non-Absorbable (Cytoplast)", size: "4-0 / 5-0", needleProfile: "3/8 Circle Precision Reverse Cutting 13mm" },
];
export const DEFAULT_FORMULARY_DROPDOWNS: FormularyDropdownsConfig = {
  types: ["Tablet", "Capsule", "Syrup", "Mouthwash", "Gel", "Drops", "Paint", "ToothPaste", "Gargle", "Injection"],
  frequencies: ["1-0-1", "1-1-1", "1-0-0", "0-0-1", "0-1-0", "SOS", "Stat", "1-1-1-1"],
  durations: ["3 days", "5 days", "7 days", "10 days", "14 days", "As needed (SOS)", "1 Month", "3 Months"],
  timings: ["After Food", "Before Food", "With Food", "Empty Stomach", "Bedtime", "Anytime"],
};
const DEFAULT_FORMULARY_COLUMNS: FormularyColumnConfig[] = [
  { id: "drugInteractions", label: "Drug Interactions", showInRxReference: true },
  { id: "dosagePerKg", label: "Dosage - per Kg of Weight", showInRxReference: true },
  { id: "dosageByAge", label: "Dosage as per Age", showInRxReference: true },
];

interface TwoDoctorsLetterheadConfig extends LetterheadConfig {
  doctor1Name?: string; doctor1Qualifications?: string; doctor1RegNo?: string;
  doctor2Name?: string; doctor2Qualifications?: string; doctor2RegNo?: string;
}
const DEFAULT_TWO_DOCTORS_CONFIG: TwoDoctorsLetterheadConfig = {
  clinicName: "Dr. Ghule Dental Care & Root Canal Centre", tagline: "Centre of Excellence for Microdentistry, Root Canal Treatment & Dental Implants",
  doctorName: "Dr. Hrishikesh Ghule (M.D.S) · Dr. Ashwini Shep Ghule (B.D.S)", qualifications: "Consultant Dental Surgeons",
  regNumber: "Reg. No: A-16133 / A-35976", phone: "+91 90678 01333", email: "drghuledentalcare@gmail.com",
  address: "Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai", timings: "10:00 AM - 07:00 PM (Sunday Closed)",
  doctor1Name: "Dr. Hrishikesh Ghule", doctor1Qualifications: "M.D.S. (Root Canal Specialist & Implantologist)", doctor1RegNo: "Reg. No: MSDC-A-16133",
  doctor2Name: "Dr. Ashwini Shep Ghule", doctor2Qualifications: "B.D.S. (Chief Dental Surgeon)", doctor2RegNo: "Reg. No: MSDC-A-35976",
};

export const DEFAULT_MEDICINES: MasterMedicineRecord[] = [
  {
    id: "m1", name: "Amoxicillin", type: "Capsule", dosage: "500 mg", strength: "500 mg", freq: "1-1-1", frequency: "1-1-1", duration: "5 days", timing: "After Food",
    specificInstructions: "Swallow whole with water", instructions: "Swallow whole with water",
    therapeuticCategory: "Antibiotic (Broad Spectrum)", indications: "Dental Abscess, Periapical Infection, Acute Pericoronitis",
    customFields: { drugInteractions: "Penicillin allergy, Allopurinol, Oral anticoagulants", dosagePerKg: "20–40 mg/kg/day divided every 8 hours", dosageByAge: "Adult: 500mg TID | Child (<12 yrs): 250mg TID" }
  },
  {
    id: "m2", name: "Augmentin (Amoxicillin + Clavulanate)", type: "Tablet", dosage: "625 mg", strength: "625 mg", freq: "1-0-1", frequency: "1-0-1", duration: "5 days", timing: "After Food",
    specificInstructions: "Complete full antibiotic course", instructions: "Complete full antibiotic course",
    therapeuticCategory: "Antibiotic (Beta-lactamase Inhibitor)", indications: "Severe Odontogenic Infection, Cellulitis, Refractory Periapical Abscess",
    customFields: { drugInteractions: "Avoid with Methotrexate, Warfarin, or Penicillin allergy", dosagePerKg: "25–45 mg/kg/day in 2 divided doses", dosageByAge: "Adult (>12 yrs): 625mg BD | Child: Pediatric suspension as per weight" }
  },
  {
    id: "m3", name: "Sensodent-K Toothpaste", type: "ToothPaste", dosage: "Pea-sized amount", strength: "5% w/w Potassium Nitrate", freq: "1-0-1", frequency: "1-0-1", duration: "1 Month", timing: "Anytime",
    specificInstructions: "Apply gently with soft toothbrush or finger; leave on teeth for 2 mins before rinsing", instructions: "Apply gently with finger or brush",
    therapeuticCategory: "Desensitizing Toothpaste", indications: "Dentine Hypersensitivity, Tooth Sensitivity to Cold/Sweet, Post-Scaling Sensitivity, Cervical Abrasion",
    customFields: { drugInteractions: "None reported", dosagePerKg: "Topical application only", dosageByAge: "Adults & Children > 12 years" }
  },
  {
    id: "m4", name: "Thermoseal RA Toothpaste", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Monofluorophosphate", freq: "1-0-1", frequency: "1-0-1", duration: "1 Month", timing: "Anytime",
    specificInstructions: "Brush twice daily; avoid rinsing vigorously immediately after brushing", instructions: "Brush twice daily",
    therapeuticCategory: "Desensitizing & Remineralizing Toothpaste", indications: "Sensitivity, Enamel Erosion, Cervical Root Exposure, Acid Wear",
    customFields: { drugInteractions: "None reported", dosagePerKg: "Topical application only", dosageByAge: "All ages above 6 years" }
  },
  {
    id: "m5", name: "Tannic Acid / Pyx Gum Astringent", type: "Paint", dosage: "3-4 drops", strength: "5% Tannic Acid + Glycerine", freq: "1-0-1", frequency: "1-0-1", duration: "7 days", timing: "After Food",
    specificInstructions: "Massage gently over gums with fingertip; do not rinse or spit for 15-20 minutes", instructions: "Massage on bleeding gums",
    therapeuticCategory: "Gum Astringent / Hemostatic Paint", indications: "Bleeding Gums, Spongy Gums, Marginal Gingivitis, Gum Swelling, Post-Extraction Oozing",
    customFields: { drugInteractions: "None reported", dosagePerKg: "Topical mucosal application", dosageByAge: "Adults & Children" }
  },
  {
    id: "m6", name: "Styptovit-E Tablet", type: "Tablet", dosage: "Standard", strength: "Ethamsylate + Vitamin C + Vitamin K", freq: "1-1-1", frequency: "1-1-1", duration: "3 days", timing: "After Food",
    specificInstructions: "Take for capillary oozing or persistent bleeding gums", instructions: "Take after meals",
    therapeuticCategory: "Hemostatic Agent (Anti-Bleeding)", indications: "Bleeding Gums, Capillary Bleeding, Post-Extraction Bleeding, Gingival Hyperemia",
    customFields: { drugInteractions: "Caution with anticoagulant therapy", dosagePerKg: "Adult dose", dosageByAge: "Adults" }
  },
  {
    id: "m7", name: "Hexigel (Chlorhexidine Gluconate)", type: "Gel", dosage: "1%", strength: "1%", freq: "1-0-1", frequency: "1-0-1", duration: "7 days", timing: "After Food",
    specificInstructions: "Apply topically over gums after brushing; do not rinse for 30 mins", instructions: "Apply topically over gums after brushing",
    therapeuticCategory: "Antiseptic Gum Gel", indications: "Bleeding Gums, Gingivitis, Localized Periodontitis, Aphthous Ulcer, Pericoronitis",
    customFields: { drugInteractions: "Avoid immediate use with anionic toothpaste", dosagePerKg: "Topical application", dosageByAge: "All ages: Pea-sized amount applied gently on gums BD" }
  },
  {
    id: "m8", name: "Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)", type: "Tablet", dosage: "100mg + 325mg + 15mg", strength: "100mg + 325mg + 15mg", freq: "1-0-1", frequency: "1-0-1", duration: "5 days", timing: "After Food",
    specificInstructions: "Take strictly after meals to avoid gastric irritation", instructions: "Take strictly after meals",
    therapeuticCategory: "Analgesic & Anti-inflammatory (NSAID + Enzyme)", indications: "Severe Dental Pain, Post-Surgical Swelling, Irreversible Pulpitis, Acute Periapical Abscess",
    customFields: { drugInteractions: "Avoid in Peptic Ulcer, Asthma, Renal impairment, Anticoagulants", dosagePerKg: "Not recommended for young children", dosageByAge: "Adults (>18 yrs): 1 Tab twice daily" }
  },
  {
    id: "m9", name: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash", dosage: "10 ml", strength: "0.2%", freq: "1-0-1", frequency: "1-0-1", duration: "7 days", timing: "After Food",
    specificInstructions: "Rinse undiluted for 1 min twice daily; do not eat/drink for 30 mins after", instructions: "Rinse undiluted for 1 min twice daily",
    therapeuticCategory: "Antimicrobial Oral Rinse", indications: "Bleeding Gums, Halitosis, Full Mouth Gingivitis, Post-Periodontal Flap Surgery, Post-Implant Surgery",
    customFields: { drugInteractions: "Wait 30 mins after SLS toothpaste before rinsing", dosagePerKg: "Topical oral rinse (Do not swallow)", dosageByAge: "Adults & Children (>6 yrs): 10ml rinse BD" }
  },
  {
    id: "m10", name: "Dolo 650 (Paracetamol)", type: "Tablet", dosage: "650 mg", strength: "650 mg", freq: "1-0-1", frequency: "1-0-1", duration: "3 days", timing: "After Food",
    specificInstructions: "SOS for pain or fever (Keep minimum 4–6 hours gap between doses)", instructions: "SOS for pain or fever",
    therapeuticCategory: "Analgesic & Antipyretic", indications: "Mild to Moderate Dental Pain, Fever, Safe in Pregnancy, Mild Post-Scaling Ache",
    customFields: { drugInteractions: "Caution in severe hepatic impairment, Chronic alcohol use", dosagePerKg: "10–15 mg/kg/dose every 6–8 hours", dosageByAge: "Adult (>12 yrs): 500–650mg BD/TID" }
  }
];

const DEFAULT_MEDICAL_CONDITIONS_SEED = ["Diabetes", "Hypertension", "Hypotension", "Angiography", "Angioplasty", "CABG", "Allergy", "Anti-platelet Therapy", "Pregnancy", "Thyroid", "Anaemia", "Asthma", "Arthritis", "Epilepsy", "Hepatitis", "Carcinoma", "TB", "Leprosy", "Kidney Ailment", "Lung Ailment", "Liver Ailment", "Migraine", "HIV", "Dengue", "Myocardial Infarction"];

function sortProceduresAlphabetically(list: { name: string; defaultCost: number; cost: number }[]) {
  return [...list].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }));
}

function sortMedicinesAlphabetically(list: MasterMedicineRecord[]) {
  return [...list].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }));
}

export function MasterEntriesPage() {
  const [activeTab, setActiveTab] = useState<"medicines" | "dentalLabs" | "implantLibrary" | "letterhead" | "whatsappTemplates" | "procedures" | "conditions" | "medical" | "security">("medicines");

  // DENTAL LABS MASTER STATE
  const [dentalLabs, setDentalLabs] = useState<DentalLabMasterItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_DENTAL_LABS;
    const saved = localStorage.getItem(DENTAL_LABS_MASTER_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_DENTAL_LABS;
  });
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

  // LETTERHEAD STATE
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

  // PROCEDURES STATE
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

  // DENTAL IMPLANT LIBRARY STATE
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
  const [impCompany, setImpCompany] = useState("");
  const [impSystem, setImpSystem] = useState("");
  const [impType, setImpType] = useState("");
  const [impSizes, setImpSizes] = useState("");
  const [impAbutments, setImpAbutments] = useState("");
  const [impNotes, setImpNotes] = useState("");
  const [editingImpId, setEditingImpId] = useState<string | null>(null);

  // CONDITIONS & MEDICAL HISTORY
  const [conditions, setConditions] = useState<string[]>(() => {
    if (typeof window === "undefined") return MASTER_CONDITIONS;
    const saved = localStorage.getItem(CONDITIONS_KEY);
    return saved ? JSON.parse(saved) : MASTER_CONDITIONS;
  });
  const [newCondition, setNewCondition] = useState("");
  const [editingConditionIdx, setEditingConditionIdx] = useState<number | null>(null);
  const [editConditionVal, setEditConditionVal] = useState("");

  const [medicalConditions, setMedicalConditions] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_MEDICAL_CONDITIONS_SEED;
    const saved = localStorage.getItem(MEDICAL_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MEDICAL_CONDITIONS_SEED;
      } catch {}
    }
    return DEFAULT_MEDICAL_CONDITIONS_SEED;
  });
  const [newMedical, setNewMedical] = useState("");
  const [editingMedicalIdx, setEditingMedicalIdx] = useState<number | null>(null);
  const [editMedicalVal, setEditMedicalVal] = useState("");

  // DRUG FORMULARY STATE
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
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [newColLabel, setNewColLabel] = useState("");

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

  const normalizeMedicineRecord = (raw: any, idx: number): MasterMedicineRecord => {
    const dosageVal = raw.dosage || raw.strength || "Standard";
    const freqVal = raw.freq || raw.frequency || "1-0-1";
    const specInst = raw.specificInstructions ?? raw.instructions ?? "";
    const timingVal = raw.timing || "After Food";
    const custom: Record<string, string> = { ...(raw.customFields || {}) };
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
      therapeuticCategory: raw.therapeuticCategory || "",
      indications: raw.indications || "",
      baseDosePerKg: raw.baseDosePerKg ? Number(raw.baseDosePerKg) : undefined,
      suspensionConcentrationMg: raw.suspensionConcentrationMg ? Number(raw.suspensionConcentrationMg) : undefined,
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
          return sortMedicinesAlphabetically(parsed.map((m: any, i: number) => normalizeMedicineRecord(m, i)));
        }
      } catch {}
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
  const [medTherapeuticCategory, setMedTherapeuticCategory] = useState("");
  const [medIndications, setMedIndications] = useState("");
  const [medCustomFields, setMedCustomFields] = useState<Record<string, string>>({});
  const [medSearch, setMedSearch] = useState("");
  const medFormRef = useRef<HTMLDivElement>(null);

  // WHATSAPP TEMPLATES STATE
  const [whatsappTemplates, setWhatsappTemplates] = useState<Record<string, WhatsAppTemplateConfig>>(() => {
    return getLocalWhatsAppTemplates();
  });
  const [editingWaKey, setEditingWaKey] = useState<string>("registration_welcome");
  const [waCategoryFilter, setWaCategoryFilter] = useState<"All" | "Registration" | "Appointment" | "Post-Op" | "Billing">("All");

  // SECURITY PASSWORDS STATE
  const [adminPass, setAdminPass] = useState<string>(() => {
    if (typeof window === "undefined") return "1234";
    return localStorage.getItem(ADMIN_PASSWORD_KEY) || "1234";
  });
  const [staffPin, setStaffPin] = useState<string>(() => {
    if (typeof window === "undefined") return "0000";
    return localStorage.getItem(STAFF_PIN_KEY) || "0000";
  });
  const [securitySuccessMsg, setSecuritySuccessMsg] = useState("");

  useEffect(() => {
    async function loadCloudSettings() {
      try {
        const { data, error } = await supabase.from("clinic_settings").select("*");
        if (!error && data) {
          data.forEach((row: any) => {
            if (row.key === "medicines" && Array.isArray(row.value)) {
              const normalizedMeds = sortMedicinesAlphabetically(row.value.map((m: any, i: number) => normalizeMedicineRecord(m, i)));
              setMedicines(normalizedMeds);
              localStorage.setItem(MEDICINES_KEY, JSON.stringify(normalizedMeds));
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
      await supabase.from("clinic_settings").upsert({ key, value, updated_at: new Date().toISOString() });
    } catch (e) {
      console.error(`Failed to push ${key} to cloud:`, e);
    }
  };

  const resetMedicineForm = () => {
    setEditingMedIndex(null);
    setMedName("");
    setMedType(formularyDropdowns.types[0] || "Tablet");
    setMedDosage("");
    setMedFreq(formularyDropdowns.frequencies[0] || "1-0-1");
    setMedDuration(formularyDropdowns.durations[1] || "5 days");
    setMedTiming(formularyDropdowns.timings[0] || "After Food");
    setMedSpecificInstructions("");
    setMedTherapeuticCategory("");
    setMedIndications("");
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
      indications: medIndications.trim(),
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
    setMedTherapeuticCategory(m.therapeuticCategory || "");
    setMedIndications(m.indications || "");
    setMedCustomFields({ ...(m.customFields || {}) });
    medFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleDeleteMedicine = async (idx: number) => {
    if (!confirm(`Delete "${medicines[idx]?.name}" from Drug Formulary?`)) return;
    const updated = medicines.filter((_, i) => i !== idx);
    if (editingMedIndex === idx) resetMedicineForm();
    await saveMedicinesToStoreAndCloud(updated);
  };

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

      {/* 2. TAB NAVIGATOR */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab("medicines")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "medicines"
              ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Pill className="size-3.5" />
          <span>Drug Formulary ({medicines.length})</span>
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
        <button
          onClick={() => setActiveTab("whatsappTemplates")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "whatsappTemplates"
              ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <WhatsAppIcon className="size-3.5" />
          <span>WhatsApp Templates ({Object.keys(whatsappTemplates).length})</span>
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
          <span>Procedures & Costs ({procedures.length})</span>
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
          <span>Tooth Conditions ({conditions.length})</span>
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
          <span>Medical History ({medicalConditions.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("security")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold transition-all cursor-pointer text-xs ${
            activeTab === "security"
              ? "bg-gradient-to-r from-slate-800 to-slate-950 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Lock className="size-3.5" />
          <span>Security & Access</span>
        </button>
      </div>

      {/* 3. DRUG FORMULARY WITH CLINICAL CATEGORIES & DENTAL INDICATIONS */}
      {activeTab === "medicines" && (
        <div className="space-y-5" ref={medFormRef}>
          {/* Custom Column Builder Header */}
          <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50/60 to-indigo-50/30 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-extrabold text-xs text-blue-950 flex items-center gap-1.5 uppercase tracking-wider">
                <Columns className="size-3.5 text-blue-600" />
                Drug Formulary Custom Columns ({formularyColumns.length})
              </h4>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Add, rename, or delete clinical reference columns. Columns marked &quot;Show in Rx Reference&quot; appear inside the Rx builder but are <strong className="text-slate-700">never printed</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsColumnModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-bold text-white shadow-2xs cursor-pointer shrink-0"
            >
              <Columns className="size-3.5" />
              + Add / Edit Columns
            </button>
          </div>

          {/* Add / Edit Form Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3.5 gap-2">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Pill className="size-4 text-blue-600" />
                {editingMedIndex !== null
                  ? `Editing Medication: ${medicines[editingMedIndex]?.name}`
                  : "Add New Medicine to Drug Formulary"}
              </h3>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Options:</span>
                {(["types", "frequencies", "durations", "timings"] as const).map((key, i) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveDropdownManager(activeDropdownManager === key ? null : key)}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-bold border transition cursor-pointer shadow-2xs ${
                      activeDropdownManager === key
                        ? "bg-indigo-600 text-white border-indigo-700"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                    }`}
                  >
                    {i === 0 ? "1. Types" : i === 1 ? "2. Frequency" : i === 2 ? "3A. Duration" : "3B. Timing"}
                  </button>
                ))}
                {editingMedIndex !== null && (
                  <button
                    type="button"
                    onClick={resetMedicineForm}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1 text-xs font-bold text-slate-500 hover:bg-slate-50 cursor-pointer ml-2"
                  >
                    <X className="size-3.5" />
                    Cancel Edit
                  </button>
                )}
              </div>
            </div>

            {/* Top Row: Name, Type, Strength, Freq */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Medicine Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Augmentin 625mg, Sensodent-K..."
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-blue-600 shadow-2xs text-slate-900"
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
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Strength / Dosage
                </label>
                <input
                  type="text"
                  placeholder="e.g. 625 mg, 5% w/w, 10 ml"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs"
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
                </select>
              </div>
            </div>

            {/* Second Row: Therapeutic Purpose & Clinical Indications (Never Printed on Patient Rx) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-100">
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-indigo-900 mb-1 flex items-center gap-1.5">
                  <Tag className="size-3 text-indigo-600" />
                  Therapeutic Category / Purpose (e.g. Desensitizing Toothpaste, Gum Astringent)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Desensitizing Toothpaste, Gum Astringent, Antibiotic, Analgesic..."
                  value={medTherapeuticCategory}
                  onChange={(e) => setMedTherapeuticCategory(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-600 shadow-2xs text-indigo-950 placeholder:text-slate-400"
                />
                <span className="text-[9px] text-indigo-500 font-medium mt-0.5 block">
                  * Internal Clinical Reference only — Never printed on actual patient Rx.
                </span>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-indigo-900 mb-1 flex items-center gap-1.5">
                  <Activity className="size-3 text-indigo-600" />
                  Clinical Indications / Dental Issues (Searchable keywords)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sensitivity to cold, Bleeding gums, Pulpitis, Cervical abrasion..."
                  value={medIndications}
                  onChange={(e) => setMedIndications(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-600 shadow-2xs text-indigo-950 placeholder:text-slate-400"
                />
                <span className="text-[9px] text-indigo-500 font-medium mt-0.5 block">
                  * Searchable during consultation — Never printed on actual patient Rx.
                </span>
              </div>
            </div>

            {/* Third Row: Duration, Timing & Specific Instructions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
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
                  </select>
                  <select
                    value={medTiming}
                    onChange={(e) => setMedTiming(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold outline-none focus:border-blue-600 shadow-2xs"
                  >
                    {formularyDropdowns.timings.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Specific Instructions
                </label>
                <input
                  type="text"
                  placeholder="e.g. Dissolve in half glass of warm water, Massage over bleeding gums..."
                  value={medSpecificInstructions}
                  onChange={(e) => setMedSpecificInstructions(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium text-slate-900"
                />
              </div>
            </div>

            {/* Dynamic Custom Columns (Drug Interactions, Weight Dosing, etc.) */}
            {formularyColumns.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2 border-t border-slate-100">
                {formularyColumns.map((col) => (
                  <div key={col.id}>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      {col.label}
                    </label>
                    <input
                      type="text"
                      placeholder={`Enter ${col.label}...`}
                      value={medCustomFields[col.id] || ""}
                      onChange={(e) => setMedCustomFields({ ...medCustomFields, [col.id]: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 shadow-2xs font-medium text-slate-900"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleSaveMedicine}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Save className="size-3.5" />
                {editingMedIndex !== null ? "Update Medication Details" : "+ Save Medicine to Formulary"}
              </button>
            </div>
          </div>

          {/* Search Bar Across Names, Categories & Indications */}
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
            <Search className="size-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Dental Issue (e.g. 'sensitivity', 'bleeding'), Category (e.g. 'astringent'), or Medicine Name..."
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

          {/* Master Formulary Ledger Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3.5 w-12">#</th>
                    <th className="px-4 py-3.5 min-w-[200px]">Medicine Name & Type (A–Z)</th>
                    <th className="px-4 py-3.5 min-w-[220px]">Therapeutic Purpose & Dental Indications</th>
                    <th className="px-4 py-3.5">Dosage</th>
                    <th className="px-4 py-3.5">Freq / Duration</th>
                    <th className="px-4 py-3.5 min-w-[180px]">Timing & Specific Instructions</th>
                    {formularyColumns.map((col) => (
                      <th key={col.id} className="px-4 py-3.5 min-w-[150px]">{col.label}</th>
                    ))}
                    <th className="px-5 py-3.5 w-24 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {medicines.map((m, idx) => {
                    const searchTarget = `${m.name} ${m.therapeuticCategory || ""} ${m.indications || ""} ${m.dosage} ${m.specificInstructions || ""}`.toLowerCase();
                    if (medSearch.trim() && !searchTarget.includes(medSearch.trim().toLowerCase())) {
                      return null;
                    }
                    const isEditing = editingMedIndex === idx;

                    return (
                      <tr key={m.id || idx} className={`hover:bg-slate-50/80 transition-colors ${isEditing ? "bg-amber-50/60" : ""}`}>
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
                          {m.therapeuticCategory && (
                            <span className="inline-block font-extrabold text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-2 py-0.5 mb-1">
                              {m.therapeuticCategory}
                            </span>
                          )}
                          {m.indications ? (
                            <div className="text-[11px] text-slate-600 font-medium leading-tight">
                              {m.indications}
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">No indications tagged</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-mono tabular-nums font-bold text-slate-900">{m.dosage || m.strength}</span>
                        </td>
                        <td className="px-4 py-3.5 font-mono">
                          <div className="text-blue-700 font-bold">{m.freq || m.frequency}</div>
                          <div className="text-[11px] text-slate-400">{m.duration}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-bold text-slate-800 block text-[11px]">{m.timing}</span>
                          <span className="text-[11px] text-slate-500 block mt-0.5">
                            {m.specificInstructions || m.instructions || "—"}
                          </span>
                        </td>
                        {formularyColumns.map((col) => (
                          <td key={col.id} className="px-4 py-3.5 text-slate-600 text-[11px]">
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

      {/* 4. DENTAL LABS & SHADES TAB */}
      {activeTab === "dentalLabs" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Truck className="size-4 text-indigo-600" />
              Dental Laboratory Partners ({dentalLabs.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Lab Name *"
              value={newLabName}
              onChange={(e) => setNewLabName(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
            <input
              type="text"
              placeholder="Contact Person"
              value={newLabContact}
              onChange={(e) => setNewLabContact(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Phone Number"
              value={newLabPhone}
              onChange={(e) => setNewLabPhone(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newLabName.trim()) return;
                const updated = [...dentalLabs, { id: `lab_${Date.now()}`, name: newLabName.trim(), contactPerson: newLabContact, phone: newLabPhone, turnaroundDays: newLabDays }];
                setDentalLabs(updated);
                localStorage.setItem(DENTAL_LABS_MASTER_KEY, JSON.stringify(updated));
                await syncSettingToCloud("dental_labs", updated);
                setNewLabName(""); setNewLabContact(""); setNewLabPhone("");
              }}
              className="bg-indigo-600 text-white rounded-xl px-4 py-2 font-bold hover:bg-indigo-700 cursor-pointer text-xs"
            >
              + Add Dental Lab
            </button>
          </div>
          <div className="border border-slate-100 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 text-[10px] uppercase font-bold">
                <tr>
                  <th className="p-3">Lab Name</th>
                  <th className="p-3">Contact Person</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dentalLabs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-900">{l.name}</td>
                    <td className="p-3 text-slate-600">{l.contactPerson || "—"}</td>
                    <td className="p-3 font-mono text-slate-600">{l.phone || "—"}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = dentalLabs.filter((item) => item.id !== l.id);
                          setDentalLabs(updated);
                          localStorage.setItem(DENTAL_LABS_MASTER_KEY, JSON.stringify(updated));
                          await syncSettingToCloud("dental_labs", updated);
                        }}
                        className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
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
      )}

      {/* 5. DENTAL IMPLANT LIBRARY TAB */}
      {activeTab === "implantLibrary" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Wrench className="size-4 text-sky-600" />
              Dental Implant Systems Master ({implantSystems.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Company Name (e.g. Bredent, Osstem) *"
              value={impCompany}
              onChange={(e) => setImpCompany(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
            <input
              type="text"
              placeholder="System (e.g. blueSKY, copaSKY) *"
              value={impSystem}
              onChange={(e) => setImpSystem(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
            <input
              type="text"
              placeholder="Sizes (e.g. Ø 3.5, 4.0, 4.5)"
              value={impSizes}
              onChange={(e) => setImpSizes(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                if (!impCompany.trim() || !impSystem.trim()) return;
                const newSys: ImplantSystemMasterItem = {
                  id: `imp_${Date.now()}`,
                  companyName: impCompany.trim(),
                  implantSystem: impSystem.trim(),
                  sizes: impSizes.trim(),
                  abutmentTypes: impAbutments.trim(),
                };
                const updated = [...implantSystems, newSys];
                setImplantSystems(updated);
                localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(updated));
                await syncSettingToCloud("implant_library", updated);
                setImpCompany(""); setImpSystem(""); setImpSizes(""); setImpAbutments("");
              }}
              className="bg-sky-600 text-white rounded-xl px-5 py-2 font-bold hover:bg-sky-700 cursor-pointer text-xs"
            >
              + Save Implant System
            </button>
          </div>
          <div className="border border-slate-100 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 text-[10px] uppercase font-bold">
                <tr>
                  <th className="p-3">Company</th>
                  <th className="p-3">System Name</th>
                  <th className="p-3">Sizes</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {implantSystems.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-900">{s.companyName}</td>
                    <td className="p-3 font-semibold text-sky-800">{s.implantSystem}</td>
                    <td className="p-3 font-mono text-slate-600">{s.sizes || "—"}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = implantSystems.filter((item) => item.id !== s.id);
                          setImplantSystems(updated);
                          localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(updated));
                          await syncSettingToCloud("implant_library", updated);
                        }}
                        className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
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
      )}

      {/* 6. LETTERHEAD & PRINT HEADER TAB */}
      {activeTab === "letterhead" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Printer className="size-4 text-blue-600" />
              Two-Doctor Clinical Letterhead Configuration
            </h3>
            {letterheadSaved && (
              <span className="text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md text-xs font-bold border border-emerald-200">
                ✓ Saved & Synced
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Clinic Name</label>
              <input
                type="text"
                value={letterhead.clinicName}
                onChange={(e) => setLetterhead({ ...letterhead, clinicName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 p-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tagline</label>
              <input
                type="text"
                value={letterhead.tagline}
                onChange={(e) => setLetterhead({ ...letterhead, tagline: e.target.value })}
                className="w-full rounded-xl border border-slate-200 p-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Doctor 1 (Name & Deg)</label>
              <input
                type="text"
                value={letterhead.doctor1Name}
                onChange={(e) => setLetterhead({ ...letterhead, doctor1Name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 p-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Doctor 2 (Name & Deg)</label>
              <input
                type="text"
                value={letterhead.doctor2Name}
                onChange={(e) => setLetterhead({ ...letterhead, doctor2Name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 p-2 text-xs font-bold"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={async () => {
                setClinicLetterheadConfig(letterhead);
                await syncSettingToCloud("letterhead", letterhead);
                setLetterheadSaved(true);
                setTimeout(() => setLetterheadSaved(false), 2000);
              }}
              className="bg-blue-600 text-white rounded-xl px-5 py-2 font-bold hover:bg-blue-700 cursor-pointer text-xs"
            >
              Save Letterhead
            </button>
          </div>
          <div className="p-4 border rounded-2xl bg-slate-50/50 mt-4">
            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-2">Live Letterhead Preview</span>
            <ClinicLetterhead />
          </div>
        </div>
      )}

      {/* 7. WHATSAPP TEMPLATES STUDIO TAB */}
      {activeTab === "whatsappTemplates" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <WhatsAppIcon className="size-4" />
              Dynamic WhatsApp Message Templates Studio ({Object.keys(whatsappTemplates).length})
            </h3>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(["All", "Registration", "Appointment", "Post-Op", "Billing"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setWaCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                  waCategoryFilter === cat ? "bg-emerald-600 text-white border-emerald-700" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1.5 max-h-96 overflow-y-auto border border-slate-100 p-2 rounded-xl">
              {Object.values(whatsappTemplates)
                .filter((t) => waCategoryFilter === "All" || t.category === waCategoryFilter)
                .map((tmpl) => (
                  <div
                    key={tmpl.key}
                    onClick={() => setEditingWaKey(tmpl.key)}
                    className={`p-2.5 rounded-xl border cursor-pointer transition ${
                      editingWaKey === tmpl.key ? "bg-emerald-50/80 border-emerald-300" : "bg-white border-slate-100 hover:bg-slate-50"
                    }`}
                  >
                    <div className="font-bold text-slate-900 text-xs">{tmpl.title}</div>
                    <span className="text-[9px] font-bold uppercase bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded mt-1 inline-block">
                      {tmpl.category}
                    </span>
                  </div>
                ))}
            </div>
            {editingWaKey && whatsappTemplates[editingWaKey] && (
              <div className="md:col-span-2 space-y-2 border border-slate-100 p-3 rounded-xl bg-slate-50/40">
                <span className="font-extrabold text-xs text-slate-900 block">
                  Editing: {whatsappTemplates[editingWaKey].title}
                </span>
                <textarea
                  rows={10}
                  value={whatsappTemplates[editingWaKey].template}
                  onChange={(e) => {
                    const updated = {
                      ...whatsappTemplates,
                      [editingWaKey]: { ...whatsappTemplates[editingWaKey], template: e.target.value }
                    };
                    setWhatsappTemplates(updated);
                  }}
                  className="w-full font-mono text-xs p-3 rounded-xl border border-slate-200 bg-white outline-none focus:border-emerald-600 resize-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertWhatsAppTemplatesToCloud(whatsappTemplates);
                      alert("Template successfully saved and synced to cloud!");
                    }}
                    className="bg-emerald-600 text-white rounded-xl px-4 py-2 font-bold hover:bg-emerald-700 cursor-pointer text-xs"
                  >
                    Save Template
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 8. PROCEDURES TAB */}
      {activeTab === "procedures" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <DollarSign className="size-4 text-blue-600" />
              Procedures & Standard Pricing ({procedures.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Procedure Name *"
              value={newProcName}
              onChange={(e) => setNewProcName(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
            <input
              type="number"
              placeholder="Default Cost (₹)"
              value={newProcCost}
              onChange={(e) => setNewProcCost(Number(e.target.value) || 0)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono font-bold"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newProcName.trim()) return;
                const updated = sortProceduresAlphabetically([...procedures, { name: newProcName.trim(), defaultCost: newProcCost, cost: newProcCost }]);
                setProcedures(updated);
                localStorage.setItem(PROCEDURES_KEY, JSON.stringify(updated));
                await syncSettingToCloud("procedures", updated);
                setNewProcName(""); setNewProcCost(1000);
              }}
              className="bg-blue-600 text-white rounded-xl px-4 py-2 font-bold hover:bg-blue-700 cursor-pointer text-xs"
            >
              + Add Procedure
            </button>
          </div>
          <div className="border border-slate-100 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 text-[10px] uppercase font-bold">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">Procedure Name</th>
                  <th className="p-3">Cost (₹)</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {procedures.map((p, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-3 text-slate-400 font-mono">{idx + 1}</td>
                    <td className="p-3 font-bold text-slate-900">{p.name}</td>
                    <td className="p-3 font-mono font-bold text-emerald-700">₹{p.cost}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = procedures.filter((_, i) => i !== idx);
                          setProcedures(updated);
                          localStorage.setItem(PROCEDURES_KEY, JSON.stringify(updated));
                          await syncSettingToCloud("procedures", updated);
                        }}
                        className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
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
      )}

      {/* 9. TOOTH CONDITIONS TAB */}
      {activeTab === "conditions" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Activity className="size-4 text-blue-600" />
              Tooth Conditions & Findings Master ({conditions.length})
            </h3>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. Enamel Hypoplasia, Abfraction..."
              value={newCondition}
              onChange={(e) => setNewCondition(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newCondition.trim()) return;
                const updated = [...conditions, newCondition.trim()];
                setConditions(updated);
                localStorage.setItem(CONDITIONS_KEY, JSON.stringify(updated));
                await syncSettingToCloud("tooth_conditions", updated);
                setNewCondition("");
              }}
              className="bg-blue-600 text-white rounded-xl px-4 py-2 font-bold hover:bg-blue-700 cursor-pointer text-xs"
            >
              + Add Condition
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            {conditions.map((c, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-800 font-semibold text-xs">
                {c}
                <X
                  className="size-3 cursor-pointer text-slate-400 hover:text-rose-600"
                  onClick={async () => {
                    const updated = conditions.filter((_, idx) => idx !== i);
                    setConditions(updated);
                    localStorage.setItem(CONDITIONS_KEY, JSON.stringify(updated));
                    await syncSettingToCloud("tooth_conditions", updated);
                  }}
                />
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 10. MEDICAL HISTORY TAB */}
      {activeTab === "medical" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <HeartPulse className="size-4 text-rose-600" />
              Medical History & Systemic Conditions ({medicalConditions.length})
            </h3>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. Cardiac Pacemaker, Renal Dialysis..."
              value={newMedical}
              onChange={(e) => setNewMedical(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newMedical.trim()) return;
                const updated = [...medicalConditions, newMedical.trim()];
                setMedicalConditions(updated);
                localStorage.setItem(MEDICAL_KEY, JSON.stringify(updated));
                await syncSettingToCloud("medical_history", updated);
                setNewMedical("");
              }}
              className="bg-rose-600 text-white rounded-xl px-4 py-2 font-bold hover:bg-rose-700 cursor-pointer text-xs"
            >
              + Add Medical Flag
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            {medicalConditions.map((m, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold text-xs">
                {m}
                <X
                  className="size-3 cursor-pointer text-rose-400 hover:text-rose-700"
                  onClick={async () => {
                    const updated = medicalConditions.filter((_, idx) => idx !== i);
                    setMedicalConditions(updated);
                    localStorage.setItem(MEDICAL_KEY, JSON.stringify(updated));
                    await syncSettingToCloud("medical_history", updated);
                  }}
                />
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 11. SECURITY & ACCESS PASSCODES TAB */}
      {activeTab === "security" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4 max-w-xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Lock className="size-4 text-slate-800" />
              Security Passcodes & Role Access
            </h3>
            {securitySuccessMsg && (
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px] font-bold">
                {securitySuccessMsg}
              </span>
            )}
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Owner Dentist Passcode (Deletions & Overrides)
              </label>
              <input
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2 text-xs font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Staff / Receptionist Quick PIN
              </label>
              <input
                type="password"
                value={staffPin}
                onChange={(e) => setStaffPin(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2 text-xs font-mono font-bold"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={async () => {
                localStorage.setItem(ADMIN_PASSWORD_KEY, adminPass);
                localStorage.setItem(STAFF_PIN_KEY, staffPin);
                await syncSettingToCloud("admin_password", adminPass);
                await syncSettingToCloud("staff_pin", staffPin);
                setSecuritySuccessMsg("✓ Passcodes updated successfully!");
                setTimeout(() => setSecuritySuccessMsg(""), 2500);
              }}
              className="bg-slate-900 text-white rounded-xl px-5 py-2 font-bold hover:bg-black cursor-pointer text-xs"
            >
              Update Security PINs
            </button>
          </div>
        </div>
      )}
    </div>
  );
}