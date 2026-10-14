import { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Languages, Loader2, AlertCircle, FileText, Plus, Trash2, X } from "lucide-react";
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

function getSupportedMimeType(): string | undefined {
  if (typeof window === "undefined" || !window.MediaRecorder) return undefined;
  const types = [
    "audio/mp4",
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/aac",
    "audio/ogg;codecs=opus"
  ];
  for (const t of types) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return undefined;
}

export function GlobalVoiceTyping() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [lang, setLang] = useState<"mr" | "en">("mr"); // Default Marathi
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templates, setTemplates] = useState<ClinicalTemplate[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<ClinicalTemplate | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const isFallbackRunningRef = useRef(false);

  useEffect(() => {
    setTemplates(getClinicalTemplates());
  }, []);

  // Track focused field across Desktop and Mobile touches
  useEffect(() => {
    const handleFocus = (e: Event) => {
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

    document.addEventListener("focusin", handleFocus, true);
    document.addEventListener("click", handleFocus, true);
    document.addEventListener("touchend", handleFocus, true);

    return () => {
      document.removeEventListener("focusin", handleFocus, true);
      document.removeEventListener("click", handleFocus, true);
      document.removeEventListener("touchend", handleFocus, true);
    };
  }, []);

  const showStatus = (msg: string, duration = 3500) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), duration);
  };

  const runOfflineFallback = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showStatus("Mobile Speech Recognition uplabdh nahi.");
      return;
    }
    try {
      isFallbackRunningRef.current = true;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = lang === "mr" ? "mr-IN" : "en-IN";
      recognition.onstart = () => {
        setIsRecording(true);
        showStatus("Aaikat ahe...");
      };
      recognition.onresult = (event: any) => {
        const text = event.results?.[0]?.[0]?.transcript || "";
        if (text) insertTextIntoTarget(text);
      };
      recognition.onerror = () => {
        setIsRecording(false);
        isFallbackRunningRef.current = false;
      };
      recognition.onend = () => {
        setIsRecording(false);
        isFallbackRunningRef.current = false;
      };
      recognition.start();
    } catch {
      setIsRecording(false);
      isFallbackRunningRef.current = false;
    }
  };

  const startRecording = async () => {
    // Preserve current focused element before touch steals focus
    const active = document.activeElement;
    if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
      lastFocusedInputRef.current = active as HTMLInputElement | HTMLTextAreaElement;
    }

    if (!navigator.onLine) {
      runOfflineFallback();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mimeType = getSupportedMimeType();
      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const chosenMime = mediaRecorder.mimeType || mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: chosenMime });
        stream.getTracks().forEach((track) => track.stop());

        if (audioBlob.size < 1000) {
          showStatus("Aawaj aaiku aala nahi. Krupaya thode jorat bola.");
          return;
        }
        await processAudioWithGroqWhisper(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(250); // Slice data chunks regularly for mobile stability
      setIsRecording(true);
    } catch (err: any) {
      console.warn("MediaRecorder start failed, falling back to Web Speech:", err);
      runOfflineFallback();
    }
  };

  const stopRecording = () => {
    if (isFallbackRunningRef.current) return;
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
      const timeoutId = setTimeout(() => controller.abort(), 15000);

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
        showStatus("Kahi aaiku aale nahi, punha prayatna kara.");
      }
    } catch (error) {
      console.error("Whisper transcription failed, fallback triggered:", error);
      showStatus("Audio process hou shakla nahi. Punha bola.");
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
    // 0. Template Match Check
    const matchedTemplate = matchVoiceTemplate(spokenText);
    if (matchedTemplate) {
      const activeEl = (lastFocusedInputRef.current || document.activeElement) as
        | HTMLTextAreaElement
        | HTMLInputElement;
      if (activeEl && (activeEl.tagName === "TEXTAREA" || activeEl.tagName === "INPUT")) {
        const curVal = activeEl.value ? activeEl.value.trim() : "";
        const newVal = curVal ? `${curVal}\n\n${matchedTemplate.content}` : matchedTemplate.content;
        setNativeValue(activeEl, newVal);
        showStatus(`Template load jhaale: ${matchedTemplate.name}`);
        return;
      }
    }

    // 1. Multi-Field Auto-Fill Check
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
        showStatus("Auto-fill purna jhaale!");
        return;
      }
    }

    // 2. Single-Field Input with Safe Mobile Fallback
    let targetEl = lastFocusedInputRef.current;
    if (!targetEl || !document.body.contains(targetEl)) {
      // Mobile fallback: find currently open modal's first empty or active field
      targetEl = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        "input:focus, textarea:focus, .fixed input:not([disabled]), .fixed textarea:not([disabled]), input[type='text']:not([disabled])"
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
      showStatus("Text type jhaala!");
    } else {
      showStatus("Input box select kara aani punha bola.");
    }
  };

  const toggleLanguage = () => {
    setLang((prev) => (prev === "mr" ? "en" : "mr"));
  };

  return (
    <div className="fixed bottom-5 right-5 z-[9999] flex items-center gap-2 font-sans select-none touch-none">
      {/* Template Button */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onTouchStart={(e) => e.preventDefault()}
        onClick={() => setShowTemplateModal(true)}
        title="Clinical Templates"
        className="size-8 rounded-full bg-slate-900/85 hover:bg-slate-900 text-white flex items-center justify-center shadow-lg border border-slate-700 cursor-pointer transition"
      >
        <FileText className="size-4 text-emerald-400" />
      </button>

      {/* Language Toggle Button */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onTouchStart={(e) => e.preventDefault()}
        onClick={toggleLanguage}
        title={`Language: ${lang === "mr" ? "मराठी" : "English"}. Switch`}
        className="px-2.5 py-1.5 rounded-full bg-slate-900/85 hover:bg-slate-900 text-white text-[11px] font-bold shadow-lg backdrop-blur-xs flex items-center gap-1 cursor-pointer border border-slate-700 transition"
      >
        <Languages className="size-3.5 text-amber-400" />
        <span>{lang === "mr" ? "मराठी" : "EN"}</span>
      </button>

      {/* Status Messages */}
      {statusMessage && (
        <span className="bg-amber-600 text-white text-[11px] font-medium px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 animate-fadeIn max-w-[200px] truncate">
          <AlertCircle className="size-3.5 shrink-0" />
          {statusMessage}
        </span>
      )}

      {/* Recording Status */}
      {isRecording && (
        <span className="bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg animate-pulse flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-white animate-ping" />
          Aaikat ahe...
        </span>
      )}

      {/* AI Processing Status */}
      {isProcessing && (
        <span className="bg-indigo-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5">
          <Loader2 className="size-3.5 animate-spin" />
          AI Type karat ahe...
        </span>
      )}

      {/* Main Microphone Button */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onTouchStart={(e) => {
          // Prevent mobile keyboard blur
          e.preventDefault();
        }}
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isProcessing}
        title={isRecording ? "Stop & Transcribe" : "Start Voice Typing"}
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

      {/* Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 text-slate-100 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden font-sans">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-white">Clinical Voice Templates</h3>
                <p className="text-xs text-slate-400">Manage voice triggers and protocols.</p>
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
                  <h4 className="font-semibold text-emerald-400">Edit / Add Template</h4>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Template Name</label>
                    <input
                      type="text"
                      value={editingTemplate.name}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Voice Triggers (comma separated)</label>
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
                    <label className="text-xs text-slate-400 block mb-1">Clinical Content</label>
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
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        const updated = templates.some((t) => t.id === editingTemplate.id)
                          ? templates.map((t) => (t.id === editingTemplate.id ? editingTemplate : t))
                          : [...templates, editingTemplate];
                        setTemplates(updated);
                        saveClinicalTemplates(updated);
                        setEditingTemplate(null);
                        showStatus("Template save jhaale!");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-between items-center pb-2">
                  <span className="text-xs text-slate-400">Total Templates: {templates.length}</span>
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
                    Add Template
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
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`'${tpl.name}' template delete karayche ka?`)) {
                            const finalUpdated = templates.filter((t) => t.id !== tpl.id);
                            setTemplates(finalUpdated);
                            saveClinicalTemplates(finalUpdated);
                            showStatus("Template delete kele!");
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