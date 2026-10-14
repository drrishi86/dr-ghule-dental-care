import { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Languages, Loader2, AlertCircle, FileText, Plus, Trash2, X, Smartphone, Laptop } from "lucide-react";
import { applyMaharashtraOpdLexicon } from "@/lib/maharashtraOpdLexicon";
import { parseMultiFieldVoiceInput } from "@/lib/smartVoiceParser";
import {
  getClinicalTemplates,
  saveClinicalTemplates,
  matchVoiceTemplate,
  ClinicalTemplate,
} from "@/lib/clinicalTemplates";

const WORD_TO_DIGIT_MAP: Record<string, string> = {
  zero: "0", oh: "0", one: "1", won: "1", two: "2", to: "2", too: "2",
  three: "3", four: "4", for: "4", five: "5", six: "6", seven: "7",
  eight: "8", ate: "8", nine: "9",
  शून्य: "0", एक: "1", दोन: "2", तीन: "3", चार: "4", पाच: "5",
  सहा: "6", सात: "7", आठ: "8", नऊ: "9", दहा: "10"
};

const CLINICAL_REPLACEMENTS: [RegExp, string][] = [
  [/\b(route can all|route canal|root can all)\b/gi, "Root Canal"],
  [/\b(pulp it is|pulpitis)\b/gi, "Pulpitis"],
  [/\b(irreversible pulpitis)\b/gi, "Irreversible Pulpitis"],
  [/\b(up duration|obturation)\b/gi, "Obturation"],
  [/\b(working length)\b/gi, "Working Length"],
  [/\b(sodium hypochlorite|naocl)\b/gi, "5% NaOCl"],
  [/\b(edta solution|17% edta)\b/gi, "17% EDTA Solution"],
  [/\b(bioceramic sealer)\b/gi, "Bioceramic Sealer"],
  [/\b(post-obturative restoration, that is por|por)\b/gi, "POR"],
  [/\b(palodent v3 ring|palodent)\b/gi, "Palodent V3"],
  [/\b(3m z350 xt flow|z350)\b/gi, "3M Filtek Z350 XT Flowable"],
  [/\b(third molar extraction)\b/gi, "Third Molar Extraction"]
];

function parseToothNotation(text: string): string {
  return text.replace(
    /\b(?:tooth\s+(?:number\s+)?|teeth\s+)([1-4])\s*([1-8])\b/gi,
    (_, quad, tooth) => `Tooth #${quad}${tooth}`
  );
}

function applyVoicePunctuation(text: string): string {
  const cleaned = text
    .replace(/\b(full stop|period|पूर्णविराम)\b/gi, ".")
    .replace(/\b(comma|स्वल्पविराम)\b/gi, ",")
    .replace(/\b(question mark|प्रश्नचिन्ह)\b/gi, "?")
    .replace(/\b(next line|new line|नवीन ओळ)\b/gi, "\n")
    .replace(/\s+([.,?])/g, "$1");
  return cleaned.replace(/(^\s*|\.\s+|\n\s*)([a-z])/g, (_, prefix, char) => prefix + char.toUpperCase());
}

function applyClinicalVocabulary(text: string): string {
  let processed = applyMaharashtraOpdLexicon(text);
  processed = parseToothNotation(processed);
  for (const [pattern, replacement] of CLINICAL_REPLACEMENTS) {
    processed = processed.replace(pattern, replacement as any);
  }
  return applyVoicePunctuation(processed);
}

function parseSpokenPhoneToDigits(spokenText: string): string {
  const tokens = spokenText.toLowerCase().replace(/[-_]/g, " ").split(/\s+/);
  let result = "";
  for (const token of tokens) {
    if (WORD_TO_DIGIT_MAP[token] !== undefined) {
      result += WORD_TO_DIGIT_MAP[token];
    } else {
      result += token.replace(/\D/g, "");
    }
  }
  return result.replace(/\D/g, "").slice(0, 10);
}

export function GlobalVoiceTyping() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [lang, setLang] = useState<"mr" | "en">("mr"); // मोबाईलसाठी बायडिफॉल्ट अस्खलित मराठी
  const [isMobileDevice, setIsMobileDevice] = useState(false);

  // टेम्पलेट्स व्यवस्थापन
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templates, setTemplates] = useState<ClinicalTemplate[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<ClinicalTemplate | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<any>(null);

  // डिव्हाइस शोधणे (Mobile / Tablet Detection)
  useEffect(() => {
    setTemplates(getClinicalTemplates());
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    ) || window.innerWidth <= 820;
    setIsMobileDevice(isMobile);
  }, []);

  // मोबाईलवर इनपुट बॉक्सचा फोकस सुरक्षित ठेवणे
  useEffect(() => {
    const lockFocusedElement = (e: Event) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA") &&
        !(target as HTMLInputElement).disabled &&
        !(target as HTMLInputElement).readOnly
      ) {
        lastFocusedInputRef.current = target as HTMLInputElement | HTMLTextAreaElement;
      }
    };

    document.addEventListener("focusin", lockFocusedElement, true);
    document.addEventListener("click", lockFocusedElement, true);
    document.addEventListener("touchend", lockFocusedElement, true);

    return () => {
      document.removeEventListener("focusin", lockFocusedElement, true);
      document.removeEventListener("click", lockFocusedElement, true);
      document.removeEventListener("touchend", lockFocusedElement, true);
    };
  }, []);

  const showStatus = (msg: string, duration = 3000) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), duration);
  };

  // ================= 1. मोबाईलसाठी समर्पित Google Web Speech Engine =================
  const startMobileSpeechEngine = (): boolean => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return false;

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = false; // मोबाईलसाठी प्रत्येक वाक्यावर अचूक थांबणे
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.lang = lang === "mr" ? "mr-IN" : "en-IN"; // मराठी (भारत) किंवा इंग्रजी (भारत)

      recognition.onstart = () => {
        setIsRecording(true);
        showStatus(lang === "mr" ? "📱 ऐकत आहे (मराठी)..." : "📱 Listening (English)...");
      };

      recognition.onresult = (event: any) => {
        const text = event.results?.[0]?.[0]?.transcript || "";
        if (text) {
          insertTextIntoTarget(text);
        } else {
          showStatus("आवाज स्पष्ट आला नाही.");
        }
      };

      recognition.onerror = (e: any) => {
        console.warn("Mobile recognition error:", e);
        setIsRecording(false);
        if (e.error === "not-allowed") {
          showStatus("मायक्रोफोन परवानगी नाकारली आहे.");
        }
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      return true;
    } catch (err) {
      console.warn("Native recognition error, falling back:", err);
      return false;
    }
  };

  // ================= 2. लॅपटॉपसाठी Groq Whisper Large-v3 Engine =================
  const startLaptopWhisperEngine = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType || "audio/webm" });
        stream.getTracks().forEach((track) => track.stop());

        if (audioBlob.size < 800) {
          showStatus("आवाज ऐकू आला नाही.");
          return;
        }
        await processAudioWithGroqWhisper(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(250);
      setIsRecording(true);
      showStatus(lang === "mr" ? "💻 Whisper: ऐकत आहे..." : "💻 Whisper: Listening...");
    } catch (err: any) {
      console.warn("Laptop Whisper mic error:", err);
      const fallbackOk = startMobileSpeechEngine();
      if (!fallbackOk) {
        showStatus("मायक्रोफोन सुरू होऊ शकला नाही.");
      }
    }
  };

  // डिव्हाइसनुसार स्वयंचलित इंजिन निवड
  const startRecording = async () => {
    // फोकस असलेला इनपुट बॉक्स लॉक करणे
    const active = document.activeElement;
    if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
      lastFocusedInputRef.current = active as HTMLInputElement | HTMLTextAreaElement;
    }

    if (isMobileDevice) {
      const started = startMobileSpeechEngine();
      if (!started) await startLaptopWhisperEngine();
    } else {
      await startLaptopWhisperEngine();
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
      setIsRecording(false);
      return;
    }

    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processAudioWithGroqWhisper = async (audioBlob: Blob) => {
    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append("file", audioBlob);
      formData.append("language", lang);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const res = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`API error ${res.status}`);
      const data = await res.json();
      const rawText = data.text?.trim() || "";

      if (rawText) {
        insertTextIntoTarget(rawText);
      } else {
        showStatus("काही ऐकू आले नाही.");
      }
    } catch (error) {
      console.error("Whisper error:", error);
      showStatus("व्हॉईस प्रोसेस अयशस्वी.");
    } finally {
      setIsProcessing(false);
    }
  };

  const setNativeValue = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window[element.tagName === "INPUT" ? "HTMLInputElement" : "HTMLTextAreaElement"].prototype,
      "value"
    )?.set;
    if (nativeSetter) {
      nativeSetter.call(element, value);
    } else {
      element.value = value;
    }
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.focus();
  };

  const insertTextIntoTarget = (spokenText: string) => {
    // ०. व्हॉईस टेम्पलेट मॅचिंग
    const matchedTemplate = matchVoiceTemplate(spokenText);
    if (matchedTemplate) {
      const activeEl = (lastFocusedInputRef.current || document.activeElement) as
        | HTMLTextAreaElement
        | HTMLInputElement;
      if (activeEl && (activeEl.tagName === "TEXTAREA" || activeEl.tagName === "INPUT")) {
        const curVal = activeEl.value ? activeEl.value.trim() : "";
        const newVal = curVal ? `${curVal}\n\n${matchedTemplate.content}` : matchedTemplate.content;
        setNativeValue(activeEl, newVal);
        showStatus(`टेम्पलेट लोड झाले: ${matchedTemplate.name}`);
        return;
      }
    }

    // १. मल्टी-फील्ड व्हॉईस कमांड डिटेक्शन (उदा. नाव, वय, फोन)
    const isMultiCommand = /\b(patient|age|mobile|complaint|advise|वय|नाव|तक्रार)\b/i.test(spokenText);
    if (isMultiCommand) {
      const parsed = parseMultiFieldVoiceInput(spokenText);
      let filledAny = false;
      if (parsed.name) {
        const nameEl = document.querySelector<HTMLInputElement>(
          "input[name*='name' i], input[id*='name' i], input[placeholder*='नाव' i], input[placeholder*='name' i], input[placeholder*='First' i]"
        );
        if (nameEl) {
          setNativeValue(nameEl, parsed.name);
          filledAny = true;
        }
      }
      if (parsed.age) {
        const ageEl = document.querySelector<HTMLInputElement>(
          "input[name*='age' i], input[id*='age' i], input[placeholder*='वय' i], input[placeholder*='age' i]"
        );
        if (ageEl) {
          setNativeValue(ageEl, parsed.age);
          filledAny = true;
        }
      }
      if (parsed.mobile) {
        const phoneEl = document.querySelector<HTMLInputElement>(
          "input[type='tel'], input[name*='mobile' i], input[id*='mobile' i], input[name*='phone' i]"
        );
        if (phoneEl) {
          setNativeValue(phoneEl, parsed.mobile);
          filledAny = true;
        }
      }
      if (parsed.complaint) {
        const compEl = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(
          "textarea[name*='complaint' i], textarea[id*='complaint' i], input[name*='complaint' i]"
        );
        if (compEl) {
          setNativeValue(compEl, parsed.complaint);
          filledAny = true;
        }
      }
      if (parsed.notes) {
        const notesEl = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(
          "textarea[name*='note' i], textarea[name*='treatment' i], textarea[id*='treatment' i]"
        );
        if (notesEl) {
          setNativeValue(notesEl, parsed.notes);
          filledAny = true;
        }
      }
      if (filledAny) {
        showStatus("माहिती ऑटो-फिल झाली!");
        return;
      }
    }

    // २. सिंगल फील्डसाठी स्मार्ट फॉलबॅक (Smart Mobile Selection)
    let targetEl = lastFocusedInputRef.current;
    if (!targetEl || !document.body.contains(targetEl)) {
      // जर फोकस सुटला असेल, तर ओपन असलेल्या मोडलमधील पहिला ॲक्टिव्ह टेक्स्ट बॉक्स पकडणे
      targetEl = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        ".fixed input:focus, .fixed textarea:focus, .fixed input:not([disabled]):not([readonly]), input:focus, textarea:focus"
      );
    }

    if (targetEl && (targetEl.tagName === "INPUT" || targetEl.tagName === "TEXTAREA")) {
      const inputType = targetEl.getAttribute("type")?.toLowerCase() || "";
      const inputName = (targetEl.name || "").toLowerCase();
      const inputId = (targetEl.id || "").toLowerCase();
      const placeholder = (targetEl.placeholder || "").toLowerCase();

      const isPhoneInput =
        inputType === "tel" ||
        inputName.includes("mobile") ||
        inputId.includes("mobile") ||
        placeholder.includes("number") ||
        placeholder.includes("digit") ||
        targetEl.maxLength === 10;

      const isNumericOnly =
        inputType === "number" ||
        inputName.includes("age") ||
        inputName.includes("weight") ||
        inputName.includes("fee") ||
        inputName.includes("charge");

      let updatedValue = "";
      if (isPhoneInput) {
        updatedValue = parseSpokenPhoneToDigits(spokenText);
      } else if (isNumericOnly) {
        updatedValue = spokenText.replace(/[^0-9.]/g, "");
      } else {
        const formattedSpoken = applyClinicalVocabulary(spokenText);
        const currentVal = targetEl.value ? targetEl.value.trim() : "";
        let combined = "";
        if (currentVal) {
          combined = currentVal.endsWith("\n")
            ? `${currentVal}${formattedSpoken}`
            : `${currentVal} ${formattedSpoken}`;
        } else {
          combined = formattedSpoken;
        }
        const maxLen = targetEl.maxLength;
        if (maxLen && maxLen > 0) {
          updatedValue = combined.slice(0, maxLen);
        } else {
          updatedValue = combined;
        }
      }
      setNativeValue(targetEl, updatedValue);
      showStatus("टाईप झाले!");
    } else {
      showStatus("कृपया आधी इनपुट बॉक्सवर क्लिक करा.");
    }
  };

  const toggleLanguage = () => {
    setLang((prev) => (prev === "mr" ? "en" : "mr"));
  };

  return (
    <div className="fixed bottom-5 right-5 z-[9999] flex items-center gap-2 font-sans select-none touch-none">
      {/* डिव्हाइस बॅज */}
      <div className="hidden sm:flex items-center gap-1 bg-slate-900/85 px-2 py-1 rounded-full border border-slate-700 text-[10px] text-slate-300 shadow-md">
        {isMobileDevice ? <Smartphone className="size-3 text-emerald-400" /> : <Laptop className="size-3 text-blue-400" />}
        <span>{isMobileDevice ? "Mobile Engine" : "Laptop Whisper"}</span>
      </div>

      {/* क्लिनिकल टेम्पलेट्स बटण */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onTouchStart={(e) => e.preventDefault()}
        onClick={() => setShowTemplateModal(true)}
        title="क्लिनिकल टेम्पलेट्स"
        className="size-8 rounded-full bg-slate-900/85 hover:bg-slate-900 text-white flex items-center justify-center shadow-lg border border-slate-700 cursor-pointer transition active:scale-95"
      >
        <FileText className="size-4 text-emerald-400" />
      </button>

      {/* भाषा बदलण्याचे बटण (मराठी / EN) */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onTouchStart={(e) => e.preventDefault()}
        onClick={toggleLanguage}
        title={`Language: ${lang === "mr" ? "मराठी" : "English"}. Switch`}
        className="px-2.5 py-1.5 rounded-full bg-slate-900/85 hover:bg-slate-900 text-white text-[11px] font-bold shadow-lg backdrop-blur-xs flex items-center gap-1 cursor-pointer border border-slate-700 transition active:scale-95"
      >
        <Languages className="size-3.5 text-amber-400" />
        <span>{lang === "mr" ? "मराठी" : "EN"}</span>
      </button>

      {/* स्टेटस मेसेज */}
      {statusMessage && (
        <span className="bg-amber-600 text-white text-[11px] font-medium px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 animate-fadeIn max-w-[200px] truncate">
          <AlertCircle className="size-3.5 shrink-0" />
          {statusMessage}
        </span>
      )}

      {/* रेकॉर्डिंग स्टेटस इंडिकेटर */}
      {isRecording && (
        <span className="bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg animate-pulse flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-white animate-ping" />
          ऐकत आहे...
        </span>
      )}

      {/* AI प्रोसेसिंग स्टेटस */}
      {isProcessing && (
        <span className="bg-indigo-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5">
          <Loader2 className="size-3.5 animate-spin" />
          टाईप करत आहे...
        </span>
      )}

      {/* मुख्य मायक्रोफोन बटण (Prevent Focus Loss on Mobile Touch) */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onTouchStart={(e) => {
          // मोबाईलवर व्हर्च्युअल कीबोर्ड बंद होऊ नये आणि फोकस राहण्यासाठी
          e.preventDefault();
        }}
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isProcessing}
        title={isRecording ? "थांबवा" : "व्हॉईस टाईपिंग सुरू करा"}
        className={`size-12 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 cursor-pointer ${
          isRecording
            ? "bg-rose-600 text-white scale-110 ring-4 ring-rose-300"
            : isProcessing
            ? "bg-slate-600 text-white opacity-70 cursor-not-allowed"
            : "bg-indigo-600 hover:bg-indigo-700 text-white hover:scale-105 active:scale-95"
        }`}
      >
        {isRecording ? <MicOff className="size-5" /> : <Mic className="size-5" />}
      </button>

      {/* टेम्पलेट्स मोडल */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 text-slate-100 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden font-sans">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-white">क्लिनिकल व्हॉईस टेम्पलेट्स</h3>
                <p className="text-xs text-slate-400">बोलून लोड करण्यासाठी व्हॉईस ट्रिगर्स व प्रोटोकॉल्स.</p>
              </div>
              <button
                onClick={() => {
                  setShowTemplateModal(false);
                  setEditingTemplate(null);
                }}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-4 flex-1 text-sm">
              {editingTemplate ? (
                <div className="space-y-3 bg-slate-800/60 p-4 rounded-xl border border-slate-700">
                  <h4 className="font-semibold text-emerald-400">टेम्पलेट एडिट / नवीन तयार करा</h4>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">नाव</label>
                    <input
                      type="text"
                      value={editingTemplate.name}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">व्हॉईस ट्रिगर्स</label>
                    <input
                      type="text"
                      value={editingTemplate.triggers.join(", ")}
                      onChange={(e) =>
                        setEditingTemplate({
                          ...editingTemplate,
                          triggers: e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                        })
                      }
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">क्लिनिकल मजकूर</label>
                    <textarea
                      rows={5}
                      value={editingTemplate.content}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, content: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-xs text-white focus:outline-emerald-500"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setEditingTemplate(null)}
                      className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-white"
                    >
                      रद्द करा
                    </button>
                    <button
                      onClick={() => {
                        const updated = templates.some((t) => t.id === editingTemplate.id)
                          ? templates.map((t) => (t.id === editingTemplate.id ? editingTemplate : t))
                          : [...templates, editingTemplate];
                        setTemplates(updated);
                        saveClinicalTemplates(updated);
                        setEditingTemplate(null);
                        showStatus("टेम्पलेट सेव्ह झाले!");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium"
                    >
                      सेव्ह करा
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-between items-center pb-2">
                  <span className="text-xs text-slate-400">एकूण टेम्पलेट्स: {templates.length}</span>
                  <button
                    onClick={() =>
                      setEditingTemplate({
                        id: `custom-${Date.now()}`,
                        name: "New Template",
                        triggers: ["load new template"],
                        content: "Clinical procedure details..."
                      })
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    नवीन टेम्पलेट जोडा
                  </button>
                </div>
              )}
              <div className="space-y-2">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 flex items-start justify-between gap-3 hover:border-slate-700 transition"
                  >
                    <div className="space-y-1">
                      <div className="font-semibold text-white flex items-center gap-2">
                        {tpl.name}
                        <span className="text-[10px] bg-slate-700 px-2 py-0.5 rounded text-amber-300">
                          {tpl.triggers[0]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2">{tpl.content}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => setEditingTemplate(tpl)}
                        className="px-2.5 py-1 text-xs rounded bg-slate-700 hover:bg-slate-600 text-white"
                      >
                        एडिट
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`'${tpl.name}' टेम्पलेट डिलीट करायचे का?`)) {
                            const finalUpdated = templates.filter((t) => t.id !== tpl.id);
                            setTemplates(finalUpdated);
                            saveClinicalTemplates(finalUpdated);
                            showStatus("टेम्पलेट डिलीट केले!");
                          }
                        }}
                        className="p-1 text-xs rounded bg-rose-950 hover:bg-rose-900 text-rose-400"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}