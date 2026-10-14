import { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Languages, Loader2, AlertCircle } from "lucide-react";
import { applyMaharashtraOpdLexicon } from "@/lib/maharashtraOpdLexicon";
import { parseMultiFieldVoiceInput } from "@/lib/smartVoiceParser";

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
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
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
  const [lang, setLang] = useState<"mr" | "en">("en");
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const isFallbackRunningRef = useRef(false);

  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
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

    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, []);

  const showStatus = (msg: string, duration = 3000) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), duration);
  };

  const runOfflineFallback = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showStatus("इंटरनेट नाही आणि ब्राऊझर ऑफलाइन व्हॉइस सपोर्ट करत नाही.");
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
        showStatus("ऑफलाइन मोड: ऐकत आहे...");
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
        await processAudioWithGroqWhisper(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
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
      const timeoutId = setTimeout(() => controller.abort(), 10000);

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
      }
    } catch (error) {
      console.error("Whisper transcription failed, fallback triggered:", error);
      showStatus("क्लाउड व्हॉइस अयशस्वी. कृपया पुन्हा बोला.");
    } finally {
      setIsProcessing(false);
    }
  };

  // इनपुट व्हॅल्यू अचूकपणे सेट करण्यासाठी हेल्पर फंक्शन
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
    // १. मल्टी-फील्ड व्हॉइस कमांड डिटेक्शन
    const isMultiCommand = /\b(patient|age|mobile|complaint|advise|वय|नाव)\b/i.test(spokenText);

    if (isMultiCommand) {
      const parsed = parseMultiFieldVoiceInput(spokenText);
      let filledAny = false;

      if (parsed.name) {
        const nameEl = document.querySelector<HTMLInputElement>(
          "input[name*='name' i], input[id*='name' i], input[placeholder*='नाव' i], input[placeholder*='name' i]"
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
        showStatus("स्मार्ट ऑटो-फिल: माहिती भरली गेली!");
        return;
      }
    }

    // २. सिंगल-फील्ड इनपुट
    const targetEl =
      lastFocusedInputRef.current ||
      (document.activeElement as HTMLInputElement | HTMLTextAreaElement);

    if (
      targetEl &&
      (targetEl.tagName === "INPUT" || targetEl.tagName === "TEXTAREA") &&
      !targetEl.disabled &&
      !targetEl.readOnly
    ) {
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
    }
  };

  const toggleLanguage = () => {
    setLang((prev) => (prev === "mr" ? "en" : "mr"));
  };

  return (
    <div className="fixed bottom-5 right-5 z-[9999] flex items-center gap-2 font-sans select-none">
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggleLanguage}
        title={`Language: ${lang === "mr" ? "मराठी" : "English"}. Switch`}
        className="px-2.5 py-1.5 rounded-full bg-slate-900/85 hover:bg-slate-900 text-white text-[11px] font-bold shadow-lg backdrop-blur-xs flex items-center gap-1 cursor-pointer border border-slate-700 transition"
      >
        <Languages className="size-3.5 text-amber-400" />
        <span>{lang === "mr" ? "मराठी" : "EN"}</span>
      </button>

      {statusMessage && (
        <span className="bg-amber-600 text-white text-[11px] font-medium px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 animate-fadeIn">
          <AlertCircle className="size-3.5" />
          {statusMessage}
        </span>
      )}

      {isRecording && (
        <span className="bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg animate-pulse flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-white animate-ping" />
          बोलणे झाल्यावर पुन्हा क्लिक करा...
        </span>
      )}

      {isProcessing && (
        <span className="bg-indigo-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5">
          <Loader2 className="size-3.5 animate-spin" />
          AI ट्रान्सक्राइब करत आहे...
        </span>
      )}

      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isProcessing}
        title={isRecording ? "थांबवा आणि ट्रान्सक्राइब करा" : "व्हॉइस रेकॉर्ड सुरू करा"}
        className={`size-12 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 cursor-pointer ${
          isRecording
            ? "bg-rose-600 text-white scale-110 ring-4 ring-rose-300"
            : isProcessing
            ? "bg-slate-600 text-white opacity-70 cursor-not-allowed"
            : "bg-indigo-600 hover:bg-indigo-700 text-white hover:scale-105"
        }`}
      >
        {isRecording ? <MicOff className="size-5" /> : <Mic className="size-5" />}
      </button>
    </div>
  );
}