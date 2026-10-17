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
  Edit,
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
  getActiveEpisodeId,
  setActiveEpisodeId,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ActionSuiteButtons } from "@/components/ActionSuiteButtons";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";

export const Route = createFileRoute("/_authenticated/consents")({
  component: ConsentsPage,
});

const PROCEDURE_FORMS = [
  { id: "rct", name: "Root Canal Treatment (RCT)", filename: "Consent RCT.pdf" },
  { id: "rerct", name: "Re-Root Canal Treatment (ReRCT)", filename: "Consent ReRCT.pdf" },
  { id: "extraction", name: "Tooth Extraction / Surgery", filename: "Consent Extraction.pdf" },
  { id: "implant", name: "Dental Implant Surgery", filename: "Consent Implant Marathi.pdf" },
  { id: "c-b", name: "Crown & Bridge (C-B)", filename: "Consent C-B.pdf" },
  { id: "complete_denture", name: "Complete Denture (कवळी)", filename: "Consent Complete Denture.pdf" },
  { id: "perio_flap", name: "Periodontal Flap Surgery", filename: "Consent Periodontal Flap Surgery.pdf" },
  { id: "surgical_endo", name: "Surgical Endodontics", filename: "Consent Surgical Endodontics.pdf" },
  { id: "resto", name: "Restorative Fillings (Resto)", filename: "Consent Resto.pdf" },
  { id: "trauma", name: "Dental Trauma & Management", filename: "Consent Trauma.pdf" },
];

const CONSENTS_STORAGE_KEY = "clinic_consents_data";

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

  // Sync Logic with Cloud & LocalStorage Fallback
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
          }));
          setConsents(formatted);
          localStorage.setItem(CONSENTS_STORAGE_KEY, JSON.stringify(formatted));
        } else {
          const localSaved = localStorage.getItem(CONSENTS_STORAGE_KEY);
          if (localSaved) {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setConsents(parsed);
            }
          }
        }
      } catch (e) {
        console.error("Failed to sync consents:", e);
        const localSaved = localStorage.getItem(CONSENTS_STORAGE_KEY);
        if (localSaved) {
          try {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed) && parsed.length > 0) setConsents(parsed);
          } catch (_) {}
        }
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const handleOpenNewConsent = () => {
    setEditingConsentId(null);
    let lockedId = "";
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

      // १. LocalStorage मध्ये तत्काळ सुरक्षित सेव्ह
      const existing = consents.filter((c) => c.id !== consentId);
      const updatedList = [newConsent, ...existing];
      setConsents(updatedList);
      localStorage.setItem(CONSENTS_STORAGE_KEY, JSON.stringify(updatedList));

      // २. Supabase क्लाउड सिंक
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
        console.warn("Direct supabase upsert warning:", supaErr);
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
    const remaining = consents.filter((c) => c.id !== id);
    setConsents(remaining);
    localStorage.setItem(CONSENTS_STORAGE_KEY, JSON.stringify(remaining));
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

  // Dynamic Clinical Consent Text Generator for all 10 Forms
  const renderConsentFullText = (c: ConsentRecord) => {
    const proc = (c.procedureName || "").toLowerCase();
    const doc = (c.pdfFileName || "").toLowerCase();

    // 1. EXTRACTION & SURGERY
    if (proc.includes("extraction") || doc.includes("extraction")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            दंतशल्योपचारांमधे मर्यादित भागापुरती भूल देऊन दात काढला जातो. आवश्यक असल्यास (परिस्थितीनुसार) हिरडी/हाड कापणे किंवा टाके देण्याची गरज पडू शकते. सदर प्रक्रियेनंतर शस्त्रक्रिया झालेल्या ठिकाणी ३-५ दिवस सौम्य वेदना/सूज असणे साधारण लक्षण आहे. यादरम्यान दिलेला औषधोपचार सूचनेनुसार घेणे आवश्यक आहे.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">संभाव्य धोके / गुंतागुंत (Inherent Risks):</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>१. कोविड कॉम्प्लीकेशंसमुळे ऑस्टिओमायलायटिस, म्युकोरमायकॉसिस बळावणे.</p>
              <p>२. शस्त्रक्रिया झालेल्या भागाची स्वच्छता न राखल्यास सूज व इन्फेक्शन होणे.</p>
              <p>३. ओठाच्या कोपऱ्याची त्वचा ओढली जाणे किंवा अल्सर होणे.</p>
              <p>४. काही काळासाठी तोंड कमी उघडणे.</p>
              <p>५. रक्त गोठण्यास वेळ लागणे (वैद्यकीय उपचाराची गरज भासणे).</p>
              <p>६. दात काढलेल्या ठिकाणी पुरेसा रक्तपुरवठा नसणे (Dry Socket) व तीव्र वेदना.</p>
              <p>७. भूल दिलेल्या ठिकाणी चावले जाणे / अल्सर येणे (Anaesthetic Complication).</p>
              <p>८. इजा टाळण्यासाठी मुळाचा छोटासा तुकडा तसाच ठेवणे.</p>
              <p>९. मॅक्सिलरी सायनसमध्ये संपर्क स्थापित होणे किंवा मुळाचा तुकडा सायनसमध्ये जाणे.</p>
              <p>१०. ओठ/जीभ यांना तात्पुरता किंवा क्वचित प्रसंगी कायमस्वरूपी बधीरपणा.</p>
              <p>११. शेजारील दाताची कॅप/फिलिंग निघणे.</p>
              <p>१२. खालचा जबडा फ्रॅक्चर होणे.</p>
              <p>१३. भूल व औषधोपचारास अनपेक्षित ॲलर्जी किंवा प्रतिसाद येणे.</p>
            </div>
          </div>
          <div className="text-[10px]">
            <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
            <p>१. रूट कॅनाल उपचार · २. दात काढणे व डेंटल इम्प्लांट/ब्रिज बसवणे · ३. दात काढणे व न बसवणे · ४. काहीही उपचार न करणे · ५. उपचार नाही.</p>
          </div>
        </div>
      );
    }

    // 2. DENTAL IMPLANT SURGERY
    if (proc.includes("implant") || doc.includes("implant")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            पडलेल्या किंवा गमावलेल्या दाताच्या जागी नवीन दात बसवण्यासाठी अँकर (भक्कम आधार) म्हणून किंवा क्राउन (कॅप), ब्रिज किंवा कवळी घट्ट बसवण्यासाठी जबड्यात शस्त्रक्रियेद्वारे एंडोस्टियल रूट फॉर्म स्ट्रक्चर्स (इम्प्लांट्स) बसवले जातात. इम्प्लांटचा वापर सुरू करण्यापूर्वी ते किमान तीन महिने हिरड्यांखाली झाकलेले राहणे आवश्यक असू शकते.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">शस्त्रक्रियेचे अंगभूत धोके व गुंतागुंत (Implant Risks):</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>A. शस्त्रक्रियेनंतर अस्वस्थता, वेदना व सूज जाणवणे.</p>
              <p>B. दीर्घकाळ किंवा अतिप्रमाणात रक्तस्त्राव होणे.</p>
              <p>C. शेजारील दात व हिरड्यांना इजा पोहोचणे.</p>
              <p>D. इम्प्लांटच्या सभोवतालच्या मऊ ऊतकांमध्ये संसर्ग (Infection) होणे.</p>
              <p>E. तोंडाचे कोपरे ताणले जाणे किंवा जखम (Bruising) होणे.</p>
              <p>F. जबड्याच्या सांध्यावरील (TMJ) ताणामुळे तोंड कमी उघडणे.</p>
              <p>G. मज्जातंतूंच्या (Nerves) शाखांना इजा होऊन ओठ/जीभ/गाल तात्पुरता किंवा कायमस्वरूपी बधिर होणे.</p>
              <p>H. सायनसमध्ये छिद्र पडणे (सायनस लिफ्ट व बोन ग्राफ्टिंग दरम्यान).</p>
              <p>I. जबड्याचे हाड फ्रॅक्चर होणे.</p>
              <p>J. इम्प्लांट सभोवतालचे हाड झिजणे किंवा शरीराने इम्प्लांट नाकारल्यामुळे (Rejection) ते निकामी होणे.</p>
              <p>K. धूम्रपान किंवा तंबाखूमुळे इम्प्लांट निकामी होण्याचा धोका वाढणे.</p>
            </div>
          </div>
          <p className="text-[10px] italic">
            * धूम्रपान इम्प्लांटच्या यशासाठी घातक आहे. मी शस्त्रक्रियेनंतर किमान ३ आठवडे सर्व प्रकारच्या तंबाखूजन्य पदार्थांचा वापर पूर्णपणे बंद ठेवण्यास सहमत आहे.
          </p>
        </div>
      );
    }

    // 3. CROWN & BRIDGE (C-B)
    if (proc.includes("crown") || proc.includes("bridge") || doc.includes("c-b")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            कॅप/ब्रिज उपचारादरम्यान दाताचे बाह्य आवरण कॅपच्या जाडीपुरते आवश्यकतेनुसार कमी केले जाते. परिस्थितीनुसार आधार देणाऱ्या दाताची रूट कॅनाल ट्रीटमेंट करणे आवश्यक ठरू शकते. कॅप/ब्रिजचे आयुष्य त्याने आधार घेतलेल्या दाताइतकेच असते; आधार देणारा दात किडल्यास किंवा कमकुवत झाल्यास पूर्ण ब्रीज निकामी होऊ शकतो.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">अंतर्निहित अडचणी (Inherent Complications):</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>१. नियमित स्वच्छता न राखल्यास संबंधित दात पुन्हा किडणे किंवा हिरड्यांचा आजार बळावणे.</p>
              <p>२. अतिदाबामुळे सिरॅमिक थर तुटणे व आतील मेटल उघडे पडणे.</p>
              <p>३. दाताची उंची कमी असल्यास कॅप वारंवार निघणे.</p>
              <p>४. रूट कॅनाल उपचाराशिवाय कॅप केलेल्या दाताला सळसळ किंवा झिणझिण्या जाणवणे.</p>
              <p>५. जुनी कॅप काढताना दात तुटणे किंवा उर्वरित दात किडलेला आढळणे.</p>
              <p>६. भूल व औषधोपचारास अनपेक्षित प्रतिसाद येणे किंवा अल्सर येणे.</p>
            </div>
          </div>
          <div className="text-[10px]">
            <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
            <p>१. Re-RCT · २. दात काढणे व इम्प्लांट/ब्रिज/कवळी बसवणे · ३. दात न बसवणे · ४. उपचार न करणे.</p>
          </div>
        </div>
      );
    }

    // 4. COMPLETE DENTURE (कवळी)
    if (proc.includes("denture") || doc.includes("denture")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            दातांची कवळी हा नैसर्गिक दातांना मर्यादित क्षमतेत उत्तम पर्याय आहे. उपलब्ध हाडांचे विविध टप्प्यांत माप घेऊन चावण्या-बोलण्यास योग्य साचा बनवला जातो. वयोमानानुसार हाडाची झीज होते व कवळी सैल पडू शकते, ज्यामुळे ठराविक वर्षानंतर नवीन कवळी बनवावी लागते.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">अंतर्निहित अडचणी व मर्यादा:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>१. सततच्या जिभेच्या हालचालीमुळे वरच्या कवळीच्या तुलनेत खालची कवळी सैल वाटणे.</p>
              <p>२. सुरुवातीस कवळी टोचणे व तोंडात व्रण पडणे.</p>
              <p>३. टणक अन्नपदार्थ खाल्ल्यास कवळी तुटणे किंवा झिजणे.</p>
              <p>४. कवळी रात्री पाण्यात न ठेवल्यास मापात सूक्ष्म बदल होणे.</p>
              <p>५. कवळीशी जुळवून घेण्यास काही आठवड्यांचा सराव आवश्यक असणे.</p>
            </div>
          </div>
          <div className="text-[10px]">
            <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
            <p>१. टूथ-सपोर्टेड ओव्हर डेंचर · २. इम्प्लांट-सपोर्टेड कवळी · ३. कास्ट पार्शियल डेंचर · ४. उपचार नाही.</p>
          </div>
        </div>
      );
    }

    // 5. PERIODONTAL FLAP SURGERY
    if (proc.includes("perio") || proc.includes("flap") || doc.includes("flap")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            दातांच्या मुळांना आधार देणारे Periodontal Fibres, हाड व हिरड्या जंतुसंसर्गाने खराब झाल्यास दात हलतात. पहिल्या टप्प्यात स्केलिंग/क्युरेटेज व दुसऱ्या टप्प्यात भूल देऊन हिरडी उचलून (Flap) आतील खोलवरचे इन्फेक्शन साफ केले जाते व टाके घातले जातात. शस्त्रक्रियेनंतर ३-४ दिवस सूज असणे स्वाभाविक आहे.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">अंतर्निहित अडचणी:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>१. योग्य निगा न राखल्यास इन्फेक्शन पुन्हा उद्भवणे.</p>
              <p>२. मधुमेह असल्यास रक्तातील साखर वाढून दात पुन्हा सैल होणे.</p>
              <p>३. तंबाखू, गुटखा, सिगारेट सेवनामुळे आजार बळावणे.</p>
              <p>४. दर ३ ते ६ महिन्यांनी नियमित तपासणीची आवश्यकता असणे.</p>
              <p>५. प्रगत आजारात उपचार ५ ते १०% असफल होण्याची शक्यता असणे.</p>
            </div>
          </div>
          <div className="text-[10px]">
            <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
            <p>१. दात काढणे · २. कृत्रिम कवळी · ३. उपचार नाही.</p>
          </div>
        </div>
      );
    }

    // 6. RESTORATION & PULP CAPPING
    if (proc.includes("resto") || doc.includes("resto")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            दाताच्या पहिल्या व दुसऱ्या थरातील कीड काढून पक्के सिमेंट भरले जाते. कीड गाभ्याजवळ असल्यास नस सुरक्षित ठेवण्यासाठी Vital Pulp Therapy (Direct/Indirect Pulp Capping) द्वारे रूट कॅनाल टाळण्याचा मर्यादित प्रयत्न केला जातो. परंतु भविष्यात वेदना झाल्यास रूट कॅनाल उपचार अनिवार्य ठरतो.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">अंतर्निहित अडचणी:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>१. अतिदाबामुळे सिमेंट तुटणे किंवा निघणे.</p>
              <p>२. उपचारादरम्यान किंवा उपचारानंतर दात/मूळ तुटणे.</p>
              <p>३. कीड काढल्यानंतर उर्वरित नैसर्गिक दात कमकुवत असणे.</p>
              <p>४. काही काळासाठी तोंड कमी उघडणे किंवा सळसळ होणे.</p>
              <p>५. संसर्ग गाभ्यात पसरल्यास रूट कॅनालची गरज उद्भवणे.</p>
            </div>
          </div>
          <div className="text-[10px]">
            <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
            <p>१. परत सिमेंट भरणे · २. कॅप (Inlay/Onlay/Crown) बसवणे · ३. रूट कॅनाल उपचार · ४. दात काढणे.</p>
          </div>
        </div>
      );
    }

    // 7. SURGICAL ENDODONTICS (APICOECTOMY)
    if (proc.includes("surgical") || doc.includes("surgical")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            दाताच्या मुळाभोवती जुन्या संसर्गामुळे गळू (Cyst) किंवा गाठ (Granuloma) झाल्यास केवळ रूट कॅनाल पुरेसे नसते. अशा वेळी भूल देऊन शस्त्रक्रियेद्वारे गळू काढणे (Periapical Curettage) व मुळाचे टोक कापणे (Apicoectomy) अनिवार्य ठरते. शस्त्रक्रियेनंतर ३-५ दिवस वेदना व सूज असणे सामान्य लक्षण आहे.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">अंतर्निहित अडचणी:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>१. काही Cystic Lesions पुन्हा उद्भवण्याची (Recurrence) शक्यता असणे.</p>
              <p>२. जखमेची स्वच्छता न राखल्यास इन्फेक्शन बळावणे.</p>
              <p>३. मॅक्सिलरी सायनसमध्ये संपर्क प्रस्थापित होणे.</p>
              <p>४. शेजारील नसांना ताण पडून तात्पुरता बधीरपणा येणे.</p>
              <p>५. सदरील परिस्थितीत भविष्यात दात काढावा लागणे.</p>
            </div>
          </div>
          <div className="text-[10px]">
            <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
            <p>१. दात काढणे व इम्प्लांट/ब्रिज बसवणे · २. दात न बसवणे · ३. उपचार नाही.</p>
          </div>
        </div>
      );
    }

    // 8. TRAUMA MANAGEMENT
    if (proc.includes("trauma") || doc.includes("trauma")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            अपघातामध्ये दात, ओठ, गाल, जीभ किंवा जबड्याचे हाड यांना मार लागून दात हलणे, तुटणे किंवा उपटला जाणे शक्य असते. मार लागलेला दात तारेने किंवा कंपोझिटने स्थिर (Splint) केला जातो. अपघाताचे काही परिणाम (दात काळा पडणे, मुळाभोवती गळू होणे, मूळ झिजणे) बऱ्याच काळानंतर दिसू शकतात, त्यामुळे नियमित फॉलो-अप आवश्यक आहे.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">अंतर्निहित अडचणी:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>१. स्थिर केलेला दात पुन्हा हलणे किंवा हाडाशी चिकटणे (Ankylosis).</p>
              <p>२. मुळाची झीज (Root Resorption) होऊन दात गमवावा लागणे.</p>
              <p>३. तुटलेल्या दातास नंतर रूट कॅनाल उपचाराची आवश्यकता भासणे.</p>
              <p>४. जबडा फ्रॅक्चर असल्यास अतिरिक्त शस्त्रक्रियेची गरज असणे.</p>
              <p>५. उपचारास शरीराने अनपेक्षित प्रतिसाद देणे.</p>
            </div>
          </div>
          <div className="text-[10px]">
            <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
            <p>१. रूट कॅनाल · २. Apicoectomy शस्त्रक्रिया · ३. दात काढणे व इम्प्लांट बसवणे · ४. उपचार नाही.</p>
          </div>
        </div>
      );
    }

    // 9. Re-RCT
    if (proc.includes("rerct") || doc.includes("rerct")) {
      return (
        <div className="space-y-1.5 text-justify">
          <p className="font-medium">
            पूर्वी केलेल्या रूट कॅनाल दाताला पुन्हा संसर्ग झाल्यास दात वाचवण्यासाठी Re-RCT केला जातो. यामध्ये जुनी कॅप, सिमेंट व पूर्वी भरलेली कृत्रिम नस (Gutta Percha) सुरक्षितपणे काढून मुळाचे पुनर्निर्जंतुकीकरण करून पुन्हा कायमस्वरूपी नस भरली जाते. जुने साहित्य काढणे अत्यंत जिकिरीचे व कठीण असते.
          </p>
          <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
            <p className="font-bold underline uppercase mb-0.5">अंतर्निहित अडचणी:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
              <p>१. नसा पूर्णपणे किंवा अर्धवट बंद (Calcified/Block) असणे.</p>
              <p>२. जुनी तुटलेली सुई मुळात असणे किंवा काढताना अडथळा येणे.</p>
              <p>३. जुनी कॅप काढताना उर्वरित दात तुटणे किंवा किडलेला आढळणे.</p>
              <p>४. उपचारादरम्यान किंवा नंतर दात/मूळ तुटणे.</p>
              <p>५. उपचार ५ ते १०% अयशस्वी होण्याची शक्यता असणे.</p>
            </div>
          </div>
          <div className="text-[10px]">
            <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
            <p>१. Apicoectomy शस्त्रक्रिया · २. दात काढणे व इम्प्लांट/ब्रिज बसवणे · ३. दात न बसवणे · ४. उपचार नाही.</p>
          </div>
        </div>
      );
    }

    // 10. DEFAULT: ROOT CANAL TREATMENT (RCT)
    return (
      <div className="space-y-1.5 text-justify">
        <p className="font-medium">
          दाताचा गाभा हा रक्तवाहिन्या, मज्जातंतू, पेशी यांनी बनलेला असतो. रूट कॅनाल उपचारादरम्यान जंतूसंसर्ग झालेला हा भाग सूक्ष्म सुई, जंतुनाशक औषधे वापरून निर्जंतुक केला जातो व कृत्रिम नस (Gutta Percha) आणि सिमेंट वापरून स्थायी स्वरुपात भरला जातो.
        </p>
        <div className="border-l-2 border-slate-900 pl-2 py-0.5 text-[10.5px]">
          <p className="font-bold underline uppercase mb-0.5">अंतर्निहित अडचणी (Inherent Complications):</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 leading-tight">
            <p>१. कोविड कॉम्प्लीकेशंसमुळे ऑस्टिओमायलायटिस, म्युकोरमायकॉसिस बळावणे.</p>
            <p>२. कीड/जुनी फिलिंग/वयानुरूप बदलांमुळे नसा पूर्णपणे/अर्धवट बंद (Block) असणे.</p>
            <p>३. मुळातील जटील रचनेमुळे सूक्ष्म सुई (एन्डोडोंटीक फाईल) तुटणे व बाधा येणे.</p>
            <p>४. सदरील परिस्थितीत दात काढण्याची गरज उद्भवणे.</p>
            <p>५. रूट कॅनाल फिलिंग किंवा तुटलेली सूक्ष्म सुई मुळाबाहेर जाणे.</p>
            <p>६. कीड काढल्यानंतर उर्वरित दात कमकुवत असणे व तुटणे.</p>
            <p>७. उपचारादरम्यान किंवा उपचारानंतर दुखणे किंवा सूज येणे.</p>
            <p>८. जुनी कॅप काढताना दात तुटणे किंवा किडलेला आढळणे.</p>
            <p>९. खालच्या दाढेच्या उपचारात ओठ/जीभ यांना तात्पुरता/कायमस्वरूपी बधीरपणा.</p>
            <p>१०. काही काळासाठी तोंड कमी उघडणे किंवा अल्सर येणे.</p>
            <p className="sm:col-span-2 font-semibold">११. उपचार पूर्णपणे असफल होणे (५ ते १०% शक्यता).</p>
          </div>
        </div>
        <div className="text-[10px]">
          <p className="font-bold underline uppercase">पर्यायी उपचार:</p>
          <p>१. Re-RCT · २. Apicoectomy शस्त्रक्रिया · ३. दात काढणे व डेंटल इम्प्लांट/ब्रिज बसवणे · ४. दात न बसवणे · ५. उपचार नाही.</p>
        </div>
      </div>
    );
  };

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
                          printTitle="Print Medico-Legal Consent"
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
          <div className="w-full max-w-5xl rounded-2xl bg-card shadow-2xl border border-border flex flex-col max-h-[96vh] overflow-hidden text-xs font-sans">
            <div className="p-4 sm:p-5 border-b border-border bg-slate-50/70 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <PenTool className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-foreground">
                    {editingConsentId ? "Edit Digital Consent" : "Digital Touch Consent"}
                  </h2>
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
                  Please use your finger or stylus to sign inside the box below to acknowledge the consent document.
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
                  <span>{isSaving ? "Processing..." : "Accept & Proceed to Workdone →"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL: VIEW / PRINT SIGNED FULL MEDICO-LEGAL CONSENT */}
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

                  {/* Standardized Title Bar */}
                  <div className="-mt-3 mb-2 py-1 border-y-2 border-slate-900 text-center font-black uppercase tracking-wider text-xs bg-transparent flex justify-between px-2">
                    <span>माहितीपूर्ण संमती पत्र | {viewingConsent.procedureName}</span>
                    <span className="font-mono text-[10px]">DOC: {viewingConsent.pdfFileName}</span>
                  </div>

                  {/* Dynamic Procedure Legal Content */}
                  {renderConsentFullText(viewingConsent)}

                  {/* Common Undertakings from Clinic Forms */}
                  <div className="border border-slate-400 p-1.5 rounded space-y-1 text-[10px] font-medium mt-2">
                    <p>
                      • उपचार नियोजित वेळेत पूर्ण न केल्यामुळे किंवा अपूर्ण राहिल्यामुळे होणाऱ्या गुंतागुंतीची आणि वाढीव उपचारशुल्काची जबाबदारी रुग्णाची असून रुग्णालय जबाबदार राहणार नाही.
                    </p>
                    <p>
                      • उपचारांच्या १००% सफल होण्याची कोणतीही हमी / गॅरंटी दिलेली नाही. माझे सर्व शारीरिक आजार (पूर्व व सद्य) मी स्पष्ट सांगितले असून कुठलीही माहिती दडवलेली नाही.
                    </p>
                  </div>

                  {/* Signatures Footer */}
                  <div className="pt-3 mt-2 border-t border-slate-300 flex justify-between items-end text-xs">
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