import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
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
  syncEpisodesFromCloud
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  component: PrescriptionsPage,
});

function getSameDayPrescriptionIdFallback(records: PrescriptionRecord[], patientId: string): string | null {
  if (!patientId) return null;
  const todayStr = new Date().toLocaleDateString("en-IN");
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
const PRESCRIPTION_KITS: { id: string; name: string; items: PrescriptionItem[] }[] = [
  {
    id: "kit_extraction",
    name: "Extraction / Surgery",
    items: [
      { medicineName: "Augmentin (Amoxicillin + Clavulanate)", type: "Tablet" as any, dosage: "625 mg", frequency: "1-0-1", duration: "5 days", instructions: "After Food, Complete full antibiotic course" },
      { medicineName: "Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)", type: "Tablet" as any, dosage: "100mg + 325mg + 15mg", frequency: "1-0-1", duration: "5 days", instructions: "After Food" },
      { medicineName: "Omee (Omeprazole)", type: "Capsule" as any, dosage: "20 mg", frequency: "1-0-0", duration: "5 days", instructions: "Before Food, Take 30 mins before morning meal" },
      { medicineName: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash" as any, dosage: "10 ml", frequency: "1-0-1", duration: "7 days", instructions: "After Food, Start 24hrs after extraction. Do not spit vigorously." }
    ]
  },
  {
    id: "kit_pulpitis",
    name: "Acute Pulpitis / Severe Pain",
    items: [
      { medicineName: "Amoxicillin", type: "Capsule" as any, dosage: "500 mg", frequency: "1-1-1", duration: "5 days", instructions: "After Food, Swallow whole with water" },
      { medicineName: "Combiflam (Ibuprofen + Paracetamol)", type: "Tablet" as any, dosage: "400mg + 325mg", frequency: "1-0-1", duration: "3 days", instructions: "After Food" },
      { medicineName: "Pan-D (Pantoprazole + Domperidone)", type: "Capsule" as any, dosage: "40 mg", frequency: "1-0-0", duration: "5 days", instructions: "Before Food, Take 30 mins before breakfast" }
    ]
  },
  {
    id: "kit_perio",
    name: "Gingivitis / Perio",
    items: [
      { medicineName: "Metronidazole (Flagyl)", type: "Tablet" as any, dosage: "400 mg", frequency: "1-1-1", duration: "5 days", instructions: "After Food, Avoid alcohol completely" },
      { medicineName: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash" as any, dosage: "10 ml", frequency: "1-0-1", duration: "14 days", instructions: "After Food, Rinse undiluted for 1 min twice daily" },
      { medicineName: "Hexigel (Chlorhexidine Gluconate)", type: "Gel" as any, dosage: "1%", frequency: "1-0-1", duration: "14 days", instructions: "After Food, Apply topically over gums after brushing" }
    ]
  },
  {
    id: "kit_pedo",
    name: "Pediatric (Child) Infection",
    items: [
      { medicineName: "Clavam Forte Dry Syrup", type: "Syrup" as any, dosage: "400mg/5ml", frequency: "1-1-1", duration: "5 days", instructions: "After Food, Shake well before use" },
      { medicineName: "Meftagesic DS", type: "Syrup" as any, dosage: "100mg/5ml", frequency: "1-1-1", duration: "3 days", instructions: "After Food, SOS for pain or fever" }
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

// Synchronized Master Library to mirror master-entries.tsx
const DEFAULT_MASTER_MEDICINES: MedicineMasterItem[] = [
  { id: "m1", name: "Velclav 625", type: "Tablet", dosage: "625 mg", strength: "Amoxicillin 500 mg + Clavulanic Acid 125 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food at the start of a meal to minimize gastrointestinal upset.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component, divided doses)", maximumDose: "90 mg/kg/day (Amoxicillin component); Max adult: 2,000 mg/day", drugInteractions: "Oral anticoagulants, oral contraceptives, allopurinol", customFields: { sideEffects: "Diarrhea, nausea, skin rash, candidiasis" } },
  { id: "m2", name: "Clavam 625", type: "Tablet", dosage: "625 mg", strength: "Amoxicillin 500 mg + Clavulanic Acid 125 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food at the start of a meal to minimize gastrointestinal upset.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component, divided doses)", maximumDose: "90 mg/kg/day (Amoxicillin component); Max adult: 2,000 mg/day", drugInteractions: "Oral anticoagulants, oral contraceptives, allopurinol", customFields: { sideEffects: "Diarrhea, nausea, skin rash, candidiasis" } },
  { id: "m3", name: "Clavam XR", type: "Tablet", dosage: "1062.5 mg", strength: "Amoxicillin 1000 mg + Clavulanic Acid 62.5 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Swallow whole; do not chew, crush, or divide extended-release tablets.", therapeuticCategory: "Antibiotic", baseDosePerKg: "Not recommended for pediatric patients (< 18 years)", maximumDose: "Max adult: 2,000 mg of amoxicillin component per day", drugInteractions: "Oral anticoagulants, probenecid", customFields: { sideEffects: "Diarrhea, abdominal discomfort, vaginitis" } },
  { id: "m4", name: "Clavam 1G", type: "Tablet", dosage: "1000 mg", strength: "Amoxicillin 875 mg + Clavulanic Acid 125 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food to reduce GI irritation; complete full course.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component)", maximumDose: "90 mg/kg/day (Amoxicillin component); Max adult: 2,000 mg/day", drugInteractions: "Oral anticoagulants, oral contraceptives", customFields: { sideEffects: "Diarrhea, nausea, skin rash, candidiasis" } },
  { id: "m5", name: "Clavam Forte DT", type: "Tablet", dosage: "457 mg", strength: "Amoxicillin 400 mg + Clavulanic Acid 57 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Disperse completely in a teaspoon of water before administration.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component)", maximumDose: "90 mg/kg/day (Amoxicillin component)", drugInteractions: "Anticoagulants, oral contraceptives", customFields: { sideEffects: "Nausea, loose stools, hypersensitivity rash" } },
  { id: "m6", name: "Clavam 375", type: "Tablet", dosage: "375 mg", strength: "Amoxicillin 250 mg + Clavulanic Acid 125 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food at the start of a meal.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component)", maximumDose: "90 mg/kg/day (Amoxicillin component); Max adult: 2,000 mg/day", drugInteractions: "Oral anticoagulants, oral contraceptives", customFields: { sideEffects: "Diarrhea, nausea, skin rash" } },
  { id: "m7", name: "Clavam DT", type: "Tablet", dosage: "228.5 mg", strength: "Amoxicillin 200 mg + Clavulanic Acid 28.5 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Disperse completely in a teaspoon of water before administration.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component)", maximumDose: "90 mg/kg/day (Amoxicillin component)", drugInteractions: "Anticoagulants, oral contraceptives", customFields: { sideEffects: "Nausea, loose stools, hypersensitivity rash" } },
  { id: "m8", name: "Amoxclav KT-DT", type: "Tablet", dosage: "Standard", strength: "Amoxicillin + Clavulanic Acid + Ketorolac", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take strictly after food to mitigate gastric irritation from the NSAID component.", therapeuticCategory: "Antibiotic + Analgesic", baseDosePerKg: "Based on antibiotic component (25-45 mg/kg/day)", maximumDose: "Max adult limits set by NSAID and antibiotic components", drugInteractions: "Other NSAIDs, anticoagulants, ACE inhibitors", customFields: { sideEffects: "Gastric irritation, nausea, dizziness, diarrhea" } },
  { id: "m9", name: "Chymorol Forte", type: "Tablet", dosage: "Standard", strength: "Trypsin-Chymotrypsin (50,000 AU)", freq: "1-1-1", duration: "5 days", timing: "Before Food", specificInstructions: "Take on an empty stomach (at least 30 minutes before meals) for optimal enzyme absorption.", therapeuticCategory: "Proteolytic Anti-inflammatory Enzyme", baseDosePerKg: "Not typically used in small children", maximumDose: "Max adult: 3 to 4 tablets daily", drugInteractions: "Anticoagulants (may enhance bleeding tendencies)", customFields: { sideEffects: "Mild gastrointestinal upset, rare allergic manifestations" } },
  { id: "m10", name: "Chymoral Plus", type: "Tablet", dosage: "Standard", strength: "Trypsin-Chymotrypsin + Diclofenac Potassium", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or after food to prevent gastric upset.", therapeuticCategory: "Analgesic / Anti-inflammatory", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult limits set by NSAID component", drugInteractions: "Anticoagulants, other NSAIDs", customFields: { sideEffects: "Gastric discomfort, nausea, dizziness" } },
  { id: "m11", name: "Chymoral-AP", type: "Tablet", dosage: "Standard", strength: "Trypsin-Chymotrypsin + Aceclofenac + Paracetamol", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food. Swallow whole, do not crush.", therapeuticCategory: "Analgesic / Anti-inflammatory", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult limits set by components", drugInteractions: "Anticoagulants, other NSAIDs", customFields: { sideEffects: "Gastric irritation, nausea, allergic reactions" } },
  { id: "m12", name: "Tolyb", type: "Tablet", dosage: "150 mg", strength: "Tolperisone Hydrochloride 150 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take after meals to reduce potential hypotensive effects.", therapeuticCategory: "Skeletal Muscle Relaxant", baseDosePerKg: "Not recommended for routine pediatric use", maximumDose: "Max adult: 450 mg/day", drugInteractions: "Other muscle relaxants, antihypertensives", customFields: { sideEffects: "Weakness, muscle hypotonia, hypotension, dizziness" } },
  { id: "m13", name: "Cefixzime 200", type: "Tablet", dosage: "200 mg", strength: "Cefixime 200 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Complete full course even if initial symptoms improve.", therapeuticCategory: "Antibiotic", baseDosePerKg: "8 mg/kg/day single dose or divided in two", maximumDose: "12 mg/kg/day; Max adult: 400 mg/day", drugInteractions: "Anticoagulants, carbamazepine", customFields: { sideEffects: "Diarrhea, abdominal pain, dyspepsia, nausea" } },
  { id: "m14", name: "Cefig 200 CV", type: "Tablet", dosage: "325 mg", strength: "Cefixime 200 mg + Clavulanic Acid 125 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food to enhance absorption and reduce GI side effects.", therapeuticCategory: "Antibiotic", baseDosePerKg: "8 mg/kg/day (Cefixime component)", maximumDose: "Max adult: 400 mg Cefixime daily", drugInteractions: "Anticoagulants, carbamazepine", customFields: { sideEffects: "Diarrhea, nausea, abdominal discomfort" } },
  { id: "m15", name: "Gum-P", type: "Paint", dosage: "Apply 2-3 times/day", strength: "Chlorhexidine Gluconate + Metronidazole", freq: "1-1-1", duration: "7 days", timing: "Anytime", specificInstructions: "Massage into spongy or bleeding gums; spit out excess and do not rinse immediately.", therapeuticCategory: "Antimicrobial / Anti-inflammatory", baseDosePerKg: "Topical application", maximumDose: "Local use only", drugInteractions: "Local interactions minimal", customFields: { sideEffects: "Temporary staining of teeth, mild local irritation" } },
  { id: "m16", name: "Stolin", type: "Paint", dosage: "Apply 2-3 times/day", strength: "Tannic Acid + Iodine formulation", freq: "1-1-1", duration: "7 days", timing: "Anytime", specificInstructions: "Massage into bleeding or spongy gums; spit out excess and do not rinse immediately.", therapeuticCategory: "Astringent / Antiseptic", baseDosePerKg: "Topical application", maximumDose: "Local use only", drugInteractions: "Iodine sensitivity considerations", customFields: { sideEffects: "Temporary staining of teeth, mild local irritation" } },
  { id: "m17", name: "Grab 20", type: "Tablet", dosage: "20 mg", strength: "Pantoprazole 20 mg", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Take 30–60 minutes before breakfast for optimal acid suppression.", therapeuticCategory: "Proton Pump Inhibitor (PPI)", baseDosePerKg: "1 mg/kg/day (older children/adolescents if indicated)", maximumDose: "Max adult: 40 mg to 80 mg/day", drugInteractions: "Ketoconazole, warfarin, methotrexate", customFields: { sideEffects: "Headache, diarrhea, flatulence, abdominal pain" } },
  { id: "m18", name: "Pan 20", type: "Tablet", dosage: "20 mg", strength: "Pantoprazole 20 mg", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Take 30–60 minutes before breakfast for optimal acid suppression.", therapeuticCategory: "Proton Pump Inhibitor (PPI)", baseDosePerKg: "1 mg/kg/day (older children/adolescents if indicated)", maximumDose: "Max adult: 40 mg to 80 mg/day", drugInteractions: "Ketoconazole, warfarin, methotrexate", customFields: { sideEffects: "Headache, diarrhea, flatulence, abdominal pain" } },
  { id: "m19", name: "Pan 40", type: "Tablet", dosage: "40 mg", strength: "Pantoprazole 40 mg", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Take 30–60 minutes before breakfast for optimal acid suppression.", therapeuticCategory: "Proton Pump Inhibitor (PPI)", baseDosePerKg: "1 mg/kg/day (older children/adolescents if indicated)", maximumDose: "Max adult: 40 mg to 80 mg/day", drugInteractions: "Ketoconazole, warfarin, methotrexate", customFields: { sideEffects: "Headache, diarrhea, flatulence, abdominal pain" } },
  { id: "m20", name: "Pan-D", type: "Capsule", dosage: "40mg + 30mg", strength: "Pantoprazole 40 mg + Domperidone 30 mg", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Swallow whole; take prior to the first meal of the day.", therapeuticCategory: "PPI + Prokinetic", baseDosePerKg: "Not standard for young pediatric patients", maximumDose: "Max adult: 1 capsule daily", drugInteractions: "Ketoconazole, erythromycin, QT-prolonging drugs", customFields: { sideEffects: "Dry mouth, headache, diarrhea, hyperprolactinemia" } },
  { id: "m21", name: "Grazole DSR", type: "Capsule", dosage: "40mg + 30mg", strength: "Pantoprazole 40 mg + Domperidone 30 mg (Sustained Release)", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Swallow whole; take prior to the first meal of the day.", therapeuticCategory: "PPI + Prokinetic", baseDosePerKg: "Not standard for young pediatric patients", maximumDose: "Max adult: 1 capsule daily", drugInteractions: "Ketoconazole, erythromycin, QT-prolonging drugs", customFields: { sideEffects: "Dry mouth, headache, diarrhea, hyperprolactinemia" } },
  { id: "m22", name: "Zerodol-PG 200/75 SR", type: "Tablet", dosage: "275 mg", strength: "Aceclofenac 200 mg + Pregabalin 75 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Used for dental neuropathic pain; follow precise dosing intervals.", therapeuticCategory: "Analgesic / Neuropathic Pain Agent", baseDosePerKg: "Not indicated for pediatric practice", maximumDose: "Max adult: 1 tablet daily (SR formulation)", drugInteractions: "Opioids, CNS depressants, ACE inhibitors", customFields: { sideEffects: "Dizziness, somnolence, peripheral edema, dry mouth" } },
  { id: "m23", name: "Zerodol TC", type: "Tablet", dosage: "Standard", strength: "Aceclofenac 100 mg + Paracetamol 325 mg + Trypsin-Chymotrypsin 150,000 AU", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Swallow whole with water; avoid breaking or crushing.", therapeuticCategory: "Analgesic / Anti-inflammatory / Enzyme", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg aceclofenac daily limit", drugInteractions: "Anticoagulants, other NSAIDs", customFields: { sideEffects: "Gastric discomfort, allergic reactions, nausea" } },
  { id: "m24", name: "Zerodol-MR", type: "Tablet", dosage: "Standard", strength: "Aceclofenac 100 mg + Paracetamol 325 mg + Chlorzoxazone 250 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "May cause drowsiness; avoid driving or operating heavy machinery.", therapeuticCategory: "Analgesic / Skeletal Muscle Relaxant", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 3 tablets daily", drugInteractions: "CNS depressants, alcohol, sedatives", customFields: { sideEffects: "Drowsiness, dizziness, nausea, lightheadedness" } },
  { id: "m25", name: "Zerodol-SP", type: "Tablet", dosage: "Standard", strength: "Aceclofenac 100 mg + Paracetamol 325 mg + Serratiopeptidase 15 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or immediately after food to prevent gastric mucosal damage.", therapeuticCategory: "Analgesic / NSAID / Anti-inflammatory", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg aceclofenac daily", drugInteractions: "Anticoagulants, antihypertensives, other NSAIDs", customFields: { sideEffects: "Gastric ulceration, heartburn, nausea, dizziness" } },
  { id: "m26", name: "Zerodol-S", type: "Tablet", dosage: "115 mg", strength: "Aceclofenac 100 mg + Serratiopeptidase 15 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or immediately after food to prevent gastric mucosal damage.", therapeuticCategory: "Analgesic / NSAID / Anti-inflammatory", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg aceclofenac daily", drugInteractions: "Anticoagulants, antihypertensives, other NSAIDs", customFields: { sideEffects: "Gastric ulceration, heartburn, nausea, dizziness" } },
  { id: "m27", name: "Zerodol-P", type: "Tablet", dosage: "425 mg", strength: "Aceclofenac 100 mg + Paracetamol 325 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or immediately after food to prevent gastric mucosal damage.", therapeuticCategory: "Analgesic / NSAID / Antipyretic", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg aceclofenac daily", drugInteractions: "Anticoagulants, antihypertensives, other NSAIDs", customFields: { sideEffects: "Gastric ulceration, heartburn, nausea, dizziness" } },
  { id: "m28", name: "Zerodol", type: "Tablet", dosage: "100 mg", strength: "Aceclofenac 100 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or immediately after food to prevent gastric mucosal damage.", therapeuticCategory: "Analgesic / NSAID", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg/day", drugInteractions: "Anticoagulants, antihypertensives, other NSAIDs", customFields: { sideEffects: "Gastric ulceration, heartburn, nausea, dizziness" } },
  { id: "m29", name: "Zerodol TH4", type: "Tablet", dosage: "104 mg", strength: "Aceclofenac 100 mg + Thiocolchicoside 4 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Short-term management only (max 5–7 days) for acute TMJ or masticatory muscle spasms.", therapeuticCategory: "Analgesic / Muscle Relaxant", baseDosePerKg: "Not recommended for children", maximumDose: "Max adult: 16 mg of thiocolchicoside daily", drugInteractions: "Skeletal muscle relaxants, anticoagulants", customFields: { sideEffects: "Diarrhea, stomach pain, drowsiness, skin reactions" } },
  { id: "m30", name: "Zerodol TH8", type: "Tablet", dosage: "108 mg", strength: "Aceclofenac 100 mg + Thiocolchicoside 8 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Short-term management only (max 5–7 days) for acute TMJ or masticatory muscle spasms.", therapeuticCategory: "Analgesic / Muscle Relaxant", baseDosePerKg: "Not recommended for children", maximumDose: "Max adult: 16 mg of thiocolchicoside daily", drugInteractions: "Skeletal muscle relaxants, anticoagulants", customFields: { sideEffects: "Diarrhea, stomach pain, drowsiness, skin reactions" } },
  { id: "m31", name: "Zerodol TH Max", type: "Tablet", dosage: "208 mg", strength: "Aceclofenac 200 mg + Thiocolchicoside 8 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Short-term management only (max 5–7 days) for acute TMJ or masticatory muscle spasms.", therapeuticCategory: "Analgesic / Muscle Relaxant", baseDosePerKg: "Not recommended for children", maximumDose: "Max adult: 16 mg of thiocolchicoside daily", drugInteractions: "Skeletal muscle relaxants, anticoagulants", customFields: { sideEffects: "Diarrhea, stomach pain, drowsiness, skin reactions" } },
  { id: "m32", name: "Brufen 400", type: "Tablet", dosage: "400 mg", strength: "Ibuprofen 400 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Always consume with food or milk to safeguard gastric lining.", therapeuticCategory: "Analgesic / NSAID / Antipyretic", baseDosePerKg: "5 to 10 mg/kg/dose (Ibuprofen component)", maximumDose: "40 mg/kg/day; Max adult: 2,400 mg/day", drugInteractions: "Aspirin, anticoagulants, antihypertensives", customFields: { sideEffects: "Gastric irritation, heartburn, dizziness, fluid retention" } },
  { id: "m33", name: "Brufen 600", type: "Tablet", dosage: "600 mg", strength: "Ibuprofen 600 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Always consume with food or milk to safeguard gastric lining.", therapeuticCategory: "Analgesic / NSAID / Antipyretic", baseDosePerKg: "5 to 10 mg/kg/dose (Ibuprofen component)", maximumDose: "40 mg/kg/day; Max adult: 2,400 mg/day", drugInteractions: "Aspirin, anticoagulants, antihypertensives", customFields: { sideEffects: "Gastric irritation, heartburn, dizziness, fluid retention" } },
  { id: "m34", name: "Combiflam", type: "Tablet", dosage: "Standard", strength: "Ibuprofen 400 mg + Paracetamol 325 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Always consume with food or milk to safeguard gastric lining.", therapeuticCategory: "Analgesic / NSAID / Antipyretic", baseDosePerKg: "5 to 10 mg/kg/dose (Ibuprofen component)", maximumDose: "Max adult: 2,400 mg ibuprofen daily", drugInteractions: "Aspirin, anticoagulants, antihypertensives", customFields: { sideEffects: "Gastric irritation, heartburn, dizziness, fluid retention" } },
  { id: "m35", name: "Dolonex-DT 20mg", type: "Tablet", dosage: "20 mg", strength: "Piroxicam 20 mg", freq: "1-0-0", duration: "5 days", timing: "After Food", specificInstructions: "Dissolve in water; take with food. Long half-life allows single daily dosing.", therapeuticCategory: "Analgesic / NSAID", baseDosePerKg: "Restricted use in pediatrics", maximumDose: "Max adult: 20 mg/day", drugInteractions: "Oral anticoagulants, lithium, diuretics", customFields: { sideEffects: "Peptic ulceration, gastrointestinal bleeding, edema" } },
  { id: "m36", name: "Levocet-M", type: "Tablet", dosage: "15 mg", strength: "Levocetirizine 5 mg + Montelukast 10 mg", freq: "0-0-1", duration: "5 days", timing: "Anytime", specificInstructions: "Administer at bedtime due to possible mild sedative effects.", therapeuticCategory: "Antihistamine / Antileukotriene", baseDosePerKg: "0.125 mg/kg/day (Levocetirizine component for pediatric brackets)", maximumDose: "Max adult: 1 tablet/day", drugInteractions: "Theophylline, ritonavir", customFields: { sideEffects: "Drowsiness, dry mouth, fatigue, headache" } },
  { id: "m37", name: "Neurobion Forte", type: "Tablet", dosage: "Standard", strength: "Vitamin B-Complex (B1, B6, B12)", freq: "1-0-1", duration: "1 Month", timing: "After Food", specificInstructions: "Safe adjunct for neuralgias and post-extraction nerve healing; take with meals.", therapeuticCategory: "Nutritional Supplement / Neurotonic", baseDosePerKg: "Dependent on therapeutic requirement", maximumDose: "Max adult: 2 to 3 tablets daily", drugInteractions: "L-dopa", customFields: { sideEffects: "Rare; bright yellow discoloration of urine (riboflavin)" } },
  { id: "m38", name: "Den-Tonic", type: "Gel", dosage: "Apply 3-4 times/day", strength: "Natural Extracts / Salicylate formulation", freq: "1-1-1", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Gently massage onto painful eruption sites, ulcers, or post-orthodontic friction spots.", therapeuticCategory: "Analgesic / Soothing Gel", baseDosePerKg: "Local application", maximumDose: "Local application", drugInteractions: "Anticoagulants", customFields: { sideEffects: "Mild local irritation or burning sensation" } },
  { id: "m39", name: "Lycopene Plus", type: "Capsule", dosage: "Standard", strength: "Lycopene + Multivitamins + Antioxidants", freq: "1-0-0", duration: "1 Month", timing: "After Food", specificInstructions: "Useful in management of oral submucous fibrosis (OSMF) and tissue healing.", therapeuticCategory: "Nutritional Supplement / Antioxidant", baseDosePerKg: "As per practitioner discretion", maximumDose: "Local nutritional daily limits", drugInteractions: "None significant", customFields: { sideEffects: "Mild gastric intolerance" } },
  { id: "m40", name: "Multi-Fibro", type: "Capsule", dosage: "Standard", strength: "Antioxidants + Multivitamins", freq: "1-0-0", duration: "1 Month", timing: "After Food", specificInstructions: "Useful in management of oral submucous fibrosis (OSMF) and tissue healing.", therapeuticCategory: "Nutritional Supplement / Antioxidant", baseDosePerKg: "As per practitioner discretion", maximumDose: "Local nutritional daily limits", drugInteractions: "None significant", customFields: { sideEffects: "Mild gastric intolerance" } },
  { id: "m41", name: "Toco-Fibro", type: "Capsule", dosage: "Standard", strength: "Tocopherol (Vitamin E) + Antioxidants", freq: "1-0-0", duration: "1 Month", timing: "After Food", specificInstructions: "Useful in management of oral submucous fibrosis (OSMF) and tissue healing.", therapeuticCategory: "Nutritional Supplement / Antioxidant", baseDosePerKg: "As per practitioner discretion", maximumDose: "Local nutritional daily limits", drugInteractions: "Anticoagulants (high doses)", customFields: { sideEffects: "Mild gastric intolerance" } },
  { id: "m42", name: "Turbocort", type: "Paint", dosage: "Apply locally", strength: "Budesonide", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Rinse mouth with water after application/inhalation to prevent candidiasis.", therapeuticCategory: "Corticosteroid / Anti-inflammatory", baseDosePerKg: "Topical local application", maximumDose: "Local application limits", drugInteractions: "CYP3A4 inhibitors", customFields: { sideEffects: "Oral candidiasis, hoarseness" } },
  { id: "m43", name: "Perio Rexidine", type: "Mouthwash", dosage: "10 ml", strength: "Chlorhexidine Gluconate 0.2% w/v", freq: "1-0-1", duration: "7 days", timing: "Anytime", specificInstructions: "Do not rinse with water immediately after spitting; avoid eating for 30 minutes.", therapeuticCategory: "Antiseptic / Antimicrobial", baseDosePerKg: "Topical oral application only", maximumDose: "Local use limits apply", drugInteractions: "Fluoride toothpastes (maintain 30-min gap)", customFields: { sideEffects: "Tooth staining, altered taste, calculus accumulation" } },
  { id: "m44", name: "Perio Rexidine SRS", type: "Mouthwash", dosage: "10 ml", strength: "Chlorhexidine Gluconate 0.2% w/v (Special sustained release)", freq: "1-0-1", duration: "7 days", timing: "Anytime", specificInstructions: "Do not rinse with water immediately after spitting; avoid eating for 30 minutes.", therapeuticCategory: "Antiseptic / Antimicrobial", baseDosePerKg: "Topical oral application only", maximumDose: "Local use limits apply", drugInteractions: "Fluoride toothpastes (maintain 30-min gap)", customFields: { sideEffects: "Tooth staining, altered taste, calculus accumulation" } },
  { id: "m45", name: "Perishield", type: "Mouthwash", dosage: "10 ml", strength: "Chlorhexidine Gluconate + Fluoride", freq: "1-0-1", duration: "7 days", timing: "Anytime", specificInstructions: "Swish around teeth for 1 minute; spit out and do not rinse.", therapeuticCategory: "Antiseptic / Cariostatic", baseDosePerKg: "Topical application", maximumDose: "Local use limits", drugInteractions: "None significant", customFields: { sideEffects: "Tooth staining, altered taste perception" } },
  { id: "m46", name: "Betadine", type: "Mouthwash", dosage: "10 ml", strength: "Povidone-Iodine 2% w/v", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Do not swallow; useful for pre-procedural antiseptic rinses and socket disinfection. Dilute 1:1 with water.", therapeuticCategory: "Antiseptic / Disinfectant", baseDosePerKg: "Topical use only", maximumDose: "Local application", drugInteractions: "Lithium, mercurial antiseptics", customFields: { sideEffects: "Local irritation, rare iodine hypersensitivity" } },
  { id: "m47", name: "Betadine 10%", type: "Paint", dosage: "Apply locally", strength: "Povidone-Iodine 10% w/v", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Apply externally on mucosa or surgical sites as an antiseptic paint.", therapeuticCategory: "Antiseptic / Disinfectant", baseDosePerKg: "Topical use only", maximumDose: "Local application", drugInteractions: "Lithium, mercurial antiseptics", customFields: { sideEffects: "Local irritation, rare iodine hypersensitivity" } },
  { id: "m48", name: "Rexidin M-Forte", type: "Gel", dosage: "Apply locally", strength: "Chlorhexidine Gluconate + Metronidazole", freq: "1-1-1", duration: "7 days", timing: "Anytime", specificInstructions: "Apply directly into periodontal pockets or affected gums using a clean applicator/finger.", therapeuticCategory: "Antimicrobial / Anti-inflammatory", baseDosePerKg: "Topical application", maximumDose: "Local use as required", drugInteractions: "Local interactions minimal", customFields: { sideEffects: "Localized metallic taste, dryness, irritation" } },
  { id: "m49", name: "CureNext", type: "Gel", dosage: "Apply locally", strength: "Hyaluronic Acid", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Forms a protective matrix over aphthous ulcers and surgical sites.", therapeuticCategory: "Anti-inflammatory / Tissue Healing Agent", baseDosePerKg: "Topical mucosal application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Minimal local irritation" } },
  { id: "m50", name: "Snowdent", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Monofluorophosphate", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m51", name: "Senolin SF", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m52", name: "Sensoform", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Strontium Chloride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m53", name: "Sensodent K Plus", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Potassium Chloride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m54", name: "Cheerio", type: "Gel", dosage: "Apply locally", strength: "Lignocaine (Lidocaine) Hydrochloride 2% w/v", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Apply with a clean cotton swab; avoid swallowing large amounts.", therapeuticCategory: "Topical Local Anesthetic", baseDosePerKg: "Use minimal sparing quantities in children", maximumDose: "Localized maximum safety limits", drugInteractions: "Other local anesthetics", customFields: { sideEffects: "Transient numbness, stinging at application site" } },
  { id: "m55", name: "Dentogel", type: "Gel", dosage: "Apply locally", strength: "Lignocaine (Lidocaine) Hydrochloride 2% w/v", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Apply with a clean cotton swab; avoid swallowing large amounts.", therapeuticCategory: "Topical Local Anesthetic", baseDosePerKg: "Use minimal sparing quantities in children", maximumDose: "Localized maximum safety limits", drugInteractions: "Other local anesthetics", customFields: { sideEffects: "Transient numbness, stinging at application site" } },
  { id: "m56", name: "GC Tooth mousse", type: "Paste", dosage: "Apply locally", strength: "Casein Phosphopeptide-Amorphous Calcium Phosphate (CPP-ACP)", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Do not rinse or eat for 30 minutes post-application for maximum remineralization.", therapeuticCategory: "Remineralizing / Anticariogenic Agent", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Contraindicated in patients with milk protein allergies" } },
  { id: "m57", name: "Kidodent", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Pediatric Fluoride formulation", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Use a pea-sized amount for young children under adult supervision.", therapeuticCategory: "Pediatric Cariostatic Agent", baseDosePerKg: "Topical use", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Fluorosis risk if excessively swallowed by toddlers" } },
  { id: "m58", name: "Vantej", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Calcium Sodium Phosphosilicate (NovaMin)", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Binds to exposed dentin tubules; do not rinse excessively after brushing.", therapeuticCategory: "Desensitizing / Remineralizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "None significant" } },
  { id: "m59", name: "Shy NM", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m60", name: "Senquel-F", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m61", name: "Braceness", type: "Mouthwash", dosage: "10 ml", strength: "Amine Fluoride / Fluoride formulation", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Swish and spit out; do not swallow.", therapeuticCategory: "Cariostatic / Anti-plaque Agent", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Local mucosal irritation with high concentrations" } },
  { id: "m62", name: "Amflor", type: "Mouthwash", dosage: "10 ml", strength: "Amine Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Swish and spit out; do not swallow.", therapeuticCategory: "Cariostatic / Anti-plaque Agent", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Local mucosal irritation with high concentrations" } },
  { id: "m63", name: "Oralife", type: "Gel", dosage: "Apply locally", strength: "Protective film-forming polymers", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Creates an isolation shield over mucosal ulcers to prevent mechanical food irritation.", therapeuticCategory: "Protective Barrier / Ulcer Shield", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Mild localized tackiness" } },
  { id: "m64", name: "Desmocare", type: "Gel", dosage: "Apply locally", strength: "Potassium Nitrate / Desensitizing gel", freq: "1-0-1", duration: "7 days", timing: "Anytime", specificInstructions: "Apply directly to sensitive areas or use for daily brushing.", therapeuticCategory: "Desensitizing / Protective Agent", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Local irritation" } },
  { id: "m65", name: "Freshclor +", type: "Mouthwash", dosage: "10 ml", strength: "Chlorine Dioxide formulation", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Effective for breath neutralization and plaque biofilm control.", therapeuticCategory: "Antiseptic / Anti-halitosis", baseDosePerKg: "Topical use only", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Rare local mucosal dryness" } },
  { id: "m66", name: "Densive", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Monofluorophosphate", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m67", name: "Clinsodent", type: "Powder", dosage: "1 Tablet/Scoop", strength: "Denture Cleansing Formulation", freq: "1-0-0", duration: "1 Month", timing: "Anytime", specificInstructions: "Soak removable dentures in solution; rinse thoroughly with water before re-insertion.", therapeuticCategory: "Denture Care Agent", baseDosePerKg: "Topical application (Not for direct oral ingestion)", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "None (when used externally on appliances)" } },
  { id: "m68", name: "Fixon", type: "Gel", dosage: "Small strips", strength: "Denture Adhesive Formulation", freq: "1-0-0", duration: "1 Month", timing: "Anytime", specificInstructions: "Clean denture thoroughly, apply small strips, press firmly into place.", therapeuticCategory: "Prosthodontic Adhesive", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Rare local tissue irritation" } },
  { id: "m69", name: "Ormist", type: "Spray", dosage: "Spray locally", strength: "Hyaluronic Acid / Protective oral spray", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Spray directly onto painful aphthous ulcers or irritated mucosal sites.", therapeuticCategory: "Anti-inflammatory / Mucosal Protectant", baseDosePerKg: "Topical mucosal application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Minimal local irritation" } },
  { id: "m70", name: "Anabel", type: "Gel", dosage: "Apply locally", strength: "Choline Salicylate + Benzalkonium Chloride", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Massage gently onto the painful gum or ulcerated site; avoid eating immediately after.", therapeuticCategory: "Analgesic / Anti-inflammatory Gel", baseDosePerKg: "Not recommended for young children (Reye's syndrome risk)", maximumDose: "Limited local application", drugInteractions: "Anticoagulants, other NSAIDs", customFields: { sideEffects: "Local irritation, rare systemic salicylate absorption" } },
  { id: "m71", name: "Dologel-CT", type: "Gel", dosage: "Apply locally", strength: "Lignocaine + Choline Salicylate / Herbal blend", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Apply locally to painful ulcers or inflamed gums.", therapeuticCategory: "Analgesic / Anesthetic Gel", baseDosePerKg: "Local application", maximumDose: "Local application", drugInteractions: "Anticoagulants", customFields: { sideEffects: "Local numbness, irritation" } },
  { id: "m72", name: "Dologel", type: "Gel", dosage: "Apply locally", strength: "Natural extracts (Chamomilla, Rosa damascena, etc.)", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Safe for localized gum massage during teething or minor orthodontic discomfort.", therapeuticCategory: "Analgesic / Soothing Gel", baseDosePerKg: "Not applicable (herbal topical base)", maximumDose: "Local use as needed", drugInteractions: "None known", customFields: { sideEffects: "Mild hypersensitivity / localized allergic reactions" } },
  { id: "m73", name: "Enafix", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Calcium Sucrose Phosphate 10%", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Delivers bioavailable calcium and phosphate to deeply repair micro-compromised enamel.", therapeuticCategory: "Remineralizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "None reported" } },
  { id: "m74", name: "Enafix Progel", type: "Gel", dosage: "Apply locally", strength: "Calcium Sucrose Phosphate", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Apply using a soft brush or tray; do not rinse immediately.", therapeuticCategory: "Remineralizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "None reported" } },
  { id: "m75", name: "Pediflor", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Pediatric Fluoride formulation", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Use a pea-sized amount for young children under adult supervision.", therapeuticCategory: "Pediatric Cariostatic Agent", baseDosePerKg: "Topical use", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Fluorosis risk if excessively swallowed by toddlers" } },
  { id: "m76", name: "Shy-XT", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m77", name: "Colgate Dental Floss", type: "Other", dosage: "As needed", strength: "Nylon / PTFE Interdental Filament", freq: "1-0-0", duration: "1 Month", timing: "Anytime", specificInstructions: "Gently slide between teeth using a sawing motion to clear interproximal plaque.", therapeuticCategory: "Mechanical Interdental Hygiene", baseDosePerKg: "Not applicable", maximumDose: "Not applicable", drugInteractions: "None", customFields: { sideEffects: "Mild gingival bleeding if snapped incorrectly" } },
  { id: "m78", name: "Clavam Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Amoxicillin 125 mg + Clavulanic Acid 31.25 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food at the start of a meal.", therapeuticCategory: "Antibiotic (Pediatric)", baseDosePerKg: "25 to 45 mg/kg/day divided TID", maximumDose: "Max 2g/day", drugInteractions: "Oral anticoagulants", calcDosePerKg: 25, calcContentMg: 125, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, nausea, skin rash" } },
  { id: "m79", name: "Clavam BID Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Amoxicillin 200 mg + Clavulanic Acid 28.5 mg / 5 mL", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food twice daily.", therapeuticCategory: "Antibiotic (Pediatric)", baseDosePerKg: "25 to 45 mg/kg/day divided BD", maximumDose: "Max 2g/day", drugInteractions: "Oral anticoagulants", calcDosePerKg: 30, calcContentMg: 200, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, nausea, skin rash" } },
  { id: "m80", name: "Clavam Forte Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Amoxicillin 400 mg + Clavulanic Acid 57 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food.", therapeuticCategory: "Antibiotic (Pediatric)", baseDosePerKg: "25 to 45 mg/kg/day divided TID", maximumDose: "Max 2g/day", drugInteractions: "Oral anticoagulants", calcDosePerKg: 25, calcContentMg: 400, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, nausea, skin rash" } },
  { id: "m81", name: "Meftagesic DS", type: "Syrup", dosage: "Standard", strength: "Mefenamic Acid 100 mg + Paracetamol 325 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Discontinue immediately if diarrhea or skin rashes develop.", therapeuticCategory: "Analgesic / Anti-inflammatory (Pediatric)", baseDosePerKg: "5 mg/kg/dose (Mefenamic acid component)", maximumDose: "30 mg/kg/day (Mefenamic acid)", drugInteractions: "Anticoagulants, lithium, furosemide", calcDosePerKg: 15, calcContentMg: 100, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, skin rash, abdominal pain, drowsiness" } },
  { id: "m82", name: "Meftagesic-P Suspension", type: "Syrup", dosage: "Standard", strength: "Mefenamic Acid 50 mg + Paracetamol 125 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Discontinue immediately if diarrhea or skin rashes develop.", therapeuticCategory: "Analgesic / Anti-inflammatory (Pediatric)", baseDosePerKg: "5 mg/kg/dose (Mefenamic acid component)", maximumDose: "30 mg/kg/day (Mefenamic acid)", drugInteractions: "Anticoagulants, lithium, furosemide", calcDosePerKg: 15, calcContentMg: 50, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, skin rash, abdominal pain, drowsiness" } },
  { id: "m83", name: "Flagyl 200 Suspension", type: "Syrup", dosage: "Standard", strength: "Metronidazole 200 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Avoid alcohol entirely during treatment and for 48 hours post-completion.", therapeuticCategory: "Antibiotic / Antiprotozoal (Pediatric)", baseDosePerKg: "7.5 to 15 mg/kg/dose every 8 hours", maximumDose: "30 to 40 mg/kg/day", drugInteractions: "Alcohol, lithium, warfarin", calcDosePerKg: 30, calcContentMg: 200, calcVolumeMl: 5, customFields: { sideEffects: "Metallic taste, nausea, dry mouth, headache" } },
];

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
          return sortMedicinesAlphabetically(parsed.map((m, i) => normalizeMasterMed(m, i)));
        }
      } catch {}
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

  const [items, setItems] = useState<PrescriptionItem[]>([]);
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
      const patEps = episodes.filter(e => String(e.patientId) === String(pId));
      const activeEp = patEps.find(e => e.status === "Active") || 
                       patEps.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];
                       
      if (activeEp) {
        setCurrentEpisodeId(activeEp.id);
        if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(activeEp.id);
      } else {
        setCurrentEpisodeId(null);
        if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(null);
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

  const handleApplyKit = (kitItems: PrescriptionItem[]) => {
    setItems((prev) => [...prev, ...kitItems]);
  };

  useEffect(() => {
    async function fetchData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        const cloudRxs = await syncPrescriptionsFromCloud().catch(() => []);
        const cloudEps = typeof syncEpisodesFromCloud === "function" ? await syncEpisodesFromCloud().catch(() => []) : []; 
        const settingsRes = await supabase.from("clinic_settings").select("*").catch(() => ({ data: null }));
        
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
    if (medFrequency.includes("1-1-1") || medFrequency.includes("TID")) dosesPerDay = 3;
    if (medFrequency.includes("1-1-1-1") || medFrequency.includes("QID")) dosesPerDay = 4;
    if (medFrequency.includes("1-0-0") || medFrequency.includes("OD") || medFrequency.includes("0-0-1")) dosesPerDay = 1;
    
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
    const cleanInstructions = medInstructions.trim();
    const combinedInstructions = cleanInstructions
      ? `${medTiming}, ${cleanInstructions}`
      : medTiming;
      
    const newItem: any = {
      medicineName: medName,
      type: (medType || "Tablet") as any,
      dosage: medDosage || "As directed",
      frequency: medFrequency,
      duration: medDuration,
      instructions: combinedInstructions,
      strength: selectedMed?.strength || "", // Stored silently to render on UI & Print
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
      date: new Date().toLocaleDateString("en-IN"),
      items,
      instructions: specialInstructions,
      nextVisit: calculatedRecall,
      recallPeriod: recallPeriodPreset,
    };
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
    const phone = pat?.mobile || "";
    const itemsList = (rx.items || [])
      .map(
        (m: any, idx) =>
          `${idx + 1}. *${m.medicineName}* ${m.strength ? `\n   • Content: ${m.strength}` : ""}\n   • Dose: ${m.dosage || "Std"} | Type: ${m.type || "Tablet"} | Freq: ${m.frequency} | Duration: ${m.duration}\n   • Instructions: ${m.instructions}`
      )
      .join("\n\n");
    const message = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Centre of Excellence for Microdentistry & Implants*\n\n*PATIENT PRESCRIPTION (℞)*\n👤 *Patient:* ${pat?.name || rx.patientName || "Patient"}\n🆔 *Reg No:* ${pat?.registrationId || "—"}\n📅 *Date:* ${rx.date}\n\n*PRESCRIBED MEDICINES:*\n${itemsList}\n\n${
      rx.instructions ? `*Special Advice:* ${rx.instructions}\n` : ""
    }${
      rx.nextVisit ? `*Recall / Next Review:* ${rx.nextVisit}\n` : ""
    }\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
    setIsSendingWa(rx.id);
    const success = await sendHeadlessWhatsApp(phone, message);
    setIsSendingWa(null);
    
    if (success) {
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
  
  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();
  const filteredPrescriptions = prescriptions.filter((rx) => {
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
                    No prescriptions recorded yet. Click &quot;+ Create New Prescription&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPrescriptions.map((rx) => {
                  const pat = patients.find((p) => String(p.id) === String(rx.patientId));
                  return (
                    <tr key={rx.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">{rx.date}</td>
                      <td className="px-4 py-3.5 font-mono font-bold text-blue-700">
                        <span className="inline-block bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 w-fit">
                          {pat?.registrationId || rx.registrationId || "—"}
                        </span>
                        {/* Phase 3 Episode ID in Ledger */}
                        {rx.episodeId && (
                          <span className="block mt-1 text-[9px] font-mono text-slate-400 truncate w-24" title={rx.episodeId}>
                            {rx.episodeId}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100/70 text-blue-700 font-extrabold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                            {(pat?.name || rx.patientName || "P").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{pat?.name || rx.patientName || "Unknown Patient"}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-800 font-medium max-w-xs truncate" title={rx.items?.map((i) => i.medicineName).join(", ") || "—"}>
                        {rx.items?.map((i) => i.medicineName).join(", ") || "—"}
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
                          onShare={() => sendPrescriptionWhatsApp(rx)}
                          onDelete={() => handleDeletePrescription(rx.id)}
                          viewTitle="View / Print Rx Slip"
                          editTitle="Edit Prescription"
                          printTitle="Print Rx"
                          shareTitle="Share Rx via WhatsApp"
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
          <div className="w-full max-w-4xl rounded-2xl bg-card p-6 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-5 text-xs font-sans">
            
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
                        if(activeEp) {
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
                        <option value="">-- Legacy / Global File --</option>
                        {episodes.filter(ep => String(ep.patientId) === String(selectedPatientId)).map(ep => (
                          <option key={ep.id} value={ep.id}>
                            {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {ep.chiefComplaint.substring(0, 30)}... ({new Date(ep.startDate).toLocaleDateString()})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* 1-CLICK PRESCRIPTION KITS */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5 shadow-xs">
                <div className="flex items-center gap-1.5 border-b border-indigo-100 pb-2">
                  <Sparkles className="size-4 text-indigo-600" />
                  <span className="font-extrabold text-[11px] uppercase tracking-wider text-indigo-900">
                    1-Click Prescription Kits
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESCRIPTION_KITS.map(kit => (
                     <button
                       key={kit.id}
                       type="button"
                       onClick={() => handleApplyKit(kit.items)}
                       className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded-lg text-[10px] font-bold transition shadow-2xs cursor-pointer"
                     >
                       <Pill className="size-3" />
                       {kit.name}
                     </button>
                  ))}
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
                          onClick={resetMedBuilder}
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
                        Dose Amount (mg / ml / Tab)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 625 mg"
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

                {/* NEW: Inline Clinical Reference Card (Hidden from Print) */}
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
                      <div>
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

                    {/* Weight-Based Dose Helper (Universal) */}
                    {activePatientWeight && selectedMed.calcDosePerKg && (
                      <div className="mt-3 p-3.5 bg-white rounded-xl border border-indigo-100 shadow-2xs relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>
                        <h4 className="font-extrabold text-[11px] text-emerald-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <Calculator className="size-3.5" />
                          Weight-Based Auto-Calculator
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
                    {activePatientWeight && selectedMed.baseDosePerKg && !medCalcDosePerKg && (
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
                    Prescription Rx Items ({items.length})
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">Verified for print & WhatsApp sharing</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="px-4 py-2.5 w-10 text-center">#</th>
                        <th className="px-4 py-2.5">Medication & Dose Amount</th>
                        <th className="px-4 py-2.5">Frequency</th>
                        <th className="px-4 py-2.5">Duration</th>
                        <th className="px-4 py-2.5">Instructions</th>
                        <th className="px-4 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400 font-medium">
                            No medications added yet. Use the medication builder above to add medicines.
                          </td>
                        </tr>
                      ) : (
                        items.map((item, idx) => (
                          <tr
                            key={idx}
                            className={`hover:bg-slate-50/80 transition-colors ${
                              editingItemIdx === idx ? "bg-amber-50/60" : ""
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
                            <td className="px-4 py-3">
                              <span className="font-mono font-extrabold text-blue-700 block">{item.frequency}</span>
                              <span className="font-mono font-semibold text-slate-600 block mt-0.5 text-[10px]">{item.dosage || "—"}</span>
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-700">{item.duration}</td>
                            <td className="px-4 py-3 text-slate-600 font-medium">{item.instructions}</td>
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

              {/* General Advice & Recall */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-800 mb-1.5 uppercase text-[10px] tracking-wider">General / Special Advice</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Drink plenty of water, soft diet for 3 days, do not spit vigorously..."
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 outline-none focus:border-blue-600 font-medium text-slate-900 shadow-2xs resize-none transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-slate-800 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                      <CalendarCheck className="size-3.5 text-indigo-600" />
                      Recall Period
                    </label>
                    <span className="text-[10px] font-bold text-indigo-700 font-mono">
                      {specificRecallDate ? `Exact: ${specificRecallDate}` : recallPeriodPreset}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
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
                    </div>
                    <div className="relative">
                      <input
                        type="date"
                        min={new Date().toISOString().split("T")[0]}
                        value={specificRecallDate}
                        onChange={(e) => setSpecificRecallDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold text-indigo-700 outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
                      />
                    </div>
                  </div>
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
                      <th className="p-2 w-24">Dose Amount</th>
                      <th className="p-2 w-20">Frequency</th>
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
                        <td className="p-2 font-semibold text-foreground">{it.duration}</td>
                        <td className="p-2 text-muted-foreground">{it.instructions}</td>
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
    </div>
  );
}