import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  ClipboardList,
  Search,
  Printer,
  Share2,
  Eye,
  X,
  Check,
  Stethoscope,
  FolderArchive,
  FileText,
  FlaskConical,
  CheckSquare,
  Receipt,
  SlidersHorizontal,
  Loader2,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  User,
  Clock,
  Edit,
  Phone,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  ClinicalRecord,
  PatientReport,
  PrescriptionRecord,
  TreatmentPlanRecord,
  WorkdoneItem,
  BillRecord,
  syncPatientsFromCloud,
  syncClinicalRecordsFromCloud,
  syncReportsFromCloud,
  syncPrescriptionsFromCloud,
  syncTreatmentPlansFromCloud,
  syncWorkdoneFromCloud,
  syncBillsFromCloud,
  syncReceiptsFromCloud,
  deletePatientFromCloud,
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
  findPatientMatch,
} from "@/lib/clinicStore";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub, directLaunchClinicWhatsApp } from "@/components/UniversalWhatsAppHub";
import { getClinicLocalDate } from "@/lib/clinicalDecisionRules";

export const Route = createFileRoute("/_authenticated/complete-report")({
  component: CompleteReportPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const CLINICAL_RECORDS_KEY = "clinic_clinical_records_data";
const REPORTS_STORAGE_KEY = "clinic_reports_data";
const PRESCRIPTIONS_STORAGE_KEY = "clinic_prescriptions_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";

interface PrintSectionsConfig {
  demographics: boolean;
  clinicalExam: boolean;
  investigations: boolean;
  prescriptions: boolean;
  treatmentPlan: boolean;
  workdone: boolean;
  billing: boolean;
}

export function CompleteReportPage() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  const [clinicalRecords, setClinicalRecords] = useState<ClinicalRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(CLINICAL_RECORDS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [reports, setReports] = useState<PatientReport[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(REPORTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(PRESCRIPTIONS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlanRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(TREATMENT_PLANS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [workdoneList, setWorkdoneList] = useState<WorkdoneItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(WORKDONE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [bills, setBills] = useState<BillRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(BILLS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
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
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return typeof getActiveEpisodeId === "function" ? getActiveEpisodeId() : null;
  });
  const [viewingPatient, setViewingPatient] = useState<Patient | null>(null);
  const [universalWaPatient, setUniversalWaPatient] = useState<Patient | null>(null);
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);
  const [printConfig, setPrintConfig] = useState<PrintSectionsConfig>({
    demographics: true,
    clinicalExam: true,
    investigations: true,
    prescriptions: true,
    treatmentPlan: true,
    workdone: true,
    billing: true,
  });

  useEffect(() => {
    async function loadCloudDossierData() {
      try {
        const [
          cloudPts,
          cloudExams,
          cloudReps,
          cloudRx,
          cloudPlans,
          cloudWork,
          cloudBills,
          cloudReceipts,
          cloudEps,
        ] = await Promise.all([
          syncPatientsFromCloud().catch(() => getLocalPatients()),
          syncClinicalRecordsFromCloud().catch(() => []),
          syncReportsFromCloud().catch(() => []),
          syncPrescriptionsFromCloud().catch(() => []),
          syncTreatmentPlansFromCloud().catch(() => []),
          syncWorkdoneFromCloud().catch(() => []),
          syncBillsFromCloud().catch(() => []),
          syncReceiptsFromCloud().catch(() => []),
          typeof syncEpisodesFromCloud === "function" ? syncEpisodesFromCloud().catch(() => []) : Promise.resolve([]),
        ]);
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        if (cloudExams) setClinicalRecords(cloudExams);
        if (cloudReps) setReports(cloudReps);
        if (cloudRx) setPrescriptions(cloudRx);
        if (cloudPlans) setTreatmentPlans(cloudPlans);
        if (cloudWork) setWorkdoneList(cloudWork);
        if (cloudBills) setBills(cloudBills);
        if (cloudReceipts) setReceipts(cloudReceipts);
        if (cloudEps) setEpisodes(Array.isArray(cloudEps) ? cloudEps.filter(Boolean) : []);
      } catch (e) {
        console.error("Cloud complete report sync error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadCloudDossierData();
  }, []);

  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        if (typeof getActiveEpisodeId === "function") setCurrentEpisodeId(getActiveEpisodeId());
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_dossier");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_dossier");
        const localPts = getLocalPatients();
        const found = findPatientMatch(localPts, lockedId) || findPatientMatch(patients, lockedId);
        if (found) {
          setViewingPatient(found);
        }
      }
    };
    handleTrigger();
    window.addEventListener("clinic_trigger_dossier_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_dossier_modal", handleTrigger);
  }, [patients]);

  const activePatient = findPatientMatch(patients, selectedPatientId);

  const togglePrintSection = (key: keyof PrintSectionsConfig) => {
    setPrintConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleEditPatient = (patient: Patient) => {
    setActivePatientId(patient.id);
    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", patient.id);
    }
    navigate({ to: "/registration" });
  };

  const handleDeletePatient = async (patientId: string) => {
    if (!confirm("Are you sure you want to delete this patient profile and all linked records?")) return;
    await deletePatientFromCloud(patientId);
    const updated = await syncPatientsFromCloud();
    setPatients(updated);
  };

  const handleSharePatientWhatsApp = (patient: Patient) => {
    let finalMobile = patient?.mobile || "";
    finalMobile = String(finalMobile).replace(/\D/g, "");
    if (finalMobile.length > 10) finalMobile = finalMobile.slice(-10);
    if (finalMobile.length !== 10) {
      const entered = prompt(
        `रुग्णाचा (${patient.name || "Patient"}) १० अंकी मोबाईल नंबर सापडला नाही.\nकृपया १० अंकी WhatsApp नंबर टाका:`,
        ""
      );
      if (!entered) return;
      finalMobile = entered.replace(/\D/g, "").slice(-10);
      if (finalMobile.length !== 10) {
        alert("कृपया वैध १० अंकी मोबाईल नंबर टाका.");
        return;
      }
    }

    const patientToSend: Patient = {
      ...patient,
      mobile: finalMobile,
    };
    setActivePatientId(patientToSend.id);
    try {
      localStorage.setItem("clinic_active_patient_id", patientToSend.id);
    } catch { }

    // संपूर्ण प्रवासाचा सारांश नेमक्या त्याच पेशंटसाठी एकत्र करणे
    const patIdStr = String(patient.id).trim();
    const patExams = clinicalRecords.filter((r) => String(r.patientId || (r as any).patient_id).trim() === patIdStr);
    const examData = patExams[0] || null;
    const diagStr = examData?.diagnosis && examData.diagnosis.length > 0 ? examData.diagnosis.join(", ") : "Routine Oral Examination";
    const compStr = examData?.chiefComplaint || "Initial Consultation & Checkup";

    const patWorkdone = workdoneList.filter((w) => String(w.patientId || (w as any).patient_id).trim() === patIdStr);
    const patPrescriptions = prescriptions.filter((p) => String(p.patientId || (p as any).patient_id).trim() === patIdStr);
    const patBills = bills.filter((b) => String(b.patientId || (b as any).patient_id).trim() === patIdStr);
    const patReceipts = receipts.filter((r) => String(r.patientId || (r as any).patient_id).trim() === patIdStr);

    const workItems = patWorkdone.map((w: any) => `  • ${w.date}: ${w.procedureDone || (w as any).procedures || "Dental Treatment"} (${w.status})`).join("\n");
    const rxItems = patPrescriptions.flatMap((p: any) => p.items || []).map((it: any) => `  • ${it.medicineName} (${it.dosage || "Std"} - ${it.frequency})`).slice(0, 4).join("\n");
    const totalBilled = patBills.length > 0
      ? patBills.reduce((sum, b) => sum + (Number(b.totalAmount ?? (b as any).total_amount) || 0), 0)
      : Number(patient.totalCharges || 0);
    const totalPaid = patReceipts.length > 0
      ? patReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0)
      : Number(patient.totalPaid || 0);
    const balanceDue = Math.max(0, totalBilled - totalPaid);

    const dossierSummaryText = `*Dr. Ghule Dental Care & Root Canal Centre*
*OFFICIAL DIGITAL CASE SHEET & HEALTH DOSSIER*
---------------------------------------
👤 *Patient:* ${patient.name} (${patient.age || "—"}y / ${patient.gender || "—"})
📋 *Reg ID:* ${patient.registrationId}
📅 *Dossier Date:* ${new Date().toLocaleDateString("en-IN")}
---------------------------------------
🩺 *Chief Complaint:* ${compStr}
🔍 *Diagnosis:* ${diagStr}

🛠️ *Treatments & Procedures Executed:*
${workItems || "  • Examination & diagnostic phase completed"}

💊 *Prescribed Medications (Rx):*
${rxItems || "  • No active medications prescribed"}

💳 *Financial Statement:*
  • Total Treatment Billed: ₹${totalBilled.toLocaleString("en-IN")}
  • Amount Settled: ₹${totalPaid.toLocaleString("en-IN")}
  • Balance Outstanding: ₹${balanceDue.toLocaleString("en-IN")} ${balanceDue === 0 ? "(NIL / Settled)" : ""}
---------------------------------------
📍 Tathagat Chowk, Ambajogai · 📞 +91 90678 01333
_Dr. Hrishikesh Ghule / Dr. Ashwini Ghule_`;

    // थेट Universal WhatsApp API द्वारे सुरक्षित नवीन विंडोमध्ये उघडणे
    const liveDossierUrl = `https://dr-ghule-dental-care.vercel.app/view-dossier/${patient.id}`;
    
    const safeSummary = dossierSummaryText.length > 1550
      ? dossierSummaryText.slice(0, 1550) + "...\n[Full history available in PDF link below]"
      : dossierSummaryText;
    const finalDossierMessage = `${safeSummary}

📄 *संपूर्ण केस शीट व अधिकृत रिपोर्ट पाहण्यासाठी / PDF डाउनलोड करा:*
${liveDossierUrl}`;

    const waUrl = `https://wa.me/91${finalMobile}?text=${encodeURIComponent(finalDossierMessage)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const filteredPatients = patients.filter((p) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      (p.name || "").toLowerCase().includes(term) ||
      (p.registrationId || "").toLowerCase().includes(term) ||
      (p.mobile || "").includes(term)
    );
  });

  const targetPatient = viewingPatient || activePatient;

  useEffect(() => {
    if (targetPatient) {
      const patEps = episodes.filter(e => String(e.patientId) === String(targetPatient.id));
      const activeEp = patEps.find(e => e.status === "Active") ||
        patEps.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];
      if (activeEp && !currentEpisodeId) {
        setCurrentEpisodeId(activeEp.id);
      }
    }
  }, [targetPatient]);

  // 🌟 SQA RESILIENT PATIENT & EPISODE RESOLVER: Never drop records
  const filterByEpisode = (list: any[]) => {
    if (!targetPatient) return [];
    const targetReg = targetPatient.registrationId || (targetPatient as any).reg_number;
    const patIdStr = String(targetPatient.id).trim();

    // 1. First gather all records belonging to this patient
    const patientItems = (Array.isArray(list) ? list : []).filter((r) => {
      if (!r) return false;
      const recPatId = String(r.patientId || r.patient_id || "").trim();
      const recRegId = String(r.registrationId || r.registration_id || "").trim();
      return (
        recPatId === patIdStr ||
        (targetReg && (recPatId === String(targetReg) || recRegId === String(targetReg)))
      );
    });

    if (patientItems.length === 0) return [];
    if (!currentEpisodeId) return patientItems;

    // 2. Try strict episode matching
    const strictFiltered = patientItems.filter((r) => {
      const ep = r.episodeId || (r as any).episode_id;
      return String(ep || "").trim() === String(currentEpisodeId).trim();
    });

    // 3. Fallback: If strict matching finds items, show them. Otherwise fallback to all patient items so data NEVER vanishes
    if (strictFiltered.length > 0) {
      return strictFiltered;
    }

    return patientItems;
  };

  // 🌟 Direct resolution with ultimate fallback to avoid null targetExam
  const allPatientExams = targetPatient 
    ? clinicalRecords.filter(r => String(r.patientId || (r as any).patient_id) === String(targetPatient.id))
    : [];

  const targetExam = targetPatient 
    ? (filterByEpisode(clinicalRecords)[0] || allPatientExams[0] || null)
    : null;

  const allPatientReports = targetPatient 
    ? reports.filter(r => String(r.patientId || (r as any).patient_id) === String(targetPatient.id))
    : [];

  const resolvedReports = filterByEpisode(reports);
  const targetReports = resolvedReports.length > 0 ? resolvedReports : allPatientReports;

  const targetPrescriptions = filterByEpisode(prescriptions);
  const targetPlans = filterByEpisode(treatmentPlans);
  const targetWorkdone = filterByEpisode(workdoneList);
  const targetBills = filterByEpisode(bills);
  const targetReceipts = filterByEpisode(receipts);

  let printCounter = 1; // 🌟 SQA FIX: Dynamic Counter

  // 🌟 SQA FIX: Safe dynamic serial numbering for print sections based on visibility
  const numDemo = printConfig.demographics ? 1 : 0;
  const numExam = numDemo + (printConfig.clinicalExam && targetExam ? 1 : 0);
  const numInv = numExam + (printConfig.investigations && targetReports.length > 0 ? 1 : 0);
  const numRx = numInv + (printConfig.prescriptions && targetPrescriptions.length > 0 ? 1 : 0);
  const numPlan = numRx + (printConfig.treatmentPlan && targetPlans.length > 0 ? 1 : 0);
  const numWork = numPlan + (printConfig.workdone && targetWorkdone.length > 0 ? 1 : 0);
  const numBill = numWork + (printConfig.billing ? 1 : 0);

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200 no-print">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <ClipboardList className="size-3 text-blue-600" />
            Consolidated Medical Dossier &amp; Archives
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Complete Patient Report Hub</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        {targetPatient && (
          <button
            type="button"
            onClick={() => setViewingPatient(targetPatient)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Eye className="size-4" />
            <span>View Dossier for {targetPatient.name.split(" ")[0]}</span>
          </button>
        )}
      </div>

      {/* 2. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors no-print">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search patient name, registration ID, or mobile number to generate complete dossier..."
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

      {/* 3. DIRECTORY DOSSIER SELECTION LEDGER TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs mobile-card-table">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-3.5 py-3.5 w-12 text-center">Sr. No.</th>
                  <th className="px-5 py-3.5 min-w-[260px]">Patient Profile</th>
                  <th className="px-4 py-3.5 w-48 text-center">Clinical Archives</th>
                  <th className="px-4 py-3.5 text-right w-32">Balance Due</th>
                  <th className="px-5 py-3.5 text-right w-44">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                      Syncing patient dossier data from cloud...
                    </td>
                  </tr>
                ) : filteredPatients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                      No registered patients found. Register a patient to generate their complete dossier.
                    </td>
                  </tr>
                ) : (
                  filteredPatients.map((p, index) => {
                    const patExams = clinicalRecords.filter((r) => String(r.patientId) === String(p.id));
                    const patReps = reports.filter((r) => String(r.patientId) === String(p.id));
                    const regDateFormatted = p.createdAt
                      ? new Date(p.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—";

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* 1st Column: Sr. No. */}
                        <td data-label="#" className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400 text-xs">
                          {index + 1}
                        </td>

                        {/* 2nd Column: Patient Profile (Avatar Removed, One below the other) */}
                        <td data-label="Patient Profile" className="px-5 py-3.5">
                          <div className="space-y-1">
                            <div className="font-extrabold text-slate-900 text-sm leading-tight">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-slate-600 font-medium">
                              {p.age ? `${p.age} yrs` : ""} {p.gender ? `· ${p.gender}` : ""}
                            </div>
                            <div className="text-[11px] font-mono font-semibold text-slate-700 flex items-center gap-1">
                              <Phone className="size-3 text-slate-400" />
                              {p.mobile || "—"}
                            </div>
                            <div className="pt-0.5">
                              <span className="inline-block font-mono text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded shadow-2xs">
                                ID: {p.registrationId || "—"}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 font-semibold pt-0.5 flex items-center gap-1">
                              <Clock className="size-3 text-slate-400" />
                              <span>Date of Registration: {regDateFormatted}</span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Archives" className="px-4 py-3.5 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <span className="bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200 text-[10px] font-bold text-slate-600 shadow-2xs flex items-center gap-1" title="Clinical Encounters">
                              <Stethoscope className="size-3" /> {patExams.length}
                            </span>
                            <span className="bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200 text-[10px] font-bold text-slate-600 shadow-2xs flex items-center gap-1" title="Uploaded Reports">
                              <FolderArchive className="size-3" /> {patReps.length}
                            </span>
                          </div>
                        </td>
                        <td data-label="Balance Due" className="px-4 py-3.5 font-mono text-right font-bold tabular-nums">
                          {p.outstandingBalance && p.outstandingBalance > 0 ? (
                            <span className="bg-rose-50 text-rose-700 px-2.5 py-1 rounded-md border border-rose-100">
                              ₹{p.outstandingBalance}
                            </span>
                          ) : (
                            <span className="bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-md border border-emerald-100 inline-flex items-center justify-end gap-1">
                              <CheckCircle2 className="size-3" /> Settled
                            </span>
                          )}
                        </td>
                        <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => {
                            setSelectedPatientId(p.id);
                            setActivePatientId(p.id);
                            setViewingPatient(p);
                          }}
                          onEdit={() => handleEditPatient(p)}
                          onPrint={() => {
                            setSelectedPatientId(p.id);
                            setActivePatientId(p.id);
                            setViewingPatient(p);
                            setTimeout(() => window.print(), 250);
                          }}
                          onShare={() => handleSharePatientWhatsApp(p)}
                          onDelete={() => handleDeletePatient(p.id)}
                          viewTitle="View Complete Dossier"
                          editTitle="Edit Patient Profile"
                          printTitle="Print Complete Dossier"
                          shareTitle="Share Dossier via WhatsApp"
                          deleteTitle="Delete Patient Dossier"
                          deleteDescription={`Deleting patient dossier for ${p.name} (${p.registrationId}) is restricted to the clinic owner. Please enter administrator password:`}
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

      {/* 4. COMPREHENSIVE PATIENT DOSSIER MODAL */}
      {viewingPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-2 sm:p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div className="w-full max-w-5xl rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[95vh] overflow-y-auto space-y-5 text-xs font-sans print:max-h-none print:overflow-visible print:border-none print:shadow-none print:p-0 print:w-full">
            {/* Modal Header Toolbar */}
            <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-3.5 gap-2">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <ClipboardList className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Complete Patient Dossier: {viewingPatient.name}
                  </h2>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Consolidated clinical history, diagnostics, prescriptions, treatments, and billing ledger.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSharePatientWhatsApp(viewingPatient)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
                >
                  <Share2 className="size-3.5" />
                  <span>Share via WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print Selected Sections
                </button>
                <button
                  type="button"
                  onClick={() => setViewingPatient(null)}
                  className="rounded-xl border border-slate-200 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer hover:bg-slate-100"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Episode Tabs & Folder Navigator Bar */}
            <div className="no-print rounded-2xl border border-indigo-200 bg-gradient-to-r from-blue-50/60 via-indigo-50/40 to-slate-50 p-4 space-y-3 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-2xs">
                    <FolderArchive className="size-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-xs text-indigo-950 uppercase tracking-wider">
                      Episode &amp; Case History Navigator
                    </h3>
                    <p className="text-[10px] text-indigo-700 font-medium">
                      Select an independent visit folder or view the consolidated full timeline.
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold bg-white text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-lg w-fit shadow-2xs">
                  {currentEpisodeId
                    ? `Viewing: ${episodes.find(e => e.id === currentEpisodeId)?.chiefComplaint || "Specific Episode"}`
                    : "Viewing: Consolidated (All Records)"}
                </span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentEpisodeId(null);
                    if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(null);
                    try { localStorage.removeItem("clinic_active_episode_id"); } catch { }
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-2xs whitespace-nowrap flex items-center gap-1.5 ${
                    currentEpisodeId === null
                      ? "bg-slate-900 text-white shadow-md scale-102"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <FolderArchive className="size-3.5 text-blue-400" />
                  <span>All Episodes (Full Timeline)</span>
                </button>
                {episodes
                  .filter((ep) => String(ep.patientId) === String(viewingPatient.id))
                  .map((ep, idx) => {
                    const isSelected = currentEpisodeId === ep.id;
                    const isActive = String(ep.status || "").toLowerCase() === "active";
                    const epDateFormatted = ep.startDate
                      ? new Date(ep.startDate).toLocaleDateString("en-IN", {
                          month: "short",
                          year: "numeric",
                        })
                      : "—";
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => {
                          setCurrentEpisodeId(ep.id);
                          if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(ep.id);
                          try { localStorage.setItem("clinic_active_episode_id", ep.id); } catch { }
                        }}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs whitespace-nowrap flex items-center gap-2 border ${
                          isSelected
                            ? "bg-indigo-600 text-white border-indigo-700 shadow-md scale-102 font-extrabold"
                            : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50"
                        }`}
                      >
                        <span className={`size-2 rounded-full ${isActive ? "bg-emerald-400 animate-pulse" : "bg-slate-400"}`} />
                        <span>Episode {idx + 1} ({epDateFormatted})</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>
                          {isActive ? "Active" : "Closed"}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Section-Wise Print Controls */}
            <div className="no-print rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 select-none shadow-2xs">
              <span className="font-extrabold text-slate-800 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                <SlidersHorizontal className="size-3.5 text-blue-600" />
                Section-Wise Print Controls:
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "demographics", label: "Patient Info" },
                  { key: "clinicalExam", label: "Clinical Examination" },
                  { key: "investigations", label: "Diagnostic Scans/Reports" },
                  { key: "prescriptions", label: "Prescriptions (Rx)" },
                  { key: "treatmentPlan", label: "Treatment Plan" },
                  { key: "workdone", label: "Workdone Log" },
                  { key: "billing", label: "Billing & Receipts" },
                ].map((sec) => {
                  const isChecked = printConfig[sec.key as keyof PrintSectionsConfig];
                  return (
                    <button
                      key={sec.key}
                      type="button"
                      onClick={() => togglePrintSection(sec.key as keyof PrintSectionsConfig)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition-all cursor-pointer select-none shadow-2xs ${
                        isChecked
                          ? "bg-blue-600 text-white border-blue-700 shadow-xs"
                          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {isChecked ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                      {sec.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Printable Slip Container - Seamless Full-Width & A4 Print Engine */}
            <div
              id="printable-slip-wrapper"
              className="bg-white p-1 sm:p-2 space-y-2.5 print:p-0 print:m-0 print:border-none print:shadow-none print:block print:w-full"
            >
              <style>{`
                @media print {
                  @page {
                    size: A4 portrait;
                    margin: 8mm 8mm;
                  }
                  body {
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                  }
                  .no-print {
                    display: none !important;
                  }
                  .page-break-avoid {
                    page-break-inside: avoid !important;
                    break-inside: avoid !important;
                  }
                }
              `}</style>
              <div className="w-full max-w-[210mm] mx-auto text-slate-900 leading-snug">
                <ClinicLetterhead
                  patient={{
                    name: viewingPatient.name,
                    registrationId: viewingPatient.registrationId,
                    age: viewingPatient.age,
                    gender: viewingPatient.gender,
                  }}
                  issueDate={getClinicLocalDate()}
                  episodeId={undefined} // 🌟 SQA FIX: Removed UUID Case ID from Complete Report print header
                />
                {/* Standardized 2-Line Header Matching All Modules */}
                <div className="-mt-3 mb-2.5 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2 page-break-avoid">
                  <span>COMPREHENSIVE PATIENT MEDICAL DOSSIER &amp; CLINICAL ARCHIVE</span>
                  <span className="font-mono font-bold">DATE: {new Date().toLocaleDateString("en-IN")}</span>
                </div>
                {/* File Scope Banner */}
                <div className="border border-slate-400 px-3 py-1 text-xs font-bold text-slate-900 flex justify-between items-center mb-2.5 bg-white page-break-avoid">
                  <span>
                    📂 Scope: {currentEpisodeId
                      ? (() => {
                          const epMatch = episodes.find(e => e.id === currentEpisodeId);
                          const epName = epMatch?.chiefComplaint || "Encounter";
                          const cleanName = epName.replace(/admission/i, "Consultation");
                          return `Case Visit: ${cleanName}`;
                        })()
                      : "Complete Clinical History (All Visits)"}
                  </span>
                </div>
                {/* 1. Demographics Section */}
                {printConfig.demographics && (
                  <div className="border border-slate-400 p-2.5 mb-2.5 bg-white space-y-1.5 page-break-avoid">
                    <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                      <User className="size-3.5" />
                      {printCounter++}. Patient Registration &amp; Demographic Profile
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <p><span className="text-slate-500">Reg ID:</span> <strong className="font-mono font-bold text-slate-900">{viewingPatient.registrationId}</strong></p>
                      <p><span className="text-slate-500">Patient Name:</span> <strong className="font-bold text-slate-900">{viewingPatient.name}</strong></p>
                      <p><span className="text-slate-500">Mobile:</span> <span className="font-mono font-semibold">{viewingPatient.mobile}</span></p>
                      <p><span className="text-slate-500">Age / Gender:</span> {viewingPatient.age} yrs · {viewingPatient.gender}</p>
                      {viewingPatient.address && (
                        <p className="col-span-2"><span className="text-slate-500">Address:</span> {viewingPatient.address}</p>
                      )}
                      {viewingPatient.referredBy && (
                        <p className="col-span-2">
                          <span className="text-slate-500">Referred By:</span> {viewingPatient.referredBy} {viewingPatient.doctorName ? `(Dr. ${viewingPatient.doctorName})` : ""}
                        </p>
                      )}
                    </div>
                  </div>
                )}
                {/* 2. Clinical Examination & Comprehensive Diagnostic Matrix */}
                {printConfig.clinicalExam && targetExam && (() => {
                  // 🌟 SQA FIX: Extract true Soft Tissue notes only
                  let stDisplay = targetExam.softTissueExamination || "";
                  stDisplay = stDisplay
                    .replace(/\(?\s*Maxilla:.*?\)/gi, "")
                    .replace(/Maxilla:\s*[^,]+,\s*Mandible:\s*[^,\s]+/gi, "")
                    .trim();

                  if (!stDisplay || stDisplay.toLowerCase().includes("dentulous")) {
                    const matchSt = (targetExam.clinicalNotes || "").match(/\[Soft Tissue:\s*([^\]]+)\]/i);
                    stDisplay = matchSt ? matchSt[1].trim() : "";
                  }
                  const finalSt = stDisplay || "Oral mucosa clinically pink, moist and healthy";

                  // Extract Habits cleanly
                  const habitsParsed = targetExam.clinicalNotes && targetExam.clinicalNotes.includes("[Habits:")
                    ? (targetExam.clinicalNotes.match(/\[Habits:\s*([^\]]+)\]/)?.[1] || "")
                    : "";

                  // Clean doctor custom notes
                  let pureDoctorNotes = targetExam.clinicalNotes || "";
                  pureDoctorNotes = pureDoctorNotes
                    .replace(/\[Soft Tissue:\s*[^\]]+\]\s*\|?\s*/gi, "")
                    .replace(/\[Habits:\s*[^\]]+\]\s*\|?\s*/gi, "")
                    .replace(/\[Implant Pre-requisites:\s*[^\]]+\]\s*\|?\s*/gi, "")
                    .replace(/\[Arch Status - [^\]]+\]\s*\|?\s*/gi, "")
                    .replace(/^\|\s*|\s*\|\s*$/g, "")
                    .trim();

                  const chartedTeethEntries = Object.entries(targetExam.odontogramData || {})
                    .filter(([_, data]: any) => data?.selected || data?.notes || data?.tender)
                    .map(([t, data]: any) => {
                      const parts: string[] = [];
                      if (data.cariousSurfaces && data.cariousSurfaces.length > 0) {
                        parts.push(`Surfaces: ${data.cariousSurfaces.join(",")}`);
                      }
                      if (data.tender) parts.push("Tender to percussion");
                      if (data.notes) parts.push(data.notes);
                      return `Tooth #${t}${parts.length > 0 ? ` (${parts.join("; ")})` : ""}`;
                    });

                  const implantPrereqs = (targetExam.clinicalNotes || "").match(/\[Implant Pre-requisites:\s*([^\]]+)\]/)?.[1];

                  return (
                    <div className="border border-slate-400 p-2.5 mb-2.5 bg-white space-y-2 page-break-avoid">
                      <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <Stethoscope className="size-3.5" />
                          {printCounter++}. Clinical Examination &amp; Diagnostic Findings
                        </span>
                        {targetExam.date && (
                          <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-slate-700 font-bold">{targetExam.date}</span>
                        )}
                      </h3>

                      <div className="space-y-1.5 text-xs leading-relaxed">
                        {/* 1. History & Vitals */}
                        <div className="space-y-1 border-b border-slate-200 pb-1.5">
                          {targetExam.chiefComplaint && (
                            <p><strong>Chief Complaint:</strong> <span className="text-slate-900 font-semibold">{targetExam.chiefComplaint}</span></p>
                          )}
                          {targetExam.historyOfPresentIllness && (
                            <p><strong>History of Present Illness (HoPI):</strong> {targetExam.historyOfPresentIllness}</p>
                          )}
                          {Array.isArray(targetExam.pastMedicalHistory) && targetExam.pastMedicalHistory.length > 0 && (
                            <p><strong>Past Medical History:</strong> <span className="text-rose-700 font-bold">{targetExam.pastMedicalHistory.join(", ")}</span></p>
                          )}
                          {targetExam.medications && (
                            <p><strong>Current Medications:</strong> {targetExam.medications}</p>
                          )}
                          {targetExam.vitals && (targetExam.vitals.bloodPressure || targetExam.vitals.pulse || targetExam.vitals.heartRate) && (
                            <p>
                              <strong>Patient Vitals:</strong>{" "}
                              <span className="font-mono text-slate-800 font-semibold">
                                {[
                                  targetExam.vitals.bloodPressure ? `BP: ${targetExam.vitals.bloodPressure}` : "",
                                  targetExam.vitals.pulse ? `Pulse: ${targetExam.vitals.pulse}` : "",
                                  targetExam.vitals.heartRate ? `HR: ${targetExam.vitals.heartRate}` : "",
                                  targetExam.vitals.respiratoryRate ? `RR: ${targetExam.vitals.respiratoryRate}` : "",
                                ].filter(Boolean).join(" | ")}
                              </span>
                            </p>
                          )}
                          {targetExam.pastDentalHistory && (
                            <p><strong>Past Dental History:</strong> {targetExam.pastDentalHistory}</p>
                          )}
                          {targetExam.extraoralExamination && (
                            <p><strong>Extraoral Examination:</strong> {targetExam.extraoralExamination}</p>
                          )}
                        </div>

                        {/* 2. Hard & Soft Tissue */}
                        <div className="space-y-1 border-b border-slate-200 pb-1.5">
                          <p><strong>Soft Tissue Examination:</strong> <span className="text-slate-700">{finalSt}</span></p>
                          {chartedTeethEntries.length > 0 && (
                            <p>
                              <strong>Hard Tissue / Charted Teeth:</strong>{" "}
                              <span className="text-indigo-900 font-semibold font-mono text-[11px]">{chartedTeethEntries.join(" | ")}</span>
                            </p>
                          )}
                          {habitsParsed && (
                            <p><strong>Patient Habits:</strong> <span className="text-amber-900 font-semibold">{habitsParsed}</span></p>
                          )}
                        </div>

                        {/* 3. Implant Pre-requisites */}
                        {implantPrereqs && (
                          <div className="border-b border-slate-200 pb-1.5">
                            <p><strong>Implant Pre-requisites:</strong> <span className="text-sky-900 text-[11px]">{implantPrereqs}</span></p>
                          </div>
                        )}

                        {/* 4. Perio & Ortho */}
                        {(targetExam.periodontalStatus || targetExam.occlusion || (Array.isArray(targetExam.orthodonticFindings) && targetExam.orthodonticFindings.length > 0)) && (
                          <div className="space-y-1 border-b border-slate-200 pb-1.5">
                            {targetExam.periodontalStatus && <p><strong>Periodontal Status:</strong> {targetExam.periodontalStatus}</p>}
                            {targetExam.occlusion && <p><strong>Occlusal Analysis:</strong> {targetExam.occlusion}</p>}
                            {Array.isArray(targetExam.orthodonticFindings) && targetExam.orthodonticFindings.length > 0 && (
                              <p><strong>Orthodontic Findings:</strong> {targetExam.orthodonticFindings.join(", ")}</p>
                            )}
                          </div>
                        )}

                        {/* 5. Investigations */}
                        {((targetExam.investigations?.radiographs && targetExam.investigations.radiographs.length > 0) || (targetExam.investigations?.blood && targetExam.investigations.blood.length > 0)) && (
                          <div className="space-y-1 border-b border-slate-200 pb-1.5">
                            {targetExam.investigations?.radiographs && targetExam.investigations.radiographs.length > 0 && (
                              <p><strong>Radiographs / Scans:</strong> <span className="text-blue-800 font-semibold">{targetExam.investigations.radiographs.join(", ")}</span></p>
                            )}
                            {targetExam.investigations?.blood && targetExam.investigations.blood.length > 0 && (
                              <p><strong>Blood &amp; Lab Tests:</strong> <span className="text-emerald-800 font-semibold">{targetExam.investigations.blood.join(", ")}</span></p>
                            )}
                          </div>
                        )}

                        {/* 6. Diagnosis & Prognosis */}
                        <div className="space-y-1">
                          {Array.isArray(targetExam.diagnosis) && targetExam.diagnosis.length > 0 && (
                            <p>
                              <strong>Provisional / Definitive Diagnosis:</strong>{" "}
                              <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                {targetExam.diagnosis.join(", ")}
                              </span>
                            </p>
                          )}
                          {Array.isArray(targetExam.prognosis) && targetExam.prognosis.length > 0 && (
                            <div className="pt-0.5">
                              <strong className="block mb-0.5">Prognosis Assessment:</strong>
                              <div className="grid grid-cols-2 gap-1.5">
                                {targetExam.prognosis.map((prog: any, pIdx: number) => (
                                  <div key={pIdx} className="bg-slate-50 p-1 rounded border border-slate-200 text-[10px]">
                                    <span className="font-bold text-slate-800">{prog.toothNo || "Full Mouth"} - {prog.category}: </span>
                                    <span className="font-bold text-indigo-700">{prog.status}</span>
                                    {prog.notes && <span className="text-slate-600 block">({prog.notes})</span>}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {pureDoctorNotes && (
                            <p className="text-slate-700 italic pt-0.5">
                              <strong>Clinical Examination Notes:</strong> {pureDoctorNotes}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
                {/* 3. Diagnostic Reports & Scans */}
                {printConfig.investigations && targetReports.length > 0 && (
                  <div className="border border-slate-400 p-2.5 mb-2.5 bg-white space-y-1.5 page-break-avoid">
                    <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                      <FolderArchive className="size-3.5" />
                      {printCounter++}. Diagnostic Investigations &amp; Scans
                    </h3>
                    <div className="space-y-2">
                      {targetReports.map((rep, i) => (
                        <div key={i} className="text-xs space-y-1.5 p-2 border border-slate-300 bg-white">
                          <div className="flex justify-between font-bold border-b border-slate-200 pb-0.5">
                            <span>Investigation Type: {rep.reportType}</span>
                            <span className="font-mono text-slate-600">{rep.date}</span>
                          </div>
                          {rep.notes && (
                            <p className="text-slate-800 font-medium">
                              {rep.notes.replace(/\[?IOPA_Draft\]?:?\s*/gi, "").replace(/\[?IOPA_ActiveTooth\]?:?\s*/gi, "").trim()}
                            </p>
                          )}
                          {rep.fileUrls && rep.fileUrls.length > 0 && (
                            <div className="grid grid-cols-4 gap-2 pt-1">
                              {rep.fileUrls.map((url, imgIdx) => (
                                <img
                                  key={imgIdx}
                                  src={url}
                                  alt="Diagnostic scan"
                                  className="h-20 w-full object-contain border border-slate-300 bg-white p-0.5"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {/* 4. Prescriptions (Rx) */}
                {printConfig.prescriptions && targetPrescriptions.length > 0 && (
                  <div className="border border-slate-400 p-2.5 mb-2.5 bg-white space-y-1.5 page-break-avoid">
                    <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                      <FileText className="size-3.5" />
                      {printCounter++}. Prescriptions Log (Rx)
                    </h3>
                    {targetPrescriptions.map((pres, i) => {
                      const items = pres.items || (pres as any).medicines || [];
                      const formatIndianDate = (dStr?: string) => {
                        if (!dStr) return "—";
                        const parts = dStr.trim().split(/[-/]/);
                        if (parts.length === 3 && parts[0].length === 4) {
                          return `${parts[2].padStart(2, "0")}-${parts[1].padStart(2, "0")}-${parts[0]}`;
                        }
                        return dStr;
                      };
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-bold text-[10px] text-slate-600 uppercase">Medication List:</span>
                            <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-slate-700 font-bold">
                              {formatIndianDate(pres.date)}
                            </span>
                          </div>
                          <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                            <thead>
                              <tr style={{ backgroundColor: "#ffffff" }}>
                                <th className="p-1 w-8 text-center border border-slate-400 font-bold text-slate-900">#</th>
                                <th className="p-1 border border-slate-400 font-bold text-slate-900">Medicine &amp; Dosage</th>
                                <th className="p-1 border border-slate-400 font-bold text-slate-900">Frequency</th>
                                <th className="p-1 border border-slate-400 font-bold text-slate-900">Instructions</th>
                                <th className="p-1 w-20 border border-slate-400 font-bold text-slate-900">Duration</th>
                              </tr>
                            </thead>
                            <tbody>
                              {items.map((it: any, idx: number) => (
                                <tr key={idx} style={{ backgroundColor: "#ffffff" }}>
                                  <td className="p-1 font-mono text-center text-slate-600 border border-slate-400">{idx + 1}</td>
                                  <td className="p-1 font-bold text-slate-900 border border-slate-400">
                                    {it.medicineName || it.name} {it.dosage ? `(${it.dosage})` : ""}
                                  </td>
                                  <td className="p-1 font-mono font-bold text-slate-900 border border-slate-400">{it.frequency}</td>
                                  <td className="p-1 text-slate-800 border border-slate-400">{it.instructions || it.timing || "—"}</td>
                                  <td className="p-1 font-semibold text-slate-900 border border-slate-400">{it.duration}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {pres.nextVisit && (
                            <div className="text-[10px] font-semibold text-slate-800 pt-1">
                              <strong>Recall / Next Review:</strong>{" "}
                              <span className="font-mono font-bold text-indigo-900">{formatIndianDate(pres.nextVisit)}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {/* 5. Treatment Plan & Procedures */}
                {printConfig.treatmentPlan && targetPlans.length > 0 && (
                  <div className="border border-slate-400 p-2.5 mb-2.5 bg-white space-y-1.5 page-break-avoid">
                    <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                      <FlaskConical className="size-3.5" />
                      {printCounter++}. Treatment Plans &amp; Estimations
                    </h3>
                    {targetPlans.map((tp, i) => {
                      const procs = tp.patientPreferredProcedures || tp.procedures || tp.items || [];
                      return (
                        <div key={i} className="space-y-1">
                          {(() => {
                            const grossPlanCost = (tp.procedures || tp.items || []).reduce(
                              (sum: number, p: any) => sum + (Number(p.cost || p.fee || 0)),
                              0
                            );
                            const planDiscount = Number(tp.discount || 0);
                            const finalEstCost = tp.patientPreferredFinalCost ?? tp.finalTreatmentCost ?? (grossPlanCost - planDiscount);

                            return (
                              <div className="flex flex-wrap items-center justify-between text-xs font-bold border-b border-slate-200 pb-1 gap-2">
                                <span>Plan Date: {tp.date}</span>
                                <div className="flex items-center gap-2 font-mono text-[11px]">
                                  <span className="text-slate-500 font-normal">Gross: ₹{grossPlanCost}</span>
                                  {planDiscount > 0 && (
                                    <span className="text-rose-600 font-normal">Discount: -₹{planDiscount}</span>
                                  )}
                                  <span className="text-slate-950 font-black bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                                    Net Estimate: ₹{finalEstCost}
                                  </span>
                                </div>
                              </div>
                            );
                          })()}
                          <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                            <thead>
                              <tr style={{ backgroundColor: "#ffffff" }}>
                                <th className="p-1 w-10 text-center border border-slate-400 font-bold text-slate-900">#</th>
                                <th className="p-1 w-24 text-center border border-slate-400 font-bold text-slate-900">Tooth No.</th>
                                <th className="p-1 border border-slate-400 font-bold text-slate-900">Procedure Details</th>
                                <th className="p-1 text-right w-28 border border-slate-400 font-bold text-slate-900">Fee (₹)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {procs.map((p: any, pIdx: number) => (
                                <tr key={pIdx} style={{ backgroundColor: "#ffffff" }}>
                                  <td className="p-1 font-mono text-center text-slate-600 border border-slate-400">{pIdx + 1}</td>
                                  <td className="p-1 font-mono font-bold text-center text-slate-900 border border-slate-400">
                                    {p.toothNo || p.tooth ? `#${p.toothNo || p.tooth}` : "—"}
                                  </td>
                                  <td className="p-1 font-semibold text-slate-900 border border-slate-400">{p.procedure || p.procedureName}</td>
                                  <td className="p-1 font-mono text-right font-bold text-slate-900 border border-slate-400">₹{p.cost}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          </div>
                      );
                    })}
                  </div>
                )}
                {/* 6. Workdone Log */}
                {printConfig.workdone && targetWorkdone.length > 0 && (
                  <div className="border border-slate-400 p-2.5 mb-2.5 bg-white space-y-1.5 page-break-avoid">
                    <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                      <CheckSquare className="size-3.5" />
                      {printCounter++}. Completed Treatments &amp; Procedure Log
                    </h3>
                    <div className="space-y-2.5 pt-1">
                      {targetWorkdone.map((w, i) => {
                        const rawProc = w.procedureDone || w.procedure_done || w.procedure || "Clinical Procedure";
                          let formattedProc = String(rawProc || "")
                            .replace(/&/g, "&amp;")
                            .replace(/</g, "&lt;")
                            .replace(/>/g, "&gt;");
                          formattedProc = formattedProc.replace(/(Diagnosis:)/gi, "<strong class='text-slate-900 font-black uppercase text-[10px] tracking-wider'>$1</strong> ");
                        formattedProc = formattedProc.replace(/(Procedure Done:)/gi, "\n\n<strong class='text-slate-900 font-black uppercase text-[10.5px]'>$1</strong>\n");
                        formattedProc = formattedProc.replace(/(Post-Op Advise:|Post-Operative Instructions:)/gi, "\n\n<strong class='text-slate-900 font-black uppercase text-[10.5px]'>$1</strong>\n");
                        
                        formattedProc = formattedProc.replace(/ • /g, "\n• ");

                        return (
                          <div key={i} className="text-[10.5px] bg-slate-50 p-2.5 rounded-lg border border-slate-200 break-inside-avoid">
                            <div className="flex justify-between items-center border-b border-slate-200/80 pb-1 mb-1.5">
                              <span className="font-extrabold text-blue-900 text-[11px]">
                                Tooth #{w.toothNo || w.tooth_no || "General"}
                              </span>
                              <span className="font-mono text-slate-500 font-bold bg-white px-2 py-0.5 rounded border border-slate-200">
                                {w.date}
                              </span>
                            </div>
                            <div 
                              className="whitespace-pre-wrap leading-relaxed text-slate-700"
                              dangerouslySetInnerHTML={{ __html: formattedProc.trim() }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {/* 7. Financial Statement & Receipts Ledger with Transparent Breakdown */}
                {printConfig.billing && (
                  <div className="border border-slate-400 p-2.5 mb-2.5 bg-white space-y-2 page-break-avoid">
                    <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                      <Receipt className="size-3.5" />
                      {printCounter++}. Financial Statement &amp; Receipts Ledger
                    </h3>

                    {targetBills.length > 0 ? (
                      targetBills.map((b, i) => {
                        const billConsult = Number(b.consultationFee ?? (b as any).consultation_fee ?? 0);
                        const billIopa = Number(b.iopaFee ?? (b as any).iopa_fee ?? 0);
                        const rawTxGross = Number(b.treatmentsTotal ?? (b as any).treatments_total ?? 0);
                        const billTxGross = rawTxGross > 0 ? rawTxGross : Math.max(0, Number(b.totalAmount || 0) + Number(b.discount || 0) - billConsult - billIopa);
                        const grossTotal = billTxGross + billConsult + billIopa;
                        const billDiscount = Number(b.discount || 0);
                        const billFinal = Number(b.totalAmount || b.finalAmount || (grossTotal - billDiscount));
                        const billPaid = Number(b.paidAmount || (b as any).paid_amount || 0);
                        const billBal = Number(b.balanceDue ?? (b as any).outstanding_balance ?? Math.max(0, billFinal - billPaid));

                        return (
                          <div key={i} className="text-xs space-y-2 p-2.5 border border-slate-300 bg-white">
                            <div className="flex justify-between font-bold border-b border-slate-200 pb-1">
                              <span>Invoice #{b.billNo || (b as any).bill_no}</span>
                              <span className="font-mono text-slate-600">{b.date}</span>
                            </div>

                            {/* 🌟 पारदर्शक ५-स्टेप ब्रेकडाउन बॉक्स */}
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono">
                              <div>
                                <span className="text-[10px] text-slate-500 font-sans block">1. Treatment (Gross)</span>
                                <strong className="text-slate-900">₹{billTxGross > 0 ? billTxGross : (grossTotal - billConsult - billIopa)}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-500 font-sans block">2. Consult &amp; Diagnostic</span>
                                <strong className="text-slate-900">₹{billConsult + billIopa}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] text-rose-600 font-sans block">3. Less Discount</span>
                                <strong className="text-rose-700 font-bold">-₹{billDiscount}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-700 font-sans block">4. Final Billed Value</span>
                                <strong className="text-slate-950 font-black text-xs">₹{billFinal}</strong>
                              </div>
                              <div>
                                <span className="text-[10px] text-emerald-700 font-sans block">5. Paid / Settled</span>
                                <strong className="text-emerald-700 font-bold">₹{billPaid}</strong>
                              </div>
                            </div>

                            <div className="flex justify-between items-center pt-1 font-bold">
                              <span className="text-slate-600">Encounter Balance Due:</span>
                              <span className={`font-mono text-xs font-black ${billBal > 0 ? "text-rose-700" : "text-emerald-700"}`}>
                                {billBal > 0 ? `₹${billBal}` : "₹0 (Fully Settled ✓)"}
                              </span>
                            </div>

                            {Array.isArray(b.installments) && b.installments.length > 0 && (
                              <div className="pt-1.5 border-t border-slate-200">
                                <span className="font-bold text-[10px] uppercase text-slate-700 block mb-1">
                                  Scheduled Treatment Installments:
                                </span>
                                <table className="w-full text-left border-collapse border border-slate-400 text-[10.5px]">
                                  <thead>
                                    <tr style={{ backgroundColor: "#ffffff" }}>
                                      <th className="p-1 border border-slate-400 font-bold text-slate-900">Stage / Installment</th>
                                      <th className="p-1 border border-slate-400 font-bold text-slate-900">Scheduled Date</th>
                                      <th className="p-1 text-right border border-slate-400 font-bold text-slate-900">Amount (₹)</th>
                                      <th className="p-1 text-center border border-slate-400 font-bold text-slate-900">Status &amp; Receipt</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {b.installments.map((inst: any, idx: number) => (
                                      <tr key={inst.id || idx} style={{ backgroundColor: "#ffffff" }}>
                                        <td className="p-1 font-semibold text-slate-900 border border-slate-400">{inst.label || `Installment #${idx + 1}`}</td>
                                        <td className="p-1 font-mono text-slate-700 border border-slate-400">{inst.dueDate ? inst.dueDate.split("-").reverse().join("-") : "As per Visit"}</td>
                                        <td className="p-1 font-mono text-right font-bold text-slate-900 border border-slate-400">₹{inst.amount}</td>
                                        <td className="p-1 font-mono text-center font-bold border border-slate-400">
                                          {inst.status === "Paid" ? `Paid ✓ ${inst.receiptNo ? `(${inst.receiptNo})` : ""}` : "Pending"}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="grid grid-cols-3 gap-2 py-1.5 text-xs border border-slate-300 p-2 bg-white font-mono">
                        <p>Total Billed: <strong className="text-slate-900">₹{viewingPatient.totalCharges || 0}</strong></p>
                        <p>Total Paid: <strong className="text-emerald-700">₹{viewingPatient.totalPaid || 0}</strong></p>
                        <p>Balance Due: <strong className="text-rose-700">₹{viewingPatient.outstandingBalance || 0}</strong></p>
                      </div>
                    )}
                    {targetReceipts.length > 0 && (
                      <div className="pt-1">
                        <span className="font-bold text-[10px] block mb-1 uppercase text-slate-600 tracking-wider">
                          Receipts &amp; Payments Acknowledged ({targetReceipts.length}):
                        </span>
                        <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                          <thead>
                            <tr style={{ backgroundColor: "#ffffff" }}>
                              <th className="p-1 border border-slate-400 font-bold text-slate-900">Receipt No</th>
                              <th className="p-1 border border-slate-400 font-bold text-slate-900">Date</th>
                              <th className="p-1 border border-slate-400 font-bold text-slate-900">Payment Mode</th>
                              <th className="p-1 text-right border border-slate-400 font-bold text-slate-900">Amount (₹)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {targetReceipts.map((rec, i) => (
                              <tr key={i} style={{ backgroundColor: "#ffffff" }}>
                                <td className="p-1 font-mono font-bold text-slate-900 border border-slate-400">{rec.receiptNo || rec.receipt_no}</td>
                                <td className="p-1 font-mono text-slate-700 border border-slate-400">{rec.date}</td>
                                <td className="p-1 text-slate-800 border border-slate-400">{rec.modeOfPayment || rec.mode_of_payment || rec.paymentMode || "Cash"}</td>
                                <td className="p-1 font-mono text-right font-bold text-slate-900 border border-slate-400">
                                  ₹{rec.amount}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
                {/* Doctor Attestation Footer */}
                <div className="pt-4 border-t border-slate-300 flex items-end justify-between text-xs mt-4 page-break-avoid">
                  <div className="text-left text-[10px] text-slate-500 font-mono">
                    <p>Generated: {new Date().toLocaleDateString("en-IN")}</p>
                    <p>Official Patient Medical Record Dossier</p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-slate-900 text-xs">
                      Dr. Hrishikesh Ghule / Dr. Ashwini Ghule
                    </p>
                    <p className="text-[10px] text-slate-600 font-medium">
                      Authorized Clinic Stamp &amp; Attestation
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="no-print flex justify-between items-center pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => handleSharePatientWhatsApp(viewingPatient)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
              >
                <Share2 className="size-3.5" />
                <span>Share via WhatsApp</span>
              </button>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setViewingPatient(null)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shadow-2xs"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4.5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print Selected Sections
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Central Universal WhatsApp Dispatch Hub */}
      <UniversalWhatsAppHub
        isOpen={isUniversalWaOpen}
        onClose={() => {
          setIsUniversalWaOpen(false);
          setUniversalWaPatient(null);
        }}
        patient={universalWaPatient}
      />
    </div>
  );
}