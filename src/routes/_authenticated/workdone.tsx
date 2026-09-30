import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  CheckSquare,
  Plus,
  Search,
  Trash2,
  Edit,
  Printer,
  Share2,
  X,
  Lock,
  ArrowLeft,
  Save,
  Eye,
  Calendar,
  CalendarCheck,
  Activity,
  ChevronDown,
  FileText,
  Loader2,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  Patient,
  WorkdoneItem,
  syncPatientsFromCloud,
  upsertPatientToCloud,
  upsertAppointmentToCloud,
  AppointmentRecord,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { generateAndSharePDF } from "@/lib/pdfShare";

export const Route = createFileRoute("/_authenticated/workdone")({
  component: WorkdonePage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";
const APPOINTMENTS_STORAGE_KEY = "clinic_appointments_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";

interface EndoDetails {
  accessOpening?: string;
  workingLength?: string;
  irrigation?: string;
  irrigationSolutions?: string[];
  obturation?: string;
}

interface WorkLogEntry {
  id: string;
  date: string;
  procedureDone: string;
  endo?: EndoDetails;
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

  const [openEndoRowId, setOpenEndoRowId] = useState<string | null>(null);

  // Follow-Up Scheduling Modal States
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);
  const [followUpWorkdoneId, setFollowUpWorkdoneId] = useState<string | null>(null);
  const [followUpSearchTerm, setFollowUpSearchTerm] = useState("");
  const [followUpDate, setFollowUpDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [followUpTimeSlot, setFollowUpTimeSlot] = useState("10:30 AM");
  const [followUpNotes, setFollowUpNotes] = useState("Post-treatment clinical evaluation & checkup");
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  // Owner Delete Password Prompt
  const [deleteRecordId, setDeleteRecordId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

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
      nextAppointmentDate: "",
      nextAppointmentSlot: "10:00 AM",
      postOpType: "extraction",
    },
  ]);
  const [treatmentStatus, setTreatmentStatus] = useState<"Pending" | "Completed">("Pending");
  const [plannedProcedures, setPlannedProcedures] = useState<string[]>([]);

  // Fetch live patients, treatment plans, and workdone records from Supabase on mount
  useEffect(() => {
    async function loadCloudData() {
      try {
        const cloudPts = await syncPatientsFromCloud();
        if (cloudPts && cloudPts.length > 0) {
          setPatients(cloudPts);
        }

        // Fetch treatment plans from cloud to keep planned procedures accurate
        const { data: plansData } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });
        if (plansData) {
          localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(plansData));
        }

        // Fetch workdone records from cloud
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
        nextAppointmentDate: "",
        nextAppointmentSlot: "10:00 AM",
        postOpType: "extraction",
      },
    ]);
    setTreatmentStatus("Pending");
    loadPlannedProceduresForPatient(pId);
    setIsModalOpen(true);
  };

  const openFollowUpModal = (record?: WorkdoneItem) => {
    if (record) {
      const pat = patients.find((p) => String(p.id) === String(record.patientId)) || {
        id: record.patientId,
        name: record.patientName || "Patient",
        registrationId: record.registrationId || "—",
        age: "—",
        gender: "—",
        mobile: "",
      };
      setFollowUpPatient(pat);
      setFollowUpWorkdoneId(record.id);
      if (record.nextAppointmentDate) {
        setFollowUpDate(record.nextAppointmentDate);
      } else {
        const d = new Date();
        d.setDate(d.getDate() + 7);
        setFollowUpDate(d.toISOString().slice(0, 10));
      }
      setFollowUpTimeSlot(record.nextAppointmentSlot || "10:30 AM");
      setFollowUpNotes(`Follow-up for: ${record.procedureDone || "Clinical procedure"}`);
    } else {
      // Triggered from inside "+ Add Workdone" modal between Treatment Pending & Total Treatment Completed
      const defaultPat =
        patients.find((p) => String(p.id) === String(selectedPatientId)) ||
        (patients.length > 0 ? patients[0] : null);
      setFollowUpPatient(defaultPat);
      setFollowUpWorkdoneId(editingRecordId);

      const latestRow = workLogRows[workLogRows.length - 1];
      if (latestRow?.nextAppointmentDate) {
        setFollowUpDate(latestRow.nextAppointmentDate);
      } else {
        const d = new Date();
        d.setDate(d.getDate() + 7);
        setFollowUpDate(d.toISOString().slice(0, 10));
      }
      setFollowUpTimeSlot(latestRow?.nextAppointmentSlot || "10:30 AM");

      const currentProcs = workLogRows
        .map((r) => r.procedureDone.trim())
        .filter(Boolean)
        .join(", ");
      setFollowUpNotes(
        currentProcs
          ? `Follow-up for: ${currentProcs}`
          : "Post-treatment clinical evaluation & checkup"
      );
    }
    setFollowUpSearchTerm("");
    setIsFollowUpModalOpen(true);
  };

  const setQuickFollowUpDays = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setFollowUpDate(d.toISOString().slice(0, 10));
  };

  const handleSaveFollowUp = async () => {
    if (!followUpPatient || !followUpDate) {
      alert("Please select a patient and a valid follow-up date.");
      return;
    }
    setSavingFollowUp(true);
    try {
      const apptId = `appt_fu_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const newFollowUpAppt: AppointmentRecord = {
        id: apptId,
        patientId: followUpPatient.id,
        patientName: followUpPatient.name,
        registrationId: followUpPatient.registrationId,
        date: followUpDate,
        timeSlot: followUpTimeSlot,
        visitType: "Follow-Up",
        status: "Scheduled",
        notes: followUpNotes.trim(),
      };

      await upsertAppointmentToCloud(newFollowUpAppt);

      // Save locally to appointments cache
      try {
        const rawAppts = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
        const list: AppointmentRecord[] = rawAppts ? JSON.parse(rawAppts) : [];
        localStorage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify([newFollowUpAppt, ...list]));
      } catch (err) {
        console.error(err);
      }

      // Also populate the active workLogRow's Next Appointment fields if the Add Workdone modal is open
      if (isModalOpen && workLogRows.length > 0) {
        const lastIdx = workLogRows.length - 1;
        setWorkLogRows(
          workLogRows.map((row, i) =>
            i === lastIdx
              ? {
                  ...row,
                  nextAppointmentDate: followUpDate,
                  nextAppointmentSlot: followUpTimeSlot,
                }
              : row
          )
        );
      }

      // Update patient follow-up metadata
      const matchedPatient = patients.find((p) => String(p.id) === String(followUpPatient.id));
      if (matchedPatient) {
        const updatedPatient: any = {
          ...matchedPatient,
          followUpDate,
          followUpNotes: followUpNotes.trim(),
        };
        await upsertPatientToCloud(updatedPatient);
        const cloudPts = await syncPatientsFromCloud();
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
      }

      // If triggered for an existing saved workdone row, update its nextAppointmentDate too
      if (followUpWorkdoneId) {
        const targetWd = workdoneRecords.find((w) => w.id === followUpWorkdoneId);
        if (targetWd) {
          const updatedWd: WorkdoneItem = {
            ...targetWd,
            nextAppointmentDate: followUpDate,
            nextAppointmentSlot: followUpTimeSlot,
          };
          const updatedList = workdoneRecords.map((w) =>
            w.id === followUpWorkdoneId ? updatedWd : w
          );
          setWorkdoneRecords(updatedList);
          localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updatedList));

          await supabase.from("workdone").upsert({
            id: updatedWd.id,
            patient_id: updatedWd.patientId,
            patient_name: updatedWd.patientName || followUpPatient.name,
            registration_id: updatedWd.registrationId || followUpPatient.registrationId,
            date: updatedWd.date,
            procedure_done: updatedWd.procedureDone,
            tooth_no: updatedWd.toothNo || "General",
            clinical_notes: updatedWd.clinicalNotes || updatedWd.procedureDone,
            next_appointment_date: followUpDate,
            next_appointment_slot: followUpTimeSlot,
            status: updatedWd.status || "Completed",
            performed_by: updatedWd.performedBy || "Dr. Hrishikesh Ghule",
          });
        }
      }

      alert(`Follow-up scheduled for ${followUpPatient.name} on ${followUpDate} at ${followUpTimeSlot}!`);
      setIsFollowUpModalOpen(false);
      setFollowUpPatient(null);
      setFollowUpWorkdoneId(null);
    } catch (e) {
      console.error("Error scheduling follow-up from workdone:", e);
      alert("Could not save follow-up. Please check internet connection.");
    } finally {
      setSavingFollowUp(false);
    }
  };

  const shareFollowUpWhatsApp = () => {
    if (!followUpPatient) return;
    const msg = `*Dr. Ghule Dental Care & Root Canal Centre*\n\nDear *${followUpPatient.name}* (Reg ID: ${followUpPatient.registrationId}),\nYour dental follow-up visit is scheduled on:\n📅 *Date:* ${followUpDate}\n⏰ *Time Slot:* ${followUpTimeSlot}\n📝 *Purpose:* ${followUpNotes}\n\n📍 *Clinic Address:* Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai.\n📞 *Contact:* 9067801333`;
    const cleanPhone = (followUpPatient.mobile || "").replace(/\D/g, "");
    const waUrl = cleanPhone.length === 10
      ? `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(msg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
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
    }
  };

  const handleUpdateRow = (id: string, field: keyof WorkLogEntry, value: any) => {
    setWorkLogRows(
      workLogRows.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const handleUpdateEndoField = (rowId: string, field: keyof EndoDetails, value: any) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentEndo = r.endo || {};
          return {
            ...r,
            endo: { ...currentEndo, [field]: value },
          };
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
          return {
            ...r,
            endo: { ...currentEndo, irrigationSolutions: updated },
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

      // Sync appointment to cloud via clinicStore helper
      await upsertAppointmentToCloud(newAppointment);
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
          if (e?.irrigation) endoParts.push(`Irrigation Notes: ${e.irrigation}`);
          if (e?.obturation) endoParts.push(`Obt-: ${e.obturation}`);

          if (endoParts.length > 0) {
            desc = desc ? `${desc} [Endo: ${endoParts.join(" | ")}]` : `Endo: ${endoParts.join(" | ")}`;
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

      // Optimistic local update
      let updatedList: WorkdoneItem[];
      if (editingRecordId) {
        updatedList = workdoneRecords.map((w) => (w.id === editingRecordId ? newRecord : w));
      } else {
        updatedList = [newRecord, ...workdoneRecords];
      }

      setWorkdoneRecords(updatedList);
      localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updatedList));

      // Push to Supabase Cloud
      const { error } = await supabase.from("workdone").upsert({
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

      if (error) {
        console.error("Supabase workdone upsert error:", error);
      }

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

  const handleConfirmDelete = async () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deleteRecordId) {
      const updated = workdoneRecords.filter((w) => w.id !== deleteRecordId);
      setWorkdoneRecords(updated);
      localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(updated));

      try {
        await supabase.from("workdone").delete().eq("id", deleteRecordId);
      } catch (e) {
        console.error("Supabase workdone delete error:", e);
      }

      setDeleteRecordId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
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

  const followUpCandidatePatients = patients.filter((p) => {
    const term = followUpSearchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      (p.name || "").toLowerCase().includes(term) ||
      (p.mobile || "").includes(term) ||
      (p.registrationId || "").toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-4">
      {/* Print Specific CSS to isolate sheet and remove screen headers */}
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
            Recorded clinical work log, specialized Endo module, post-op instructions sheet generator, and cloud sync.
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

                          {/* 1. View: Blue */}
                          <button
                            type="button"
                            onClick={() => setViewingRecord(record)}
                            title="View Details"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

                          {/* 2. Edit: Amber */}
                          <button
                            type="button"
                            onClick={() => {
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
                                  nextAppointmentDate: record.nextAppointmentDate || "",
                                  nextAppointmentSlot: record.nextAppointmentSlot || "10:00 AM",
                                  postOpType: "extraction",
                                },
                              ]);
                              setTreatmentStatus((record.status as any) || "Pending");
                              loadPlannedProceduresForPatient(record.patientId);
                              setIsModalOpen(true);
                            }}
                            title="Edit Log"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

                          {/* 3. Print: Purple */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewingRecord(record);
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Log"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>

                          {/* 4. Share: Emerald */}
                          <button
                            type="button"
                            onClick={() => {
                              const patName = pat?.name || record.patientName || "Patient";
                              const regId = pat?.registrationId || record.registrationId || "";
                              const nextApp = record.nextAppointmentDate
                                ? `${record.nextAppointmentDate} at ${record.nextAppointmentSlot || "10:00 AM"}`
                                : "As advised";
                              const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Clinical Workdone Log*\nPatient: ${patName} (${regId})\nDate: ${record.date}\nProcedure: ${record.procedureDone}\nStatus: ${record.status || "Completed"}\nNext Appointment: ${nextApp}`;
                              const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
                              window.open(waUrl, "_blank", "noopener,noreferrer");
                            }}
                            title="Share via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Share2 className="size-3.5" />
                          </button>

                          {/* 5. Delete: Rose */}
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteRecordId(record.id);
                              setAdminPassword("");
                              setPasswordError(false);
                            }}
                            title="Delete Record (Owner Password Required)"
                            className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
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

      {/* Add Workdone Modal with Endo Module */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-5xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <CheckSquare className="size-4 text-primary" />
                  {editingRecordId ? "Edit Workdone Entry" : "Add Workdone & Treatment Log"}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Record procedures performed, access specialized Endo module, sync next appointment, and select post-op instructions sheet.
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
                      <th className="p-2.5 w-10">Sr. No.</th>
                      <th className="p-2.5 w-28">Date</th>
                      <th className="p-2.5">Workdone</th>
                      <th className="p-2.5 w-36">Endo Module</th>
                      <th className="p-2.5 w-44">Post-Op Sheet</th>
                      <th className="p-2.5 w-48">Next Appointment</th>
                      <th className="p-2.5 w-10 text-right"></th>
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
                              placeholder="e.g. BMP done wrt 46, calcium hydroxide dressing given..."
                              value={row.procedureDone}
                              onChange={(e) => handleUpdateRow(row.id, "procedureDone", e.target.value)}
                              className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-primary"
                            />
                          </td>

                          {/* Endo Module Column */}
                          <td className="p-2.5 relative">
                            <button
                              type="button"
                              onClick={() => setOpenEndoRowId(isEndoOpen ? null : row.id)}
                              className={`w-full inline-flex items-center justify-between gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                hasEndoData
                                  ? "bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300"
                                  : "border-border bg-background text-muted-foreground hover:bg-muted"
                              }`}
                            >
                              <span className="flex items-center gap-1">
                                <Activity className="size-3 text-purple-600" />
                                {hasEndoData ? "Endo (Logged)" : "Endo Module"}
                              </span>
                              <ChevronDown className={`size-3 transition-transform ${isEndoOpen ? "rotate-180" : ""}`} />
                            </button>

                            {isEndoOpen && (
                              <div className="absolute right-0 top-full z-50 mt-1 w-96 rounded-2xl border border-purple-300 bg-card p-4 shadow-2xl space-y-3 dark:border-purple-800">
                                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                  <span className="font-bold text-xs text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                                    <Activity className="size-3.5" />
                                    Endodontic Clinical Log (Row #{idx + 1})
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

            {/* Treatment Status Section with Follow-Up Button Between Treatment Pending & Total Treatment Completed */}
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

                {/* Colored Follow-Up Button Placed Between Treatment Pending & Total Treatment Completed */}
                <button
                  type="button"
                  onClick={() => openFollowUpModal()}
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

      {/* FOLLOW-UP SCHEDULING MODAL (z-[60] so it cleanly overlays on top of Add Workdone Modal) */}
      {isFollowUpModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-2xl border border-indigo-200 dark:border-indigo-900 space-y-4 text-xs font-sans max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                  <CalendarCheck className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Schedule Clinical Follow-Up</h3>
                  <p className="text-[10px] text-muted-foreground">
                    Syncs directly to Dashboard Follow-Up Calendar & Patient Record.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsFollowUpModalOpen(false);
                  setFollowUpPatient(null);
                  setFollowUpWorkdoneId(null);
                }}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Selector or Locked Badge */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-muted-foreground">
                Selected Patient *
              </label>

              {followUpPatient ? (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-foreground">{followUpPatient.name}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      Reg ID: <strong className="text-primary">{followUpPatient.registrationId}</strong> · Phone: {followUpPatient.mobile || "—"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFollowUpPatient(null)}
                    className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
                    <Search className="size-3.5 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search patient by Name, Mobile, or Reg ID..."
                      value={followUpSearchTerm}
                      onChange={(e) => setFollowUpSearchTerm(e.target.value)}
                      className="w-full bg-transparent text-xs outline-none"
                    />
                  </div>

                  <div className="max-h-40 overflow-y-auto rounded-xl border border-border bg-background p-1 space-y-1">
                    {followUpCandidatePatients.slice(0, 8).map((p) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setFollowUpPatient(p);
                          setFollowUpSearchTerm("");
                        }}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted cursor-pointer"
                      >
                        <div>
                          <p className="font-semibold text-foreground">{p.name}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">
                            {p.registrationId} · {p.mobile}
                          </p>
                        </div>
                        <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded">
                          Select
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Pick Date Pills */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-muted-foreground">
                Quick Select Interval:
              </label>
              <div className="grid grid-cols-4 gap-1.5 text-center">
                <button
                  type="button"
                  onClick={() => setQuickFollowUpDays(3)}
                  className="rounded-lg border border-border bg-background py-1.5 text-[11px] font-semibold hover:border-indigo-500 hover:text-indigo-600 transition cursor-pointer"
                >
                  +3 Days
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFollowUpDays(7)}
                  className="rounded-lg border border-border bg-background py-1.5 text-[11px] font-semibold hover:border-indigo-500 hover:text-indigo-600 transition cursor-pointer"
                >
                  +1 Week
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFollowUpDays(15)}
                  className="rounded-lg border border-border bg-background py-1.5 text-[11px] font-semibold hover:border-indigo-500 hover:text-indigo-600 transition cursor-pointer"
                >
                  +15 Days
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFollowUpDays(30)}
                  className="rounded-lg border border-border bg-background py-1.5 text-[11px] font-semibold hover:border-indigo-500 hover:text-indigo-600 transition cursor-pointer"
                >
                  +1 Month
                </button>
              </div>
            </div>

            {/* Date & Time Slot Input */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Follow-Up Date *</label>
                <input
                  type="date"
                  required
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Preferred Slot</label>
                <select
                  value={followUpTimeSlot}
                  onChange={(e) => setFollowUpTimeSlot(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="10:00 AM">10:00 AM</option>
                  <option value="10:30 AM">10:30 AM</option>
                  <option value="11:00 AM">11:00 AM</option>
                  <option value="11:30 AM">11:30 AM</option>
                  <option value="12:00 PM">12:00 PM</option>
                  <option value="05:00 PM">05:00 PM</option>
                  <option value="05:30 PM">05:30 PM</option>
                  <option value="06:00 PM">06:00 PM</option>
                  <option value="06:30 PM">06:30 PM</option>
                </select>
              </div>
            </div>

            {/* Follow-Up Purpose & Clinical Notes */}
            <div className="space-y-1.5">
              <label className="block font-semibold">Follow-Up Notes & Next Step *</label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Obturation & Post-Endo Restoration, Suture removal, Crown cementation..."
                value={followUpNotes}
                onChange={(e) => setFollowUpNotes(e.target.value)}
                className="w-full rounded-xl border border-border bg-background p-2.5 text-xs outline-none focus:border-indigo-500 resize-none"
              />
              <div className="flex flex-wrap gap-1">
                {[
                  "Next RCT Sitting / Obturation",
                  "Crown Preparation / Impression",
                  "Crown Trial & Cementation",
                  "Suture Removal",
                  "Post-Op Healing Review",
                ].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setFollowUpNotes(tag)}
                    className="px-2 py-0.5 rounded-md border border-border/70 bg-muted/30 text-[10px] font-medium text-muted-foreground hover:bg-muted cursor-pointer"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-border">
              <button
                type="button"
                onClick={shareFollowUpWhatsApp}
                title="Send Reminder on WhatsApp"
                disabled={!followUpPatient}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 hover:bg-emerald-100 transition cursor-pointer disabled:opacity-50"
              >
                <Share2 className="size-3.5" />
                <span>WhatsApp</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsFollowUpModalOpen(false);
                    setFollowUpPatient(null);
                    setFollowUpWorkdoneId(null);
                  }}
                  className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingFollowUp || !followUpPatient}
                  onClick={handleSaveFollowUp}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer disabled:opacity-50"
                >
                  <CalendarCheck className="size-3.5" />
                  <span>{savingFollowUp ? "Saving..." : "Save Follow-Up"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Record Modal (Masked Password Prompt) */}
      {deleteRecordId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a workdone record is restricted to the clinic owner. Please enter password:
            </p>
            <input
              type="password"
              placeholder="Enter Owner Password..."
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                setPasswordError(false);
              }}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-destructive tracking-widest"
            />
            {passwordError && <p className="font-semibold text-destructive">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteRecordId(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-muted-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="rounded-xl bg-destructive px-3.5 py-1.5 font-bold text-destructive-foreground hover:opacity-90 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View / Printable Work Log & Post-Op Instructions Modal */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 print:p-0 print:bg-transparent print:static print:inset-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[92vh] overflow-y-auto text-xs font-sans print:max-h-none print:overflow-visible print:border-none print:shadow-none print:p-0">
            
            {/* Modal Title Bar (Excluded in print) */}
            <div className="print:hidden flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                Patient Post-Op Instructions & Work Log
              </h3>
              <button onClick={() => setViewingRecord(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Post-Op Selector Bar (Excluded in print) */}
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