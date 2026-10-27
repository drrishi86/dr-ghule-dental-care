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
  Check,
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

const ALL_AVAILABLE_TEMPLATES = [
  { id: "rct", label: "Root Canal (RCT)" },
  { id: "rerct", label: "Re-RCT" },
  { id: "cb", label: "Crown & Bridge" },
  { id: "extraction", label: "Extraction / Surgery" },
  { id: "implant", label: "Dental Implant" },
  { id: "denture", label: "Complete Denture" },
  { id: "resto", label: "Restoration / Capping" },
  { id: "perio_flap", label: "Flap Surgery" },
  { id: "surgical_endo", label: "Surgical Endo" },
  { id: "trauma", label: "Trauma / Splinting" },
  { id: "general", label: "General Diagnostic" },
];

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

  const annexPage = pdfDoc.addPage([595.28, 841.89]);
  const { width: aWidth, height: aHeight } = annexPage.getSize();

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
    totalEst += Number(item.cost) || 0;
    annexPage.drawText(String(index + 1), { x: 45, y: curY + 6, size: 9, font: fontRegular });
    annexPage.drawText(item.toothNo || "—", { x: 75, y: curY + 6, size: 9, font: fontBold });
    annexPage.drawText(item.procedure || "Procedure", { x: 160, y: curY + 6, size: 9, font: fontRegular });
    annexPage.drawText(`Rs. ${(Number(item.cost) || 0).toLocaleString("en-IN")}`, { x: aWidth - 145, y: curY + 6, size: 9, font: fontBold, color: rgb(0.08, 0.45, 0.25) });

    annexPage.drawLine({
      start: { x: 35, y: curY },
      end: { x: aWidth - 35, y: curY },
      color: rgb(0.88, 0.88, 0.88),
      thickness: 0.5,
    });
  });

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

  curY -= 45;
  annexPage.drawText("DECLARATION & INFORMED FINANCIAL CONSENT:", { x: 35, y: curY, size: 9, font: fontBold });
  curY -= 15;
  annexPage.drawText("I have been clearly explained the clinical findings, planned procedures, and estimated fees stated above.", { x: 35, y: curY, size: 8, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });
  curY -= 12;
  annexPage.drawText("I hereby accept this treatment schedule and confirm my voluntary informed consent.", { x: 35, y: curY, size: 8, font: fontRegular, color: rgb(0.3, 0.3, 0.3) });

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

  // Live Treatment Annexure Data
  const [liveTreatmentItems, setLiveTreatmentItems] = useState<TreatmentItemAnnexure[]>([]);
  const [liveTotalCost, setLiveTotalCost] = useState<number>(0);

  // 🧠 मॅन्युअल फॉर्म ओव्हरराइड स्टेट (१-क्लिक ॲड/रिमूव्ह चेकलिस्ट)
  const [selectedTemplateKeys, setSelectedTemplateKeys] = useState<string[]>([]);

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
        } else {
          const localSaved = localStorage.getItem(CONSENTS_STORAGE_KEY);
          if (localSaved) {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed) && parsed.length > 0) setConsents(parsed);
          }
        }
      } catch (e) {
        console.error("Consent sync error:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const refreshActiveTreatmentItems = (patId: string) => {
    let itemsFound: TreatmentItemAnnexure[] = [];
    let costFound = 0;
    try {
      const raw = localStorage.getItem("clinic_active_consent_treatment_items");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (String(parsed.patientId) === String(patId) && Array.isArray(parsed.items)) {
          itemsFound = parsed.items;
          costFound = Number(parsed.totalCost) || 0;
        }
      }
    } catch (e) {}

    setLiveTreatmentItems(itemsFound);
    setLiveTotalCost(costFound);

    // ऑटो-डिटेक्ट करून चेकलिस्टमध्ये कीज सिलेक्ट करणे
    const autoDetected = detectRequiredConsentForms(itemsFound);
    setSelectedTemplateKeys(autoDetected.map((t) => t.id));
  };

  useEffect(() => {
    if (selectedPatientId) {
      refreshActiveTreatmentItems(selectedPatientId);
    }
  }, [selectedPatientId, isModalOpen]);

  useEffect(() => {
    const checkAndTrigger = () => {
      const autoOpen = localStorage.getItem("clinic_auto_open_consent");
      const directEditConsentId = localStorage.getItem("clinic_direct_edit_consent_id");
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || "";
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      if (directEditConsentId) {
        localStorage.removeItem("clinic_direct_edit_consent_id");
        const matchConsent = consents.find((c) => String(c.id) === String(directEditConsentId));
        if (matchConsent) {
          handleEditConsent(matchConsent);
        } else {
          handleOpenNewConsent();
        }
      } else if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_consent");
        handleOpenNewConsent();
      }
    };
    if (!loading && typeof window !== "undefined") {
      checkAndTrigger();
    }
    const handleConsentTrigger = () => checkAndTrigger();
    window.addEventListener("clinic_trigger_consent_modal", handleConsentTrigger);
    return () => window.removeEventListener("clinic_trigger_consent_modal", handleConsentTrigger);
  }, [loading, consents]);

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
      refreshActiveTreatmentItems(lockedId);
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

  const handleEditConsent = (consent: ConsentRecord) => {
    setEditingConsentId(consent.id);
    setSelectedPatientId(consent.patientId);
    setActivePatientId(consent.patientId);
    setCurrentEpisodeId(consent.episodeId || null);

    const storedItems = (consent as any).customFields?.treatmentItems || [];
    if (storedItems.length > 0) {
      setLiveTreatmentItems(storedItems);
      setLiveTotalCost(storedItems.reduce((acc: number, it: any) => acc + (Number(it.cost) || 0), 0));
      const autoDetected = detectRequiredConsentForms(storedItems);
      setSelectedTemplateKeys(autoDetected.map((t) => t.id));
    } else {
      refreshActiveTreatmentItems(consent.patientId);
    }

    const extraSigns = (consent as any).customFields?.signatures || {};
    const loadedSigns: MultiSignatures = {
      doctor: extraSigns.doctor || "",
      patient: consent.signatureData || "",
      guardian: extraSigns.guardian || "",
    };
    setSignatures(loadedSigns);
    setActiveSignRole("doctor");
    setIsModalOpen(true);
    setTimeout(() => {
      loadSignatureOnCanvas(loadedSigns.doctor);
    }, 150);
  };

  const toggleTemplateSelection = (tplId: string) => {
    setSelectedTemplateKeys((prev) => {
      if (prev.includes(tplId)) {
        if (prev.length === 1) return ["general"];
        return prev.filter((id) => id !== tplId);
      } else {
        const cleaned = prev.filter((id) => id !== "general");
        return [...cleaned, tplId];
      }
    });
  };

  const activeElectronicTemplates: ConsentTemplateItem[] = useMemo(() => {
    const list = selectedTemplateKeys.map((k) => CONSENT_TEMPLATES[k]).filter(Boolean);
    if (list.length === 0) return [CONSENT_TEMPLATES.general];
    return list;
  }, [selectedTemplateKeys]);

  const isUsingFallbackTemplate = useMemo(() => {
    return activeElectronicTemplates.some((t) => t.isFallback || t.id === "general");
  }, [activeElectronicTemplates]);

  const getCanvasPoint = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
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
      alert("कृपया आधी नोंदणीकृत रुग्ण निवडा.");
      return;
    }
    let finalSignatures = { ...signatures };
    if (canvasRef.current) {
      const activeData = canvasRef.current.toDataURL("image/png");
      finalSignatures[activeSignRole] = activeData;
    }

    if (!finalSignatures.patient && !finalSignatures.guardian) {
      alert("रुग्णाची किंवा पालकांची स्वाक्षरी असणे आवश्यक आहे.");
      setActiveSignRole("patient");
      return;
    }

    setIsSaving(true);
    try {
      const pat = patients.find((p) => String(p.id) === String(selectedPatientId));
      if (!pat) return;

      const dynamicTitle = activeElectronicTemplates.map((t) => t.name).join(" + ") || "Informed Consent";
      const consentId = editingConsentId || `consent_${Date.now()}`;
      const safeDate = new Date().toISOString().split("T")[0] || "";

      const newConsent: any = {
        id: consentId,
        episodeId: currentEpisodeId || undefined,
        patientId: pat.id,
        patientName: pat.name || "Patient",
        registrationId: pat.registrationId || "—",
        date: safeDate,
        procedureName: dynamicTitle,
        pdfFileName: "Electronic Multi-Consent",
        signatureData: finalSignatures.patient || "",
        customFields: {
          signatures: finalSignatures,
          treatmentItems: liveTreatmentItems,
          templateKeys: selectedTemplateKeys,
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
          procedure_name: dynamicTitle,
          pdf_file_name: "Electronic Multi-Consent",
          signature_data: finalSignatures.patient,
          custom_fields: { signatures: finalSignatures, treatmentItems: liveTreatmentItems },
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
        consent.pdfFileName || "Consent RCT.pdf",
        fullSignatures,
        consent.date,
        storedItems,
        { name: consent.patientName, regId: consent.registrationId }
      );
      setEmbeddedPdfUrl(url);
    } catch (err) {
      console.error("Failed to generate signed PDF preview:", err);
      alert("Could not load signed PDF preview.");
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
      (c.patientName || "").toLowerCase().includes(term) ||
      (c.registrationId || "").toLowerCase().includes(term) ||
      (c.procedureName || "").toLowerCase().includes(term) ||
      (c.date || "").includes(term)
    );
  });

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP HEADER */}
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

      {/* 2. SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search signed consents by Patient Name, Registration ID, Case ID, or Procedure..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
        />
      </div>

      {/* 3. CONSENTS TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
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
                  const extraSigns = (consent as any).customFields?.signatures || {};
                  const hasDoctor = Boolean(extraSigns.doctor);
                  const hasGuardian = Boolean(extraSigns.guardian);
                  return (
                    <tr key={consent.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-3.5 py-3.5 text-center font-mono font-bold text-slate-400">{idx + 1}</td>
                      <td className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          <div className="font-extrabold text-slate-900 text-sm leading-tight">
                            {pat?.name || consent.patientName || "Unknown Patient"}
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
                              ID: {pat?.registrationId || consent.registrationId || "—"}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 font-semibold pt-0.5">
                            📅 Date of Consent: <span className="text-slate-900 font-bold">{consent.date}</span>
                          </div>
                          {consent.episodeId && (
                            <div className="text-[9px] font-mono text-indigo-700 font-bold bg-indigo-50/70 border border-indigo-100 px-1.5 py-0.2 rounded w-fit max-w-[170px] truncate" title={consent.episodeId}>
                              Case: {consent.episodeId.startsWith("ep_") || consent.episodeId.includes("-") ? "1st Visit - Consultation" : consent.episodeId}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-slate-800">
                        <div className="flex items-center gap-1.5">
                          <FileText className="size-3.5 text-indigo-600 shrink-0" />
                          <span>{consent.procedureName}</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 block mt-0.5 truncate max-w-xs">
                          Doc: {consent.pdfFileName || "Electronic Multi-Consent"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="inline-flex flex-col items-center gap-1">
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-200">
                            <CheckCircle2 className="size-2.5" /> Patient Signed
                          </span>
                          <div className="flex items-center gap-1 text-[9px] text-slate-500 font-semibold">
                            {hasDoctor && <span className="bg-blue-50 text-blue-700 px-1 rounded">Doctor</span>}
                            {hasGuardian && <span className="bg-slate-100 px-1 rounded">Guardian</span>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ActionSuiteButtons
                          onView={() => handleOpenPdfPreview(consent)}
                          onEdit={() => handleEditConsent(consent)}
                          onPrint={() => handleOpenPdfPreview(consent)}
                          onShare={() => handleShareConsentWhatsApp(consent)}
                          onDelete={() => handleDeleteConsent(consent.id)}
                          canDelete={!isReceptionist}
                          deleteDescription={`Deleting legal consent record for ${consent.patientName} (${consent.procedureName}) is restricted to the clinic owner. Please enter administrator password:`}
                          viewTitle="View Signed PDF"
                          editTitle="Edit / Re-sign Consent"
                          printTitle="Print Signed Legal PDF"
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

      {/* 4. MODAL: CREATE / EDIT CONSENT */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-5xl rounded-2xl bg-white shadow-2xl border border-slate-300 flex flex-col max-h-[96vh] overflow-hidden text-xs font-sans">
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between shrink-0">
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
              {/* Select Patient */}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">1. Select Patient Profile</label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
                    if (typeof window !== "undefined") {
                      localStorage.setItem("clinic_active_patient_id", e.target.value);
                    }
                    refreshActiveTreatmentItems(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.registrationId})</option>
                  ))}
                </select>
              </div>

              {/* 🌟 UPFRONT TREATMENT & ESTIMATION ANNEXURE TABLE */}
              <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/40 p-4 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between border-b border-blue-200 pb-2">
                  <span className="font-extrabold text-xs text-blue-950 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="size-4 text-amber-500" />
                    1. स्वीकृत उपचार व अंदाजे शुल्क तपशील (Treatment &amp; Cost Annexure)
                  </span>
                  <span className="text-[11px] font-bold font-mono text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                    एकूण शुल्क: ₹{liveTotalCost.toLocaleString("en-IN")}
                  </span>
                </div>

                {liveTreatmentItems.length > 0 ? (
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
                        {liveTreatmentItems.map((it, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="p-2 font-mono text-center text-slate-400 font-bold">{idx + 1}</td>
                            <td className="p-2 font-mono font-bold text-center text-blue-900 bg-blue-50/50">
                              #{it.toothNo}
                            </td>
                            <td className="p-2 font-bold text-slate-800">{it.procedure}</td>
                            <td className="p-2 font-mono font-bold text-right text-emerald-700">
                              ₹{(Number(it.cost) || 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 italic p-2 bg-white rounded-xl border border-slate-200">
                    ट्रीटमेंट प्लॅनमधून कोणतीही विशिष्ट प्रोसिजर निवडलेली नाही. (General Informed Consent Active)
                  </p>
                )}
              </div>

              {/* 🧠 1-क्लिक मॅन्युअल फॉर्म स्विचर / चेकलिस्ट */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-indigo-950 uppercase tracking-wider flex items-center gap-1.5">
                    <Stethoscope className="size-3.5 text-indigo-600" />
                    2. समाविष्ट कन्सेंट फॉर्म्स (क्लिक करून जोडा किंवा काढा):
                  </span>
                  <span className="text-[10px] text-indigo-700 font-bold bg-indigo-100 px-2 py-0.5 rounded-md">
                    {selectedTemplateKeys.length} फॉर्म्स सक्रिय
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_AVAILABLE_TEMPLATES.map((item) => {
                    const isSelected = selectedTemplateKeys.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleTemplateSelection(item.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer border shadow-2xs ${
                          isSelected
                            ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {isSelected && <Check className="size-3 text-white" />}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ⚠️ डॉक्टर चेतावणी */}
              {isUsingFallbackTemplate && (
                <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 shadow-sm flex items-start gap-3">
                  <div className="size-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 font-black text-base shadow-xs">
                    !
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-extrabold text-amber-950 text-xs uppercase tracking-wider">
                      डॉक्टर सूचना: सुरक्षित सामान्य संमती पत्र (General Diagnostic Consent) लागू केले आहे
                    </h4>
                    <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                      विशिष्ट शस्त्रक्रिया निवडलेली नसल्यामुळे अथवा विशिष्ट फॉर्म न जुळल्यामुळे कायदेशीर संरक्षणासाठी <strong>&quot;सामान्य तपासणी व दंतोपचार संमती पत्र&quot;</strong> लोड केले आहे.
                    </p>
                  </div>
                </div>
              )}

              {/* 📜 संपूर्ण सविस्तर कायदेशीर मराठी मसुदा (शब्द न शब्द) */}
              <div className="space-y-5 border-2 border-slate-200 rounded-2xl p-4 bg-slate-50/50">
                <span className="font-black text-slate-800 text-xs uppercase tracking-wider block border-b border-slate-200 pb-2">
                  ३. माहितीपूर्ण कायदेशीर संमती मसुदा (Informed Medico-Legal Consent Terms):
                </span>

                {activeElectronicTemplates.map((tpl, tplIdx) => (
                  <div key={tpl.id || tplIdx} className="rounded-2xl border border-slate-300 bg-white p-4.5 shadow-xs space-y-3.5">
                    <div className="bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between">
                      <span className="text-sm">भाग {tplIdx + 1}: {tpl.title}</span>
                      <span className="text-[10px] text-amber-400 uppercase font-mono tracking-widest">अधिकृत मसुदा</span>
                    </div>

                    {/* सर्व मूळ परिच्छेद */}
                    <div className="space-y-2 text-[11px] text-slate-800 leading-relaxed">
                      {(tpl.paragraphs || (tpl as any).content || []).map((p: string, pIdx: number) => (
                        <p key={pIdx} className="text-justify font-medium leading-relaxed">• {p}</p>
                      ))}
                    </div>

                    {/* अंतर्निहित अडचणी व गुंतागुंत */}
                    {tpl.complications && tpl.complications.length > 0 && (
                      <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3.5 space-y-1.5 text-[11px] text-rose-950">
                        <strong className="block text-rose-900 font-extrabold uppercase text-[11px]">
                          {tpl.complicationsHeader || "उपरोक्त उपचारातील अंतर्निहित अडचणी / गुंतागुंत (Complications):"}
                        </strong>
                        <ul className="space-y-1 pl-1">
                          {tpl.complications.map((c: string, cIdx: number) => (
                            <li key={cIdx} className="leading-relaxed font-medium">{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* पर्यायी उपचार */}
                    {tpl.alternatives && tpl.alternatives.length > 0 && (
                      <div className="bg-slate-100/80 border border-slate-200 rounded-xl p-3 space-y-1.5 text-[11px] text-slate-800">
                        <strong className="text-slate-900 font-extrabold block">
                          {tpl.alternativesHeader || "पर्यायी उपचार:"}
                        </strong>
                        <ul className="space-y-0.5 pl-1">
                          {tpl.alternatives.map((alt: string, altIdx: number) => (
                            <li key={altIdx} className="font-medium">{alt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* विशेष सूचना */}
                    {tpl.importantNotes && tpl.importantNotes.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1 text-[11px] text-amber-950">
                        {tpl.importantNotes.map((note: string, nIdx: number) => (
                          <p key={nIdx} className="font-bold">⚠️ {note}</p>
                        ))}
                      </div>
                    )}

                    </div>
                ))}

                {/* 🌟 सर्व उपचारांसाठी एकत्रित एकच संमती व अधिकार घोषणापत्र (Master Patient Declaration) */}
                <div className="bg-gradient-to-br from-blue-50/90 to-indigo-50/70 border-2 border-blue-300 rounded-2xl p-4.5 space-y-2.5 text-[11px] text-slate-900 shadow-2xs">
                  <div className="flex items-center gap-2 border-b border-blue-200 pb-2">
                    <div className="size-2 rounded-full bg-blue-600" />
                    <strong className="text-blue-950 font-black uppercase text-xs tracking-wider">
                      सर्वसमावेशक संमती व अधिकार घोषणापत्र (Patient Declaration & Attestation):
                    </strong>
                  </div>
                  <div className="space-y-1.5 text-justify leading-relaxed text-slate-800 font-medium">
                    <p>
                      • मला, वरील सर्व प्रस्तावित उपचारपद्धती, त्यांचे स्वरूप, रास्त पर्यायी उपचार आणि त्यांचे संभाव्य परिणाम यांची सविस्तर माहिती डॉक्टरांनी दिलेली आहे. या पूर्ण प्रक्रियेबद्दल माझ्या सर्व शंकांचे निरसन करण्याची संधी मला वेळोवेळी देण्यात आली आहे[cite: 16, 20].
                    </p>
                    <p>
                      • मला उपचारांच्या १००% सफल होण्याची कुठलीही हमी / गॅरंटी देण्यात आलेली नाही[cite: 16, 20].
                    </p>
                    <p>
                      • मी डॉ. अश्विनी हृ. घुले / डॉ. हृषीकेश मं. घुले आणि त्यांचे सहयोगी तज्ञ डॉक्टर (कन्सल्टंट) यांना माझ्यावर / माझ्या नातेवाईकावर सर्व आवश्यक दंतोपचारांस (गरज असल्यास भूल देऊन) स्वखुशीने परवानगी देत आहे[cite: 16, 20]. माझे सर्व शारीरिक आजार (पूर्व व सद्य) आणि त्यासंबंधित उपचारांची संपूर्ण माहिती दिली आहे. मी कुठलीही वैद्यकीय माहिती दडवलेली नाही[cite: 16, 20]. अपूर्ण वैद्यकीय माहितीमुळे माझे उपचार अंशतः / पूर्णतः अयशस्वी होऊ शकतात तसेच अनपेक्षित परिस्थिती उद्भवू शकते याबद्दल मला पूर्ण कल्पना आहे आणि तशा परिस्थितीस पूर्णतः मी जबाबदार असेन[cite: 16, 20].
                    </p>
                    <p>
                      • उपचारादरम्यान काही अनपेक्षित परिस्थिती उद्भवल्यास, मी डॉक्टरांना त्यांना अत्यावश्यक वाटणाऱ्या सर्व उपचारास परवानगी देत आहे[cite: 16, 20].
                    </p>
                    <p>
                      • वैद्यकीय / शास्त्रीय / शैक्षणिक दृष्ट्या उपयुक्त संशोधन म्हणून माझ्यावरील उपचाराची निरीक्षणे / फोटो / ध्वनीचित्रमुद्रण यांस मी संमती देत आहे[cite: 16, 20].
                    </p>
                  </div>
                </div>
              </div>

              {/* DOCTOR SAFETY WARNING BANNER FOR FALLBACK */}
              {isUsingFallbackTemplate && (
                <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 shadow-sm flex items-start gap-3">
                  <div className="size-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 font-black text-base shadow-xs">
                    !
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-extrabold text-amber-950 text-xs uppercase tracking-wider">
                      डॉक्टर सूचना: सुरक्षित सामान्य संमती पत्र (General Diagnostic Consent) लागू केले आहे
                    </h4>
                    <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                      विशिष्ट शस्त्रक्रिया (उदा. RCT, Extraction, Crown) निवडलेली नसल्यामुळे अथवा विशिष्ट फॉर्म न जुळल्यामुळे कायदेशीर संरक्षणासाठी <strong>&quot;सामान्य तपासणी व दंतोपचार संमती पत्र&quot;</strong> लोड केले आहे. आपण वरील बटन्स वापरून हवे ते फॉर्म्स मॅन्युअली जोडू शकता.
                    </p>
                  </div>
                </div>
              )}

              {/* 🌟 UNABRIDGED ELECTRONIC MULTI-PROCEDURE CONSENT CONTENT CONTAINER */}
              <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                {activeElectronicTemplates.map((tpl, tplIdx) => (
                  <div key={tpl.id} className="rounded-2xl border border-slate-300 bg-white p-4 shadow-xs space-y-3">
                    <div className="bg-slate-800 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between">
                      <span>भाग {tplIdx + 1}: {tpl.title}</span>
                      <span className="text-[10px] text-amber-400 uppercase font-mono">कायदेशीर संमती</span>
                    </div>

                    {/* सर्व मूळ परिच्छेद */}
                    <div className="space-y-2 text-[11px] text-slate-800 leading-relaxed font-normal">
                      {(tpl.paragraphs || []).map((p, pIdx) => (
                        <p key={pIdx} className="text-justify">{p}</p>
                      ))}
                    </div>

                    {/* सर्व अंतर्निहित अडचणी व गुंतागुंत */}
                    <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3.5 space-y-1.5 text-[11px] text-rose-950">
                      <strong className="block text-rose-900 font-extrabold uppercase text-[10.5px]">
                        {tpl.complicationsHeader || "संभाव्य अडचणी / गुंतागुंत (Complications):"}
                      </strong>
                      <ul className="space-y-1">
                        {(tpl.complications || []).map((c, cIdx) => (
                          <li key={cIdx} className="leading-relaxed">{c}</li>
                        ))}
                      </ul>
                    </div>

                    {/* पर्यायी उपचार */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 text-[11px] text-slate-700">
                      <strong className="text-slate-900 font-bold block">
                        {tpl.alternativesHeader || "पर्यायी उपचार:"}
                      </strong>
                      <ul className="space-y-0.5">
                        {(tpl.alternatives || []).map((alt, altIdx) => (
                          <li key={altIdx}>{alt}</li>
                        ))}
                      </ul>
                    </div>

                    {/* विशेष सूचना */}
                    {tpl.importantNotes && tpl.importantNotes.length > 0 && (
                      <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3 space-y-1 text-[10.5px] text-amber-950 font-medium">
                        {tpl.importantNotes.map((note, nIdx) => (
                          <p key={nIdx}>• {note}</p>
                        ))}
                      </div>
                    )}

                    {/* कायदेशीर घोषणापत्र (Declaration) */}
                    {tpl.declaration && tpl.declaration.length > 0 && (
                      <div className="bg-blue-50/50 border border-blue-200 rounded-xl p-3 space-y-1.5 text-[10.5px] text-blue-950 leading-relaxed">
                        <strong className="block text-blue-900 font-bold uppercase text-[10px]">
                          संमती व अधिकार घोषणापत्र (Patient Declaration):
                        </strong>
                        {tpl.declaration.map((dec, dIdx) => (
                          <p key={dIdx} className="text-justify">• {dec}</p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* 3-Party Digital Signature Box */}
              <div className="rounded-xl border border-indigo-200 bg-slate-50/70 p-4 space-y-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-700 uppercase">स्वाक्षरीकर्ता निवडा:</span>
                    <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5">
                      <button
                        type="button"
                        onClick={() => handleRoleChange("doctor")}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          activeSignRole === "doctor"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Stethoscope className="size-3.5 text-blue-600" />
                        <span>१. डॉक्टर स्वाक्षरी</span>
                        {signatures.doctor && <span className="size-1.5 rounded-full bg-blue-500" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRoleChange("patient")}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          activeSignRole === "patient"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <UserCheck className="size-3.5 text-emerald-600" />
                        <span>२. रुग्ण स्वाक्षरी</span>
                        {signatures.patient && <span className="size-1.5 rounded-full bg-emerald-500" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRoleChange("guardian")}
                        className={`px-3 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          activeSignRole === "guardian"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Users className="size-3.5 text-indigo-600" />
                        <span>३. पालक / साक्षीदार स्वाक्षरी</span>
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

                {/* Digital Signature Canvas */}
                <div className="relative rounded-xl border-2 border-dashed border-indigo-300 bg-white overflow-hidden shadow-inner w-full flex justify-center">
                  <canvas
                    ref={canvasRef}
                    width={1000}
                    height={200}
                    className="w-full h-[150px] cursor-crosshair touch-none"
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

                {/* Status Badges */}
                <div className="flex items-center gap-4 pt-1.5 text-[11px] text-slate-700 font-bold flex-wrap border-t border-slate-200 mt-2">
                  <span className={signatures.doctor ? "text-blue-700" : "text-slate-600"}>
                    • १. डॉक्टर स्वाक्षरी {signatures.doctor ? "✓ (पूर्ण)" : ""}
                  </span>
                  <span className={signatures.patient ? "text-emerald-700" : "text-slate-600"}>
                    • २. रुग्ण स्वाक्षरी {signatures.patient ? "✓ (पूर्ण)" : ""}
                  </span>
                  <span className={signatures.guardian ? "text-indigo-700" : "text-slate-600"}>
                    • ३. पालक / साक्षीदार स्वाक्षरी {signatures.guardian ? "✓ (पूर्ण)" : ""}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0 flex-wrap">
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
                  disabled={!selectedPatientId || isSaving}
                  onClick={() => handleSaveConsent(false)}
                  className="rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs disabled:opacity-50 disabled:grayscale transition-all inline-flex items-center"
                >
                  {isSaving ? <Loader2 className="size-3.5 mr-1 animate-spin" /> : <Save className="size-3.5 mr-1" />}
                  Save Consent Only
                </button>
                <button
                  type="button"
                  disabled={!selectedPatientId || isSaving}
                  onClick={() => handleSaveConsent(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/20 hover:from-emerald-700 hover:to-teal-700 cursor-pointer disabled:opacity-50 disabled:grayscale transition-all"
                >
                  {isSaving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  <span>{isSaving ? "Processing..." : "Accept & Proceed to Workdone →"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL: VIEW SIGNED ORIGINAL / ANNEXURE PDF */}
      {viewingConsent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3">
          <div className="w-full max-w-5xl h-[94vh] rounded-2xl bg-white shadow-2xl border border-slate-300 flex flex-col overflow-hidden text-xs">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <FileText className="size-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Official Signed Document: {viewingConsent.procedureName}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Patient: {viewingConsent.patientName} ({viewingConsent.registrationId}) · Date: {viewingConsent.date}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {embeddedPdfUrl && (
                  <>
                    <a
                      href={embeddedPdfUrl}
                      download={`Signed_${viewingConsent.pdfFileName || "Consent"}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                    >
                      <Download className="size-3.5" />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const iframe = document.getElementById("signed-pdf-iframe") as HTMLIFrameElement;
                        if (iframe && iframe.contentWindow) {
                          iframe.contentWindow.print();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition cursor-pointer shadow-xs"
                    >
                      <Printer className="size-3.5" />
                      <span>Print Document</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (embeddedPdfUrl && embeddedPdfUrl.startsWith("blob:")) {
                      URL.revokeObjectURL(embeddedPdfUrl);
                    }
                    setViewingConsent(null);
                    setEmbeddedPdfUrl(null);
                  }}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer ml-1"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-2 overflow-hidden flex items-center justify-center">
              {isGeneratingPdf ? (
                <div className="flex flex-col items-center gap-3 text-slate-600">
                  <Loader2 className="size-8 animate-spin text-blue-600" />
                  <p className="font-bold text-xs">Embedding signatures onto exact template positions...</p>
                </div>
              ) : embeddedPdfUrl ? (
                <iframe
                  id="signed-pdf-iframe"
                  src={embeddedPdfUrl}
                  className="w-full h-full rounded-xl border border-slate-300 shadow-inner bg-white"
                  title="Signed Consent PDF Viewer"
                />
              ) : (
                <p className="text-slate-400">Failed to render PDF preview.</p>
              )}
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