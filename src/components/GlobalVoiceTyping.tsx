import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Languages } from "lucide-react";
import { applyMaharashtraOpdLexicon } from "@/lib/maharashtraOpdLexicon";

// १. उच्चारित अंक पार्सिंग
const WORD_TO_DIGIT_MAP: Record<string, string> = {
  zero: "0", oh: "0", one: "1", won: "1", two: "2", to: "2", too: "2",
  three: "3", four: "4", for: "4", five: "5", six: "6", seven: "7",
  eight: "8", ate: "8", nine: "9",
  शून्य: "0", एक: "1", दोन: "2", तीन: "3", चार: "4", पाच: "5",
  सहा: "6", सात: "7", आठ: "8", नऊ: "9", दहा: "10"
};

// २. सर्वसमावेशक दंतवैद्यकीय शास्त्रीय शब्दकोश (Multi-Specialty Dental Lexicon)
const CLINICAL_REPLACEMENTS: [RegExp, string][] = [
  // ================= ENDODONTICS (एंडोडोंटिक्स) =================
  [/\b(route can all|route canal|root can all|root canal treatment|rct)\b/gi, "Root Canal Treatment (RCT)"],
  [/\b(re rct|re-rct|re root canal)\b/gi, "Re-RCT"],
  [/\b(pulp it is|pulpitis)\b/gi, "Pulpitis"],
  [/\b(irreversible pulpitis|acute irreversible pulpitis)\b/gi, "Acute Irreversible Pulpitis"],
  [/\b(chronic irreversible pulpitis)\b/gi, "Chronic Irreversible Pulpitis"],
  [/\b(reversible pulpitis)\b/gi, "Reversible Pulpitis"],
  [/\b(peri apical|very apical|periapical)\b/gi, "Periapical"],
  [/\b(periapical abscess|periapical apsis)\b/gi, "Periapical Abscess"],
  [/\b(periapical granuloma)\b/gi, "Periapical Granuloma"],
  [/\b(periapical cyst|radicular cyst)\b/gi, "Radicular Cyst"],
  [/\b(acute apical periodontitis|aap)\b/gi, "Acute Apical Periodontitis"],
  [/\b(chronic apical periodontitis)\b/gi, "Chronic Apical Periodontitis"],
  [/\b(up duration|obturation)\b/gi, "Obturation"],
  [/\b(biomechanical preparation|bmp)\b/gi, "BMP"],
  [/\b(working length determination|working length)\b/gi, "Working Length"],
  [/\b(gutta percha|gp point|gp points)\b/gi, "Gutta-Percha"],
  [/\b(sealapex r|sealapex)\b/gi, "Sealapex Sealer"],
  [/\b(bioceramic sealer|bioceramic-based sealer)\b/gi, "Bioceramic Sealer"],
  [/\b(ah plus|ah plus sealer)\b/gi, "AH Plus Sealer"],
  [/\b(apex locator)\b/gi, "Apex Locator"],
  [/\b(dental operating microscope|dom)\b/gi, "DOM"],
  [/\b(loops)\b/gi, "Loupes"],
  [/\b(access opening)\b/gi, "Access Opening"],
  [/\b(pulp stone|pulp stones)\b/gi, "Pulp Stone"],
  [/\b(edgeendo files|edge endo)\b/gi, "EdgeEndo Files"],
  [/\b(endoarch files|endo arch)\b/gi, "EndoArch Files"],
  [/\b(protaper|protaper gold)\b/gi, "ProTaper Gold Files"],
  [/\b(sodium hypochlorite 5%|5% naocl|sodium hypochlorite)\b/gi, "5% NaOCl"],
  [/\b(edta solution 17%|17% edta|edta)\b/gi, "17% EDTA Solution"],
  [/\b(ultrasonic activation|ultrasonics)\b/gi, "Ultrasonic Activation"],
  [/\b(intracanal heating)\b/gi, "Intracanal Heating"],
  [/\b(pulp necrosis|necrotic pulp)\b/gi, "Pulp Necrosis"],
  [/\b(apicoectomy|periapical surgery)\b/gi, "Apicoectomy"],

  // ================= PEDODONTICS (पेडोडोंटिक्स / बालदंतचिकित्सा) =================
  [/\b(pulpectomy)\b/gi, "Pulpectomy"],
  [/\b(pulpotomy)\b/gi, "Pulpotomy"],
  [/\b(indirect pulp capping|ipc)\b/gi, "Indirect Pulp Capping (IPC)"],
  [/\b(direct pulp capping|dpc)\b/gi, "Direct Pulp Capping (DPC)"],
  [/\b(strip crown|strip crowns)\b/gi, "Strip Crown"],
  [/\b(stainless steel crown|ssc crown|ss crown)\b/gi, "Stainless Steel Crown (SSC)"],
  [/\b(space maintainer|band and loop)\b/gi, "Band & Loop Space Maintainer"],
  [/\b(distal shoe space maintainer|distal shoe)\b/gi, "Distal Shoe Space Maintainer"],
  [/\b(lingual arch)\b/gi, "Lingual Arch"],
  [/\b(early childhood caries|ecc|nursing bottle caries)\b/gi, "Early Childhood Caries (ECC)"],
  [/\b(rampant caries)\b/gi, "Rampant Caries"],
  [/\b(pit and fissure sealant|pit and fissure sealants|sealant)\b/gi, "Pit & Fissure Sealant"],
  [/\b(fluoride varnish|topical fluoride application)\b/gi, "Topical Fluoride Application"],
  [/\b(apexification)\b/gi, "Apexification"],
  [/\b(apexogenesis)\b/gi, "Apexogenesis"],
  [/\b(mta plug|mta apexification)\b/gi, "MTA Plug"],

  // ================= PERIODONTICS (पेरिओडॉन्टिक्स / हिरड्यांचे विकार) =================
  [/\b(scaling and polishing|scaling and root planing|srp)\b/gi, "Scaling & Root Planing (SRP)"],
  [/\b(deep scaling)\b/gi, "Deep Scaling"],
  [/\b(gingivitis|marginal gingivitis)\b/gi, "Gingivitis"],
  [/\b(periodontitis|chronic periodontitis)\b/gi, "Periodontitis"],
  [/\b(aggressive periodontitis)\b/gi, "Aggressive Periodontitis"],
  [/\b(gingival hyperplasia|gingival enlargement)\b/gi, "Gingival Enlargement"],
  [/\b(gingival recession|recession)\b/gi, "Gingival Recession"],
  [/\b(furcation involvement)\b/gi, "Furcation Involvement"],
  [/\b(periodontal pocket|periodontal probing depth)\b/gi, "Periodontal Pocket"],
  [/\b(periodontal flap surgery|flap surgery)\b/gi, "Periodontal Flap Surgery"],
  [/\b(gingivectomy|gingivoplasty)\b/gi, "Gingivectomy"],
  [/\b(frenectomy|labial frenectomy)\b/gi, "Labial Frenectomy"],
  [/\b(bone graft periodontal|guided tissue regeneration|gtr)\b/gi, "Guided Tissue Regeneration (GTR)"],
  [/\b(crown lengthening procedure|clp)\b/gi, "Crown Lengthening Procedure (CLP)"],
  [/\b(chlorhexidine mouthwash)\b/gi, "0.2% Chlorhexidine Mouthwash"],

  // ================= ORTHODONTICS (ऑर्थोडोंटिक्स / दात सरळ करणे) =================
  [/\b(malocclusion)\b/gi, "Malocclusion"],
  [/\b(class 1 malocclusion|class one malocclusion)\b/gi, "Class I Malocclusion"],
  [/\b(class 2 malocclusion|class two malocclusion)\b/gi, "Class II Malocclusion"],
  [/\b(class 3 malocclusion|class three malocclusion)\b/gi, "Class III Malocclusion"],
  [/\b(crowding|anterior crowding)\b/gi, "Anterior Crowding"],
  [/\b(spacing|midline diastema)\b/gi, "Midline Diastema"],
  [/\b(deep bite|open bite|cross bite|crossbite)\b/gi, (match) => match.charAt(0).toUpperCase() + match.slice(1).toLowerCase()],
  [/\b(fixed orthodontic treatment|orthodontic bonding|brackets bonding)\b/gi, "Fixed Orthodontic Bonding"],
  [/\b(ceramic brackets|metal brackets|self ligating brackets)\b/gi, (match) => match.charAt(0).toUpperCase() + match.slice(1).toLowerCase()],
  [/\b(clear aligners|invisalign|aligners)\b/gi, "Clear Aligners"],
  [/\b(arch wire change|wire change)\b/gi, "Archwire Change"],
  [/\b(niti wire|ss wire)\b/gi, (m) => m.toUpperCase()],
  [/\b(orthodontic debonding|debonding)\b/gi, "Orthodontic Debonding"],
  [/\b(hawleys retainer|essix retainer|fixed lingual retainer)\b/gi, (match) => match.charAt(0).toUpperCase() + match.slice(1).toLowerCase()],
  [/\b(rapid maxillary expansion|rme|rpe)\b/gi, "RME Appliance"],

  // ================= ORAL SURGERY (ओरल सर्जरी) =================
  [/\b(third molar extraction|wisdom tooth extraction)\b/gi, "Third Molar Extraction"],
  [/\b(surgical extraction|disimpaction)\b/gi, "Surgical Disimpaction"],
  [/\b(mesioangular impaction)\b/gi, "Mesioangular Impaction"],
  [/\b(distoangular impaction)\b/gi, "Distoangular Impaction"],
  [/\b(vertical impaction)\b/gi, "Vertical Impaction"],
  [/\b(horizontal impaction)\b/gi, "Horizontal Impaction"],
  [/\b(dry socket|alveolitis)\b/gi, "Dry Socket (Alveolitis)"],
  [/\b(pericoronitis)\b/gi, "Pericoronitis"],
  [/\b(operbolectomy|operculectomy)\b/gi, "Operculectomy"],
  [/\b(alveoloplasty)\b/gi, "Alveoloplasty"],
  [/\b(sutures placed|3-0 silk suture|vicryl suture)\b/gi, "Sutures Placed"],
  [/\b(suture removal)\b/gi, "Suture Removal"],
  [/\b(biopsy|incisional biopsy|excisional biopsy)\b/gi, "Biopsy"],
  [/\b(incision and drainage|i and d)\b/gi, "Incision & Drainage (I&D)"],
  [/\b(mandibular fracture|maxillary fracture)\b/gi, (match) => match.charAt(0).toUpperCase() + match.slice(1).toLowerCase()],
  [/\b(betadine irrigation)\b/gi, "Betadine Irrigation"],

  // ================= IMPLANTOLOGY (इम्प्लांटोलॉजी) =================
  [/\b(dental implant placement|implant placement|implant fixture)\b/gi, "Dental Implant Placement"],
  [/\b(delayed implant|immediate implant)\b/gi, (m) => m.charAt(0).toUpperCase() + m.slice(1).toLowerCase()],
  [/\b(osseointegration)\b/gi, "Osseointegration"],
  [/\b(submerged implant|non submerged implant)\b/gi, (m) => m.charAt(0).toUpperCase() + m.slice(1).toLowerCase()],
  [/\b(gingival former placed|healing collar placed|healing abutment)\b/gi, "Gingival Former Placed"],
  [/\b(abutment selected|straight abutment|angulated abutment)\b/gi, "Abutment Selected"],
  [/\b(screw-retained crown|screw retained)\b/gi, "Screw-Retained Crown"],
  [/\b(cement-retained crown|cement retained)\b/gi, "Cement-Retained Crown"],
  [/\b(open tray impression|closed tray impression)\b/gi, (m) => m.charAt(0).toUpperCase() + m.slice(1).toLowerCase()],
  [/\b(intraoral scanning impression|ios scan|scan body)\b/gi, "Intraoral Scanning (IOS) with Scan Body"],
  [/\b(sinus lift|direct sinus lift|indirect sinus lift)\b/gi, "Sinus Lift Procedure"],
  [/\b(guided bone regeneration|gbr|bone graft)\b/gi, "Guided Bone Regeneration (GBR)"],
  [/\b(peri implantitis|peri-implantitis)\b/gi, "Peri-Implantitis"],
  [/\b(peri implant mucositis)\b/gi, "Peri-Implant Mucositis"],
  [/\b(verification jig trial|jig trial)\b/gi, "Verification Jig Trial"],

  // ================= RESTORATIVE & PROSTHODONTICS (रेस्टोरेटिव्ह आणि प्रोस्थो) =================
  [/\b(carious lesion|dental caries|tooth decay)\b/gi, "Dental Caries"],
  [/\b(class 1 caries|class 2 caries|class 3 caries|class 4 caries|class 5 caries)\b/gi, (m) => m.toUpperCase()],
  [/\b(composite restoration|composite filling)\b/gi, "Composite Restoration"],
  [/\b(glass ionomer restoration|gic restoration|gic filling)\b/gi, "GIC Restoration"],
  [/\b(post-obturative restoration, that is por|post-obturative restoration|por)\b/gi, "Post-Obturative Restoration (POR)"],
  [/\b(palodent v3 ring|sectional matrix band|sectional matrix)\b/gi, "Palodent V3 Sectional Matrix"],
  [/\b(wedge covered with teflon|teflon)\b/gi, "PTFE / Teflon Tape"],
  [/\b(3m z350 xt flow|z350 flow)\b/gi, "3M Filtek Z350 XT Flowable"],
  [/\b(a2b packable composite|a2 composite)\b/gi, "A2B Packable Composite"],
  [/\b(high points reduced|high points checked and reduced)\b/gi, "High points checked & reduced"],
  [/\b(crown preparation|crown cutting)\b/gi, "Crown Preparation"],
  [/\b(zirconia crown|monolithic zirconia|layered zirconia)\b/gi, "Zirconia Crown"],
  [/\b(pfm crown|porcelain fused to metal)\b/gi, "PFM Crown"],
  [/\b(emax crown|lithium disilicate)\b/gi, "E-max Crown"],
  [/\b(complete denture|cd)\b/gi, "Complete Denture"],
  [/\b(removable partial denture|rpd)\b/gi, "Removable Partial Denture (RPD)"],
  [/\b(fixed partial denture|fpd|bridge)\b/gi, "Fixed Partial Denture (FPD)"],
  [/\b(veneer preparation|ceramic veneers)\b/gi, "Ceramic Veneers"],
  [/\b(inlay|onlay|overlay)\b/gi, (m) => m.charAt(0).toUpperCase() + m.slice(1).toLowerCase()],
  [/\b(attrition|abrasion|erosion|abfraction)\b/gi, (m) => m.charAt(0).toUpperCase() + m.slice(1).toLowerCase()],

  // ================= ORAL MEDICINE, PATHOLOGY & RADIOLOGY =================
  [/\b(oral submucous fibrosis|osmf)\b/gi, "Oral Submucous Fibrosis (OSMF)"],
  [/\b(leukoplakia|homogenous leukoplakia)\b/gi, "Leukoplakia"],
  [/\b(erythroplakia)\b/gi, "Erythroplakia"],
  [/\b(oral lichen planus|lichen planus)\b/gi, "Oral Lichen Planus"],
  [/\b(aphthous ulcer|aphthous stomatitis|recurrent aphthous ulcer)\b/gi, "Aphthous Ulcer"],
  [/\b(candidiasis|oral thrush)\b/gi, "Oral Candidiasis"],
  [/\b(geographic tongue)\b/gi, "Geographic Tongue"],
  [/\b(fibroma|irritation fibroma)\b/gi, "Irritation Fibroma"],
  [/\b(pyogenic granuloma)\b/gi, "Pyogenic Granuloma"],
  [/\b(squamous cell carcinoma|oscc)\b/gi, "Oral Squamous Cell Carcinoma (OSCC)"],
  [/\b(temporomandibular joint disorder|tmj pain|tmd)\b/gi, "TMD / TMJ Arthralgia"],
  [/\b(trismus)\b/gi, "Trismus"],
  [/\b(iopa x ray|iopa)\b/gi, "IOPA X-Ray"],
  [/\b(opg|orthopantomogram)\b/gi, "OPG"],
  [/\b(cbct scan|cbct)\b/gi, "CBCT Scan"],
  [/\b(bitewing radiograph|bitewing)\b/gi, "Bitewing Radiograph"],

  // ================= PHARMACOLOGY / DRUGS =================
  [/\b(amoxicillin|amoxycillin)\b/gi, "Amoxicillin 500mg"],
  [/\b(amoxiclav|augmentin)\b/gi, "Amoxiclav 625mg"],
  [/\b(paracetamol)\b/gi, "Paracetamol 650mg"],
  [/\b(aceclofenac paracetamol|aceclo plus)\b/gi, "Aceclofenac + Paracetamol"],
  [/\b(ibuprofen)\b/gi, "Ibuprofen 400mg"],
  [/\b(metronidazole|flagyl)\b/gi, "Metronidazole 400mg"],
  [/\b(pantoprazole|pan 40)\b/gi, "Pantoprazole 40mg"]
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
  // १. आधी महाराष्ट्रातील नावे व सिस्टेमिक मेडिकल हिस्ट्री लागू करणे
  let processed = applyMaharashtraOpdLexicon(text);

  // २. टूथ नंबरिंग (Tooth Notation) लागू करणे
  processed = parseToothNotation(processed);

  // ३. सर्व क्लिनिकल डिक्शनरी शब्द लागू करणे
  for (const [pattern, replacement] of CLINICAL_REPLACEMENTS) {
    processed = processed.replace(pattern, replacement as any);
  }

  // ४. व्हॉइस पंक्चुएशन लागू करणे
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