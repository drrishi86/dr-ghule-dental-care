// 🦷 Dr. Ghule Dental Care & Root Canal Centre
// Intelligent Clinical Decision Engine Matrix
// Maps Clinical Findings, Odontogram States & Symptoms to Hierarchical Treatment Options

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

/**
 * Intelligent decision resolver based on tooth findings, surfaces, and clinical notes
 */
export function resolveClinicalTreatmentOptions(
  toothNo: string,
  toothData: {
    selected?: boolean;
    tender?: boolean;
    cariousSurfaces?: string[];
    notes?: string;
  },
  masterCatalog: { name: string; cost: number }[] = []
): ClinicalRuleResult {
  const surfs = Array.isArray(toothData.cariousSurfaces) ? toothData.cariousSurfaces : [];
  const notesLower = (toothData.notes || "").toLowerCase();
  const isTender = Boolean(toothData.tender);
  const surfCount = surfs.length;
  const shortSurfs = surfs.map((s) => s[0]).join("");
  const tNum = parseInt(toothNo.replace(/\D/g, ""), 10);
  const isDeciduous = (tNum >= 51 && tNum <= 85);

  // Helper to lookup accurate price from clinic's Master Catalog
  const getCatalogCost = (procName: string, fallback: number): number => {
    const found = masterCatalog.find(
      (m) => m.name.toLowerCase() === procName.toLowerCase()
    );
    return found ? found.cost : fallback;
  };

  // -------------------------------------------------------------------------
  // 1. MISSING / EXTRACTED TOOTH (Tooth Replacement Protocols)
  // -------------------------------------------------------------------------
  if (notesLower.includes("missing") || notesLower.includes("extracted")) {
    return {
      provisionalDiagnosis: "Missing Tooth (Edentulous Space)",
      primary: {
        procedure: "Implant Supported Zirconia Crown",
        defaultCost: getCatalogCost("Implant Supported Zirconia Crown", 32000),
        category: "Ideal",
      },
      alternatives: [
        {
          procedure: "Bridge Zirconia",
          defaultCost: getCatalogCost("Bridge Zirconia", 19500),
          category: "Replacement",
        },
        {
          procedure: "Bridge PFM",
          defaultCost: getCatalogCost("Bridge PFM", 10500),
          category: "Replacement",
        },
        {
          procedure: "Removable Partial Denture – Flexible",
          defaultCost: getCatalogCost("Removable Partial Denture – Flexible", 6000),
          category: "Replacement",
        },
        {
          procedure: "Removable Partial Denture – Basic",
          defaultCost: getCatalogCost("Removable Partial Denture – Basic", 1500),
          category: "Replacement",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 2. ROOT PIECE / GROSSLY DECAYED / UNRESTORABLE / GRADE III MOBILITY
  // -------------------------------------------------------------------------
  if (
    notesLower.includes("root piece") ||
    notesLower.includes("grossly") ||
    notesLower.includes("unrestorable") ||
    notesLower.includes("grade iii") ||
    notesLower.includes("grade 3")
  ) {
    return {
      provisionalDiagnosis: notesLower.includes("root piece")
        ? "Retained Root Piece"
        : notesLower.includes("mobility")
        ? "Severe Periodontitis (Grade III Mobility)"
        : "Grossly Decayed Unrestorable Crown",
      primary: {
        procedure: "Extraction",
        defaultCost: getCatalogCost("Extraction", 800),
        category: "Surgical",
      },
      alternatives: [
        {
          procedure: "Extraction Surgical",
          defaultCost: getCatalogCost("Extraction Surgical", 2500),
          category: "Surgical",
        },
        {
          procedure: "Extraction F/b Zirconia Bridge",
          defaultCost: getCatalogCost("Extraction F/b Zirconia Bridge", 20300),
          category: "Replacement",
        },
        {
          procedure: "Implant Supported Zirconia Crown",
          defaultCost: getCatalogCost("Implant Supported Zirconia Crown", 32000),
          category: "Ideal",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 3. IMPACTED TOOTH / 3RD MOLAR
  // -------------------------------------------------------------------------
  if (notesLower.includes("impacted") || notesLower.includes("impaction")) {
    return {
      provisionalDiagnosis: "Impacted Tooth / Pericoronitis",
      primary: {
        procedure: "Extraction Surgical",
        defaultCost: getCatalogCost("Extraction Surgical", 2500),
        category: "Surgical",
      },
      alternatives: [
        {
          procedure: "Extraction",
          defaultCost: getCatalogCost("Extraction", 800),
          category: "Conservative",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 4. PREVIOUSLY TREATED TOOTH WITH PAIN / SYMPTOMS (Post-RCT / Crown Pain)
  // -------------------------------------------------------------------------
  if (
    (notesLower.includes("rct") || notesLower.includes("crown") || notesLower.includes("cap")) &&
    (isTender || notesLower.includes("pain") || notesLower.includes("swelling") || notesLower.includes("pus") || notesLower.includes("abscess"))
  ) {
    return {
      provisionalDiagnosis: "Failed RCT / Secondary Periapical Infection",
      primary: {
        procedure: "RE-RCT F/b Zirconia Crown",
        defaultCost: getCatalogCost("RE-RCT F/b Zirconia Crown", 10500),
        category: "Ideal",
      },
      alternatives: [
        {
          procedure: "RE-RCT Only",
          defaultCost: getCatalogCost("RE-RCT Only", 4500),
          category: "Conservative",
        },
        {
          procedure: "Extraction F/b Zirconia Bridge",
          defaultCost: getCatalogCost("Extraction F/b Zirconia Bridge", 20300),
          category: "Replacement",
        },
        {
          procedure: "Implant Supported Zirconia Crown",
          defaultCost: getCatalogCost("Implant Supported Zirconia Crown", 32000),
          category: "Ideal",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 5. CROWN SENSITIVITY WITHOUT TENDERNESS (Loose Crown / Margins)
  // -------------------------------------------------------------------------
  if (
    (notesLower.includes("crown") || notesLower.includes("cap")) &&
    notesLower.includes("sensitivity") &&
    !isTender
  ) {
    return {
      provisionalDiagnosis: "Marginal Leakage / Defective Prosthesis",
      primary: {
        procedure: "Re-Do-Crown",
        defaultCost: getCatalogCost("Re-Do-Crown", 4000),
        category: "Ideal",
      },
      alternatives: [
        {
          procedure: "Crown Re-cementation",
          defaultCost: getCatalogCost("Crown Re-cementation", 500),
          category: "Conservative",
        },
        {
          procedure: "Re-Do-POR",
          defaultCost: getCatalogCost("Re-Do-POR", 1200),
          category: "Conservative",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 6. IRREVERSIBLE PULPITIS / TENDER / DEEP PULPAL PAIN (RCT Pathway)
  // -------------------------------------------------------------------------
  if (
    isTender ||
    notesLower.includes("pulp") ||
    notesLower.includes("night pain") ||
    notesLower.includes("throbbing") ||
    notesLower.includes("abscess") ||
    notesLower.includes("apical")
  ) {
    if (isDeciduous) {
      return {
        provisionalDiagnosis: "Pulpal Necrosis / Irreversible Pulpitis (Deciduous)",
        primary: {
          procedure: "Pulpectomy F/b SS Crown",
          defaultCost: getCatalogCost("Pulpectomy F/b SS Crown", 3500),
          category: "Ideal",
        },
        alternatives: [
          {
            procedure: "Pulpectomy Only",
            defaultCost: getCatalogCost("Pulpectomy Only", 2000),
            category: "Conservative",
          },
          {
            procedure: "Extraction Deciduous tooth",
            defaultCost: getCatalogCost("Extraction Deciduous tooth", 500),
            category: "Surgical",
          },
        ],
      };
    }

    return {
      provisionalDiagnosis: "Acute Irreversible Pulpitis / Apical Periodontitis",
      primary: {
        procedure: "RCT F/b Zirconia Crown",
        defaultCost: getCatalogCost("RCT F/b Zirconia Crown", 9500),
        category: "Ideal",
      },
      alternatives: [
        {
          procedure: "RCT F/b PFM Crown",
          defaultCost: getCatalogCost("RCT F/b PFM Crown", 6500),
          category: "Replacement",
        },
        {
          procedure: "RCT F/b Composite Restoration only",
          defaultCost: getCatalogCost("RCT F/b Composite Restoration only", 4500),
          category: "Conservative",
        },
        {
          procedure: "RCT F/b Emax Onlay",
          defaultCost: getCatalogCost("RCT F/b Emax Onlay", 8500),
          category: "Ideal",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 7. DEEP CARIES APPROACHING PULP (Reversible Pulpitis / Pulp Capping)
  // -------------------------------------------------------------------------
  if (
    notesLower.includes("approaching pulp") ||
    notesLower.includes("deep caries") ||
    notesLower.includes("pulp capping")
  ) {
    return {
      provisionalDiagnosis: "Reversible Pulpitis (Deep Dentinal Lesion)",
      primary: {
        procedure: "Restoration Composite-Indirect Pulp Capping",
        defaultCost: getCatalogCost("Restoration Composite-Indirect Pulp Capping", 1500),
        category: "Conservative",
      },
      alternatives: [
        {
          procedure: "Restoration Composite-Direct Pulp Capping",
          defaultCost: getCatalogCost("Restoration Composite-Direct Pulp Capping", 1800),
          category: "Conservative",
        },
        {
          procedure: "RCT F/b Zirconia Crown",
          defaultCost: getCatalogCost("RCT F/b Zirconia Crown", 9500),
          category: "Ideal",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 8. ATTRITION / ABRASION / EROSION / ABFRACTION
  // -------------------------------------------------------------------------
  if (
    notesLower.includes("attrition") ||
    notesLower.includes("abrasion") ||
    notesLower.includes("erosion") ||
    notesLower.includes("abfraction")
  ) {
    return {
      provisionalDiagnosis: "Cervical Wear / Attrition (Dentin Exposed)",
      primary: {
        procedure: "Restoration Composite",
        defaultCost: getCatalogCost("Restoration Composite", 1200),
        category: "Conservative",
      },
      alternatives: [
        {
          procedure: "Restoration GIC",
          defaultCost: getCatalogCost("Restoration GIC", 800),
          category: "Conservative",
        },
        {
          procedure: "Crown Zirconia",
          defaultCost: getCatalogCost("Crown Zirconia", 6500),
          category: "Ideal",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 9. TOOTH MOBILITY (Grade I / II)
  // -------------------------------------------------------------------------
  if (notesLower.includes("mobility") || notesLower.includes("periodontitis")) {
    return {
      provisionalDiagnosis: "Chronic Periodontitis with Hypermobility",
      primary: {
        procedure: "Deep Curettage",
        defaultCost: getCatalogCost("Deep Curettage", 2000),
        category: "Conservative",
      },
      alternatives: [
        {
          procedure: "Scaling",
          defaultCost: getCatalogCost("Scaling", 1000),
          category: "Maintenance",
        },
        {
          procedure: "Tooth Splinting",
          defaultCost: getCatalogCost("Tooth Splinting", 2500),
          category: "Conservative",
        },
        {
          procedure: "Periodontal Surgery",
          defaultCost: getCatalogCost("Periodontal Surgery", 8000),
          category: "Surgical",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 10. DISCOLOURED TOOTH / FLUOROSIS / TRAUMA
  // -------------------------------------------------------------------------
  if (
    notesLower.includes("discolour") ||
    notesLower.includes("fluorosis") ||
    notesLower.includes("stain")
  ) {
    return {
      provisionalDiagnosis: notesLower.includes("fluorosis") ? "Dental Fluorosis" : "Non-Vital Discoloration",
      primary: {
        procedure: "Ceramic Veneer",
        defaultCost: getCatalogCost("Ceramic Veneer", 9000),
        category: "Ideal",
      },
      alternatives: [
        {
          procedure: "Composite Veneer",
          defaultCost: getCatalogCost("Composite Veneer", 3500),
          category: "Conservative",
        },
        {
          procedure: "Tooth Whitening",
          defaultCost: getCatalogCost("Tooth Whitening", 6000),
          category: "Conservative",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 11. DIASTEMA / SPACING
  // -------------------------------------------------------------------------
  if (notesLower.includes("diastema") || notesLower.includes("spacing")) {
    return {
      provisionalDiagnosis: "Midline / Interdental Diastema",
      primary: {
        procedure: "Composite Veneer",
        defaultCost: getCatalogCost("Composite Veneer", 3500),
        category: "Conservative",
      },
      alternatives: [
        {
          procedure: "Ceramic Veneer",
          defaultCost: getCatalogCost("Ceramic Veneer", 9000),
          category: "Ideal",
        },
        {
          procedure: "Orthodontic Treatment with Clear Aligners",
          defaultCost: getCatalogCost("Orthodontic Treatment with Clear Aligners", 85000),
          category: "Ideal",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 12. ROUTINE CARIES BY SURFACE COUNT (Single vs Complex MODBL)
  // -------------------------------------------------------------------------
  if (surfCount > 0 || notesLower.includes("caries") || notesLower.includes("decay")) {
    if (surfCount >= 2) {
      return {
        provisionalDiagnosis: `Complex Multi-Surface Caries (${shortSurfs || "MOD"})`,
        primary: {
          procedure: `Restoration Composite (${shortSurfs || "MOD"})`,
          defaultCost: getCatalogCost("Restoration Composite", 1200) + 300,
          category: "Conservative",
        },
        alternatives: [
          {
            procedure: "RCT F/b Emax Onlay",
            defaultCost: getCatalogCost("RCT F/b Emax Onlay", 8500),
            category: "Ideal",
          },
          {
            procedure: `Restoration GIC (${shortSurfs || "MOD"})`,
            defaultCost: getCatalogCost("Restoration GIC", 800),
            category: "Conservative",
          },
          {
            procedure: "Crown Zirconia",
            defaultCost: getCatalogCost("Crown Zirconia", 6500),
            category: "Ideal",
          },
        ],
      };
    }

    // Single Surface Caries (O, B, L, M, D)
    const surfName = shortSurfs ? ` (${shortSurfs})` : "";
    return {
      provisionalDiagnosis: `Enamel/Dentin Caries${surfName}`,
      primary: {
        procedure: `Restoration Composite${surfName}`,
        defaultCost: getCatalogCost("Restoration Composite", 1200),
        category: "Conservative",
      },
      alternatives: [
        {
          procedure: `Restoration GIC${surfName}`,
          defaultCost: getCatalogCost("Restoration GIC", 800),
          category: "Conservative",
        },
        {
          procedure: "Pit & Fissure Sealant",
          defaultCost: getCatalogCost("Pit & Fissure Sealant", 600),
          category: "Conservative",
        },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 13. DEFAULT FALLBACK
  // -------------------------------------------------------------------------
  return {
    provisionalDiagnosis: notesLower ? toothData.notes! : "Clinical Observation",
    primary: {
      procedure: "Consultation",
      defaultCost: getCatalogCost("Consultation", 200),
      category: "Conservative",
    },
    alternatives: [
      {
        procedure: "No Treatment Needed",
        defaultCost: 0,
        category: "Conservative",
      },
      {
        procedure: "IOPA Radiograph",
        defaultCost: getCatalogCost("IOPA Radiograph", 200),
        category: "Conservative",
      },
    ],
  };
}