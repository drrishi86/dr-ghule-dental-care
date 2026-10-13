import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Languages } from "lucide-react";

// १. बोललेले शब्द आकड्यांमध्ये बदलण्यासाठी डिक्शनरी
const WORD_TO_DIGIT_MAP: Record<string, string> = {
  zero: "0", oh: "0", one: "1", won: "1", two: "2", to: "2", too: "2",
  three: "3", four: "4", for: "4", five: "5", six: "6", seven: "7",
  eight: "8", ate: "8", nine: "9",
  शून्य: "0", एक: "1", दोन: "2", तीन: "3", चार: "4", पाच: "5",
  सहा: "6", सात: "7", आठ: "8", नऊ: "9", दहा: "10"
};

// २. दंतवैद्यकीय शास्त्रीय शब्द (Dental Clinical Lexicon) - चुकीच्या उच्चारांची अचूक दुरुस्ती
const CLINICAL_REPLACEMENTS: [RegExp, string][] = [
  // एंडोडोंटिक्स आणि पेरिॲपायकल
  [/\b(route can all|route canal|root can all)\b/gi, "Root Canal"],
  [/\b(pulp it is|pulpitis)\b/gi, "Pulpitis"],
  [/\b(irreversible pulpitis)\b/gi, "Irreversible Pulpitis"],
  [/\b(reversible pulpitis)\b/gi, "Reversible Pulpitis"],
  [/\b(peri apical|very apical|periapical)\b/gi, "Periapical"],
  [/\b(periapical abscess|periapical apsis)\b/gi, "Periapical Abscess"],
  [/\b(periapical periodontitis)\b/gi, "Periapical Periodontitis"],
  [/\b(up duration|obturation)\b/gi, "Obturation"],
  [/\b(biomechanical preparation|bmp)\b/gi, "BMP"],
  [/\b(working length)\b/gi, "Working Length"],
  [/\b(gutta percha|gp point|gp points)\b/gi, "Gutta-Percha"],
  [/\b(apex locator)\b/gi, "Apex Locator"],
  [/\b(pulp capping)\b/gi, "Pulp Capping"],
  [/\b(pulpectomy)\b/gi, "Pulpectomy"],
  [/\b(pulpotomy)\b/gi, "Pulpotomy"],

  // रेस्टोरेटिव्ह आणि प्रोस्थोडोंटिक्स
  [/\b(composite restoration|composite filling)\b/gi, "Composite Restoration"],
  [/\b(glass ionomer|gic restoration|gic filling)\b/gi, "GIC Restoration"],
  [/\b(crown preparation|crown prep)\b/gi, "Crown Preparation"],
  [/\b(zirconia crown)\b/gi, "Zirconia Crown"],
  [/\b(pfm crown)\b/gi, "PFM Crown"],
  [/\b(complete denture)\b/gi, "Complete Denture"],
  [/\b(removable partial denture|rpd)\b/gi, "RPD"],
  [/\b(fixed partial denture|fpd)\b/gi, "FPD"],

  // ओरल सर्जरी आणि इम्प्लांट्स
  [/\b(impaction|impacted tooth)\b/gi, "Impaction"],
  [/\b(third molar extraction|wisdom tooth extraction)\b/gi, "Third Molar Extraction"],
  [/\b(alveolitis|dry socket)\b/gi, "Dry Socket"],
  [/\b(dental implant|implants)\b/gi, "Dental Implant"],
  [/\b(osseointegration)\b/gi, "Osseointegration"],
  [/\b(bone graft|bone grafting)\b/gi, "Bone Graft"],
  [/\b(suture removal)\b/gi, "Suture Removal"],

  // पेरिओडॉन्टिक्स आणि ओरल डायग्नोसिस
  [/\b(scaling and polishing|scaling and root planing|srp)\b/gi, "Scaling & Root Planing"],
  [/\b(deep scaling)\b/gi, "Deep Scaling"],
  [/\b(gingivitis)\b/gi, "Gingivitis"],
  [/\b(periodontitis)\b/gi, "Periodontitis"],
  [/\b(calculus and stains)\b/gi, "Calculus & Stains"],
  [/\b(carious lesion|dental caries)\b/gi, "Dental Caries"],
  [/\b(attrition|abrasion|erosion|abfraction)\b/gi, (match) => match.charAt(0).toUpperCase() + match.slice(1).toLowerCase()],
  [/\b(iopa x ray|iopa)\b/gi, "IOPA"],
  [/\b(opg)\b/gi, "OPG"],
  [/\b(cbct)\b/gi, "CBCT"],

  // सामान्य औषधे
  [/\b(amoxicillin|amoxycillin)\b/gi, "Amoxicillin"],
  [/\b(augmentin|amoxyclav)\b/gi, "Amoxiclav"],
  [/\b(paracetamol)\b/gi, "Paracetamol"],
  [/\b(aceclofenac)\b/gi, "Aceclofenac"],
  [/\b(ibuprofen)\b/gi, "Ibuprofen"],
  [/\b(metronidazole)\b/gi, "Metronidazole"],
  [/\b(chlorhexidine mouthwash)\b/gi, "Chlorhexidine Mouthwash"]
];

// ३. टूथ नंबरिंग पार्सर (FDI System): "tooth number four six" -> "Tooth #46"
function parseToothNotation(text: string): string {
  return text.replace(
    /\b(?:tooth\s+(?:number\s+)?|teeth\s+)([1-4])\s*([1-8])\b/gi,
    (_, quad, tooth) => `Tooth #${quad}${tooth}`
  );
}

// ४. पंक्चुएशन पार्सर (Punctuation & Line formatting)
function applyVoicePunctuation(text: string): string {
  let cleaned = text
    .replace(/\b(full stop|period|पूर्णविराम)\b/gi, ".")
    .replace(/\b(comma|स्वल्पविराम)\b/gi, ",")
    .replace(/\b(question mark|प्रश्नचिन्ह)\b/gi, "?")
    .replace(/\b(next line|new line|नवीन ओळ)\b/gi, "\n")
    .replace(/\s+([.,?])/g, "$1"); // चिन्हांच्या आधीची जास्तीची जागा काढणे

  // वाक्यातील पहिले अक्षर कॅपिटल करणे
  return cleaned.replace(/(^\s*|\.\s+|\n\s*)([a-z])/g, (_, prefix, char) => prefix + char.toUpperCase());
}

// ५. क्लिनिकल रिप्लेसमेंट्स लागू करणे
function applyClinicalVocabulary(text: string): string {
  let processed = parseToothNotation(text);
  for (const [pattern, replacement] of CLINICAL_REPLACEMENTS) {
    processed = processed.replace(pattern, replacement as any);
  }
  return applyVoicePunctuation(processed);
}

// ६. फोन नंबरमधील उच्चारित शब्दांचे आकड्यांमध्ये रूपांतर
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
          // वय, वजन, फी साठी फक्त अंक आणि दशांश
          const cleanNum = spokenText.replace(/[^0-9.]/g, "");
          updatedValue = cleanNum;
        } else {
          // क्लिनिकल व्होकॅब्युलरी आणि टूथ नंबरिंग लागू करणे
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