import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Users,
  UserPlus,
  Search,
  Printer,
  Share2,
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
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { FollowUpModal } from "@/components/FollowUpModal";

export const Route = createFileRoute("/_authenticated/registration")({
  component: RegistrationPage,
});

const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const PATIENT_WEIGHTS_KEY = "clinic_patient_weights_data";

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

  // Centralized Follow-Up Modal State
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [depositSearchTerm, setDepositSearchTerm] = useState("");
  const [selectedDepositPatient, setSelectedDepositPatient] = useState<Patient | null>(null);
  const [depositAmount, setDepositAmount] = useState<number | "">(200);
  const [depositMode, setDepositMode] = useState<"Cash" | "UPI" | "Card" | "Bank Transfer">("Cash");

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

  const openFollowUp = (p?: Patient) => {
    setFollowUpPatient(p || (patients.length > 0 ? patients[0] : null));
    setIsFollowUpModalOpen(true);
  };

  const navigateToPatientModule = (patient: Patient, routePath: string) => {
    setActivePatientId(patient.id);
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
      outstandingBalance: Math.max(
        0,
        Number((selectedDepositPatient as any).totalCharges || 0) -
          (Number((selectedDepositPatient as any).totalPaid || 0) + parsedAmount)
      ),
    };

    await upsertPatientToCloud(updatedPatient);
    const cloudPatients = await syncPatientsFromCloud();
    setPatients(cloudPatients);

    setIsDepositModalOpen(false);
    setSelectedDepositPatient(null);
    setDepositSearchTerm("");
    setActiveReceiptForPrint(receipt);
  };

  const handleDeletePatient = async (patientId: string) => {
    await deletePatientFromCloud(patientId);
    const cloudPatients = await syncPatientsFromCloud();
    setPatients(cloudPatients);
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

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE BANNER & QUICK ACTIONS */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <span className="size-2 rounded-full bg-blue-600 animate-ping" />
            Practice Directory & Clinical Admissions
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Patient Registration & Directory</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Sequential registration IDs, live cloud sync, billing receipts, and patient follow-up scheduling.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => openFollowUp()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <CalendarCheck className="size-4" />
            <span>Schedule Follow-Up</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDepositSearchTerm("");
              setSelectedDepositPatient(null);
              setDepositAmount(200);
              setIsDepositModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <DollarSign className="size-4" />
            <span>Deposit Payment</span>
          </button>

          <button
            type="button"
            onClick={openNewRegistration}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <UserPlus className="size-4" />
            <span>Register New Patient</span>
          </button>
        </div>
      </div>

      {/* 2. ELEVATED GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search patient by Name, Mobile number, or Registration ID (e.g. 2026-09-0001)..."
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

      {/* 3. REORGANIZED & STREAMLINED PATIENT DIRECTORY LEDGER */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-3.5 py-3.5 w-12 text-center">#</th>
                <th className="px-4 py-3.5 min-w-[200px]">Patient Profile & Contact</th>
                <th className="px-4 py-3.5 min-w-[170px]">Admission & Schedule</th>
                <th className="px-4 py-3.5 min-w-[150px]">Financial Ledger</th>
                <th className="px-4 py-3.5 min-w-[110px]">Balance Status</th>
                <th className="px-5 py-3.5 text-right min-w-[140px]">Actions & Clinical Hub</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400 font-medium">
                    Syncing patient directory from cloud...
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400 font-medium">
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
                  const totalChargesNum = Number((p as any).totalCharges || 200);
                  const totalPaidNum = Number((p as any).totalPaid || 0);
                  const outstandingNum = Number((p as any).outstandingBalance || 0);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* 1. Sr. No. */}
                      <td className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">
                        {index + 1}
                      </td>

                      {/* 2. Patient Profile & Contact */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="size-9 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 font-extrabold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900 leading-tight">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                              {p.age ? `${p.age} yrs` : ""} {p.gender ? `· ${p.gender}` : ""}
                            </div>
                            {p.mobile && (
                              <div className="text-[10px] font-mono text-slate-600 flex items-center gap-1 mt-0.5 font-semibold">
                                <Phone className="size-3 text-slate-400" />
                                {p.mobile}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 3. Admission & Schedule Info */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          <span className="inline-block bg-blue-50 text-blue-700 font-mono font-bold text-[10px] px-2 py-0.5 rounded-md border border-blue-100 shadow-2xs">
                            Reg: {p.registrationId}
                          </span>
                          <div className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                            <Calendar className="size-3 text-slate-400" />
                            <span>Admitted: {regDateFormatted}</span>
                          </div>
                          {(p as any).followUpDate && (
                            <div className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100 inline-flex items-center gap-1">
                              <CalendarCheck className="size-3 text-indigo-600" />
                              <span>Next: {(p as any).followUpDate}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 4. Financial Ledger (Charges, Paid, Treatment Breakdown) */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-0.5 font-mono">
                          <div className="text-xs">
                            <span className="font-bold text-slate-900 tabular-nums">
                              ₹{totalChargesNum.toLocaleString("en-IN")}
                            </span>
                            <span className="text-[11px] text-slate-400 mx-1">/</span>
                            <span className="font-bold text-emerald-600 tabular-nums">
                              ₹{totalPaidNum.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-sans font-medium">
                            {treatmentCostSynced > 0 ? (
                              <span>Tx: ₹{treatmentCostSynced.toLocaleString("en-IN")}</span>
                            ) : (
                              <span>Consult only</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 5. Balance Status Badge */}
                      <td className="px-4 py-3.5">
                        {(p as any).isComplimentary ? (
                          <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold text-blue-700 border border-blue-200">
                            Complimentary
                          </span>
                        ) : outstandingNum > 0 ? (
                          <span className="inline-block font-bold text-red-600 font-mono tabular-nums text-xs bg-red-50 px-2.5 py-1 rounded-lg border border-red-200">
                            Due: ₹{outstandingNum.toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-xs">
                            <CheckCircle className="size-3" />
                            Settled
                          </span>
                        )}
                      </td>

                      {/* 6. Actions & Clinical Hub Dropdown */}
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          showModulesDropdown={true}
                          patientName={p.name}
                          isDentist={isDentist}
                          onNavigateModule={(path) => navigateToPatientModule(p, path)}
                          showFollowUp={true}
                          onFollowUp={() => openFollowUp(p)}
                          onView={() => setViewingPatient(p)}
                          onEdit={() => openEditPatient(p)}
                          onPrint={() => handleShareReceipt(p)}
                          onShare={() => handleShareReceipt(p)}
                          onDelete={() => handleDeletePatient(p.id)}
                          canDelete={isDentist}
                          deleteDisabledTooltip="Permission Denied: Deleting a patient record is strictly restricted to the Owner Dentist."
                          deleteDescription={`Deleting patient ${p.name} (${p.registrationId}) is restricted to the clinic owner. Please enter administrator password:`}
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

      {/* Centralized Follow-Up Modal */}
      <FollowUpModal
        isOpen={isFollowUpModalOpen}
        onClose={() => setIsFollowUpModalOpen(false)}
        patients={patients}
        defaultPatient={followUpPatient}
        onSaved={async () => {
          const cloudPts = await syncPatientsFromCloud();
          if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        }}
      />

      {/* 4. DEPOSIT PAYMENT MODAL */}
      {isDepositModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-emerald-50 text-emerald-600">
                  <DollarSign className="size-4" />
                </span>
                Deposit / Advance Payment Receipt
              </h2>
              <button
                type="button"
                onClick={() => setIsDepositModalOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-foreground">Select Patient *</label>

              {selectedDepositPatient ? (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-foreground">{selectedDepositPatient.name}</p>
                    <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      Reg ID: {selectedDepositPatient.registrationId} · {selectedDepositPatient.mobile}
                    </p>
                    <div className="mt-2 flex items-center gap-3 text-[11px]">
                      <span>Total Charges: <strong>₹{Number((selectedDepositPatient as any).totalCharges || 0)}</strong></span>
                      <span>Paid: <strong className="text-emerald-600">₹{Number((selectedDepositPatient as any).totalPaid || 0)}</strong></span>
                      <span>Due: <strong className="text-destructive">₹{Number(selectedDepositPatient.outstandingBalance || 0)}</strong></span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDepositPatient(null)}
                    className="text-[11px] text-emerald-700 font-semibold hover:underline cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5">
                    <Search className="size-4 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search patient by Name, Mobile, or Reg ID..."
                      value={depositSearchTerm}
                      onChange={(e) => setDepositSearchTerm(e.target.value)}
                      className="w-full bg-transparent text-xs outline-none"
                    />
                  </div>

                  {depositCandidatePatients.length > 0 && (
                    <div className="max-h-44 overflow-y-auto rounded-xl border border-border bg-background p-1 space-y-1">
                      {depositCandidatePatients.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setSelectedDepositPatient(p);
                            setDepositSearchTerm("");
                          }}
                          className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted cursor-pointer transition-colors"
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
                <label className="block font-bold mb-1">Deposit Amount (₹) *</label>
                <input
                  type="number"
                  min={1}
                  placeholder="e.g. 500"
                  value={depositAmount === 0 ? "" : depositAmount}
                  onChange={(e) => {
                    const val = e.target.value === "" ? "" : Number(e.target.value.replace(/^0+/, "") || 0);
                    setDepositAmount(val);
                  }}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 font-mono text-xs outline-none focus:border-primary font-bold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Payment Mode</label>
                <select
                  value={depositMode}
                  onChange={(e) => setDepositMode(e.target.value as any)}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-primary font-semibold"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border">
              <button
                type="button"
                onClick={() => setIsDepositModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2.5 font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeposit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 font-bold text-white shadow-xs transition cursor-pointer"
              >
                <CheckCircle className="size-4" />
                Issue Payment Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. NEW / EDIT REGISTRATION MODAL */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-xl rounded-2xl bg-card p-6 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
                  <UserPlus className="size-4" />
                </span>
                {editingPatient ? "Edit Registered Patient" : "New Patient Registration"}
              </h2>
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="First Name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 outline-none focus:border-primary font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Last Name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 outline-none focus:border-primary font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Mobile Number *</label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="10-digit number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 outline-none focus:border-primary font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as any)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary font-semibold"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* DOB, Age, and Weight */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">DOB</label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => handleDobChange(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Age *</label>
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
                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Weight (kg)</label>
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
                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1.5">Referred By</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(["Self", "Friend", "Patient", "Google", "Doctor"] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setReferredBy(opt)}
                      className={`rounded-xl py-2 text-center text-xs font-bold border transition cursor-pointer shadow-2xs ${
                        referredBy === opt
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {referredBy === "Doctor" && (
                  <div className="mt-2.5">
                    <input
                      type="text"
                      placeholder="Doctor's Name"
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary font-semibold"
                    />
                  </div>
                )}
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

              <div className="rounded-2xl border border-border bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-foreground uppercase text-[10px] tracking-wider">
                    Clinic Charges
                  </span>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={isComplimentary}
                      onChange={(e) => setIsComplimentary(e.target.checked)}
                      className="rounded border-slate-300 size-4 text-primary"
                    />
                    Complimentary (Friend/Relative)
                  </label>
                </div>

                {!isComplimentary ? (
                  <div className="grid grid-cols-3 gap-2.5 pt-1">
                    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px] text-slate-800">1. Consultation</span>
                        <span className="font-extrabold text-primary font-mono">₹200</span>
                      </div>
                      <label className="flex items-center gap-1.5 mt-2.5 cursor-pointer text-[11px] font-semibold text-slate-600">
                        <input
                          type="checkbox"
                          checked={collectConsultationNow}
                          onChange={(e) => setCollectConsultationNow(e.target.checked)}
                          className="rounded border-slate-300 text-primary"
                        />
                        Collect Now
                      </label>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px] text-slate-800">2. IOPA (₹200/ea)</span>
                        <span className="font-extrabold text-slate-900 font-mono">₹{iopaCount * 200}</span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={iopaCount}
                        onChange={(e) => setIopaCount(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs mt-2 font-mono font-bold"
                        placeholder="IOPA Count"
                      />
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px] text-slate-800">3. Treatment</span>
                        <span className="font-extrabold text-emerald-600 font-mono">₹{treatmentCharges}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Synced from Treatment Plan.
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-blue-700 font-semibold italic bg-blue-50 p-2.5 rounded-xl border border-blue-100">
                    Charges waived under complimentary clinic policy.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2.5 font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSavePatient(false)}
                className="rounded-xl bg-secondary px-4 py-2.5 font-bold text-secondary-foreground hover:opacity-90 cursor-pointer shadow-2xs"
              >
                Save Patient Only
              </button>
              {isDentist && (
                <button
                  type="button"
                  onClick={() => handleSavePatient(true)}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 font-bold text-white shadow-xs hover:opacity-95 transition cursor-pointer"
                >
                  Save & Proceed to Clinical Examination →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. PRINTABLE RECEIPT MODAL */}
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
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. VIEW PATIENT DETAILS MODAL */}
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
              <p><span className="text-slate-400">Registration ID:</span> <strong className="font-mono text-primary">{viewingPatient.registrationId}</strong></p>
              <p><span className="text-slate-400">Full Name:</span> <strong className="text-slate-900 text-sm">{viewingPatient.name}</strong></p>
              <p><span className="text-slate-400">Mobile:</span> <strong className="font-mono text-slate-900">{viewingPatient.mobile}</strong></p>
              <p><span className="text-slate-400">Age / Gender:</span> <strong>{viewingPatient.age} yrs · {viewingPatient.gender}</strong></p>
              <p><span className="text-slate-400">Address:</span> <span>{viewingPatient.address || "N/A"}</span></p>
              <p><span className="text-slate-400">Referred By:</span> <span>{(viewingPatient as any).referredBy} {(viewingPatient as any).doctorName ? `(Dr. ${(viewingPatient as any).doctorName})` : ""}</span></p>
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
    </div>
  );
}