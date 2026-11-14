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
  Image as ImageIcon,
  Clock,
  FolderOpen,
  Phone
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
  // Phase 3 Episode Imports
  EpisodeRecord,
  getActiveEpisodeId,
  setActiveEpisodeId,
  syncEpisodesFromCloud,
  findPatientMatch,
  uploadClinicAssetToStorage,
} from "@/lib/clinicStore";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { IopaInterpretationWidget, CompleteIopaFindings } from "@/components/IopaInterpretationWidget";
import { BloodReportWidget } from "@/components/BloodReportWidget";
import { OpgInterpretationWidget } from "@/components/OpgInterpretationWidget";
import { CbctInterpretationWidget } from "@/components/CbctInterpretationWidget";
import { RvgAutoBridge } from "@/components/RvgAutoBridge";
import { extractImplantPrereqsFromReportsAndExam } from "@/lib/clinicalDecisionRules";



export const Route = createFileRoute("/_authenticated/reports")({
  component: ReportsPage,
});

// Self-contained same-day encounter resolver fallback (Local Timezone Safe)
function getSameDayReportIdFallback(reports: PatientReport[], patientId: string): string | null {
  if (!patientId) return null;
  const d = new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const existing = reports.find(
    (r) => String(r.patientId) === String(patientId) && r.date === todayStr
  );
  return existing ? existing.id : null;
}

export function ReportsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [reports, setReports] = useState<PatientReport[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]); // Phase 3
  const [loading, setLoading] = useState(true);

  // Modal controls
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [viewingReport, setViewingReport] = useState<PatientReport | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);
  const [universalWaPatient, setUniversalWaPatient] = useState<Patient | null>(null);

  // Active locked-in patient with SSR safety
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
    } catch {
      return "";
    }
  });

  // Phase 3 Episode State
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return getActiveEpisodeId();
  });

  // Upload Form fields - Independent notes per report type
  const [reportType, setReportType] = useState<"IOPA" | "OPG" | "CBCT" | "Blood Report" | "Other">("IOPA");
  const [reportNotesByType, setReportNotesByType] = useState<Record<string, string>>({
    IOPA: "",
    OPG: "",
    CBCT: "",
    "Blood Report": "",
    Other: "",
  });
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; url: string; type: string }[]>([]);

  // Load existing report data into form state for continuing work
  const loadExistingReportIntoForm = (rep: PatientReport) => {
    setEditingReportId(rep.id);
    setSelectedPatientId(rep.patientId);
    setActivePatientId(rep.patientId);

    // Episode Context Sync
    setCurrentEpisodeId(rep.episodeId || null);
    setActiveEpisodeId(rep.episodeId || null);

    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", rep.patientId);
    }
    const currentType = (rep.reportType as any) || "IOPA";
    setReportType(currentType);

    // Parse multi-type structured notes if available
    const initialNotes: Record<string, string> = {
      IOPA: "",
      OPG: "",
      CBCT: "",
      "Blood Report": "",
      Other: "",
    };

    if (rep.notes) {
      const cleanedRaw = rep.notes.replace(/\[?IOPA_Draft\]?:?\s*/gi, "").trim();
      const parts = cleanedRaw.split(/\n(?=\[(?:IOPA|OPG|CBCT|Blood Report|Other)\]:)/);
      let matchedAnyTag = false;
      parts.forEach((p) => {
        const match = p.match(/^\[(IOPA|OPG|CBCT|Blood Report|Other)\]:\s*([\s\S]*)$/);
        if (match && initialNotes[match[1]] !== undefined) {
          matchedAnyTag = true;
          initialNotes[match[1]] = match[2].replace(/\[?IOPA_Draft\]?:?\s*/gi, "").trim();
        }
      });
      if (!matchedAnyTag) {
        initialNotes[currentType] = cleanedRaw.replace(/^\[.*?\]:\s*/, "").trim();
      }
    }
    setReportNotesByType(initialNotes);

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
    let lockedId = patIdToUse;
    if (!lockedId && typeof window !== "undefined") {
      lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
    }
    const safeId = lockedId || "";
    setSelectedPatientId(safeId);

    if (safeId) {
      setActivePatientId(safeId);
      if (typeof window !== "undefined") {
        localStorage.setItem("clinic_active_patient_id", safeId);
      }

      // Auto-fetch active episode
      const safeEps = Array.isArray(episodes) ? episodes : [];
      const patEps = safeEps.filter(e => String(e.patientId) === String(safeId));
      const activeEp = patEps.find(e => e.status === "Active") ||
        (patEps.length > 0 ? [...patEps].sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0] : undefined);

      if (activeEp) {
        setCurrentEpisodeId(activeEp.id);
        setActiveEpisodeId(activeEp.id);
      } else {
        setCurrentEpisodeId(null);
        setActiveEpisodeId(null);
      }
    }

    if (safeId) {
      const existingTodayId = (typeof getSameDayRecordId === "function")
        ? getSameDayRecordId(currentReports, safeId)
        : getSameDayReportIdFallback(currentReports, safeId);

      if (existingTodayId) {
        const existingRep = currentReports.find((r) => r.id === existingTodayId);
        if (existingRep) {
          loadExistingReportIntoForm(existingRep);
          return;
        }
      }
    }

    // New encounter: start clean
    setEditingReportId(null);
    setReportType("IOPA");
    setReportNotesByType({
      IOPA: "",
      OPG: "",
      CBCT: "",
      "Blood Report": "",
      Other: "",
    });
    setUploadedFiles([]);
    setIsUploadModalOpen(true);
  };

  // Fetch live patients and reports
  useEffect(() => {
    async function fetchData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        const cloudReps = await syncReportsFromCloud().catch(() => []);
        const cloudEps = await syncEpisodesFromCloud().catch(() => []); // Fetch Episodes

        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        setReports(cloudReps || []);
        setEpisodes(Array.isArray(cloudEps) ? cloudEps : []);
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
    if (!loading && typeof window !== "undefined") {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
        setCurrentEpisodeId(getActiveEpisodeId());
      }
      // Check for auto-open trigger or direct edit request from Patient Dossier
      const autoOpen = localStorage.getItem("clinic_auto_open_report");
      const directEditId = localStorage.getItem("clinic_direct_edit_report_id");

      if (directEditId) {
        localStorage.removeItem("clinic_direct_edit_report_id");
        const matchRep = reports.find((r) => String(r.id) === String(directEditId));
        if (matchRep) {
          loadExistingReportIntoForm(matchRep);
        } else {
          openNewUpload(lockedId || "", reports);
        }
      } else if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_report");
        openNewUpload(lockedId || "", reports);
      }
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      let lockedId = "";
      if (typeof window !== "undefined") {
        lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      }
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      setCurrentEpisodeId(getActiveEpisodeId());
      openNewUpload(lockedId || "", reports);
    };

    const handlePatientChange = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
      }
      setCurrentEpisodeId(getActiveEpisodeId());
    };

    window.addEventListener("clinic_trigger_report_modal", handleTrigger);
    window.addEventListener("clinic_active_patient_changed", handlePatientChange);
    return () => {
      window.removeEventListener("clinic_trigger_report_modal", handleTrigger);
      window.removeEventListener("clinic_active_patient_changed", handlePatientChange);
    };
  }, [reports]);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  // Handle local file uploads with safe compression to protect LocalStorage quota
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const rawResult = event.target?.result as string;
        if (!rawResult) return;

        // जर फाईल इमेज असेल तर तिला सुरक्षित आकारात कॉम्प्रेस करणे
        if (file.type.startsWith("image/")) {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            let { width, height } = img;
            const maxDimension = 1200; // क्लिनिकल तपशील न गमावता योग्य साईझ

            if (width > maxDimension || height > maxDimension) {
              if (width > height) {
                height = Math.round((height * maxDimension) / width);
                width = maxDimension;
              } else {
                width = Math.round((width * maxDimension) / height);
                height = maxDimension;
              }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              // जेपीजी कॉम्प्रेस करून साईझ ९०% ने कमी करणे
              const optimizedDataUrl = canvas.toDataURL("image/jpeg", 0.75);
              setUploadedFiles((prev) => [
                ...prev,
                {
                  name: file.name,
                  url: optimizedDataUrl,
                  type: "image/jpeg",
                },
              ]);
            }
          };
          img.src = rawResult;
        } else {
          // पीडीएफ फाईल असल्यास थेट जोडणे
          setUploadedFiles((prev) => [
            ...prev,
            {
              name: file.name,
              url: rawResult,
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
    const safePts = Array.isArray(patients) ? patients : [];
    const patId = selectedPatientId || (safePts.length > 0 ? safePts[0]?.id : "") || "";
    const pat = safePts.find((p) => String(p.id) === String(patId));
    if (!patId) {
      alert("Please select a registered patient.");
      return;
    }

    // जर IOPA मध्ये थेट पॅनेलवरून ऑप्शन्स निवडले असतील पण '+ Add Tooth Row' दाबायचे राहिले असेल, तर ते आपोआप जोडणे
    let currentIopaNotes = reportNotesByType.IOPA || "";
    if (reportType === "IOPA" && reportNotesByType.IOPA_Draft && reportNotesByType.IOPA_Draft.trim()) {
      const activeTooth = (reportNotesByType.IOPA_ActiveTooth || "").trim();
      const draftNote = reportNotesByType.IOPA_Draft.trim();
      const autoRow = activeTooth ? `[Tooth #${activeTooth}]: ${draftNote}` : `[General IOPA]: ${draftNote}`;
      if (!currentIopaNotes.includes(draftNote)) {
        currentIopaNotes = currentIopaNotes ? `${currentIopaNotes}\n${autoRow}` : autoRow;
      }
    }

    const compiledDict = { ...reportNotesByType, IOPA: currentIopaNotes };

    const activeNotesCompiled = Object.entries(compiledDict)
      .filter(([type, txt]) => {
        if (type === "IOPA_Draft" || type === "IOPA_ActiveTooth" || type === "IOPA_Tooth") return false;
        return txt && txt.trim().length > 0;
      })
      .map(([type, txt]) => {
        const cleanContent = txt.replace(/\[?IOPA_Draft\]?:?\s*/gi, "").trim();
        return `[${type}]: ${cleanContent}`;
      })
      .join("\n");

    if (uploadedFiles.length === 0 && activeNotesCompiled.trim() === "") {
      alert("कृपया किमान एक तपासणी निष्कर्ष (IOPA/OPG पॅनेल निवडा किंवा Other मध्ये टाईप करा) अथवा एक्स-रे/रिपोर्ट फाईल जोडा.");
      return;
    }

    setLoading(true);
    try {
      const finalFileUrls: string[] = [];
      for (const file of uploadedFiles) {
        if (file.url.startsWith("data:image") || file.url.startsWith("data:application/pdf")) {
          try {
            const res = await fetch(file.url);
            const blob = await res.blob();
            const publicUrl = await uploadClinicAssetToStorage(blob, "iopa");
            finalFileUrls.push(publicUrl || file.url);
          } catch {
            finalFileUrls.push(file.url);
          }
        } else {
          finalFileUrls.push(file.url);
        }
      }

      const reportId = editingReportId || `rep_${Date.now()}`;
      const dNow = new Date();
      const localTodayIso = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, "0")}-${String(dNow.getDate()).padStart(2, "0")}`;
      const existingRepObj = reports.find((r) => r.id === reportId);
      const safeDate = existingRepObj?.date || localTodayIso;

      const newReport: PatientReport = {
        id: reportId,
        episodeId: currentEpisodeId || undefined,
        patientId: patId,
        patientName: pat?.name || "Patient",
        registrationId: pat?.registrationId || "—",
        date: safeDate,
        reportType,
        notes: activeNotesCompiled.trim(),
        fileUrls: finalFileUrls,
      };

      await upsertReportToCloud(newReport);
      const updatedList = await syncReportsFromCloud();
      setReports(updatedList);

      // 🔗 REVERSE AUTO-SYNC: CBCT / OPG मधील बोन डेन्सिटी, सायनस व नर्व्ह सेफ्टी निष्कर्ष थेट रुग्णाच्या Clinical Record मधील Implant Pre-requisites मध्ये सिंक करणे
      if (activeNotesCompiled.includes("[CBCT]:") || activeNotesCompiled.includes("[OPG]:")) {
        try {
          const extracted = extractImplantPrereqsFromReportsAndExam({
            reportNotesText: activeNotesCompiled,
          });
          const labelMap: Record<string, string> = {
            ht_1: "Bone Quantity - Height & Ridge Width (CBCT)",
            ht_2: "Bone Quality - Misch Density (D1 / D2 / D3 / D4)",
            ht_3: "Vital Structures Safety Zone (IAN / Foramen / Sinus)",
            ht_4: "Skeletal Relationships - VDO & Ridge Morphology",
          };
          const syncedEntries = Object.entries(labelMap)
            .filter(([k]) => Boolean(extracted[k]))
            .map(([k, lbl]) => `${lbl}: ${extracted[k]}`);

          if (syncedEntries.length > 0) {
            const rawRecs = localStorage.getItem("clinic_clinical_records_data");
            if (rawRecs) {
              const recsList = JSON.parse(rawRecs);
              if (Array.isArray(recsList)) {
                const targetRecIdx = recsList.findIndex(
                  (r: any) =>
                    String(r.patientId) === String(patId) &&
                    (!currentEpisodeId || !r.episodeId || String(r.episodeId) === String(currentEpisodeId))
                );
                if (targetRecIdx >= 0) {
                  const targetRec = { ...recsList[targetRecIdx] };
                  let curNotes = targetRec.clinicalNotes || "";
                  const existingMatch = curNotes.match(/\[Implant Pre-requisites:\s*([^\]]+)\]/i);
                  let mergedPairs = [...syncedEntries];
                  if (existingMatch && existingMatch[1]) {
                    const oldPairs = existingMatch[1].split(";").map((s: string) => s.trim()).filter(Boolean);
                    oldPairs.forEach((op: string) => {
                      const opLbl = op.split(":")[0]?.trim().toLowerCase();
                      if (opLbl && !mergedPairs.some((mp) => mp.toLowerCase().startsWith(opLbl))) {
                        mergedPairs.push(op);
                      }
                    });
                    curNotes = curNotes.replace(/\[Implant Pre-requisites:\s*[^\]]+\]/i, `[Implant Pre-requisites: ${mergedPairs.join("; ")}]`);
                  } else {
                    const tagStr = `[Implant Pre-requisites: ${mergedPairs.join("; ")}]`;
                    curNotes = curNotes ? `${curNotes} | ${tagStr}` : tagStr;
                  }
                  targetRec.clinicalNotes = curNotes;
                  recsList[targetRecIdx] = targetRec;
                  localStorage.setItem("clinic_clinical_records_data", JSON.stringify(recsList));
                  window.dispatchEvent(new Event("clinic_clinical_records_changed"));
                }
              }
            }
          }
        } catch (syncErr) {
          console.warn("CBCT to Implant Pre-requisites auto-sync warning:", syncErr);
        }
      }

      setActivePatientId(patId);
      if (typeof window !== "undefined") {
        localStorage.setItem("clinic_active_patient_id", patId);
      }

      setIsUploadModalOpen(false);
      if (proceedToPrescription) {
        if (typeof window !== "undefined") {
          localStorage.setItem("clinic_active_patient_id", patId);
          if (currentEpisodeId) localStorage.setItem("clinic_active_episode_id", currentEpisodeId);
          localStorage.setItem("clinic_auto_open_prescription", "true");
        }
        navigate({ to: "/prescriptions" });
        setTimeout(() => {
          window.dispatchEvent(new Event("clinic_active_patient_changed"));
          window.dispatchEvent(new Event("clinic_trigger_prescription_modal"));
        }, 60);
      }
    } catch (err) {
      console.error("Save report error:", err);
      alert("रिपोर्ट सेव्ह करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    if (!confirm("Are you sure you want to delete this diagnostic report record?")) return;
    await deleteReportFromCloud(reportId);
    const updatedList = await syncReportsFromCloud();
    setReports(updatedList);
  };

  // Search filter: Strictly hide empty reports (Must have notes OR uploaded files)
  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();
  const filteredReports = reports.filter((r) => {
    const hasNotes = Boolean(r.notes && r.notes.trim().length > 0);
    const hasFiles = Boolean(r.fileUrls && r.fileUrls.length > 0);

    // रिकामे रिपोर्ट्स गाळणे
    if (!hasNotes && !hasFiles) {
      return false;
    }

    if (!safeSearchTerm) return true;
    const pat = findPatientMatch(patients, r.patientId);
    return (
      (pat?.name || r.patientName || "").toLowerCase().includes(safeSearchTerm) ||
      (pat?.registrationId || r.registrationId || "").toLowerCase().includes(safeSearchTerm) ||
      (r.reportType || "").toLowerCase().includes(safeSearchTerm) ||
      (r.date || "").includes(safeSearchTerm) ||
      (r.episodeId || "").toLowerCase().includes(safeSearchTerm) ||
      (r.notes && r.notes.toLowerCase().includes(safeSearchTerm))
    );
  });

  // Time Machine Read-Only Detection
  const activeEp = episodes.find(e => e.id === currentEpisodeId);
  const isHistoricalReadOnly = activeEp?.status === "Closed" || (editingReportId && !currentEpisodeId);

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* Hardware Integration: RVG/OPG Auto-Bridge */}
      <div className="mb-2">
        <RvgAutoBridge 
          patientId={activePatient?.id} 
          patientName={activePatient?.name} 
        />
      </div>
      {/* 1. TOP EXECUTIVE HEADER - SUBTITLE REMOVED */}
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
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (activePatient) {
                setActivePatientId(activePatient.id);
                if (typeof window !== "undefined") {
                  localStorage.setItem("clinic_active_patient_id", activePatient.id);
                }
              }
              if (typeof window !== "undefined") {
                localStorage.setItem("clinic_auto_open_prescription", "true");
              }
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

      {/* 3. CONCISE & STREAMLINED PATIENT REPORTS LEDGER TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs mobile-card-table">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-3.5 py-3.5 w-12 text-center">#</th>
                <th className="px-5 py-3.5 min-w-[200px]">Patient Profile</th>
                <th className="px-4 py-3.5 w-32">Report Type</th>
                <th className="px-4 py-3.5 w-32">Attachments</th>
                <th className="px-4 py-3.5">Notes</th>
                <th className="px-5 py-3.5 text-right w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    Syncing reports from cloud...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    No diagnostic reports uploaded yet. Click &quot;+ Upload Patient Report&quot; to attach one.
                  </td>
                </tr>
              ) : (
                filteredReports.map((rep, index) => {
                  const pat = findPatientMatch(patients, rep.patientId);
                  const hasFiles = Boolean(rep.fileUrls && rep.fileUrls.length > 0);
                  return (
                    <tr key={rep.id} className="hover:bg-slate-50/80 transition-colors">
                      <td data-label="#" className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">
                        {index + 1}
                      </td>
                      <td data-label="Patient Profile" className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <div className="text-sm font-bold text-slate-900 leading-tight">
                            {pat?.name || rep.patientName || "Unknown Patient"}
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium">
                            {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                          </div>
                          {pat?.mobile && (
                            <div className="text-[10px] font-mono text-slate-600 flex items-center gap-1 font-semibold">
                              <Phone className="size-3 text-slate-400" />
                              {pat.mobile}
                            </div>
                          )}
                          <div className="pt-0.5">
                            <span className="inline-block bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded-md border border-blue-100 text-[10px] font-mono">
                              ID: {pat?.registrationId || rep.registrationId || "—"}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 font-semibold pt-0.5">
                            📅 Date of Report: <span className="text-slate-900 font-bold">{rep.date}</span>
                          </div>
                          {rep.episodeId && (
                            <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[160px] truncate" title={rep.episodeId}>
                              Case: {rep.episodeId.startsWith("ep_") || rep.episodeId.includes("-") ? "1st Visit - Consultation" : rep.episodeId}
                            </div>
                          )}
                        </div>
                      </td>

                      <td data-label="Report Type" className="px-4 py-3.5">
                        <span className="inline-block rounded-lg bg-indigo-50 border border-indigo-100 px-2.5 py-1 text-[10px] font-extrabold text-indigo-700 shadow-2xs">
                          {rep.reportType}
                        </span>
                      </td>

                      <td data-label="Attachments" className="px-4 py-3.5">
                        {hasFiles ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-mono font-bold text-slate-700">
                            <ImageIcon className="size-3 text-slate-500" />
                            {rep.fileUrls!.length} file(s)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            Notes Only
                          </span>
                        )}
                      </td>

                      <td data-label="Notes" className="px-4 py-3.5 text-slate-800 font-medium min-w-[240px]">
                        {rep.notes ? (
                          <div className="space-y-1">
                            {rep.notes.split("\n").map((line, lIdx) => {
                              // 🌟 SQA FIX: Strip out IOPA_Draft tag completely from main table display
                              const cleanLine = line.replace(/\[?IOPA_Draft\]?:?\s*/gi, "").trim();
                              if (!cleanLine) return null;

                              const match = cleanLine.match(/^\[(.*?)\]:\s*(.*)$/);
                              if (match) {
                                return (
                                  <div key={lIdx} className="text-[11px] leading-snug">
                                    <span className="font-bold text-indigo-700 font-mono mr-1.5 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-100">
                                      {match[1]}:
                                    </span>
                                    <span className="text-slate-800">{match[2]}</span>
                                  </div>
                                );
                              }
                              return (
                                <div key={lIdx} className="text-[11px] text-slate-700 leading-snug">
                                  {cleanLine}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">No observation notes</span>
                        )}
                      </td>

                      <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => setViewingReport(rep)}
                          onEdit={() => loadExistingReportIntoForm(rep)}
                          onPrint={() => {
                            setViewingReport(rep);
                            setTimeout(() => window.print(), 200);
                          }}
                          onShare={() => {
                            const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
                            let targetPat = findPatientMatch(safePts, rep.patientId);

                            if (!targetPat) {
                              targetPat = {
                                id: rep.patientId || `pat_${Date.now()}`,
                                name: rep.patientName || "Patient",
                                registrationId: rep.registrationId || "—",
                                mobile: "",
                              } as Patient;
                            }

                            setActivePatientId(targetPat.id);
                            localStorage.setItem("clinic_active_patient_id", targetPat.id);
                            setUniversalWaPatient(targetPat);
                            setIsUniversalWaOpen(true);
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-6xl max-h-[92vh] rounded-3xl bg-white p-4 sm:p-5 shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-xs font-sans">

            {/* Phase 3 Time Machine Banner */}
            {isHistoricalReadOnly && (
              <div className="bg-amber-100 border-b border-amber-200 px-3 py-1.5 flex items-center justify-center gap-2 text-amber-900 shadow-inner rounded-xl shrink-0 mb-1.5">
                <Clock className="size-3.5 shrink-0" />
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider">
                  Time Machine Mode: Historical Episode (Read-Only)
                </span>
              </div>
            )}

            {/* Modal Top Header - Compact Zero-Space */}
            <div className="flex items-center justify-between border-b border-border pb-1.5 mb-1.5 shrink-0">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Upload className="size-3.5" />
                </div>
                <h2 className="text-xs font-black text-foreground">
                  {editingReportId ? "Edit Patient Diagnostic Report" : "Upload Patient Diagnostic Report"}
                </h2>
              </div>
              <button onClick={() => setIsUploadModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer p-1 rounded-lg hover:bg-slate-100">
                <X className="size-4" />
              </button>
            </div>

            {/* Top Fixed Area: Patient Selection & Tabs (Shrink-0 prevents them from moving) */}
            <div className={`shrink-0 space-y-1.5 ${isHistoricalReadOnly ? "pointer-events-none opacity-90" : ""}`}>
              {/* 🌟 1. CONCISE SINGLE-LINE HERO STRIP: PATIENT, CHANGE PATIENT & CASE EPISODE */}
              {/* 🌟 SQA FIX: Uniformly distributed Single-Line Patient Profile, Change Patient & Case Selector */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs text-xs">
                
                {/* 1. Patient Profile Details */}
                <div className="flex-1 min-w-[240px] flex items-center gap-2 flex-wrap border-r border-slate-200 pr-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0">
                    Patient Profile:
                  </span>
                  {activePatient ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-primary">{activePatient.name}</span>
                      <span className="font-mono text-muted-foreground text-[10px] bg-white px-2 py-0.5 rounded border border-slate-200">
                        ID: {activePatient.registrationId}
                      </span>
                      <span className="text-slate-600 font-semibold text-xs whitespace-nowrap">
                        ({activePatient.age}y · {activePatient.gender})
                      </span>
                    </div>
                  ) : (
                    <span className="text-rose-600 font-bold">No patient locked in</span>
                  )}
                </div>

                {/* 2. Change Patient Dropdown */}
                <div className="flex-1 min-w-[200px] flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-300 shadow-inner">
                  <span className="text-[10px] font-bold uppercase text-slate-500 shrink-0">Change:</span>
                  <select
                    value={selectedPatientId}
                    onChange={(e) => {
                      setSelectedPatientId(e.target.value);
                      setActivePatientId(e.target.value);
                      if (typeof window !== "undefined") localStorage.setItem("clinic_active_patient_id", e.target.value);
                      const patEps = episodes.filter(ep => String(ep.patientId) === String(e.target.value));
                      const activeEp = patEps.find(ep => ep.status === "Active") || patEps.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0];
                      if (activeEp) {
                        setCurrentEpisodeId(activeEp.id);
                        setActiveEpisodeId(activeEp.id);
                      } else {
                        setCurrentEpisodeId(null);
                        setActiveEpisodeId(null);
                      }
                    }}
                    className="bg-transparent text-xs font-semibold outline-none cursor-pointer w-full text-slate-700 truncate"
                  >
                    <option value="">-- Choose Patient --</option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.registrationId})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Active Episode / Case Selector */}
                {selectedPatientId && (
                  <div className="flex-1 min-w-[220px] flex items-center gap-1.5 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-300 shadow-inner">
                    <span className="text-[10px] font-bold uppercase text-amber-900 shrink-0">Case:</span>
                    <select
                      value={currentEpisodeId || "legacy"}
                      onChange={(e) => {
                        const val = e.target.value === "legacy" ? null : e.target.value;
                        setCurrentEpisodeId(val);
                        setActiveEpisodeId(val);
                      }}
                      className="bg-transparent text-xs font-bold text-amber-950 outline-none cursor-pointer w-full truncate"
                    >
                      {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).length === 0 && (
                        <option value="">🟢 ACTIVE: 1st Visit - Initial Consultation</option>
                      )}
                      {Array.isArray(episodes) && episodes.filter(ep => String(ep?.patientId) === String(selectedPatientId)).map(ep => (
                        <option key={ep.id} value={ep.id}>
                          {ep.status === "Active" ? "🟢 ACTIVE:" : "⏳ PAST:"} {(ep.chiefComplaint || "1st Visit Record").substring(0, 26)}
                        </option>
                      ))}
                      <option value="legacy">-- Legacy / Global File --</option>
                    </select>
                  </div>
                )}
              </div>

              {/* 🌟 2. REPORT TYPE SELECTOR (100% HORIZONTAL FIXED ROW - NEVER JUMPS) */}
              <div className="w-full bg-white border-y border-slate-200 py-1.5 z-20">
                <div className="flex items-center justify-between mb-1 px-0.5">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-slate-600">
                    Select Report Type (Single Horizontal Line):
                  </span>
                  <span className="text-[9px] font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.2 rounded border border-indigo-100">
                    Independent Tab Memory Active ✓
                  </span>
                </div>
                <div className="flex flex-row items-center justify-between gap-1.5 w-full">
                  {(["IOPA", "OPG", "CBCT", "Blood Report", "Other"] as const).map((t) => {
                    const hasNote = Boolean(reportNotesByType[t] && reportNotesByType[t].trim().length > 0);
                    const isActive = reportType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setReportType(t)}
                        className={`flex-1 h-9 rounded-xl px-2 flex items-center justify-center text-xs font-black transition-all cursor-pointer border relative select-none whitespace-nowrap shadow-2xs ${
                          isActive
                            ? "bg-blue-600 text-white border-blue-700 shadow-sm ring-2 ring-blue-300"
                            : hasNote
                              ? "border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white hover:border-slate-300"
                        }`}
                      >
                        <span>{t}</span>
                        {hasNote && (
                          <span className={`size-2 rounded-full absolute top-1.5 right-2 ${isActive ? "bg-amber-300" : "bg-indigo-600"}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 🌟 3. INDEPENDENT NOTES BOX */}
            <div className={`flex-1 overflow-y-auto pr-1 py-1 space-y-2 ${isHistoricalReadOnly ? "pointer-events-none opacity-90" : ""}`}>
              {reportType === "IOPA" && (
                <div className="space-y-2">
                  {/* Multi-Tooth Row Builder */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-2.5 bg-blue-50 rounded-xl border border-blue-200">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-xs text-blue-950 uppercase tracking-wider">
                          🦷 Tooth-Wise Interpretation:
                        </span>
                        <input
                          type="text"
                          placeholder="Tooth # (e.g. 16)"
                          value={reportNotesByType.IOPA_ActiveTooth || ""}
                          onChange={(e) => setReportNotesByType(prev => ({ ...prev, IOPA_ActiveTooth: e.target.value }))}
                          className="w-24 px-2 py-1 bg-white border border-blue-300 rounded-lg text-xs font-mono font-bold outline-none text-center"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const t = (reportNotesByType.IOPA_ActiveTooth || "").trim();
                          const currentFinding = (reportNotesByType.IOPA_Draft || "").trim();
                          if (!t) {
                            alert("कृपया आधी Tooth Number टाका (उदा. 16).");
                            return;
                          }
                          const newRowEntry = `[Tooth #${t}]: ${currentFinding || "Radiographically evaluated"}`;
                          const existingIopa = (reportNotesByType.IOPA || "").trim();
                          const updatedIopa = existingIopa ? `${existingIopa}\n${newRowEntry}` : newRowEntry;
                          setReportNotesByType(prev => ({
                            ...prev,
                            IOPA: updatedIopa,
                            IOPA_ActiveTooth: "",
                            IOPA_Draft: "",
                          }));
                        }}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        + Add Tooth Row
                      </button>
                    </div>

                    {reportNotesByType.IOPA && (
                      <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1 max-h-32 overflow-y-auto">
                        <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                          Documented Teeth Log:
                        </span>
                        {reportNotesByType.IOPA.split("\n").filter(Boolean).map((line, lIdx) => (
                          <div key={lIdx} className="flex items-center justify-between text-xs bg-white p-1.5 rounded-lg border border-slate-200">
                            <span className="font-medium text-slate-800">{line}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const lines = reportNotesByType.IOPA.split("\n").filter((_, idx) => idx !== lIdx);
                                setReportNotesByType(prev => ({ ...prev, IOPA: lines.join("\n") }));
                              }}
                              className="text-rose-500 hover:text-rose-700 font-bold px-1.5"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <IopaInterpretationWidget
                      onChange={(compiledSummary: string, rawFindings) => {
                        const extraDetails: string[] = [];
                        if (rawFindings?.cariesDepth?.length) extraDetails.push(`Depth: ${rawFindings.cariesDepth.join(", ")}`);
                        if (rawFindings?.laminaDura && rawFindings.laminaDura !== "Intact") extraDetails.push(`Lamina Dura: ${rawFindings.laminaDura}`);
                        if (rawFindings?.apicalClosure && rawFindings.apicalClosure !== "Complete") extraDetails.push(`Apex: ${rawFindings.apicalClosure}`);
                        if (rawFindings?.boneAdequacy) extraDetails.push(`Bone Status: ${rawFindings.boneAdequacy}`);
                        if (rawFindings?.treatmentQuality) extraDetails.push(`Quality: ${rawFindings.treatmentQuality}`);
                        if (rawFindings?.hasSecondaryCaries) extraDetails.push(`Sec. Caries`);
                        const fullSummary = [compiledSummary, ...extraDetails].filter(Boolean).join(" | ");

                        setReportNotesByType((prev) => ({
                          ...prev,
                          IOPA_Draft: fullSummary,
                        }));
                      }}
                    />
                  </div>
                </div>
              )}

              {reportType === "OPG" && (
                <OpgInterpretationWidget
                  onChange={(compiledSummary) => {
                    setReportNotesByType((prev) => ({ ...prev, OPG: compiledSummary }));
                  }}
                />
              )}

              {reportType === "CBCT" && (
                <CbctInterpretationWidget
                  onChange={(compiledSummary) => {
                    setReportNotesByType((prev) => ({ ...prev, CBCT: compiledSummary }));
                  }}
                />
              )}

              {reportType === "Blood Report" && (
                <BloodReportWidget
                  onChange={(compiledSummary) => {
                    setReportNotesByType((prev) => ({ ...prev, "Blood Report": compiledSummary }));
                  }}
                />
              )}

              {reportType === "Other" && (
                <div className="space-y-1.5 bg-blue-50/40 p-3 rounded-xl border border-blue-200">
                  <div className="flex items-center justify-between">
                    <label className="block font-extrabold text-blue-950 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                      <FileText className="size-3.5 text-blue-600" />
                      <span>Observation Notes for: <strong className="text-blue-700 underline">Other Investigations</strong></span>
                    </label>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Type specific pathology, biopsy, photography or other specialized findings..."
                    value={reportNotesByType.Other || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setReportNotesByType((prev) => ({ ...prev, Other: val }));
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 shadow-inner"
                  />
                </div>
              )}
            </div>

            {/* Bottom Fixed Area: File Upload & Action Buttons (Shrink-0) */}
            <div className={`shrink-0 space-y-1.5 pt-2 border-t border-slate-200 mt-1 ${isHistoricalReadOnly ? "pointer-events-none opacity-90" : ""}`}>
              {/* File Upload Area - Slim & Ultra-Compact */}
              <div className="space-y-1">
                <label className="block font-bold text-slate-700 uppercase text-[9.5px] tracking-wider">
                  Attach Diagnostic Scans / Image Files
                </label>
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      const pseudoEvent = {
                        target: { files: e.dataTransfer.files },
                      } as unknown as React.ChangeEvent<HTMLInputElement>;
                      handleFileUpload(pseudoEvent);
                    }
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 py-1.5 px-3 text-center hover:bg-blue-50/40 hover:border-blue-400 cursor-pointer transition-all"
                >
                  <Upload className="size-4 text-blue-600 shrink-0" />
                  <span className="font-bold text-slate-800 text-[11px]">Click to browse or drag &amp; drop files</span>
                  <span className="text-[9.5px] text-slate-400 font-medium">(X-rays, RVG, CBCT slices, PDF)</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                {uploadedFiles.length > 0 && (
                  <div className="grid grid-cols-6 gap-1.5">
                    {uploadedFiles.map((file, idx) => (
                      <div key={idx} className="relative rounded-lg border border-slate-200 overflow-hidden group shadow-2xs bg-white">
                        {file.url.startsWith("data:image") ? (
                          <img src={file.url} alt={file.name} className="h-12 w-full object-cover" />
                        ) : (
                          <div className="h-12 w-full bg-slate-50 flex flex-col items-center justify-center p-1 text-center">
                            <FileText className="size-4 text-blue-600" />
                            <span className="text-[8px] font-bold text-slate-700 truncate w-full">{file.name}</span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setUploadedFiles(uploadedFiles.filter((_, i) => i !== idx))}
                          className="absolute top-0.5 right-0.5 rounded-full bg-rose-600 text-white p-0.5 shadow-md hover:bg-rose-700 cursor-pointer"
                        >
                          <X className="size-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons - Safe from Bottom-Right Mic Overlay */}
              <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-2.5 mt-2 gap-3 sm:pr-48">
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

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsUploadModalOpen(false)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer shadow-2xs"
                  >
                    Cancel
                  </button>

                  {!isHistoricalReadOnly ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveReport(false)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4.5 py-2 text-xs font-bold text-white hover:bg-black cursor-pointer shadow-sm transition"
                      >
                        <Save className="size-3.5" />
                        Save Report
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveReport(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer transition"
                      >
                        Save &amp; Prescription →
                      </button>
                    </>
                  ) : (
                    <div className="px-4 py-2 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold border border-slate-200 flex items-center gap-2">
                      <FolderOpen className="size-3.5" />
                      Report Locked (Historical Archive)
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. VIEW / PRINT REPORT DOSSIER MODAL */}
      {viewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div
            id="printable-slip-wrapper"
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FolderArchive className="size-4 text-blue-600" />
                Diagnostic Report Details
              </h3>
              <button
                type="button"
                onClick={() => setViewingReport(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            {(() => {
              const safePts = Array.isArray(patients) ? patients : [];
              const pat = findPatientMatch(safePts, viewingReport.patientId);
              
              // 🌟 SQA FIX: Strip away [IOPA_Draft] or any raw JSON tag from displayed notes
              let cleanNotesDisplay = viewingReport.notes || "";
              cleanNotesDisplay = cleanNotesDisplay
                .replace(/\[IOPA_Draft\]:\s*/gi, "")
                .replace(/\[IOPA_ActiveTooth\]:\s*/gi, "")
                .trim();

              return (
                <div style={{ maxWidth: "185mm", margin: "0 auto", padding: "0 5mm" }}>
                  <ClinicLetterhead
                    patient={pat ? {
                      name: pat.name || viewingReport.patientName || "Patient",
                      registrationId: pat.registrationId || viewingReport.registrationId || "—",
                      age: pat.age,
                      gender: pat.gender,
                    } : undefined}
                    issueDate={viewingReport.date}
                    episodeId={undefined} // 🌟 SQA FIX: Case ID strictly removed from letterhead
                  />

                  {/* Standardized 2-Line Header Matching Clinical Records */}
                  <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                    <span>PATIENT DIAGNOSTIC REPORT &amp; IMAGING</span>
                    <span className="font-mono font-bold">TYPE: {viewingReport.reportType}</span>
                  </div>

                  {/* Notes */}
                  <div className="border border-slate-400 p-2.5 text-xs mb-3 space-y-1">
                    <p className="font-bold text-slate-900 uppercase text-[10px] tracking-wider border-b border-slate-200 pb-1 mb-1">
                      Diagnostic Findings / Radiographic Observations:
                    </p>
                    <p className="text-slate-800 text-[11px] leading-relaxed whitespace-pre-wrap">
                      {cleanNotesDisplay || "No detailed observation notes recorded."}
                    </p>
                  </div>

                  {/* Attached Scans / Radiographs */}
                  {viewingReport.fileUrls && viewingReport.fileUrls.length > 0 ? (
                    <div className="space-y-2">
                      <p className="font-bold text-slate-900 uppercase text-[10px] tracking-wider">
                        Attached Radiographs / Diagnostic Scans ({viewingReport.fileUrls.length}):
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {viewingReport.fileUrls.map((url, i) => (
                          <div key={i} className="border border-slate-300 rounded p-1 flex items-center justify-center bg-white">
                            <img
                              src={url}
                              alt={`Diagnostic scan ${i + 1}`}
                              className="max-h-60 w-full object-contain"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="p-3 border border-slate-300 text-slate-500 italic text-[11px]">
                      Clinical observation entry only. No image scans or laboratory files attached to this record.
                    </p>
                  )}

                  {/* Doctor Signature & Stamp */}
                  <div className="pt-6 border-t border-slate-300 flex items-end justify-between text-xs mt-6">
                    <div className="text-[10px] text-slate-500 font-mono">
                      <span>Verified Record: {viewingReport.date}</span>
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
              );
            })()}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 no-print mt-4">
              <button
                type="button"
                onClick={() => setViewingReport(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print Diagnostic Report
              </button>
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