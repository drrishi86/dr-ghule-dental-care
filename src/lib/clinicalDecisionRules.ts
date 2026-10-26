// 🦷 Dr. Ghule Dental Care & Root Canal Centre
// Ultimate Clinical Decision Engine Matrix v2.0 (Powered by International Dental Protocols)
// Integrates Doctor's Practical Workflow with AAE, AAPD, and Prosthodontic Guidelines

export interface TreatmentOption {
  procedure: string;
  defaultCost: number;
  category: "Ideal" | "Conservative" | "Replacement" | "Surgical" | "Maintenance";
}

export interface ClinicalRuleResult {
  provisionalDiagnosis: string;
  primary: TreatmentOption;
  alternatives: TreatmentOption[];
}

export function resolveClinicalTreatmentOptions(
  toothNo: string,
  toothData: {
    selected?: boolean;
    tender?: boolean;
    cariousSurfaces?: string[];
    notes?: string;
    conditionTag?: string;
  },
  masterCatalog: { name: string; cost: number }[] = []
): ClinicalRuleResult {
  const surfs = Array.isArray(toothData.cariousSurfaces) ? toothData.cariousSurfaces : [];
  const text = `${toothData.notes || ""} ${toothData.conditionTag || ""}`.toLowerCase();
  const isTender = Boolean(toothData.tender);
  const surfCount = surfs.length;
  const shortSurfs = surfs.map((s) => s[0]).join("");
  const tNum = parseInt(toothNo.replace(/\D/g, ""), 10);
  
  // 🧠 Demographic Identifiers
  const isDeciduous = tNum >= 51 && tNum <= 85;
  const isAnterior = [11, 12, 13, 21, 22, 23, 31, 32, 33, 41, 42, 43, 51, 52, 53, 61, 62, 63, 71, 72, 73, 81, 82, 83].includes(tNum);
  const isThirdMolar = [18, 28, 38, 48].includes(tNum);

  // 💰 Smart Catalog Lookup
  const getCatalogCost = (procName: string, fallback: number): number => {
    const found = masterCatalog.find((m) => m.name.toLowerCase() === procName.toLowerCase());
    return found ? found.cost : fallback;
  };

  // -------------------------------------------------------------------------
  // 1. COMPLETELY EDENTULOUS ARCH (Maxilla / Mandible)
  // -------------------------------------------------------------------------
  if (text.includes("completely edentulous") || text.includes("all missing")) {
    return {
      provisionalDiagnosis: "Completely Edentulous Arch",
      primary: {
        procedure: "Complete Denture BPS",
        defaultCost: getCatalogCost("Complete Denture BPS", 35000),
        category: "Replacement",
      },
      alternatives: [
        { procedure: "Implant Supported Over-Denture", defaultCost: getCatalogCost("Implant Supported Over-Denture", 70000), category: "Ideal" },
        { procedure: "All-on-4 / All-on-6 Implant Prosthesis", defaultCost: getCatalogCost("Implant Supported Zirconia Bridge", 150000), category: "Ideal" },
        { procedure: "Complete Denture High Impact", defaultCost: getCatalogCost("Complete Denture High Impact", 25000), category: "Replacement" },
        { procedure: "Complete Denture Basic", defaultCost: getCatalogCost("Complete Denture Basic", 15000), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 2. MISSING / EXTRACTED TOOTH REPLACEMENT
  // -------------------------------------------------------------------------
  if (text.includes("missing") || text.includes("extracted") || text.includes("edentulous")) {
    if (isDeciduous) {
      return {
        provisionalDiagnosis: "Premature Loss of Primary Tooth",
        primary: { procedure: "Space Maintainer (Band & Loop)", defaultCost: getCatalogCost("Space Maintainer", 2500), category: "Conservative" },
        alternatives: [
          { procedure: "No Treatment (Near Exfoliation)", defaultCost: 0, category: "Conservative" }
        ],
      };
    }
    return {
      provisionalDiagnosis: "Edentulous Space / Missing Tooth",
      primary: {
        procedure: "Implant Supported Zirconia Crown",
        defaultCost: getCatalogCost("Implant Supported Zirconia Crown", 32000),
        category: "Ideal",
      },
      alternatives: [
        { procedure: "Bridge Zirconia", defaultCost: getCatalogCost("Bridge Zirconia", 19500), category: "Replacement" },
        { procedure: "Bridge PFM", defaultCost: getCatalogCost("Bridge PFM", 10500), category: "Replacement" },
        { procedure: "Removable Partial Denture – Flexible", defaultCost: getCatalogCost("Removable Partial Denture – Flexible", 6000), category: "Conservative" },
        { procedure: "Cast Partial Denture", defaultCost: getCatalogCost("Cast Partial Denture", 12000), category: "Replacement" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 3. TRAUMA / ELLIS FRACTURE / CHIPPED TOOTH
  // -------------------------------------------------------------------------
  if (text.includes("trauma") || text.includes("fracture") || text.includes("broken") || text.includes("chipped")) {
    if (isTender || text.includes("pulp")) {
      return {
        provisionalDiagnosis: "Complicated Crown Fracture (Pulp Involved)",
        primary: { procedure: "RCT F/b Zirconia Crown", defaultCost: getCatalogCost("RCT F/b Zirconia Crown", 9500), category: "Ideal" },
        alternatives: [
          { procedure: "RCT F/b Post & Core + Crown", defaultCost: getCatalogCost("RCT F/b Zirconia Crown", 9500) + 2000, category: "Ideal" },
          { procedure: "Segment Re-attachment with RCT", defaultCost: getCatalogCost("Segment Re-attachment with RCT", 5500), category: "Conservative" },
        ],
      };
    }
    return {
      provisionalDiagnosis: "Uncomplicated Crown Fracture (Enamel/Dentin)",
      primary: { procedure: "Composite Build-up / Restoration", defaultCost: getCatalogCost("Restoration Composite", 1500), category: "Conservative" },
      alternatives: [
        { procedure: "Segment Re-attachment", defaultCost: getCatalogCost("Segment Re-attachment", 2500), category: "Ideal" },
        { procedure: "Ceramic Veneer", defaultCost: getCatalogCost("Ceramic Veneer", 9000), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 4. GROSS DECAY / ROOT PIECE / GRADE III MOBILITY
  // -------------------------------------------------------------------------
  if (
    text.includes("root piece") || text.includes("grossly") || text.includes("unrestorable") ||
    text.includes("grade iii") || text.includes("grade 3")
  ) {
    return {
      provisionalDiagnosis: text.includes("root piece") ? "Retained Root Piece" : text.includes("mobility") ? "Severe Periodontitis (Grade III)" : "Grossly Decayed Unrestorable Crown",
      primary: { procedure: "Extraction", defaultCost: getCatalogCost("Extraction", 800), category: "Surgical" },
      alternatives: [
        { procedure: "Extraction Surgical", defaultCost: getCatalogCost("Extraction Surgical", 2500), category: "Surgical" },
        { procedure: "Extraction F/b Immediate Implant", defaultCost: getCatalogCost("Implant Supported Zirconia Crown", 32000) + 800, category: "Ideal" },
        { procedure: "Extraction F/b Zirconia Bridge", defaultCost: getCatalogCost("Extraction F/b Zirconia Bridge", 20300), category: "Replacement" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 5. IMPACTED 3RD MOLAR
  // -------------------------------------------------------------------------
  if (text.includes("impacted") || text.includes("impaction") || (isThirdMolar && (isTender || text.includes("pain")))) {
    return {
      provisionalDiagnosis: "Impacted 3rd Molar / Pericoronitis",
      primary: { procedure: "Extraction Surgical (Disimpaction)", defaultCost: getCatalogCost("Extraction Surgical", 3500), category: "Surgical" },
      alternatives: [
        { procedure: "Operculectomy", defaultCost: getCatalogCost("Periodontal Surgery", 1500), category: "Surgical" },
        { procedure: "Extraction (Routine)", defaultCost: getCatalogCost("Extraction", 1200), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 6. FAILED RCT / POST-RCT PAIN / PERIAPICAL LESION
  // -------------------------------------------------------------------------
  if ((text.includes("rct") || text.includes("crown") || text.includes("cap")) && (isTender || text.includes("pain") || text.includes("pus") || text.includes("lesion"))) {
    return {
      provisionalDiagnosis: "Failed Endodontic Treatment / Secondary Apical Periodontitis",
      primary: { procedure: "RE-RCT F/b Zirconia Crown", defaultCost: getCatalogCost("RE-RCT F/b Zirconia Crown", 10500), category: "Ideal" },
      alternatives: [
        { procedure: "RE-RCT Only", defaultCost: getCatalogCost("RE-RCT Only", 4500), category: "Conservative" },
        { procedure: "Surgical Endodontics (Apicoectomy)", defaultCost: getCatalogCost("Surgical Endodontics", 6000), category: "Surgical" },
        { procedure: "Extraction F/b Implant Supported Crown", defaultCost: getCatalogCost("Implant Supported Zirconia Crown", 32000) + 800, category: "Replacement" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 7. CROWN SENSITIVITY / MARGINAL LEAKAGE (No Pain on Biting)
  // -------------------------------------------------------------------------
  if ((text.includes("crown") || text.includes("cap")) && text.includes("sensitivity") && !isTender) {
    return {
      provisionalDiagnosis: "Marginal Leakage / Defective Prosthesis",
      primary: { procedure: "Re-Do-Crown (Zirconia)", defaultCost: getCatalogCost("Re-Do-Crown", 4000), category: "Ideal" },
      alternatives: [
        { procedure: "Crown Re-cementation", defaultCost: getCatalogCost("Crown Re-cementation", 500), category: "Conservative" },
        { procedure: "Re-Do-POR (Post Obturation Restoration)", defaultCost: getCatalogCost("Re-Do-POR", 1200), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 8. ACUTE IRREVERSIBLE PULPITIS / TENDER / DEEP PAIN (RCT PATHWAY)
  // -------------------------------------------------------------------------
  if (isTender || text.includes("pulp") || text.includes("night pain") || text.includes("throbbing") || text.includes("abscess")) {
    if (isDeciduous) {
      return {
        provisionalDiagnosis: "Irreversible Pulpitis / Necrosis (Deciduous)",
        primary: { procedure: "Pulpectomy F/b SS Crown", defaultCost: getCatalogCost("Pulpectomy F/b SS Crown", 3500), category: "Ideal" },
        alternatives: [
          { procedure: "Pulpectomy F/b Zirconia Crown (Pedo)", defaultCost: getCatalogCost("Pulpectomy F/b SS Crown", 3500) + 2000, category: "Ideal" },
          { procedure: "Extraction Deciduous tooth", defaultCost: getCatalogCost("Extraction Deciduous tooth", 500), category: "Surgical" },
        ],
      };
    }
    return {
      provisionalDiagnosis: "Acute Irreversible Pulpitis / Apical Periodontitis",
      primary: { procedure: "RCT F/b Zirconia Crown", defaultCost: getCatalogCost("RCT F/b Zirconia Crown", 9500), category: "Ideal" },
      alternatives: [
        { procedure: "RCT F/b PFM Crown", defaultCost: getCatalogCost("RCT F/b PFM Crown", 6500), category: "Replacement" },
        { procedure: "RCT F/b Post & Core + Crown", defaultCost: getCatalogCost("RCT F/b Zirconia Crown", 9500) + 2000, category: "Ideal" },
        { procedure: "RCT F/b Composite Restoration only", defaultCost: getCatalogCost("RCT F/b Composite Restoration only", 4500), category: "Conservative" },
        { procedure: "RCT F/b Emax Onlay", defaultCost: getCatalogCost("RCT F/b Emax Onlay", 10500), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 9. DEEP CARIES APPROACHING PULP (Reversible Pulpitis / Pulp Capping)
  // -------------------------------------------------------------------------
  if (text.includes("approaching pulp") || text.includes("deep caries") || text.includes("pulp capping")) {
    if (isDeciduous) {
      return {
        provisionalDiagnosis: "Deep Caries (Deciduous)",
        primary: { procedure: "Pulpotomy F/b SS Crown", defaultCost: getCatalogCost("Pulpectomy F/b SS Crown", 3500) - 500, category: "Conservative" },
        alternatives: [
          { procedure: "SDF Application", defaultCost: getCatalogCost("SDF Application", 500), category: "Conservative" },
        ]
      }
    }
    return {
      provisionalDiagnosis: "Reversible Pulpitis (Deep Dentinal Lesion)",
      primary: { procedure: "Restoration Composite-Indirect Pulp Capping", defaultCost: getCatalogCost("Restoration Composite-Indirect Pulp Capping", 1500), category: "Conservative" },
      alternatives: [
        { procedure: "Restoration Composite-Direct Pulp Capping", defaultCost: getCatalogCost("Restoration Composite-Direct Pulp Capping", 1800), category: "Conservative" },
        { procedure: "RCT F/b Zirconia Crown (If symptoms worsen)", defaultCost: getCatalogCost("RCT F/b Zirconia Crown", 9500), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 10. ATTRITION / ABRASION / CERVICAL LESIONS
  // -------------------------------------------------------------------------
  if (text.includes("attrition") || text.includes("abrasion") || text.includes("erosion") || text.includes("abfraction")) {
    return {
      provisionalDiagnosis: "Cervical Wear / Non-Carious Cervical Lesion (NCCL)",
      primary: { procedure: "Restoration Composite (Class V)", defaultCost: getCatalogCost("Restoration Composite", 1200), category: "Conservative" },
      alternatives: [
        { procedure: "Restoration GIC", defaultCost: getCatalogCost("Restoration GIC", 800), category: "Conservative" },
        { procedure: "Crown Zirconia (For severe attrition)", defaultCost: getCatalogCost("Crown Zirconia", 6500), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 11. PERIODONTAL DISEASE / TOOTH MOBILITY (Grade I / II)
  // -------------------------------------------------------------------------
  if (text.includes("mobility") || text.includes("periodontitis") || text.includes("pocket")) {
    return {
      provisionalDiagnosis: "Chronic Periodontitis with Mobility",
      primary: { procedure: "Deep Curettage / Root Planing", defaultCost: getCatalogCost("Deep Curettage", 2000), category: "Conservative" },
      alternatives: [
        { procedure: "Tooth Splinting (Perio Splint)", defaultCost: getCatalogCost("Tooth Splinting", 2500), category: "Conservative" },
        { procedure: "Periodontal Flap Surgery", defaultCost: getCatalogCost("Periodontal Surgery", 8000), category: "Surgical" },
        { procedure: "Scaling & Polishing", defaultCost: getCatalogCost("Scaling", 1000), category: "Maintenance" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 12. AESTHETICS: DISCOLOURATION / FLUOROSIS / DIASTEMA
  // -------------------------------------------------------------------------
  if (text.includes("discolour") || text.includes("fluorosis") || text.includes("diastema") || text.includes("spacing") || text.includes("stain")) {
    return {
      provisionalDiagnosis: text.includes("diastema") ? "Midline Diastema" : "Dental Fluorosis / Discoloration",
      primary: { procedure: "Ceramic Veneer (Emax)", defaultCost: getCatalogCost("Ceramic Veneer", 9000), category: "Ideal" },
      alternatives: [
        { procedure: "Composite Veneer", defaultCost: getCatalogCost("Composite Veneer", 3500), category: "Conservative" },
        { procedure: "Tooth Whitening (Bleaching)", defaultCost: getCatalogCost("Tooth Whitening", 6000), category: "Conservative" },
        { procedure: "Orthodontic Treatment (Clear Aligners)", defaultCost: getCatalogCost("Orthodontic Treatment with Clear Aligners", 85000), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 13. ROUTINE CARIES (By Surface Count)
  // -------------------------------------------------------------------------
  if (surfCount > 0 || text.includes("caries") || text.includes("decay") || text.includes("cavity")) {
    const surfName = shortSurfs ? ` (${shortSurfs})` : "";
    if (surfCount >= 2) {
      return {
        provisionalDiagnosis: `Complex Multi-Surface Caries${surfName}`,
        primary: { procedure: `Restoration Composite${surfName}`, defaultCost: getCatalogCost("Restoration Composite", 1200) + 300, category: "Conservative" },
        alternatives: [
          { procedure: `Ceramic Inlay / Onlay${surfName}`, defaultCost: getCatalogCost("RCT F/b Emax Onlay", 8500), category: "Ideal" },
          { procedure: `Restoration GIC${surfName}`, defaultCost: getCatalogCost("Restoration GIC", 800), category: "Conservative" },
          { procedure: "Crown Zirconia", defaultCost: getCatalogCost("Crown Zirconia", 6500), category: "Replacement" },
        ],
      };
    }
    return {
      provisionalDiagnosis: `Dental Caries${surfName}`,
      primary: { procedure: `Restoration Composite${surfName}`, defaultCost: getCatalogCost("Restoration Composite", 1200), category: "Conservative" },
      alternatives: [
        { procedure: `Restoration GIC${surfName}`, defaultCost: getCatalogCost("Restoration GIC", 800), category: "Conservative" },
        { procedure: "Pit & Fissure Sealant", defaultCost: getCatalogCost("Pit & Fissure Sealant", 600), category: "Conservative" },
        { procedure: "SDF Application", defaultCost: getCatalogCost("SDF Application", 500), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 14. SAFE FALLBACK (When NO condition matches)
  // -------------------------------------------------------------------------
  return {
    provisionalDiagnosis: "Clinical Examination / Observation",
    primary: { procedure: "Consultation", defaultCost: getCatalogCost("Consultation", 200), category: "Conservative" },
    alternatives: [
      { procedure: "Scaling", defaultCost: getCatalogCost("Scaling", 1000), category: "Maintenance" },
      { procedure: "IOPA Radiograph", defaultCost: getCatalogCost("IOPA Radiograph", 200), category: "Conservative" },
    ],
  };
}