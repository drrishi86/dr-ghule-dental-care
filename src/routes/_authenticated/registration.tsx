import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Users,
  UserPlus,
  Search,
  Printer,
  X,
  DollarSign,
  Receipt,
  Eye,
  CheckCircle,
  CalendarCheck,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  Phone,
  Calendar,
  AlertCircle,
  FileSpreadsheet,
  Edit2,
  Trash2,
  HeartPulse,
  Weight,
  UserCheck,
  FolderPlus,
  FileText,
  Share2,
  Send,
  MessageCircle,
  ChevronRight,
  Loader2,
  QrCode,
  Stethoscope,
} from "lucide-react";
import {
  Patient,
  generateReceiptNo,
  generateBillNo,
  setActivePatientId,
  getMasterConsultationFee,
  getMasterIopaFee,
  getCurrentUserSession,
  BillRecord,
  syncPatientsFromCloud,
  upsertPatientToCloud,
  deletePatientFromCloud,
  EpisodeRecord,
  setActiveEpisodeId,
  getLocalEpisodes,
  saveLocalEpisodes,
  upsertEpisodeToCloud,
  syncEpisodesFromCloud,
  renderWhatsAppTemplate,
  recordWhatsAppDispatch,
  getWhatsAppDispatchTime,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { FollowUpModal } from "@/components/FollowUpModal";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { UniversalWhatsAppHub, directLaunchClinicWhatsApp } from "@/components/UniversalWhatsAppHub";
import { usePatients, useInvalidatePatients } from "@/hooks/useClinicData";

// --- SAFE SEQUENTIAL REGISTRATION ID ENGINE (UNLIMITED CLINICAL SCALE) ---
const generateRegistrationId = (existingPatients: any[] = []) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const prefix = `${year}-${month}-`;
  let max = 0;

  // स्थानिक आणि स्टोअरमधील सर्व पेशंट्स एकत्र तपासून कमाल क्रमांक शोधणे
  const pool = [...existingPatients];
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("clinic_patients_data");
      if (raw) pool.push(...JSON.parse(raw));
    } catch {}
  }

  pool.forEach((p) => {
    const regId = String(p?.registrationId || p?.reg_number || p?.patient_id || "");
    if (regId.startsWith(prefix)) {
      const numStr = regId.replace(prefix, "").trim();
      const num = parseInt(numStr, 10);
      if (!isNaN(num) && num > max) {
        max = num;
      }
    }
  });

  return `${prefix}${String(max + 1).padStart(4, "0")}`;
};

export const Route = createFileRoute("/_authenticated/registration")({
  component: RegistrationPage,
});

const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const PATIENT_WEIGHTS_KEY = "clinic_patient_weights_data";
const CLINICAL_RECORDS_KEY = "clinic_clinical_records_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const CLINIC_UPI_ID = "9067801333@upi";
const CLINIC_NAME_UPI = "Dr Ghule Dental Care";

export function RegistrationPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();
  const isDentist = currentSession?.role?.toLowerCase() === "dentist";

  const { data: patients = [], isLoading: loadingPatients } = usePatients();
  const invalidatePatients = useInvalidatePatients();
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Self-Registration Queue State & QR Modal
  const [selfCheckins, setSelfCheckins] = useState<any[]>([]);
  const [loadingCheckins, setLoadingCheckins] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  const [patientWeights, setPatientWeights] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(PATIENT_WEIGHTS_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [receipts, setReceipts] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(RECEIPTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return {};
    }
  });

  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [viewingPatient, setViewingPatient] = useState<Patient | null>(null);
  const [viewingPatientProfile, setViewingPatientProfile] = useState<Patient | null>(null);
  const [activeReceiptForPrint, setActiveReceiptForPrint] = useState<any | null>(null);
  const [activePatientForRegSlip, setActivePatientForRegSlip] = useState<Patient | null>(null);
  const [passbookPatientPreview, setPassbookPatientPreview] = useState<Patient | null>(null);
  
  // 🌟 स्वतंत्र कलेक्ट पेमेंट डॅशबोर्ड मोडल स्टेट
  const [collectPaymentPatient, setCollectPaymentPatient] = useState<Patient | null>(null);
  const [collectIopaQty, setCollectIopaQty] = useState<number>(0);
  const [collectPaymentMode, setCollectPaymentMode] = useState<"Cash" | "UPI" | "Card">("Cash");
  const [collectCustomAmount, setCollectCustomAmount] = useState<number>(0);

  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);
  const [isNewEpisodeModalOpen, setIsNewEpisodeModalOpen] = useState(false);
  const [newEpisodeComplaint, setNewEpisodeComplaint] = useState("");
  const [newEpisodePatient, setNewEpisodePatient] = useState<Patient | null>(null);

  // Episode Charges State
  const [epConsultationFee, setEpConsultationFee] = useState<number | "">(200);
  const [epCollectConsultationNow, setEpCollectConsultationNow] = useState(false); // By Default Unchecked
  const [epIopaCount, setEpIopaCount] = useState<number | "">(0);
  const [epCollectIopaNow, setEpCollectIopaNow] = useState(false); // By Default Unchecked
  const [epTreatmentCharges, setEpTreatmentCharges] = useState<number | "">(0);
  // Independent Waivers for Episode
  const [epWaiveConsultation, setEpWaiveConsultation] = useState(false);
  const [epWaiveIopa, setEpWaiveIopa] = useState(false);
  const [epWaiveTreatment, setEpWaiveTreatment] = useState(false);
  // Form State
  const [searchTerm, setSearchTerm] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [mobile, setMobile] = useState("");
  const [dob, setDob] = useState("");
  const [age, setAge] = useState<number | "">("");
  const [weight, setWeight] = useState<number | "">("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  // Referral State
  const [referredBy, setReferredBy] = useState<string>("Self");
  const [doctorName, setDoctorName] = useState("");
  const [address, setAddress] = useState("");
  // New Registration Charges State
  const [consultationFee, setConsultationFee] = useState<number | "">(200);
  const [collectConsultationNow, setCollectConsultationNow] = useState(false); // By Default Unchecked
  const [iopaCount, setIopaCount] = useState<number | "">(0);
  const [collectIopaNow, setCollectIopaNow] = useState(false); // By Default Unchecked
  const [treatmentCharges, setTreatmentCharges] = useState<number | "">(0);

  // Independent Waivers for Registration
  const [waiveConsultation, setWaiveConsultation] = useState(false);
  const [waiveIopa, setWaiveIopa] = useState(false);
  const [waiveTreatment, setWaiveTreatment] = useState(false);

  // Central Universal WhatsApp Hub State
  const [universalWaPatient, setUniversalWaPatient] = useState<Patient | null>(null);
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);

  const openUniversalWhatsAppForPatient = (p: Patient) => {
    setActivePatientId(p.id);
    try {
      localStorage.setItem("clinic_active_patient_id", p.id);
    } catch { }
    // पद्धत २: हब बायपास करून थेट वेलकम व रजिस्ट्रेशन मेसेज पाठवणे आणि हबमध्ये ऑटो-लॉग करणे
    directLaunchClinicWhatsApp(p, "welcome_pass");
  };

  // 📲 पासबुक आधी स्क्रीनवर प्रिव्ह्यू करणे
  const handleSendPassbookWhatsApp = (p: Patient) => {
    setActivePatientId(p.id);
    try {
      localStorage.setItem("clinic_active_patient_id", p.id);
    } catch { }
    setPassbookPatientPreview(p);
  };

  // 🖨️ अधिकृत रजिस्ट्रेशन केस स्लिप उघडणे
  const handlePrintRegistrationCard = (p: Patient) => {
    setActivePatientForRegSlip(p);
  };

  const fetchSelfCheckins = async () => {
    try {
      setLoadingCheckins(true);
      const { data, error } = await supabase
        .from("patient_self_checkins")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (!error && data) {
        setSelfCheckins(data);
      }
    } catch (err) {
      console.error("Failed to load self check-ins:", err);
    } finally {
      setLoadingCheckins(false);
    }
  };

  const handleAdmitSelfCheckin = (sc: any) => {
    setEditingPatient(null);
    setFirstName(sc.first_name || "");
    setLastName(sc.last_name || "");
    setMobile(sc.mobile || "");
    setDob(sc.dob || "");
    setAge(sc.age || "");
    setWeight(sc.weight || "");
    setGender(sc.gender || "Male");
    setAddress(sc.address || "");
    setReferredBy(sc.referred_by || "Self");
    setDoctorName(sc.doctor_name || "");
    setConsultationFee(200);
    setCollectConsultationNow(true);
    setIopaCount(0);
    setTreatmentCharges(0);
    setWaiveConsultation(false);
    setWaiveIopa(false);
    setWaiveTreatment(false);
    setIsRegisterModalOpen(true);
    supabase
      .from("patient_self_checkins")
      .update({ status: "admitted" })
      .eq("id", sc.id)
      .then(() => fetchSelfCheckins());
  };

  const handleDismissSelfCheckin = async (id: string) => {
    if (!confirm("हा चेक-इन रेकॉर्ड काढून टाकायचा आहे का?")) return;
    await supabase.from("patient_self_checkins").delete().eq("id", id);
    fetchSelfCheckins();
  };

  const fetchPatientTreatmentPlanCost = (patientId: string): number => {
    try {
      const savedPlans = localStorage.getItem(TREATMENT_PLANS_KEY);
      if (savedPlans) {
        const plans = JSON.parse(savedPlans);
        if (Array.isArray(plans)) {
          const patientPlans = plans.filter((p: any) => String(p.patientId) === String(patientId));
          if (patientPlans.length > 0) {
            patientPlans.sort((a: any, b: any) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime());
            const latest = patientPlans[0];
            return Number(latest.patientPreferredFinalCost ?? latest.finalTreatmentCost ?? 0);
          }
        }
      }
    } catch { }
    const pat = patients.find((p) => String(p.id) === String(patientId));
    return Number((pat as any)?.treatmentCharges || 0);
  };

  useEffect(() => {
    async function fetchClinicData() {
      try {
        const [cloudPatients, weightsRes, cloudEpisodes] = await Promise.all([
          syncPatientsFromCloud(),
          supabase.from("clinic_settings").select("*").eq("key", "patient_weights").maybeSingle(),
          syncEpisodesFromCloud()
        ]);
        if (cloudEpisodes) setEpisodes(cloudEpisodes);
        if (weightsRes?.data?.value && typeof weightsRes.data.value === "object") {
          setPatientWeights((prev) => {
            const merged = { ...prev, ...weightsRes.data.value };
            localStorage.setItem(PATIENT_WEIGHTS_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      } catch (e) {
        console.error("Failed to sync clinical data from cloud:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchClinicData();
    fetchSelfCheckins();
  }, []);

  useEffect(() => {
    if (!loading && typeof window !== "undefined") {
      const autoOpenReg = localStorage.getItem("clinic_auto_open_registration");
      if (autoOpenReg === "true") {
        localStorage.removeItem("clinic_auto_open_registration");
        openNewRegistration();
      }
    }
  }, [loading]);

  useEffect(() => {
    try {
      localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(receipts));
    } catch (e) {
      console.error(e);
    }
  }, [receipts]);

  const handleDobChange = (val: string) => {
    setDob(val);
    if (!val) {
      setAge("");
      return;
    }
    const birthDate = new Date(val);
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      calculatedAge--;
    }
    setAge(Math.max(0, calculatedAge));
  };

  const openNewRegistration = () => {
    setEditingPatient(null);
    setFirstName("");
    setLastName("");
    setMobile("");
    setDob("");
    setAge("");
    setWeight("");
    setGender("Male");
    setReferredBy("Self");
    setDoctorName("");
    setAddress("");
    setConsultationFee(getMasterConsultationFee());
    setCollectConsultationNow(false); // By default unchecked
    setIopaCount(0);
    setCollectIopaNow(false); // By default unchecked
    setTreatmentCharges(0);
    setWaiveConsultation(false);
    setWaiveIopa(false);
    setWaiveTreatment(false);
    setIsRegisterModalOpen(true);
  };

  const openEditPatient = (p: Patient) => {
    setEditingPatient(p);
    const parts = (p.name || "").split(" ");
    setFirstName(parts[0] || "");
    setLastName(parts.slice(1).join(" ") || "");
    setMobile(p.mobile || "");
    setDob((p as any).dob || "");
    setAge(p.age === "0" || (p as any).age === 0 ? "" : (Number(p.age) || ""));
    const savedWeight = (p as any).weight || patientWeights[p.id] || "";
    setWeight(savedWeight !== "" && Number(savedWeight) > 0 ? Number(savedWeight) : "");
    setGender((p.gender as any) || "Male");
    setReferredBy((p as any).referredBy || "Self");
    setDoctorName((p as any).doctorName || "");
    setAddress(p.address || "");
    setConsultationFee((p as any).consultationFee ?? 200);
    setCollectConsultationNow(false);
    setIopaCount((p as any).iopaCount || 0);
    const syncedTxCost = fetchPatientTreatmentPlanCost(p.id);
    setTreatmentCharges(syncedTxCost);
    setWaiveConsultation((p as any).waiveConsultation || false);
    setWaiveIopa((p as any).waiveIopa || false);
    setWaiveTreatment((p as any).waiveTreatment || false);
    setIsRegisterModalOpen(true);
  };

  const openFollowUp = (p?: Patient) => {
    setFollowUpPatient(p || (patients.length > 0 ? patients[0] : null));
    setIsFollowUpModalOpen(true);
  };

  const openNewEpisodeModal = (p: Patient | null) => {
    setNewEpisodePatient(p);
    setNewEpisodeComplaint("");
    setEpConsultationFee(getMasterConsultationFee());
    setEpCollectConsultationNow(false);
    setEpIopaCount(0);
    const syncedTxCost = p ? fetchPatientTreatmentPlanCost(p.id) : 0;
    setEpTreatmentCharges(syncedTxCost);
    setEpWaiveConsultation(false);
    setEpWaiveIopa(false);
    setEpWaiveTreatment(false);
    setIsNewEpisodeModalOpen(true);
  };

  // ✅ Central WhatsApp Hub Engine द्वारे १-क्लिक थेट रेफरल ग्रॅटिट्यूड डिस्पॅच
  const handleSendReferralGratitudeWhatsApp = (patient: Patient | null, refType: string, refDoctorName?: string) => {
    if (!patient) return;
    const targetEntity = refType === "Doctor"
      ? (refDoctorName?.toLowerCase().startsWith("dr") ? refDoctorName : `Dr. ${refDoctorName}`)
      : (refDoctorName || "Doctor / Colleague");
    directLaunchClinicWhatsApp(patient, "referral_gratitude", {
      doctorName: targetEntity,
    });
  };

  const handleCreateEpisode = async () => {
    if (!newEpisodePatient) {
      alert("कृपया रुग्ण निवडा.");
      return;
    }

    const consultCharge = epWaiveConsultation ? 0 : (Number(epConsultationFee) || 0);
    const iopaCharge = epWaiveIopa ? 0 : (Number(epIopaCount) || 0) * getMasterIopaFee();

    // इन-बॉक्स बॅरियर: जर पर्याय निवडला नसेल तर पॉपअप न देता इथेच थांबवणे
    if (consultCharge > 0 && !epCollectConsultationNow && !epWaiveConsultation) {
      return;
    }

    // 🚨 SafeGuard Warning: जर फी लागू असताना Collect Now अनचेक असेल
    if ((consultCharge > 0 && !epCollectConsultationNow) || (iopaCharge > 0 && !epCollectIopaNow)) {
      const confirmMsg = "लक्ष द्या! तुम्ही फीचे 'Collect Now' अनचेक ठेवले आहे.\n\nरुग्णाकडून फी आत्ताच जमा झाली असल्यास 'Cancel' करा आणि 'Collect Now' बॉक्स टिक करा.\n\nजर ही फी नंतर जमा होणार असेल (किंवा उधारी ठेवायची असेल), तरच 'OK' दाबा.";
      if (!confirm(confirmMsg)) return;
    }

    const finalComplaint = newEpisodeComplaint.trim() || "Routine Visit / Follow-up";
    const epId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `00000000-0000-4000-8000-${Date.now().toString().slice(-12)}`;
    const treatCharge = epWaiveTreatment ? 0 : (Number(epTreatmentCharges) || 0);
    const initialEpisodeCharges = consultCharge + iopaCharge + treatCharge;
    const initialEpisodePaid = ((!epWaiveConsultation && epCollectConsultationNow ? consultCharge : 0) + (!epWaiveIopa && epCollectIopaNow ? iopaCharge : 0));
    const initialEpisodeBalance = Math.max(0, initialEpisodeCharges - initialEpisodePaid);

    const updatedEpisodes = episodes.map(e => {
      if (e.patientId === newEpisodePatient.id && e.status === "Active") {
        const closedEp = { ...e, status: "Closed" as const };
        upsertEpisodeToCloud(closedEp);
        return closedEp;
      }
      return e;
    });

    const newEp: EpisodeRecord = {
      id: epId,
      patientId: newEpisodePatient.id,
      patientName: newEpisodePatient.name,
      startDate: new Date().toISOString(),
      chiefComplaint: finalComplaint,
      status: "Active"
    };

    updatedEpisodes.unshift(newEp);
    setEpisodes(updatedEpisodes);
    saveLocalEpisodes(updatedEpisodes);
    await upsertEpisodeToCloud(newEp);

    const { error: epErr } = await supabase.from("episodes").upsert({
      id: epId,
      patient_id: newEpisodePatient.id,
      chief_complaint: finalComplaint,
      status: "active",
      start_date: new Date().toISOString(),
      notes: "Returning Case Episode"
    });

    if (epErr) {
      console.error("Episode cloud save error:", epErr);
    }

    let newReceiptObj: any = null;
    if (initialEpisodePaid > 0) {
      const receiptNo = generateReceiptNo();
      newReceiptObj = {
        receiptNo,
        patientId: newEpisodePatient.id,
        patientName: newEpisodePatient.name,
        registrationId: (newEpisodePatient as any).reg_number || newEpisodePatient.registrationId,
        date: new Date().toISOString().split("T")[0],
        isoDate: new Date().toISOString(),
        amount: initialEpisodePaid,
        modeOfPayment: "Cash" as const,
        episodeId: epId,
      };
      const updatedReceipts = [newReceiptObj, ...receipts];
      setReceipts(updatedReceipts);
      localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceipts));
    }

    try {
      const savedBills = localStorage.getItem(BILLS_STORAGE_KEY);
      let billsList: BillRecord[] = savedBills ? JSON.parse(savedBills) : [];
      const billNo = generateBillNo();
      const newEpisodeBill: any = {
        id: `bill_${epId}`,
        billNo,
        episodeId: epId,
        patientId: newEpisodePatient.id,
        patientName: newEpisodePatient.name,
        registrationId: (newEpisodePatient as any).reg_number || newEpisodePatient.registrationId,
        date: new Date().toISOString().split("T")[0],
        consultationFee: consultCharge,
        iopaFee: iopaCharge,
        treatmentsTotal: treatCharge,
        discount: 0,
        totalAmount: initialEpisodeCharges,
        paidAmount: initialEpisodePaid,
        balanceDue: initialEpisodeBalance,
        status: initialEpisodeBalance === 0 && initialEpisodeCharges > 0 ? "Paid" : initialEpisodePaid > 0 ? "Partial" : initialEpisodeCharges === 0 ? "Paid" : "Unpaid",
        receipts: newReceiptObj ? [newReceiptObj] : [],
      };
      billsList = [newEpisodeBill, ...billsList];
      localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(billsList));
    } catch (e) {
      console.error("Error creating returning case bill:", e);
    }

    const prevTotalCharges = Number((newEpisodePatient as any).totalCharges) || 0;
    const prevTotalPaid = Number((newEpisodePatient as any).totalPaid) || 0;
    const updatedPatientRecord: any = {
      ...newEpisodePatient,
      treatmentCharges: treatCharge,
      totalCharges: prevTotalCharges + initialEpisodeCharges,
      totalPaid: prevTotalPaid + initialEpisodePaid,
      outstandingBalance: Math.max(0, (prevTotalCharges + initialEpisodeCharges) - (prevTotalPaid + initialEpisodePaid)),
    };

    await upsertPatientToCloud(updatedPatientRecord);
    invalidatePatients();

    setActivePatientId(newEpisodePatient.id);
    setActiveEpisodeId(newEp.id);
    localStorage.setItem("clinic_active_patient_id", newEpisodePatient.id);
    localStorage.setItem("clinic_active_episode_id", newEp.id);
    window.dispatchEvent(new Event("clinic_active_patient_changed"));

    setIsNewEpisodeModalOpen(false);
    localStorage.setItem("clinic_auto_open_exam", "true");
    navigate({ to: "/clinical-records" });
    setTimeout(() => {
      window.dispatchEvent(new Event("clinic_trigger_exam_modal"));
    }, 60);
  };

  const navigateToPatientModule = (patient: Patient, routePath: string) => {
    setActivePatientId(patient.id);
    const patientEps = episodes.filter((e) => e.patientId === patient.id);
    const activeEp = patientEps.find((e) => e.status === "Active") ||
      patientEps.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];
    if (activeEp) {
      setActiveEpisodeId(activeEp.id);
    } else {
      setActiveEpisodeId(null);
    }

    localStorage.setItem("clinic_active_patient_id", patient.id);
    localStorage.setItem("clinic_active_patient", patient.id);
    let eventName = "";
    if (routePath === "/appointments") {
      localStorage.setItem("clinic_auto_open_appointment", "true");
      eventName = "clinic_trigger_appointment_modal";
    } else if (routePath === "/clinical-records") {
      localStorage.setItem("clinic_auto_open_exam", "true");
      eventName = "clinic_trigger_exam_modal";
    } else if (routePath === "/reports") {
      localStorage.setItem("clinic_auto_open_report", "true");
      eventName = "clinic_trigger_report_modal";
    } else if (routePath === "/prescriptions") {
      localStorage.setItem("clinic_auto_open_prescription", "true");
      eventName = "clinic_trigger_prescription_modal";
    } else if (routePath === "/treatment-plan") {
      localStorage.setItem("clinic_auto_open_treatment_plan", "true");
      eventName = "clinic_trigger_treatment_plan_modal";
    } else if (routePath === "/workdone") {
      localStorage.setItem("clinic_auto_open_workdone", "true");
      eventName = "clinic_trigger_workdone_modal";
    } else if (routePath === "/billing") {
      localStorage.setItem("clinic_auto_open_billing", "true");
      eventName = "clinic_trigger_billing_modal";
    } else if (routePath === "/complete-report") {
      localStorage.setItem("clinic_auto_open_dossier", "true");
      eventName = "clinic_trigger_dossier_modal";
    }

    window.dispatchEvent(new Event("clinic_active_patient_changed"));
    navigate({ to: routePath });
    if (eventName) {
      setTimeout(() => {
        window.dispatchEvent(new Event(eventName));
      }, 60);
    }
  };

  const createPaymentReceipt = (patient: Patient, amount: number, mode: "Cash" | "UPI" | "Card" | "Bank Transfer") => {
    const receiptNo = generateReceiptNo();
    const newReceipt = {
      receiptNo,
      patientId: patient.id,
      patientName: patient.name,
      registrationId: (patient as any).reg_number || patient.registrationId,
      date: new Date().toISOString().split("T")[0],
      isoDate: new Date().toISOString(),
      amount,
      modeOfPayment: mode,
    };
    const updatedReceipts = [newReceipt, ...receipts];
    setReceipts(updatedReceipts);
    localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceipts));
    try {
      const savedBills = localStorage.getItem(BILLS_STORAGE_KEY);
      let billsList: BillRecord[] = savedBills ? JSON.parse(savedBills) : [];
      const existingBillIdx = billsList.findIndex((b) => b.patientId === patient.id);
      const billNo = existingBillIdx >= 0 ? (billsList[existingBillIdx].billNo || generateBillNo()) : generateBillNo();
      const allPatientReceipts = updatedReceipts.filter((r) => r.patientId === patient.id);
      const totalPaid = allPatientReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      const totalCharges = Number((patient as any).totalCharges) || 200;
      const outstanding = Math.max(0, totalCharges - totalPaid);
      const updatedBill: any = {
        billNo,
        patientId: patient.id,
        patientName: patient.name,
        registrationId: (patient as any).reg_number || patient.registrationId,
        date: new Date().toISOString().split("T")[0],
        consultationFee: (patient as any).consultationFee || 200,
        iopaFee: (patient as any).iopaCharges || 0,
        treatmentsTotal: (patient as any).treatmentCharges || 0,
        discount: 0,
        totalAmount: totalCharges,
        paidAmount: totalPaid,
        balanceDue: outstanding,
        status: outstanding === 0 ? "Paid" : totalPaid > 0 ? "Partial" : "Unpaid",
        receipts: allPatientReceipts,
      };
      if (existingBillIdx >= 0) {
        billsList[existingBillIdx] = updatedBill;
      } else {
        billsList = [updatedBill, ...billsList];
      }
      localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(billsList));
    } catch (e) {
      console.error("Error syncing bill:", e);
    }
    return newReceipt;
  };

  // SAVE & LOCK SEQUENTIAL PATIENT
  const handleSavePatient = async (targetRoute: "exam" | "treatment_plan" | "none" = "none") => {
    if (!firstName.trim() || !lastName.trim()) {
      alert("कृपया रुग्णाचे पहिले नाव आणि आडनाव दोन्ही भरणे आवश्यक आहे.");
      return;
    }
    const cleanMobile = mobile.replace(/\D/g, "");
    if (cleanMobile.length !== 10) {
      alert(`मोबाईल नंबर अपूर्ण किंवा चुकीचा आहे! सध्या ${cleanMobile.length} अंक भरले आहेत. मोबाईल नंबर बरोबर १० अंकांचाच असणे सक्तीचे आहे.`);
      return;
    }
    if (!weight || String(weight) === "" || Number(weight) <= 0 || Number(weight) > 250) {
      alert("कृपया रुग्णाचे वैध वजन (१ ते २५० किलो दरम्यान) भरा. क्लिनिकल औषधोपचारांसाठी हे अनिवार्य आहे.");
      return;
    }
    if (age !== "" && (Number(age) < 0 || Number(age) > 120)) {
      alert("कृपया रुग्णाचे वैध वय (० ते १२० वर्षे दरम्यान) भरा.");
      return;
    }

    const currentConsultFee = Number(consultationFee) || 0;
    // इन-बॉक्स बॅरियर: जर पर्याय निवडला नसेल तर पॉपअप न देता थांबवणे
    if (!editingPatient && currentConsultFee > 0 && !collectConsultationNow && !waiveConsultation) {
      return;
    }

    
    const consultFee = waiveConsultation ? 0 : (Number(consultationFee) || 0);
    const iopaTotal = waiveIopa ? 0 : (Number(iopaCount) || 0) * getMasterIopaFee();

    // 🚨 SafeGuard Warning: जर फी लागू असताना Collect Now अनचेक असेल
    if (!editingPatient && ((consultFee > 0 && !collectConsultationNow) || (iopaTotal > 0 && !collectIopaNow))) {
      const confirmMsg = "लक्ष द्या! तुम्ही 'Collect Now' अनचेक ठेवले आहे.\n\nरुग्णाकडून फी आत्ताच रोख/UPI द्वारे जमा झाली असल्यास 'Cancel' दाबा आणि 'Collect Now' टिक करा.\n\nजर ही फी उधारी ठेवायची असेल, तरच 'OK' दाबा.";
      if (!confirm(confirmMsg)) return;
    }

    const nextRegId = editingPatient
      ? (editingPatient.registrationId || (editingPatient as any).reg_number)
      : generateRegistrationId(patients);
    const syncedCost = editingPatient ? fetchPatientTreatmentPlanCost(editingPatient.id) : 0;
    const treatCharges = waiveTreatment ? 0 : (editingPatient ? syncedCost : 0);
    const totalCharges = consultFee + iopaTotal + treatCharges;
    let totalPaid = editingPatient ? Number((editingPatient as any).totalPaid || 0) : 0;
    if (!editingPatient && !waiveConsultation && collectConsultationNow && consultFee > 0) {
      totalPaid += consultFee;
    }

    const patId = editingPatient ? editingPatient.id : (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `pat_${Date.now()}`);
    const cleanWeight = String(weight) !== "" && Number(weight) > 0 ? String(weight) : "";
    const cleanDocName = doctorName.trim();
    let finalReferredBy = referredBy;
    if (cleanDocName && (referredBy === "Self" || referredBy === "Google")) {
      finalReferredBy = "Friend";
    }

    // जर रुग्णाचा DOB नसेल तर भरलेल्या वयावरून अंदाजे जन्मतारीख तयार करणे
    let finalDob = dob;
    if (!finalDob && age !== "") {
      const birthYear = new Date().getFullYear() - Number(age);
      finalDob = `${birthYear}-01-01`;
    }

    const patientRecord: any = {
      id: patId,
      registrationId: nextRegId,
      reg_number: nextRegId,
      patient_id: nextRegId,
      name: `${firstName.trim()} ${lastName.trim()}`,
      mobile,
      dob: finalDob,
      age: String(age || "0"),
      weight: cleanWeight,
      gender,
      referredBy: finalReferredBy,
      doctorName: cleanDocName || undefined,
      address,
      createdAt: editingPatient ? editingPatient.createdAt : new Date().toISOString(),
      consultationFee: consultFee,
      iopaCount,
      iopaCharges: iopaTotal,
      treatmentCharges: treatCharges,
      totalCharges,
      totalPaid,
      outstandingBalance: Math.max(0, totalCharges - totalPaid),
      waiveConsultation,
      waiveIopa,
      waiveTreatment
    };

    const updatedWeightsMap = { ...patientWeights };
    if (cleanWeight) {
      updatedWeightsMap[patId] = cleanWeight;
    } else {
      delete updatedWeightsMap[patId];
    }
    setPatientWeights(updatedWeightsMap);
    localStorage.setItem(PATIENT_WEIGHTS_KEY, JSON.stringify(updatedWeightsMap));

    try {
      await supabase.from("clinic_settings").upsert({
        key: "patient_weights",
        value: updatedWeightsMap,
        updated_at: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed to sync patient weight:", err);
    }

    if (!editingPatient && !waiveConsultation && collectConsultationNow && consultFee > 0) {
      createPaymentReceipt(patientRecord, consultFee, "Cash");
    }

    await upsertPatientToCloud(patientRecord);
    
    // १. पेशंट डेटा स्थानिक पातळीवर तात्काळ फोर्स-सिंक करणे (Zero Delay Sync)
    try {
      const rawCurrent = localStorage.getItem("clinic_patients_data");
      const list = rawCurrent ? JSON.parse(rawCurrent) : [];
      const updatedList = [patientRecord, ...list.filter((p: any) => p.id !== patientRecord.id)];
      localStorage.setItem("clinic_patients_data", JSON.stringify(updatedList));
      localStorage.setItem("clinic_patients", JSON.stringify(updatedList));
    } catch {}

    invalidatePatients();

    let assignedEpId = "";
    if (!editingPatient) {
      const epId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `00000000-0000-4000-8000-${Date.now().toString().slice(-12)}`;
      assignedEpId = epId;
      const initialEp: EpisodeRecord = {
        id: epId,
        patientId: patientRecord.id,
        patientName: patientRecord.name,
        startDate: new Date().toISOString(),
        chiefComplaint: "1st Visit - Initial Consultation",
        status: "Active"
      };
      const updatedEps = [initialEp, ...episodes];
      setEpisodes(updatedEps);
      saveLocalEpisodes(updatedEps);
      upsertEpisodeToCloud(initialEp);
      setActiveEpisodeId(initialEp.id);
    } else {
      const patientEps = episodes.filter((e) => e.patientId === patientRecord.id);
      const activeEp = patientEps.find((e) => e.status === "Active") ||
        patientEps.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];
      if (activeEp) {
        assignedEpId = activeEp.id;
        setActiveEpisodeId(activeEp.id);
      }
    }

    setActivePatientId(patientRecord.id);
    localStorage.setItem("clinic_active_patient_id", patientRecord.id);
    if (assignedEpId) {
      localStorage.setItem("clinic_active_episode_id", assignedEpId);
    }
    window.dispatchEvent(new Event("clinic_active_patient_changed"));
    setIsRegisterModalOpen(false);

    if (targetRoute === "exam") {
      localStorage.setItem("clinic_auto_open_exam", "true");
      navigate({ to: "/clinical-records" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_active_patient_changed"));
        window.dispatchEvent(new Event("clinic_trigger_exam_modal"));
      }, 100);
    } else if (targetRoute === "treatment_plan") {
      localStorage.setItem("clinic_auto_open_treatment_plan", "true");
      navigate({ to: "/treatment-plan" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_active_patient_changed"));
        window.dispatchEvent(new Event("clinic_trigger_treatment_plan_modal"));
      }, 100);
    }
  };

  const handleDeletePatient = async (patientId: string) => {
    await deletePatientFromCloud(patientId);
    const updatedWeights = { ...patientWeights };
    delete updatedWeights[patientId];
    setPatientWeights(updatedWeights);
    localStorage.setItem(PATIENT_WEIGHTS_KEY, JSON.stringify(updatedWeights));
    const activeId = localStorage.getItem("clinic_active_patient_id");
    if (String(activeId) === String(patientId)) {
      localStorage.removeItem("clinic_active_patient_id");
      setActivePatientId("");
      setActiveEpisodeId(null);
      window.dispatchEvent(new Event("clinic_active_patient_changed"));
    }
    if (viewingPatientProfile?.id === patientId) {
      setViewingPatientProfile(null);
    }
    invalidatePatients();
  };

  const handleShareReceipt = (p: Patient) => {
    setActivePatientForRegSlip(p);
  };

  const getPatientMedicalConditions = (p: Patient): string[] => {
    const list: string[] = [];
    const parse = (val: any) => {
      if (!val) return;
      if (Array.isArray(val)) {
        val.forEach((item) => parse(item));
      } else if (typeof val === "string") {
        const trimmed = val.trim();
        if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
          try {
            const arr = JSON.parse(trimmed);
            if (Array.isArray(arr)) {
              arr.forEach((a) => parse(a));
              return;
            }
          } catch { }
        }
        trimmed
          .replace(/[\[\]"']/g, "")
          .split(/[,;]+/)
          .forEach((s) => {
            const c = s.trim();
            if (c) list.push(c);
          });
      }
    };
    parse((p as any).medicalHistory);
    try {
      const savedRecs = localStorage.getItem(CLINICAL_RECORDS_KEY);
      if (savedRecs) {
        const recs = JSON.parse(savedRecs);
        if (Array.isArray(recs)) {
          const pRecs = recs.filter((r: any) => String(r.patientId) === String(p.id));
          pRecs.forEach((r: any) => parse(r.pastMedicalHistory));
        }
      }
    } catch { }
    return Array.from(new Set(list));
  };

  const filteredPatients = patients.filter((p) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      (p.name || "").toLowerCase().includes(term) ||
      (p.mobile || "").includes(term) ||
      ((p as any).reg_number || "").toLowerCase().includes(term) ||
      (p.registrationId || "").toLowerCase().includes(term)
    );
  });

  const currentPublicCheckinUrl = typeof window !== "undefined"
    ? `${window.location.origin}/self-registration`
    : "http://localhost:8080/self-registration";
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=${encodeURIComponent(currentPublicCheckinUrl)}`;

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE BANNER & CLEAN HEADER ACTIONS */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <span className="size-2 rounded-full bg-blue-600 animate-ping" />
            Practice Directory & Clinical Admissions
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Patient Registration & Directory</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex flex-col gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={openNewRegistration}
            className="inline-flex w-full sm:w-56 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <UserPlus className="size-3.5 shrink-0" />
            <span>Register New Patient</span>
          </button>
          <button
            type="button"
            onClick={() => openNewEpisodeModal(null)}
            className="inline-flex w-full sm:w-56 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <FolderPlus className="size-3.5 shrink-0" />
            <span>Returning Case/New Episode</span>
          </button>
        </div>
      </div>

      {/* WAITING AREA SELF-CHECKINS BANNER & QR CONTROLS (FIT TO WIDTH & COMPACT) */}
      <div className="rounded-xl border border-emerald-300 bg-gradient-to-r from-emerald-50/80 via-teal-50/40 to-white px-3.5 py-2 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`size-2 rounded-full ${selfCheckins.length > 0 ? "bg-emerald-600 animate-ping" : "bg-slate-300"}`} />
            <h2 className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
              <span>Waiting Area Self-Checkins</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono text-white font-bold ${selfCheckins.length > 0 ? "bg-emerald-600" : "bg-slate-400"}`}>
                {selfCheckins.length}
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsQrModalOpen(true)}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-2.5 py-1 rounded-lg shadow-2xs transition cursor-pointer"
            >
              <QrCode className="size-3" />
              <span>📱 QR Poster</span>
            </button>
            <a
              href="/self-registration"
              target="_blank"
              rel="noreferrer"
              className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg hover:bg-blue-100 transition inline-flex items-center"
            >
              <span>Form ↗</span>
            </a>
            <button
              type="button"
              onClick={fetchSelfCheckins}
              className="text-[10px] font-bold text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 px-2 py-1 rounded-lg transition cursor-pointer shadow-2xs"
              title="Refresh Queue"
            >
              ↻
            </button>
          </div>
        </div>

        {selfCheckins.length > 0 && (
          <div className="mt-2 pt-2 border-t border-emerald-200/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {selfCheckins.map((sc) => (
              <div
                key={sc.id}
                className="bg-white rounded-lg border border-emerald-200 px-2.5 py-1.5 shadow-2xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="font-extrabold text-xs text-slate-900 truncate">
                      {sc.first_name} {sc.last_name}
                    </span>
                    <span className="text-[9px] bg-slate-100 text-slate-700 font-bold px-1 rounded shrink-0">
                      {sc.age}y · {sc.gender}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500 mt-0.5 truncate">
                    <span className="font-bold text-emerald-700">📞 {sc.mobile}</span>
                    <span>·</span>
                    <span className="truncate">{sc.chief_complaint || "Routine Checkup"}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDismissSelfCheckin(sc.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition cursor-pointer text-xs"
                    title="Dismiss"
                  >
                    ✕
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdmitSelfCheckin(sc)}
                    className="py-1 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[10px] shadow-2xs transition flex items-center gap-1 cursor-pointer"
                  >
                    <span>Admit →</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* QR CODE & CLINIC WAITING AREA STANDEE MODAL */}
      {isQrModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 font-sans">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 text-center space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Patient Self Check-in Kiosk</span>
              <button
                type="button"
                onClick={() => setIsQrModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                <X className="size-4" />
              </button>
            </div>
            <div id="clinic-qr-poster" className="p-4 rounded-2xl bg-gradient-to-b from-blue-50/60 to-white border border-blue-100 space-y-3">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 leading-tight">
                  Dr. Ghule Dental Care & Root Canal Centre
                </h3>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  तथागत चौक, अंबाजोगाई · 📞 9067801333
                </p>
              </div>
              <div className="bg-white p-3 rounded-2xl shadow-inner border border-slate-200 inline-block mx-auto">
                <img
                  src={qrImageUrl}
                  alt="Waiting Room Check-in QR"
                  className="size-52 mx-auto rounded-lg"
                />
              </div>
              <div>
                <p className="font-extrabold text-xs text-blue-900">
                  कृपया कॅमेऱ्याने QR कोड स्कॅन करा
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Scan to register your appointment details on your phone
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(currentPublicCheckinUrl);
                  alert("Check-in link copied to clipboard!");
                }}
                className="flex-1 py-2 px-3 rounded-xl border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Copy Link
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-[11px] font-bold text-white shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <Printer className="size-3.5" />
                <span>Print Standee</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search patient by Name, Mobile number, or Registration ID (e.g. 2026-10-0001)..."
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

      {/* 3. PATIENT DIRECTORY TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-3 py-3 w-10 text-center">Sr. No.</th>
                <th className="px-4 py-3 min-w-[240px]">Patient Profile</th>
                <th className="px-4 py-3 min-w-[160px]">Referred By</th>
                <th className="px-4 py-3 min-w-[160px]">Billing & Dues</th>
                <th className="px-5 py-3 text-right min-w-[120px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loadingPatients ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-400 font-medium">
                    Syncing patient directory from cloud...
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-400 font-medium">
                    No registered patients found. Click &quot;Register New Patient&quot; above to create one.
                  </td>
                </tr>
              ) : (
                filteredPatients.map((p, index) => {
                  const regDateFormatted = p.createdAt
                    ? new Date(p.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                    : "—";
                  const totalChargesNum = Number((p as any).totalCharges || 200);
                  const totalPaidNum = Number((p as any).totalPaid || 0);
                  const outstandingNum = Number((p as any).outstandingBalance || 0);
                  const rawDocName = (p as any).doctorName || "";
                  const hasReferrer = Boolean(rawDocName.trim());
                  const refRole = (p as any).referredBy || "Referrer";
                  const officialRegNo = (p as any).reg_number || p.registrationId || `REG-${String(index + 1).padStart(4, "0")}`;
                  const regTime = getWhatsAppDispatchTime(`reg_${p.id}`);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* 1st Column: Sr. No. */}
                      <td className="px-3 py-3 text-center font-mono font-bold text-slate-400 text-[11px]">
                        {index + 1}
                      </td>

                      {/* 2nd Column: Patient Profile (Name, Age & Gender, Mobile, Reg ID, Reg Date one below the other) */}
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => setViewingPatientProfile(p)}
                            title="Click to view full Patient Profile Dossier"
                            className="text-left font-extrabold text-slate-900 hover:text-blue-600 transition-colors cursor-pointer text-xs sm:text-sm leading-tight hover:underline block"
                          >
                            {p.name}
                          </button>
                          <div className="text-[11px] text-slate-600 font-medium">
                            {p.age ? `${p.age} yrs` : ""} {p.gender ? `· ${p.gender}` : ""}
                          </div>
                          <div className="text-[11px] font-mono font-semibold text-slate-700 flex items-center gap-1">
                            <Phone className="size-3 text-slate-400" />
                            {p.mobile || "—"}
                          </div>
                          <div className="pt-0.5">
                            <span className="inline-block font-mono text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded shadow-2xs">
                              ID: {officialRegNo}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 font-semibold pt-0.5 flex items-center gap-1">
                            <Calendar className="size-3 text-slate-400" />
                            <span>Date of Registration: {regDateFormatted}</span>
                          </div>
                        </div>
                      </td>

                      {/* 3rd Column: Referred By */}
                      <td className="px-4 py-3 align-top">
                        <div className="space-y-1 pt-1">
                          {hasReferrer ? (
                            <>
                              <span className="inline-block text-[10px] text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-md px-2 py-0.5 font-bold">
                                {refRole === "Doctor" && !rawDocName.toLowerCase().startsWith("dr") ? "Dr. " : ""}{rawDocName}
                              </span>
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleSendReferralGratitudeWhatsApp(p, refRole, rawDocName)}
                                  className="inline-flex items-center gap-1 text-[9px] font-black text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded px-2 py-0.5 cursor-pointer shadow-2xs transition"
                                  title={`Send Referral Gratitude to ${rawDocName}`}
                                >
                                  <WhatsAppIcon className="size-2.5" />
                                  <span>Send Gratitude</span>
                                </button>
                              </div>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-500 font-medium">
                              {(p as any).referredBy || "Self"}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 4th Column: Billing & Dues (With Synced Treatment Plan Charges) */}
                      <td className="px-4 py-3 align-top">
                        <div className="space-y-1 pt-1">
                          <div className="font-mono text-xs">
                            <span className="text-[10px] text-slate-400 mr-1">Bill:</span>
                            <span className="font-bold text-slate-900">₹{totalChargesNum.toLocaleString("en-IN")}</span>
                            <span className="text-slate-300 mx-1">|</span>
                            <span className="text-[10px] text-slate-400 mr-1">Paid:</span>
                            <span className="font-bold text-emerald-600">₹{totalPaidNum.toLocaleString("en-IN")}</span>
                          </div>
                          {/* 🌟 Doctor's Treatment Plan मधून आपोआप आलेले Treatment Charges */}
                          {Number((p as any).treatmentCharges || 0) > 0 && (
                            <div className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.2 rounded w-fit">
                              Tx Plan: ₹{Number((p as any).treatmentCharges).toLocaleString("en-IN")}
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {outstandingNum > 0 ? (
                              <span className="inline-block font-bold text-rose-700 font-mono text-[10px] bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                                Due: ₹{outstandingNum.toLocaleString("en-IN")}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[10px]">
                                <CheckCircle className="size-2.5" />
                                Settled
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setCollectPaymentPatient(p);
                                setCollectIopaQty(0);
                                setCollectCustomAmount(outstandingNum > 0 ? outstandingNum : 0);
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[9.5px] shadow-2xs transition cursor-pointer"
                              title="Collect Payment, IOPA, Treatment Charges"
                            >
                              ₹ Collect
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* 5th Column: Actions */}
                      <td className="px-5 py-3 text-right whitespace-nowrap align-top">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => handleSendPassbookWhatsApp(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-[10.5px] font-extrabold shadow-2xs transition cursor-pointer"
                            title="रुग्णाला WhatsApp वर डिजिटल हेल्थ पासबुकची लिंक पाठवा"
                          >
                            <FileText className="size-3 text-blue-600" />
                            <span>Passbook</span>
                          </button>
                          <ActionSuiteButtons
                            showModulesDropdown={true}
                            patientName={p.name}
                            isDentist={isDentist}
                            onNavigateModule={(path) => navigateToPatientModule(p, path)}
                            showFollowUp={true}
                            followUpLabel="Schedule Follow Up"
                            onFollowUp={() => openFollowUp(p)}
                            onView={() => setViewingPatientProfile(p)}
                            onEdit={() => openEditPatient(p)}
                            onPrint={() => handleShareReceipt(p)}
                            onShare={() => openUniversalWhatsAppForPatient(p)}
                            shareTitle="Send Welcome & Registration via WhatsApp"
                            onDelete={() => handleDeletePatient(p.id)}
                            canDelete={isDentist}
                            deleteDisabledTooltip="Permission Denied: Deleting a patient record is strictly restricted to the Owner Dentist."
                            deleteDescription={`Deleting patient ${p.name} (${officialRegNo}) is restricted to the clinic owner. Please enter administrator password:`}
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

      {/* Follow-Up Modal */}
      <FollowUpModal
        isOpen={isFollowUpModalOpen}
        onClose={() => setIsFollowUpModalOpen(false)}
        patients={patients}
        defaultPatient={followUpPatient}
        onSaved={async () => {
          invalidatePatients();
        }}
      />

      {/* 5. PATIENT PROFILE DOSSIER */}
      {viewingPatientProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <UserCheck className="size-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Patient Profile Dossier</h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Dr. Ghule Dental Care · Official Admissions File
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingPatientProfile(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4.5 space-y-3.5 shadow-2xs">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                    Patient Name
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 block">
                    {viewingPatientProfile.name}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                    Registration No.
                  </span>
                  <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 inline-block">
                    {(viewingPatientProfile as any).reg_number || viewingPatientProfile.registrationId}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 pt-2 border-t border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                    Date of Registration
                  </span>
                  <span className="font-mono font-semibold text-slate-800 text-[11px]">
                    {viewingPatientProfile.createdAt
                      ? new Date(viewingPatientProfile.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })
                      : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                    Age & Gender
                  </span>
                  <span className="font-semibold text-slate-800 text-[11px]">
                    {viewingPatientProfile.age || "—"} yrs · {viewingPatientProfile.gender}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                    Weight
                  </span>
                  <span className="font-mono font-semibold text-slate-800 text-[11px]">
                    {(viewingPatientProfile as any).weight || patientWeights[viewingPatientProfile.id]
                      ? `${(viewingPatientProfile as any).weight || patientWeights[viewingPatientProfile.id]} kg`
                      : "Not Recorded"}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                    Mobile No.
                  </span>
                  <span className="font-mono font-bold text-slate-800 text-[11px] flex items-center gap-1">
                    <Phone className="size-3 text-slate-400" />
                    {viewingPatientProfile.mobile || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                    Referred By
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-800 text-[11px]">
                      {(viewingPatientProfile as any).doctorName
                        ? `${(viewingPatientProfile as any).referredBy || "Referred"}: ${(viewingPatientProfile as any).doctorName}`
                        : ((viewingPatientProfile as any).referredBy || "Self")}
                    </span>
                    {(viewingPatientProfile as any)?.doctorName && (
                      <button
                        type="button"
                        onClick={() => viewingPatientProfile && handleSendReferralGratitudeWhatsApp(viewingPatientProfile, (viewingPatientProfile as any).referredBy || "Doctor", (viewingPatientProfile as any).doctorName)}
                        className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded px-2 py-0.5 cursor-pointer shadow-2xs transition"
                        title="Send Direct Referral Gratitude via WhatsApp"
                      >
                        <WhatsAppIcon className="size-3" />
                        <span>Send Gratitude</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                  Residential Address
                </span>
                <span className="font-medium text-slate-700 text-xs">
                  {viewingPatientProfile.address || "No residential address provided."}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5 flex items-center gap-1">
                  <HeartPulse className="size-3 text-rose-600" />
                  Medical Condition(s)
                </span>
                {(() => {
                  const conditions = getPatientMedicalConditions(viewingPatientProfile);
                  return conditions.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {conditions.map((cond) => (
                        <span
                          key={cond}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse shadow-xs border border-rose-700"
                        >
                          <AlertCircle className="size-3" />
                          <span>{cond}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">No systemic conditions recorded.</span>
                  );
                })()}
              </div>
              {/* EPISODES OF CARE HUB */}
              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <FileSpreadsheet className="size-3 text-blue-600" />
                    Episodes of Care (Cases)
                  </span>
                  <button
                    type="button"
                    onClick={() => openNewEpisodeModal(viewingPatientProfile)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-[10px] font-bold border border-blue-200 transition cursor-pointer shadow-2xs"
                  >
                    + Returning Case/New Episode
                  </button>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {(() => {
                    const patientEpisodes = episodes.filter(e => e.patientId === viewingPatientProfile.id).sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
                    if (patientEpisodes.length === 0) {
                      return <span className="text-[11px] text-slate-400 italic">No isolated episodes found. Older records belong to the global legacy file.</span>;
                    }
                    return patientEpisodes.map(ep => (
                      <div key={ep.id} className="flex justify-between items-center bg-white border border-slate-200 p-2.5 rounded-xl shadow-2xs">
                        <div>
                          <div className="text-[11px] font-bold text-slate-800">{ep.chiefComplaint}</div>
                          <div className="text-[9px] text-slate-500 font-mono mt-0.5">
                            {new Date(ep.startDate).toLocaleDateString('en-IN')} • {(ep as any).episode_number || ep.id}
                          </div>
                        </div>
                        <span className={`text-[9px] font-bold px-2 py-1 rounded-full ${ep.status === 'Active' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-slate-50 text-slate-500 border border-slate-200'}`}>
                          {ep.status}
                        </span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingPatientProfile;
                    setViewingPatientProfile(null);
                    openUniversalWhatsAppForPatient(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold border border-emerald-200 transition cursor-pointer shadow-2xs"
                >
                  <WhatsAppIcon className="size-3.5" />
                  <span>WhatsApp Hub</span>
                </button>
                {isDentist && (
                  <button
                    type="button"
                    onClick={() => {
                      const idToDelete = viewingPatientProfile.id;
                      const patName = viewingPatientProfile.name;
                      if (
                        confirm(
                          `Are you sure you want to permanently delete patient "${patName}" and their full clinical profile? This cannot be undone.`
                        )
                      ) {
                        handleDeletePatient(idToDelete);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold border border-rose-200 transition cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    <span>Delete Profile</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingPatientProfile;
                    setViewingPatientProfile(null);
                    openEditPatient(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold border border-amber-200 transition cursor-pointer"
                >
                  <Edit2 className="size-3.5" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingPatientProfile(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. RETURNING CASE / NEW EPISODE MODAL */}
      {isNewEpisodeModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 text-xs font-sans max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-2xs shrink-0">
                  <FolderPlus className="size-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Returning Case / New Episode</h3>
                  <p className="text-[11px] text-slate-500 font-medium">Admit returning patient & configure admission charges</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewEpisodeModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-3.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Returning Patient *</label>
                <select
                  value={newEpisodePatient?.id || ""}
                  onChange={(e) => {
                    const pat = patients.find((p) => String(p.id) === e.target.value);
                    setNewEpisodePatient(pat || null);
                    if (pat) {
                      const syncedTx = fetchPatientTreatmentPlanCost(pat.id);
                      setEpTreatmentCharges(syncedTx);
                    } else {
                      setEpTreatmentCharges(0);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 outline-none focus:border-emerald-500 font-semibold cursor-pointer shadow-2xs"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({(p as any).reg_number || p.registrationId})</option>
                  ))}
                </select>
              </div>
              {newEpisodePatient && (
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-900">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertCircle className="size-4 text-amber-600 shrink-0" />
                    <span>Previous Outstanding Due:</span>
                  </div>
                  <span className="font-mono font-extrabold text-sm text-rose-700">
                    ₹{(Number((newEpisodePatient as any).outstandingBalance) || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Chief Complaint / Case Name (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Pain in lower right molar, Bleeding gums, Broken restoration... (Defaults to 'Routine Visit / Follow-up')"
                  value={newEpisodeComplaint}
                  onChange={(e) => setNewEpisodeComplaint(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all resize-none text-xs font-medium text-slate-800 shadow-2xs"
                />
              </div>
              <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900 uppercase text-[10px] tracking-wider block">
                    Reception Admission & Clinic Charges
                  </span>
                  <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                    ⚠️ Verify 'Collect Now' before saving
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Consult Fee */}
                  {(() => {
                    const isConsultFeeUnresolved = (Number(epConsultationFee) || 0) > 0 && !epCollectConsultationNow && !epWaiveConsultation;
                    return (
                      <div className={`rounded-xl border p-3 shadow-2xs transition-all relative flex flex-col justify-between ${
                        isConsultFeeUnresolved
                          ? 'bg-amber-50/50 border-amber-400 ring-2 ring-amber-300/80 shadow-md'
                          : epWaiveConsultation 
                            ? 'bg-slate-50 border-slate-200 opacity-70' 
                            : 'bg-white border-blue-200'
                      }`}>
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[11px] text-slate-800">Consultation Fee</span>
                            <span className="text-[9px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">Master Rate (₹200)</span>
                          </div>
                          <div className="mt-3 flex items-center justify-center">
                            <label className={`w-full flex items-center justify-center gap-1.5 cursor-pointer text-[11px] font-black py-2 rounded-xl border transition-all ${
                              epCollectConsultationNow 
                                ? "bg-emerald-600 text-white border-emerald-700 shadow-2xs" 
                                : "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                            }`}>
                              <input
                                type="checkbox"
                                checked={epCollectConsultationNow}
                                onChange={(e) => {
                                  setEpCollectConsultationNow(e.target.checked);
                                  if (e.target.checked) setEpWaiveConsultation(false);
                                }}
                                disabled={epWaiveConsultation}
                                className="size-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 cursor-pointer"
                              />
                              <span>{epCollectConsultationNow ? "✓ Fee Collected" : "Collect Now"}</span>
                            </label>
                          </div>
                        </div>
                        <div className="flex items-center justify-between mt-3 border-t border-slate-100 pt-1.5">
                          {isConsultFeeUnresolved ? (
                            <span className="text-[9.5px] font-black text-rose-600 animate-pulse">
                              ⚠️ एक पर्याय निवडा
                            </span>
                          ) : (
                            <span />
                          )}
                          <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-rose-600">
                            <input
                              type="checkbox"
                              checked={epWaiveConsultation}
                              onChange={(e) => {
                                setEpWaiveConsultation(e.target.checked);
                                if (e.target.checked) setEpCollectConsultationNow(false);
                              }}
                              className="rounded border-rose-300 text-rose-600 accent-rose-600 cursor-pointer"
                            />
                            Waive Fee
                          </label>
                        </div>
                      </div>
                    );
                  })()}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col justify-center text-slate-500 text-[11px] leading-relaxed">
                    ℹ️ <strong>टीप:</strong> IOPA X-Rays आणि Treatment Charges चे पेमेंट आता डॅशबोर्डवरील <strong>'Collect Payment'</strong> पर्यायातून सोयीनुसार जमा करता येईल.
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 pt-0.5 leading-relaxed">
                Starting this episode sets up a clean operational folio linked to this visit and preserves previous charts safely in history.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsNewEpisodeModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              {(() => {
                const isEpBlocked = !newEpisodePatient || ((Number(epConsultationFee) || 0) > 0 && !epCollectConsultationNow && !epWaiveConsultation);
                return (
                  <button
                    type="button"
                    onClick={handleCreateEpisode}
                    disabled={isEpBlocked}
                    className={`rounded-xl px-5 py-2 font-bold text-white shadow-md transition ${
                      isEpBlocked
                        ? "bg-slate-300 text-slate-500 cursor-not-allowed shadow-none"
                        : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-500/20 cursor-pointer"
                    }`}
                    title={isEpBlocked ? "Start Episode करण्यासाठी Consult Fee चे 'Collect Now' किंवा 'Waive' निवडा" : "Start Episode"}
                  >
                    Start Episode
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* 7. NEW / EDIT REGISTRATION MODAL */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
                  <UserPlus className="size-4" />
                </span>
                {editingPatient ? "Edit Registered Patient" : (
                  <div className="flex items-center gap-2">
                    <span>New Patient Registration</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-mono text-xs font-black border border-blue-200">
                      {editingPatient ? (editingPatient as any).registrationId : generateRegistrationId(patients)}
                    </span>
                  </div>
                )}
              </h2>
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              {/* १. First Name & Last Name (Auto-Capitalization) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="First Name"
                    value={firstName}
                    onChange={(e) => {
                      const val = e.target.value;
                      const capitalized = val ? val.charAt(0).toUpperCase() + val.slice(1) : "";
                      setFirstName(capitalized);
                    }}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-semibold text-xs capitalize"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Last Name"
                    value={lastName}
                    onChange={(e) => {
                      const val = e.target.value;
                      const capitalized = val ? val.charAt(0).toUpperCase() + val.slice(1) : "";
                      setLastName(capitalized);
                    }}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-semibold text-xs capitalize"
                  />
                </div>
              </div>

              {/* 🎯 ULTRA-COMPACT SINGLE ROW: GENDER, AGE + DOB, WEIGHT, MOBILE NUMBER */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                {/* 1. Gender (लहान कॉलम - 2 Cols) */}
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1 text-[11px] text-slate-700">Gender *</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as any)}
                    className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs font-semibold outline-none focus:border-primary cursor-pointer shadow-2xs"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                {/* 2. Age with Integrated DOB Calendar Button (3 Cols) */}
                <div className="sm:col-span-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-[11px] text-slate-700">Age *</label>
                    <span className="text-[9px] text-slate-400 font-mono font-bold">{dob ? dob : "Max 120"}</span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      min={0}
                      max={120}
                      placeholder="Age"
                      value={age}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") {
                          setAge("");
                          return;
                        }
                        const val = Number(raw);
                        if (val > 120) setAge(120);
                        else if (val < 0) setAge(0);
                        else setAge(val);
                      }}
                      className="w-full rounded-xl border border-border bg-background pl-3 pr-8 py-2 text-xs font-mono font-bold outline-none focus:border-primary shadow-2xs"
                    />
                    {/* एकात्मिक DOB कॅलेंडर आयकॉन (क्लिक केल्यावर DOB निवडता येईल) */}
                    <div className="absolute right-2 flex items-center" title="Click to pick Date of Birth (DOB)">
                      <Calendar className="size-3.5 text-blue-600 pointer-events-none" />
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => handleDobChange(e.target.value)}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Weight kg (2.5 Cols) */}
                <div className="sm:col-span-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-[11px] text-slate-800">
                      Weight <span className="text-rose-600">*</span>
                    </label>
                    <span className="text-[9px] text-slate-400 font-mono font-bold">1-250 kg</span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={250}
                    step="0.5"
                    required
                    placeholder="kg"
                    value={weight}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") {
                        setWeight("");
                        return;
                      }
                      const val = Number(raw);
                      if (val > 250) setWeight(250);
                      else if (val < 0) setWeight(1);
                      else setWeight(val);
                    }}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono font-bold outline-none focus:border-primary shadow-2xs ring-1 ring-inset ring-rose-500/20"
                  />
                </div>

                {/* 4. Mobile Number (4.5 Cols - Smart Clean Formatting) */}
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-[11px] text-slate-700">Mobile *</label>
                    <span className={`text-[10px] font-mono font-bold ${mobile.length === 10 ? "text-emerald-600" : "text-rose-600"}`}>
                      {mobile.length}/10
                    </span>
                  </div>
                  <input
                    type="tel"
                    maxLength={10}
                    placeholder="10-digit number"
                    value={mobile}
                    onChange={(e) => {
                      let raw = e.target.value.replace(/\D/g, "");
                      // जर +91 किंवा 0 सुरुवातीला पेस्ट झाले असेल तर ते वगळून अचूक 10 आकडे ठेवणे
                      if (raw.length > 10) {
                        raw = raw.slice(-10);
                      }
                      setMobile(raw);
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      const pastedData = e.clipboardData.getData("text");
                      let cleaned = pastedData.replace(/\D/g, "");
                      if (cleaned.length > 10) {
                        cleaned = cleaned.slice(-10);
                      }
                      setMobile(cleaned);
                    }}
                    className={`w-full rounded-xl border px-3 py-2 outline-none font-mono font-bold text-xs shadow-2xs transition-all ${
                      mobile.length === 10
                        ? "border-emerald-400 bg-emerald-50/20 text-slate-900 focus:border-emerald-600"
                        : mobile.length > 0
                        ? "border-rose-300 bg-rose-50/20 text-rose-900 focus:border-rose-500"
                        : "border-border bg-background focus:border-primary"
                    }`}
                  />
                </div>
              </div>

              {/* REFERRAL SECTION */}
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-extrabold text-indigo-950 uppercase text-[10px] tracking-wider">
                    Referral Information
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      Source / Referral Type
                    </label>
                    <select
                      value={referredBy}
                      onChange={(e) => {
                        const val = e.target.value;
                        setReferredBy(val);
                        if (val === "Self" || val === "Google") {
                          setDoctorName("");
                        }
                      }}
                      className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-primary shadow-2xs cursor-pointer"
                    >
                      <option value="Self">Self (Direct Walk-in)</option>
                      <option value="Doctor">Doctor Referral</option>
                      <option value="Patient">Existing Patient</option>
                      <option value="Friend">Friend / Relative</option>
                      <option value="Google">Google / Online Search</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      {referredBy === "Doctor"
                        ? "Doctor's Name *"
                        : referredBy === "Self" || referredBy === "Google"
                          ? "Name (Disabled)"
                          : "Referrer Name *"}
                    </label>
                    <input
                      type="text"
                      disabled={referredBy === "Self" || referredBy === "Google"}
                      placeholder={
                        referredBy === "Doctor"
                          ? "e.g. Thorat / Deshmukh"
                          : referredBy === "Self" || referredBy === "Google"
                            ? "Not required for Self/Online"
                            : "e.g. Mayur Ghule"
                      }
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-primary shadow-2xs disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Address</label>
                <input
                  type="text"
                  placeholder="Short area / locality"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-primary font-medium"
                />
              </div>

              {/* RECEPTION ADMISSION CHARGES (EXACTLY UNIFORM WITH RETURNING CASE) */}
              <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900 uppercase text-[10px] tracking-wider block">
                    Reception Admission & Clinic Charges
                  </span>
                  <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                    ⚠️ Verify 'Collect Now' before saving
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Consult Fee */}
                  {(() => {
                    const isRegConsultFeeUnresolved = !editingPatient && (Number(consultationFee) || 0) > 0 && !collectConsultationNow && !waiveConsultation;
                    return (
                      <div className={`rounded-xl border p-3 shadow-2xs transition-all relative flex flex-col justify-between ${
                        isRegConsultFeeUnresolved
                          ? 'bg-amber-50/50 border-amber-400 ring-2 ring-amber-300/80 shadow-md'
                          : waiveConsultation 
                            ? 'bg-slate-50 border-slate-200 opacity-70' 
                            : 'bg-white border-blue-200'
                      }`}>
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[11px] text-slate-800">Consultation Fee</span>
                            <span className="text-[9px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">Master Rate (₹200)</span>
                          </div>
                          <div className="mt-3 flex items-center justify-center">
                            <label className={`w-full flex items-center justify-center gap-1.5 cursor-pointer text-[11px] font-black py-2 rounded-xl border transition-all ${
                              collectConsultationNow 
                                ? "bg-emerald-600 text-white border-emerald-700 shadow-2xs" 
                                : "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                            }`}>
                              <input
                                type="checkbox"
                                checked={collectConsultationNow}
                                onChange={(e) => {
                                  setCollectConsultationNow(e.target.checked);
                                  if (e.target.checked) setWaiveConsultation(false);
                                }}
                                disabled={waiveConsultation}
                                className="size-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 cursor-pointer"
                              />
                              <span>{collectConsultationNow ? "✓ Fee Collected" : "Collect Now"}</span>
                            </label>
                          </div>
                        </div>
                        <div className="flex items-center justify-between mt-3 border-t border-slate-100 pt-1.5">
                          {isRegConsultFeeUnresolved ? (
                            <span className="text-[9.5px] font-black text-rose-600 animate-pulse">
                              ⚠️ एक पर्याय निवडा
                            </span>
                          ) : (
                            <span />
                          )}
                          <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-rose-600">
                            <input
                              type="checkbox"
                              checked={waiveConsultation}
                              onChange={(e) => {
                                setWaiveConsultation(e.target.checked);
                                if (e.target.checked) setCollectConsultationNow(false);
                              }}
                              className="rounded border-rose-300 text-rose-600 accent-rose-600 cursor-pointer"
                            />
                            Waive Fee
                          </label>
                        </div>
                      </div>
                    );
                  })()}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col justify-center text-slate-500 text-[11px] leading-relaxed">
                    ℹ️ <strong>टीप:</strong> IOPA X-Rays आणि Treatment Charges चे पेमेंट आता डॅशबोर्डवरील <strong>'Collect Payment'</strong> पर्यायातून सोयीनुसार जमा करता येईल.
                  </div>
                </div>
              </div>
            </div>

            {/* 🚀 ACTION BUTTONS: SAVE & PROCEED DIRECT ACCESS (ONLY CLINICAL EXAM) */}
            <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-border gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2.5 font-bold text-xs text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <div className="flex items-center gap-2">
                {(() => {
                  const isRegBlocked = !editingPatient && (Number(consultationFee) || 0) > 0 && !collectConsultationNow && !waiveConsultation;
                  return (
                    <button
                      type="button"
                      onClick={() => handleSavePatient("exam")}
                      disabled={isRegBlocked}
                      className={`rounded-xl px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition flex items-center gap-2 ${
                        isRegBlocked
                          ? "bg-slate-300 text-slate-500 cursor-not-allowed shadow-none"
                          : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/20 cursor-pointer"
                      }`}
                      title={isRegBlocked ? "पुढे जाण्यासाठी Consult Fee चे 'Collect Now' किंवा 'Waive' निवडा" : "Save & Proceed"}
                    >
                      <Stethoscope className="size-4" />
                      <span>Save & Proceed to Clinical Exam →</span>
                    </button>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. PRINTABLE RECEIPT MODAL */}
      {activeReceiptForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-emerald-50 text-emerald-600">
                  <Receipt className="size-4" />
                </span>
                Payment Receipt Generated
              </h3>
              <button type="button" onClick={() => setActiveReceiptForPrint(null)} className="text-muted-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            <div className="rounded-xl border border-border/80 bg-background p-4 text-xs space-y-3 font-sans shadow-inner">
              <ClinicLetterhead compact={true} />
              <div className="flex justify-between items-center text-[11px] pt-1">
                <span className="font-mono font-bold text-primary">Receipt: {activeReceiptForPrint.receiptNo}</span>
                <span className="text-muted-foreground">{activeReceiptForPrint.date}</span>
              </div>
              <div className="space-y-1 text-[11px] bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <p>
                  <span className="text-muted-foreground">Patient Name:</span>{" "}
                  <strong>{activeReceiptForPrint.patientName}</strong>
                </p>
                <p>
                  <span className="text-muted-foreground">Registration ID:</span>{" "}
                  <strong className="font-mono">{activeReceiptForPrint.registrationId}</strong>
                </p>
                <p>
                  <span className="text-muted-foreground">Payment Mode:</span>{" "}
                  <strong>{activeReceiptForPrint.modeOfPayment}</strong>
                </p>
              </div>
              <div className="flex justify-between items-center border-t border-b border-border/60 py-2.5 text-xs">
                <span className="font-bold text-foreground">Amount Paid:</span>
                <span className="font-mono font-extrabold text-emerald-600 text-base">
                  ₹{activeReceiptForPrint.amount}
                </span>
              </div>
              <div className="pt-2 text-right">
                <p className="text-[10px] text-muted-foreground">Doctor's Signature</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveReceiptForPrint(null)}
                className="rounded-xl border border-border px-4 py-2 font-semibold text-xs text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
              >
                <Printer className="size-3.5" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. VIEW PATIENT DETAILS MODAL */}
      {viewingPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
                  <Eye className="size-4" />
                </span>
                Patient Ledger Details
              </h3>
              <button type="button" onClick={() => setViewingPatient(null)} className="text-muted-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-2 text-slate-700">
              <p><span className="text-slate-400">Registration ID:</span> <strong className="font-mono text-primary">{(viewingPatient as any).reg_number || viewingPatient.registrationId}</strong></p>
              <p><span className="text-slate-400">Full Name:</span> <strong className="text-slate-900 text-sm">{viewingPatient.name}</strong></p>
              <p><span className="text-slate-400">Mobile:</span> <strong className="font-mono text-slate-900">{viewingPatient.mobile}</strong></p>
              <p><span className="text-slate-400">Age / Gender:</span> <strong>{viewingPatient.age} yrs · {viewingPatient.gender}</strong></p>
              <p><span className="text-slate-400">Address:</span> <span>{viewingPatient.address || "N/A"}</span></p>
              <p><span className="text-slate-400">Referred By:</span> <span>{(viewingPatient as any).referredBy} {(viewingPatient as any).doctorName ? `(${(viewingPatient as any).doctorName})` : ""}</span></p>
              {(viewingPatient as any).followUpDate && (
                <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-2.5 text-indigo-800">
                  <p className="font-bold flex items-center gap-1.5">
                    <CalendarCheck className="size-4 text-indigo-600" />
                    Next Follow-Up: {(viewingPatient as any).followUpDate}
                  </p>
                  {(viewingPatient as any).followUpNotes && (
                    <p className="text-[11px] text-indigo-600 mt-1">{(viewingPatient as any).followUpNotes}</p>
                  )}
                </div>
              )}
              <div className="border-t border-slate-200 pt-3 space-y-1.5 bg-slate-50 p-3 rounded-xl">
                <p><span className="text-slate-500">Consultation Fee:</span> ₹{(viewingPatient as any).consultationFee || 200}</p>
                <p><span className="text-slate-500">IOPA Charges ({(viewingPatient as any).iopaCount || 0} units):</span> ₹{(viewingPatient as any).iopaCharges || 0}</p>
                <p><span className="text-slate-500">Final Treatment Charges:</span> <strong className="text-emerald-600 font-mono">₹{(viewingPatient as any).treatmentCharges || 0}</strong></p>
                <p className="font-bold pt-1 border-t border-slate-200"><span className="text-slate-500">Total Bill:</span> <span className="font-mono">₹{(viewingPatient as any).totalCharges || 200}</span></p>
                <p className="font-bold text-emerald-600"><span className="text-slate-500">Amount Paid:</span> <span className="font-mono">₹{(viewingPatient as any).totalPaid || 0}</span></p>
                <p className="font-bold text-red-600"><span className="text-slate-500">Outstanding Due:</span> <span className="font-mono">₹{viewingPatient.outstandingBalance || 0}</span></p>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setViewingPatient(null)}
                className="rounded-xl border border-border px-4 py-2 font-semibold text-xs text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. अधिकृत युनिव्हर्सल व्हॉट्सॲप डिस्पॅच हब */}
      <UniversalWhatsAppHub
        isOpen={isUniversalWaOpen}
        onClose={() => {
          setIsUniversalWaOpen(false);
          setUniversalWaPatient(null);
        }}
        patient={universalWaPatient}
      />

      {/* 🌟 11. डॅशबोर्डवरील स्वतंत्र कलेक्ट पेमेंट मोडल (IOPA + TREATMENT CHARGES + DUES) */}
      {collectPaymentPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 font-sans">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  ₹
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Collect Payment & Charges</h3>
                  <p className="text-[10px] text-slate-500">{collectPaymentPatient.name} ({collectPaymentPatient.registrationId})</p>
                </div>
              </div>
              <button onClick={() => setCollectPaymentPatient(null)} className="text-slate-400 hover:text-slate-700">
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3">
              {/* १. IOPA X-Ray Box */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-800">1. IOPA X-Ray Charges (₹{getMasterIopaFee()}/unit)</span>
                  <span className="font-mono font-bold text-blue-700">₹{collectIopaQty * getMasterIopaFee()}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    placeholder="Qty"
                    value={collectIopaQty || ""}
                    onChange={(e) => setCollectIopaQty(Number(e.target.value) || 0)}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-mono font-bold"
                  />
                  <span className="text-[11px] text-slate-500">IOPA एक्स-रे संख्या टाका</span>
                </div>
              </div>

              {/* २. Treatment Plan Sync Box */}
              <div className="bg-indigo-50/40 p-3 rounded-xl border border-indigo-100 space-y-1">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-indigo-950">2. Treatment Charges (Synced)</span>
                  <span className="font-mono font-bold text-indigo-700">
                    ₹{fetchPatientTreatmentPlanCost(collectPaymentPatient.id).toLocaleString("en-IN")}
                  </span>
                </div>
                <p className="text-[10px] text-indigo-600 italic">
                  ✓ Doctor's Treatment Plan मधून आपोआप सिंक झालेले चार्जेस
                </p>
              </div>

              {/* ३. थकबाकी आणि जमा रक्कम */}
              <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-200 space-y-2">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-600 font-semibold">Current Balance Due:</span>
                  <span className="font-mono font-extrabold text-rose-700">
                    ₹{Number(collectPaymentPatient.outstandingBalance || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-700 mb-1">
                    जमा करावयाची एकूण रक्कम (Amount to Collect) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={collectCustomAmount || ""}
                    onChange={(e) => setCollectCustomAmount(Number(e.target.value) || 0)}
                    placeholder="₹ रक्कम टाका"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-extrabold text-emerald-700 outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  {(["Cash", "UPI", "Card"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCollectPaymentMode(mode)}
                      className={`flex-1 py-1 rounded-lg text-xs font-bold border transition ${
                        collectPaymentMode === mode
                          ? "bg-emerald-600 text-white border-emerald-700 shadow-2xs"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCollectPaymentPatient(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
              >
                रद्द करा
              </button>
              <button
                type="button"
                onClick={async () => {
                  const amt = Number(collectCustomAmount) || 0;
                  const iopaAmt = collectIopaQty * getMasterIopaFee();
                  const totalAddition = iopaAmt;
                  const prevTotalCharges = Number((collectPaymentPatient as any).totalCharges) || 0;
                  const prevTotalPaid = Number((collectPaymentPatient as any).totalPaid) || 0;
                  
                  let newReceipt: any = null;
                  if (amt > 0) {
                    newReceipt = createPaymentReceipt(collectPaymentPatient, amt, collectPaymentMode);
                  }

                  const updatedPatientObj: any = {
                    ...collectPaymentPatient,
                    iopaCount: (Number((collectPaymentPatient as any).iopaCount) || 0) + collectIopaQty,
                    iopaCharges: (Number((collectPaymentPatient as any).iopaCharges) || 0) + iopaAmt,
                    totalCharges: prevTotalCharges + totalAddition,
                    totalPaid: prevTotalPaid + amt,
                    outstandingBalance: Math.max(0, (prevTotalCharges + totalAddition) - (prevTotalPaid + amt)),
                  };

                  await upsertPatientToCloud(updatedPatientObj);
                  invalidatePatients();
                  setCollectPaymentPatient(null);
                  if (newReceipt) {
                    setActiveReceiptForPrint(newReceipt);
                  } else {
                    alert("✅ पेमेंट व चार्जेस यशस्वीरीत्या सेव्ह झाले!");
                  }
                }}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow-sm cursor-pointer"
              >
                जमा करा (Save Payment) ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 12. डिजिटल पासबुक प्रिव्ह्यू मोडल (थेट WhatsApp न उघडता आधी प्रिव्ह्यू) */}
      {passbookPatientPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 font-sans">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl border border-slate-200 space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-blue-600" />
                <h3 className="font-extrabold text-sm text-slate-900">Digital Health Passbook</h3>
              </div>
              <button onClick={() => setPassbookPatientPreview(null)} className="text-slate-400 hover:text-slate-700">
                <X className="size-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-50/70 to-indigo-50/40 border border-blue-200 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900">{passbookPatientPreview.name}</h4>
                  <p className="text-[11px] text-slate-500 font-mono">ID: {passbookPatientPreview.registrationId}</p>
                </div>
                <span className="bg-blue-600 text-white font-bold px-2 py-0.5 rounded text-[10px]">Active</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-blue-200/60 font-mono text-[11px]">
                <div>
                  <span className="text-slate-500 text-[10px] block">Total Bill:</span>
                  <span className="font-bold text-slate-800">₹{Number((passbookPatientPreview as any).totalCharges || 200)}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] block">Paid:</span>
                  <span className="font-bold text-emerald-600">₹{Number((passbookPatientPreview as any).totalPaid || 0)}</span>
                </div>
              </div>
              <div className="pt-1 text-[10.5px] text-slate-600">
                रुग्णाला ही डिजिटल पासबुक लिंक WhatsApp द्वारे पाठवायची असल्यास खालील बटणावर क्लिक करा.
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPassbookPatientPreview(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  directLaunchClinicWhatsApp(passbookPatientPreview, "digital_passbook");
                  setPassbookPatientPreview(null);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <WhatsAppIcon className="size-3.5" />
                <span>Share via WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 13. अधिकृत OPD PATIENT REGISTRATION SLIP / CASE CARD (PRINT PREVIEW) */}
      {activePatientForRegSlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 font-sans print:p-0 print:static print:bg-white print:block">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto print:border-none print:shadow-none print:p-0 print:max-h-none print:w-full">
            <div className="no-print flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Printer className="size-4 text-blue-600" />
                <h3 className="font-extrabold text-sm text-slate-900">Patient Registration Slip Preview</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Printer className="size-3.5" />
                  <span>Print Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePatientForRegSlip(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-white space-y-4 print:p-0">
              <ClinicLetterhead
                patient={{
                  name: activePatientForRegSlip.name,
                  registrationId: activePatientForRegSlip.registrationId,
                  age: activePatientForRegSlip.age,
                  gender: activePatientForRegSlip.gender,
                }}
                issueDate={activePatientForRegSlip.createdAt ? activePatientForRegSlip.createdAt.split("T")[0] : new Date().toISOString().split("T")[0]}
              >
                <div className="space-y-4 pt-2 text-xs text-slate-900">
                  <div className="py-1 border-y border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px]">
                    Official Outpatient Registration Card & Admission Folio
                  </div>

                  <div className="grid grid-cols-2 gap-3 border border-slate-200 p-3 rounded-xl bg-slate-50/50">
                    <div>
                      <span className="text-slate-500 font-semibold block text-[10px]">Patient Name:</span>
                      <strong className="text-sm text-slate-900">{activePatientForRegSlip.name}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 font-semibold block text-[10px]">Registration ID:</span>
                      <strong className="font-mono text-sm text-blue-800">{activePatientForRegSlip.registrationId}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 font-semibold block text-[10px]">Age / Gender / Weight:</span>
                      <strong>{activePatientForRegSlip.age} yrs · {activePatientForRegSlip.gender} {(activePatientForRegSlip as any).weight ? `· ${(activePatientForRegSlip as any).weight} kg` : ""}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 font-semibold block text-[10px]">Contact Mobile:</span>
                      <strong className="font-mono">{activePatientForRegSlip.mobile || "—"}</strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500 font-semibold block text-[10px]">Address:</span>
                      <span>{activePatientForRegSlip.address || "Local Ambajogai"}</span>
                    </div>
                  </div>

                  <div className="border border-slate-200 p-3 rounded-xl space-y-1">
                    <span className="font-bold text-slate-700 block text-[10.5px]">Admission Financials:</span>
                    <div className="flex justify-between items-center text-[11px]">
                      <span>Consultation Fee: ₹{(activePatientForRegSlip as any).consultationFee || 200}</span>
                      <span>Paid: ₹{(activePatientForRegSlip as any).totalPaid || 0}</span>
                      <span className="font-bold text-rose-600">Due: ₹{activePatientForRegSlip.outstandingBalance || 0}</span>
                    </div>
                  </div>

                  <div className="pt-8 flex justify-between items-end border-t border-slate-200 mt-6 text-[10px]">
                    <span className="text-slate-400">Printed from Dr. Ghule Dental Clinic Portal</span>
                    <div className="text-right">
                      <p className="font-extrabold text-slate-900 text-xs">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
                      <p className="text-slate-500">Authorized Signature & Stamp</p>
                    </div>
                  </div>
                </div>
              </ClinicLetterhead>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}