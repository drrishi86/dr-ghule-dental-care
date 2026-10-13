import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Languages } from "lucide-react";

// बोललेले शब्द (इंग्रजी/मराठी) अंकांमध्ये रूपांतरित करण्यासाठी डिक्शनरी
const WORD_TO_DIGIT_MAP: Record<string, string> = {
  // English words
  zero: "0", oh: "0", one: "1", won: "1", two: "2", to: "2", too: "2",
  three: "3", four: "4", for: "4", five: "5", six: "6", seven: "7",
  eight: "8", ate: "8", nine: "9",
  // Marathi / Hindi words
  शून्य: "0", एक: "1", दोन: "2", तीन: "3", चार: "4", पाच: "5",
  सहा: "6", सात: "7", आठ: "8", नऊ: "9", दहा: "10"
};

function parseSpokenPhoneToDigits(spokenText: string): string {
  // १. आधी शब्दांचे लहान तुकडे करणे
  const tokens = spokenText.toLowerCase().replace(/[-_]/g, " ").split(/\s+/);
  let result = "";

  for (const token of tokens) {
    if (WORD_TO_DIGIT_MAP[token] !== undefined) {
      result += WORD_TO_DIGIT_MAP[token];
    } else {
      // जर आधीच डिजिट्स असतील (उदा. "8805")
      const cleanDigits = token.replace(/\D/g, "");
      result += cleanDigits;
    }
  }

  // फक्त अंक राखून पहिले १० आकडे घेणे
  return result.replace(/\D/g, "").slice(0, 10);
}

export function GlobalVoiceTyping() {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [lang, setLang] = useState<"mr-IN" | "en-IN">("mr-IN");
  const recognitionRef = useRef<any>(null);
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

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

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return () => {
        document.removeEventListener("focusin", handleFocusIn);
      };
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = lang;

    recognition.onresult = (event: any) => {
      let finalChunk = "";
      for (let i = 0; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalChunk += event.results[i][0].transcript + " ";
        }
      }

      const spokenText = finalChunk.trim();
      if (!spokenText) return;

      const targetEl =
        lastFocusedInputRef.current ||
        (document.activeElement as HTMLInputElement | HTMLTextAreaElement);

      if (
        targetEl &&
        (targetEl.tagName === "INPUT" || targetEl.tagName === "TEXTAREA") &&
        !targetEl.disabled &&
        !targetEl.readOnly
      ) {
        const isPhoneInput =
          targetEl.getAttribute("type") === "tel" ||
          targetEl.name?.toLowerCase().includes("mobile") ||
          targetEl.id?.toLowerCase().includes("mobile") ||
          targetEl.placeholder?.toLowerCase().includes("number") ||
          targetEl.placeholder?.toLowerCase().includes("digit") ||
          targetEl.maxLength === 10;

        let updatedValue = "";

        if (isPhoneInput) {
          // फोन नंबरसाठी: बोललेले आकडे अचूक पार्स करून थेट १० अंकांवर लॉक करणे (कोणताही ओव्हरलॅप नको)
          const parsedPhone = parseSpokenPhoneToDigits(spokenText);
          updatedValue = parsedPhone;
        } else {
          // इतर सामान्य टेक्स्ट बॉक्सेससाठी (नाव, पत्ता, तक्रार)
          const currentVal = targetEl.value ? targetEl.value.trim() : "";
          const combined = currentVal ? `${currentVal} ${spokenText}` : spokenText;
          const maxLen = targetEl.maxLength;
          if (maxLen && maxLen > 0) {
            updatedValue = combined.slice(0, maxLen);
          } else {
            updatedValue = combined;
          }
        }

        // React State सिंक करणे
        const nativeSetter = Object.getOwnPropertyDescriptor(
          window[targetEl.tagName === "INPUT" ? "HTMLInputElement" : "HTMLTextAreaElement"]
            .prototype,
          "value"
        )?.set;

        if (nativeSetter) {
          nativeSetter.call(targetEl, updatedValue);
        } else {
          targetEl.value = updatedValue;
        }

        targetEl.dispatchEvent(new Event("input", { bubbles: true }));
        targetEl.dispatchEvent(new Event("change", { bubbles: true }));
        targetEl.focus();
      }
    };

    recognition.onerror = (event: any) => {
      console.warn("Speech recognition error:", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, [lang]);

  const toggleListening = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.lang = lang;
        recognitionRef.current.start();
        setIsListening(true);
        if (lastFocusedInputRef.current) {
          lastFocusedInputRef.current.focus();
        }
      } catch (err) {
        console.error("Mic start error:", err);
      }
    }
  };

  const toggleLanguage = () => {
    const nextLang = lang === "mr-IN" ? "en-IN" : "mr-IN";
    setLang(nextLang);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  if (!isSupported) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[9999] flex items-center gap-2 font-sans select-none">
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggleLanguage}
        title={`Current Language: ${lang === "mr-IN" ? "मराठी (देवनागरी)" : "English"}. Click to switch.`}
        className="px-2.5 py-1.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white text-[11px] font-bold shadow-lg backdrop-blur-xs flex items-center gap-1 cursor-pointer border border-slate-700 transition"
      >
        <Languages className="size-3.5 text-amber-400" />
        <span>{lang === "mr-IN" ? "मराठी" : "EN"}</span>
      </button>

      {isListening && (
        <span className="bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg animate-pulse flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-white animate-ping" />
          {lang === "mr-IN" ? "मराठीत बोला..." : "Listening English..."}
        </span>
      )}

      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggleListening}
        title={isListening ? "व्हॉइस टायपिंग थांबवा" : "व्हॉइस टायपिंग सुरू करा"}
        className={`size-12 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 cursor-pointer ${
          isListening
            ? "bg-rose-600 text-white scale-110 ring-4 ring-rose-300"
            : "bg-indigo-600 hover:bg-indigo-700 text-white hover:scale-105"
        }`}
      >
        {isListening ? <MicOff className="size-5" /> : <Mic className="size-5" />}
      </button>
    </div>
  );
}