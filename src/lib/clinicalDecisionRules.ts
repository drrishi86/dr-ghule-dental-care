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

// =========================================================================
// 🌐 16. CENTRAL FINANCIAL & TIMEZONE PRECISION HELPERS (Zero-Drift)
// =========================================================================

/**
 * Returns today's date in local clinic timezone (IST / local) formatted as "YYYY-MM-DD".
 * Permanently prevents the UTC midnight rollover bug (where 00:00 - 05:30 IST rolls back to yesterday).
 */
export function getClinicLocalDate(dateObj: Date = new Date()): string {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Standardizes floating-point currency calculations to avoid JS 0.1 + 0.2 precision drift.
 */
export function safeRoundCurrency(amount: number | string | null | undefined): number {
  const num = Number(amount);
  if (!num || isNaN(num) || !isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Universal date parser that reliably parses YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, and ISO timestamps.
 */
export function parseClinicDate(dStr: string | null | undefined): Date {
  if (!dStr) return new Date();
  const clean = String(dStr).trim();

  // 1. DD/MM/YYYY or DD-MM-YYYY
  if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/.test(clean)) {
    const sep = clean.includes("/") ? "/" : "-";
    const [d, m, y] = clean.split(sep).map((p) => parseInt(p, 10));
    return new Date(y, m - 1, d);
  }

  // 2. YYYY-MM-DD
  if (/^\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}$/.test(clean)) {
    const sep = clean.includes("/") ? "/" : "-";
    const [y, m, d] = clean.split(sep).map((p) => parseInt(p, 10));
    return new Date(y, m - 1, d);
  }

  const parsed = new Date(clean);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

/**
 * Formats any supported date string or Date object cleanly into Indian display format (DD/MM/YYYY).
 */
export function formatClinicDateDisplay(dStr: string | Date | null | undefined): string {
  if (!dStr) return "—";
  if (dStr instanceof Date) {
    const d = String(dStr.getDate()).padStart(2, "0");
    const m = String(dStr.getMonth() + 1).padStart(2, "0");
    const y = dStr.getFullYear();
    return `${d}/${m}/${y}`;
  }
  const clean = String(dStr).trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(clean)) return clean;
  const parsed = parseClinicDate(clean);
  const d = String(parsed.getDate()).padStart(2, "0");
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const y = parsed.getFullYear();
  return `${d}/${m}/${y}`;
}

// =========================================================================
// 💊 17. CENTRAL CLINICAL DRUG INTERACTION & SAFETY ENGINE
// =========================================================================

export interface ClinicalDrugAlert {
  category: string;
  alert: string;
  severity: "critical" | "warning" | "info";
  color: string;
}

export interface PatientSafetyProfile {
  medicalHistory?: string[] | string;
  currentMedications?: string[] | string;
  age?: string | number;
  weight?: string | number;
  gender?: string;
  isPregnant?: boolean;
}

/**
 * Evaluates a list of prescribed medicines against the patient's medical history,
 * age, weight, and concurrent drug regimen for life-threatening interactions,
 * anaphylaxis risk, Samter's triad bronchospasm, and pregnancy contraindications.
 */
export function evaluatePrescriptionSafety(
  patient: PatientSafetyProfile,
  prescribedMeds: Array<{ name: string; dose?: string }>
): ClinicalDrugAlert[] {
  const alerts: ClinicalDrugAlert[] = [];
  if (!prescribedMeds || prescribedMeds.length === 0) return alerts;

  // Normalize medical history & medications text
  const medHistoryText = Array.isArray(patient.medicalHistory)
    ? patient.medicalHistory.join(" ").toLowerCase()
    : String(patient.medicalHistory || "").toLowerCase();

  const currentMedsText = Array.isArray(patient.currentMedications)
    ? patient.currentMedications.join(" ").toLowerCase()
    : String(patient.currentMedications || "").toLowerCase();

  const combinedProfile = `${medHistoryText} ${currentMedsText} ${patient.gender || ""} ${patient.isPregnant ? "pregnant pregnancy" : ""}`.toLowerCase();

  const medNamesLower = prescribedMeds.map((m) => String(m.name || "").toLowerCase());

  // Drug Class Classifiers
  const hasPenicillin = medNamesLower.some(
    (n) => n.includes("amoxicillin") || n.includes("ampicillin") || n.includes("clavam") || n.includes("augmentin") || n.includes("mox") || n.includes("penicillin")
  );
  const hasCephalosporin = medNamesLower.some(
    (n) => n.includes("cefixime") || n.includes("zifi") || n.includes("cefpodoxime") || n.includes("mono") || n.includes("taxim") || n.includes("cephalexin")
  );
  const hasNSAID = medNamesLower.some(
    (n) => n.includes("aceclofenac") || n.includes("ibuprofen") || n.includes("combiflam") || n.includes("diclofenac") || n.includes("zerodol") || n.includes("ketorolac") || n.includes("etoricoxib") || n.includes("nimesulide")
  );
  const hasMetronidazole = medNamesLower.some(
    (n) => n.includes("metronidazole") || n.includes("flagyl") || n.includes("metrogyl") || n.includes("ornidazole")
  );
  const hasFluoroquinolone = medNamesLower.some(
    (n) => n.includes("ciprofloxacin") || n.includes("ofloxacin") || n.includes("levofloxacin") || n.includes("norfloxacin")
  );
  const hasMacrolide = medNamesLower.some(
    (n) => n.includes("azithromycin") || n.includes("erythromycin") || n.includes("clarithromycin") || n.includes("azi")
  );
  const hasTetracycline = medNamesLower.some(
    (n) => n.includes("doxycycline") || n.includes("tetracycline") || n.includes("minocycline")
  );

  // 1. ANAPHYLAXIS & PENICILLIN ALLERGY
  if (combinedProfile.includes("allergy") || combinedProfile.includes("penicillin")) {
    if (hasPenicillin) {
      alerts.push({
        category: "⚠️ DRUG ALLERGY (ANAPHYLAXIS RISK)",
        alert: "Patient has documented Penicillin allergy! Strictly avoid Amoxicillin / Ampicillin / Clavam. Risk of severe anaphylactic shock.",
        severity: "critical",
        color: "bg-red-600 text-white border-red-800 animate-pulse font-black shadow-md",
      });
    }
    if (hasCephalosporin) {
      alerts.push({
        category: "⚠️ CEPHALOSPORIN CROSS-REACTIVITY (10% RISK)",
        alert: "Patient has Penicillin allergy! Cephalosporins (Cefixime/Zifi) share beta-lactam ring with ~10% cross-allergy potential. Exercise caution.",
        severity: "warning",
        color: "bg-amber-500 text-white border-amber-700 font-bold",
      });
    }
  }

  // 2. ASTHMA & NSAIDs (SAMTER'S TRIAD / BRONCHOSPASM)
  if (combinedProfile.includes("asthma") || combinedProfile.includes("copd") || combinedProfile.includes("wheezing")) {
    if (hasNSAID) {
      alerts.push({
        category: "Asthma / Bronchospasm Risk (Samter's Triad)",
        alert: "NSAIDs (Aceclofenac, Ibuprofen, Diclofenac) can trigger life-threatening acute bronchospasm in asthmatics. Prefer plain Paracetamol.",
        severity: "critical",
        color: "bg-cyan-100 text-cyan-950 border-cyan-400 font-bold",
      });
    }
  }

  // 3. PREGNANCY & LACTATION CONTRAINDICATIONS
  if (combinedProfile.includes("pregnancy") || combinedProfile.includes("pregnant") || combinedProfile.includes("gestation")) {
    if (hasNSAID) {
      alerts.push({
        category: "Pregnancy Contraindication (NSAIDs)",
        alert: "NSAIDs in 3rd trimester cause premature closure of ductus arteriosus and oligohydramnios. Strictly use Paracetamol instead.",
        severity: "critical",
        color: "bg-purple-100 text-purple-950 border-purple-400 font-bold",
      });
    }
    if (hasMetronidazole) {
      alerts.push({
        category: "Metronidazole in 1st Trimester",
        alert: "Metronidazole is contraindicated in 1st trimester of pregnancy due to theoretical mutagenic risk.",
        severity: "warning",
        color: "bg-purple-100 text-purple-950 border-purple-400 font-bold",
      });
    }
    if (hasFluoroquinolone || hasTetracycline) {
      alerts.push({
        category: "Teratogenic / Cartilage & Tooth Damage Risk",
        alert: "Fluoroquinolones cause arthropathy in developing cartilage; Tetracyclines cause permanent tooth discoloration and enamel hypoplasia. Contraindicated.",
        severity: "critical",
        color: "bg-red-600 text-white border-red-800 font-black",
      });
    }
  }

  // 4. METRONIDAZOLE SEVERE DRUG-DRUG INTERACTIONS
  if (hasMetronidazole) {
    if (combinedProfile.includes("alcohol") || combinedProfile.includes("disulfiram")) {
      alerts.push({
        category: "🚨 DISULFIRAM-LIKE REACTION",
        alert: "Metronidazole + Alcohol: Severe vomiting, facial flushing, tachycardia, and hypotension. Strictly avoid alcohol during & 48h post-course.",
        severity: "critical",
        color: "bg-red-600 text-white border-red-800 animate-pulse font-black shadow-md",
      });
    }
    if (combinedProfile.includes("warfarin") || combinedProfile.includes("acitrom") || combinedProfile.includes("blood thinner")) {
      alerts.push({
        category: "🚨 SEVERE BLEEDING RISK (INR SPIKE)",
        alert: "Metronidazole inhibits Warfarin metabolism, causing a rapid spike in INR and severe hemorrhage risk. Monitor PT/INR or adjust dose.",
        severity: "critical",
        color: "bg-red-600 text-white border-red-800 font-black",
      });
    }
  }

  // 5. NSAIDs + BLOOD THINNERS / ANTICOAGULANTS
  if (hasNSAID) {
    if (
      combinedProfile.includes("aspirin") ||
      combinedProfile.includes("ecosprin") ||
      combinedProfile.includes("warfarin") ||
      combinedProfile.includes("clopidogrel") ||
      combinedProfile.includes("blood thinner") ||
      combinedProfile.includes("anti-platelet") ||
      combinedProfile.includes("acitrom")
    ) {
      alerts.push({
        category: "🚨 G.I. BLEED & POST-OP HEMORRHAGE RISK",
        alert: "NSAIDs + Blood Thinners: Dual antiplatelet/anticoagulant effect causes high risk of gastric ulceration and severe post-extraction hemorrhage.",
        severity: "critical",
        color: "bg-rose-600 text-white border-rose-800 font-black",
      });
    }
    if (
      combinedProfile.includes("telmisartan") ||
      combinedProfile.includes("losartan") ||
      combinedProfile.includes("enalapril") ||
      combinedProfile.includes("ramipril") ||
      combinedProfile.includes("bp") ||
      combinedProfile.includes("hypertension")
    ) {
      alerts.push({
        category: "Blunted Antihypertensive Efficacy",
        alert: "NSAIDs reduce renal prostaglandin synthesis, attenuating the blood-pressure lowering efficacy of ACE inhibitors / ARBs.",
        severity: "info",
        color: "bg-amber-100 text-amber-950 border-amber-400 font-bold",
      });
    }
  }

  // 6. AMOXICILLIN + METHOTREXATE
  if (hasPenicillin && combinedProfile.includes("methotrexate")) {
    alerts.push({
      category: "🚨 FATAL METHOTREXATE TOXICITY RISK",
      alert: "Amoxicillin reduces renal clearance of Methotrexate, causing bone marrow suppression and severe toxicity.",
      severity: "critical",
      color: "bg-red-600 text-white border-red-800 font-black",
    });
  }

  return alerts;
}

/**
 * Calculates standard weight-based pediatric dosing for common dental medications.
 */
export function calculatePediatricDose(
  drugName: string,
  weightKg: number,
  ageYears?: number
): {
  singleDoseMg: number;
  frequency: string;
  timing: string;
  duration: string;
  instructions: string;
} | null {
  const wt = Number(weightKg);
  if (!wt || wt <= 0 || isNaN(wt)) return null;

  const dLower = drugName.toLowerCase();

  // Paracetamol: 10-15 mg/kg/dose QDS/TDS (max 60 mg/kg/day)
  if (dLower.includes("paracetamol") || dLower.includes("pcm") || dLower.includes("crocin") || dLower.includes("calpol")) {
    const singleMg = Math.round(wt * 12.5);
    return {
      singleDoseMg: singleMg,
      frequency: "1-1-1",
      timing: "After Food",
      duration: "3 days (SOS for fever/pain)",
      instructions: `12.5 mg/kg/dose. Give ${singleMg} mg orally every 6-8 hours as needed for fever or pain. Do not exceed 4 doses in 24 hours.`,
    };
  }

  // Amoxicillin: 25-40 mg/kg/day in 2 or 3 divided doses
  if (dLower.includes("amoxicillin") || dLower.includes("novamox") || dLower.includes("mox")) {
    const dailyTotal = wt * 30;
    const singleMg = Math.round(dailyTotal / 3);
    return {
      singleDoseMg: singleMg,
      frequency: "1-1-1",
      timing: "After Food",
      duration: "5 days",
      instructions: `30 mg/kg/day divided TDS. Give ${singleMg} mg orally every 8 hours for 5 full days. Complete the full antibiotic course.`,
    };
  }

  // Amoxicillin + Clavulanate (Augmentin / Clavam): 25-45 mg/kg/day (based on amoxicillin component)
  if (dLower.includes("clavam") || dLower.includes("augmentin")) {
    const dailyTotal = wt * 30;
    const singleMg = Math.round(dailyTotal / 2);
    return {
      singleDoseMg: singleMg,
      frequency: "1-0-1",
      timing: "With Food",
      duration: "5 days",
      instructions: `30 mg/kg/day divided BD. Give ${singleMg} mg orally every 12 hours with meals to minimize gastrointestinal discomfort.`,
    };
  }

  // Ibuprofen: 5-10 mg/kg/dose TDS (max 30-40 mg/kg/day)
  if (dLower.includes("ibuprofen") || dLower.includes("brufen") || dLower.includes("combiflam")) {
    const singleMg = Math.round(wt * 7.5);
    return {
      singleDoseMg: singleMg,
      frequency: "1-0-1",
      timing: "After Food",
      duration: "3 days (SOS)",
      instructions: `7.5 mg/kg/dose. Give ${singleMg} mg orally twice or thrice daily strictly after food. Contraindicated in active asthma.`,
    };
  }

  // Azithromycin: 10 mg/kg/day OD for 3 days
  if (dLower.includes("azithromycin") || dLower.includes("azi") || dLower.includes("zady")) {
    const singleMg = Math.round(wt * 10);
    return {
      singleDoseMg: singleMg,
      frequency: "1-0-0",
      timing: "1 hr Before or 2 hrs After Food",
      duration: "3 days",
      instructions: `10 mg/kg/day once daily for 3 days on an empty stomach.`,
    };
  }

  return null;
}
