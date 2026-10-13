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

// २. दंतवैद्यकीय प्रगत शास्त्रीय शब्द (Advanced Dental Clinical Lexicon)
const CLINICAL_REPLACEMENTS: [RegExp, string][] = [
  // एंडोडोंटिक्स, मायक्रोस्कोप आणि इन्स्ट्रुमेंटेशन
  [/\b(dental operating microscope|dom)\b/gi, "DOM"],
  [/\b(loops)\b/gi, "Loupes"],
  [/\b(access opening)\b/gi, "Access Opening"],
  [/\b(pulp stone|pulp stones)\b/gi, "Pulp Stone"],
  [/\b(edgeendo files|edge endo files|edgeendo)\b/gi, "EdgeEndo Files"],
  [/\b(endoarch files|endo arch files|endoarch)\b/gi, "EndoArch Files"],
  [/\b(sodium hypochlorite 5%|sodium hypochlorite five percent|5% naocl)\b/gi, "5% Sodium Hypochlorite (NaOCl)"],
  [/\b(edta solution 17%|edta seventeen percent|17% edta)\b/gi, "17% EDTA Solution"],
  [/\b(ultrasonic activation|ultrasonics)\b/gi, "Ultrasonic Activation"],
  [/\b(intracanal heating)\b/gi, "Intracanal Heating"],
  [/\b(route can all|route canal|root can all)\b/gi, "Root Canal"],
  [/\b(pulp it is|pulpitis)\b/gi, "Pulpitis"],
  [/\b(irreversible pulpitis)\b/gi, "Irreversible Pulpitis"],
  [/\b(reversible pulpitis)\b/gi, "Reversible Pulpitis"],
  [/\b(peri apical|very apical|periapical)\b/gi, "Periapical"],
  [/\b(periapical abscess|periapical apsis)\b/gi, "Periapical Abscess"],
  [/\b(up duration|obturation)\b/gi, "Obturation"],
  [/\b(biomechanical preparation|bmp)\b/gi, "BMP"],
  [/\b(working length)\b/gi, "Working Length"],
  [/\b(gutta percha|gp point|gp points)\b/gi, "Gutta-Percha"],
  [/\b(sealapex r|sealapex)\b/gi, "Sealapex Sealer"],
  [/\b(bioceramic-based sealer|bioceramic based sealer|bioceramic sealer)\b/gi, "Bioceramic Sealer"],
  [/\b(post-obturative restoration, that is por|post-obturative restoration that is por|post obturative restoration|por)\b/gi, "Post-Obturative Restoration (POR)"],

  // रेस्टोरेटिव्ह आणि मॅट्रिक्सिंग
  [/\b(palodent v3 ring|palodent ring|palodent v3)\b/gi, "Palodent V3 Ring"],
  [/\b(sectional matrix band|sectional matrix)\b/gi, "Sectional Matrix Band"],
  [/\b(wedge covered with teflon|teflon)\b/gi, "Wedge covered with Teflon"],
  [/\b(3m z350 xt flow|z350 xt flow|z350 flow)\b/gi, "3M Filtek Z350 XT Flowable"],
  [/\b(a2b packable composite|a2 packable composite|a2b composite)\b/gi, "A2B Packable Composite"],
  [/\b(high points reduced|high point reduced)\b/gi, "High points checked & reduced"],
  [/\b(composite restoration|composite filling)\b/gi, "Composite Restoration"],
  [/\b(glass ionomer|gic restoration|gic filling)\b/gi, "GIC Restoration"],

  // ओरल सर्जरी आणि इम्प्लांट्स
  [/\b(third molar extraction|wisdom tooth extraction)\b/gi, "Third Molar Extraction"],
  [/\b(surgical extraction)\b/gi, "Surgical Extraction"],
  [/\b(sutures placed|suture placed)\b/gi, "Sutures Placed"],
  [/\b(irrigation done with betadine|betadine irrigation)\b/gi, "Betadine Irrigation"],
  [/\b(implant placement completed|dental implant|implant placement)\b/gi, "Implant Placement"],
  [/\b(gingival former placed|healing abutment placed)\b/gi, "Gingival Former Placed"],
  [/\b(abutment selected)\b/gi, "Abutment Selected"],
  [/\b(intraoral scanning impression|intraoral scanning|ios impression)\b/gi, "Intraoral Scanning Impression"],
  [/\b(impression transferred to the lab)\b/gi, "Impression transferred to Dental Lab"],
  [/\b(crown and bridge trial completed|crown and bridge trial)\b/gi, "Crown & Bridge Trial"],
  [/\b(jig trial completed|verification jig trial|jig trial)\b/gi, "Verification Jig Trial"],
  [/\b(screw-retained crown cementation completed|screw-retained crown)\b/gi, "Screw-Retained Crown"],
  [/\b(cement-retained crown cementation completed|cement-retained crown)\b/gi, "Cement-Retained Crown"],
  [/\b(dry socket|alveolitis)\b/gi, "Dry Socket"],
  [/\b(bone graft|bone grafting)\b/gi, "Bone Graft"],
  [/\b(suture removal)\b/gi, "Suture Removal"],

  // तपासणी आणि औषधे
  [/\b(scaling and polishing|scaling and root planing|srp)\b/gi, "Scaling & Root Planing"],
  [/\b(iopa x ray|iopa)\b/gi, "IOPA"],
  [/\b(opg)\b/gi, "OPG"],
  [/\b(cbct)\b/gi, "CBCT"],
  [/\b(amoxicillin|amoxycillin)\b/gi, "Amoxicillin"],
  [/\b(augmentin|amoxyclav)\b/gi, "Amoxiclav"],
  [/\b(paracetamol)\b/gi, "Paracetamol"],
  [/\b(aceclofenac)\b/gi, "Aceclofenac"]
];

function parseToothNotation(text: string): string {
  return text.replace(
    /\b(?:tooth\s+(?:number\s+)?|teeth\s+)([1-4])\s*([1-8])\b/gi,
    (_, quad, tooth) => `Tooth #${quad}${tooth}`
  );
}

function applyVoicePunctuation(text: string): string {
  let cleaned = text
    .replace(/\b(full stop|period|पूर्णविराम)\b/gi, ".")
    .replace(/\b(comma|स्वल्पविराम)\b/gi, ",")
    .replace(/\b(question mark|प्रश्नचिन्ह)\b/gi, "?")
    .replace(/\b(next line|new line|नवीन ओळ)\b/gi, "\n")
    .replace(/\s+([.,?])/g, "$1");

  return cleaned.replace(/(^\s*|\.\s+|\n\s*)([a-z])/g, (_, prefix, char) => prefix + char.toUpperCase());
}

function applyClinicalVocabulary(text: string): string {
  let processed = parseToothNotation(text);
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
          const cleanNum = spokenText.replace(/[^0-9.]/g, "");
          updatedValue = cleanNum;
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