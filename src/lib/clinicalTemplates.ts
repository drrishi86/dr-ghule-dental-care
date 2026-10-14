export interface ClinicalTemplate {
  id: string;
  name: string;
  triggers: string[]; // ज्या व्हॉइस कमांडने हे ट्रिगर होईल
  content: string;    // प्रत्यक्ष टाईप होणारा मजकूर
}

export const DEFAULT_TEMPLATES: ClinicalTemplate[] = [
  {
    id: "rct-standard",
    name: "Standard RCT Protocol",
    triggers: ["load rct template", "rct template", "आरसीटी टेम्पलेट", "load rct"],
    content:
      "Diagnosis: Symptomatic Irreversible Pulpitis / Apical Periodontitis.\n" +
      "Procedure Done: Local anesthesia administered (2% Lignocaine with 1:200,000 adrenaline). Rubber dam isolation achieved. Access opening completed, all canal orifices located. Working length established using apex locator and verified with RVG. BMP completed up to 4% / 6% taper rotary files with copius irrigation of 5% NaOCl and 17% EDTA with sonic activation. Canals dried with sterile paper points. Obturation done using Bioceramic Sealer and single-cone / warm vertical technique. Post-obturative composite restoration (3M Filtek Z350 XT) placed.\n" +
      "Post-Op Advise: Avoid hard/sticky food for 24 hours. Prescribed analgesics SOS. Explained need for full coverage crown."
  },
  {
    id: "extraction-routine",
    name: "Routine Extraction",
    triggers: ["load extraction template", "extraction template", "दात काढणे टेम्पलेट", "load extraction"],
    content:
      "Procedure Done: Local anesthesia (Lignocaine 2% with Adrenaline) given. Atraumatic extraction completed under aseptic conditions without fracture of cortical plates. Socket debridement done, irrigated with sterile saline. Firm pressure pack placed with sterile gauze.\n" +
      "Post-Op Instructions: Keep gauze pack pressed for 45 minutes. Do not spit, rinse, or drink hot fluids for 24 hours. Soft and cold diet advised. Cold compress externally. Prescribed antibiotics and analgesics."
  },
  {
    id: "composite-restoration",
    name: "Class II Composite",
    triggers: ["load composite template", "composite template", "कंपोझिट टेम्पलेट", "load restoration"],
    content:
      "Procedure Done: Caries excavation completed. Sectional matrix (Palodent V3) and anatomical wedge placed. Total-etch technique with 37% phosphoric acid for 15 seconds. 5th gen bonding agent applied and light-cured. Incremental composite restoration done using 3M Filtek Z350 XT. Occlusion checked, finishing and polishing completed with Sof-Lex discs."
  },
  {
    id: "scaling-prophylaxis",
    name: "Scaling & Polishing",
    triggers: ["load scaling template", "scaling template", "क्लिनिंग टेम्पलेट", "load cleaning"],
    content:
      "Procedure Done: Full mouth ultrasonic supra and subgingival scaling done to remove calculus and extrinsic stains. Polishing completed with fine prophylaxis paste. Advised chlorhexidine mouthwash 0.2% twice daily for 7 days and instructed proper modified Bass brushing technique."
  }
];

const STORAGE_KEY = "dental_clinical_templates";

// टेम्पलेट्स मिळवणे (LocalStorage किंवा डिफॉल्ट)
export function getClinicalTemplates(): ClinicalTemplate[] {
  if (typeof window === "undefined") return DEFAULT_TEMPLATES;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_TEMPLATES));
      return DEFAULT_TEMPLATES;
    }
    return JSON.parse(saved);
  } catch {
    return DEFAULT_TEMPLATES;
  }
}

// टेम्पलेट्स सेव्ह करणे
export function saveClinicalTemplates(templates: ClinicalTemplate[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
}

// व्हॉइस टेक्स्टवरून योग्य टेम्पलेट शोधणे
export function matchVoiceTemplate(spokenText: string): ClinicalTemplate | null {
  const normalized = spokenText.toLowerCase().trim();
  const templates = getClinicalTemplates();

  for (const template of templates) {
    for (const trigger of template.triggers) {
      if (normalized.includes(trigger.toLowerCase())) {
        return template;
      }
    }
  }
  return null;
}