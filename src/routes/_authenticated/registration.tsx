import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Users,
  UserPlus,
  Search,
  Trash2,
  Edit,
  Printer,
  Share2,
  Stethoscope,
  Lock,
  X,
  DollarSign,
  Receipt,
  Eye,
  CheckCircle,
  Calendar,
  CalendarCheck,
  FileText,
  Pill,
  ClipboardList,
  CheckSquare,
  FileSpreadsheet,
  ChevronDown,
  Clock,
  Sparkles,
} from "lucide-react";
import {
  Patient,
  generateRegistrationId,
  generateReceiptNo,
  generateBillNo,
  setActivePatientId,
  getCurrentUserSession,
  BillRecord,
  syncPatientsFromCloud,
  upsertPatientToCloud,
  deletePatientFromCloud,
  upsertAppointmentToCloud,
  AppointmentRecord,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/registration")({
  component: RegistrationPage,
});

const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const APPOINTMENTS_STORAGE_KEY = "clinic_appointments_data";
const PATIENT_WEIGHTS_KEY = "clinic_patient_weights_data";
const ADMIN_PASSWORD_KEY = "clinic_admin_password";

export function RegistrationPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();
  const isDentist = currentSession?.role?.toLowerCase() === "dentist";

  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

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
      return [];
    }
  });

  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [viewingPatient, setViewingPatient] = useState<Patient | null>(null);
  const [activeReceiptForPrint, setActiveReceiptForPrint] = useState<any | null>(null);
  const [openActionDropdownId, setOpenActionDropdownId] = useState<string | null>(null);

  // Follow-Up Modal States
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);
  const [followUpSearchTerm, setFollowUpSearchTerm] = useState("");
  const [followUpDate, setFollowUpDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [followUpTimeSlot, setFollowUpTimeSlot] = useState("10:30 AM");
  const [followUpNotes, setFollowUpNotes] = useState("Post-treatment clinical evaluation & checkup");
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [depositSearchTerm, setDepositSearchTerm] = useState("");
  const [selectedDepositPatient, setSelectedDepositPatient] = useState<Patient | null>(null);
  const [depositAmount, setDepositAmount] = useState<number | "">(200);
  const [depositMode, setDepositMode] = useState<"Cash" | "UPI" | "Card" | "Bank Transfer">("Cash");

  const [deletePatientId, setDeletePatientId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [mobile, setMobile] = useState("");
  const [dob, setDob] = useState("");
  const [age, setAge] = useState<number | "">("");
  const [weight, setWeight] = useState<number | "">("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [referredBy, setReferredBy] = useState<"Self" | "Friend" | "Patient" | "Google" | "Doctor">("Self");
  const [doctorName, setDoctorName] = useState("");
  const [address, setAddress] = useState("");

  const [isComplimentary, setIsComplimentary] = useState(false);
  const [consultationFee, setConsultationFee] = useState(200);
  const [collectConsultationNow, setCollectConsultationNow] = useState(true);
  const [iopaCount, setIopaCount] = useState(0);
  const [treatmentCharges, setTreatmentCharges] = useState(0);

  // Fetch live patients and synced weights from Supabase cloud on page load
  useEffect(() => {
    async function fetchPatients() {
      try {
        const [cloudPatients, weightsRes] = await Promise.all([
          syncPatientsFromCloud(),
          supabase.from("clinic_settings").select("*").eq("key", "patient_weights").maybeSingle(),
        ]);
        setPatients(cloudPatients || []);
        if (weightsRes?.data?.value && typeof weightsRes.data.value === "object") {
          setPatientWeights((prev) => {
            const merged = { ...prev, ...weightsRes.data.value };
            localStorage.setItem(PATIENT_WEIGHTS_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      } catch (e) {
        console.error("Failed to sync patients from cloud:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchPatients();
  }, []);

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
    setIsComplimentary(false);
    setConsultationFee(200);
    setCollectConsultationNow(true);
    setIopaCount(0);
    setTreatmentCharges(0);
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
    setIsComplimentary((p as any).isComplimentary || false);
    setConsultationFee((p as any).consultationFee ?? 200);
    setCollectConsultationNow(false);
    setIopaCount((p as any).iopaCount || 0);
    setTreatmentCharges((p as any).treatmentCharges || 0);
    setIsRegisterModalOpen(true);
  };

  const openFollowUpModal = (p?: Patient) => {
    if (p) {
      setFollowUpPatient(p);
      setFollowUpSearchTerm("");
    } else {
      setFollowUpPatient(patients.length > 0 ? patients[0] : null);
      setFollowUpSearchTerm("");
    }
    const defaultD = new Date();
    defaultD.setDate(defaultD.getDate() + 7);
    setFollowUpDate(defaultD.toISOString().slice(0, 10));
    setFollowUpTimeSlot("10:30 AM");
    setFollowUpNotes("Post-treatment clinical evaluation & checkup");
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

      // Also record follow-up metadata on patient object
      const updatedPatient: any = {
        ...followUpPatient,
        followUpDate,
        followUpNotes: followUpNotes.trim(),
      };
      await upsertPatientToCloud(updatedPatient);
      const cloudPatients = await syncPatientsFromCloud();
      setPatients(cloudPatients);

      alert(`Follow-up scheduled for ${followUpPatient.name} on ${followUpDate} at ${followUpTimeSlot}!`);
      setIsFollowUpModalOpen(false);
      setFollowUpPatient(null);
    } catch (e) {
      console.error("Error scheduling follow-up:", e);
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

  // Directly lock patient AND trigger the target module's specific creation modal / dossier view
  const navigateToPatientModule = (patient: Patient, routePath: string) => {
    setActivePatientId(patient.id);
    localStorage.setItem("clinic_active_patient_id", patient.id);
    localStorage.setItem("clinic_active_patient", patient.id);
    setOpenActionDropdownId(null);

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
      registrationId: patient.registrationId,
      date: new Date().toLocaleDateString("en-IN"),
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
        registrationId: patient.registrationId,
        date: new Date().toLocaleDateString("en-IN"),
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

  const handleSavePatient = async (proceedToClinical: boolean = false) => {
    if (!firstName.trim() || !lastName.trim()) {
      alert("Please enter both First Name and Last Name.");
      return;
    }
    if (mobile.length !== 10) {
      alert("Mobile number must be exactly 10 digits.");
      return;
    }

    const nextRegId = editingPatient
      ? editingPatient.registrationId
      : generateRegistrationId();

    const consultFee = isComplimentary ? 0 : consultationFee;
    const iopaTotal = isComplimentary ? 0 : iopaCount * 200;
    const treatCharges = isComplimentary ? 0 : treatmentCharges;
    const totalCharges = consultFee + iopaTotal + treatCharges;

    let totalPaid = editingPatient ? Number((editingPatient as any).totalPaid || 0) : 0;
    let initialReceipt = null;

    if (!editingPatient && !isComplimentary && collectConsultationNow && consultFee > 0) {
      totalPaid += consultFee;
    }

    const patId = editingPatient ? editingPatient.id : `pat_${Date.now()}`;
    const cleanWeight = weight !== "" && Number(weight) > 0 ? String(weight) : "";

    const patientRecord: any = {
      id: patId,
      registrationId: nextRegId,
      name: `${firstName.trim()} ${lastName.trim()}`,
      mobile,
      dob,
      age: String(age || "0"),
      weight: cleanWeight,
      gender,
      referredBy,
      doctorName: referredBy === "Doctor" ? doctorName : undefined,
      address,
      createdAt: editingPatient ? editingPatient.createdAt : new Date().toISOString(),
      consultationFee: consultFee,
      iopaCount,
      iopaCharges: iopaTotal,
      treatmentCharges: treatCharges,
      totalCharges,
      totalPaid,
      outstandingBalance: Math.max(0, totalCharges - totalPaid),
      isComplimentary,
    };

    // Persist patient weight in localStorage & Supabase clinic_settings so Prescriptions module always has it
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

    if (!editingPatient && !isComplimentary && collectConsultationNow && consultFee > 0) {
      initialReceipt = createPaymentReceipt(patientRecord, consultFee, "Cash");
    }

    // Push to Supabase Cloud & update local state instantly
    await upsertPatientToCloud(patientRecord);
    const updatedList = await syncPatientsFromCloud();
    setPatients(updatedList);

    setActivePatientId(patientRecord.id);
    localStorage.setItem("clinic_active_patient_id", patientRecord.id);
    setIsRegisterModalOpen(false);

    if (initialReceipt) {
      setActiveReceiptForPrint(initialReceipt);
    }

    if (proceedToClinical) {
      localStorage.setItem("clinic_auto_open_exam", "true");
      navigate({ to: "/clinical-records" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_trigger_exam_modal"));
      }, 50);
    }
  };

  const handleConfirmDeposit = async () => {
    const parsedAmount = Number(depositAmount) || 0;
    if (!selectedDepositPatient || parsedAmount <= 0) {
      alert("Select a patient and enter a valid deposit amount.");
      return;
    }

    const receipt = createPaymentReceipt(selectedDepositPatient, parsedAmount, depositMode);

    const updatedPatient = {
      ...selectedDepositPatient,
      totalPaid: Number((selectedDepositPatient as any).totalPaid || 0) + parsedAmount,
      outstandingBalance: Math.max(0, Number((selectedDepositPatient as any).totalCharges || 0) - (Number((selectedDepositPatient as any).totalPaid || 0) + parsedAmount)),
    };

    await upsertPatientToCloud(updatedPatient);
    const cloudPatients = await syncPatientsFromCloud();
    setPatients(cloudPatients);

    setIsDepositModalOpen(false);
    setSelectedDepositPatient(null);
    setDepositSearchTerm("");
    setActiveReceiptForPrint(receipt);
  };

  const handleDeleteClick = (patientId: string) => {
    if (!isDentist) {
      alert("Permission Denied: Deleting a patient record is strictly restricted to the Owner Dentist.");
      return;
    }
    setDeletePatientId(patientId);
    setAdminPassword("");
    setPasswordError(false);
  };

  const handleConfirmDelete = async () => {
    const storedPassword = localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
    if (adminPassword !== storedPassword) {
      setPasswordError(true);
      return;
    }
    if (deletePatientId) {
      await deletePatientFromCloud(deletePatientId);
      const cloudPatients = await syncPatientsFromCloud();
      setPatients(cloudPatients);
      setDeletePatientId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const handleShareReceipt = (p: Patient) => {
    const pReceipts = receipts.filter((r) => r.patientId === p.id);
    if (pReceipts.length > 0) {
      setActiveReceiptForPrint(pReceipts[0]);
    } else {
      alert("No receipts recorded for this patient yet.");
    }
  };

  const filteredPatients = patients.filter((p) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      (p.name || "").toLowerCase().includes(term) ||
      (p.mobile || "").includes(term) ||
      (p.registrationId || "").toLowerCase().includes(term)
    );
  });

  const depositCandidatePatients = patients.filter((p) => {
    const term = depositSearchTerm.toLowerCase().trim();
    if (!term) return false;
    return (
      (p.name || "").toLowerCase().includes(term) ||
      (p.mobile || "").includes(term) ||
      (p.registrationId || "").toLowerCase().includes(term)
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
      {/* Header & Main Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Users className="size-5 text-primary" />
            Patient Registration & Directory
          </h1>
          <p className="text-xs text-muted-foreground">
            Sequential registration IDs, live cloud sync, billing receipts, and patient follow-up scheduling.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Top Line Colored Follow-Up Button */}
          <button
            type="button"
            onClick={() => openFollowUpModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer"
          >
            <CalendarCheck className="size-4" />
            Schedule Follow-Up
          </button>

          <button
            type="button"
            onClick={() => {
              setDepositSearchTerm("");
              setSelectedDepositPatient(null);
              setDepositAmount(200);
              setIsDepositModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
          >
            <DollarSign className="size-4" />
            Deposit Payment
          </button>

          <button
            type="button"
            onClick={openNewRegistration}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
          >
            <UserPlus className="size-4" />
            Register New Patient
          </button>
        </div>
      </div>

      {/* Global Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search patient by Name, Mobile number, or Registration ID (e.g. 2026-09-0001)..."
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

      {/* Patient Directory Ledger - Consolidated Columns */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-3 py-3 w-12 text-center">Sr. No.</th>
                <th className="px-4 py-3">Patient Details</th>
                <th className="px-4 py-3">Final Treatment Cost</th>
                <th className="px-4 py-3">Charges / Paid</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3 text-right">Actions & Clinical Hub</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing patient directory from cloud...
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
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

                  const treatmentCostSynced = Number((p as any).treatmentCharges) || 0;

                  return (
                    <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-3 text-center font-mono font-bold text-muted-foreground">
                        {index + 1}
                      </td>

                      {/* Consolidated Patient Details Column */}
                      <td className="px-4 py-3 font-semibold text-foreground">
                        <div className="text-sm font-bold text-foreground">{p.name}</div>
                        <div className="text-[11px] text-muted-foreground font-normal mt-0.5">
                          {p.age} yrs · {p.gender} {p.mobile ? `· 📞 ${p.mobile}` : ""}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono">
                          <span className="bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-md">
                            Reg ID: {p.registrationId}
                          </span>
                          <span className="bg-muted px-2 py-0.5 rounded-md text-muted-foreground">
                            Reg Date: {regDateFormatted}
                          </span>
                          {(p as any).followUpDate && (
                            <span className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-bold px-2 py-0.5 rounded-md flex items-center gap-1">
                              <CalendarCheck className="size-3" />
                              Next: {(p as any).followUpDate}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 font-mono font-bold">
                        {treatmentCostSynced > 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                            ₹{treatmentCostSynced.toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="text-muted-foreground font-normal">₹0</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-foreground">
                          ₹{Number((p as any).totalCharges || 200).toLocaleString("en-IN")}
                        </span>
                        <span className="text-[10px] text-muted-foreground ml-1">
                          / ₹{Number((p as any).totalPaid || 0).toLocaleString("en-IN")}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {(p as any).isComplimentary ? (
                          <span className="rounded-md bg-blue-100 dark:bg-blue-950 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                            Complimentary
                          </span>
                        ) : Number((p as any).outstandingBalance) > 0 ? (
                          <span className="font-bold text-destructive font-mono">
                            ₹{Number((p as any).outstandingBalance).toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">Nil</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap relative">
                        {/* Modules Jump Dropdown */}
                        <div className="inline-block text-left relative mr-1">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenActionDropdownId(
                                openActionDropdownId === p.id ? null : p.id
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-primary/10 hover:bg-primary/20 px-2 py-1 text-[11px] font-bold text-primary transition cursor-pointer"
                          >
                            <Stethoscope className="size-3" />
                            <span>Modules</span>
                            <ChevronDown className="size-3" />
                          </button>

                          {openActionDropdownId === p.id && (
                            <>
                              <div
                                className="fixed inset-0 z-30"
                                onClick={() => setOpenActionDropdownId(null)}
                              />
                              <div className="absolute right-0 mt-1 w-60 rounded-xl bg-card border border-border shadow-xl py-1 z-40 text-left text-xs divide-y divide-border/40">
                                <div className="px-3 py-1.5 font-bold text-[10px] text-muted-foreground uppercase tracking-wider bg-muted/40">
                                  Direct Patient Action ({p.name})
                                </div>
                                <div className="py-1">
                                  <button
                                    onClick={() => navigateToPatientModule(p, "/appointments")}
                                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                                  >
                                    <Calendar className="size-3.5 text-blue-500" />
                                    <span>Book Appointment</span>
                                  </button>
                                  {isDentist && (
                                    <>
                                      <button
                                        onClick={() => navigateToPatientModule(p, "/clinical-records")}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                                      >
                                        <Stethoscope className="size-3.5 text-indigo-500" />
                                        <span>New Clinical Examination</span>
                                      </button>
                                      <button
                                        onClick={() => navigateToPatientModule(p, "/reports")}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                                      >
                                        <FileText className="size-3.5 text-cyan-500" />
                                        <span>Upload Diagnostic Report</span>
                                      </button>
                                      <button
                                        onClick={() => navigateToPatientModule(p, "/prescriptions")}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                                      >
                                        <Pill className="size-3.5 text-emerald-500" />
                                        <span>Create New Prescription</span>
                                      </button>
                                      <button
                                        onClick={() => navigateToPatientModule(p, "/treatment-plan")}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                                      >
                                        <ClipboardList className="size-3.5 text-amber-500" />
                                        <span>Add Treatment Plan</span>
                                      </button>
                                      <button
                                        onClick={() => navigateToPatientModule(p, "/workdone")}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                                      >
                                        <CheckSquare className="size-3.5 text-purple-500" />
                                        <span>Add Workdone & Log</span>
                                      </button>
                                    </>
                                  )}
                                  <button
                                    onClick={() => navigateToPatientModule(p, "/billing")}
                                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                                  >
                                    <Receipt className="size-3.5 text-emerald-600" />
                                    <span>Generate Bill / Receipt</span>
                                  </button>
                                  {isDentist && (
                                    <button
                                      onClick={() => navigateToPatientModule(p, "/complete-report")}
                                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                                    >
                                      <FileSpreadsheet className="size-3.5 text-blue-600" />
                                      <span>View Complete Dossier</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </>
                          )}
                        </div>

                        {/* COLORED FOLLOW-UP BUTTON (Vibrant Violet / Indigo) */}
                        <button
                          type="button"
                          onClick={() => openFollowUpModal(p)}
                          title="Schedule Follow-Up Date & Notes"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs font-bold text-[11px] transition cursor-pointer"
                        >
                          <CalendarCheck className="size-3.5" />
                          <span>Follow-Up</span>
                        </button>

                        {/* 1. View: Blue */}
                        <button
                          onClick={() => setViewingPatient(p)}
                          title="View Patient Details"
                          className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                        >
                          <Eye className="size-3.5" />
                        </button>

                        {/* 2. Edit: Amber */}
                        <button
                          onClick={() => openEditPatient(p)}
                          title="Edit Patient"
                          className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                        >
                          <Edit className="size-3.5" />
                        </button>

                        {/* 3. Print: Purple */}
                        <button
                          onClick={() => handleShareReceipt(p)}
                          title="Print Latest Receipt"
                          className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                        >
                          <Printer className="size-3.5" />
                        </button>

                        {/* 4. Share: Emerald */}
                        <button
                          onClick={() => handleShareReceipt(p)}
                          title="Share Receipt PDF"
                          className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                        >
                          <Share2 className="size-3.5" />
                        </button>

                        {/* 5. Delete: Rose */}
                        <button
                          onClick={() => handleDeleteClick(p.id)}
                          title={
                            !isDentist
                              ? "Delete Not Allowed for Receptionist"
                              : "Delete Patient"
                          }
                          className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* FOLLOW-UP SCHEDULING MODAL (Supports selection from top bar or patient row) */}
      {isFollowUpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-2xl border border-indigo-200 dark:border-indigo-900 space-y-4 text-xs font-sans max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                  <CalendarCheck className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Schedule Patient Follow-Up</h3>
                  <p className="text-[10px] text-muted-foreground">
                    Syncs to Dashboard Follow-Up Calendar & Appointments ledger.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsFollowUpModalOpen(false);
                  setFollowUpPatient(null);
                }}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Header Badge or Patient Selector */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-muted-foreground">
                Selected Patient *
              </label>

              {followUpPatient ? (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-foreground">{followUpPatient.name}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      Reg ID: <strong className="text-primary">{followUpPatient.registrationId}</strong> · Phone: {followUpPatient.mobile || "—"} · {followUpPatient.age} yrs, {followUpPatient.gender}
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
              <label className="block font-semibold">Follow-Up Notes & Instructions *</label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Suture removal, Cap trial & cementation, Scaling review, or post-extraction checkup..."
                value={followUpNotes}
                onChange={(e) => setFollowUpNotes(e.target.value)}
                className="w-full rounded-xl border border-border bg-background p-2.5 text-xs outline-none focus:border-indigo-500 resize-none"
              />
              <div className="flex flex-wrap gap-1">
                {[
                  "Suture Removal",
                  "Crown / Cap Trial",
                  "Post-Op RCT Check",
                  "Scaling Recall",
                  "Denture Adjustment",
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

      {/* DEPOSIT PAYMENT MODAL */}
      {isDepositModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-lg rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <DollarSign className="size-4 text-emerald-600" />
                Deposit / Advance Payment Receipt
              </h2>
              <button
                onClick={() => setIsDepositModalOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block font-semibold">Select Patient *</label>

              {selectedDepositPatient ? (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-foreground">{selectedDepositPatient.name}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">
                      Reg ID: {selectedDepositPatient.registrationId} · {selectedDepositPatient.mobile}
                    </p>
                    <div className="mt-1 flex items-center gap-3 text-[11px]">
                      <span>Total Charges: <strong>₹{Number((selectedDepositPatient as any).totalCharges || 0)}</strong></span>
                      <span>Paid: <strong className="text-emerald-600">₹{Number((selectedDepositPatient as any).totalPaid || 0)}</strong></span>
                      <span>Due: <strong className="text-destructive">₹{Number(selectedDepositPatient.outstandingBalance || 0)}</strong></span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDepositPatient(null)}
                    className="text-[11px] text-muted-foreground hover:text-destructive underline cursor-pointer"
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
                      value={depositSearchTerm}
                      onChange={(e) => setDepositSearchTerm(e.target.value)}
                      className="w-full bg-transparent text-xs outline-none"
                    />
                  </div>

                  {depositCandidatePatients.length > 0 && (
                    <div className="max-h-40 overflow-y-auto rounded-xl border border-border bg-background p-1 space-y-1">
                      {depositCandidatePatients.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setSelectedDepositPatient(p);
                            setDepositSearchTerm("");
                          }}
                          className="flex items-center justify-between p-2 rounded-lg hover:bg-muted cursor-pointer"
                        >
                          <div>
                            <p className="font-semibold text-foreground">{p.name}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              {p.registrationId} · {p.mobile}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] block text-muted-foreground">Due:</span>
                            <span className="font-mono font-bold text-destructive">
                              ₹{Number(p.outstandingBalance || 0)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {depositSearchTerm && depositCandidatePatients.length === 0 && (
                    <p className="text-muted-foreground text-[11px] italic px-1">
                      No matching patient found.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-semibold mb-1">Deposit Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  placeholder="e.g. 500"
                  value={depositAmount === 0 ? "" : depositAmount}
                  onChange={(e) => {
                    const val = e.target.value === "" ? "" : Number(e.target.value.replace(/^0+/, "") || 0);
                    setDepositAmount(val);
                  }}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Payment Mode</label>
                <select
                  value={depositMode}
                  onChange={(e) => setDepositMode(e.target.value as any)}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setIsDepositModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeposit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
              >
                <CheckCircle className="size-3.5" />
                Issue Payment Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Registration Modal */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <div className="w-full max-w-xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <UserPlus className="size-4 text-primary" />
                {editingPatient ? "Edit Registered Patient" : "New Patient Registration"}
              </h2>
              <button
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="First Name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Last Name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Mobile Number *</label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="10-digit number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as any)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* DOB, Age *, and Weight (kg) Beside Age */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">DOB</label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => handleDobChange(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Age *</label>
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
                      } else {
                        const cleaned = raw.replace(/^0+(?=\d)/, "");
                        setAge(Number(cleaned) || 0);
                      }
                    }}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    step="0.5"
                    placeholder="e.g. 65"
                    value={weight}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") {
                        setWeight("");
                      } else {
                        setWeight(Number(raw) || "");
                      }
                    }}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Referred By</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(["Self", "Friend", "Patient", "Google", "Doctor"] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setReferredBy(opt)}
                      className={`rounded-lg py-1.5 text-center text-xs font-semibold border transition cursor-pointer ${
                        referredBy === opt
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border bg-muted/30 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {referredBy === "Doctor" && (
                  <div className="mt-2">
                    <input
                      type="text"
                      placeholder="Doctor's Name"
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      className="w-full max-w-sm rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold mb-1">Address</label>
                <input
                  type="text"
                  placeholder="Short area / locality"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                />
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground">Clinic Charges</span>
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={isComplimentary}
                      onChange={(e) => setIsComplimentary(e.target.checked)}
                      className="rounded border-border"
                    />
                    Complimentary (Friend/Relative)
                  </label>
                </div>

                {!isComplimentary ? (
                  <div className="grid grid-cols-3 gap-2.5 pt-1">
                    <div className="rounded-lg border border-border/80 bg-background p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px]">1. Consultation</span>
                        <span className="font-bold text-primary">₹200</span>
                      </div>
                      <label className="flex items-center gap-1.5 mt-2 cursor-pointer text-[10px] text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={collectConsultationNow}
                          onChange={(e) => setCollectConsultationNow(e.target.checked)}
                        />
                        Collect Now
                      </label>
                    </div>

                    <div className="rounded-lg border border-border/80 bg-background p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px]">2. IOPA (₹200/ea)</span>
                        <span className="font-bold text-foreground">₹{iopaCount * 200}</span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={iopaCount}
                        onChange={(e) => setIopaCount(Number(e.target.value))}
                        className="w-full rounded-md border border-border px-2 py-1 text-xs mt-1.5 font-mono"
                        placeholder="IOPA Count"
                      />
                    </div>

                    <div className="rounded-lg border border-border/80 bg-background p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px]">3. Treatment Plan</span>
                        <span className="font-bold text-emerald-600">₹{treatmentCharges}</span>
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Synced from Treatment Plan post-exam.
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-blue-600 dark:text-blue-400 italic">
                    Charges waived under complimentary clinic policy.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSavePatient(false)}
                className="rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
              >
                Save Patient Only
              </button>
              {isDentist && (
                <button
                  type="button"
                  onClick={() => handleSavePatient(true)}
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  Save & Proceed to Clinical Examination →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Secured by Master Password) */}
      {deletePatientId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Dentist Authentication
            </div>
            <p className="text-xs text-muted-foreground">
              Deleting a patient record is restricted to the clinic owner. Please enter the administrator password:
            </p>
            <input
              type="password"
              placeholder="Enter password..."
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                setPasswordError(false);
              }}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-destructive tracking-widest"
            />
            {passwordError && <p className="text-[11px] font-semibold text-destructive">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletePatientId(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="rounded-xl bg-destructive px-3.5 py-1.5 text-xs font-bold text-destructive-foreground hover:opacity-90 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal with Dynamic ClinicLetterhead */}
      {activeReceiptForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Receipt className="size-4 text-primary" />
                Payment Receipt Generated
              </h3>
              <button onClick={() => setActiveReceiptForPrint(null)} className="text-muted-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-4 text-xs space-y-3 font-sans">
              <ClinicLetterhead compact={true} />

              <div className="flex justify-between items-center text-[11px]">
                <span className="font-mono font-bold text-primary">Receipt: {activeReceiptForPrint.receiptNo}</span>
                <span className="text-muted-foreground">{activeReceiptForPrint.date}</span>
              </div>

              <div className="space-y-1 text-[11px]">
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

              <div className="flex justify-between items-center border-t border-b border-border/60 py-2 text-xs">
                <span className="font-bold text-foreground">Amount Paid:</span>
                <span className="font-mono font-bold text-emerald-600 text-sm">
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
                onClick={() => setActiveReceiptForPrint(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Patient Details Modal */}
      {viewingPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground">Patient Ledger Details</h3>
              <button onClick={() => setViewingPatient(null)} className="text-muted-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-2">
              <p><span className="text-muted-foreground">Registration ID:</span> <strong className="font-mono text-primary">{viewingPatient.registrationId}</strong></p>
              <p><span className="text-muted-foreground">Full Name:</span> <strong>{viewingPatient.name}</strong></p>
              <p><span className="text-muted-foreground">Mobile:</span> <strong className="font-mono">{viewingPatient.mobile}</strong></p>
              <p><span className="text-muted-foreground">Age / Gender:</span> <strong>{viewingPatient.age} yrs · {viewingPatient.gender}</strong></p>
              <p><span className="text-muted-foreground">Address:</span> <span>{viewingPatient.address || "N/A"}</span></p>
              <p><span className="text-muted-foreground">Referred By:</span> <span>{(viewingPatient as any).referredBy} {(viewingPatient as any).doctorName ? `(Dr. ${(viewingPatient as any).doctorName})` : ""}</span></p>
              {(viewingPatient as any).followUpDate && (
                <div className="rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-2 text-indigo-700 dark:text-indigo-300">
                  <p className="font-bold flex items-center gap-1">
                    <CalendarCheck className="size-3.5" />
                    Next Follow-Up: {(viewingPatient as any).followUpDate}
                  </p>
                  {(viewingPatient as any).followUpNotes && (
                    <p className="text-[11px] text-muted-foreground mt-0.5">{(viewingPatient as any).followUpNotes}</p>
                  )}
                </div>
              )}
              <div className="border-t border-border pt-2 space-y-1">
                <p><span className="text-muted-foreground">Consultation Fee:</span> ₹{(viewingPatient as any).consultationFee || 200}</p>
                <p><span className="text-muted-foreground">IOPA Charges ({(viewingPatient as any).iopaCount || 0} units):</span> ₹{(viewingPatient as any).iopaCharges || 0}</p>
                <p><span className="text-muted-foreground">Final Treatment Charges:</span> <strong className="text-emerald-600">₹{(viewingPatient as any).treatmentCharges || 0}</strong></p>
                <p className="font-bold"><span className="text-muted-foreground">Total Bill:</span> ₹{(viewingPatient as any).totalCharges || 200}</p>
                <p className="font-bold text-emerald-600"><span className="text-muted-foreground">Amount Paid:</span> ₹{(viewingPatient as any).totalPaid || 0}</p>
                <p className="font-bold text-destructive"><span className="text-muted-foreground">Outstanding Due:</span> ₹{viewingPatient.outstandingBalance || 0}</p>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setViewingPatient(null)}
                className="rounded-xl border border-border px-4 py-1.5 text-xs text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}