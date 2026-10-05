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
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { generateAndSharePDF } from "@/lib/pdfShare";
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
const IMPLANT_LIBRARY_KEY = "clinic_implant_library_master";
const BONE_GRAFT_LIBRARY_KEY = "clinic_bone_graft_library_master";
const MEMBRANE_LIBRARY_KEY = "clinic_membrane_library_master";
const SUTURE_LIBRARY_KEY = "clinic_suture_library_master";
const LAB_ORDERS_KEY = "clinic_lab_orders_data";

const VITA_CLASSIC = ["A1", "A2", "A3", "A3.5", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4", "D2", "D3", "D4"];
const VITA_3D_MASTER = ["1M1", "1M2", "2L1.5", "2M1", "2M2", "2M3", "2R1.5", "2R2.5", "3L1.5", "3L2.5", "3M1", "3M2", "3M3", "3R1.5", "3R2.5", "4L1.5", "4L2.5", "4M1", "4M2", "4M3", "4R1.5", "4R2.5", "5M1", "5M2", "5M3", "0M1", "0M2", "0M3"];

const DEFAULT_INSTRUCTIONS = [
  "Lingual metal collar", "Palatal metal collar", "Convex", "Polished",
  "Broad Contact Points", "Polished Tissue Surface", "Glazed Tissue Surface"
];

// Exact 10-Tooth Schematic Library based on requested HD Hand-Drawn coordinates
const TOOTH_LIBRARY = [
  // Maxillary Row (5)
  { id: "max_central", category: "Maxillary", name: "Maxillary Central Incisor", shortName: "Cent Inc", viewBox: "0 0 1000 1500", path: "M233 1119 c-29 -22 -53 -43 -53 -47 0 -4 -17 -25 -38 -48 -33 -35 -42 -55 -62 -140 -12 -54 -31 -129 -41 -166 -24 -93 -42 -282 -36 -386 15 -272 114 -331 549 -332 211 0 270 10 314 54 50 50 58 97 45 266 -14 181 -45 392 -72 490 -26 93 -80 230 -89 230 -5 0 -30 18 -56 41 -47 39 -115 79 -131 79 -4 -1 10 -10 32 -22 57 -29 122 -85 150 -127 69 -104 142 -459 152 -736 5 -160 -5 -193 -67 -230 -32 -18 -55 -20 -253 -23 -374 -6 -470 22 -528 150 -23 50 -24 64 -23 243 l0 190 49 192 48 192 51 57 c27 31 68 70 90 85 21 16 35 29 30 29 -5 0 -33 -18 -61 -41z" },
  { id: "max_lateral", category: "Maxillary", name: "Maxillary Lateral Incisor", shortName: "Lat Inc", viewBox: "0 0 1000 1200", path: "M383 839 c54 -13 91 -34 121 -70 15 -17 29 -29 32 -26 9 9 -63 70 -104 89 -21 10 -48 17 -62 17 -18 -1 -15 -3 13 -10z M262 811 c-54 -36 -101 -90 -101 -116 0 -14 5 -10 19 16 24 45 94 106 135 118 20 6 23 9 10 10 -11 1 -39 -12 -63 -28z M115 250 c11 -70 103 -167 183 -190 20 -6 73 -13 117 -15 l80 -4 -77 8 c-42 5 -101 17 -130 27 -70 25 -141 95 -163 160 -12 39 -14 42 -10 14z" },
  { id: "max_canine", category: "Maxillary", name: "Maxillary Canine", shortName: "Canine", viewBox: "0 0 1000 1500", path: "M341 1129 c-50 -10 -108 -46 -138 -88 -12 -15 -56 -97 -98 -181 -98 -195 -112 -255 -91 -377 27 -153 53 -185 241 -303 156 -99 185 -96 347 40 163 136 174 163 139 351 -59 313 -90 404 -163 479 -68 72 -145 97 -237 79z m155 -30 c108 -52 161 -163 218 -457 50 -259 50 -259 -67 -367 -124 -115 -180 -150 -236 -150 -40 0 -61 9 -156 69 -142 90 -188 135 -210 206 -23 75 -30 198 -16 257 14 59 154 340 193 387 61 74 184 99 274 55z" },
  { id: "max_premolar", category: "Maxillary", name: "Maxillary Premolar", shortName: "Premolar", viewBox: "0 0 1000 1500", path: "M408 1044 c-69 -21 -170 -92 -190 -134 -9 -19 -42 -89 -74 -155 -55 -114 -58 -123 -58 -200 -1 -121 25 -167 173 -304 65 -60 132 -116 149 -125 44 -23 101 -20 153 7 328 172 333 175 348 249 17 77 13 188 -8 249 -26 76 -114 246 -119 231 -2 -7 22 -66 53 -132 62 -131 73 -185 60 -305 -5 -52 -13 -73 -33 -96 -27 -29 -308 -182 -356 -195 -60 -15 -92 3 -222 123 -154 142 -179 184 -178 304 0 69 4 81 41 150 23 40 53 104 68 141 22 55 36 74 80 108 69 53 155 84 214 76 56 -8 139 -45 202 -92 41 -30 49 -33 49 -17 0 21 -107 88 -184 115 -61 21 -105 21 -168 2z" },
  { id: "max_molar", category: "Maxillary", name: "Maxillary Molar", shortName: "Molar", viewBox: "0 0 1200 1200", path: "M249 889 l-46 -11 -53 -135 c-104 -267 -115 -320 -84 -424 29 -96 69 -165 106 -180 18 -7 48 -24 67 -36 19 -13 42 -23 51 -23 10 0 57 20 104 45 47 25 86 43 86 40 0 -7 90 42 112 62 15 13 18 12 28 -7 12 -22 208 -124 261 -135 63 -14 135 27 257 147 70 69 97 133 86 198 -10 57 -195 398 -219 403 -11 3 -60 19 -110 37 -84 30 -95 32 -165 24 -96 -10 -252 -11 -355 -2 -46 4 -100 2 -126 -3z m314 -22 c59 1 146 3 195 5 81 2 93 0 172 -33 l85 -36 73 -134 c40 -74 82 -154 94 -179 26 -55 28 -123 4 -169 -23 -44 -114 -131 -191 -183 -75 -50 -86 -48 -240 26 -111 53 -114 55 -125 95 -10 38 -30 49 -30 16 0 -20 -54 -61 -97 -75 -21 -7 -74 -32 -119 -56 -45 -24 -86 -44 -91 -44 -6 0 -34 16 -63 36 -29 20 -49 30 -44 22 6 -9 1 -8 -16 3 -34 22 -91 156 -97 228 -7 79 13 144 144 458 9 21 76 32 158 25 44 -4 128 -6 188 -5z" },

  // Mandibular Row (5)
  { id: "man_central", category: "Mandibular", name: "Mandibular Central Incisor", shortName: "Cent Inc", viewBox: "0 0 1000 1500", path: "M300 1200 C 200 1000 200 800 220 500 C 250 200 400 100 500 100 C 600 100 750 200 780 500 C 800 800 800 1000 700 1200 C 600 1300 400 1300 300 1200 Z" },
  { id: "man_lateral", category: "Mandibular", name: "Mandibular Lateral Incisor", shortName: "Lat Inc", viewBox: "0 0 1000 1500", path: "M280 1180 C 180 980 200 800 220 500 C 250 200 400 100 500 100 C 600 100 750 200 780 500 C 800 800 780 1000 680 1180 C 580 1280 380 1280 280 1180 Z" },
  { id: "man_canine", category: "Mandibular", name: "Mandibular Canine", shortName: "Canine", viewBox: "0 0 1000 1500", path: "M320 1250 C 150 1050 180 800 200 500 C 240 200 450 80 550 80 C 650 80 800 200 850 500 C 880 800 850 1050 720 1250 C 620 1350 420 1350 320 1250 Z" },
  { id: "man_premolar", category: "Mandibular", name: "Mandibular Premolar", shortName: "Premolar", viewBox: "0 0 1000 1500", path: "M280 1150 C 150 950 150 750 180 450 C 220 150 400 80 550 80 C 700 80 880 150 900 450 C 920 750 850 950 720 1150 C 600 1300 400 1300 280 1150 Z" },
  { id: "man_molar", category: "Mandibular", name: "Mandibular Molar", shortName: "Molar", viewBox: "0 0 1200 1200", path: "M200 1000 C 100 800 80 600 100 400 C 150 150 350 100 500 100 C 650 100 850 150 900 400 C 920 600 900 800 800 1000 C 650 1150 350 1150 200 1000 Z" },
];

const WORKDONE_PROTOCOLS = [
  {
    name: "Molar RCT (Full Protocol)",
    desc: "Single-Sitting RCT completed with biomechanical preparation & hermetic seal",
    postOp: "rct",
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
    postOp: "extraction",
  },
  {
    name: "Posterior Composite",
    desc: "Class II cavity prep, selective etching, universal bond, nano-hybrid composite placed & polished",
    postOp: "restoration",
  },
  {
    name: "Ultrasonic Scaling",
    desc: "Full mouth supra and subgingival ultrasonic scaling with betadine irrigation & polish",
    postOp: "scaling",
  },
  {
    name: "Crown Cementation",
    desc: "Zirconia crown try-in checked for marginal fit, occlusion adjusted, cemented with resin-modified GIC",
    postOp: "restoration",
  },
  {
    name: "Periodontal Flap Surgery",
    desc: "Full thickness mucoperiosteal flap reflected, debridement done, sutured with 3-0 Vicryl",
    postOp: "flap",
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

const DEFAULT_INITIAL_STAGES = [
  "Impression Sent",
  "Metal Try-in",
  "Bisque Try-in",
  "Ready for Cementation",
  "Completed",
];

function getSameDayWorkdoneId(records: WorkdoneItem[], patientId: string): string | null {
  if (!patientId || !Array.isArray(records)) return null;
  const todayStr = new Date().toLocaleDateString("en-IN");
  const todayIso = new Date().toISOString().split("T")[0];
  const existing = records.find(
    (r) => String(r.patientId) === String(patientId) && (r.date === todayStr || r.date === todayIso)
  );
  return existing ? existing.id : null;
}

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
  labCost: number | "";
  labNotes: string;
}

const DEFAULT_IRRIGATION_SOLUTIONS = [
  "5% Sod. Hypochlorite",
  "EDTA Solution",
  "Saline",
];

const POST_OP_TEMPLATES: Record<string, { title: string; content: string[] }> = {
  extraction: {
    title: "दात काढल्यानंतरच्या सूचना (Extraction Instructions)",
    content: [
      "दात काढलेल्या ठिकाणचा कापसाचा बोळा ४५ मिनिटे दाबून ठेवा. या काळात रक्तस्त्राव बंद झालेला असतो. दरम्यान आलेली लाळ गिळून घेणे.",
      "बोळा काढून टाकल्यानंतर काही थंड पिऊन (आईस्क्रीम खाऊन) दिलेल्या वेदनाशामक गोळ्या सांगितल्याप्रमाणे खाणे.",
      "भूल/बधीरपणा असताना नकळत ओठ/जीभ/गाल चावली जाण्याची शक्यता असते. विशेषतः, लहान मुलांच्या पालकांनी याकडे भूल दिल्यानंतरच्या २ तासांपर्यंत आवर्जून लक्ष देणे आवश्यक आहे.",
      "दात काढलेल्या दिवशी अजिबात थुंकू नये तसेच गुळण्या करू नये. लाळ गिळून घेणे.",
      "दात काढलेल्या ठिकाणी वारंवार बोट लावून तपासू नये.",
      "दोन दिवस थंड (आईस्क्रीम / पाणी / दूध / बर्फ), मऊ, पातळ खाणे. ग्लास तोंडाला लावून पाणी प्या. स्ट्रॉ ने पिऊ नका.",
      "थंड पदार्थ (आईस्क्रीम / बर्फ) वारंवार लावल्यास सूज कमी होते.",
      "गरम कपड्याने शेकने, झंडू बाम लावणे, चोळणे अजिबात करू नये. यामुळे सूज येते/वाढते.",
      "दात काढल्यानंतर, पहिले दोन दिवस, दिलेले गुळण्या करण्याचे औषधाने / थंड पाण्याने चूळ भरून जखम साफ ठेवण्याची काळजी घेणे.",
      "या दोन दिवसानंतर, जंतुनाशक औषध किंवा कोमट पाण्यात मीठ टाकून ३-४ वेळा गुळण्या करणे.",
      "शस्त्रक्रिया करून दात काढलेला असल्यास सदर बाजूला २ ते ८ दिवसांपर्यंत सूज असणे, वेदना असणे, तोंड कमी उघडणे, चावता न येणे, ई. हे अपेक्षित असते.",
      "टाके दिलेले असल्यास, १ आठवड्यानंतर टाके काढण्यासाठी येणे.",
    ],
  },
  rct: {
    title: "रूट कॅनाल उपचारानंतरच्या सूचना (RCT Instructions)",
    content: [
      "रूट कॅनाल उपचार केलेल्या बाजूचा बधीरपणा २-३ तासापर्यंत असू शकतो.",
      "खालच्या जबड्यास भूल दिल्यास त्या बाजूची अर्धी जीभ आणि त्या बाजूचा ओठ २-३ तासांपर्यंत बधीर असतो. तसेच काही रुग्णांमध्ये काही दिवस तोंड उघडणे कमी होते.",
      "बधीरपणा तपासण्यासाठी दाताने ओठ, जीभ चावून पाहू नका. उजव्या आणि डाव्या बाजूस हात लावून बधीरपणा तपासावा.",
      "बधीरपणा असताना त्या बाजूने काही गरम पिणे (चहा, कॉफी, ई.) आणि कडक चावणे टाळावे. बधीर ओठ, जीभ चावली जाऊन जखम होण्याची शक्यता असते.",
      "उपचारानंतर ३-४ दिवस कमी-अधिक प्रमाणात वेदना असू शकतात. या काळामध्ये डॉक्टरांनी दिलेली वेदनाशामक औषधे सांगितल्यानुसार घेणे.",
      "काही रुग्णांमध्ये कमी-अधिक प्रमाणात सूज येऊ शकते. सूज आल्यास गरम शेकणे, चोळणे, झंडू बाम लावणे टाळावे. सूज आलेला भागास बर्फ लावणे योग्य असते.",
      "उपचारादरम्यान सदर दातांमध्ये कच्चे सिमेंट भरलेले असते. या दाताने कडक आणि चिकट अन्नपदार्थ चावणे काही दिवसांसाठी टाळावे.",
      "रूट कॅनाल उपचार झाल्यानंतर लवकरात लवकर पक्के सिमेंट भरून सदर दातावर कॅप बसवून घेणे.",
    ],
  },
  scaling: {
    title: "दात स्वच्छ करणे (डेंटल स्केलिंग) सुचना",
    content: [
      "या प्रक्रियेमध्ये अल्ट्रासॉनिक मशीनद्वारे दातांवर जमा झालेली केवळ घाण / कचरा साफ केला जातो. यामुळे दातांना काहीही इजा होत नाही.",
      "दात स्वच्छ केल्यामुळे दातांमध्ये फट पडत नाहीत. (कचऱ्यामुळे झाकले गेलेल्या परंतु पूर्वीपासून अस्तित्त्वात असलेल्या फटी दिसायला लागतात)",
      "दात स्वच्छ केल्यामुळे दात हलत नाहीत.",
      "दात स्वच्छ केल्यानंतर काही दिवस दातांना थोडी सळसळ जाणवणे ही स्वाभाविक शक्यता असते.",
      "दात स्वच्छ करणे (स्केलिंग) ही प्रक्रिया दात साफ करण्यासाठी आहे, दात पांढरे करण्यासाठी नाही.",
      "एकदा स्वच्छ केलेल्या दातांची नियमित निगा राखणे अत्यंत आवश्यक आहे. काळजी न घेतल्यास परत कचरा जमा होणे स्वाभाविक आहे.",
      "गुटखा तंबाखू खाणाऱ्या रुग्णांनी या वस्तूंचे सेवन बंद करणे आवश्यक आहे, अन्यथा दातांवर परत डाग पडणे स्वाभाविक आहे.",
    ],
  },
  restoration: {
    title: "दातामध्ये सिमेंट भरल्यानंतरच्या सूचना (Restoration Instructions)",
    content: [
      "सिमेंट भरून दाताची दुरुस्ती करणे ही दाताची अत्यंत चांगली उपचार पद्धती आहे. परंतु अश्या उपचाराचे आयुष्य कायमस्वरूपी नाही.",
      "सिमेंट भरलेल्या दातामध्ये साधारणपणे ३ ते ५ दिवसांपर्यंत थोडी सळसळ (हवा लागल्यास, पाणी पिताना) जाणवणे नॉर्मल असते.",
      "आठवडाभरामध्ये ही सळसळ कमी होते. वेदना चालू राहिल्यास डॉक्टरांशी संपर्क साधावा.",
      "कीड दाताच्या नसेजवळ गेलेली असल्यास अश्या दातांमध्ये तंतोतंत दंतवैद्यकीय प्रोटोकॉल पाळूनसुद्धा काही केसेसमध्ये भविष्यात सदर दातास रूट कॅनाल उपचाराची आवश्यकता भासू शकते.",
      "सिमेंट भरलेल्या दातांनी खूप कडक, टणक किंवा चिकट अन्न (चिक्की, सुपारी इ.) खाणे सहसा टाळावे.",
      "सिमेंट भरून दुरुस्त केलेल्या दातांना निरोगी दातांपेक्षा चांगली निगा राखणे (नियमित ब्रशिंग आणि फ्लॉस्सिंग) आवश्यक आहे.",
    ],
  },
  flap: {
    title: "हिरड्यांच्या शस्त्रक्रियेनंतरच्या सूचना (Flap Surgery Instructions)",
    content: [
      "अजिबात थुंकू नये तसेच गुळण्या करू नये. लाळ गिळून घेणे.",
      "शस्त्रक्रियेनंतर काही थंड पिऊन (आईस्क्रीम खाऊन) दिलेल्या वेदनाशामक गोळ्या सांगितल्याप्रमाणे खाणे.",
      "शस्त्रक्रियेनंतरचे दोन दिवस, थंड पाण्याने चूळ भरून जखम साफ ठेवण्याची काळजी घेणे.",
      "दोन दिवसानंतर, जंतुनाशक औषध किंवा कोमट पाण्यात मीठ टाकून ३-४ वेळा गुळण्या करणे.",
      "दोन दिवस थंड (आईसक्रिम/पाणी/दुध/बर्फ), मउ, पातळ (ज्यूस) खाणे/पिणे.",
      "गरम कपडयाने शेकणे, झंडू बाम लावणे, चोळणे अजिबात करू नये.",
      "टाके काढण्यासाठी १ आठवड्यानंतर येणे.",
    ],
  },
  denture: {
    title: "कवळी वापरणाऱ्या रुग्णांसाठी सूचना (Denture Instructions)",
    content: [
      "पहिल्या दिवशी कवळी २४ तास घालावी. रात्रीसुद्धा काढू नये.",
      "तत्पश्चात, नियमितपणे रात्री झोपताना कवळी काढून झोपावे.",
      "कवळी तोंडात ठेवून बोलण्याची सवय लावावी. सुरुवातीला लाळेचे प्रमाण वाढते, लाळ गिळून घेणे.",
      "नवीन कवळी सवय होईपर्यंत थोडी सैल वाटते. विशेषतः खालची कवळी जिभेमुळे बाहेर ढकलली जाते.",
      "सुरुवातीला एक आठवडा कवळी घालून मऊ अन्न खावे व जेवताना अन्नाचे बारीक तुकडे करून दोन्ही बाजूनी चावावे.",
      "कवळीचा वापर जीवनावश्यक गोष्टी खाण्यासाठी करावा. खूप कडक (सुपारी, मांसाहार इ.) गोष्टी खाताना कवळी तुटण्याची दाट शक्यता असते.",
      "कवळी दररोज एक-दोन वेळेस आतून बाहेरून व्यवस्थित पाणी/ब्रश-पेस्टने स्वच्छ करावी.",
      "कवळी स्वच्छ केल्यानंतर रात्री पाणी असलेल्या डब्यामध्ये ठेवावी. कवळी कोरडी राहिल्यास मापात बदल होतात.",
      "दर सहा महिन्यानंतर कवळी व हिरड्या तपासून घ्याव्या.",
    ],
  },
  sinus: {
    title: "सायनस लिफ्ट सर्जरी नंतरच्या सूचना (Sinus Lift Surgery Instructions)",
    content: [
      "नाक शिंकरू नका: शस्त्रक्रियेनंतर किमान ४-६ आठवडे नाक अजिबात जोराने शिंकरू नका.",
      "तोंड उघडे ठेवून शिंका: जर शिंक आलीच, तर तोंड पूर्ण उघडे ठेवून शिंका.",
      "स्ट्रॉ वापरू नका: कोणतेही पेय पिण्यासाठी स्ट्रॉचा वापर करू नका.",
      "थुंकू नका: तोंडात जमा झालेली लाळ थुंकण्याऐवजी गिळून घ्या.",
      "प्रवास टाळा: हवेच्या दाबामुळे त्रास होऊ नये म्हणून किमान २ आठवडे विमान प्रवास टाळा.",
      "बर्फ लावा: शस्त्रक्रियेनंतरच्या पहिल्या २४ ते ४८ तासांत चेहऱ्यावर बाहेरून बर्फाने शेका.",
      "धुम्रपान आणि मद्यपान: किमान २ आठवडे सिगारेट किंवा दारूचे सेवन पूर्णपणे बंद करा.",
    ],
  },
};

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
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });

  const [workdoneRecords, setWorkdoneRecords] = useState<WorkdoneItem[]>(() => {
    try {
      const saved = localStorage.getItem(WORKDONE_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });

  const [labOrders, setLabOrders] = useState<LabOrderRecord[]>(() => {
    try {
      const saved = localStorage.getItem(LAB_ORDERS_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });

  const [loading, setLoading] = useState(true);

  // Modals & Navigation State
  const [activeWorkdoneTab, setActiveWorkdoneTab] = useState<"workdone" | "labTracker">("workdone");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [viewingRecord, setViewingRecord] = useState<WorkdoneItem | null>(null);
  const [viewingLabOrder, setViewingLabOrder] = useState<LabOrderRecord | null>(null);
  const [activePostOpKey, setActivePostOpKey] = useState<string | null>("extraction");
  const [modalPostOpSelection, setModalPostOpSelection] = useState<string>("extraction");
  const [searchTerm, setSearchTerm] = useState("");
  const [isSharingPdf, setIsSharingPdf] = useState(false);

  // Popups State
  const [openEndoRowId, setOpenEndoRowId] = useState<string | null>(null);
  const [openImplantRowId, setOpenImplantRowId] = useState<string | null>(null);

  // Tooth Selectors State
  const [implantToothTarget, setImplantToothTarget] = useState<{ rowId: string; subId: string } | null>(null);
  const [workdoneToothTarget, setWorkdoneToothTarget] = useState<string | null>(null);
  const [labOrderToothTarget, setLabOrderToothTarget] = useState<string | null>(null);

  // Lab Order Modal State (Multi-Row Support)
  const [isLabOrderModalOpen, setIsLabOrderModalOpen] = useState(false);
  const [editingLabOrderId, setEditingLabOrderId] = useState<string | null>(null);
  const [labIssueDate, setLabIssueDate] = useState<string>(todayIso);
  const [labOrderRows, setLabOrderRows] = useState<DraftLabOrder[]>([]);

  // Searchable & Type-to-Save Master Lists
  const [labListMaster, setLabListMaster] = useState<string[]>(DEFAULT_DENTAL_LABS);
  const [prosthListMaster, setProsthListMaster] = useState<string[]>(DEFAULT_PROSTHESIS_TYPES);
  const [shadeListMaster, setShadeListMaster] = useState<string[]>([]);
  const [initialStagesList, setInitialStagesList] = useState<string[]>(DEFAULT_INITIAL_STAGES);
  const [labInstructionsList, setLabInstructionsList] = useState<string[]>(DEFAULT_INSTRUCTIONS);

  // HD Interactive Canvas Shade Mapper State
  const [isShadeMapModalOpen, setIsShadeMapModalOpen] = useState(false);
  const [selectedShadeTeeth, setSelectedShadeTeeth] = useState<string[]>([]);
  
  const [drawingColor, setDrawingColor] = useState("#d97706");
  const [penLineWidth, setPenLineWidth] = useState(3);
  const [shadeDrawMode, setShadeDrawMode] = useState<"draw" | "erase">("draw");
  const [drawnShadeDataUrl, setDrawnShadeDataUrl] = useState<string | null>(null);
  const [shadeNotes, setShadeNotes] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  // General Form State
  const [implantLibraries, setImplantLibraries] = useState<any[]>([]);
  const [boneGrafts, setBoneGrafts] = useState<any[]>([]);
  const [membranes, setMembranes] = useState<any[]>([]);
  const [sutures, setSutures] = useState<any[]>([]);

  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");

  const [workLogRows, setWorkLogRows] = useState<WorkLogEntry[]>([]);
  const [treatmentStatus, setTreatmentStatus] = useState<"Pending" | "Completed">("Pending");
  const [plannedProcedures, setPlannedProcedures] = useState<string[]>([]);

  // Derived state
  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();
  const filteredWorkdone = (workdoneRecords || []).filter((w) => {
    if (!safeSearchTerm) return true;
    const pat = patients.find((p) => String(p.id) === String(w.patientId));
    const patName = (pat?.name || w.patientName || "").toLowerCase();
    const patRegId = (pat?.registrationId || w.registrationId || "").toLowerCase();
    const proc = (w.procedureDone || "").toLowerCase();
    const dateStr = (w.date || "").toLowerCase();
    return (
      patName.includes(safeSearchTerm) ||
      patRegId.includes(safeSearchTerm) ||
      proc.includes(safeSearchTerm) ||
      dateStr.includes(safeSearchTerm)
    );
  });

  const filteredLabOrders = (labOrders || []).filter((order) => {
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
    if (savedLock) setSelectedPatientId(savedLock);

    setLabIssueDate(todayIso);

    async function loadCloudData() {
      try {
        const [cloudPts, cloudLabs] = await Promise.all([
          syncPatientsFromCloud().catch(() => []),
          syncLabOrdersFromCloud().catch(() => []),
        ]);
        if (cloudPts && Array.isArray(cloudPts)) setPatients(cloudPts);
        if (cloudLabs && Array.isArray(cloudLabs)) setLabOrders(cloudLabs);

        const { data: settingsData } = await supabase.from("clinic_settings").select("*");
        if (settingsData) {
          settingsData.forEach((row: any) => {
            if (row.key === "dental_labs" && Array.isArray(row.value) && row.value.length > 0) {
              setLabListMaster(row.value.map((l: any) => typeof l === "string" ? l : l.name));
            }
            if (row.key === "prosthesis_types" && Array.isArray(row.value) && row.value.length > 0) {
              setProsthListMaster(row.value);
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

  // Actions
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

    setModalPostOpSelection(protocol.postOp);
    setWorkLogRows(
      workLogRows.map((r, idx) => {
        if (idx === 0) {
          return {
            ...r,
            procedureDone: protocol.desc,
            postOpType: protocol.postOp,
            endo: protocol.endo ? { ...r.endo, ...protocol.endo } : r.endo,
          };
        }
        return r;
      })
    );
  };

  const loadExistingWorkdoneIntoForm = (rec: WorkdoneItem) => {
    setEditingRecordId(rec.id);
    setSelectedPatientId(rec.patientId);
    setActivePatientId(rec.patientId);
    setOpenEndoRowId(null);
    setOpenImplantRowId(null);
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
    const pId = patIdToUse || selectedPatientId || getActivePatientId() || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    if (pId) localStorage.setItem("clinic_active_patient_id", pId);

    if (pId && Array.isArray(workdoneRecords)) {
      const existingTodayId = (typeof getSameDayRecordId === "function")
        ? getSameDayRecordId(workdoneRecords, pId)
        : getSameDayWorkdoneId(workdoneRecords, pId);

      if (existingTodayId) {
        const existingRec = workdoneRecords.find((w) => w.id === existingTodayId);
        if (existingRec) {
          loadExistingWorkdoneIntoForm(existingRec);
          return;
        }
      }
    }

    setEditingRecordId(null);
    setOpenEndoRowId(null);
    setOpenImplantRowId(null);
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
      patients.find((p) => String(p.id) === String(selectedPatientId)) ||
      (patients.length > 0 ? patients[0] : null);
    setFollowUpPatient(target);
    setIsFollowUpModalOpen(true);
  };

  // ----------------------------------------------------
  // LAB ORDER ACTIONS (MULTI-ROW ARCHITECTURE)
  // ----------------------------------------------------
  const loadExistingLabOrderIntoForm = (order: LabOrderRecord) => {
    setEditingLabOrderId(order.id);
    setLabIssueDate(order.dispatchDate || todayIso);
    setDrawnShadeDataUrl(null);
    setSelectedShadeTeeth([]);
    setShadeNotes("");

    setLabOrderRows([{
      _tempId: order.id,
      toothNo: order.toothNo || "",
      isBridge: order.notes?.includes("[Multi-Unit Bridge]") || false,
      selectedLabName: order.labName || labListMaster[0],
      selectedProsthesis: order.prosthesisType || prosthListMaster[0],
      selectedShade: order.shade || "A2",
      labDispatchDate: order.dispatchDate || todayIso,
      labExpectedDate: order.expectedDate || "",
      labStatus: order.status || "Impression Sent",
      labCost: order.cost || "",
      labNotes: order.notes?.replace("[Multi-Unit Bridge] ", "").split(" | [Shade Map")[0] || ""
    }]);

    setIsLabOrderModalOpen(true);
  };

  const openNewLabOrder = () => {
    const pId = selectedPatientId || getActivePatientId() || "";
    if (!pId) {
      alert("Please select and lock a patient on the Dashboard first.");
      return;
    }
    
    setEditingLabOrderId(null);
    setLabIssueDate(todayIso);
    setDrawnShadeDataUrl(null);
    setSelectedShadeTeeth([]);
    setShadeNotes("");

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
      labCost: "",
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
        labCost: "",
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

  // Masters Type-to-Save & Remove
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

  const saveImplantMasterEntry = async (key: string, value: string, category: string) => {
    if (!value.trim()) return;
    try {
      if (category === "bone_graft_library") {
        if (!boneGrafts.some(g => (g.name || g) === value)) {
          const updated = [...boneGrafts, value];
          setBoneGrafts(updated);
          await supabase.from("clinic_settings").upsert({ key, value: updated });
        }
      } else if (category === "membrane_library") {
        if (!membranes.some(m => (m.name || m) === value)) {
          const updated = [...membranes, value];
          setMembranes(updated);
          await supabase.from("clinic_settings").upsert({ key, value: updated });
        }
      } else if (category === "suture_library") {
        if (!sutures.some(s => (s.name || s) === value)) {
          const updated = [...sutures, value];
          setSutures(updated);
          await supabase.from("clinic_settings").upsert({ key, value: updated });
        }
      } else if (category === "implant_library") {
        // basic append for company/system text entry
        const updated = [...implantLibraries, { companyName: value, implantSystem: value }];
        setImplantLibraries(updated);
        await supabase.from("clinic_settings").upsert({ key, value: updated });
      }
    } catch (e) {
      console.error(`Failed to save to master library ${category}:`, e);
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
      if (shadeNotes.trim() || drawnShadeDataUrl || selectedShadeTeeth.length > 0) {
        const selectedNames = selectedShadeTeeth.map(id => TOOTH_LIBRARY.find(t => t.id === id)?.name || id).join(", ");
        const shadeMapText = `[Shade Map Targets: ${selectedNames} | Details: ${shadeNotes}]`;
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
        cost: row.labCost === "" ? undefined : Number(row.labCost),
        notes: compiledNotes,
      });
    });

    await Promise.all(promises);
    const refreshed = await syncLabOrdersFromCloud();
    setLabOrders(refreshed);
    setIsLabOrderModalOpen(false);
  };

  const handleQuickUpdateLabStatus = async (order: LabOrderRecord, nextStatus: LabOrderRecord["status"]) => {
    const updated = { ...order, status: nextStatus };
    await upsertLabOrderToCloud(updated);
    const refreshed = await syncLabOrdersFromCloud();
    setLabOrders(refreshed);
  };

  const handleDeleteLabOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to delete this lab docket?")) return;
    await deleteLabOrderFromCloud(orderId);
    const refreshed = await syncLabOrdersFromCloud();
    setLabOrders(refreshed);
  };

  const handleShareLabOrderWhatsApp = (order: LabOrderRecord) => {
    const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*DENTAL LAB WORK ORDER & DOCKET SLIP*\n\n📋 *Slip No:* ${order.slipNo || "—"}\n📅 *Date of Issue:* ${order.dispatchDate || todayIso}\n👤 *Patient:* ${order.patientName || "—"} (${order.registrationId || "—"})\n🦷 *Tooth/Site:* #${order.toothNo || "—"}\n🏭 *Laboratory:* ${order.labName || "—"}\n👑 *Prosthesis:* ${order.prosthesisType || "—"}\n🎨 *VITA Shade:* ${order.shade || "—"}\n📅 *Dispatch Date:* ${order.dispatchDate || "—"}\n⏳ *Expected Delivery:* ${order.expectedDate || "—"}\n📌 *Current Stage:* ${order.status || "—"}\n${order.notes ? `📝 *Lab Instructions / Shade Mapping:* ${order.notes}\n` : ""}\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleSaveWorkdone = async (proceedToBilling: boolean = false) => {
    const patId = selectedPatientId || (patients.length > 0 ? patients[0].id : "");
    const pat = patients.find((p) => String(p.id) === String(patId));

    if (patId && pat) {
      const validRows = workLogRows.filter((r) => r.procedureDone.trim().length > 0);
      const rowsToSave = validRows.length > 0 ? validRows : workLogRows;

      rowsToSave.forEach((row) => {
        if (row.nextAppointmentDate) {
          syncAppointmentsToStore(
            pat,
            row.nextAppointmentDate,
            row.nextAppointmentSlot,
            `Next visit for: ${row.procedureDone || "Dental Procedure"}`
          );
        }
      });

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

  const handlePatientSelectChange = (patId: string) => {
    setSelectedPatientId(patId);
    setActivePatientId(patId);
    localStorage.setItem("clinic_active_patient_id", patId);
    loadPlannedProceduresForPatient(patId);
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
                companyName: currentImplants[0]?.companyName || "",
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
                if (field === "implantSystem") {
                  const cleanVal = String(value || "").toLowerCase().trim();
                  const matchedSys = implantLibraries.find((sys: any) => {
                    const sysName = String(sys.implantSystem || "").toLowerCase().trim();
                    return sysName === cleanVal || sysName.includes(cleanVal);
                  });
                  if (matchedSys) {
                    if (matchedSys.companyName && !updatedItem.companyName) {
                      updatedItem.companyName = matchedSys.companyName;
                    }
                    if (matchedSys.implantType) {
                      updatedItem.implantType = matchedSys.implantType;
                    }
                    if (matchedSys.sizes) {
                      const firstSize = matchedSys.sizes.split(/[|,]/)[0]?.trim();
                      if (firstSize && !updatedItem.size) updatedItem.size = firstSize;
                    }
                    if (matchedSys.abutmentTypes) {
                      const firstAb = matchedSys.abutmentTypes.split(/[|,]/)[0]?.trim();
                      if (firstAb && !updatedItem.abutmentType) updatedItem.abutmentType = firstAb;
                    }
                    if (matchedSys.prosthesisTypes) {
                      const firstPr = matchedSys.prosthesisTypes.split(/[|,]/)[0]?.trim();
                      if (firstPr && !updatedItem.prosthesisType) updatedItem.prosthesisType = firstPr;
                    }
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

  // Image Upload for Shade Map Canvas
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
            // Draw image scaled to fit canvas nicely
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

  // HD Dynamic Canvas Drawing Logic for Library Importer
  const redrawCanvasBackground = () => {
    if (typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.lineWidth = 2;
    ctx.strokeStyle = "#94a3b8";

    const selectedTeethObjects = TOOTH_LIBRARY.filter(t => selectedShadeTeeth.includes(t.id));
    if (selectedTeethObjects.length === 0) return;

    const numTeeth = selectedTeethObjects.length;
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    
    const padding = 40;
    const availableWidth = canvasWidth - (padding * 2);
    const gap = 20;
    const totalGaps = (numTeeth - 1) * gap;
    
    const rawToothWidth = 1000;
    const rawToothHeight = 1500;
    
    const widthPerTooth = (availableWidth - totalGaps) / numTeeth;
    const scaleByWidth = widthPerTooth / rawToothWidth;
    const scaleByHeight = (canvasHeight - padding * 2) / rawToothHeight;
    const scale = Math.min(scaleByWidth, scaleByHeight, 0.22); 

    const actualToothWidth = rawToothWidth * scale;
    const actualToothHeight = rawToothHeight * scale;
    
    const totalDrawWidth = (actualToothWidth * numTeeth) + (gap * (numTeeth - 1));
    let startX = (canvasWidth - totalDrawWidth) / 2;
    const startY = (canvasHeight - actualToothHeight) / 2;

    selectedTeethObjects.forEach((t) => {
      ctx.save();
      ctx.translate(startX, startY);
      ctx.scale(scale, scale);
      
      if (typeof Path2D !== "undefined") {
        const p = new Path2D(t.path);
        ctx.stroke(p);
      } else {
        ctx.strokeRect(0, 0, rawToothWidth, rawToothHeight);
      }
      
      ctx.restore();
      startX += actualToothWidth + gap;
    });
  };

  useEffect(() => {
    if (isShadeMapModalOpen) {
      setTimeout(() => redrawCanvasBackground(), 50);
    }
  }, [isShadeMapModalOpen, selectedShadeTeeth]);

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = penLineWidth;
    ctx.strokeStyle = shadeDrawMode === "erase" ? "#ffffff" : drawingColor;
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleCanvasMouseUp = () => {
    isDrawingRef.current = false;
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
          #printable-postop, #printable-postop *, #printable-labdocket, #printable-labdocket * {
            visibility: visible;
          }
          #printable-postop, #printable-labdocket {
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

      {/* Datalists for Implant Comboboxes */}
      <datalist id="bone-grafts-list">
        {boneGrafts.map(g => <option key={g.name || g} value={g.name || g} />)}
      </datalist>
      <datalist id="membranes-list">
        {membranes.map(m => <option key={m.name || m} value={m.name || m} />)}
      </datalist>
      <datalist id="sutures-list">
        {sutures.map(s => <option key={s.name || s} value={s.name || s} />)}
      </datalist>
      <datalist id="implant-company-list">
        {implantLibraries.map(l => l.companyName).filter((v,i,a) => v && a.indexOf(v) === i).map(c => <option key={c} value={c} />)}
      </datalist>
      <datalist id="implant-system-list">
        {implantLibraries.map(l => l.implantSystem).filter((v,i,a) => v && a.indexOf(v) === i).map(s => <option key={s} value={s} />)}
      </datalist>
      <datalist id="implant-prosthesis-list">
        {prosthListMaster.map(p => <option key={p} value={p} />)}
      </datalist>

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
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Specialized Endo/Implant operatory records, outsourced dental lab dockets (Zirconia, DMLS, E-max), shades, and Marathi post-op instructions sheet.
          </p>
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
                  <th className="px-4 py-3.5 w-32">Reg ID</th>
                  <th className="px-5 py-3.5">Patient Details</th>
                  <th className="px-4 py-3.5">Workdone Description</th>
                  <th className="px-4 py-3.5">Next Appointment</th>
                  <th className="px-3 py-3.5 w-28">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions & Post-Op Sheets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      Syncing workdone records from cloud...
                    </td>
                  </tr>
                ) : filteredWorkdone.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      No clinical work recorded yet. Click &quot;+ Add Workdone&quot; to log treatment.
                    </td>
                  </tr>
                ) : (
                  filteredWorkdone.map((record) => {
                    const pat = patients.find((p) => String(p.id) === String(record.patientId)) || patients[0];
                    return (
                      <tr key={record.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">{record.date || "—"}</td>
                        <td className="px-4 py-3.5 font-mono font-bold text-blue-700">
                          <span className="bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                            {pat?.registrationId || record.registrationId || "—"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="size-8 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100/70 text-blue-700 font-bold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                              {(pat?.name || record.patientName || "P").charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900">{pat?.name || record.patientName || "Unknown Patient"}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-800 font-medium max-w-xs truncate" title={record.procedureDone}>
                          {record.toothNo ? <span className="font-bold text-blue-600 mr-1">[#{record.toothNo}]</span> : ""}
                          {record.procedureDone || "—"}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-slate-600">
                          {record.nextAppointmentDate ? (
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold px-2.5 py-1 text-[11px] shadow-2xs">
                              <CalendarCheck className="size-3 text-indigo-600" />
                              {record.nextAppointmentDate} {record.nextAppointmentSlot}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-3.5">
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
                          <ActionSuiteButtons
                            onView={() => {
                              const procText = (record.procedureDone || "").toLowerCase();
                              let detectedKey = "extraction";
                              if (procText.includes("rct") || procText.includes("root canal")) detectedKey = "rct";
                              else if (procText.includes("scal") || procText.includes("clean")) detectedKey = "scaling";
                              else if (procText.includes("cement") || procText.includes("resto") || procText.includes("filling")) detectedKey = "restoration";
                              else if (procText.includes("flap") || procText.includes("gum")) detectedKey = "flap";
                              else if (procText.includes("denture") || procText.includes("kavali")) detectedKey = "denture";
                              else if (procText.includes("sinus") || procText.includes("implant")) detectedKey = "sinus";
                              setActivePostOpKey(detectedKey);
                              setViewingRecord(record);
                            }}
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
                            viewTitle="Post-Op / View"
                            editTitle="Edit Log"
                            printTitle="Print Sheet"
                            shareTitle="Share PDF (WhatsApp)"
                            deleteTitle="Delete Record"
                            deleteDescription={`Deleting clinical workdone record for ${pat?.name || record.patientName || "Patient"} (${record.date}) is restricted to the clinic owner.`}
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
                            onEdit={() => loadExistingLabOrderIntoForm(order)}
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
            
            {/* Header */}
            <div className="flex items-center justify-between bg-slate-50 px-5 py-4 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shadow-inner border border-indigo-200">
                  <Truck className="size-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {editingLabOrderId ? "Edit Dental Lab Docket" : "Create Dental Lab Work Order"}
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Dr. Ghule Dental Care · Multi-Unit Commercial Prosthetics
                  </p>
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

            {/* Scrollable Form Body */}
            <div className="p-5 space-y-4 overflow-y-auto font-sans text-xs bg-slate-50/30">
              
              {/* 1. Locked Target Profile */}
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

              {/* Top Action Bar (Map Shade / Add Row) */}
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

              {/* Dynamic Lab Rows */}
              <div className="space-y-3">
                {labOrderRows.map((row, idx) => {
                  // Custom Shade Filtering
                  const customShades = shadeListMaster.filter(s => !VITA_CLASSIC.includes(s) && !VITA_3D_MASTER.includes(s));
                  
                  return (
                    <div key={row._tempId} className="p-3 bg-white border border-slate-200 shadow-sm rounded-xl space-y-3 relative">
                      
                      {/* Row Header & Delete */}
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
                        {/* Col 1: Tooth & Shade */}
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

                        {/* Col 2: Lab & Prosthesis */}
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

                          {/* Dates & Cost */}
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

                        {/* Col 3: Cost & Notes */}
                        <div className="space-y-2.5 col-span-1">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Lab Cost (₹)</label>
                            <input
                              type="number"
                              placeholder="e.g. 1500"
                              value={row.labCost}
                              onChange={(e) => handleUpdateLabRow(row._tempId, "labCost", e.target.value === "" ? "" : Number(e.target.value))}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono outline-none focus:border-indigo-600 shadow-2xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Instructions</label>
                            
                            {/* Interactive Presets Chips */}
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
                              placeholder="e.g. Lingual metal collar..."
                              value={row.labNotes}
                              onChange={(e) => handleUpdateLabRow(row._tempId, "labNotes", e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] outline-none focus:border-indigo-600 focus:bg-white shadow-inner font-medium resize-none h-10"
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
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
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

      {/* 6. DYNAMIC LIBRARY HD SHADE MAPPER (0, 1, or Multiple Selection Allowed) */}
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
                    Schematic Tooth Shade Mapping Studio
                  </h3>
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Select specific teeth from the library to import into the canvas for detailed shading.
                  </p>
                </div>
              </div>
              <button onClick={() => setIsShadeMapModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Tooth Library Selector */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-[10px] uppercase tracking-wider text-slate-600">Select Teeth to Import:</span>
                <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                  {selectedShadeTeeth.length} Selected
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase">Maxillary (Upper)</span>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {TOOTH_LIBRARY.filter(t => t.category === "Maxillary").map(tooth => {
                      const isSelected = selectedShadeTeeth.includes(tooth.id);
                      return (
                        <button
                          key={tooth.id}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedShadeTeeth(selectedShadeTeeth.filter((id) => id !== tooth.id));
                            } else {
                              setSelectedShadeTeeth([...selectedShadeTeeth, tooth.id]);
                            }
                          }}
                          className={`p-1.5 shrink-0 w-[60px] h-[65px] rounded-xl border flex flex-col items-center justify-between transition cursor-pointer shadow-2xs ${
                            isSelected ? "bg-amber-100 border-amber-400 text-amber-900 scale-105" : "bg-white border-slate-200 text-slate-500 hover:bg-slate-100"
                          }`}
                        >
                          <svg viewBox={tooth.viewBox || "0 0 1000 1500"} className="w-full h-8 drop-shadow-sm">
                            <path d={tooth.path} fill={isSelected ? "#fef3c7" : "#f8fafc"} stroke={isSelected ? "#d97706" : "#64748b"} strokeWidth="15" />
                          </svg>
                          <span className="text-[9px] font-bold text-center leading-tight truncate w-full">{tooth.shortName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase">Mandibular (Lower)</span>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {TOOTH_LIBRARY.filter(t => t.category === "Mandibular").map(tooth => {
                      const isSelected = selectedShadeTeeth.includes(tooth.id);
                      return (
                        <button
                          key={tooth.id}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedShadeTeeth(selectedShadeTeeth.filter((id) => id !== tooth.id));
                            } else {
                              setSelectedShadeTeeth([...selectedShadeTeeth, tooth.id]);
                            }
                          }}
                          className={`p-1.5 shrink-0 w-[60px] h-[65px] rounded-xl border flex flex-col items-center justify-between transition cursor-pointer shadow-2xs ${
                            isSelected ? "bg-amber-100 border-amber-400 text-amber-900 scale-105" : "bg-white border-slate-200 text-slate-500 hover:bg-slate-100"
                          }`}
                        >
                          <svg viewBox={tooth.viewBox || "0 0 1000 1500"} className="w-full h-8 drop-shadow-sm">
                            <path d={tooth.path} fill={isSelected ? "#fef3c7" : "#f8fafc"} stroke={isSelected ? "#d97706" : "#64748b"} strokeWidth="15" />
                          </svg>
                          <span className="text-[9px] font-bold text-center leading-tight truncate w-full">{tooth.shortName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Drawing Toolbar */}
            <div className="flex items-center justify-between flex-wrap gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShadeDrawMode("draw")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                    shadeDrawMode === "draw" ? "bg-amber-600 text-white shadow-xs" : "bg-white text-slate-700 border"
                  }`}
                >
                  <PenTool className="size-3.5" />
                  Pencil / Zone Pen
                </button>
                <button
                  type="button"
                  onClick={() => setShadeDrawMode("erase")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                    shadeDrawMode === "erase" ? "bg-rose-600 text-white shadow-xs" : "bg-white text-slate-700 border"
                  }`}
                >
                  <Scissors className="size-3.5" />
                  Eraser
                </button>

                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                  {["#d97706", "#2563eb", "#dc2626", "#16a34a", "#7c3aed", "#000000"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setDrawingColor(c);
                        setShadeDrawMode("draw");
                      }}
                      className={`size-6 rounded-full border-2 transition-transform ${
                        drawingColor === c && shadeDrawMode === "draw" ? "scale-115 ring-2 ring-primary ring-offset-1" : ""
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500">Stroke:</span>
                  {[2, 4, 6].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setPenLineWidth(w)}
                      className={`size-6 rounded-md border text-xs font-mono font-bold ${penLineWidth === w ? "bg-slate-800 text-white" : "bg-white"}`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="px-3 py-1 bg-white border border-indigo-300 hover:bg-indigo-50 rounded-lg text-indigo-700 font-bold flex items-center gap-1 cursor-pointer shadow-2xs">
                  <Upload className="size-3" /> Upload Image
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                <button
                  type="button"
                  onClick={redrawCanvasBackground}
                  className="px-3 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-700 font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
                >
                  <RotateCcw className="size-3" /> Clear Sketch
                </button>
              </div>
            </div>

            {/* High-Definition Dynamic Imported SVG + Canvas Overlay */}
            <div className="relative border border-slate-300 rounded-2xl bg-white shadow-inner overflow-hidden flex justify-center py-2 min-h-[380px]">
              <canvas
                ref={canvasRef}
                width={860}
                height={380}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onMouseLeave={handleCanvasMouseUp}
                className="cursor-crosshair relative z-10 bg-transparent w-full max-w-full"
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
          <div className="w-full max-w-7xl rounded-2xl bg-card p-5 sm:p-6 shadow-2xl border border-border min-h-[720px] max-h-[96vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <CheckSquare className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-foreground">
                    {editingRecordId ? "Edit Workdone Entry" : "Add Workdone & Treatment Log"}
                  </h2>
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Dr. Ghule Dental Care & Root Canal Centre · Specialized Endo & Implant Operative Records
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer p-1 rounded-lg hover:bg-slate-100">
                <X className="size-4" />
              </button>
            </div>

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
                <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                  Change Patient
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
                    localStorage.setItem("clinic_active_patient_id", e.target.value);
                    loadPlannedProceduresForPatient(e.target.value);
                  }}
                  className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-primary shadow-2xs"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.registrationId})
                    </option>
                  ))}
                </select>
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
                      <th className="p-2.5">Workdone Description (Expanded Operative Space)</th>
                      <th className="p-2.5 w-28 text-center">Endo</th>
                      <th className="p-2.5 w-28 text-center">Implant</th>
                      <th className="p-2.5 w-48">Next Appointment</th>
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
                              {/* Tooth Selector Modal Trigger for Main Grid */}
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
                              placeholder="e.g. root canal biomechanical preparation completed, calcium hydroxide dressing given..."
                              value={row.procedureDone}
                              onChange={(e) => handleUpdateRow(row.id, "procedureDone", e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 shadow-2xs text-slate-900 placeholder:text-slate-400"
                            />
                          </td>

                          {/* 1. ENDO MODULE COLUMN */}
                          <td className="p-2.5 relative text-center">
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
                          </td>

                          {/* 2. IMPLANT MODULE COLUMN */}
                          <td className="p-2.5 relative text-center">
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
                                  {impList.map((impSub, subIdx) => (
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

                                      {/* Auto-fill combo boxes for Implant Master Library */}
                                      <div className="grid grid-cols-2 gap-2.5">
                                        <div>
                                          <div className="flex items-center justify-between mb-0.5">
                                            <label className="text-[10px] font-bold uppercase text-slate-500">Company</label>
                                            <button 
                                              onClick={() => saveImplantMasterEntry("implant_library", impSub.companyName || "", "implant_library")} 
                                              className="text-[9px] text-sky-600 hover:underline font-bold"
                                            >+ Save</button>
                                          </div>
                                          <input
                                            list="implant-company-list"
                                            placeholder="Bredent / Osstem..."
                                            value={impSub.companyName || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "companyName", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[10px] font-bold uppercase text-sky-800 mb-0.5">
                                            Implant System
                                          </label>
                                          <input
                                            list="implant-system-list"
                                            placeholder="blueSKY / TS III..."
                                            value={impSub.implantSystem || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "implantSystem", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-sky-700 outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-2 gap-2.5">
                                        <div>
                                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                                            Size
                                          </label>
                                          <input
                                            type="text"
                                            placeholder="Ø 4.0 x 10 mm"
                                            value={impSub.size || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "size", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>
                                        <div>
                                          <div className="flex items-center justify-between mb-0.5">
                                            <label className="text-[10px] font-bold uppercase text-slate-500">Suture Material</label>
                                            <button 
                                              onClick={() => saveImplantMasterEntry("suture_library", impSub.sutureMaterial || "", "suture_library")} 
                                              className="text-[9px] text-sky-600 hover:underline font-bold"
                                            >+ Save</button>
                                          </div>
                                          <input
                                            list="sutures-list"
                                            placeholder="Vicryl 3-0 / Prolene..."
                                            value={impSub.sutureMaterial || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "sutureMaterial", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>
                                      </div>
                                      
                                      <div className="grid grid-cols-2 gap-2.5">
                                        <div>
                                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                                            Abutment Type
                                          </label>
                                          <input
                                            type="text"
                                            placeholder="Straight / MUA / Ti-Base"
                                            value={impSub.abutmentType || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "abutmentType", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                                            Prosthesis Type
                                          </label>
                                          <input
                                            list="implant-prosthesis-list"
                                            placeholder="Screw-retained / Cementable"
                                            value={impSub.prosthesisType || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "prosthesisType", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-2 gap-2.5">
                                        <div>
                                          <div className="flex items-center justify-between mb-0.5">
                                            <label className="text-[10px] font-bold uppercase text-slate-500">Bone Graft</label>
                                            <button 
                                              onClick={() => saveImplantMasterEntry("bone_graft_library", impSub.boneGraft || "", "bone_graft_library")} 
                                              className="text-[9px] text-sky-600 hover:underline font-bold"
                                            >+ Save</button>
                                          </div>
                                          <input
                                            list="bone-grafts-list"
                                            placeholder="Bio-Oss / Novabone"
                                            value={impSub.boneGraft || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "boneGraft", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>
                                        <div>
                                          <div className="flex items-center justify-between mb-0.5">
                                            <label className="text-[10px] font-bold uppercase text-slate-500">Membrane</label>
                                            <button 
                                              onClick={() => saveImplantMasterEntry("membrane_library", impSub.membrane || "", "membrane_library")} 
                                              className="text-[9px] text-sky-600 hover:underline font-bold"
                                            >+ Save</button>
                                          </div>
                                          <input
                                            list="membranes-list"
                                            placeholder="Bio-Gide / Healiguide"
                                            value={impSub.membrane || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "membrane", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                          />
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
                                  ))}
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

                          {/* Next Appointment (Tightened Layout) */}
                          <td className="p-2.5">
                            <div className="flex items-center gap-1 w-48">
                              <input
                                type="date"
                                value={row.nextAppointmentDate}
                                onChange={(e) => handleUpdateRow(row.id, "nextAppointmentDate", e.target.value)}
                                className="w-24 rounded-xl border border-slate-300 bg-white px-1.5 py-1.5 text-[10px] font-semibold outline-none focus:border-blue-600 shadow-2xs font-mono"
                              />
                              <select
                                value={row.nextAppointmentSlot}
                                onChange={(e) => handleUpdateRow(row.id, "nextAppointmentSlot", e.target.value)}
                                className="w-24 rounded-xl border border-slate-300 bg-white px-1 py-1.5 text-[10px] outline-none focus:border-blue-600 font-mono font-bold shadow-2xs"
                              >
                                {[
                                  "09:00 AM", "09:30 AM",
                                  "10:00 AM", "10:30 AM",
                                  "11:00 AM", "11:30 AM",
                                  "12:00 PM", "12:30 PM",
                                  "01:00 PM", "01:30 PM",
                                  "02:00 PM", "02:30 PM",
                                  "03:00 PM", "03:30 PM",
                                  "04:00 PM", "04:30 PM",
                                  "05:00 PM", "05:30 PM",
                                  "06:00 PM", "06:30 PM",
                                  "07:00 PM", "07:30 PM",
                                  "08:00 PM"
                                ].map((slot) => (
                                  <option key={slot} value={slot}>{slot}</option>
                                ))}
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

            {/* RELOCATED: INSTANT POST-OP PDF & WHATSAPP SHARING HUB (On this page) */}
            <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/70 via-purple-50/40 to-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                  <FileText className="size-4" />
                </div>
                <div>
                  <span className="font-extrabold text-slate-900 block text-xs">
                    Instant Patient Post-Op Instructions PDF (मराठी)
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Send instructions sheet directly to patient&apos;s phone via WhatsApp or print.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={modalPostOpSelection}
                  onChange={(e) => {
                    setModalPostOpSelection(e.target.value);
                    const targetRowId = workLogRows[0]?.id;
                    if (targetRowId) handleUpdateRow(targetRowId, "postOpType", e.target.value);
                  }}
                  className="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-2xs outline-none focus:border-indigo-600"
                >
                  <option value="extraction">Extraction Instructions (दात काढल्यानंतर)</option>
                  <option value="rct">RCT Instructions (रूट कॅनाल उपचारानंतर)</option>
                  <option value="scaling">Scaling / Cleaning (दात स्वच्छ करणे)</option>
                  <option value="restoration">Restoration (सिमेंट भरल्यानंतर)</option>
                  <option value="flap">Flap Surgery (हिरड्यांच्या शस्त्रक्रियेनंतर)</option>
                  <option value="denture">Denture (कवळी वापरणाऱ्या रुग्णांसाठी)</option>
                  <option value="sinus">Implant / Sinus Lift (सायनस लिफ्ट सर्जरी)</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    const latestRow = workLogRows[0];
                    const dummyRec: WorkdoneItem = {
                      id: `temp_${Date.now()}`,
                      patientId: selectedPatientId,
                      patientName: activePatient?.name || "Patient",
                      registrationId: activePatient?.registrationId || "—",
                      date: latestRow?.date || todayIso,
                      procedureDone: latestRow?.procedureDone || "Dental Treatment",
                      status: treatmentStatus,
                    };
                    setActivePostOpKey(modalPostOpSelection);
                    setViewingRecord(dummyRec);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs cursor-pointer transition-all"
                >
                  <Share2 className="size-3.5" />
                  <span>Preview & WhatsApp PDF</span>
                </button>
              </div>
            </div>

            {/* Treatment Status Section with Follow-Up Button */}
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
                  <span>Follow-Up</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTreatmentStatus("Completed")}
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

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-3 gap-3">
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
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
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

      {/* 8. DIRECT PRINTABLE / PDF LAB DOCKET MODAL WITH FULL SUITE ACTION */}
      {viewingLabOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 print:p-0 print:bg-transparent print:static print:inset-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[95vh] overflow-y-auto text-xs font-sans print:max-h-none print:overflow-visible print:border-none print:shadow-none print:p-0">
            <div className="print:hidden flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Truck className="size-4 text-indigo-600" />
                Laboratory Work Order Slip & Docket PDF
              </h3>
              <button onClick={() => setViewingLabOrder(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Printable Container */}
            <div
              id="printable-labdocket"
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs print:border-none print:p-2"
            >
              {/* Header with Small Date of Issue in Top Right Corner */}
              <div className="flex items-start justify-between border-b-2 border-primary/40 pb-3">
                <div>
                  <h1 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight">
                    डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर
                  </h1>
                  <p className="text-[10px] text-muted-foreground">
                    वरद हाईट्स, तथागत चौकाजवळ, अंबाजोगाई · मो: ९०६७८०१३३३
                  </p>
                  <p className="text-xs font-bold text-indigo-700 mt-1 uppercase">
                    Commercial Dental Laboratory Work Order
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-[10px] font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md border border-slate-200 block">
                    Slip No: {viewingLabOrder.slipNo || "—"}
                  </span>
                  <span className="font-mono text-[9px] text-slate-500 mt-1 block">
                    Date of Issue: {viewingLabOrder.dispatchDate || todayIso}
                  </span>
                </div>
              </div>

              {/* Patient & Case Specifications Grid */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <p className="text-slate-500 font-semibold">Patient Name:</p>
                  <p className="text-sm font-bold text-slate-900">{viewingLabOrder.patientName || "—"}</p>
                  <p className="text-[10px] font-mono text-slate-400">Reg ID: {viewingLabOrder.registrationId || "—"}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-semibold">Laboratory Partner:</p>
                  <p className="text-sm font-bold text-indigo-700">{viewingLabOrder.labName || "—"}</p>
                  <p className="text-[10px] text-slate-500">Tooth / Site: #{viewingLabOrder.toothNo || "—"}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 bg-indigo-50/50 p-3 rounded-xl border border-indigo-100 font-medium">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Prosthesis</span>
                  <span className="font-bold text-slate-900">{viewingLabOrder.prosthesisType || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">VITA Shade</span>
                  <span className="font-bold text-amber-800 font-mono text-sm">{viewingLabOrder.shade || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Due Date</span>
                  <span className="font-bold text-rose-600 font-mono text-sm">{viewingLabOrder.expectedDate || "—"}</span>
                </div>
              </div>

              {/* Drawn Schematic Shade Map Preview (if attached) */}
              {drawnShadeDataUrl && (
                <div className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/40 text-center">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 block mb-1">
                    Attached Tooth Shade Outline Map:
                  </span>
                  <img
                    src={drawnShadeDataUrl}
                    alt="Shade Outline Map"
                    className="max-h-48 mx-auto rounded-lg border border-slate-200"
                  />
                </div>
              )}

              {viewingLabOrder.notes && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <span className="font-bold text-slate-700 block uppercase text-[10px]">Technician Instructions:</span>
                  <p className="font-medium text-slate-800 mt-0.5">{viewingLabOrder.notes}</p>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex justify-between items-end text-xs">
                <div>
                  <span className="text-[10px] text-slate-400">Current Stage: {viewingLabOrder.status || "—"}</span>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-muted-foreground">Authorized Signature</p>
                  <p className="text-xs font-bold text-foreground">Dr. Hrishikesh Ghule (M.D.S)</p>
                </div>
              </div>
            </div>

            {/* Action Suite for Lab Slip (Print, WhatsApp PDF, Close) */}
            <div className="print:hidden flex justify-between items-center pt-2">
              <button
                type="button"
                disabled={isSharingPdf}
                onClick={async () => {
                  const pat = patients.find((p) => String(p.id) === String(viewingLabOrder.patientId)) || patients[0];
                  const mobileNo = pat?.mobile || "";
                  const templateTitle = "Dental-Lab-Work-Order";
                  const cleanFileName = `Dr-Ghule-${templateTitle.slice(0, 18).replace(/\s+/g, "-")}`;

                  setIsSharingPdf(true);
                  try {
                    await generateAndSharePDF(
                      "printable-labdocket",
                      cleanFileName,
                      mobileNo,
                      "Dr. Ghule Dental Care - Dental Lab Docket"
                    );
                  } finally {
                    setIsSharingPdf(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
              >
                {isSharingPdf ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Generating PDF...
                  </>
                ) : (
                  <>
                    <Share2 className="size-3.5" />
                    Dispatch via WhatsApp
                  </>
                )}
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setViewingLabOrder(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4.5 py-2 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. VIEW / PRINTABLE WORK LOG & POST-OP INSTRUCTIONS MODAL */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 print:p-0 print:bg-transparent print:static print:inset-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[92vh] overflow-y-auto text-xs font-sans print:max-h-none print:overflow-visible print:border-none print:shadow-none print:p-0">
            <div className="print:hidden flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                Patient Post-Op Instructions & Work Log
              </h3>
              <button onClick={() => setViewingRecord(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="print:hidden flex items-center gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
              <span className="font-extrabold text-[11px] text-slate-700 uppercase tracking-wider">Instruction Sheet:</span>
              <select
                value={activePostOpKey || "extraction"}
                onChange={(e) => setActivePostOpKey(e.target.value)}
                className="bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 outline-none cursor-pointer shadow-2xs"
              >
                <option value="extraction">Extraction Instructions (दात काढल्यानंतरच्या सूचना)</option>
                <option value="rct">RCT Instructions (रूट कॅनाल उपचारानंतरच्या)</option>
                <option value="scaling">Scaling / Cleaning (दात स्वच्छ करणे)</option>
                <option value="restoration">Restoration (सिमेंट भरल्यानंतरच्या)</option>
                <option value="flap">Flap Surgery (हिरड्यांच्या शस्त्रक्रियेनंतरच्या)</option>
                <option value="denture">Denture (कवळी वापरणाऱ्या रुग्णांसाठी)</option>
                <option value="sinus">Implant / Sinus Lift (सायनस लिफ्ट सर्जरी)</option>
              </select>
            </div>

            <div
              id="printable-postop"
              className="rounded-2xl border border-slate-200 bg-white pt-5 p-6 space-y-4 shadow-xs print:border-none print:pt-4 print:p-2 print:shadow-none"
            >
              <div className="border-b-2 border-primary/40 pb-3 mb-2 text-center">
                <h1 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight">
                  डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर, अंबाजोगाई
                </h1>
                <p className="text-[10px] text-muted-foreground">
                  शॉप नं. २०, १ला मजला, वरद हाईट्स, थोरात हॉस्पिटल शेजारी, तथागत चौकाजवळ, अंबाजोगाई.
                </p>
                <p className="text-[10px] font-semibold text-foreground">
                  वेळ: स. १०.०० ते सायं. ७.०० (रविवार-बंद) · संपर्क: <span className="font-mono text-primary font-bold">९०६७८०१३३३</span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 border-b border-border/60 pb-3 text-xs leading-snug">
                <div className="text-left space-y-0.5">
                  <p className="font-extrabold text-foreground text-sm">डॉ. हृषिकेश घुले</p>
                  <p className="text-[11px] font-semibold text-primary">एम.डी.एस. (रूट कॅनाल तज्ञ)</p>
                  <p className="text-[10px] font-mono text-muted-foreground">रजि. नं. A-१६१३३</p>
                </div>

                <div className="text-right space-y-0.5">
                  <p className="font-extrabold text-foreground text-sm">डॉ. अश्विनी शेप घुले</p>
                  <p className="text-[11px] font-semibold text-primary">बी.डी.एस.</p>
                  <p className="text-[10px] font-mono text-muted-foreground">रजि. नं. A-३५९७६</p>
                </div>
              </div>

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingRecord.patientId)) || patients[0];
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <div>
                      <p><span className="text-muted-foreground">रुग्णाचे नाव:</span> <strong>{pat?.name || viewingRecord.patientName || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || viewingRecord.registrationId || "—"}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">तारीख:</span> {viewingRecord.date || "—"}</p>
                      <p><span className="text-muted-foreground">मोबाईल:</span> <span className="font-mono">{pat?.mobile || "—"}</span></p>
                    </div>
                  </div>
                );
              })()}

              {activePostOpKey && POST_OP_TEMPLATES[activePostOpKey] && (
                <div className="space-y-3 pt-1">
                  <h4 className="font-extrabold text-sm text-primary text-center">
                    {POST_OP_TEMPLATES[activePostOpKey].title}
                  </h4>
                  <ul className="space-y-2 text-[11px] text-foreground leading-relaxed pl-2">
                    {POST_OP_TEMPLATES[activePostOpKey].content.map((point, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-bold text-primary font-mono">{i + 1}.</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-border/60 flex justify-between items-end text-xs">
                <p className="text-[10px] italic text-muted-foreground font-semibold">
                  &quot;निरोगी दात हे निरोगी आरोग्याचे लक्षण आहे.&quot;
                </p>
                <div className="text-right">
                  <p className="text-[10px] text-muted-foreground">दंत शल्यचिकित्सक स्वाक्षरी</p>
                  <p className="text-[11px] font-bold text-foreground">डॉ. घुले डेंटल केअर</p>
                </div>
              </div>
            </div>

            <div className="print:hidden flex justify-between items-center pt-2">
              <button
                type="button"
                disabled={isSharingPdf}
                onClick={async () => {
                  const pat = patients.find((p) => String(p.id) === String(viewingRecord.patientId)) || patients[0];
                  const mobileNo = pat?.mobile || "";
                  const templateTitle = POST_OP_TEMPLATES[activePostOpKey || "extraction"]?.title || "Dental-Post-Op";
                  const cleanFileName = `Dr-Ghule-${templateTitle.slice(0, 18).replace(/\s+/g, "-")}`;

                  setIsSharingPdf(true);
                  try {
                    await generateAndSharePDF(
                      "printable-postop",
                      cleanFileName,
                      mobileNo,
                      "Dr. Ghule Dental Care - Post Op Instructions"
                    );
                  } finally {
                    setIsSharingPdf(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
              >
                {isSharingPdf ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Generating PDF...
                  </>
                ) : (
                  <>
                    <Share2 className="size-3.5" />
                    Share PDF (WhatsApp)
                  </>
                )}
              </button>

              <div className="flex gap-2">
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
                  Print Sheet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}