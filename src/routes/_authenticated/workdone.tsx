import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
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
  ArrowRight,
  Clock,
  CheckCircle2,
  Grid,
  Zap,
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
const BONE_GRAFT_LIBRARY_KEY = "clinic_bone_graft_library_master";
const MEMBRANE_LIBRARY_KEY = "clinic_membrane_library_master";
const SUTURE_LIBRARY_KEY = "clinic_suture_library_master";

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

function getSameDayWorkdoneId(records: WorkdoneItem[], patientId: string): string | null {
  if (!patientId) return null;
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

const REHAB_TYPE_OPTIONS = [
  "Single Tooth",
  "Multiple Teeth",
  "Maxillary Arch",
  "Mandibular Arch",
  "Full Mouth Rehabilitation (FMR)",
];

const DEFAULT_COMPANIES = [
  "Bredent",
  "Osstem",
  "Straumann",
  "Nobel Biocare",
  "Adin",
  "Dentium",
  "MegaGen",
];

const DEFAULT_ABUTMENTS = [
  "Straight Abutment",
  "Angled Abutment (15°)",
  "Angled Abutment (25°)",
  "Multi-Unit Abutment (MUA)",
  "Custom Titanium Abutment",
  "Zirconia Abutment",
  "Ti-Base / Elegance",
  "Healing Cap / Abutment",
  "Locater / Ball Attachment",
];

const DEFAULT_PROSTHESES = [
  "Screw-Retained Crown",
  "Cement-Retained Crown",
  "Screw-Retained Bridge",
  "Cement-Retained Bridge",
  "Hybrid Malo / FP-3 Bridge",
  "All-on-4 / All-on-6 Prosthesis",
  "Implant-Supported Overdenture",
];

const DEFAULT_GRAFTS = [
  "Geistlich Bio-Oss (Xenograft 0.5g)",
  "NovaBone Dental Putty (Synthetic 0.5cc)",
  "Osseograft DMBM (Demineralized Bone Matrix)",
  "Autograft Bone Scraping / Block",
];

const DEFAULT_MEMBRANES = [
  "Geistlich Bio-Gide (13x25mm)",
  "Geistlich Bio-Gide (25x25mm)",
  "Healiguide Collagen (15x20mm)",
  "Cytoplast TXT-200 (Non-Resorbable dPTFE)",
  "Titanium Mesh / Reinforced",
];

const DEFAULT_SUTURES = [
  "Vicryl 3-0 (Ethicon)",
  "Vicryl 4-0 (Ethicon)",
  "Prolene 5-0 (Ethicon)",
  "Prolene 6-0 (Ethicon)",
  "Black Braided Silk 3-0",
  "PTFE 4-0 (Cytoplast)",
  "Monocryl 4-0 (Ethicon)",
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

export function WorkdonePage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<Patient[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(PATIENTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [workdoneRecords, setWorkdoneRecords] = useState<WorkdoneItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(WORKDONE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [viewingRecord, setViewingRecord] = useState<WorkdoneItem | null>(null);
  const [activePostOpKey, setActivePostOpKey] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSharingPdf, setIsSharingPdf] = useState(false);

  const [openEndoRowId, setOpenEndoRowId] = useState<string | null>(null);
  const [openImplantRowId, setOpenImplantRowId] = useState<string | null>(null);

  // Tooth Selector target
  const [implantToothTarget, setImplantToothTarget] = useState<{ rowId: string; subId: string } | null>(null);

  const [implantLibraries, setImplantLibraries] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(IMPLANT_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [boneGraftLibraries, setBoneGraftLibraries] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(BONE_GRAFT_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [membraneLibraries, setMembraneLibraries] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(MEMBRANE_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [sutureLibraries, setSutureLibraries] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(SUTURE_LIBRARY_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  const [workLogRows, setWorkLogRows] = useState<WorkLogEntry[]>([
    {
      id: `wrow_${Date.now()}_1`,
      date: new Date().toISOString().split("T")[0],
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
  const [treatmentStatus, setTreatmentStatus] = useState<"Pending" | "Completed">("Pending");
  const [plannedProcedures, setPlannedProcedures] = useState<string[]>([]);

  useEffect(() => {
    async function loadCloudData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);

        const { data: plansData } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });
        if (plansData) localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(plansData));

        const { data: settingsData } = await supabase.from("clinic_settings").select("*");
        if (settingsData) {
          settingsData.forEach((row: any) => {
            if (row.key === "implant_library" && Array.isArray(row.value)) {
              setImplantLibraries(row.value);
              localStorage.setItem(IMPLANT_LIBRARY_KEY, JSON.stringify(row.value));
            }
            if (row.key === "bone_graft_library" && Array.isArray(row.value)) {
              setBoneGraftLibraries(row.value);
              localStorage.setItem(BONE_GRAFT_LIBRARY_KEY, JSON.stringify(row.value));
            }
            if (row.key === "membrane_library" && Array.isArray(row.value)) {
              setMembraneLibraries(row.value);
              localStorage.setItem(MEMBRANE_LIBRARY_KEY, JSON.stringify(row.value));
            }
            if (row.key === "suture_library" && Array.isArray(row.value)) {
              setSutureLibraries(row.value);
              localStorage.setItem(SUTURE_LIBRARY_KEY, JSON.stringify(row.value));
            }
          });
        }

        const { data: workData, error } = await supabase
          .from("workdone")
          .select("*")
          .order("created_at", { ascending: false });

        if (!error && workData) {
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

  const loadPlannedProceduresForPatient = (patId: string) => {
    if (!patId) {
      setPlannedProcedures([]);
      return;
    }
    try {
      const savedPlans = localStorage.getItem(TREATMENT_PLANS_KEY);
      if (!savedPlans) return;
      const plans = JSON.parse(savedPlans);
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
        date: rec.date || new Date().toISOString().split("T")[0],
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

  const openNewWorkdone = (patIdToUse?: string, currentList = workdoneRecords) => {
    const pId = patIdToUse || selectedPatientId || getActivePatientId() || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    if (pId) localStorage.setItem("clinic_active_patient_id", pId);

    if (pId) {
      const existingTodayId = (typeof getSameDayRecordId === "function")
        ? getSameDayRecordId(currentList, pId)
        : getSameDayWorkdoneId(currentList, pId);

      if (existingTodayId) {
        const existingRec = currentList.find((w) => w.id === existingTodayId);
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
        date: new Date().toISOString().split("T")[0],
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
    loadPlannedProceduresForPatient(pId);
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

  useEffect(() => {
    if (!loading) {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const shouldAutoOpen = localStorage.getItem("clinic_auto_open_workdone") === "true";
      if (shouldAutoOpen) {
        localStorage.removeItem("clinic_auto_open_workdone");
        openNewWorkdone(lockedId || "", workdoneRecords);
      }
    }
  }, [loading]);

  useEffect(() => {
    const checkAndTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      openNewWorkdone(lockedId || "", workdoneRecords);
    };

    window.addEventListener("clinic_trigger_workdone_modal", checkAndTrigger);
    return () => window.removeEventListener("clinic_trigger_workdone_modal", checkAndTrigger);
  }, [workdoneRecords]);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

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
        date: new Date().toISOString().split("T")[0],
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

  const handleUpdateImplantSubField = (
    rowId: string,
    impSubId: string,
    field: keyof ImplantSubEntry,
    value: any
  ) => {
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

  const handleToggleImplantRehabType = (
    rowId: string,
    impSubId: string,
    type: string
  ) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentImplants = r.implants || [];
          return {
            ...r,
            implants: currentImplants.map((item) => {
              if (item.id === impSubId) {
                const currentTypes = item.rehabTypes || [];
                const updated = currentTypes.includes(type)
                  ? currentTypes.filter((t) => t !== type)
                  : [...currentTypes, type];
                return { ...item, rehabTypes: updated };
              }
              return item;
            }),
          };
        }
        return r;
      })
    );
  };

  const syncAppointmentsToStore = async (pat: Patient, dateStr: string, slot: string, notes: string) => {
    if (!dateStr) return;
    try {
      const newAppId = `app_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const savedApps = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
      const appList = savedApps ? JSON.parse(savedApps) : [];
      const newAppointment: AppointmentRecord = {
        id: newAppId,
        patientId: pat.id,
        patientName: pat.name,
        registrationId: pat.registrationId,
        date: dateStr,
        timeSlot: slot || "10:00 AM",
        visitType: "Follow-Up",
        notes: notes || "Scheduled from Workdone section",
        status: "Scheduled",
      };
      localStorage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify([newAppointment, ...appList]));
      await supabase.from("appointments").upsert(newAppointment);
    } catch (e) {
      console.error("Failed to sync appointment:", e);
    }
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

      const newRecord: WorkdoneItem = {
        id: recordId,
        patientId: patId,
        patientName: pat.name,
        registrationId: pat.registrationId,
        date: latestRow.date || new Date().toISOString().split("T")[0],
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

  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();
  const filteredWorkdone = workdoneRecords.filter((w) => {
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

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <CheckSquare className="size-3 text-blue-600" />
            Operative Log & Clinical Procedure Suite
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Workdone Manager & Clinical Work Log</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Specialized Endo & Implant Modules (Systems, Grafts, Membranes, Sutures), 1-click clinical protocols, Marathi post-op instructions sheet, and cloud sync.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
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

      {/* 2. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search work done by Patient Name, Registration ID, Date, or Procedure..."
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

      {/* 3. RECORDED WORK LOG LEDGER TABLE */}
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
                      <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">{record.date}</td>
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
                        {record.procedureDone}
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

      {/* 4. WORKDONE FORM MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-7xl rounded-2xl bg-card p-5 sm:p-6 shadow-2xl border border-border min-h-[750px] max-h-[96vh] overflow-y-auto space-y-5 text-xs font-sans">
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
                  onChange={(e) => handlePatientSelectChange(e.target.value)}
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

            {/* ONE-CLICK CLINICAL PROTOCOLS BAR FOR OPERATORY SPEED */}
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-indigo-950 flex items-center gap-1.5 uppercase tracking-wider">
                  <Zap className="size-3.5 text-indigo-600" />
                  Chairside Clinical Protocols (1-Click Fill & Endo/Post-Op Setup):
                </span>
                <span className="text-[10px] text-indigo-700 font-medium">Autofills procedure, endo checklist, & Marathi post-op sheet</span>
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

            {/* Quick Suggestions from Planned Procedures */}
            {plannedProcedures.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 space-y-2 shadow-2xs">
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
                          const pLower = proc.toLowerCase();
                          if (pLower.includes("rct") || pLower.includes("root canal")) {
                            handleUpdateRow(targetRowId, "postOpType", "rct");
                          } else if (pLower.includes("scal")) {
                            handleUpdateRow(targetRowId, "postOpType", "scaling");
                          } else if (pLower.includes("resto") || pLower.includes("fill")) {
                            handleUpdateRow(targetRowId, "postOpType", "restoration");
                          } else if (pLower.includes("flap")) {
                            handleUpdateRow(targetRowId, "postOpType", "flap");
                          } else if (pLower.includes("denture")) {
                            handleUpdateRow(targetRowId, "postOpType", "denture");
                          } else if (pLower.includes("sinus") || pLower.includes("implant")) {
                            handleUpdateRow(targetRowId, "postOpType", "sinus");
                          } else {
                            handleUpdateRow(targetRowId, "postOpType", "extraction");
                          }
                        }
                      }}
                      className="rounded-xl border border-blue-200 bg-white hover:bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition cursor-pointer shadow-2xs"
                    >
                      + {proc}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Work Log Rows Table */}
            <div className="space-y-3">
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
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3 w-32">Date</th>
                      <th className="p-3">Workdone Description</th>
                      <th className="p-3 w-36">Endo Module</th>
                      <th className="p-3 w-36">Implant Module</th>
                      <th className="p-3 w-44">Post-Op Sheet</th>
                      <th className="p-3 w-56">Next Appointment</th>
                      <th className="p-3 w-10 text-right"></th>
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
                          <td className="p-3 font-mono text-center text-slate-400 font-bold">{idx + 1}</td>
                          <td className="p-3">
                            <input
                              type="date"
                              value={row.date}
                              onChange={(e) => handleUpdateRow(row.id, "date", e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-blue-600 shadow-2xs"
                            />
                          </td>
                          <td className="p-3">
                            <input
                              type="text"
                              placeholder="e.g. Tooth #46 implant placed / BMP completed..."
                              value={row.procedureDone}
                              onChange={(e) => handleUpdateRow(row.id, "procedureDone", e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium outline-none focus:border-blue-600 shadow-2xs text-slate-900"
                            />
                          </td>

                          {/* 1. ENDO MODULE COLUMN */}
                          <td className="p-3 relative">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenEndoRowId(isEndoOpen ? null : row.id);
                                if (!isEndoOpen) setOpenImplantRowId(null);
                              }}
                              className={`w-full inline-flex items-center justify-between gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer shadow-2xs ${
                                hasEndoData
                                  ? "bg-purple-50 text-purple-800 border-purple-300"
                                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              <span className="flex items-center gap-1.5">
                                <Activity className="size-3.5 text-purple-600" />
                                {hasEndoData ? "Endo Logged" : "Endo Module"}
                              </span>
                              <ChevronDown className={`size-3 transition-transform ${isEndoOpen ? "rotate-180" : ""}`} />
                            </button>

                            {isEndoOpen && (
                              <div className="absolute right-0 top-full z-50 mt-1.5 w-96 rounded-2xl border border-purple-200 bg-white p-4.5 shadow-2xl space-y-3.5">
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
                                      placeholder="e.g. Triangular / Trapezoidal / Modified..."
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
                          <td className="p-3 relative">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenImplantRowId(isImplantOpen ? null : row.id);
                                if (!isImplantOpen) setOpenEndoRowId(null);
                              }}
                              className={`w-full inline-flex items-center justify-between gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer shadow-2xs ${
                                hasImplantData
                                  ? "bg-sky-50 text-sky-800 border-sky-300"
                                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              <span className="flex items-center gap-1.5">
                                <Wrench className="size-3.5 text-sky-600" />
                                {hasImplantData ? `Implant (${impList.length})` : "Implant Module"}
                              </span>
                              <ChevronDown className={`size-3 transition-transform ${isImplantOpen ? "rotate-180" : ""}`} />
                            </button>

                            {isImplantOpen && (
                              <div className="absolute right-0 top-full z-50 mt-1.5 w-[620px] max-h-[88vh] overflow-y-auto rounded-2xl border border-sky-200 bg-white p-5 shadow-2xl space-y-4">
                                <div className="flex items-center justify-between border-b border-sky-100 pb-3">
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
                                      Add Another Implant
                                    </button>
                                    <button onClick={() => setOpenImplantRowId(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                      <X className="size-4" />
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-4">
                                  {impList.map((impSub, subIdx) => {
                                    const cleanCo = String(impSub.companyName || "").toLowerCase().trim();
                                    const filteredLibByCompany = implantLibraries.filter((lib: any) => {
                                      const libCo = String(lib.companyName || "").toLowerCase().trim();
                                      return !cleanCo || libCo.includes(cleanCo) || cleanCo.includes(libCo);
                                    });

                                    const cleanSys = String(impSub.implantSystem || "").toLowerCase().trim();
                                    const matchedSys = implantLibraries.find((lib: any) => {
                                      const sysName = String(lib.implantSystem || "").toLowerCase().trim();
                                      return sysName === cleanSys || sysName.includes(cleanSys);
                                    });

                                    const availableCompanies = Array.from(
                                      new Set([
                                        ...implantLibraries.map((l: any) => l.companyName).filter(Boolean),
                                        ...DEFAULT_COMPANIES,
                                      ])
                                    );

                                    const availableSystems = Array.from(
                                      new Set(filteredLibByCompany.map((lib: any) => lib.implantSystem).filter(Boolean))
                                    );

                                    const availableSizes = matchedSys?.sizes
                                      ? matchedSys.sizes.split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)
                                      : [];

                                    const availableAbutments = matchedSys?.abutmentTypes
                                      ? matchedSys.abutmentTypes.split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)
                                      : DEFAULT_ABUTMENTS;

                                    const availableProsthesis = matchedSys?.prosthesisTypes
                                      ? matchedSys.prosthesisTypes.split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)
                                      : DEFAULT_PROSTHESES;

                                    const availableGrafts = Array.from(
                                      new Set([
                                        ...boneGraftLibraries.map((bg: any) => `${bg.brand} (${bg.type} ${bg.details || ""})`.trim()),
                                        ...DEFAULT_GRAFTS,
                                      ])
                                    );

                                    const availableMembranes = Array.from(
                                      new Set([
                                        ...membraneLibraries.map((mem: any) => `${mem.brand} (${mem.type} ${mem.details || ""})`.trim()),
                                        ...DEFAULT_MEMBRANES,
                                      ])
                                    );

                                    const availableSutures = Array.from(
                                      new Set([
                                        ...sutureLibraries.map((s: any) => `${s.name} ${s.size} (${s.company || ""})`.trim()),
                                        ...DEFAULT_SUTURES,
                                      ])
                                    );

                                    return (
                                      <div key={impSub.id} className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 space-y-3 shadow-2xs">
                                        <div className="flex items-center justify-between border-b border-sky-100 pb-2">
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
                                              Remove Site
                                            </button>
                                          )}
                                        </div>

                                        <div>
                                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                            Type of Implant Rehabilitation
                                          </label>
                                          <div className="flex flex-wrap gap-1">
                                            {REHAB_TYPE_OPTIONS.map((opt) => {
                                              const isSel = (impSub.rehabTypes || []).includes(opt);
                                              return (
                                                <button
                                                  key={opt}
                                                  type="button"
                                                  onClick={() => handleToggleImplantRehabType(row.id, impSub.id, opt)}
                                                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold border transition cursor-pointer shadow-2xs ${
                                                    isSel ? "bg-sky-600 text-white border-sky-700" : "border-slate-300 bg-white text-slate-600"
                                                  }`}
                                                >
                                                  {isSel ? "✓ " : "+ "}
                                                  {opt}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>

                                        <div className="rounded-xl bg-white p-2.5 border border-slate-200 shadow-2xs">
                                          <label className="block text-[10px] font-extrabold uppercase text-slate-700 mb-1">
                                            Specific Implant / Tooth Number:
                                          </label>
                                          <div className="flex items-center gap-1.5">
                                            <input
                                              type="text"
                                              placeholder="Enter tooth # (e.g. 46, 36, 11, 21)..."
                                              value={impSub.toothNo || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "toothNo", e.target.value)}
                                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono font-bold outline-none focus:border-sky-600 text-slate-900"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => setImplantToothTarget({ rowId: row.id, subId: impSub.id })}
                                              title="Pick from Dental Arch Selector"
                                              className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-sky-50 text-slate-600 hover:text-sky-700 cursor-pointer shadow-2xs"
                                            >
                                              <Grid className="size-3.5" />
                                            </button>
                                          </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                          <div>
                                            <div className="flex justify-between items-center mb-1">
                                              <label className="block text-[10px] font-bold uppercase text-slate-500">
                                                Implant Company
                                              </label>
                                              <select
                                                value={impSub.companyName || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "companyName", e.target.value)}
                                                className="text-[9px] font-bold text-sky-700 bg-transparent border-none outline-none cursor-pointer"
                                              >
                                                <option value="">▼ Select</option>
                                                {availableCompanies.map((c) => (
                                                  <option key={c} value={c}>{c}</option>
                                                ))}
                                              </select>
                                            </div>
                                            <input
                                              type="text"
                                              placeholder="Type or pick company..."
                                              value={impSub.companyName || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "companyName", e.target.value)}
                                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold outline-none focus:border-sky-600 shadow-2xs"
                                            />
                                          </div>

                                          <div>
                                            <div className="flex justify-between items-center mb-1">
                                              <label className="block text-[10px] font-bold uppercase text-sky-800">
                                                Implant System
                                              </label>
                                              {availableSystems.length > 0 && (
                                                <select
                                                  value={impSub.implantSystem || ""}
                                                  onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "implantSystem", e.target.value)}
                                                  className="text-[9px] font-bold text-sky-700 bg-transparent border-none outline-none cursor-pointer"
                                                >
                                                  <option value="">▼ Autofetch</option>
                                                  {availableSystems.map((s) => (
                                                    <option key={s} value={s}>{s}</option>
                                                  ))}
                                                </select>
                                              )}
                                            </div>
                                            <input
                                              type="text"
                                              placeholder={availableSystems.length > 0 ? "Select or type system..." : "e.g. blueSKY / TS III"}
                                              value={impSub.implantSystem || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "implantSystem", e.target.value)}
                                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-sky-700 outline-none focus:border-sky-600 shadow-2xs"
                                            />
                                          </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                          <div>
                                            <div className="flex justify-between items-center mb-1">
                                              <label className="block text-[10px] font-bold uppercase text-slate-500">
                                                Implant Size
                                              </label>
                                              {availableSizes.length > 0 && (
                                                <select
                                                  value={impSub.size || ""}
                                                  onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "size", e.target.value)}
                                                  className="text-[9px] font-bold text-sky-700 bg-transparent border-none outline-none cursor-pointer"
                                                >
                                                  <option value="">▼ Pick Size</option>
                                                  {availableSizes.map((sz) => (
                                                    <option key={sz} value={sz}>{sz}</option>
                                                  ))}
                                                </select>
                                              )}
                                            </div>
                                            <input
                                              type="text"
                                              placeholder="e.g. Ø 4.0 x 10 mm"
                                              value={impSub.size || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "size", e.target.value)}
                                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono font-bold outline-none focus:border-sky-600 shadow-2xs"
                                            />
                                          </div>

                                          <div>
                                            <div className="flex justify-between items-center mb-1">
                                              <label className="block text-[10px] font-bold uppercase text-slate-500">
                                                Abutment Type
                                              </label>
                                              <select
                                                value={impSub.abutmentType || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "abutmentType", e.target.value)}
                                                className="text-[9px] font-bold text-sky-700 bg-transparent border-none outline-none cursor-pointer"
                                              >
                                                <option value="">▼ Select</option>
                                                {availableAbutments.map((ab) => (
                                                  <option key={ab} value={ab}>{ab}</option>
                                                ))}
                                              </select>
                                            </div>
                                            <input
                                              type="text"
                                              placeholder="Straight / Angled..."
                                              value={impSub.abutmentType || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "abutmentType", e.target.value)}
                                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                            />
                                          </div>
                                        </div>

                                        <div>
                                          <div className="flex justify-between items-center mb-1">
                                            <label className="block text-[10px] font-bold uppercase text-slate-500">
                                              Prosthesis Type
                                            </label>
                                            <select
                                              value={impSub.prosthesisType || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "prosthesisType", e.target.value)}
                                              className="text-[9px] font-bold text-sky-700 bg-transparent border-none outline-none cursor-pointer"
                                            >
                                              <option value="">▼ Select</option>
                                              {availableProsthesis.map((pr) => (
                                                <option key={pr} value={pr}>{pr}</option>
                                              ))}
                                            </select>
                                          </div>
                                          <input
                                            type="text"
                                            placeholder="Screw-Retained Crown..."
                                            value={impSub.prosthesisType || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "prosthesisType", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>

                                        <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3 space-y-1 shadow-2xs">
                                          <div className="flex justify-between items-center">
                                            <label className="block text-[10px] font-extrabold uppercase text-blue-900 flex items-center gap-1">
                                              <Scissors className="size-3" />
                                              Suture Material Used
                                            </label>
                                            <select
                                              value={impSub.sutureMaterial || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "sutureMaterial", e.target.value)}
                                              className="text-[9px] font-bold text-blue-700 bg-transparent border-none outline-none cursor-pointer"
                                            >
                                              <option value="">▼ Pick Suture</option>
                                              {availableSutures.map((sut) => (
                                                <option key={sut} value={sut}>{sut}</option>
                                              ))}
                                            </select>
                                          </div>
                                          <input
                                            type="text"
                                            placeholder="e.g. Vicryl 3-0, Prolene 5-0..."
                                            value={impSub.sutureMaterial || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "sutureMaterial", e.target.value)}
                                            className="w-full rounded-lg border border-blue-200 bg-white px-3 py-1 text-xs outline-none focus:border-blue-600"
                                          />
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                          <div>
                                            <div className="flex justify-between items-center mb-1">
                                              <label className="block text-[10px] font-bold uppercase text-emerald-800 flex items-center gap-1">
                                                <Layers className="size-3" />
                                                Bone Graft
                                              </label>
                                              <select
                                                value={impSub.boneGraft || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "boneGraft", e.target.value)}
                                                className="text-[9px] font-bold text-emerald-700 bg-transparent border-none outline-none cursor-pointer"
                                              >
                                                <option value="">▼ Select</option>
                                                {availableGrafts.map((g) => (
                                                  <option key={g} value={g}>{g}</option>
                                                ))}
                                              </select>
                                            </div>
                                            <input
                                              type="text"
                                              placeholder="Search/Type Graft..."
                                              value={impSub.boneGraft || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "boneGraft", e.target.value)}
                                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-emerald-600 shadow-2xs"
                                            />
                                          </div>

                                          <div>
                                            <div className="flex justify-between items-center mb-1">
                                              <label className="block text-[10px] font-bold uppercase text-purple-800 flex items-center gap-1">
                                                <Layers className="size-3" />
                                                Membrane
                                              </label>
                                              <select
                                                value={impSub.membrane || ""}
                                                onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "membrane", e.target.value)}
                                                className="text-[9px] font-bold text-purple-700 bg-transparent border-none outline-none cursor-pointer"
                                              >
                                                <option value="">▼ Select</option>
                                                {availableMembranes.map((m) => (
                                                  <option key={m} value={m}>{m}</option>
                                                ))}
                                              </select>
                                            </div>
                                            <input
                                              type="text"
                                              placeholder="Search/Type Membrane..."
                                              value={impSub.membrane || ""}
                                              onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "membrane", e.target.value)}
                                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-purple-600 shadow-2xs"
                                            />
                                          </div>
                                        </div>

                                        <div>
                                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                            Surgical Notes / Insertion Torque
                                          </label>
                                          <input
                                            type="text"
                                            placeholder="e.g. Torque: 35 Ncm, GBR done, healing cap placed..."
                                            value={impSub.otherNotes || ""}
                                            onChange={(e) => handleUpdateImplantSubField(row.id, impSub.id, "otherNotes", e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-sky-600 shadow-2xs"
                                          />
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                                  <button
                                    type="button"
                                    onClick={() => handleAddImplantSubEntry(row.id)}
                                    className="text-xs font-bold text-sky-700 hover:underline cursor-pointer"
                                  >
                                    + Add Another Implant Site
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setOpenImplantRowId(null)}
                                    className="px-5 py-2 bg-sky-600 text-white rounded-xl font-bold text-xs hover:bg-sky-700 shadow-xs cursor-pointer"
                                  >
                                    Done
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Post-Op Sheet Selector */}
                          <td className="p-3">
                            <select
                              value={row.postOpType || "extraction"}
                              onChange={(e) => handleUpdateRow(row.id, "postOpType", e.target.value)}
                              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium outline-none focus:border-blue-600 shadow-2xs"
                            >
                              <option value="extraction">Extraction Instructions</option>
                              <option value="rct">RCT Instructions</option>
                              <option value="scaling">Scaling / Cleaning</option>
                              <option value="restoration">Restoration / Cement</option>
                              <option value="flap">Flap Surgery</option>
                              <option value="denture">Denture / कवळी</option>
                              <option value="sinus">Implant / Sinus Lift</option>
                            </select>
                          </td>

                          {/* Next Appointment */}
                          <td className="p-3">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="date"
                                value={row.nextAppointmentDate}
                                onChange={(e) => handleUpdateRow(row.id, "nextAppointmentDate", e.target.value)}
                                className="w-32 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold outline-none focus:border-blue-600 shadow-2xs"
                              />
                              <select
                                value={row.nextAppointmentSlot}
                                onChange={(e) => handleUpdateRow(row.id, "nextAppointmentSlot", e.target.value)}
                                className="flex-1 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-[10px] outline-none focus:border-blue-600 font-mono font-bold shadow-2xs"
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

                          <td className="p-3 text-right">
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

            {/* Treatment Status Section with Follow-Up Button */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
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
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-4 gap-3">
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
          if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        }}
      />

      {/* Tooth Arch Selector Modal for Implant Sites */}
      {implantToothTarget && (
        <ToothSelectorModal
          isOpen={Boolean(implantToothTarget)}
          onClose={() => setImplantToothTarget(null)}
          initialValue={
            workLogRows
              .find((r) => r.id === implantToothTarget.rowId)
              ?.implants?.find((it) => it.id === implantToothTarget.subId)?.toothNo || ""
          }
          onSelectTeeth={(teethStr) => {
            if (implantToothTarget) {
              handleUpdateImplantSubField(
                implantToothTarget.rowId,
                implantToothTarget.subId,
                "toothNo",
                teethStr
              );
            }
          }}
        />
      )}

      {/* View / Printable Work Log & Post-Op Instructions Modal */}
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
                      <p><span className="text-muted-foreground">तारीख:</span> {viewingRecord.date}</p>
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