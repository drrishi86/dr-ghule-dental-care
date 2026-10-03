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
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  Patient,
  WorkdoneItem,
  syncPatientsFromCloud,
  AppointmentRecord,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { generateAndSharePDF } from "@/lib/pdfShare";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { FollowUpModal } from "@/components/FollowUpModal";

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
  size?: string;
  abutmentType?: string;
  prosthesisType?: string;
  boneGraft?: string;
  membrane?: string;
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

  // Modal & Search controls
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [viewingRecord, setViewingRecord] = useState<WorkdoneItem | null>(null);
  const [activePostOpKey, setActivePostOpKey] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSharingPdf, setIsSharingPdf] = useState(false);

  // Clinical Popups State
  const [openEndoRowId, setOpenEndoRowId] = useState<string | null>(null);
  const [openImplantRowId, setOpenImplantRowId] = useState<string | null>(null);

  // Master Libraries fetched from settings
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

  // Centralized Follow-Up Modal State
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
          size: "",
          abutmentType: "",
          prosthesisType: "",
          boneGraft: "",
          membrane: "",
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

  // Fetch live patients, treatment plans, workdone records, and implant libraries
  useEffect(() => {
    async function loadCloudData() {
      try {
        const cloudPts = await syncPatientsFromCloud();
        if (cloudPts && cloudPts.length > 0) {
          setPatients(cloudPts);
        }

        const { data: plansData } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });
        if (plansData) {
          localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(plansData));
        }

        // Fetch libraries from settings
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

  const openNewWorkdone = (patIdToUse?: string) => {
    const pId = patIdToUse || selectedPatientId || getActivePatientId() || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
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
            size: "",
            abutmentType: "",
            prosthesisType: "",
            boneGraft: "",
            membrane: "",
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
    const checkAndTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const shouldAutoOpen = localStorage.getItem("clinic_auto_open_workdone") === "true";
      if (shouldAutoOpen) {
        localStorage.removeItem("clinic_auto_open_workdone");
        openNewWorkdone(lockedId || "");
      }
    };
    checkAndTrigger();
    window.addEventListener("clinic_trigger_workdone_modal", checkAndTrigger);
    return () => window.removeEventListener("clinic_trigger_workdone_modal", checkAndTrigger);
  }, []);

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
            id: `imp_item_${Date.now()}_1`,
            toothNo: "",
            rehabTypes: ["Single Tooth"],
            companyName: "",
            size: "",
            abutmentType: "",
            prosthesisType: "",
            boneGraft: "",
            membrane: "",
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
    setWorkLogRows(
      workLogRows.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  // Endo Updates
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

  // Implant Multi-Row & Field Handlers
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
                size: "",
                abutmentType: "",
                prosthesisType: "",
                boneGraft: "",
                membrane: "",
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
            implants: currentImplants.map((item) =>
              item.id === impSubId ? { ...item, [field]: value } : item
            ),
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

          // Endo Notes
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

          // Implant Notes
          const impList = r.implants || [];
          const activeImplants = impList.filter(
            (imp) =>
              imp.toothNo ||
              imp.companyName ||
              imp.size ||
              imp.abutmentType ||
              imp.prosthesisType ||
              imp.boneGraft ||
              imp.membrane ||
              imp.otherNotes
          );

          if (activeImplants.length > 0) {
            const serializedImpEntries = activeImplants.map((imp, impIdx) => {
              const impParts: string[] = [];
              if (imp.toothNo) impParts.push(`Tooth/Site #${imp.toothNo}`);
              if (imp.rehabTypes && imp.rehabTypes.length > 0) {
                impParts.push(`Rehab: ${imp.rehabTypes.join(", ")}`);
              }
              if (imp.companyName) impParts.push(`System: ${imp.companyName}`);
              if (imp.size) impParts.push(`Size: ${imp.size}`);
              if (imp.abutmentType) impParts.push(`Abutment: ${imp.abutmentType}`);
              if (imp.prosthesisType) impParts.push(`Prosthesis: ${imp.prosthesisType}`);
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
    <div className="space-y-4">
      {/* Print Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-postop, #printable-postop * {
            visibility: visible;
          }
          #printable-postop {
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

      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <CheckSquare className="size-5 text-primary" />
            Workdone Manager & Clinical Work Log
          </h1>
          <p className="text-xs text-muted-foreground">
            Specialized Endo & Implant Modules (Grafts, Membranes, Abutments), tooth-by-tooth procedures log, Marathi post-op instructions sheet, and cloud sync.
          </p>
        </div>
        <button
          onClick={() => openNewWorkdone()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-95 transition cursor-pointer"
        >
          <Plus className="size-4" />
          + Add Workdone
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search work done by patient name, registration ID, or procedure..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        {searchTerm && (
          <button onClick={() => setSearchTerm("")} className="text-muted-foreground hover:text-foreground cursor-pointer">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Recorded Work Log Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Workdone Description</th>
                <th className="px-4 py-3">Next Appointment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions & Post-Op Sheets</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing workdone records from cloud...
                  </td>
                </tr>
              ) : filteredWorkdone.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No clinical work recorded yet. Click &quot;+ Add Workdone&quot; to log treatment.
                  </td>
                </tr>
              ) : (
                filteredWorkdone.map((record) => {
                  const pat = patients.find((p) => String(p.id) === String(record.patientId)) || patients[0];
                  return (
                    <tr key={record.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{record.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{pat?.registrationId || record.registrationId || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || record.patientName || "Unknown"}</td>
                      <td className="px-4 py-3 text-foreground">{record.procedureDone}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {record.nextAppointmentDate ? (
                          <span className="inline-flex items-center gap-1 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-bold px-2 py-0.5 text-[11px]">
                            <CalendarCheck className="size-3" />
                            {record.nextAppointmentDate} {record.nextAppointmentSlot}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            record.status === "Completed"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {record.status === "Completed" ? "Completed" : "Pending"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          {/* Post-Op Sheet Button */}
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
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 px-2 py-1 text-[11px] font-bold text-indigo-600 transition cursor-pointer"
                          >
                            <FileText className="size-3" />
                            <span>Post-Op Sheet</span>
                          </button>

                          {/* Centralized ActionSuiteButtons Component */}
                          <ActionSuiteButtons
                            onView={() => setViewingRecord(record)}
                            onEdit={() => {
                              setEditingRecordId(record.id);
                              setSelectedPatientId(record.patientId);
                              setWorkLogRows([
                                {
                                  id: `wrow_${Date.now()}`,
                                  date: record.date,
                                  procedureDone: record.procedureDone,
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
                                      size: "",
                                      abutmentType: "",
                                      prosthesisType: "",
                                      boneGraft: "",
                                      membrane: "",
                                      otherNotes: "",
                                    },
                                  ],
                                  nextAppointmentDate: record.nextAppointmentDate || "",
                                  nextAppointmentSlot: record.nextAppointmentSlot || "10:00 AM",
                                  postOpType: "extraction",
                                },
                              ]);
                              setTreatmentStatus((record.status as any) || "Pending");
                              loadPlannedProceduresForPatient(record.patientId);
                              setIsModalOpen(true);
                            }}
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

      {/* Add Workdone Modal with Endo & Implant Modules */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-6xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <CheckSquare className="size-4 text-primary" />
                  {editingRecordId ? "Edit Workdone Entry" : "Add Workdone & Treatment Log"}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Record procedures performed, access specialized Endo & Implant modules, sync next appointment, and select post-op instructions sheet.
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Header & Directory Search */}
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block font-bold text-foreground mb-1">
                  Patient Name (Locked In)
                </label>
                {activePatient ? (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-primary">{activePatient.name}</span>
                    <span className="font-mono text-muted-foreground text-xs">({activePatient.registrationId})</span>
                    <span className="text-muted-foreground text-xs">· {activePatient.age} yrs · {activePatient.gender}</span>
                  </div>
                ) : (
                  <p className="text-muted-foreground">Select a patient from directory:</p>
                )}
              </div>

              <div className="w-full sm:w-64">
                <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">
                  Search Patient Directory
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => handlePatientSelectChange(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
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

            {/* Quick Suggestions from Planned Procedures */}
            {plannedProcedures.length > 0 && (
              <div className="rounded-xl border border-border/80 bg-muted/20 p-2.5 space-y-1.5">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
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
                      className="rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 px-2 py-1 text-[11px] font-semibold text-primary transition cursor-pointer"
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
                <span className="font-bold text-foreground">Workdone Details</span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/20 cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  + Add Row
                </button>
              </div>

              <div className="rounded-xl border border-border overflow-visible">
                <table className="w-full text-left">
                  <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                    <tr>
                      <th className="p-2.5 w-10">#</th>
                      <th className="p-2.5 w-28">Date</th>
                      <th className="p-2.5">Workdone Description</th>
                      <th className="p-2.5 w-32">Endo Module</th>
                      <th className="p-2.5 w-32">Implant Module</th>
                      <th className="p-2.5 w-40">Post-Op Sheet</th>
                      <th className="p-2.5 w-48">Next Appointment</th>
                      <th className="p-2.5 w-8 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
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
                          imp.size ||
                          imp.abutmentType ||
                          imp.prosthesisType ||
                          imp.boneGraft ||
                          imp.membrane ||
                          imp.otherNotes
                      );

                      return (
                        <tr key={row.id}>
                          <td className="p-2.5 font-mono text-muted-foreground">{idx + 1}</td>
                          <td className="p-2.5">
                            <input
                              type="date"
                              value={row.date}
                              onChange={(e) => handleUpdateRow(row.id, "date", e.target.value)}
                              className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus:border-primary"
                            />
                          </td>
                          <td className="p-2.5">
                            <input
                              type="text"
                              placeholder="e.g. Tooth #46 implant placed / BMP done..."
                              value={row.procedureDone}
                              onChange={(e) => handleUpdateRow(row.id, "procedureDone", e.target.value)}
                              className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-primary"
                            />
                          </td>

                          {/* 1. ENDO MODULE COLUMN */}
                          <td className="p-2.5 relative">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenEndoRowId(isEndoOpen ? null : row.id);
                                if (!isEndoOpen) setOpenImplantRowId(null);
                              }}
                              className={`w-full inline-flex items-center justify-between gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                hasEndoData
                                  ? "bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300"
                                  : "border-border bg-background text-muted-foreground hover:bg-muted"
                              }`}
                            >
                              <span className="flex items-center gap-1">
                                <Activity className="size-3 text-purple-600" />
                                {hasEndoData ? "Endo Recorded" : "Endo Module"}
                              </span>
                              <ChevronDown className={`size-3 transition-transform ${isEndoOpen ? "rotate-180" : ""}`} />
                            </button>

                            {isEndoOpen && (
                              <div className="absolute right-0 top-full z-50 mt-1 w-96 rounded-2xl border border-purple-300 bg-card p-4 shadow-2xl space-y-3 dark:border-purple-800">
                                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                  <span className="font-bold text-xs text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                                    <Activity className="size-3.5" />
                                    Endodontic Clinical Log
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setOpenEndoRowId(null)}
                                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                                  >
                                    <X className="size-3.5" />
                                  </button>
                                </div>

                                <div className="space-y-2 text-xs">
                                  <div>
                                    <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                      1. Access Opening:
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. Triangular / Trapezoidal / Modified..."
                                      value={row.endo?.accessOpening || ""}
                                      onChange={(e) => handleUpdateEndoField(row.id, "accessOpening", e.target.value)}
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-500"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                      2. Working Length (WL):
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. MB: 21mm, ML: 21mm, D: 20.5mm"
                                      value={row.endo?.workingLength || ""}
                                      onChange={(e) => handleUpdateEndoField(row.id, "workingLength", e.target.value)}
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-500"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="block text-[10px] font-bold text-muted-foreground">
                                      3. Irrigation:
                                    </label>
                                    <div className="flex flex-wrap gap-1">
                                      {DEFAULT_IRRIGATION_SOLUTIONS.map((sol) => {
                                        const isSelected = (row.endo?.irrigationSolutions || []).includes(sol);
                                        return (
                                          <button
                                            key={sol}
                                            type="button"
                                            onClick={() => handleToggleIrrigationSolution(row.id, sol)}
                                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold border transition cursor-pointer ${
                                              isSelected
                                                ? "bg-purple-600 text-white border-purple-700"
                                                : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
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
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-500 mt-1"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                      4. Obturation (Obt-):
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. 25/04 GP, AH Plus Sealer"
                                      value={row.endo?.obturation || ""}
                                      onChange={(e) => handleUpdateEndoField(row.id, "obturation", e.target.value)}
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-500"
                                    />
                                  </div>
                                </div>

                                <div className="flex justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setOpenEndoRowId(null)}
                                    className="rounded-lg bg-purple-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-purple-700 cursor-pointer"
                                  >
                                    Done
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* 2. IMPLANT MODULE COLUMN (MULTI-ROW & AUTOFETCH) */}
                          <td className="p-2.5 relative">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenImplantRowId(isImplantOpen ? null : row.id);
                                if (!isImplantOpen) setOpenEndoRowId(null);
                              }}
                              className={`w-full inline-flex items-center justify-between gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                hasImplantData
                                  ? "bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300"
                                  : "border-border bg-background text-muted-foreground hover:bg-muted"
                              }`}
                            >
                              <span className="flex items-center gap-1">
                                <Wrench className="size-3 text-sky-600" />
                                {hasImplantData
                                  ? `Implant (${(row.implants || []).length})`
                                  : "Implant Module"}
                              </span>
                              <ChevronDown className={`size-3 transition-transform ${isImplantOpen ? "rotate-180" : ""}`} />
                            </button>

                            {/* Implant Popup Panel */}
                            {isImplantOpen && (
                              <div className="absolute right-0 top-full z-50 mt-1 w-[520px] max-h-[85vh] overflow-y-auto rounded-2xl border border-sky-300 bg-card p-4 shadow-2xl space-y-3 dark:border-sky-800">
                                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-xs text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                                      <Wrench className="size-3.5" />
                                      Implant Clinical Specifications
                                    </span>
                                    <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full">
                                      {(row.implants || []).length} Implant Site(s)
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleAddImplantSubEntry(row.id)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-2.5 py-1 text-[10px] font-bold transition cursor-pointer"
                                    >
                                      <Plus className="size-3" />
                                      Add Another Implant
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setOpenImplantRowId(null)}
                                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                                    >
                                      <X className="size-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* List of Implant Sites in this Visit */}
                                <div className="space-y-4">
                                  {(row.implants || []).map((impSub, subIdx) => {
                                    // Matched Company from Master Library for autofetch
                                    const matchedLib = implantLibraries.find(
                                      (m: any) =>
                                        (m.companyName || "").toLowerCase().trim() ===
                                        (impSub.companyName || "").toLowerCase().trim()
                                    );

                                    // Extract options parsed from comma/pipe in library
                                    const availableSizes = matchedLib?.sizes
                                      ? matchedLib.sizes.split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)
                                      : [];

                                    const availableAbutments = matchedLib?.abutmentTypes
                                      ? matchedLib.abutmentTypes.split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)
                                      : [
                                          "Straight Abutment",
                                          "Angled Abutment (15°)",
                                          "Angled Abutment (25°)",
                                          "Multi-Unit Abutment (MUA)",
                                          "Custom Titanium Abutment",
                                          "Zirconia Abutment",
                                          "Healing Cap",
                                        ];

                                    const availableProsthesis = matchedLib?.prosthesisTypes
                                      ? matchedLib.prosthesisTypes.split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)
                                      : [
                                          "Screw-Retained Crown",
                                          "Cement-Retained Crown",
                                          "Screw-Retained Bridge",
                                          "Hybrid Malo Bridge",
                                          "All-on-4 / All-on-6",
                                          "Overdenture",
                                        ];

                                    return (
                                      <div
                                        key={impSub.id}
                                        className="rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/30 dark:bg-sky-950/20 p-3 space-y-2.5 relative"
                                      >
                                        <div className="flex items-center justify-between border-b border-sky-100 pb-1.5">
                                          <span className="font-bold text-[11px] text-sky-800 dark:text-sky-300">
                                            Site #{subIdx + 1} {impSub.toothNo ? `— Tooth #${impSub.toothNo}` : ""}
                                          </span>

                                          {(row.implants || []).length > 1 && (
                                            <button
                                              type="button"
                                              onClick={() => handleRemoveImplantSubEntry(row.id, impSub.id)}
                                              className="text-rose-600 hover:text-rose-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                            >
                                              <Trash2 className="size-3" />
                                              Remove Site
                                            </button>
                                          )}
                                        </div>

                                        {/* 1. Type of Implant Rehabilitation */}
                                        <div>
                                          <label className="block text-[10px] font-bold text-muted-foreground mb-1">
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
                                                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold border transition cursor-pointer ${
                                                    isSel
                                                      ? "bg-sky-600 text-white border-sky-700 shadow-2xs"
                                                      : "border-border bg-background text-muted-foreground hover:bg-muted"
                                                  }`}
                                                >
                                                  {isSel ? "✓ " : "+ "}
                                                  {opt}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>

                                        {/* SPECIFIC TOOTH / SITE INPUT BOX (Directly Below Top Line) */}
                                        <div className="rounded-lg bg-background p-2 border border-border space-y-1">
                                          <div className="flex items-center justify-between">
                                            <label className="block text-[10px] font-bold text-foreground">
                                              Specific Implant / Tooth Number(s):
                                            </label>
                                            <span className="text-[9px] text-muted-foreground font-semibold">
                                              e.g. 46 or 11, 21
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            <input
                                              type="text"
                                              placeholder="Enter tooth # (e.g. 46, 36, 11, 21)..."
                                              value={impSub.toothNo || ""}
                                              onChange={(e) =>
                                                handleUpdateImplantSubField(
                                                  row.id,
                                                  impSub.id,
                                                  "toothNo",
                                                  e.target.value
                                                )
                                              }
                                              className="flex-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-mono font-bold outline-none focus:border-sky-500"
                                            />
                                            {/* Quick Tooth Pills */}
                                            <div className="flex gap-1">
                                              {["16", "26", "36", "46", "11", "21"].map((t) => (
                                                <button
                                                  key={t}
                                                  type="button"
                                                  onClick={() =>
                                                    handleUpdateImplantSubField(
                                                      row.id,
                                                      impSub.id,
                                                      "toothNo",
                                                      t
                                                    )
                                                  }
                                                  className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded border border-border hover:bg-sky-100 hover:text-sky-800 cursor-pointer"
                                                >
                                                  #{t}
                                                </button>
                                              ))}
                                            </div>
                                          </div>
                                        </div>

                                        {/* 2. Implant Company & Implant Size with Autofetch */}
                                        <div className="grid grid-cols-2 gap-2">
                                          <div>
                                            <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                              Implant Company:
                                            </label>
                                            <div className="relative">
                                              <input
                                                type="text"
                                                list={`company-list-${impSub.id}`}
                                                placeholder="Search or select company..."
                                                value={impSub.companyName || ""}
                                                onChange={(e) =>
                                                  handleUpdateImplantSubField(
                                                    row.id,
                                                    impSub.id,
                                                    "companyName",
                                                    e.target.value
                                                  )
                                                }
                                                className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-sky-500 font-semibold"
                                              />
                                              <datalist id={`company-list-${impSub.id}`}>
                                                {implantLibraries.map((c: any) => (
                                                  <option key={c.id} value={c.companyName} />
                                                ))}
                                              </datalist>
                                            </div>
                                          </div>

                                          <div>
                                            <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                              Implant Size:
                                            </label>
                                            <div className="relative">
                                              <input
                                                type="text"
                                                list={`size-list-${impSub.id}`}
                                                placeholder={
                                                  availableSizes.length > 0
                                                    ? "Autofetched sizes..."
                                                    : "e.g. Ø 4.0 x 10 mm"
                                                }
                                                value={impSub.size || ""}
                                                onChange={(e) =>
                                                  handleUpdateImplantSubField(
                                                    row.id,
                                                    impSub.id,
                                                    "size",
                                                    e.target.value
                                                  )
                                                }
                                                className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-sky-500 font-mono"
                                              />
                                              <datalist id={`size-list-${impSub.id}`}>
                                                {availableSizes.map((s: string) => (
                                                  <option key={s} value={s} />
                                                ))}
                                              </datalist>
                                            </div>
                                          </div>
                                        </div>

                                        {/* 3. Abutment Type & Prosthesis Type with Autofetch */}
                                        <div className="grid grid-cols-2 gap-2">
                                          <div>
                                            <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                              Abutment Type:
                                            </label>
                                            <input
                                              type="text"
                                              list={`abutment-list-${impSub.id}`}
                                              placeholder="Straight / Angled / MUA..."
                                              value={impSub.abutmentType || ""}
                                              onChange={(e) =>
                                                handleUpdateImplantSubField(
                                                  row.id,
                                                  impSub.id,
                                                  "abutmentType",
                                                  e.target.value
                                                )
                                              }
                                              className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-sky-500"
                                            />
                                            <datalist id={`abutment-list-${impSub.id}`}>
                                              {availableAbutments.map((a: string) => (
                                                <option key={a} value={a} />
                                              ))}
                                            </datalist>
                                          </div>

                                          <div>
                                            <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                              Prosthesis Type:
                                            </label>
                                            <input
                                              type="text"
                                              list={`prosthesis-list-${impSub.id}`}
                                              placeholder="Screw-Retained Crown..."
                                              value={impSub.prosthesisType || ""}
                                              onChange={(e) =>
                                                handleUpdateImplantSubField(
                                                  row.id,
                                                  impSub.id,
                                                  "prosthesisType",
                                                  e.target.value
                                                )
                                              }
                                              className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-sky-500"
                                            />
                                            <datalist id={`prosthesis-list-${impSub.id}`}>
                                              {availableProsthesis.map((p: string) => (
                                                <option key={p} value={p} />
                                              ))}
                                            </datalist>
                                          </div>
                                        </div>

                                        {/* 4. Bone Graft & Membrane with Autofetch */}
                                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                                          <div>
                                            <label className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-400 mb-0.5 flex items-center gap-1">
                                              <Layers className="size-3" />
                                              Bone Graft:
                                            </label>
                                            <input
                                              type="text"
                                              list={`bonegraft-list-${impSub.id}`}
                                              placeholder="e.g. Bio-Oss 0.5g / NovaBone..."
                                              value={impSub.boneGraft || ""}
                                              onChange={(e) =>
                                                handleUpdateImplantSubField(
                                                  row.id,
                                                  impSub.id,
                                                  "boneGraft",
                                                  e.target.value
                                                )
                                              }
                                              className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-emerald-600 font-semibold"
                                            />
                                            <datalist id={`bonegraft-list-${impSub.id}`}>
                                              {boneGraftLibraries.map((bg: any) => (
                                                <option
                                                  key={bg.id}
                                                  value={`${bg.brand} (${bg.type} ${bg.details || ""})`.trim()}
                                                />
                                              ))}
                                            </datalist>
                                          </div>

                                          <div>
                                            <label className="block text-[10px] font-bold text-purple-700 dark:text-purple-400 mb-0.5 flex items-center gap-1">
                                              <Layers className="size-3" />
                                              Membrane:
                                            </label>
                                            <input
                                              type="text"
                                              list={`membrane-list-${impSub.id}`}
                                              placeholder="e.g. Bio-Gide 13x25mm..."
                                              value={impSub.membrane || ""}
                                              onChange={(e) =>
                                                handleUpdateImplantSubField(
                                                  row.id,
                                                  impSub.id,
                                                  "membrane",
                                                  e.target.value
                                                )
                                              }
                                              className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-600 font-semibold"
                                            />
                                            <datalist id={`membrane-list-${impSub.id}`}>
                                              {membraneLibraries.map((mem: any) => (
                                                <option
                                                  key={mem.id}
                                                  value={`${mem.brand} (${mem.type} ${mem.details || ""})`.trim()}
                                                />
                                              ))}
                                            </datalist>
                                          </div>
                                        </div>

                                        {/* 5. Additional Surgical / Prosthetic Notes */}
                                        <div>
                                          <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                            Additional Notes / Torque:
                                          </label>
                                          <input
                                            type="text"
                                            placeholder="e.g. Insertion Torque: 35 Ncm, GBR done, healing cap placed, ISQ: 74..."
                                            value={impSub.otherNotes || ""}
                                            onChange={(e) =>
                                              handleUpdateImplantSubField(
                                                row.id,
                                                impSub.id,
                                                "otherNotes",
                                                e.target.value
                                              )
                                            }
                                            className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-sky-500"
                                          />
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                                  <button
                                    type="button"
                                    onClick={() => handleAddImplantSubEntry(row.id)}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:text-sky-800 cursor-pointer"
                                  >
                                    <Plus className="size-3.5" />
                                    + Add Another Implant Site
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setOpenImplantRowId(null)}
                                    className="rounded-lg bg-sky-600 px-4 py-1 text-[11px] font-bold text-white hover:bg-sky-700 cursor-pointer shadow-xs"
                                  >
                                    Done
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Post-Op Template Selector Column */}
                          <td className="p-2.5">
                            <select
                              value={row.postOpType || "extraction"}
                              onChange={(e) => handleUpdateRow(row.id, "postOpType", e.target.value)}
                              className="w-full rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-semibold text-primary outline-none focus:border-primary cursor-pointer"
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

                          {/* Next Appointment Column */}
                          <td className="p-2.5">
                            <div className="flex items-center gap-1">
                              <input
                                type="date"
                                value={row.nextAppointmentDate}
                                onChange={(e) => handleUpdateRow(row.id, "nextAppointmentDate", e.target.value)}
                                className="rounded-lg border border-border bg-background px-1.5 py-1 text-[11px] outline-none focus:border-primary"
                              />
                              <select
                                value={row.nextAppointmentSlot}
                                onChange={(e) => handleUpdateRow(row.id, "nextAppointmentSlot", e.target.value)}
                                className="rounded-lg border border-border bg-background px-1 py-1 text-[10px] outline-none focus:border-primary"
                              >
                                <option value="10:00 AM">10:00 AM</option>
                                <option value="11:00 AM">11:00 AM</option>
                                <option value="05:00 PM">05:00 PM</option>
                                <option value="06:00 PM">06:00 PM</option>
                                <option value="07:00 PM">07:00 PM</option>
                              </select>
                            </div>
                          </td>

                          <td className="p-2.5 text-right">
                            {workLogRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(row.id)}
                                className="text-destructive hover:opacity-80 p-1 cursor-pointer"
                              >
                                <X className="size-3.5" />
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
            <div className="rounded-xl border border-border bg-muted/20 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-bold text-foreground block">Treatment Status</span>
                <span className="text-[11px] text-muted-foreground">
                  Treatment Pending syncs with Dashboard Pending Patients counter.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTreatmentStatus("Pending")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                    treatmentStatus === "Pending"
                      ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                      : "border-border bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Treatment Pending
                </button>

                <button
                  type="button"
                  onClick={() => openFollowUp()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-700 px-3.5 py-1.5 text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  <CalendarCheck className="size-3.5" />
                  <span>Follow-Up</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTreatmentStatus("Completed")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                    treatmentStatus === "Completed"
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                      : "border-border bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Total Treatment Completed
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/treatment-plan" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Treatment Plan
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveWorkdone(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Workdone
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveWorkdone(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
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

      {/* View / Printable Work Log & Post-Op Instructions Modal */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 print:p-0 print:bg-transparent print:static print:inset-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[92vh] overflow-y-auto text-xs font-sans print:max-h-none print:overflow-visible print:border-none print:shadow-none print:p-0">
            
            {/* Modal Title Bar */}
            <div className="print:hidden flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                Patient Post-Op Instructions & Work Log
              </h3>
              <button onClick={() => setViewingRecord(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Post-Op Selector Bar */}
            <div className="print:hidden flex items-center gap-2 bg-muted/40 p-2.5 rounded-xl border border-border">
              <span className="font-bold text-[11px] text-muted-foreground">Instruction Sheet:</span>
              <select
                value={activePostOpKey || "extraction"}
                onChange={(e) => setActivePostOpKey(e.target.value)}
                className="bg-card border border-border rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground outline-none cursor-pointer"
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

            {/* Printable Container */}
            <div
              id="printable-postop"
              className="rounded-2xl border border-border/80 bg-background pt-5 p-6 space-y-4 shadow-xs print:border-none print:pt-4 print:p-2 print:shadow-none"
            >
              {/* Top Clinic Header */}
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

              {/* Doctors Two-Column Row */}
              <div className="grid grid-cols-2 gap-4 border-b border-border/60 pb-3 text-xs leading-snug">
                <div className="text-left space-y-0.5">
                  <p className="font-extrabold text-foreground text-sm">
                    डॉ. हृषिकेश घुले
                  </p>
                  <p className="text-[11px] font-semibold text-primary">
                    एम.डी.एस. (रूट कॅनाल तज्ञ)
                  </p>
                  <p className="text-[10px] font-mono text-muted-foreground">
                    रजि. नं. A-१६१३३
                  </p>
                </div>

                <div className="text-right space-y-0.5">
                  <p className="font-extrabold text-foreground text-sm">
                    डॉ. अश्विनी शेप घुले
                  </p>
                  <p className="text-[11px] font-semibold text-primary">
                    बी.डी.एस.
                  </p>
                  <p className="text-[10px] font-mono text-muted-foreground">
                    रजि. नं. A-३५९७६
                  </p>
                </div>
              </div>

              {/* Patient Meta Details */}
              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingRecord.patientId)) || patients[0];
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px]">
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

              {/* Template Content */}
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

              {/* Footer Motto and Doctors Signature at bottom */}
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

            {/* Bottom Actions with PDF & WhatsApp sharing */}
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