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

export const Route = createFileRoute("/_authenticated/workdone")({
  component: WorkdonePage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";
const APPOINTMENTS_STORAGE_KEY = "clinic_appointments_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const IMPLANT_LIBRARY_KEY = "clinic_implant_library_master";
const LAB_ORDERS_KEY = "clinic_lab_orders_data";

// Chairside One-Click Protocol Presets for Workdone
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

const DEFAULT_SHADE_GUIDE = [
  "A1", "A2", "A3", "A3.5", "B1", "B2", "C1", "Bleach BL1", "Bleach BL2", "3D Master 2M2", "3D Master 3M2"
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
  procedureDone: string;
  endo?: EndoDetails;
  implants?: ImplantSubEntry[];
  nextAppointmentDate: string;
  nextAppointmentSlot: string;
  postOpType?: string;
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

// Exact Vector Tooth Silhouettes from anatomical drawing
const EXACT_SCHEMATIC_TEETH_ROW1 = [
  { id: "u_molar", name: "Maxillary Molar", path: "M 42 108 C 22 104 15 90 12 70 C 10 40 22 25 35 15 C 48 6 120 4 140 14 C 158 22 170 42 168 70 C 166 94 152 106 130 110 C 112 113 95 90 85 90 C 72 90 58 111 42 108 Z", w: 180 },
  { id: "u_premolar2", name: "Maxillary 2nd Premolar", path: "M 28 85 C 15 75 14 55 18 36 C 24 16 46 8 62 10 C 78 12 88 28 86 48 C 84 72 74 88 56 94 C 42 98 33 92 28 85 Z", w: 100 },
  { id: "u_premolar1", name: "Maxillary 1st Premolar", path: "M 30 88 C 16 78 15 52 20 34 C 26 14 50 6 68 10 C 85 14 92 34 90 56 C 88 78 76 92 56 96 C 42 98 34 94 30 88 Z", w: 105 },
  { id: "u_canine", name: "Maxillary Canine", path: "M 32 96 C 18 84 16 54 22 32 C 30 10 56 4 72 12 C 90 20 96 46 92 72 C 88 94 72 104 54 104 C 40 104 35 100 32 96 Z", w: 110 },
  { id: "u_lateral", name: "Maxillary Lateral", path: "M 26 94 C 16 82 15 54 18 32 C 22 12 48 4 66 8 C 82 12 88 34 86 58 C 84 82 76 96 54 98 C 38 100 30 98 26 94 Z", w: 100 },
  { id: "u_central", name: "Maxillary Central", path: "M 24 102 C 14 88 12 55 16 30 C 20 10 52 2 76 6 C 98 10 105 38 102 68 C 98 96 86 108 58 108 C 38 108 28 106 24 102 Z", w: 120 },
];

const EXACT_SCHEMATIC_TEETH_ROW2 = [
  { id: "l_molar", name: "Mandibular Molar", path: "M 35 110 C 15 102 8 85 8 58 C 8 32 24 18 42 12 C 58 8 135 6 152 14 C 168 22 176 45 174 72 C 170 98 152 112 128 114 C 102 116 88 98 75 98 C 58 98 46 114 35 110 Z", w: 180 },
  { id: "l_premolar2", name: "Mandibular 2nd Premolar", path: "M 28 92 C 14 80 14 54 18 34 C 24 14 48 8 66 12 C 84 16 88 38 86 60 C 84 84 72 96 52 98 C 38 100 32 96 28 92 Z", w: 100 },
  { id: "l_premolar1", name: "Mandibular 1st Premolar", path: "M 28 92 C 14 80 14 54 18 34 C 24 14 48 8 66 12 C 84 16 88 38 86 60 C 84 84 72 96 52 98 C 38 100 32 96 28 92 Z", w: 100 },
  { id: "l_canine", name: "Mandibular Canine", path: "M 30 100 C 16 86 15 54 20 30 C 26 8 54 4 72 10 C 88 18 92 46 88 74 C 84 96 70 106 50 106 C 38 106 34 103 30 100 Z", w: 105 },
  { id: "l_lateral", name: "Mandibular Lateral", path: "M 24 92 C 14 80 14 52 16 30 C 20 10 44 6 58 10 C 72 14 76 36 74 60 C 72 82 64 96 46 98 C 34 100 28 96 24 92 Z", w: 90 },
  { id: "l_central", name: "Mandibular Central", path: "M 24 92 C 14 80 14 52 16 30 C 20 10 44 6 58 10 C 72 14 76 36 74 60 C 72 82 64 96 46 98 C 34 100 28 96 24 92 Z", w: 90 },
];

export function WorkdonePage() {
  const navigate = useNavigate();

  // 1. ALL HOOKS DECLARATIONS
  const [isMounted, setIsMounted] = useState(false);
  const [todayIso, setTodayIso] = useState("");

  const [patients, setPatients] = useState<Patient[]>([]);
  const [workdoneRecords, setWorkdoneRecords] = useState<WorkdoneItem[]>([]);
  const [labOrders, setLabOrders] = useState<LabOrderRecord[]>([]);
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
  const [labOrderToothTarget, setLabOrderToothTarget] = useState<boolean>(false);

  // Lab Order Modal State
  const [isLabOrderModalOpen, setIsLabOrderModalOpen] = useState(false);
  const [editingLabOrderId, setEditingLabOrderId] = useState<string | null>(null);
  const [labPatientSearch, setLabPatientSearch] = useState<string>("");
  const [labPatientId, setLabPatientId] = useState<string>("");
  const [labToothNo, setLabToothNo] = useState<string>("");
  const [labDispatchDate, setLabDispatchDate] = useState<string>("");
  const [labExpectedDate, setLabExpectedDate] = useState<string>("");
  const [labStatus, setLabStatus] = useState<string>("Impression Sent");
  const [labCost, setLabCost] = useState<number | "">("");
  const [labNotes, setLabNotes] = useState<string>("");
  const [labIssueDate, setLabIssueDate] = useState<string>("");

  // Master Lists
  const [labListMaster, setLabListMaster] = useState<string[]>(DEFAULT_DENTAL_LABS);
  const [prosthListMaster, setProsthListMaster] = useState<string[]>(DEFAULT_PROSTHESIS_TYPES);
  const [shadeListMaster, setShadeListMaster] = useState<string[]>(DEFAULT_SHADE_GUIDE);
  const [initialStagesList, setInitialStagesList] = useState<string[]>(DEFAULT_INITIAL_STAGES);

  const [selectedLabName, setSelectedLabName] = useState(DEFAULT_DENTAL_LABS[0]);
  const [selectedProsthesis, setSelectedProsthesis] = useState(DEFAULT_PROSTHESIS_TYPES[0]);
  const [selectedShade, setSelectedShade] = useState("A2");

  // HD Interactive Canvas Shade Mapper State
  const [isShadeMapModalOpen, setIsShadeMapModalOpen] = useState(false);
  const [drawingColor, setDrawingColor] = useState("#d97706");
  const [penLineWidth, setPenLineWidth] = useState(3);
  const [shadeDrawMode, setShadeDrawMode] = useState<"draw" | "erase">("draw");
  const [drawnShadeDataUrl, setDrawnShadeDataUrl] = useState<string | null>(null);
  const [shadeNotes, setShadeNotes] = useState("Cervical: A3.5 | Body: A2 | Incisal: A1 with bluish translucency & mamelons");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  // General Form State
  const [implantLibraries, setImplantLibraries] = useState<any[]>([]);
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [workLogRows, setWorkLogRows] = useState<WorkLogEntry[]>([]);
  const [treatmentStatus, setTreatmentStatus] = useState<"Pending" | "Completed">("Pending");
  const [plannedProcedures, setPlannedProcedures] = useState<string[]>([]);

  // 2. LIFECYCLE EFFECT
  useEffect(() => {
    setIsMounted(true);
    const today = new Date().toISOString().split("T")[0];
    setTodayIso(today);

    try {
      const p = localStorage.getItem(PATIENTS_STORAGE_KEY);
      if (p) setPatients(JSON.parse(p));
      const w = localStorage.getItem(WORKDONE_STORAGE_KEY);
      if (w) setWorkdoneRecords(JSON.parse(w));
      const l = localStorage.getItem(LAB_ORDERS_KEY);
      if (l) setLabOrders(JSON.parse(l));

      const savedLock = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (savedLock) setSelectedPatientId(savedLock);

      setLabDispatchDate(today);
      setLabIssueDate(today);
      const d = new Date();
      d.setDate(d.getDate() + 4);
      setLabExpectedDate(d.toISOString().split("T")[0]);

      setWorkLogRows([
        {
          id: `wrow_${Date.now()}`,
          date: today,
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
              id: `imp_item_${Date.now()}`,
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
    } catch (e) {
      console.warn("Storage error", e);
    }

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
  }, []);

  // 3. FAIL-SAFE ACTION HANDLERS
  const openNewWorkdone = (patIdToUse?: string) => {
    const pId = patIdToUse || selectedPatientId || getActivePatientId() || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);

    const nowIso = todayIso || new Date().toISOString().split("T")[0];

    // Check existing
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
        id: `wrow_${Date.now()}`,
        date: nowIso,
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
            id: `imp_item_${Date.now()}`,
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

  const openNewLabOrder = (prefillPatId?: string) => {
    const pId = prefillPatId || selectedPatientId || getActivePatientId() || (patients[0]?.id ?? "");
    setLabPatientId(pId);
    const matchedPat = patients.find((p) => String(p.id) === String(pId));
    setLabPatientSearch(matchedPat ? `${matchedPat.name || ""} (${matchedPat.registrationId || ""})` : "");
    setEditingLabOrderId(null);
    setLabToothNo("");
    setSelectedLabName(labListMaster[0] || "DentCare Dental Lab");
    setSelectedProsthesis(prosthListMaster[0] || "Zirconia Monolithic Crown (Multi-Layer)");
    setSelectedShade("A2");
    
    const nowIso = todayIso || new Date().toISOString().split("T")[0];
    setLabDispatchDate(nowIso);
    setLabIssueDate(nowIso);
    const d = new Date();
    d.setDate(d.getDate() + 4);
    setLabExpectedDate(d.toISOString().split("T")[0]);
    setLabStatus("Impression Sent");
    setLabCost("");
    setLabNotes("");
    setDrawnShadeDataUrl(null);
    setIsLabOrderModalOpen(true);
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
        date: rec.date || todayIso || new Date().toISOString().split("T")[0],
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
            id: `imp_item_${Date.now()}`,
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

  const handleSaveLabOrder = async () => {
    const pat = patients.find((p) => String(p.id) === String(labPatientId));
    if (!pat) {
      alert("Please select a registered patient.");
      return;
    }
    const currentToday = todayIso || new Date().toISOString().split("T")[0];
    if (labDispatchDate < currentToday) {
      alert("Backdated dispatch date is not permitted. Please select today or a future date.");
      return;
    }

    let compiledNotes = labNotes || "";
    if (shadeNotes.trim()) {
      const shadeMapText = `[Shade Outline Details: ${shadeNotes}]`;
      compiledNotes = compiledNotes ? `${compiledNotes} | ${shadeMapText}` : shadeMapText;
    }

    const orderRecord: LabOrderRecord = {
      id: editingLabOrderId || `lab_${Date.now()}`,
      slipNo: editingLabOrderId
        ? (labOrders.find((o) => o.id === editingLabOrderId)?.slipNo || generateLabSlipNo())
        : generateLabSlipNo(),
      patientId: pat.id,
      patientName: pat.name,
      registrationId: pat.registrationId,
      toothNo: labToothNo || "General",
      labName: selectedLabName || labListMaster[0] || "Commercial Lab",
      prosthesisType: selectedProsthesis || prosthListMaster[0] || "Dental Prosthesis",
      shade: selectedShade || "A2",
      dispatchDate: labDispatchDate || currentToday,
      expectedDate: labExpectedDate,
      status: (labStatus as any) || "Impression Sent",
      cost: labCost === "" ? undefined : Number(labCost),
      notes: compiledNotes,
    };

    await upsertLabOrderToCloud(orderRecord);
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
    const curToday = todayIso || new Date().toISOString().split("T")[0];
    const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*DENTAL LAB WORK ORDER & DOCKET SLIP*\n\n📋 *Slip No:* ${order.slipNo || "—"}\n📅 *Date of Issue:* ${order.dispatchDate || curToday}\n👤 *Patient:* ${order.patientName || "—"} (${order.registrationId || "—"})\n🦷 *Tooth/Site:* #${order.toothNo || "—"}\n🏭 *Laboratory:* ${order.labName || "—"}\n👑 *Prosthesis:* ${order.prosthesisType || "—"}\n🎨 *VITA Shade:* ${order.shade || "—"}\n📅 *Dispatch Date:* ${order.dispatchDate || "—"}\n⏳ *Expected Delivery:* ${order.expectedDate || "—"}\n📌 *Current Stage:* ${order.status || "—"}\n${order.notes ? `📝 *Lab Instructions / Shade Mapping:* ${order.notes}\n` : ""}\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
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
        .map((r) => r.procedureDone)
        .filter(Boolean)
        .join("; ");

      const curToday = todayIso || new Date().toISOString().split("T")[0];
      const recordId = editingRecordId || `wd_${Date.now()}`;
      const latestRow = rowsToSave[rowsToSave.length - 1];

      const newRecord: WorkdoneItem = {
        id: recordId,
        patientId: patId,
        patientName: pat.name,
        registrationId: pat.registrationId,
        date: latestRow.date || curToday,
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
        tooth_no: "General",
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

  const handleDeleteRecord = async (recordId: string) => {
    const updated = workdoneRecords.filter((w) => w.id !== recordId);
    setWorkdoneRecords(updated);
    localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updated));
    await supabase.from("workdone").delete().eq("id", recordId);
  };

  // Canvas Drawing Methods
  const redrawCanvasBackground = () => {
    if (typeof window === "undefined") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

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

  // SSR Bypass - Never crash during SSR hydration
  if (!isMounted) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-3 text-indigo-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-sm">Loading Clinical Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans text-xs">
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
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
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
                              title="Post-Op Instructions Sheet"
                              className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition cursor-pointer shadow-2xs"
                            >
                              <FileText className="size-3" />
                              <span>Post-Op Sheet</span>
                            </button>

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
                              viewTitle="View Details"
                              editTitle="Edit Log"
                              printTitle="Print Log"
                              shareTitle="Share via WhatsApp"
                              deleteTitle="Delete Record"
                              deleteDescription={`Deleting clinical workdone record for ${pat?.name || record.patientName || "Patient"} (${record.date}) is restricted to the clinic owner. Please enter administrator password:`}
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
                          <div className="font-bold text-indigo-700">
                            Due: {order.expectedDate || "—"}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={order.status || "Impression Sent"}
                            onChange={(e) => handleQuickUpdateLabStatus(order, e.target.value as any)}
                            className="rounded-lg px-2 py-1 text-[11px] font-extrabold border outline-none shadow-2xs cursor-pointer bg-amber-50 text-amber-800 border-amber-300"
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
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setViewingLabOrder(order);
                              }}
                              title="Print Docket / PDF"
                              className="p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 cursor-pointer shadow-2xs"
                            >
                              <Printer className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleShareLabOrderWhatsApp(order)}
                              title="Dispatch Docket on WhatsApp"
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer shadow-2xs"
                            >
                              <Share2 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLabOrder(order.id)}
                              title="Delete Docket"
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 cursor-pointer shadow-2xs"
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
      )}

      {/* 5. CREATE / EDIT DENTAL LAB SLIP MODAL */}
      {isLabOrderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-xl rounded-2xl bg-card p-5 sm:p-6 shadow-2xl border border-border space-y-3.5 text-xs font-sans max-h-[95vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100 shadow-2xs">
                  <Truck className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-foreground">
                    {editingLabOrderId ? "Edit Dental Lab Docket" : "Create New Dental Lab Work Order Slip"}
                  </h3>
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Dr. Ghule Dental Care & Root Canal Centre · Commercial Prosthetics
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                  Issued: {labIssueDate || todayIso}
                </span>
                <button onClick={() => setIsLabOrderModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-slate-500">
                  Select Patient (Search by Name, Mobile, or Reg ID) *
                </label>
                <div className="relative">
                  <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Type name, phone, or reg ID..."
                    value={labPatientSearch}
                    onChange={(e) => {
                      setLabPatientSearch(e.target.value);
                      const matched = patients.find(
                        (p) =>
                          (p.name || "").toLowerCase() === e.target.value.toLowerCase() ||
                          (p.mobile || "") === e.target.value ||
                          (p.registrationId || "").toLowerCase() === e.target.value.toLowerCase()
                      );
                      if (matched) setLabPatientId(matched.id);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs font-bold outline-none focus:border-indigo-600 shadow-2xs"
                  />
                </div>
                {labPatientSearch && !labPatientId && filteredPatientsForLab.length > 0 && (
                  <div className="max-h-28 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg space-y-0.5">
                    {filteredPatientsForLab.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setLabPatientId(p.id);
                          setLabPatientSearch(`${p.name || ""} (${p.registrationId || ""}) - 📞 ${p.mobile || ""}`);
                        }}
                        className="w-full text-left px-2.5 py-1 rounded-lg hover:bg-indigo-50 flex items-center justify-between text-xs"
                      >
                        <span className="font-bold text-slate-800">{p.name} ({p.registrationId})</span>
                        <span className="font-mono text-[10px] text-slate-500">📞 {p.mobile}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Tooth / Site # *</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="e.g. 16, 21-22"
                      value={labToothNo}
                      onChange={(e) => setLabToothNo(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold outline-none focus:border-indigo-600 shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => setLabOrderToothTarget(true)}
                      title="Arch Selector"
                      className="p-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer shadow-2xs shrink-0"
                    >
                      <Grid className="size-3.5 text-indigo-600" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-bold uppercase text-amber-900">VITA / Tooth Shade *</label>
                    <button
                      type="button"
                      onClick={() => setIsShadeMapModalOpen(true)}
                      className="text-[10px] font-bold text-amber-700 hover:underline flex items-center gap-0.5"
                    >
                      <ImageIcon className="size-3" /> Map Shade
                    </button>
                  </div>
                  <select
                    value={selectedShade}
                    onChange={(e) => setSelectedShade(e.target.value)}
                    className="w-full rounded-xl border border-amber-300 bg-white px-2 py-1.5 text-xs font-mono font-bold outline-none text-amber-900 shadow-2xs"
                  >
                    {shadeListMaster.map((sh) => (
                      <option key={sh} value={sh}>{sh}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-700 mb-0.5">Dental Laboratory *</label>
                  <select
                    value={selectedLabName}
                    onChange={(e) => setSelectedLabName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold outline-none focus:border-indigo-600 shadow-2xs"
                  >
                    {labListMaster.map((lab) => (
                      <option key={lab} value={lab}>{lab}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-700 mb-0.5">Prosthesis Type *</label>
                  <select
                    value={selectedProsthesis}
                    onChange={(e) => setSelectedProsthesis(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold outline-none focus:border-indigo-600 shadow-2xs"
                  >
                    {prosthListMaster.map((pr) => (
                      <option key={pr} value={pr}>{pr}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-700 mb-0.5">Initial Stage *</label>
                  <select
                    value={labStatus}
                    onChange={(e) => setLabStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold outline-none focus:border-indigo-600 shadow-2xs"
                  >
                    {initialStagesList.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Lab Cost (Optional ₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 1500"
                    value={labCost}
                    onChange={(e) => setLabCost(e.target.value === "" ? "" : Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono outline-none focus:border-indigo-600 shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Dispatch Date *</label>
                  <input
                    type="date"
                    min={todayIso}
                    value={labDispatchDate}
                    onChange={(e) => setLabDispatchDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono outline-none focus:border-indigo-600 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Expected Delivery Date *</label>
                  <input
                    type="date"
                    min={labDispatchDate || todayIso}
                    value={labExpectedDate}
                    onChange={(e) => setLabExpectedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-indigo-700 outline-none focus:border-indigo-600 shadow-2xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">Technician Instructions</label>
                <input
                  type="text"
                  placeholder="e.g. Lingual metal collar, tight proximal contact, canine clearance..."
                  value={labNotes}
                  onChange={(e) => setLabNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-600 shadow-2xs font-medium"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2.5 border-t border-border">
              <button
                type="button"
                onClick={() => setIsLabOrderModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveLabOrder}
                className="px-4.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 font-bold text-white shadow-sm cursor-pointer"
              >
                Save & Issue Lab Slip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. HIGH-DEFINITION INTERACTIVE SVG SHADE MAPPER */}
      {isShadeMapModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4">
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
                    Draw intricate line boundaries, cervical zones, body gradients, and mamelons directly over anatomical crown contours.
                  </p>
                </div>
              </div>
              <button onClick={() => setIsShadeMapModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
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

              <button
                type="button"
                onClick={redrawCanvasBackground}
                className="px-3 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-700 font-bold flex items-center gap-1"
              >
                <RotateCcw className="size-3" /> Clear Sketch
              </button>
            </div>

            {/* Anatomical SVG + Canvas Overlay */}
            <div className="relative border border-slate-300 rounded-2xl bg-white shadow-inner overflow-hidden flex justify-center py-2">
              <div className="absolute inset-0 pointer-events-none flex flex-col justify-around px-8 py-4 opacity-80">
                <div className="flex items-center justify-around">
                  {EXACT_SCHEMATIC_TEETH_ROW1.map((t) => (
                    <svg key={t.id} viewBox="0 0 180 120" style={{ width: t.w, height: 110 }}>
                      <path d={t.path} fill="none" stroke="#64748b" strokeWidth="2.8" />
                    </svg>
                  ))}
                </div>
                <div className="flex items-center justify-around">
                  {EXACT_SCHEMATIC_TEETH_ROW2.map((t) => (
                    <svg key={t.id} viewBox="0 0 180 120" style={{ width: t.w, height: 110 }}>
                      <path d={t.path} fill="none" stroke="#64748b" strokeWidth="2.8" />
                    </svg>
                  ))}
                </div>
              </div>

              <canvas
                ref={canvasRef}
                width={860}
                height={380}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onMouseLeave={handleCanvasMouseUp}
                className="cursor-crosshair relative z-10 bg-transparent"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Detailed Multi-Zone Shade Prescription & Ceramic Instructions
              </label>
              <input
                type="text"
                placeholder="e.g. Gingival: A3.5, Middle Body: A2, Incisal: A1, high translucency with bluish halo effect..."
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

            {/* Work Log Rows Table */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                  Workdone Operative Entries ({workLogRows.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const curToday = todayIso || new Date().toISOString().split("T")[0];
                    setWorkLogRows([
                      ...workLogRows,
                      {
                        id: `wrow_${Date.now()}`,
                        date: curToday,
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
                            id: `imp_item_${Date.now()}`,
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
                  }}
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
                      <th className="p-2.5">Workdone Description (Expanded Operative Space)</th>
                      <th className="p-2.5 w-28 text-center">Endo</th>
                      <th className="p-2.5 w-28 text-center">Implant</th>
                      <th className="p-2.5 w-48">Next Appointment (Date & Slot)</th>
                      <th className="p-2.5 w-10 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {workLogRows.map((row, idx) => {
                      const isEndoOpen = openEndoRowId === row.id;
                      const isImplantOpen = openImplantRowId === row.id;
                      const hasEndoData = Boolean(
                        row.endo?.accessOpening ||
                        row.endo?.workingLength ||
                        (row.endo?.irrigationSolutions && row.endo.irrigationSolutions.length > 0) ||
                        row.endo?.irrigation ||
                        row.endo?.obturation
                      );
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
                              onChange={(e) => {
                                const val = e.target.value;
                                setWorkLogRows(workLogRows.map((r) => (r.id === row.id ? { ...r, date: val } : r)));
                              }}
                              className="w-28 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold outline-none focus:border-blue-600 shadow-2xs font-mono"
                            />
                          </td>
                          <td className="p-2.5">
                            <input
                              type="text"
                              placeholder="e.g. Tooth #46 root canal biomechanical preparation completed, calcium hydroxide dressing given..."
                              value={row.procedureDone}
                              onChange={(e) => {
                                const val = e.target.value;
                                setWorkLogRows(workLogRows.map((r) => (r.id === row.id ? { ...r, procedureDone: val } : r)));
                              }}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 shadow-2xs text-slate-900 placeholder:text-slate-400"
                            />
                          </td>

                          {/* Endo Button */}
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
                          </td>

                          {/* Implant Button */}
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
                          </td>

                          {/* Next Appointment */}
                          <td className="p-2.5">
                            <div className="flex items-center gap-1 w-48">
                              <input
                                type="date"
                                value={row.nextAppointmentDate}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setWorkLogRows(workLogRows.map((r) => (r.id === row.id ? { ...r, nextAppointmentDate: val } : r)));
                                }}
                                className="w-24 rounded-xl border border-slate-300 bg-white px-1.5 py-1.5 text-[10px] font-semibold outline-none focus:border-blue-600 shadow-2xs font-mono"
                              />
                              <select
                                value={row.nextAppointmentSlot}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setWorkLogRows(workLogRows.map((r) => (r.id === row.id ? { ...r, nextAppointmentSlot: val } : r)));
                                }}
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
                                onClick={() => setWorkLogRows(workLogRows.filter((r) => r.id !== row.id))}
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

            {/* Treatment Status */}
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
    </div>
  );
}