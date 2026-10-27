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
  CheckCircle2,
  Printer,
  Sparkles,
  UserCheck,
  Loader2,
  Download,
  Users,
  Stethoscope,
  Phone,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  ConsentRecord,
  syncPatientsFromCloud,
  getCurrentUserSession,
  getActiveEpisodeId,
  setActiveEpisodeId,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub, directLaunchClinicWhatsApp } from "@/components/UniversalWhatsAppHub";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { detectRequiredConsentForms, CONSENT_TEMPLATES, ConsentTemplateItem } from "@/lib/consentTemplates";

export const Route = createFileRoute("/_authenticated/consents")({
  component: ConsentsPage,
});

const CONSENTS_STORAGE_KEY = "clinic_consents_data";

interface MultiSignatures {
  doctor: string;
  patient: string;
  guardian: string;
}

interface TreatmentItemAnnexure {
  toothNo: string;
  procedure: string;
  cost: number;
}

// 📄 कायदेशीर बहुपानी (Multi-Page) PDF निर्मिती इंजिन
async function generateSignedPdfUrl(
  pdfFileName: string,
  signatures: MultiSignatures,
  signDate: string,
  treatmentItems: TreatmentItemAnnexure[] = [],
  patientDetails?: { name: string; regId: string }
): Promise<string> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // पान १: स्वीकृत उपचार व खर्चाचे अधिकृत ॲनेक्सचर पान
  const annexPage = pdfDoc.addPage([595.28, 841.89]); // A4 Size
  const { width: aWidth, height: aHeight } = annexPage.getSize();

  // लेटरहेड हेडर
  annexPage.drawRectangle({
    x: 35,
    y: aHeight - 65,
    width: aWidth - 70,
    height: 35,
    color: rgb(0.93, 0.95, 0.98),
    borderColor: rgb(0.8, 0.85, 0.92),
    borderWidth: 1,
  });
  annexPage.drawText("DR. GHULE DENTAL CARE - TREATMENT & ESTIMATION ANNEXURE", {
    x: 45,
    y: aHeight - 52,
    size: 11,
    font: fontBold,
    color: rgb(0.12, 0.23, 0.54),
  });

  // रुग्ण तपशील
  annexPage.drawText(`Patient: ${patientDetails?.name || "Patient"} (${patientDetails?.regId || "—"})`, {
    x: 40,
    y: aHeight - 85,
    size: 10,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  annexPage.drawText(`Date: ${signDate}`, {
    x: aWidth - 140,
    y: aHeight - 85,
    size: 10,
    font: fontRegular,
    color: rgb(0.3, 0.3, 0.3),
  });

  // टेबल हेडर
  let curY = aHeight - 115;
  annexPage.drawRectangle({
    x: 35,
    y: curY,
    width: aWidth - 70,
    height: 22,
    color: rgb(0.95, 0.95, 0.96),
  });
  annexPage.drawText("#", { x: 45, y: curY + 6, size: 9, font: fontBold, color: rgb(0.2, 0.2, 0.2) });
  annexPage.drawText("Tooth No.", { x: 75, y: curY + 6, size: 9, font: fontBold, color: rgb(0.2, 0.2, 0.2) });
  annexPage.drawText("Approved Clinical Procedure", { x: 160, y: curY + 6, size: 9, font: fontBold, color: rgb(0.2, 0.2, 0.2) });
  annexPage.drawText("Standard Fee (INR)", { x: aWidth - 145, y: curY + 6, size: 9, font: fontBold, color: rgb(0.2, 0.2, 0.2) });

  let totalEst = 0;
  treatmentItems.forEach((item, index) => {
    curY -= 22;
    totalEst += item.cost;
    annexPage.drawText(String(index + 1), { x: 45, y: curY + 6, size: 9, font: fontRegular });
    annexPage.drawText(item.toothNo || "—", { x: 75, y: curY + 6, size: 9, font: fontBold });
    annexPage.drawText(item.procedure, { x: 160, y: curY + 6, size: 9, font: fontRegular });
    annexPage.drawText(`Rs. ${item.cost.toLocaleString("en-IN")}`, { x: aWidth - 145, y: curY + 6, size: 9, font: fontBold, color: rgb(0.08, 0.45, 0.25) });

    annexPage.drawLine({
      start: { x: 35, y: curY },
      end: { x: aWidth - 35, y: curY },
      color: rgb(0.88, 0.88, 0.88),
      thickness: 0.5,
    });
  });

  // एकूण बेरीज
  curY -= 26;
  annexPage.drawRectangle({
    x: 35,
    y: curY,
    width: aWidth - 70,
    height: 24,
    color: rgb(0.96, 0.98, 0.96),
    borderColor: rgb(0.8, 0.9, 0.8),
    borderWidth: 1,
  });
  annexPage.drawText("TOTAL ESTIMATED TREATMENT CHARGES:", { x: 45, y: curY + 7, size: 9, font: fontBold, color: rgb(0.1, 0.1, 0.1) });
  annexPage.drawText(`Rs. ${totalEst.toLocaleString("en-IN")}`, { x: aWidth - 145, y: curY + 7, size: 10, font: fontBold, color: rgb(0.05, 0.45, 0.2) });

  // कायदेशीर घोषणा
  curY -= 45;
  annexPage.drawText("DECLARATION & INFORMED FINANCIAL CONSENT:", { x: 35, y: curY, size: 9, font: fontBold });
  curY -= 15;
  annexPage.drawText("I have been clearly explained the clinical findings, planned procedures, and estimated fees stated above.", { x: 35, y: curY, size: 8, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
  curY -= 12;
  annexPage.drawText("I hereby accept this treatment schedule and confirm my voluntary informed consent.", { x: 35, y: curY, size: 8, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });

  // स्वाक्षऱ्या (पान १ वर)
  const signY = 65;
  if (signatures.doctor && signatures.doctor.startsWith("data:image")) {
    try {
      const docImg = await pdfDoc.embedPng(signatures.doctor);
      annexPage.drawImage(docImg, { x: 50, y: signY, width: 95, height: 32 });
    } catch (e) {}
  }
  annexPage.drawText("Doctor's Signature", { x: 50, y: 50, size: 8, font: fontBold, color: rgb(0.4, 0.4, 0.4) });

  if (signatures.patient) {
    try {
      const patImg = await pdfDoc.embedPng(signatures.patient);
      annexPage.drawImage(patImg, { x: aWidth / 2 - 45, y: signY, width: 95, height: 32 });
    } catch (e) {}
  }
  annexPage.drawText("Patient's Signature", { x: aWidth / 2 - 45, y: 50, size: 8, font: fontBold, color: rgb(0.4, 0.4, 0.4) });

  if (signatures.guardian) {
    try {
      const guardImg = await pdfDoc.embedPng(signatures.guardian);
      annexPage.drawImage(guardImg, { x: aWidth - 150, y: signY, width: 95, height: 32 });
    } catch (e) {}
  }
  annexPage.drawText("Guardian / Witness", { x: aWidth - 150, y: 50, size: 8, font: fontBold, color: rgb(0.4, 0.4, 0.4) });

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes as any], { type: "application/pdf" });
  return URL.createObjectURL(blob);
}

export function ConsentsPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();
  const isReceptionist = currentSession?.role === "receptionist";
  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [consents, setConsents] = useState<ConsentRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(CONSENTS_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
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

  const [searchTerm, setSearchTerm] = useState("");
  const [viewingConsent, setViewingConsent] = useState<ConsentRecord | null>(null);
  const [embeddedPdfUrl, setEmbeddedPdfUrl] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const [activeSignRole, setActiveSignRole] = useState<"doctor" | "patient" | "guardian">("doctor");
  const [signatures, setSignatures] = useState<MultiSignatures>({
    doctor: "",
    patient: "",
    guardian: "",
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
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
            customFields: c.custom_fields || c.customFields || {},
          }));
          setConsents(formatted);
          localStorage.setItem(CONSENTS_STORAGE_KEY, JSON.stringify(formatted));
        }
      } catch (e) {
        console.error("Consent sync error:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  useEffect(() => {
    const checkAndTrigger = () => {
      const autoOpen = localStorage.getItem("clinic_auto_open_consent");
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_consent");
        handleOpenNewConsent();
      }
    };
    if (!loading && typeof window !== "undefined") {
      checkAndTrigger();
    }
    window.addEventListener("clinic_trigger_consent_modal", checkAndTrigger);
    return () => window.removeEventListener("clinic_trigger_consent_modal", checkAndTrigger);
  }, [loading]);

  const loadSignatureOnCanvas = (dataUrl: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!dataUrl) return;
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0);
    };
    img.src = dataUrl;
  };

  const handleRoleChange = (role: "doctor" | "patient" | "guardian") => {
    if (canvasRef.current) {
      const currentCanvasData = canvasRef.current.toDataURL("image/png");
      setSignatures((prev) => ({ ...prev, [activeSignRole]: currentCanvasData }));
    }
    setActiveSignRole(role);
    setTimeout(() => {
      loadSignatureOnCanvas(signatures[role]);
    }, 50);
  };

  const handleOpenNewConsent = () => {
    setEditingConsentId(null);
    let lockedId = "";
    if (typeof window !== "undefined") {
      lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
    }
    setSelectedPatientId(lockedId);
    if (lockedId) {
      setActivePatientId(lockedId);
    }
    setActiveSignRole("doctor");
    setSignatures({ doctor: "", patient: "", guardian: "" });
    setIsModalOpen(true);
    setTimeout(() => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }, 100);
  };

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

  const startDrawing = (e: any) => {
    if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = activeSignRole === "doctor" ? "#1e40af" : "#0f172a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setIsDrawing(true);
  };

  const draw = (e: any) => {
    if (!isDrawing) return;
    if ("touches" in e) e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.closePath();
    setIsDrawing(false);
    const data = canvas.toDataURL("image/png");
    setSignatures((prev) => ({ ...prev, [activeSignRole]: data }));
  };

  const clearCurrentSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatures((prev) => ({ ...prev, [activeSignRole]: "" }));
  };

  const handleSaveConsent = async (proceedToWorkdone: boolean = false) => {
    if (isSaving) return;
    if (!selectedPatientId) {
      alert("Please select a registered patient.");
      return;
    }
    let finalSignatures = { ...signatures };
    if (canvasRef.current) {
      const activeData = canvasRef.current.toDataURL("image/png");
      finalSignatures[activeSignRole] = activeData;
    }

    const currentPatient = patients.find((p) => String(p.id) === String(selectedPatientId));
    const patientAgeNum = Number(currentPatient?.age || 0);
    const isMinorPatient = patientAgeNum > 0 && patientAgeNum < 18;

    if (isMinorPatient) {
      if (!finalSignatures.guardian && !finalSignatures.patient) {
        alert(`हा रुग्ण (${currentPatient?.name || "Patient"}) अल्पवयीन (${patientAgeNum} वर्षे) आहे.\n\nकायदेशीर संमतीसाठी पालक / संरक्षकाची स्वाक्षरी असणे आवश्यक आहे.`);
        setActiveSignRole("guardian");
        return;
      }
    } else {
      if (!finalSignatures.patient && !finalSignatures.guardian) {
        alert("रुग्णाची किंवा पालकांची स्वाक्षरी असणे आवश्यक आहे.");
        setActiveSignRole("patient");
        return;
      }
    }

    setIsSaving(true);
    try {
      const pat = patients.find((p) => String(p.id) === String(selectedPatientId));
      if (!pat) return;

      let passedTreatmentItems: any[] = [];
      try {
        const rawItems = localStorage.getItem("clinic_active_consent_treatment_items");
        if (rawItems) {
          const parsed = JSON.parse(rawItems);
          if (String(parsed.patientId) === String(pat.id) && Array.isArray(parsed.items)) {
            passedTreatmentItems = parsed.items;
          }
        }
      } catch (err) {}

      const activeTemplates = detectRequiredConsentForms(passedTreatmentItems);
      const consentTitle = activeTemplates.map((t) => t.name).join(" + ") || "General Informed Consent";
      const consentId = editingConsentId || `consent_${Date.now()}`;
      const safeDate = new Date().toISOString().split("T")[0] || "";

      const newConsent: any = {
        id: consentId,
        episodeId: currentEpisodeId || undefined,
        patientId: pat.id,
        patientName: pat.name || "Patient",
        registrationId: pat.registrationId || "—",
        date: safeDate,
        procedureName: consentTitle,
        pdfFileName: "Electronic Multi-Consent",
        signatureData: finalSignatures.patient || "",
        customFields: {
          signatures: finalSignatures,
          treatmentItems: passedTreatmentItems,
        },
      };

      const existing = consents.filter((c) => c.id !== consentId);
      const updatedList = [newConsent, ...existing];
      setConsents(updatedList);
      localStorage.setItem(CONSENTS_STORAGE_KEY, JSON.stringify(updatedList));

      try {
        await supabase.from("consents").upsert({
          id: newConsent.id,
          episode_id: currentEpisodeId || null,
          patient_id: pat.id,
          patient_name: pat.name,
          registration_id: pat.registrationId || "",
          date: newConsent.date,
          procedure_name: consentTitle,
          pdf_file_name: "Electronic Multi-Consent",
          signature_data: finalSignatures.patient,
          custom_fields: { signatures: finalSignatures, treatmentItems: passedTreatmentItems },
        });
      } catch (supaErr) {
        console.warn("Supabase upsert warning:", supaErr);
      }

      setIsModalOpen(false);
      setEditingConsentId(null);

      if (proceedToWorkdone) {
        setActivePatientId(pat.id);
        localStorage.setItem("clinic_active_patient_id", pat.id);
        localStorage.setItem("clinic_auto_open_workdone", "true");
        navigate({ to: "/workdone" });
      }
    } catch (e) {
      console.error("Save consent error:", e);
      alert("Failed to save consent.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenPdfPreview = async (consent: ConsentRecord) => {
    setViewingConsent(consent);
    setIsGeneratingPdf(true);
    setEmbeddedPdfUrl(null);
    try {
      const extraSigns = (consent as any).customFields?.signatures || {};
      const fullSignatures: MultiSignatures = {
        doctor: extraSigns.doctor || "",
        patient: consent.signatureData || "",
        guardian: extraSigns.guardian || "",
      };
      const storedItems = (consent as any).customFields?.treatmentItems || [];
      const url = await generateSignedPdfUrl(
        consent.pdfFileName,
        fullSignatures,
        consent.date,
        storedItems,
        { name: consent.patientName, regId: consent.registrationId }
      );
      setEmbeddedPdfUrl(url);
    } catch (err) {
      console.error("Failed to generate signed PDF overlay:", err);
      alert("Could not render signed PDF preview.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleShareConsentWhatsApp = (consent: ConsentRecord) => {
    const allPts = Array.isArray(patients) ? patients : [];
    const targetKey = String(consent.patientId || consent.registrationId || "").trim();
    let matchedPat = allPts.find(
      (p) => String(p.id).trim() === targetKey || String(p.registrationId || "").trim() === targetKey
    );
    let finalMobile = matchedPat?.mobile || (consent as any).mobile || "";
    finalMobile = String(finalMobile).replace(/\D/g, "");
    if (finalMobile.length > 10) finalMobile = finalMobile.slice(-10);

    if (finalMobile.length !== 10) {
      const entered = prompt("रुग्णाचा १० अंकी WhatsApp नंबर टाका:", "");
      if (!entered) return;
      finalMobile = entered.replace(/\D/g, "").slice(-10);
    }

    const patientToSend: Patient = {
      id: matchedPat?.id || consent.patientId || `pat_${Date.now()}`,
      name: matchedPat?.name || consent.patientName || "Patient",
      registrationId: matchedPat?.registrationId || consent.registrationId || "—",
      mobile: finalMobile,
    } as Patient;

    directLaunchClinicWhatsApp(patientToSend, "digital_consent_ack", {
      consentType: consent.procedureName,
    });
  };

  const handleDeleteConsent = async (id: string) => {
    if (isReceptionist) {
      alert("Only the Dentist can delete legal consent records.");
      return;
    }
    if (!confirm("Are you sure you want to delete this legal consent record?")) return;
    const remaining = consents.filter((c) => c.id !== id);
    setConsents(remaining);
    localStorage.setItem(CONSENTS_STORAGE_KEY, JSON.stringify(remaining));
    try {
      await supabase.from("consents").delete().eq("id", id);
    } catch (e) {}
  };

  const filteredConsents = consents.filter((c) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      c.patientName.toLowerCase().includes(term) ||
      c.registrationId.toLowerCase().includes(term) ||
      c.procedureName.toLowerCase().includes(term) ||
      c.date.includes(term)
    );
  });

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* १. हेडर */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <PenTool className="size-3 text-blue-600" />
            Medico-Legal &amp; Informed Consent
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Digital Consent Forms</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <button
          type="button"
          onClick={handleOpenNewConsent}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
        >
          <Plus className="size-3.5" />
          <span>+ New Patient Consent</span>
        </button>
      </div>

      {/* २. सर्च बार */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search signed consents..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
        />
      </div>

      {/* ३. कन्सेंट्स टेबल */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
            <tr>
              <th className="px-3.5 py-3.5 w-12 text-center">#</th>
              <th className="px-5 py-3.5 min-w-[220px]">Patient Profile</th>
              <th className="px-4 py-3.5">Approved Procedures</th>
              <th className="px-4 py-3.5 text-center">Signatures</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {filteredConsents.map((consent, idx) => {
              const pat = patients.find((p) => String(p.id) === String(consent.patientId));
              const extraSigns = (consent as any).customFields?.signatures || {};
              return (
                <tr key={consent.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">{idx + 1}</td>
                  <td className="px-5 py-3.5">
                    <div className="font-extrabold text-slate-900 text-sm">{pat?.name || consent.patientName}</div>
                    <div className="text-[10px] font-mono text-slate-500">ID: {consent.registrationId} · {consent.date}</div>
                  </td>
                  <td className="px-5 py-3.5 font-bold text-slate-800">
                    <div className="flex items-center gap-1.5">
                      <FileText className="size-3.5 text-indigo-600 shrink-0" />
                      <span>{consent.procedureName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-200">
                      <CheckCircle2 className="size-2.5" /> Signed
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <ActionSuiteButtons
                      onView={() => handleOpenPdfPreview(consent)}
                      onPrint={() => handleOpenPdfPreview(consent)}
                      onShare={() => handleShareConsentWhatsApp(consent)}
                      onDelete={() => handleDeleteConsent(consent.id)}
                      canDelete={!isReceptionist}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ४. मुख्य इलेक्ट्रॉनिक कन्सेंट मोडल */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-5xl rounded-2xl bg-white shadow-2xl border border-slate-300 flex flex-col max-h-[96vh] overflow-hidden text-xs font-sans">
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <PenTool className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    {editingConsentId ? "Edit Digital Consent" : "Digital Touch Consent"}
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Dr. Ghule Dental Care · Signatures (1. Doctor → 2. Patient → 3. Guardian)
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-lg hover:bg-slate-200">
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-white flex flex-col">
              {/* रुग्ण निवड */}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">निवडलेला रुग्ण (Patient Profile)</label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
                    localStorage.setItem("clinic_active_patient_id", e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.registrationId})</option>
                  ))}
                </select>
              </div>

              {/* 🌟 १. सर्वात आधी: स्वीकृत उपचार व खर्चाचे टेबल */}
              {(() => {
                let currentItems: any[] = [];
                let totalCost = 0;
                try {
                  const raw = localStorage.getItem("clinic_active_consent_treatment_items");
                  if (raw) {
                    const parsed = JSON.parse(raw);
                    if (String(parsed.patientId) === String(selectedPatientId) && Array.isArray(parsed.items)) {
                      currentItems = parsed.items;
                      totalCost = parsed.totalCost || 0;
                    }
                  }
                } catch (e) {}

                const activeTemplates = detectRequiredConsentForms(currentItems);
                const isUsingFallback = activeTemplates.some((t) => t.isFallback);

                return (
                  <div className="space-y-4">
                    <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/50 p-4 space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                        <span className="font-extrabold text-xs text-blue-950 uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles className="size-4 text-amber-500" />
                          स्वीकृत उपचार व अंदाजे शुल्क तपशील (Treatment &amp; Cost Annexure)
                        </span>
                        <span className="text-[11px] font-bold font-mono text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                          एकूण ठरलेले शुल्क: ₹{totalCost.toLocaleString("en-IN")}
                        </span>
                      </div>

                      {currentItems.length > 0 ? (
                        <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-2xs">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-100/80 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-700">
                              <tr>
                                <th className="p-2 text-center w-10">#</th>
                                <th className="p-2 w-28 text-center">दात क्र. (Tooth)</th>
                                <th className="p-2">मान्य केलेले उपचार (Procedure)</th>
                                <th className="p-2 text-right w-32">अंदाजे शुल्क (₹)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {currentItems.map((it, idx) => (
                                <tr key={idx} className="hover:bg-slate-50">
                                  <td className="p-2 font-mono text-center text-slate-400 font-bold">{idx + 1}</td>
                                  <td className="p-2 font-mono font-bold text-center text-blue-900 bg-blue-50/50">
                                    #{it.toothNo}
                                  </td>
                                  <td className="p-2 font-bold text-slate-800">{it.procedure}</td>
                                  <td className="p-2 font-mono font-bold text-right text-emerald-700">
                                    ₹{Number(it.cost).toLocaleString("en-IN")}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 italic p-2 bg-white rounded-xl border border-slate-200">
                          ट्रीटमेंट प्लॅनमधून कोणतीही विशिष्ट प्रोसिजर निवडलेली नाही. (General Diagnostic Protocol)
                        </p>
                      )}
                    </div>

                    {/* ⚠️ डॉक्टर चेतावणी */}
                    {isUsingFallback && (
                      <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 shadow-sm flex items-start gap-3">
                        <div className="size-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 font-black text-base shadow-xs">
                          !
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-extrabold text-amber-950 text-xs uppercase tracking-wider">
                            डॉक्टर सूचना: सुरक्षित सामान्य संमती पत्र (General Diagnostic Consent) लागू केले आहे
                          </h4>
                          <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                            ट्रीटमेंट प्लॅनमध्ये कोणतीही विशिष्ट शस्त्रक्रिया (उदा. RCT, Extraction, Crown, Implant) निवडलेली नसल्यामुळे अथवा विशिष्ट फॉर्म न जुळल्यामुळे कायदेशीर संरक्षणासाठी सिस्टीमने आपोआप <strong>&quot;सामान्य तपासणी व दंतोपचार संमती पत्र&quot;</strong> लोड केले आहे.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* 🌟 २. उपचारांनुसार एकामागे एक जोडलेले शुद्ध मराठी कन्सेंट फॉर्म्स */}
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
                      {activeTemplates.map((tpl, tplIdx) => (
                        <div key={tpl.id} className="rounded-2xl border border-slate-300 bg-white p-4 shadow-xs space-y-3">
                          <div className="bg-slate-800 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between">
                            <span>भाग {tplIdx + 1}: {tpl.title}</span>
                            <span className="text-[10px] text-amber-400 uppercase font-mono">कायदेशीर संमती</span>
                          </div>

                          <div className="space-y-1.5 text-[11px] text-slate-700 leading-relaxed">
                            {tpl.content.map((p, pIdx) => (
                              <p key={pIdx}>• {p}</p>
                            ))}
                          </div>

                          <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3 space-y-1 text-[11px] text-rose-950">
                            <strong className="block text-rose-800 font-extrabold uppercase text-[10px]">
                              संभाव्य अडचणी / गुंतागुंत (Complications):
                            </strong>
                            <ul className="list-disc pl-4 space-y-0.5">
                              {tpl.complications.map((c, cIdx) => (
                                <li key={cIdx}>{c}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[10px] text-slate-600">
                            <strong className="text-slate-800 font-bold">रास्त पर्यायी उपचार: </strong>
                            {tpl.alternatives.join(" | ")}
                          </div>

                          {tpl.notes && (
                            <p className="text-[10px] font-bold text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                              ⚠️ {tpl.notes.join(" ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* 🌟 ३. तिन्ही स्वाक्षऱ्यांचा बॉक्स */}
              <div className="rounded-xl border border-indigo-200 bg-slate-50/70 p-4 space-y-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-700 uppercase">स्वाक्षरीकर्ता निवडा:</span>
                    <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5">
                      <button
                        type="button"
                        onClick={() => handleRoleChange("doctor")}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          activeSignRole === "doctor" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Stethoscope className="size-3.5 text-blue-600" />
                        <span>१. डॉक्टर (Doctor)</span>
                        {signatures.doctor && <span className="size-1.5 rounded-full bg-blue-500" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRoleChange("patient")}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          activeSignRole === "patient" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <UserCheck className="size-3.5 text-emerald-600" />
                        <span>२. रुग्ण (Patient) *</span>
                        {signatures.patient && <span className="size-1.5 rounded-full bg-emerald-500" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRoleChange("guardian")}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          activeSignRole === "guardian" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Users className="size-3.5 text-indigo-600" />
                        <span>३. पालक / साक्षीदार</span>
                        {signatures.guardian && <span className="size-1.5 rounded-full bg-indigo-500" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearCurrentSignature}
                    className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    सध्याची सही क्लिअर करा ({activeSignRole})
                  </button>
                </div>

                <div className="relative rounded-xl border-2 border-dashed border-indigo-300 bg-white overflow-hidden shadow-inner w-full flex justify-center">
                  <canvas
                    ref={canvasRef}
                    width={1000}
                    height={200}
                    className="w-full h-[140px] cursor-crosshair touch-none"
                    style={{ touchAction: "none" }}
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                  />
                  {!signatures[activeSignRole] && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-30">
                      <span className="text-xl font-bold text-slate-300 italic">
                        Sign Here ({activeSignRole.toUpperCase()})
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isSaving}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={!selectedPatientId || isSaving}
                  onClick={() => handleSaveConsent(false)}
                  className="rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs inline-flex items-center"
                >
                  {isSaving ? <Loader2 className="size-3.5 mr-1 animate-spin" /> : <Save className="size-3.5 mr-1" />}
                  Save Consent Only
                </button>
                <button
                  type="button"
                  disabled={!selectedPatientId || isSaving}
                  onClick={() => handleSaveConsent(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:from-emerald-700 hover:to-teal-700 cursor-pointer"
                >
                  {isSaving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  <span>Accept &amp; Proceed to Workdone →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ५. व्ह्यू साइन पीडीएफ मोडल */}
      {viewingConsent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3">
          <div className="w-full max-w-5xl h-[94vh] rounded-2xl bg-white shadow-2xl border border-slate-300 flex flex-col overflow-hidden text-xs">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <FileText className="size-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{viewingConsent.procedureName}</h3>
                  <p className="text-[11px] text-slate-500">{viewingConsent.patientName} · {viewingConsent.date}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {embeddedPdfUrl && (
                  <>
                    <a
                      href={embeddedPdfUrl}
                      download={`Signed_${viewingConsent.procedureName}.pdf`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                    >
                      <Download className="size-3.5" />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const iframe = document.getElementById("signed-pdf-iframe") as HTMLIFrameElement;
                        iframe?.contentWindow?.print();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                    >
                      <Printer className="size-3.5" />
                      <span>Print Document</span>
                    </button>
                  </>
                )}
                <button onClick={() => setViewingConsent(null)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
                  <X className="size-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-2 overflow-hidden flex items-center justify-center">
              {isGeneratingPdf ? (
                <div className="flex flex-col items-center gap-3 text-slate-600">
                  <Loader2 className="size-8 animate-spin text-blue-600" />
                  <p className="font-bold text-xs">Generating Multi-Page PDF with Signatures &amp; Estimation...</p>
                </div>
              ) : embeddedPdfUrl ? (
                <iframe id="signed-pdf-iframe" src={embeddedPdfUrl} className="w-full h-full rounded-xl bg-white border border-slate-300" title="Viewer" />
              ) : null}
            </div>
          </div>
        </div>
      )}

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