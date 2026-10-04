import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  FolderArchive,
  Upload,
  Search,
  Printer,
  X,
  ArrowLeft,
  Save,
  FileText,
  Sparkles,
  ArrowRight,
  Eye,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  PatientReport,
  syncPatientsFromCloud,
  syncReportsFromCloud,
  upsertReportToCloud,
  deleteReportFromCloud,
  getSameDayRecordId,
} from "@/lib/clinicStore";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";

export const Route = createFileRoute("/_authenticated/reports")({
  component: ReportsPage,
});

// Self-contained same-day encounter resolver fallback
function getSameDayReportIdFallback(reports: PatientReport[], patientId: string): string | null {
  if (!patientId) return null;
  const todayStr = new Date().toLocaleDateString("en-IN");
  const existing = reports.find(
    (r) => String(r.patientId) === String(patientId) && r.date === todayStr
  );
  return existing ? existing.id : null;
}

export function ReportsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [reports, setReports] = useState<PatientReport[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal controls
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [viewingReport, setViewingReport] = useState<PatientReport | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Active locked-in patient
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  // Upload Form fields
  const [reportType, setReportType] = useState<"IOPA" | "OPG" | "CBCT" | "Blood Report" | "Other">("IOPA");
  const [reportNotes, setReportNotes] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; url: string; type: string }[]>([]);

  // Load existing report data into form state for continuing work
  const loadExistingReportIntoForm = (rep: PatientReport) => {
    setEditingReportId(rep.id);
    setSelectedPatientId(rep.patientId);
    setActivePatientId(rep.patientId);
    setReportType(rep.reportType as any);
    setReportNotes(rep.notes || "");
    setUploadedFiles(
      (rep.fileUrls || []).map((u, i) => ({
        name: `Attachment_${i + 1}`,
        url: u,
        type: u.startsWith("data:application/pdf") ? "application/pdf" : "image/jpeg",
      }))
    );
    setIsUploadModalOpen(true);
  };

  // Open modal for uploading with same-day encounter grouping
  const openNewUpload = (patIdToUse?: string, currentReports = reports) => {
    const lockedId = patIdToUse || localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
    setSelectedPatientId(lockedId);
    if (lockedId) setActivePatientId(lockedId);

    if (lockedId) {
      const existingTodayId = (typeof getSameDayRecordId === "function")
        ? getSameDayRecordId(currentReports, lockedId)
        : getSameDayReportIdFallback(currentReports, lockedId);

      if (existingTodayId) {
        const existingRep = currentReports.find((r) => r.id === existingTodayId);
        if (existingRep) {
          loadExistingReportIntoForm(existingRep);
          return;
        }
      }
    }

    // New encounter on a new date: start clean to preserve past history
    setEditingReportId(null);
    setReportType("IOPA");
    setReportNotes("");
    setUploadedFiles([]);
    setIsUploadModalOpen(true);
  };

  // Fetch live patients and reports with fault-tolerant handlers
  useEffect(() => {
    async function fetchData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        const cloudReps = await syncReportsFromCloud().catch(() => []);
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        setReports(cloudReps || []);
      } catch (e) {
        console.error("Failed to sync reports data:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // Listen for auto-open event from Registration or Clinical Examination
  useEffect(() => {
    if (!loading) {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_report");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_report");
        openNewUpload(lockedId || "", reports);
      }
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      openNewUpload(lockedId || "", reports);
    };

    window.addEventListener("clinic_trigger_report_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_report_modal", handleTrigger);
  }, [reports]);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  // Handle local file uploads (converts to base64 data URLs for offline persistence)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setUploadedFiles((prev) => [
            ...prev,
            {
              name: file.name,
              url: event.target!.result as string,
              type: file.type,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Save report & proceed to prescriptions
  const handleSaveReport = async (proceedToPrescription: boolean = false) => {
    const patId = selectedPatientId || (patients.length > 0 ? patients[0].id : "");
    const pat = patients.find((p) => String(p.id) === String(patId));

    if (patId) {
      const reportId = editingReportId || `rep_${Date.now()}`;
      const newReport: PatientReport = {
        id: reportId,
        patientId: patId,
        patientName: pat?.name || "",
        registrationId: pat?.registrationId || "",
        date: new Date().toLocaleDateString("en-IN"),
        reportType,
        notes: reportNotes,
        fileUrls: uploadedFiles.map((f) => f.url),
      };

      await upsertReportToCloud(newReport);
      const updatedList = await syncReportsFromCloud();
      setReports(updatedList);

      setActivePatientId(patId);
      localStorage.setItem("clinic_active_patient_id", patId);
    }

    setIsUploadModalOpen(false);

    if (proceedToPrescription) {
      localStorage.setItem("clinic_auto_open_prescription", "true");
      navigate({ to: "/prescriptions" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_trigger_prescription_modal"));
      }, 50);
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    await deleteReportFromCloud(reportId);
    const updatedList = await syncReportsFromCloud();
    setReports(updatedList);
  };

  // Search filter
  const filteredReports = reports.filter((r) => {
    const pat = patients.find((p) => String(p.id) === String(r.patientId)) || patients[0];
    const term = searchTerm.toLowerCase();
    return (
      (pat?.name || "").toLowerCase().includes(term) ||
      (pat?.registrationId || "").toLowerCase().includes(term) ||
      (r.reportType || "").toLowerCase().includes(term) ||
      (r.date || "").includes(term) ||
      (r.notes && r.notes.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <FolderArchive className="size-3 text-blue-600" />
            Diagnostic Radiographs & Laboratory Investigations
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Patient Diagnostic Reports & Imaging</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            IOPA, OPG, CBCT scans, Blood Reports, and investigation attachments ledger with cloud synchronization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Skip straight to Prescription */}
          <button
            type="button"
            onClick={() => {
              if (activePatient) {
                setActivePatientId(activePatient.id);
                localStorage.setItem("clinic_active_patient_id", activePatient.id);
              }
              localStorage.setItem("clinic_auto_open_prescription", "true");
              navigate({ to: "/prescriptions" });
              setTimeout(() => {
                window.dispatchEvent(new Event("clinic_trigger_prescription_modal"));
              }, 50);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-2xs transition-all cursor-pointer"
          >
            <span>Skip to Prescriptions</span>
            <ArrowRight className="size-3.5 text-slate-400" />
          </button>

          <button
            onClick={() => openNewUpload()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Upload className="size-3.5" />
            <span>+ Upload Patient Report</span>
          </button>
        </div>
      </div>

      {/* 2. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search reports by Patient Name, Registration ID, Report Type, or Date..."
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

      {/* 3. PATIENT REPORTS LEDGER TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3.5 w-24">Date</th>
                <th className="px-4 py-3.5 w-32">Reg ID</th>
                <th className="px-5 py-3.5">Patient Details</th>
                <th className="px-4 py-3.5 w-32">Report Type</th>
                <th className="px-4 py-3.5 w-28">Files</th>
                <th className="px-4 py-3.5">Diagnostic Notes</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    Syncing reports from cloud...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No diagnostic reports uploaded yet. Click &quot;+ Upload Patient Report&quot; to attach one.
                  </td>
                </tr>
              ) : (
                filteredReports.map((rep) => {
                  const pat = patients.find((p) => String(p.id) === String(rep.patientId)) || patients[0];
                  return (
                    <tr key={rep.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">{rep.date}</td>
                      <td className="px-4 py-3.5 font-mono font-bold text-blue-700">
                        <span className="bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                          {pat?.registrationId || rep.registrationId || "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100/70 text-blue-700 font-bold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                            {(pat?.name || rep.patientName || "P").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{pat?.name || rep.patientName || "Dr. Ghule Patient"}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-lg bg-indigo-50 border border-indigo-100 px-2.5 py-1 text-[10px] font-extrabold text-indigo-700">
                          {rep.reportType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">
                        <span className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 text-[11px]">
                          {rep.fileUrls?.length || 0} file(s)
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-800 font-medium max-w-xs truncate" title={rep.notes || "—"}>
                        {rep.notes || "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => setViewingReport(rep)}
                          onEdit={() => loadExistingReportIntoForm(rep)}
                          onPrint={() => {
                            setViewingReport(rep);
                            setTimeout(() => window.print(), 200);
                          }}
                          onShare={() => {
                            const patName = pat?.name || "Patient";
                            const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Diagnostic Investigation Report*\nPatient: ${patName} (${pat?.registrationId || ""})\nDate: ${rep.date}\nReport Type: ${rep.reportType}\nFiles Attached: ${rep.fileUrls?.length || 0}\nNotes: ${rep.notes || "—"}`;
                            const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
                            window.open(waUrl, "_blank", "noopener,noreferrer");
                          }}
                          onDelete={() => handleDeleteReport(rep.id)}
                          viewTitle="View Report & Images"
                          editTitle="Edit Report"
                          printTitle="Print Report"
                          deleteTitle="Delete Report"
                          deleteDescription={`Deleting diagnostic report (${rep.reportType}) for ${pat?.name || "Patient"} is restricted to the clinic owner. Please enter administrator password:`}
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

      {/* 4. UPLOAD / EDIT DIAGNOSTIC REPORT MODAL */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-5 text-xs font-sans">
            {/* Modal Top Header */}
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Upload className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-foreground">
                    {editingReportId ? "Edit Patient Diagnostic Report" : "Upload Patient Diagnostic Report"}
                  </h2>
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Dr. Ghule Dental Care & Root Canal Centre · Attach IOPA, OPG, CBCT scans or blood reports
                  </p>
                </div>
              </div>
              <button onClick={() => setIsUploadModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer p-1 rounded-lg hover:bg-slate-100">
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

              <div className="w-full sm:w-64">
                <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                  Change Patient
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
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

            {/* Report Type Selector */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                Select Report Type
              </label>
              <div className="grid grid-cols-5 gap-2">
                {(["IOPA", "OPG", "CBCT", "Blood Report", "Other"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReportType(t)}
                    className={`rounded-xl py-2 text-center text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
                      reportType === t
                        ? "bg-blue-600 text-white border-blue-700 shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white hover:border-slate-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* File Upload Area */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                Attach Diagnostic Files (Multiple supported)
              </label>
              <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-6 text-center hover:bg-blue-50/40 hover:border-blue-400 cursor-pointer transition-all">
                <Upload className="size-6 text-blue-600 mb-2" />
                <span className="font-bold text-slate-800 text-xs">Click to browse or drag and drop investigation files</span>
                <span className="text-[11px] text-slate-500 font-medium mt-0.5">Attach multiple digital X-rays, RVG scans, photos, or PDF lab reports</span>
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              {/* Uploaded Files Previews */}
              {uploadedFiles.length > 0 && (
                <div className="mt-3 grid grid-cols-4 gap-2.5">
                  {uploadedFiles.map((file, idx) => (
                    <div key={idx} className="relative rounded-xl border border-slate-200 overflow-hidden group shadow-2xs bg-white">
                      {file.url.startsWith("data:image") ? (
                        <img src={file.url} alt={file.name} className="h-20 w-full object-cover" />
                      ) : (
                        <div className="h-20 w-full bg-slate-50 flex flex-col items-center justify-center p-2 text-center">
                          <FileText className="size-6 text-blue-600 mb-1" />
                          <span className="text-[10px] font-bold text-slate-700 truncate w-full">{file.name}</span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setUploadedFiles(uploadedFiles.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 rounded-full bg-rose-600 text-white p-1 shadow-md hover:bg-rose-700 cursor-pointer transition-colors"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes Box */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                Diagnostic Findings & Radiographic Notes
              </label>
              <textarea
                rows={3}
                placeholder="Radiographic findings, bone levels, periapical radiolucency, blood count values..."
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 outline-none focus:border-blue-600 font-medium text-slate-900 shadow-2xs resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/clinical-records" });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Clinical Exam
              </button>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveReport(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs"
                >
                  <Save className="size-3.5" />
                  Save Report
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveReport(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
                >
                  Save & Prescription →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. VIEW / PRINT REPORT DOSSIER MODAL */}
      {viewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FolderArchive className="size-4 text-primary" />
                Diagnostic Report Details
              </h3>
              <button onClick={() => setViewingReport(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-border/80 bg-background p-5 space-y-4 shadow-xs">
              <div className="text-center border-b border-border/60 pb-3">
                <p className="font-extrabold text-base text-foreground">Dr. Ghule Dental Care & Root Canal Centre</p>
                <p className="text-[10px] text-muted-foreground">
                  1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai
                </p>
              </div>

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingReport.patientId)) || patients[0];
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || "Dr. Ghule Patient"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || "2026-09-0001"}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Date:</span> {viewingReport.date}</p>
                      <p><span className="text-muted-foreground">Type:</span> <strong>{viewingReport.reportType}</strong></p>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-3">
                <p><strong>Findings / Notes:</strong> {viewingReport.notes || "No notes recorded."}</p>
                {viewingReport.fileUrls && viewingReport.fileUrls.length > 0 && (
                  <div>
                    <strong className="block mb-2">Attached Scans / Files:</strong>
                    <div className="grid grid-cols-2 gap-2.5">
                      {viewingReport.fileUrls.map((url, i) => (
                        <img
                          key={i}
                          src={url}
                          alt="Diagnostic scan"
                          className="rounded-xl border border-slate-200 max-h-48 w-full object-contain bg-slate-50 p-1 shadow-2xs"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setViewingReport(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}