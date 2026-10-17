import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  PenTool,
  Search,
  Plus,
  X,
  Save,
  Trash2,
  FileText,
  AlertCircle,
  Eye,
  CheckCircle2,
  Download,
  Printer,
  Sparkles,
  UserCheck,
  ArrowRight,
  Share2,
  Loader2,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  ConsentRecord,
  syncPatientsFromCloud,
  syncConsentsFromCloud,
  upsertConsentToCloud,
  deleteConsentFromCloud,
  getCurrentUserSession,
  sendHeadlessWhatsApp,
  getActiveEpisodeId,
} from "@/lib/clinicStore";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/consents")({
  component: ConsentsPage,
});

const PROCEDURE_FORMS = [
  { id: "rct", name: "Root Canal Treatment (RCT)", filename: "Consent RCT.pdf" },
  { id: "rerct", name: "Re-Root Canal Treatment (ReRCT)", filename: "Consent ReRCT.pdf" },
  { id: "extraction", name: "Tooth Extraction", filename: "Consent Extraction.pdf" },
  { id: "implant", name: "Dental Implant Surgery", filename: "Consent Implant Marathi.pdf" },
  { id: "c-b", name: "Crown & Bridge (C-B)", filename: "Consent C-B.pdf" },
  { id: "complete_denture", name: "Complete Denture", filename: "Consent Complete Denture.pdf" },
  { id: "perio_flap", name: "Periodontal Flap Surgery", filename: "Consent Periodontal Flap Surgery.pdf" },
  { id: "surgical_endo", name: "Surgical Endodontics", filename: "Consent Surgical Endodontics.pdf" },
  { id: "resto", name: "Restorative Fillings (Resto)", filename: "Consent Resto.pdf" },
  { id: "trauma", name: "Dental Trauma & Management", filename: "Consent Trauma.pdf" },
];

export function ConsentsPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();
  const isReceptionist = currentSession?.role === "receptionist";
  const CONSENTS_STORAGE_KEY = "clinic_consents_data";
  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [consents, setConsents] = useState<ConsentRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("clinic_consents_data");
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
  const [isSendingWa, setIsSendingWa] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingConsentId, setEditingConsentId] = useState<string | null>(null);
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);
  const [universalWaPatient, setUniversalWaPatient] = useState<Patient | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
    } catch {
      return "";
    }
  });

  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return typeof getActiveEpisodeId === "function" ? getActiveEpisodeId() : null;
  });
  const [selectedForm, setSelectedForm] = useState(PROCEDURE_FORMS[0]);
  const [searchTerm, setSearchTerm] = useState("");

  const [viewingConsent, setViewingConsent] = useState<ConsentRecord | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);

        // Supabase थेट क्वेरी मॅपिंगसह
        const { data: cloudConsents, error } = await supabase
          .from("consents")
          .select("*")
          .order("created_at", { ascending: false });

        if (!error && Array.isArray(cloudConsents) && cloudConsents.length > 0) {
          const formatted: ConsentRecord[] = cloudConsents.map((c: any) => ({
            id: c.id,
            episodeId: c.episode_id || c.episodeId || undefined,
            patientId: c.patient_id || c.patientId || "",
            patientName: c.patient_name || c.patientName || "",
            registrationId: c.registration_id || c.registrationId || "—",
            date: c.date || (c.created_at ? c.created_at.split("T")[0] : new Date().toISOString().split("T")[0]),
            procedureName: c.procedure_name || c.procedureName || "",
            pdfFileName: c.pdf_file_name || c.pdfFileName || "",
            signatureData: c.signature_data || c.signatureData || "",
          }));
          setConsents(formatted);
          localStorage.setItem("clinic_consents_data", JSON.stringify(formatted));
        } else {
          // Fallback to LocalStorage if cloud is empty or errored
          const localSaved = localStorage.getItem("clinic_consents_data");
          if (localSaved) {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setConsents(parsed);
            }
          }
        }
      } catch (e) {
        console.error("Failed to sync consents:", e);
        const localSaved = localStorage.getItem("clinic_consents_data");
        if (localSaved) {
          try {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setConsents(parsed);
            }
          } catch (_) {}
        }
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const handleOpenNewConsent = () => {
    setIsModalOpen(false);
      setEditingConsentId(null);
    let lockedId = "";``
    if (typeof window !== "undefined") {
      lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
    }
    setSelectedPatientId(lockedId);
    if (lockedId) {
      setActivePatientId(lockedId);
      try {
        const rawEps = localStorage.getItem("clinic_episodes_data");
        const safeEps: any[] = rawEps ? JSON.parse(rawEps) : [];
        let patEps = safeEps.filter((e) => e && String(e.patientId) === String(lockedId));
        let activeEp = patEps.find((e) => e.status === "Active");

        if (!activeEp && patEps.length > 0) {
          activeEp = [...patEps].sort((a, b) => new Date(a?.startDate || 0).getTime() - new Date(b?.startDate || 0).getTime())[0];
        }

        if (!activeEp) {
          const patObj = patients.find((p) => String(p.id) === String(lockedId));
          activeEp = {
            id: `ep_1st_${Date.now()}`,
            patientId: lockedId,
            patientName: patObj?.name || "Patient",
            startDate: patObj?.createdAt || new Date().toISOString(),
            chiefComplaint: "1st Visit - Initial Consultation",
            status: "Active",
          };
          const updatedEps = [activeEp, ...safeEps];
          localStorage.setItem("clinic_episodes_data", JSON.stringify(updatedEps));
        }

        if (activeEp) {
          setCurrentEpisodeId(activeEp.id);
          if (typeof setActiveEpisodeId === "function") setActiveEpisodeId(activeEp.id);
        }
      } catch (err) {
        console.error("Episode auto-resolve error in consents:", err);
      }
    }
    setSelectedForm(PROCEDURE_FORMS[0]);
    setIsModalOpen(true);
    setTimeout(clearSignature, 100);
  };

  const handleEditConsent = (consent: ConsentRecord) => {
    setEditingConsentId(consent.id);
    setSelectedPatientId(consent.patientId);
    setActivePatientId(consent.patientId);
    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", consent.patientId);
    }
    setCurrentEpisodeId(consent.episodeId || null);

    const matchedForm = PROCEDURE_FORMS.find(
      (f) => f.name === consent.procedureName || f.filename === consent.pdfFileName
    );
    if (matchedForm) {
      setSelectedForm(matchedForm);
    }

    setIsModalOpen(true);

    // जुनी स्वाक्षरी कॅनव्हासवर परत रेंडर करणे
    if (consent.signatureData) {
      setTimeout(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          setHasSignature(true);
        };
        img.src = consent.signatureData;
      }, 150);
    }
  };

  useEffect(() => {
    if (!loading && typeof window !== "undefined") {
      const autoOpen = localStorage.getItem("clinic_auto_open_consent");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_consent");
        handleOpenNewConsent();
      }
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      handleOpenNewConsent();
    };
    window.addEventListener("clinic_trigger_consent_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_consent_modal", handleTrigger);
  }, []);

  const getCanvasPoint = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();

    let clientX = 0;
    let clientY = 0;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.closePath();
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasSignature(false);
  };

  const handleSaveConsent = async (proceedToWorkdone: boolean = false) => {
    if (isSaving) return;
    if (!selectedPatientId) {
      alert("Please select a registered patient.");
      return;
    }
    if (!hasSignature || !canvasRef.current) {
      alert("Please obtain the patient's signature before saving.");
      return;
    }
    setIsSaving(true);
    try {
      const pat = patients.find((p) => String(p.id) === String(selectedPatientId));
      if (!pat) {
        alert("Patient profile not found.");
        return;
      }
      const signatureData = canvasRef.current.toDataURL("image/png");
      const consentId = editingConsentId || `consent_${Date.now()}`;
      const newConsent: ConsentRecord = {
        id: consentId,
        episodeId: currentEpisodeId || undefined,
        patientId: pat.id,
        patientName: pat.name,
        registrationId: pat.registrationId || "—",
        date: new Date().toISOString().split("T")[0],
        procedureName: selectedForm.name,
        pdfFileName: selectedForm.filename,
        signatureData,
      };

      // १. LocalStorage मध्ये त्वरित कायमस्वरूपी सेव्ह
      const existing = consents.filter((c) => c.id !== consentId);
      const updatedList = [newConsent, ...existing];
      setConsents(updatedList);
      localStorage.setItem("clinic_consents_data", JSON.stringify(updatedList));

      // २. क्लाउडवर दोन्ही पद्धतींनी (Snake Case & Camel Case) सेव्ह
      try {
        await supabase.from("consents").upsert({
          id: newConsent.id,
          episode_id: currentEpisodeId || null,
          patient_id: pat.id,
          patient_name: pat.name,
          registration_id: pat.registrationId || "",
          date: newConsent.date,
          procedure_name: selectedForm.name,
          pdf_file_name: selectedForm.filename,
          signature_data: signatureData,
        });
      } catch (supaErr) {
        console.warn("Supabase upsert warning:", supaErr);
      }

      await upsertConsentToCloud(newConsent).catch(() => {});

      setIsModalOpen(false);
      setEditingConsentId(null);
      if (proceedToWorkdone) {
        setActivePatientId(pat.id);
        if (typeof window !== "undefined") {
          localStorage.setItem("clinic_active_patient_id", pat.id);
          localStorage.setItem("clinic_auto_open_workdone", "true");
        }
        navigate({ to: "/workdone" }).then(() => {
          setTimeout(() => {
            window.dispatchEvent(new Event("clinic_trigger_workdone_modal"));
          }, 150);
        });
      }
    } catch (e) {
      console.error("Save consent error:", e);
      alert("Failed to save consent.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareConsentWhatsApp = (consent: ConsentRecord) => {
    const safePts = Array.isArray(patients) ? patients.filter(Boolean) : [];
    let targetPat = safePts.find(
      (p) => String(p.id) === String(consent.patientId) ||
        (consent.registrationId && String(p.registrationId) === String(consent.registrationId))
    );

    if (!targetPat) {
      targetPat = {
        id: consent.patientId || `pat_${Date.now()}`,
        name: consent.patientName || "Patient",
        registrationId: consent.registrationId || "—",
        mobile: "",
      } as Patient;
    }

    setActivePatientId(targetPat.id);
    localStorage.setItem("clinic_active_patient_id", targetPat.id);
    setUniversalWaPatient(targetPat);
    setIsUniversalWaOpen(true);
  };

  const handleDeleteConsent = async (id: string) => {
    if (isReceptionist) {
      alert("Only the Dentist can delete legal consent records.");
      return;
    }
    if (!confirm("Are you sure you want to delete this legal consent record? This cannot be undone.")) return;

    setConsents(consents.filter((c) => c.id !== id));
    await deleteConsentFromCloud(id);
  };

  const sortedConsents = useMemo(() => {
    return [...consents].sort((a, b) => {
      return new Date(b.date || "").getTime() - new Date(a.date || "").getTime();
    });
  }, [consents]);

  const filteredConsents = sortedConsents.filter((c) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      c.patientName.toLowerCase().includes(term) ||
      c.registrationId.toLowerCase().includes(term) ||
      c.procedureName.toLowerCase().includes(term) ||
      (c.episodeId || "").toLowerCase().includes(term) ||
      c.date.includes(term)
    );
  });

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <PenTool className="size-3 text-blue-600" />
            Medico-Legal & Informed Consent
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Digital Consent Forms</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleOpenNewConsent}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>+ New Patient Consent</span>
          </button>
        </div>
      </div>

      {/* 2. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search signed consents by Patient Name, Registration ID, Case ID, or Procedure..."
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

      {/* 3. CONSENTS LEDGER TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3.5 w-28">Date Signed</th>
                <th className="px-5 py-3.5 min-w-[200px]">Patient Profile</th>
                <th className="px-5 py-3.5">Procedure Consent</th>
                <th className="px-4 py-3.5 text-center">Signature Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400 font-medium">
                    Syncing consent records from cloud...
                  </td>
                </tr>
              ) : filteredConsents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400 font-medium">
                    No digital consents signed yet. Click &quot;+ New Patient Consent&quot; to initiate.
                  </td>
                </tr>
              ) : (
                filteredConsents.map((consent, idx) => {
                  const pat = patients.find((p) => String(p.id) === String(consent.patientId));
                  return (
                    <tr key={consent.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-slate-700 font-semibold whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 font-bold">#{filteredConsents.length - idx}</span>
                          <span>{consent.date}</span>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <div className="font-extrabold text-slate-900 text-xs sm:text-sm">
                            {consent.patientName}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="font-mono text-[9px] font-bold text-blue-700 bg-blue-50 border border-blue-200/80 px-1.5 py-0.2 rounded shadow-2xs">
                              ID: {consent.registrationId || pat?.registrationId || "—"}
                            </span>
                            {consent.episodeId && (
                              <span className="text-[9px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded truncate max-w-[130px]" title={consent.episodeId}>
                                Case: {consent.episodeId}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 font-bold text-slate-800">
                        <div className="flex items-center gap-1.5">
                          <FileText className="size-3.5 text-indigo-600 shrink-0" />
                          <span>{consent.procedureName}</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 block mt-0.5 truncate max-w-xs">
                          Doc: {consent.pdfFileName}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-1 rounded-md text-[10px] font-bold border border-emerald-200 shadow-2xs">
                          <CheckCircle2 className="size-3" /> Digitally Signed
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => setViewingConsent(consent)}
                          onEdit={() => handleEditConsent(consent)}
                          onPrint={() => {
                            setViewingConsent(consent);
                            setTimeout(() => window.print(), 200);
                          }}
                          onShare={() => handleShareConsentWhatsApp(consent)}
                          isSharing={isSendingWa === consent.id}
                          onDelete={() => handleDeleteConsent(consent.id)}
                          canDelete={!isReceptionist}
                          deleteDescription={`Deleting legal consent record for ${consent.patientName} (${consent.procedureName}) is restricted to the clinic owner. Please enter administrator password:`}
                          viewTitle="View Signed Consent"
                          editTitle="Edit / Re-sign Consent"
                          printTitle="Print Consent Certificate"
                          shareTitle="Share Consent Confirmation via WhatsApp"
                          deleteTitle="Delete Consent Record"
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

      {/* 4. NEW CONSENT CAPTURE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-5xl rounded-2xl bg-card shadow-2xl border border-border flex flex-col max-h-[96vh] overflow-hidden text-xs font-sans">
            <div className="p-4 sm:p-5 border-b border-border bg-slate-50/70 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <PenTool className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-foreground">Digital Touch Consent</h2>
                  <p className="text-[11px] text-muted-foreground font-medium">
                    Dr. Ghule Dental Care · Review PDF and sign below
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer p-1.5 rounded-lg hover:bg-slate-200">
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-white flex flex-col">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">1. Select Patient</label>
                  <select
                    value={selectedPatientId}
                    onChange={(e) => {
                      setSelectedPatientId(e.target.value);
                      setActivePatientId(e.target.value);
                      if (typeof window !== "undefined") {
                        localStorage.setItem("clinic_active_patient_id", e.target.value);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs"
                  >
                    <option value="">-- Choose Patient --</option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.registrationId})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">2. Select Procedure Form (Marathi Content)</label>
                  <select
                    value={selectedForm.id}
                    onChange={(e) => {
                      const form = PROCEDURE_FORMS.find(f => f.id === e.target.value);
                      if (form) setSelectedForm(form);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-900 outline-none focus:border-blue-500 shadow-2xs"
                  >
                    {PROCEDURE_FORMS.map((f) => (
                      <option key={f.id} value={f.id}>{f.name} ({f.filename})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex-1 min-h-[300px] rounded-xl border-2 border-slate-200 overflow-hidden shadow-inner bg-slate-100 flex flex-col relative">
                <div className="bg-slate-800 text-white px-4 py-2 text-[10px] font-bold tracking-widest uppercase flex items-center justify-between">
                  <span>Document Viewer</span>
                  <span className="text-slate-400 font-mono lowercase">/consents/{selectedForm.filename}</span>
                </div>
                <iframe
                  src={`/consents/${encodeURIComponent(selectedForm.filename)}`}
                  className="w-full h-full flex-1"
                  title="Consent Form PDF"
                />
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <label className="font-extrabold text-sm text-emerald-900 flex items-center gap-2">
                    <UserCheck className="size-4 text-emerald-600" />
                    Patient Digital Signature
                  </label>
                  {hasSignature && (
                    <button
                      type="button"
                      onClick={clearSignature}
                      disabled={isSaving}
                      className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      Clear Signature
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 font-medium pb-2">
                  Please use your finger or a stylus to sign inside the box below to acknowledge the consent document.
                </p>
                <div className="relative rounded-xl border-2 border-dashed border-emerald-300 bg-white overflow-hidden shadow-inner w-full flex justify-center">
                  <canvas
                    ref={canvasRef}
                    width={1000}
                    height={200}
                    className="w-full h-[150px] cursor-crosshair touch-none"
                    style={{ touchAction: 'none' }}
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                  />
                  {!hasSignature && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-30">
                      <span className="text-xl font-bold text-slate-300 italic">Sign Here</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 border-t border-border bg-slate-50 flex items-center justify-between gap-3 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isSaving}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs disabled:opacity-50"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  disabled={!hasSignature || !selectedPatientId || isSaving}
                  onClick={() => handleSaveConsent(false)}
                  className="rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs disabled:opacity-50 disabled:grayscale transition-all inline-flex items-center"
                >
                  {isSaving ? <Loader2 className="size-3.5 mr-1 animate-spin" /> : <Save className="size-3.5 mr-1" />}
                  {isSaving ? "Saving..." : "Save Consent Only"}
                </button>
                <button
                  type="button"
                  disabled={!hasSignature || !selectedPatientId || isSaving}
                  onClick={() => handleSaveConsent(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/20 hover:from-emerald-700 hover:to-teal-700 cursor-pointer disabled:opacity-50 disabled:grayscale transition-all"
                >
                  {isSaving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  <span>{isSaving ? "Processing..." : "Accept & Save Consent & Proceed to Workdone →"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. VIEW SIGNED CONSENT RECORD MODAL */}
      {viewingConsent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div
            id="printable-slip-wrapper"
            className="w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="size-4 text-emerald-600" />
                Verified Legal Consent Record
              </h3>
              <button
                type="button"
                onClick={() => setViewingConsent(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            {(() => {
              const pat = patients.find((p) => String(p.id) === String(viewingConsent.patientId));
              return (
                <div style={{ maxWidth: "195mm", margin: "0 auto", padding: "0 4mm" }} className="text-slate-900 leading-normal text-[11px]">
                  <ClinicLetterhead
                    patient={{
                      name: viewingConsent.patientName,
                      registrationId: viewingConsent.registrationId || pat?.registrationId || "—",
                      age: pat?.age,
                      gender: pat?.gender,
                    }}
                    issueDate={viewingConsent.date}
                    episodeId={viewingConsent.episodeId}
                  />

                  {/* Title Bar */}
                  <div className="-mt-3 mb-2 py-1 border-y-2 border-slate-900 text-center font-black uppercase tracking-wider text-xs bg-transparent flex justify-between px-2">
                    <span>माहितीपूर्ण संमती पत्र | {viewingConsent.procedureName}</span>
                    <span className="font-mono text-[10px]">DOC: {viewingConsent.pdfFileName}</span>
                  </div>

                  {/* RCT Full Detailed Medico-Legal Body from PDF */}
                  <div className="space-y-2 text-justify">
                    <p className="font-medium">
                      दाताचा गाभा हा रक्तवाहिन्या, मज्जातंतू, पेशी यांनी बनलेला असतो. रूट कॅनाल उपचारादरम्यान जंतूसंसर्ग झालेला हा भाग सूक्ष्म सुई, जंतुनाशक औषधे वापरून निर्जंतुक केला जातो व कृत्रिम नस (Gutta Percha) आणि सिमेंट वापरून स्थायी स्वरुपात भरला जातो.
                    </p>

                    <div className="border-l-2 border-slate-800 pl-2 py-0.5 space-y-1 font-semibold text-[10.5px]">
                      <p>
                        • रूट कॅनाल ही एक अत्यंत सूक्ष्म व जटील शरीररचना असून सदरील उपचार हा दात वाचवण्याचा अंतिम प्रयत्न आहे. रूट कॅनाल उपचारानंतरही संबंधित दात दुखल्यास / जंतुसंसर्ग झाल्यास काढावा लागू शकतो याची माहिती मला दिलेली आहे.
                      </p>
                      <p>
                        • इतर सर्व शस्त्रक्रियांप्रमाणेच, दंतोपचारांमध्येही सर्वसाधारण निरोगी व्यक्तीसही काही संभाव्य धोके/गुंतागुंत (complication) असू शकतात. जरी असे धोके दुर्मिळ असतील तरी त्यांची शक्यता नाकारता येत नाही.
                      </p>
                    </div>

                    {/* अंतर्निहित अडचणी */}
                    <div className="pt-1">
                      <p className="font-bold underline uppercase text-[11px]">उपरोक्त उपचारातील अंतर्निहित अडचणी:</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 pt-1 text-[10px] leading-tight">
                        <p>१. कोविड कॉम्प्लीकेशंसमुळे ऑस्टिओमायलायटिस, म्युकोरमायकॉसिस बळावणे.</p>
                        <p>२. कीड/जुनी फिलिंग/वयानुरूप बदलांमुळे नसा पूर्णपणे/अर्धवट बंद (Block) असणे.</p>
                        <p>३. मुळातील जटील रचनेमुळे सूक्ष्म सुई (एन्डोडोंटीक फाईल) तुटणे व बाधा येणे.</p>
                        <p>४. सदरील परिस्थितीत दात काढण्याची गरज उद्भवणे.</p>
                        <p>५. रूट कॅनाल फिलिंग किंवा तुटलेली सूक्ष्म सुई मुळाबाहेर जाणे.</p>
                        <p>६. कीड काढल्यानंतर उर्वरित दात कमकुवत असणे.</p>
                        <p>७. उपचारादरम्यान किंवा उपचारानंतर दात/मूळ तुटणे.</p>
                        <p>८. उपचारादरम्यान / उपचारानंतर दुखणे किंवा सूज येणे.</p>
                        <p>९. कॅप काढताना दात तुटणे.</p>
                        <p>१०. जुनी कॅप काढल्यानंतर उर्वरित दात किडलेला असल्यामुळे उपचार शक्य नसणे.</p>
                        <p>११. खालच्या दाढेच्या उपचारात ओठ/जीभ यांना तात्पुरता/कायमस्वरूपी बधीरपणा.</p>
                        <p>१२. काही काळासाठी तोंड कमी उघडणे.</p>
                        <p>१३. भूलेच्या औषधास/दिलेल्या औषधोपचारास अनपेक्षित ॲलर्जी/प्रतिसाद येणे.</p>
                        <p>१४. भूल दिलेल्या ठिकाणी चावले जाणे / अल्सर येणे.</p>
                        <p className="sm:col-span-2 font-semibold">१५. उपचार पूर्णपणे असफल होणे (५ ते १०% शक्यता).</p>
                      </div>
                    </div>

                    {/* पर्यायी उपचार */}
                    <div className="pt-1">
                      <p className="font-bold underline uppercase text-[11px]">पर्यायी उपचार:</p>
                      <p className="text-[10px] leading-relaxed">
                        १. Re-RCT (रूट कॅनालचा दुसरा प्रयत्न) · २. Apicoectomy शस्त्रक्रिया · ३. दात काढणे व डेंटल इम्प्लांट/ब्रिज बसवणे · ४. दात काढणे व न बसवणे (याने इतर दात हलतात) · ५. काहीही उपचार न करणे (याने संसर्ग वाढतो) · ६. उपचार नाही.
                      </p>
                    </div>

                    {/* Post-RCT & Crown Undertaking */}
                    <div className="border border-slate-400 p-1.5 rounded space-y-1 text-[10px] font-medium">
                      <p>
                        • RCT उपचारानंतर संबंधित दात पक्के सिमेंट / कॅप (Crown) द्वारा त्वरित (१५ दिवसांच्या आत) सुरक्षित करणे आवश्यक आहे. वेळेवर कॅप न बसवल्यास दात तुटणे किंवा संसर्ग होण्याची पूर्ण जबाबदारी रुग्णाची राहील.
                      </p>
                      <p>
                        • उपचारांच्या १००% सफल होण्याची कुठलीही हमी / गॅरंटी देण्यात आलेली नाही. उपचार पूर्ण न केल्यामुळे होणाऱ्या गुंतागुंतीस रुग्णालय जबाबदार राहणार नाही.
                      </p>
                    </div>

                    {/* Patient Undertaking */}
                    <p className="text-[10px] italic">
                      मी, <strong>{viewingConsent.patientName}</strong>, स्वखुशीने डॉ. हृषीकेश घुले / डॉ. अश्विनी घुले व त्यांच्या टीमला उपचारास संमती देत आहे. माझे सर्व पूर्व व सद्य आजार मी स्पष्ट सांगितले असून कुठलीही माहिती दडवलेली नाही.
                    </p>
                  </div>

                  {/* Signatures Footer */}
                  <div className="pt-4 mt-2 border-t border-slate-300 flex justify-between items-end text-xs">
                    <div>
                      <div className="text-[10px] text-slate-600 font-mono">
                        दिनांक: {viewingConsent.date}
                      </div>
                      <div className="text-[9px] text-slate-400">
                        डिजिटली ऑथेंटिकेटेड · Dr. Ghule Dental Care
                      </div>
                    </div>

                    {/* Patient Digital Signature */}
                    <div className="text-center">
                      <div className="h-14 w-44 border-b border-slate-900 flex items-end justify-center mb-0.5 bg-transparent">
                        <img
                          src={viewingConsent.signatureData}
                          alt="Patient Signature"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <p className="text-[10px] font-extrabold text-slate-900 uppercase">
                        रुग्ण / पालकाची स्वाक्षरी
                      </p>
                    </div>

                    {/* Doctor Stamp */}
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
                onClick={() => setViewingConsent(null)}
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
                Print Legal Consent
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