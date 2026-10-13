import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Languages } from "lucide-react";

export function GlobalVoiceTyping() {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [lang, setLang] = useState<"mr-IN" | "en-IN">("mr-IN");
  const recognitionRef = useRef<any>(null);
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  
  // मोबाईलवर सतत शब्द पुन्हा जोडले जाऊ नयेत म्हणून सुरुवातीचा मजकूर लॉक करणे
  const initialBaseTextRef = useRef<string>("");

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
    recognition.continuous = false; // मोबाईलसाठी continuous false ठेवल्याने लूप थांबतो
    recognition.interimResults = false; // 👈 अत्यंत महत्त्वाचे: अर्धवट निकालांची पुनरावृत्ती रोखण्यासाठी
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
        const base = initialBaseTextRef.current.trim();
        const isPhoneInput =
          targetEl.getAttribute("type") === "tel" ||
          targetEl.name?.toLowerCase().includes("mobile") ||
          targetEl.id?.toLowerCase().includes("mobile") ||
          targetEl.placeholder?.toLowerCase().includes("number") ||
          targetEl.placeholder?.toLowerCase().includes("digit");

        let updatedValue = "";

        if (isPhoneInput) {
          // फक्त आकडे आणि १० अंकांवर लॉक
          const combinedDigits = (base + spokenText).replace(/\D/g, "");
          updatedValue = combinedDigits.slice(0, 10);
        } else {
          // बेस मजकुरामध्ये नवा शब्द फक्त एकदाच जोडणे
          const combined = base ? `${base} ${spokenText}` : spokenText;
          const maxLen = targetEl.maxLength;
          if (maxLen && maxLen > 0) {
            updatedValue = combined.slice(0, maxLen);
          } else {
            updatedValue = combined;
          }
        }

        // बेस मजकूर पुढील वाक्यासाठी अपडेट करणे
        initialBaseTextRef.current = updatedValue;

        // React State सिंक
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
        // माइक सुरू होताना इनपुटमधील चालू मजकूर बेस म्हणून लॉक करणे
        const targetEl =
          lastFocusedInputRef.current ||
          (document.activeElement as HTMLInputElement | HTMLTextAreaElement);

        if (targetEl && (targetEl.tagName === "INPUT" || targetEl.tagName === "TEXTAREA")) {
          initialBaseTextRef.current = targetEl.value || "";
        } else {
          initialBaseTextRef.current = "";
        }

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