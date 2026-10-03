import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  ClipboardList,
  Search,
  Printer,
  Share2,
  Trash2,
  Eye,
  Lock,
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
} from "@/lib/clinicStore";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { generateAndSharePDF } from "@/lib/pdfShare";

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
const ADMIN_PASSWORD_KEY = "clinic_admin_password";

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
  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());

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
  const [viewingPatient, setViewingPatient] = useState<Patient | null>(null);
  const [isSharingPdf, setIsSharingPdf] = useState(false);

  const [printConfig, setPrintConfig] = useState<PrintSectionsConfig>({
    demographics: true,
    clinicalExam: true,
    investigations: true,
    prescriptions: true,
    treatmentPlan: true,
    workdone: true,
    billing: true,
  });

  const [deletePatientId, setDeletePatientId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  // Sync all clinical modules from Supabase cloud on mount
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
        ] = await Promise.all([
          syncPatientsFromCloud(),
          syncClinicalRecordsFromCloud(),
          syncReportsFromCloud(),
          syncPrescriptionsFromCloud(),
          syncTreatmentPlansFromCloud(),
          syncWorkdoneFromCloud(),
          syncBillsFromCloud(),
          syncReceiptsFromCloud(),
        ]);

        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        if (cloudExams) setClinicalRecords(cloudExams);
        if (cloudReps) setReports(cloudReps);
        if (cloudRx) setPrescriptions(cloudRx);
        if (cloudPlans) setTreatmentPlans(cloudPlans);
        if (cloudWork) setWorkdoneList(cloudWork);
        if (cloudBills) setBills(cloudBills);
        if (cloudReceipts) setReceipts(cloudReceipts);
      } catch (e) {
        console.error("Cloud complete report sync error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadCloudDossierData();
  }, []);

  // Listen for direct module jump from Registration ("View Complete Dossier")
  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_dossier");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_dossier");
        const localPts = getLocalPatients();
        const found =
          localPts.find((p) => String(p.id) === String(lockedId)) ||
          patients.find((p) => String(p.id) === String(lockedId));
        if (found) {
          setViewingPatient(found);
        }
      }
    };

    handleTrigger();
    window.addEventListener("clinic_trigger_dossier_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_dossier_modal", handleTrigger);
  }, [patients]);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  const togglePrintSection = (key: keyof PrintSectionsConfig) => {
    setPrintConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleConfirmDelete = async () => {
    const storedPassword = localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
    if (adminPassword !== storedPassword) {
      setPasswordError(true);
      return;
    }
    if (deletePatientId) {
      await deletePatientFromCloud(deletePatientId);
      const updated = await syncPatientsFromCloud();
      setPatients(updated);
      setDeletePatientId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const handleSharePatientPDF = async (patient: Patient) => {
    setViewingPatient(patient);
    setSelectedPatientId(patient.id);
    setActivePatientId(patient.id);

    setIsSharingPdf(true);
    // Allow DOM to render the printable-dossier container
    setTimeout(async () => {
      try {
        const cleanName = `Dossier-${patient.name.replace(/\s+/g, "-")}-${patient.registrationId}`;
        await generateAndSharePDF(
          "printable-dossier",
          cleanName,
          patient.mobile,
          `Patient Dossier - ${patient.name}`
        );
      } finally {
        setIsSharingPdf(false);
      }
    }, 250);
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
  const targetExam = targetPatient ? clinicalRecords.find((r) => String(r.patientId) === String(targetPatient.id)) : null;
  const targetReports = targetPatient ? reports.filter((r) => String(r.patientId) === String(targetPatient.id)) : [];
  const targetPrescriptions = targetPatient ? prescriptions.filter((r) => String(r.patientId) === String(targetPatient.id)) : [];
  const targetPlans = targetPatient ? treatmentPlans.filter((r) => String(r.patientId) === String(targetPatient.id)) : [];
  const targetWorkdone = targetPatient ? workdoneList.filter((r) => String(r.patientId) === String(targetPatient.id)) : [];
  const targetBills = targetPatient ? bills.filter((r) => String(r.patientId) === String(targetPatient.id)) : [];
  const targetReceipts = targetPatient ? receipts.filter((r) => String(r.patientId) === String(targetPatient.id)) : [];

  return (
    <div className="space-y-4 font-sans text-xs [text-decoration:none]">
      {/* Print Style Fix to ensure clean full-page print */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-dossier, #printable-dossier * {
            visibility: visible;
          }
          #printable-dossier {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 12px;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <ClipboardList className="size-5 text-primary" />
            Complete Patient Report Hub
          </h1>
          <p className="text-xs text-muted-foreground">
            Consolidated comprehensive patient dossier with section-wise print controls and action controls.
          </p>
        </div>
        {targetPatient && (
          <button
            onClick={() => setViewingPatient(targetPatient)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
          >
            <Eye className="size-4" />
            View Dossier for {targetPatient.name.split(" ")[0]}
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs print:hidden">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search patient name or registration ID to generate complete dossier..."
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

      {/* Directory Dossier Selection Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs print:hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Age / Gender</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Clinical Exams</th>
                <th className="px-4 py-3">Reports</th>
                <th className="px-4 py-3">Balance Due</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing patient dossier data from cloud...
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    No registered patients found. Register a patient to generate their complete dossier.
                  </td>
                </tr>
              ) : (
                filteredPatients.map((p) => {
                  const patExams = clinicalRecords.filter((r) => String(r.patientId) === String(p.id));
                  const patReps = reports.filter((r) => String(r.patientId) === String(p.id));
                  return (
                    <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-primary">{p.registrationId}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{p.name}</td>
                      <td className="px-4 py-3">{p.age} yrs · {p.gender}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{p.mobile}</td>
                      <td className="px-4 py-3 text-muted-foreground font-mono">{patExams.length} record(s)</td>
                      <td className="px-4 py-3 text-muted-foreground font-mono">{patReps.length} file(s)</td>
                      <td className="px-4 py-3 font-mono">
                        {p.outstandingBalance && p.outstandingBalance > 0 ? (
                          <span className="font-bold text-destructive">₹{p.outstandingBalance}</span>
                        ) : (
                          <span className="font-bold text-emerald-600">Settled</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          {/* 1. View Dossier: Blue */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPatientId(p.id);
                              setActivePatientId(p.id);
                              setViewingPatient(p);
                            }}
                            title="Generate Complete Dossier"
                            className="inline-flex items-center gap-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-[11px] font-bold transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                            <span>View Dossier</span>
                          </button>

                          {/* 2. Print: Purple */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPatientId(p.id);
                              setActivePatientId(p.id);
                              setViewingPatient(p);
                              setTimeout(() => window.print(), 300);
                            }}
                            title="Print Complete Dossier"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>

                          {/* 3. Share Real PDF: Emerald */}
                          <button
                            type="button"
                            disabled={isSharingPdf}
                            onClick={() => handleSharePatientPDF(p)}
                            title="Generate & Share Real PDF via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer disabled:opacity-50"
                          >
                            <Share2 className="size-3.5" />
                          </button>

                          {/* 4. Delete: Rose */}
                          <button
                            type="button"
                            onClick={() => {
                              setDeletePatientId(p.id);
                              setAdminPassword("");
                              setPasswordError(false);
                            }}
                            title="Delete Patient Record (Owner Password Required)"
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

      {/* Comprehensive Patient Dossier Modal */}
      {viewingPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 print:p-0 print:bg-transparent print:static print:inset-auto">
          <div className="w-full max-w-5xl rounded-2xl bg-card p-5 sm:p-6 shadow-2xl border border-border max-h-[95vh] overflow-y-auto space-y-4 text-xs font-sans print:max-h-none print:overflow-visible print:border-none print:shadow-none print:p-0">
            {/* Modal Header Toolbar (Hidden in Print) */}
            <div className="print:hidden flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3 gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <ClipboardList className="size-4 text-primary" />
                  Complete Patient Dossier: {viewingPatient.name}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Consolidated clinical history, diagnostics, prescriptions, treatments, and billing ledger.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSharingPdf}
                  onClick={() => handleSharePatientPDF(viewingPatient)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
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
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print Selected Sections
                </button>
                <button
                  onClick={() => setViewingPatient(null)}
                  className="rounded-xl border border-border p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Section-Wise Print Controls (Hidden in Print) */}
            <div className="print:hidden rounded-xl border border-border bg-muted/20 p-3 space-y-2 select-none">
              <span className="font-bold text-foreground flex items-center gap-1.5 text-[11px]">
                <SlidersHorizontal className="size-3.5 text-primary" />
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
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer select-none ${
                        isChecked
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {isChecked ? <Check className="size-3" /> : <X className="size-3" />}
                      {sec.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Printable Dossier Sheet */}
            <div
              id="printable-dossier"
              className="rounded-2xl border border-border/80 bg-background p-6 space-y-6 shadow-xs [text-decoration:none] print:border-none print:p-2 print:shadow-none"
            >
              {/* Central Letterhead */}
              <ClinicLetterhead />

              {/* 1. Demographics Section */}
              {printConfig.demographics && (
                <div className="rounded-xl border border-border/60 p-3.5 bg-muted/10 space-y-2">
                  <h3 className="font-bold text-xs text-primary uppercase border-b border-border/40 pb-1">
                    Patient Registration Details
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <p><span className="text-muted-foreground">Reg ID:</span> <strong className="font-mono">{viewingPatient.registrationId}</strong></p>
                    <p><span className="text-muted-foreground">Patient Name:</span> <strong>{viewingPatient.name}</strong></p>
                    <p><span className="text-muted-foreground">Mobile:</span> <span className="font-mono">{viewingPatient.mobile}</span></p>
                    <p><span className="text-muted-foreground">Age / Gender:</span> {viewingPatient.age} yrs · {viewingPatient.gender}</p>
                    {viewingPatient.address && (
                      <p className="col-span-2"><span className="text-muted-foreground">Address:</span> {viewingPatient.address}</p>
                    )}
                    {viewingPatient.referredBy && (
                      <p className="col-span-2">
                        <span className="text-muted-foreground">Referred By:</span> {viewingPatient.referredBy} {viewingPatient.doctorName ? `(Dr. ${viewingPatient.doctorName})` : ""}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 2. Clinical Examination */}
              {printConfig.clinicalExam && targetExam && (
                <div className="rounded-xl border border-border/60 p-3.5 space-y-2">
                  <h3 className="font-bold text-xs text-primary uppercase border-b border-border/40 pb-1 flex items-center gap-1.5">
                    <Stethoscope className="size-3.5" />
                    Clinical Examination & Findings
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {targetExam.chiefComplaint && (
                      <p><strong>Chief Complaint:</strong> {targetExam.chiefComplaint}</p>
                    )}
                    {targetExam.historyOfPresentIllness && (
                      <p><strong>History of Present Illness:</strong> {targetExam.historyOfPresentIllness}</p>
                    )}
                    {targetExam.pastMedicalHistory && targetExam.pastMedicalHistory.length > 0 && (
                      <p><strong>Medical History:</strong> {targetExam.pastMedicalHistory.join(", ")}</p>
                    )}
                    {targetExam.medications && (
                      <p><strong>Current Medications:</strong> {targetExam.medications}</p>
                    )}
                    {targetExam.pastDentalHistory && (
                      <p><strong>Dental History:</strong> {targetExam.pastDentalHistory}</p>
                    )}
                    {targetExam.extraoralExamination && (
                      <p><strong>Extraoral Examination:</strong> {targetExam.extraoralExamination}</p>
                    )}
                    {targetExam.periodontalStatus && (
                      <p><strong>Periodontal Status:</strong> {targetExam.periodontalStatus}</p>
                    )}
                    {targetExam.occlusion && (
                      <p><strong>Occlusion:</strong> {targetExam.occlusion}</p>
                    )}
                    {targetExam.orthodonticFindings && targetExam.orthodonticFindings.length > 0 && (
                      <p><strong>Orthodontic Findings:</strong> {targetExam.orthodonticFindings.join(", ")}</p>
                    )}
                    {targetExam.diagnosis && targetExam.diagnosis.length > 0 && (
                      <p><strong>Diagnosis:</strong> {targetExam.diagnosis.join(", ")}</p>
                    )}
                    {targetExam.recallPeriod && targetExam.recallPeriod !== "Not Specified" && (
                      <p><strong>Recall Period:</strong> {targetExam.recallPeriod}</p>
                    )}
                    {targetExam.clinicalNotes && (
                      <p><strong>Clinical Notes:</strong> {targetExam.clinicalNotes}</p>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Diagnostic Reports & Scans */}
              {printConfig.investigations && targetReports.length > 0 && (
                <div className="rounded-xl border border-border/60 p-3.5 space-y-2">
                  <h3 className="font-bold text-xs text-primary uppercase border-b border-border/40 pb-1 flex items-center gap-1.5">
                    <FolderArchive className="size-3.5" />
                    Diagnostic Investigations & Scans
                  </h3>
                  <div className="space-y-3">
                    {targetReports.map((rep, i) => (
                      <div key={i} className="text-xs space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Report Type: {rep.reportType}</span>
                          <span className="text-muted-foreground">{rep.date}</span>
                        </div>
                        {rep.notes && <p className="text-muted-foreground">{rep.notes}</p>}
                        {rep.fileUrls && rep.fileUrls.length > 0 && (
                          <div className="grid grid-cols-4 gap-2 pt-1">
                            {rep.fileUrls.map((url, imgIdx) => (
                              <img
                                key={imgIdx}
                                src={url}
                                alt="Diagnostic scan"
                                className="h-20 w-full object-cover rounded border border-border/60"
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
                <div className="rounded-xl border border-border/60 p-3.5 space-y-2">
                  <h3 className="font-bold text-xs text-primary uppercase border-b border-border/40 pb-1 flex items-center gap-1.5">
                    <FileText className="size-3.5" />
                    Prescriptions (Rx)
                  </h3>
                  {targetPrescriptions.map((pres, i) => {
                    const items = pres.items || (pres as any).medicines || [];
                    return (
                      <div key={i} className="space-y-1.5">
                        <p className="font-bold text-[11px] text-muted-foreground">Issued on: {pres.date}</p>
                        <table className="w-full text-left border border-border/40 text-xs">
                          <thead className="bg-muted/40 text-[10px] uppercase font-bold text-muted-foreground">
                            <tr>
                              <th className="p-1.5">#</th>
                              <th className="p-1.5">Medicine</th>
                              <th className="p-1.5">Frequency</th>
                              <th className="p-1.5">Instructions</th>
                              <th className="p-1.5">Duration</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y border-border/40">
                            {items.map((it: any, idx: number) => (
                              <tr key={idx}>
                                <td className="p-1.5 font-mono">{idx + 1}</td>
                                <td className="p-1.5 font-semibold">
                                  {it.medicineName || it.name} {it.dosage ? `(${it.dosage})` : ""}
                                </td>
                                <td className="p-1.5 font-mono">{it.frequency}</td>
                                <td className="p-1.5">{it.instructions || it.timing || "—"}</td>
                                <td className="p-1.5">{it.duration}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 5. Treatment Plan & Procedures */}
              {printConfig.treatmentPlan && targetPlans.length > 0 && (
                <div className="rounded-xl border border-border/60 p-3.5 space-y-2">
                  <h3 className="font-bold text-xs text-primary uppercase border-b border-border/40 pb-1 flex items-center gap-1.5">
                    <FlaskConical className="size-3.5" />
                    Treatment Plan & Procedures
                  </h3>
                  {targetPlans.map((tp, i) => {
                    const procs = tp.procedures || tp.items || [];
                    return (
                      <div key={i} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>Plan Date: {tp.date}</span>
                          <span className="font-mono text-emerald-600 font-bold">
                            Final Cost: ₹{tp.finalTreatmentCost ?? tp.netTotal ?? tp.totalAmount ?? 0}
                          </span>
                        </div>
                        <table className="w-full text-left border border-border/40 text-xs">
                          <thead className="bg-muted/40 text-[10px] uppercase font-bold text-muted-foreground">
                            <tr>
                              <th className="p-1.5 w-12">#</th>
                              <th className="p-1.5 w-20">Tooth No.</th>
                              <th className="p-1.5">Procedure</th>
                              <th className="p-1.5 text-right w-24">Cost</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/40">
                            {procs.map((p: any, pIdx: number) => (
                              <tr key={pIdx}>
                                <td className="p-1.5 font-mono">{pIdx + 1}</td>
                                <td className="p-1.5 font-mono">
                                  {p.toothNo || p.tooth ? `#${p.toothNo || p.tooth}` : "—"}
                                </td>
                                <td className="p-1.5">{p.procedure || p.procedureName}</td>
                                <td className="p-1.5 font-mono text-right">₹{p.cost}</td>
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
                <div className="rounded-xl border border-border/60 p-3.5 space-y-2">
                  <h3 className="font-bold text-xs text-primary uppercase border-b border-border/40 pb-1 flex items-center gap-1.5">
                    <CheckSquare className="size-3.5" />
                    Workdone Clinical Log
                  </h3>
                  <table className="w-full text-left border border-border/40 text-xs">
                    <thead className="bg-muted/40 text-[10px] uppercase font-bold text-muted-foreground">
                      <tr>
                        <th className="p-1.5 w-24">Date</th>
                        <th className="p-1.5">Procedures Performed</th>
                        <th className="p-1.5 w-28">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {targetWorkdone.map((w, i) => (
                        <tr key={i}>
                          <td className="p-1.5 font-mono">{w.date}</td>
                          <td className="p-1.5">{w.procedureDone}</td>
                          <td className="p-1.5 font-bold">{w.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 7. Billing & Receipts */}
              {printConfig.billing && (
                <div className="rounded-xl border border-border/60 p-3.5 space-y-2.5">
                  <h3 className="font-bold text-xs text-primary uppercase border-b border-border/40 pb-1 flex items-center gap-1.5">
                    <Receipt className="size-3.5" />
                    Billing & Receipts Ledger
                  </h3>

                  {targetBills.length > 0 ? (
                    targetBills.map((b, i) => {
                      const billTot = b.totalAmount || (b as any).total_amount || 0;
                      const billPaid = b.paidAmount || (b as any).paid_amount || 0;
                      const billBal = b.balanceDue ?? (b as any).outstanding_balance ?? (b as any).outstandingBalance ?? 0;
                      return (
                        <div key={i} className="text-xs space-y-1">
                          <div className="flex justify-between font-semibold">
                            <span>Invoice #{b.billNo || (b as any).bill_no}</span>
                            <span className="font-mono">{b.date}</span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 py-1.5 text-[11px] border-t border-border/40">
                            <p>Total Bill: <strong className="font-mono">₹{billTot}</strong></p>
                            <p>Amount Paid: <strong className="font-mono text-emerald-600">₹{billPaid}</strong></p>
                            <p>Balance Due: <strong className="font-mono text-destructive">₹{billBal}</strong></p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="grid grid-cols-3 gap-2 py-1.5 text-[11px] border-b border-border/40">
                      <p>Total Charges: <strong className="font-mono">₹{viewingPatient.totalCharges || 0}</strong></p>
                      <p>Amount Paid: <strong className="font-mono text-emerald-600">₹{viewingPatient.totalPaid || 0}</strong></p>
                      <p>Balance Due: <strong className="font-mono text-destructive">₹{viewingPatient.outstandingBalance || 0}</strong></p>
                    </div>
                  )}

                  {/* All Accumulated Receipts Table */}
                  {targetReceipts.length > 0 && (
                    <div className="pt-2">
                      <span className="font-bold text-[11px] block mb-1">
                        All Payment Receipts & Deposits ({targetReceipts.length}):
                      </span>
                      <div className="rounded border border-border/60 overflow-hidden text-[10px]">
                        <table className="w-full text-left">
                          <thead className="bg-muted/40 text-muted-foreground uppercase">
                            <tr>
                              <th className="p-1.5">Receipt No</th>
                              <th className="p-1.5">Date</th>
                              <th className="p-1.5">Mode</th>
                              <th className="p-1.5 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/60">
                            {targetReceipts.map((rec, i) => (
                              <tr key={i} className="hover:bg-muted/10">
                                <td className="p-1.5 font-mono font-bold text-foreground">{rec.receiptNo || rec.receipt_no}</td>
                                <td className="p-1.5 font-mono text-foreground">{rec.date}</td>
                                <td className="p-1.5 text-foreground">{rec.modeOfPayment || rec.mode_of_payment || rec.paymentMode || "Cash"}</td>
                                <td className="p-1.5 font-mono text-right font-bold text-foreground">
                                  ₹{rec.amount}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Clean Signature Line */}
              <div className="pt-6 flex justify-between items-end text-xs">
                <p className="text-[10px] text-muted-foreground">Generated from Dr. Ghule Dental Care System</p>
                <div className="text-right">
                  <p className="border-t border-border pt-1 font-bold">Doctor's Signature</p>
                  <p className="text-[10px] text-muted-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions (Hidden in Print) */}
            <div className="print:hidden flex justify-between items-center pt-2 border-t border-border">
              <button
                type="button"
                disabled={isSharingPdf}
                onClick={() => handleSharePatientPDF(viewingPatient)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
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
                  type="button"
                  onClick={() => setViewingPatient(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print Selected Sections
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Patient Modal (Dynamic Master Password Check) */}
      {deletePatientId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a patient dossier is restricted to the clinic owner. Please enter password:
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
                onClick={() => setDeletePatientId(null)}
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
    </div>
  );
}