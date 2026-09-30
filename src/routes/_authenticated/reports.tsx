import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  FolderArchive,
  Upload,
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
  FileText,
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
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated/reports")({
  component: ReportsPage,
});

const ADMIN_PASSWORD_KEY = "clinic_admin_password";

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

  // Owner Delete Password protection
  const [deleteReportId, setDeleteReportId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  // Active locked-in patient
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  // Upload Form fields
  const [reportType, setReportType] = useState<"IOPA" | "OPG" | "CBCT" | "Blood Report" | "Other">("IOPA");
  const [reportNotes, setReportNotes] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; url: string; type: string }[]>([]);

  // Fetch live patients and reports from Supabase cloud on mount
  useEffect(() => {
    async function fetchData() {
      try {
        const [cloudPts, cloudReps] = await Promise.all([
          syncPatientsFromCloud(),
          syncReportsFromCloud(),
        ]);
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

  // Keep patient locked in & listen for auto-open event from Registration or Clinical Examination
  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_report");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_report");
        setEditingReportId(null);
        setReportType("IOPA");
        setReportNotes("");
        setUploadedFiles([]);
        setIsUploadModalOpen(true);
      }
    };

    handleTrigger();
    window.addEventListener("clinic_trigger_report_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_report_modal", handleTrigger);
  }, []);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  // Open modal for uploading
  const openNewUpload = () => {
    const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId;
    if (lockedId) setSelectedPatientId(lockedId);
    setEditingReportId(null);
    setReportType("IOPA");
    setReportNotes("");
    setUploadedFiles([]);
    setIsUploadModalOpen(true);
  };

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

  // Deletion logic with dynamic master password
  const handleConfirmDelete = async () => {
    const storedPassword = localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
    if (adminPassword !== storedPassword) {
      setPasswordError(true);
      return;
    }
    if (deleteReportId) {
      await deleteReportFromCloud(deleteReportId);
      const updatedList = await syncReportsFromCloud();
      setReports(updatedList);
      setDeleteReportId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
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
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <FolderArchive className="size-5 text-primary" />
            Patient Diagnostic Reports & Imaging
          </h1>
          <p className="text-xs text-muted-foreground">
            IOPA, OPG, CBCT scans, Blood Reports, and investigation attachments ledger.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted transition cursor-pointer"
          >
            Skip to Prescriptions →
          </button>
          <button
            onClick={openNewUpload}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
          >
            <Upload className="size-4" />
            + Upload Patient Report
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search reports by Patient Name, Registration ID, Report Type, or Date..."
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

      {/* Patient Reports Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Report Type</th>
                <th className="px-4 py-3">Files</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing reports from cloud...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No diagnostic reports uploaded yet. Click &quot;+ Upload Patient Report&quot; to attach one.
                  </td>
                </tr>
              ) : (
                filteredReports.map((rep) => {
                  const pat = patients.find((p) => String(p.id) === String(rep.patientId)) || patients[0];
                  return (
                    <tr key={rep.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{rep.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{pat?.registrationId || rep.registrationId || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || rep.patientName || "Dr. Ghule Patient"}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                          {rep.reportType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground font-mono">
                        {rep.fileUrls?.length || 0} file(s)
                      </td>
                      <td className="px-4 py-3 text-foreground line-clamp-1">{rep.notes || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* 1. View: Blue */}
                          <button
                            type="button"
                            onClick={() => setViewingReport(rep)}
                            title="View Report & Images"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

                          {/* 2. Edit: Amber */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReportId(rep.id);
                              setSelectedPatientId(rep.patientId);
                              setReportType(rep.reportType as any);
                              setReportNotes(rep.notes || "");
                              setUploadedFiles(
                                (rep.fileUrls || []).map((u, i) => ({
                                  name: `Attachment_${i + 1}`,
                                  url: u,
                                  type: "image/jpeg",
                                }))
                              );
                              setIsUploadModalOpen(true);
                            }}
                            title="Edit Report"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

                          {/* 3. Print: Purple */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewingReport(rep);
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Report"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>

                          {/* 4. Share: Emerald */}
                          <button
                            type="button"
                            onClick={() => {
                              const patName = pat?.name || "Patient";
                              const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Diagnostic Investigation Report*\nPatient: ${patName} (${pat?.registrationId || ""})\nDate: ${rep.date}\nReport Type: ${rep.reportType}\nFiles Attached: ${rep.fileUrls?.length || 0}\nNotes: ${rep.notes || "—"}`;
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
                              setDeleteReportId(rep.id);
                              setAdminPassword("");
                              setPasswordError(false);
                            }}
                            title="Delete Report"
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

      {/* Upload Diagnostic Report Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Upload className="size-4 text-primary" />
                  Upload Patient Diagnostic Report
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Attach IOPA, OPG, CBCT scans or blood reports (Nothing mandatory to fill)
                </p>
              </div>
              <button onClick={() => setIsUploadModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Lock-in & Search Dropdown */}
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block font-bold text-foreground mb-1">
                  Patient Name (Locked In)
                </label>
                {activePatient ? (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-primary">{activePatient.name}</span>
                    <span className="font-mono text-muted-foreground text-xs">({activePatient.registrationId})</span>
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
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
                  }}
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

            {/* Report Type Selector */}
            <div>
              <label className="block font-semibold mb-1">Report Type</label>
              <div className="grid grid-cols-5 gap-1.5">
                {(["IOPA", "OPG", "CBCT", "Blood Report", "Other"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReportType(t)}
                    className={`rounded-lg py-2 text-center text-xs font-semibold border transition cursor-pointer ${
                      reportType === t
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* File Upload Area */}
            <div>
              <label className="block font-semibold mb-1">Attach Files (Multiple files supported)</label>
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border p-6 text-center hover:bg-muted/40 cursor-pointer transition">
                <Upload className="size-6 text-muted-foreground mb-2" />
                <span className="font-bold text-foreground">Click to upload investigation files</span>
                <span className="text-[11px] text-muted-foreground">Attach multiple X-rays, photos, or documents</span>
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
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {uploadedFiles.map((file, idx) => (
                    <div key={idx} className="relative rounded-lg border border-border overflow-hidden group">
                      {file.url.startsWith("data:image") ? (
                        <img src={file.url} alt={file.name} className="h-20 w-full object-cover" />
                      ) : (
                        <div className="h-20 w-full bg-muted flex flex-col items-center justify-center p-2 text-center">
                          <FileText className="size-6 text-muted-foreground mb-1" />
                          <span className="text-[9px] truncate w-full">{file.name}</span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setUploadedFiles(uploadedFiles.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 rounded-full bg-destructive text-destructive-foreground p-0.5 opacity-80 hover:opacity-100 cursor-pointer"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes Box */}
            <div>
              <label className="block font-semibold mb-1">Diagnostic Findings & Notes</label>
              <textarea
                rows={3}
                placeholder="Radiographic findings, bone levels, periapical radiolucency, blood count values..."
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                className="w-full rounded-xl border border-border bg-background p-2.5 outline-none focus:border-primary"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/clinical-records" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                ← Back to Exam
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveReport(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Report
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveReport(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  Save & Prescription →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Report Modal (Password Protected) */}
      {deleteReportId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a diagnostic report is restricted to the clinic owner. Please enter password:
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
            {passwordError && <p className="font-semibold text-destructive">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteReportId(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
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

      {/* View / Print Report Dossier */}
      {viewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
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

            <div className="rounded-xl border border-border/80 bg-background p-4 space-y-3">
              <div className="text-center border-b border-border/60 pb-2">
                <p className="font-bold text-sm text-foreground">Dr. Ghule Dental Care & Root Canal Centre</p>
                <p className="text-[10px] text-muted-foreground">
                  1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai
                </p>
              </div>

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingReport.patientId)) || patients[0];
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px]">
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

              <div className="space-y-2">
                <p><strong>Notes:</strong> {viewingReport.notes || "No notes recorded."}</p>
                {viewingReport.fileUrls && viewingReport.fileUrls.length > 0 && (
                  <div>
                    <strong className="block mb-2">Attached Scans / Files:</strong>
                    <div className="grid grid-cols-2 gap-2">
                      {viewingReport.fileUrls.map((url, i) => (
                        <img
                          key={i}
                          src={url}
                          alt="Diagnostic scan"
                          className="rounded-lg border border-border max-h-48 w-full object-contain bg-black/5"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingReport(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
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