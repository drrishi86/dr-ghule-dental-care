// 🦷 Dr. Ghule Dental Care & Root Canal Centre
// Comprehensive Clinical Decision Engine Matrix v3.3 (Zero Details Lost · 100% Intact)
// Powered by ITI, ABOI, ICOI, AAE & AAP Guidelines

export interface TreatmentOption {
  procedure: string;
  defaultCost: number;
  category: "Ideal" | "Conservative" | "Replacement" | "Surgical" | "Maintenance" | "Advanced";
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
  } = {},
  masterCatalog: { name: string; cost: number }[] = []
): ClinicalRuleResult {
  const safeData = toothData || {};
  const surfs = Array.isArray(safeData.cariousSurfaces) ? safeData.cariousSurfaces : [];
  const text = `${safeData.notes || ""} ${safeData.conditionTag || ""}`.toLowerCase();
  const isTender = Boolean(safeData.tender);
  const surfCount = surfs.length;
  const shortSurfs = surfs.map((s) => s[0]).join("");
  const tNum = parseInt(toothNo.replace(/\D/g, ""), 10);
  
  const isDeciduous = tNum >= 51 && tNum <= 85;
  const isAnterior = [11, 12, 13, 21, 22, 23, 31, 32, 33, 41, 42, 43, 51, 52, 53, 61, 62, 63, 71, 72, 73, 81, 82, 83].includes(tNum);
  const isMaxillaryPosterior = [14, 15, 16, 17, 18, 24, 25, 26, 27, 28].includes(tNum);
  const isThirdMolar = [18, 28, 38, 48].includes(tNum);

  const getLiveCost = (procName: string): number => {
    const found = masterCatalog.find((m) => m.name.toLowerCase() === procName.toLowerCase());
    return found ? found.cost : 0;
  };

  // -------------------------------------------------------------------------
  // 1. COMPLETELY EDENTULOUS / FULL ARCH REHAB (ITI / ABOI Guidelines)
  // -------------------------------------------------------------------------
  if (text.includes("completely edentulous") || text.includes("all missing") || text.includes("full mouth rehab")) {
    return {
      provisionalDiagnosis: "Completely Edentulous Arch / Severe Generalized Wear",
      primary: {
        procedure: "Implant Supported Full Arch Bridge (All-on-6)",
        defaultCost: getLiveCost("Implant Supported Full Arch Bridge (All-on-6)"),
        category: "Advanced",
      },
      alternatives: [
        { procedure: "All-on-4 Implant Prosthesis", defaultCost: getLiveCost("All-on-4 Implant Prosthesis"), category: "Advanced" },
        { procedure: "Zygomatic / Pterygoid Implant System", defaultCost: getLiveCost("Zygomatic / Pterygoid Implant System"), category: "Advanced" },
        { procedure: "Complete Denture BPS", defaultCost: getLiveCost("Complete Denture BPS"), category: "Replacement" },
        { procedure: "Implant Supported Over-Denture", defaultCost: getLiveCost("Implant Supported Over-Denture"), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 2. ADVANCED IMPLANTOLOGY & BONE DEFICIENCY (ITI Guidelines)
  // -------------------------------------------------------------------------
  if (text.includes("bone loss") || text.includes("deficient ridge") || text.includes("sinus") || text.includes("gbr")) {
    const isSinusInvolved = isMaxillaryPosterior && text.includes("sinus");
    return {
      provisionalDiagnosis: isSinusInvolved ? "Maxillary Posterior Edentulism with Pneumatized Sinus" : "Edentulous Space with Severe Ridge Defect",
      primary: {
        procedure: isSinusInvolved ? "Direct Sinus Lift Surgery with Bone Grafting" : "Bone Augmentation Surgery (GBR) + Implant",
        defaultCost: getLiveCost(isSinusInvolved ? "Direct Sinus Lift Surgery with Bone Grafting" : "Bone Augmentation Surgery"),
        category: "Advanced",
      },
      alternatives: [
        { procedure: "Indirect Sinus Lift Surgery with Bone Grafting", defaultCost: getLiveCost("Indirect Sinus Lift Surgery with Bone Grafting"), category: "Advanced" },
        { procedure: "Ridge Splitting / Expansion", defaultCost: getLiveCost("Ridge Splitting / Expansion"), category: "Advanced" },
        { procedure: "Implant Supported Zirconia Crown", defaultCost: getLiveCost("Implant Supported Zirconia Crown"), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 3. ADVANCED ENDODONTICS (AAE Guidelines: Open Apex / Apicoectomy)
  // -------------------------------------------------------------------------
  if (text.includes("open apex") || text.includes("immature") || text.includes("apicoectomy") || text.includes("surgical endo")) {
    return {
      provisionalDiagnosis: text.includes("open apex") ? "Necrotic Pulp with Open Apex (Immature Root)" : "Refractory Apical Periodontitis",
      primary: {
        procedure: text.includes("open apex") ? "MTA Apexification / Apexogenesis" : "Surgical Endodontics (Apicoectomy) with MTA",
        defaultCost: getLiveCost(text.includes("open apex") ? "RCT (Apexification)" : "Surgical Endodontics"),
        category: "Advanced",
      },
      alternatives: [
        { procedure: "Regenerative Endodontics (Revascularization)", defaultCost: getLiveCost("Regenerative Endodontics (Revascularization)"), category: "Advanced" },
        { procedure: "RE-RCT F/b Zirconia Crown", defaultCost: getLiveCost("RE-RCT F/b Zirconia Crown"), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 4. MISSING / EXTRACTED TOOTH (Standard Replacement)
  // -------------------------------------------------------------------------
  if (text.includes("missing") || text.includes("extracted") || text.includes("edentulous")) {
    if (isDeciduous) {
      return {
        provisionalDiagnosis: "Premature Loss of Primary Tooth",
        primary: { procedure: "Space Maintainer (Band & Loop / Nance)", defaultCost: getLiveCost("Space Maintainer"), category: "Conservative" },
        alternatives: [
          { procedure: "No Treatment Needed", defaultCost: getLiveCost("No Treatment Needed"), category: "Conservative" }
        ],
      };
    }
    return {
      provisionalDiagnosis: "Edentulous Space / Missing Tooth",
      primary: {
        procedure: "Implant Supported Zirconia Crown",
        defaultCost: getLiveCost("Implant Supported Zirconia Crown"),
        category: "Ideal",
      },
      alternatives: [
        { procedure: "Bridge Zirconia", defaultCost: getLiveCost("Bridge Zirconia"), category: "Replacement" },
        { procedure: "Bridge PFM", defaultCost: getLiveCost("Bridge PFM"), category: "Replacement" },
        { procedure: "Removable Partial Denture – Flexible", defaultCost: getLiveCost("Removable Partial Denture – Flexible"), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 5. TRAUMA / ELLIS FRACTURE / CHIPPED TOOTH
  // -------------------------------------------------------------------------
  if (text.includes("trauma") || text.includes("fracture") || text.includes("broken") || text.includes("chipped")) {
    if (isTender || text.includes("pulp")) {
      return {
        provisionalDiagnosis: "Complicated Crown Fracture (Pulp Involved)",
        primary: { procedure: "RCT F/b Zirconia Crown", defaultCost: getLiveCost("RCT F/b Zirconia Crown"), category: "Ideal" },
        alternatives: [
          { procedure: "RCT F/b Post & Core + Crown", defaultCost: getLiveCost("RCT F/b Zirconia Crown"), category: "Ideal" },
          { procedure: "Segment Re-attachment with RCT", defaultCost: getLiveCost("Segment Re-attachment with RCT"), category: "Conservative" },
        ],
      };
    }
    return {
      provisionalDiagnosis: "Uncomplicated Crown Fracture (Enamel/Dentin)",
      primary: { procedure: "Composite Build-up / Restoration", defaultCost: getLiveCost("Restoration Composite"), category: "Conservative" },
      alternatives: [
        { procedure: "Segment Re-attachment", defaultCost: getLiveCost("Segment Re-attachment"), category: "Ideal" },
        { procedure: "Ceramic Veneer", defaultCost: getLiveCost("Ceramic Veneer"), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 6. GROSS DECAY / ROOT PIECE / GRADE III MOBILITY
  // -------------------------------------------------------------------------
  if (
    text.includes("root piece") || text.includes("grossly") || text.includes("unrestorable") ||
    text.includes("grade iii") || text.includes("grade 3")
  ) {
    return {
      provisionalDiagnosis: text.includes("root piece") ? "Retained Root Piece" : text.includes("mobility") ? "Severe Periodontitis (Grade III)" : "Grossly Decayed Unrestorable Crown",
      primary: { procedure: "Extraction", defaultCost: getLiveCost("Extraction"), category: "Surgical" },
      alternatives: [
        { procedure: "Extraction Surgical", defaultCost: getLiveCost("Extraction Surgical"), category: "Surgical" },
        { procedure: "Extraction F/b Immediate Implant", defaultCost: getLiveCost("Implant Supported Zirconia Crown"), category: "Advanced" },
        { procedure: "Extraction F/b Zirconia Bridge", defaultCost: getLiveCost("Extraction F/b Zirconia Bridge"), category: "Replacement" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 7. IMPACTED 3RD MOLAR
  // -------------------------------------------------------------------------
  if (text.includes("impacted") || text.includes("impaction") || (isThirdMolar && (isTender || text.includes("pain")))) {
    return {
      provisionalDiagnosis: "Impacted 3rd Molar / Pericoronitis",
      primary: { procedure: "Extraction Surgical", defaultCost: getLiveCost("Extraction Surgical"), category: "Surgical" },
      alternatives: [
        { procedure: "Operculectomy", defaultCost: getLiveCost("Periodontal Surgery"), category: "Surgical" },
        { procedure: "Extraction", defaultCost: getLiveCost("Extraction"), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 8. FAILED RCT / POST-RCT PAIN / PERIAPICAL LESION
  // -------------------------------------------------------------------------
  if ((text.includes("rct") || text.includes("crown") || text.includes("cap")) && (isTender || text.includes("pain") || text.includes("pus") || text.includes("lesion"))) {
    return {
      provisionalDiagnosis: "Failed Endodontic Treatment / Secondary Apical Periodontitis",
      primary: { procedure: "RE-RCT F/b Zirconia Crown", defaultCost: getLiveCost("RE-RCT F/b Zirconia Crown"), category: "Ideal" },
      alternatives: [
        { procedure: "RE-RCT Only", defaultCost: getLiveCost("RE-RCT Only"), category: "Conservative" },
        { procedure: "Surgical Endodontics (Apicoectomy)", defaultCost: getLiveCost("Surgical Endodontics"), category: "Advanced" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 9. CROWN SENSITIVITY / MARGINAL LEAKAGE
  // -------------------------------------------------------------------------
  if ((text.includes("crown") || text.includes("cap")) && text.includes("sensitivity") && !isTender) {
    return {
      provisionalDiagnosis: "Marginal Leakage / Defective Prosthesis",
      primary: { procedure: "Re-Do-Crown", defaultCost: getLiveCost("Re-Do-Crown"), category: "Ideal" },
      alternatives: [
        { procedure: "Crown Re-cementation", defaultCost: getLiveCost("Crown Re-cementation"), category: "Conservative" },
        { procedure: "Re-Do-POR", defaultCost: getLiveCost("Re-Do-POR"), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 10. ACUTE IRREVERSIBLE PULPITIS / TENDER / DEEP PAIN (RCT PATHWAY)
  // -------------------------------------------------------------------------
  if (isTender || text.includes("pulp") || text.includes("night pain") || text.includes("throbbing") || text.includes("abscess")) {
    if (isDeciduous) {
      return {
        provisionalDiagnosis: "Irreversible Pulpitis / Necrosis (Deciduous)",
        primary: { procedure: "Pulpectomy F/b SS Crown", defaultCost: getLiveCost("Pulpectomy F/b SS Crown"), category: "Ideal" },
        alternatives: [
          { procedure: "Pulpectomy Only", defaultCost: getLiveCost("Pulpectomy Only"), category: "Conservative" },
          { procedure: "Extraction Deciduous tooth", defaultCost: getLiveCost("Extraction Deciduous tooth"), category: "Surgical" },
        ],
      };
    }
    return {
      provisionalDiagnosis: "Acute Irreversible Pulpitis / Apical Periodontitis",
      primary: { procedure: "RCT F/b Zirconia Crown", defaultCost: getLiveCost("RCT F/b Zirconia Crown"), category: "Ideal" },
      alternatives: [
        { procedure: "RCT F/b PFM Crown", defaultCost: getLiveCost("RCT F/b PFM Crown"), category: "Replacement" },
        { procedure: "RCT F/b Emax Crown", defaultCost: getLiveCost("RCT F/b Emax Crown"), category: "Ideal" },
        { procedure: "RCT F/b Composite Restoration only", defaultCost: getLiveCost("RCT F/b Composite Restoration only"), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 11. DEEP CARIES APPROACHING PULP (Reversible Pulpitis / Pulp Capping)
  // -------------------------------------------------------------------------
  if (text.includes("approaching pulp") || text.includes("deep caries") || text.includes("pulp capping")) {
    if (isDeciduous) {
      return {
        provisionalDiagnosis: "Deep Caries (Deciduous)",
        primary: { procedure: "Restoration Composite", defaultCost: getLiveCost("Restoration Composite"), category: "Conservative" },
        alternatives: [
          { procedure: "SDF Application", defaultCost: getLiveCost("SDF Application"), category: "Conservative" },
        ]
      };
    }
    return {
      provisionalDiagnosis: "Reversible Pulpitis (Deep Dentinal Lesion)",
      primary: { procedure: "Restoration Composite-Indirect Pulp Capping", defaultCost: getLiveCost("Restoration Composite-Indirect Pulp Capping"), category: "Conservative" },
      alternatives: [
        { procedure: "Restoration Composite-Direct Pulp Capping", defaultCost: getLiveCost("Restoration Composite-Direct Pulp Capping"), category: "Conservative" },
        { procedure: "RCT F/b Zirconia Crown", defaultCost: getLiveCost("RCT F/b Zirconia Crown"), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 12. PERIODONTAL DISEASE / TOOTH MOBILITY (Grade I / II)
  // -------------------------------------------------------------------------
  if (text.includes("mobility") || text.includes("periodontitis") || text.includes("pocket")) {
    return {
      provisionalDiagnosis: "Chronic Periodontitis / Localized Mobility",
      primary: { procedure: "Deep Curettage", defaultCost: getLiveCost("Deep Curettage"), category: "Conservative" },
      alternatives: [
        { procedure: "Periodontal Surgery", defaultCost: getLiveCost("Periodontal Surgery"), category: "Surgical" },
        { procedure: "Tooth Splinting", defaultCost: getLiveCost("Tooth Splinting"), category: "Conservative" },
        { procedure: "Bone Augmentation Surgery", defaultCost: getLiveCost("Bone Augmentation Surgery"), category: "Advanced" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 13. AESTHETICS: DIGITAL SMILE DESIGN / VENEERS / DIASTEMA
  // -------------------------------------------------------------------------
  if (text.includes("discolour") || text.includes("fluorosis") || text.includes("diastema") || text.includes("spacing") || text.includes("stain") || text.includes("aesthetic")) {
    return {
      provisionalDiagnosis: text.includes("diastema") ? "Midline Diastema" : "Aesthetic Compromise / Fluorosis",
      primary: { procedure: "Ceramic Veneer", defaultCost: getLiveCost("Ceramic Veneer"), category: "Ideal" },
      alternatives: [
        { procedure: "Composite Veneer", defaultCost: getLiveCost("Composite Veneer"), category: "Conservative" },
        { procedure: "Digital Mock up", defaultCost: getLiveCost("Digital Mock up"), category: "Advanced" },
        { procedure: "Orthodontic Treatment with Clear Aligners", defaultCost: getLiveCost("Orthodontic Treatment with Clear Aligners"), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 14. ROUTINE CARIES (By Surface Count)
  // -------------------------------------------------------------------------
  if (surfCount > 0 || text.includes("caries") || text.includes("decay") || text.includes("cavity")) {
    const surfName = shortSurfs ? ` (${shortSurfs})` : "";
    if (surfCount >= 2) {
      return {
        provisionalDiagnosis: `Complex Multi-Surface Caries${surfName}`,
        primary: { procedure: "Restoration Composite", defaultCost: getLiveCost("Restoration Composite"), category: "Conservative" },
        alternatives: [
          { procedure: "RCT F/b Emax Onlay", defaultCost: getLiveCost("RCT F/b Emax Onlay"), category: "Ideal" },
          { procedure: "Restoration GIC", defaultCost: getLiveCost("Restoration GIC"), category: "Conservative" },
        ],
      };
    }
    return {
      provisionalDiagnosis: `Dental Caries${surfName}`,
      primary: { procedure: "Restoration Composite", defaultCost: getLiveCost("Restoration Composite"), category: "Conservative" },
      alternatives: [
        { procedure: "Restoration GIC", defaultCost: getLiveCost("Restoration GIC"), category: "Conservative" },
        { procedure: "Pit & Fissure Sealant", defaultCost: getLiveCost("Pit & Fissure Sealant"), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 15. SAFE FALLBACK
  // -------------------------------------------------------------------------
  return {
    provisionalDiagnosis: "Clinical Examination / Observation",
    primary: { procedure: "Consultation", defaultCost: getLiveCost("Consultation"), category: "Conservative" },
    alternatives: [
      { procedure: "Scaling", defaultCost: getLiveCost("Scaling"), category: "Maintenance" },
      { procedure: "IOPA Radiograph", defaultCost: getLiveCost("IOPA Radiograph"), category: "Conservative" },
    ],
  };
}

// 🌟 IOPA & CBCT Live Findings Integration Extension (Fully Connected)
export function resolveIopaEnhancedTreatmentOptions(
  toothNo: string,
  iopaFindings: {
    periapicalPathology?: string[];
    rootAnatomy?: string[];
    cariesSurfaces?: string[];
    cariesDepth?: string[];
    impaction?: string[];
    boneLevel?: string[];
    boneAdequacy?: string;
    priorTreatment?: string[];
  },
  masterCatalog: { name: string; cost: number }[] = []
): ClinicalRuleResult | null {
  const lesions = iopaFindings.periapicalPathology || [];
  const impactions = iopaFindings.impaction || [];
  const depths = iopaFindings.cariesDepth || [];
  const boneAdequacy = iopaFindings.boneAdequacy || "";

  const getLiveCost = (procName: string): number => {
    const found = masterCatalog.find((m) => m.name.toLowerCase() === procName.toLowerCase());
    return found ? found.cost : 0;
  };

  // 1. Fracture Diagnosis
  if (lesions.some((l) => l.toLowerCase().includes("fracture"))) {
    return {
      provisionalDiagnosis: "Vertical / Horizontal Root Fracture (Unrestorable)",
      primary: { procedure: "Extraction", defaultCost: getLiveCost("Extraction"), category: "Surgical" },
      alternatives: [
        { procedure: "Extraction Surgical", defaultCost: getLiveCost("Extraction Surgical"), category: "Surgical" },
        { procedure: "Extraction F/b Immediate Implant", defaultCost: getLiveCost("Implant Supported Zirconia Crown"), category: "Advanced" },
      ],
    };
  }

  // 2. Refractory Periapical Lesion / Cyst / Abscess
  if (lesions.some((l) => l.toLowerCase().includes("cyst") || l.toLowerCase().includes("abscess") || l.toLowerCase().includes("j-shaped"))) {
    return {
      provisionalDiagnosis: "Refractory Periapical Lesion / Cyst / J-shaped Radiolucency",
      primary: { procedure: "Surgical Endodontics (Apicoectomy)", defaultCost: getLiveCost("Surgical Endodontics"), category: "Advanced" },
      alternatives: [
        { procedure: "RE-RCT F/b Zirconia Crown", defaultCost: getLiveCost("RE-RCT F/b Zirconia Crown"), category: "Ideal" },
        { procedure: "Extraction", defaultCost: getLiveCost("Extraction"), category: "Surgical" },
      ],
    };
  }

  // 3. Impaction
  if (impactions.length > 0) {
    return {
      provisionalDiagnosis: `Impacted Tooth (${impactions.join(", ")})`,
      primary: { procedure: "Extraction Surgical", defaultCost: getLiveCost("Extraction Surgical"), category: "Surgical" },
      alternatives: [{ procedure: "Extraction", defaultCost: getLiveCost("Extraction"), category: "Conservative" }],
    };
  }

  // 4. Deep Pulp/Root Caries
  if (depths.some((d) => d.includes("Pulp") || d.includes("Root"))) {
    return {
      provisionalDiagnosis: "Pulpal Involvement / Deep Caries",
      primary: { procedure: "RCT F/b Zirconia Crown", defaultCost: getLiveCost("RCT F/b Zirconia Crown"), category: "Ideal" },
      alternatives: [
        { procedure: "RCT F/b PFM Crown", defaultCost: getLiveCost("RCT F/b PFM Crown"), category: "Replacement" },
      ],
    };
  }

  // 5. Inadequate Bone Support
  if (boneAdequacy === "Inadequate") {
    return {
      provisionalDiagnosis: "Severe Periodontal Bone Loss",
      primary: { procedure: "Bone Augmentation Surgery", defaultCost: getLiveCost("Bone Augmentation Surgery"), category: "Advanced" },
      alternatives: [{ procedure: "Deep Curettage", defaultCost: getLiveCost("Deep Curettage"), category: "Conservative" }],
    };
  }

  return null;
}