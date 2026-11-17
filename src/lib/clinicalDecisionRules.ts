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
  clinicalReasoning?: string;
  prognosis?: {
    Endodontic: "Excellent" | "Good" | "Fair" | "Compromised" | "Poor";
    Restorative: "Excellent" | "Good" | "Fair" | "Compromised" | "Poor";
    Periodontal: "Excellent" | "Good" | "Fair" | "Compromised" | "Poor";
  };
  primary: TreatmentOption;
  alternatives: TreatmentOption[];
}

export interface HolisticClinicalContext {
  chiefComplaint?: string;
  hopi?: string;
  extraoral?: string;
  softTissue?: string;
  habits?: string;
  periodontalStatus?: string;
  occlusion?: string;
  perioChartTooth?: {
    pd?: (string | number)[];
    recession?: string | number;
    bop?: boolean;
    mobility?: string;
    furcation?: string;
  };
  iopaText?: string;
  iopaRaw?: {
    periapicalPathology?: string[];
    rootAnatomy?: string[];
    rootCount?: string;
    cariesSurfaces?: string[];
    cariesDepth?: string[];
    crownCondition?: string[];
    pulpChamber?: string;
    canalCount?: string;
    canalCurvature?: string[];
    proximity?: string[];
    impaction?: string[];
    boneLevel?: string[];
    boneAdequacy?: string;
    priorTreatment?: string[];
    treatmentQuality?: string;
    hasSecondaryCaries?: boolean;
    apicalClosure?: string;
    laminaDura?: string;
    canalSpace?: string;
    calcifications?: string[];
  };
}

/**
 * रिपोर्टमधील मजकुरावरून (Text Note) त्या विशिष्ट दाताचे किंवा संपूर्ण IOPA चे निष्कर्ष स्ट्रक्चर्ड स्वरूपात काढणे
 */
export function parseIopaTextForTooth(rawReportNotes: string, toothNo: string): HolisticClinicalContext["iopaRaw"] & { matchedText: string } {
  if (!rawReportNotes) return { matchedText: "" };
  const lines = rawReportNotes.split("\n").map((l) => l.trim()).filter(Boolean);
  const cleanTooth = String(toothNo).replace(/\D/g, "");

  let relevantLines = lines.filter((l) => {
    if (!cleanTooth) return true;
    const regex = new RegExp(`(?:Tooth\\s*#?\\s*|#\\b)${cleanTooth}\\b`, "i");
    return regex.test(l);
  });

  if (relevantLines.length === 0) {
    relevantLines = lines.filter((l) => !/(?:Tooth\s*#?\s*|#\b)[1-8][1-8]\b/i.test(l));
  }

  const combined = relevantLines.join(" | ");
  const lower = combined.toLowerCase();

  const periapicalPathology: string[] = [];
  if (lower.includes("abscess")) periapicalPathology.push("Periapical Abscess");
  if (lower.includes("cyst")) periapicalPathology.push("Periapical Cyst");
  if (lower.includes("apical periodontitis")) periapicalPathology.push("Apical Periodontitis");
  if (lower.includes("j-shaped")) periapicalPathology.push("J-shaped Radiolucency");
  if (lower.includes("vertical root fracture")) periapicalPathology.push("Vertical Root Fracture");
  if (lower.includes("horizontal root fracture")) periapicalPathology.push("Horizontal Root Fracture");
  if (lower.includes("internal resorption")) periapicalPathology.push("Internal Resorption");
  if (lower.includes("external resorption")) periapicalPathology.push("External Resorption");
  if (lower.includes("condensing osteitis")) periapicalPathology.push("Condensing Osteitis");

  const cariesDepth: string[] = [];
  if (
    lower.includes("pulp (p)") ||
    lower.includes("pulp floor") ||
    lower.includes("approaching pulp") ||
    /caries involving:[^|]*\bp\b/i.test(combined)
  ) {
    cariesDepth.push("Pulp (P)");
  }
  if (lower.includes("root (r)") || lower.includes("root piece") || lower.includes("grossly decayed")) {
    cariesDepth.push("Root (R)");
  }
  if (lower.includes("dentin (d)") || /caries involving:[^|]*\bd\b/i.test(combined)) {
    cariesDepth.push("Dentin (D)");
  }
  if (lower.includes("enamel (e)") || /caries involving:[^|]*\be\b/i.test(combined)) {
    cariesDepth.push("Enamel (E)");
  }

  const impaction: string[] = [];
  if (lower.includes("mesioangular")) impaction.push("Mesioangular");
  if (lower.includes("distoangular")) impaction.push("Distoangular");
  if (lower.includes("horizontal")) impaction.push("Horizontal");
  if (lower.includes("vertical") && lower.includes("impaction")) impaction.push("Vertical");

  const boneLevel: string[] = [];
  if (lower.includes("bone: apical") || lower.includes("bone level: apical") || lower.includes("apical third")) boneLevel.push("Apical");
  if (lower.includes("bone: middle") || lower.includes("bone level: middle") || lower.includes("middle third")) boneLevel.push("Middle");
  if (lower.includes("bone level: cervical")) boneLevel.push("Cervical");

  const crownCondition: string[] = [];
  if (lower.includes("root piece")) crownCondition.push("Root piece");
  if (lower.includes("grossly decayed")) crownCondition.push("Grossly Decayed");

  const proximity: string[] = [];
  if (lower.includes("near ianb")) proximity.push("Near IANB");
  if (lower.includes("near mental nerve")) proximity.push("Near Mental Nerve");
  if (lower.includes("near maxillary sinus")) proximity.push("Near Maxillary Sinus");

  const priorTreatment: string[] = [];
  if (lower.includes("rct treated")) priorTreatment.push("RCT Treated");
  if (lower.includes("non-rct")) priorTreatment.push("Non-RCT");
  if (lower.includes("prior tx: restoration") || lower.includes("prior tx: crown") || lower.includes("prior tx: bridge")) {
    if (lower.includes("restoration")) priorTreatment.push("Restoration");
    if (lower.includes("crown")) priorTreatment.push("Crown");
    if (lower.includes("bridge")) priorTreatment.push("Bridge");
  }
  if (lower.includes("prior tx: extraction")) priorTreatment.push("Extraction");

  const canalCurvature: string[] = [];
  if (lower.includes("narrowed")) canalCurvature.push("Narrowed");
  if (lower.includes("tortuous")) canalCurvature.push("Tortuous");
  if (lower.includes("dilaceration")) canalCurvature.push("Dilaceration");

  return {
    matchedText: combined,
    periapicalPathology,
    cariesDepth,
    crownCondition,
    pulpChamber: lower.includes("pulp chamber: calcified") ? "Calcified" : "Normal",
    canalCurvature,
    proximity,
    impaction,
    boneLevel,
    boneAdequacy: lower.includes("bone status: inadequate") || lower.includes("inadequate") ? "Inadequate" : lower.includes("adequate") ? "Adequate" : undefined,
    apicalClosure: lower.includes("blunderbuss") || lower.includes("incomplete") ? "Incomplete (Blunderbuss)" : "Complete",
    laminaDura: lower.includes("lamina dura: lost") || lower.includes("lost") ? "Lost" : lower.includes("widened") ? "Widened" : "Intact",
    canalSpace: lower.includes("obliterated") ? "Obliterated" : lower.includes("not visible") ? "Not Visible" : lower.includes("widened") ? "Widened" : "Normal",
    priorTreatment,
    treatmentQuality: lower.includes("quality: inadequate") ? "Inadequate" : lower.includes("quality: adequate") ? "Adequate" : undefined,
    hasSecondaryCaries: lower.includes("sec. caries") || lower.includes("secondary caries"),
  };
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
  masterCatalog: { name: string; cost: number }[] = [],
  context?: HolisticClinicalContext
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

  // 🧠 INTEGRATED MULTI-MODAL CONTEXT (Signs/Symptoms + Perio Chart + IOPA Findings)
  const symptomText = `${context?.chiefComplaint || ""} ${context?.hopi || ""}`.toLowerCase();
  const extraoralSoftText = `${context?.extraoral || ""} ${context?.softTissue || ""}`.toLowerCase();
  const parsedIopa = context?.iopaRaw || (context?.iopaText ? parseIopaTextForTooth(context.iopaText, toothNo) : undefined);
  const iopaLower = `${context?.iopaText || ""} ${(parsedIopa as any)?.matchedText || ""}`.toLowerCase();

  // Perio 6-Point Charting Metrics for this tooth
  const perioTooth = context?.perioChartTooth;
  const maxPocketDepth = Array.isArray(perioTooth?.pd)
    ? Math.max(0, ...perioTooth!.pd.map((v) => Number(v) || 0))
    : 0;
  const toothMobility = perioTooth?.mobility || (text.includes("grade iii") || text.includes("grade 3") ? "III" : text.includes("grade ii") || text.includes("grade 2") ? "II" : text.includes("grade i") || text.includes("mobility") ? "I" : "");
  const toothFurcation = perioTooth?.furcation || "";

  // IOPA Cross-Correlation Flags
  const hasIopaRootFracture = Boolean(
    parsedIopa?.periapicalPathology?.some((p) => p.toLowerCase().includes("fracture")) ||
    iopaLower.includes("root fracture")
  );
  const hasIopaCystOrAbscess = Boolean(
    parsedIopa?.periapicalPathology?.some((p) =>
      ["abscess", "cyst", "j-shaped", "resorption"].some((k) => p.toLowerCase().includes(k))
    ) ||
    iopaLower.includes("periapical abscess") ||
    iopaLower.includes("periapical cyst") ||
    iopaLower.includes("j-shaped")
  );
  const hasIopaApicalPeriodontitis = Boolean(
    parsedIopa?.periapicalPathology?.some((p) => p.toLowerCase().includes("periodontitis") || p.toLowerCase().includes("osteitis")) ||
    parsedIopa?.laminaDura === "Widened" ||
    parsedIopa?.laminaDura === "Lost" ||
    iopaLower.includes("apical periodontitis") ||
    iopaLower.includes("widened")
  );
  const hasIopaPulpInvolvement = Boolean(
    parsedIopa?.cariesDepth?.some((d) => d.includes("Pulp") || d.includes("Root")) ||
    iopaLower.includes("pulp (p)") ||
    iopaLower.includes("pulp floor")
  );
  const hasIopaOpenApex = Boolean(
    parsedIopa?.apicalClosure?.toLowerCase().includes("incomplete") ||
     parsedIopa?.apicalClosure?.toLowerCase().includes("blunderbuss") ||
    iopaLower.includes("blunderbuss")
  );
  const hasIopaCrownDestruction = Boolean(
    parsedIopa?.crownCondition?.length ||
    iopaLower.includes("root piece") ||
    iopaLower.includes("grossly decayed")
  );
  const hasComplexEndoAnatomy = Boolean(
    parsedIopa?.pulpChamber === "Calcified" ||
    parsedIopa?.canalSpace === "Obliterated" ||
    parsedIopa?.canalSpace === "Not Visible" ||
    parsedIopa?.canalCurvature?.some((c) => ["narrowed", "tortuous", "dilaceration"].includes(c.toLowerCase())) ||
    iopaLower.includes("pulp chamber: calcified") ||
    iopaLower.includes("tortuous") ||
    iopaLower.includes("narrowed") ||
    iopaLower.includes("radix")
  );
  const hasVitalProximity = Boolean(
    parsedIopa?.proximity?.some((p) => p !== "Safe Distance") ||
    iopaLower.includes("near ianb") ||
    iopaLower.includes("near mental nerve") ||
    iopaLower.includes("near maxillary sinus")
  );
  const hasPriorRct = Boolean(
    text.includes("rct") ||
    parsedIopa?.priorTreatment?.some((pt) => pt.toLowerCase().includes("rct")) ||
    iopaLower.includes("rct treated") ||
    iopaLower.includes("non-rct")
  );
  const hasIrreversibleSymptoms = Boolean(
    symptomText.includes("night pain") ||
    symptomText.includes("spontaneous") ||
    symptomText.includes("hot") ||
    symptomText.includes("radiat") ||
    symptomText.includes("throbbing") ||
    symptomText.includes("swelling") ||
    symptomText.includes("pus")
  );
  const hasReversibleSymptomsOnly = Boolean(
    !isTender &&
    !hasIrreversibleSymptoms &&
    !hasIopaApicalPeriodontitis &&
    !hasIopaCystOrAbscess &&
    (symptomText.includes("cold") || symptomText.includes("sweet") || symptomText.includes("sensitivity"))
  );

  // -------------------------------------------------------------------------
  // 0A. IOPA VERTICAL / HORIZONTAL ROOT FRACTURE OR SEVERE STAGE IV PERIO
  // -------------------------------------------------------------------------
  if (hasIopaRootFracture || hasIopaCrownDestruction || toothMobility === "III" || parsedIopa?.boneLevel?.includes("Apical")) {
    const diag = hasIopaRootFracture
      ? "Vertical / Horizontal Root Fracture (Confirmed on IOPA)"
      : hasIopaCrownDestruction
        ? (iopaLower.includes("root piece") ? "Retained Root Piece (Confirmed on IOPA)" : "Grossly Decayed Unrestorable Tooth (Confirmed on IOPA)")
        : "Stage IV Severe Periodontitis with Terminal Bone Loss / Grade III Mobility";
    const surgPrimary = hasVitalProximity ? "Extraction Surgical" : "Extraction";
    return {
      provisionalDiagnosis: diag,
      clinicalReasoning: `Correlated from ${hasIopaRootFracture ? "IOPA Root Fracture" : hasIopaCrownDestruction ? "IOPA Crown Destruction" : `Mobility Grade ${toothMobility || "III"} / Apical Bone Loss`}${hasVitalProximity ? " (Caution: Vital Structure Proximity)" : ""}`,
      prognosis: { Endodontic: "Poor", Restorative: "Poor", Periodontal: "Poor" },
      primary: { procedure: surgPrimary, defaultCost: getLiveCost(surgPrimary), category: "Surgical" },
      alternatives: [
        { procedure: "Extraction Surgical", defaultCost: getLiveCost("Extraction Surgical"), category: "Surgical" },
        { procedure: "Implant Supported Zirconia Crown", defaultCost: getLiveCost("Implant Supported Zirconia Crown"), category: "Advanced" },
        { procedure: "Bridge Zirconia", defaultCost: getLiveCost("Bridge Zirconia"), category: "Replacement" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 0B. OPEN APEX / BLUNDERBUSS CANAL ON IOPA
  // -------------------------------------------------------------------------
  if (hasIopaOpenApex && (isTender || hasIopaPulpInvolvement || hasIopaApicalPeriodontitis || surfCount > 0)) {
    return {
      provisionalDiagnosis: "Pulp Necrosis with Incomplete Apical Closure (Blunderbuss Canal)",
      clinicalReasoning: "Correlated from IOPA Incomplete Apical Closure + Pulpal/Periapical signs",
      prognosis: { Endodontic: "Fair", Restorative: "Good", Periodontal: "Good" },
      primary: { procedure: "RCT (Apexification)", defaultCost: getLiveCost("RCT (Apexification)"), category: "Advanced" },
      alternatives: [
        { procedure: "RCT F/b Zirconia Crown", defaultCost: getLiveCost("RCT F/b Zirconia Crown"), category: "Ideal" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 0C. PRIOR RCT + PERIAPICAL LESION / TENDER / SECONDARY CARIES (FAILED RCT)
  // -------------------------------------------------------------------------
  if (hasPriorRct && (isTender || hasIopaCystOrAbscess || hasIopaApicalPeriodontitis || parsedIopa?.hasSecondaryCaries || parsedIopa?.treatmentQuality === "Inadequate")) {
    const isLargeCyst = hasIopaCystOrAbscess && (iopaLower.includes("cyst") || iopaLower.includes("j-shaped"));
    return {
      provisionalDiagnosis: isLargeCyst
        ? "Previously Treated Tooth with Refractory Periapical Cyst / Lesion"
        : "Previously Treated Tooth with Symptomatic Apical Periodontitis (Failed RCT)",
      clinicalReasoning: "Correlated from Prior RCT + IOPA Periapical Pathology / Clinical Tenderness",
      prognosis: { Endodontic: "Fair", Restorative: "Good", Periodontal: "Good" },
      primary: {
        procedure: isLargeCyst ? "Surgical Endodontics" : "RE-RCT F/b Zirconia Crown",
        defaultCost: getLiveCost(isLargeCyst ? "Surgical Endodontics" : "RE-RCT F/b Zirconia Crown"),
        category: isLargeCyst ? "Advanced" : "Ideal",
      },
      alternatives: [
        { procedure: "RE-RCT F/b Zirconia Crown", defaultCost: getLiveCost("RE-RCT F/b Zirconia Crown"), category: "Ideal" },
        { procedure: "RE-RCT Only", defaultCost: getLiveCost("RE-RCT Only"), category: "Conservative" },
        { procedure: "Surgical Endodontics", defaultCost: getLiveCost("Surgical Endodontics"), category: "Advanced" },
        { procedure: "Extraction", defaultCost: getLiveCost("Extraction"), category: "Surgical" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 0D. IOPA PULP INVOLVEMENT / PERIAPICAL PATHOLOGY + SYMPTOMS (AAE SYNTHESIS)
  // -------------------------------------------------------------------------
  if (hasIopaPulpInvolvement || hasIopaCystOrAbscess || (hasIopaApicalPeriodontitis && (surfCount > 0 || isTender || hasIrreversibleSymptoms))) {
    if (isDeciduous) {
      return {
        provisionalDiagnosis: "Symptomatic Irreversible Pulpitis / Apical Periodontitis (Deciduous)",
        clinicalReasoning: "Correlated from IOPA Pulp/Periapical findings in primary tooth",
        prognosis: { Endodontic: "Good", Restorative: "Good", Periodontal: "Good" },
        primary: { procedure: "Pulpectomy F/b SS Crown", defaultCost: getLiveCost("Pulpectomy F/b SS Crown"), category: "Ideal" },
        alternatives: [
          { procedure: "Pulpectomy Only", defaultCost: getLiveCost("Pulpectomy Only"), category: "Conservative" },
          { procedure: "Extraction Deciduous tooth", defaultCost: getLiveCost("Extraction Deciduous tooth"), category: "Surgical" },
        ],
      };
    }
    const hasFacialSwelling = extraoralSoftText.includes("swelling") || extraoralSoftText.includes("asymmetry") || extraoralSoftText.includes("lymphadenopathy") || symptomText.includes("swelling");
    const pulpDiag = hasIopaCystOrAbscess || hasFacialSwelling
      ? `Acute Apical Abscess / Periapical Lesion${hasFacialSwelling ? " with Extraoral/Mucosal Swelling" : ""}`
      : isTender || hasIopaApicalPeriodontitis
        ? "Symptomatic Irreversible Pulpitis with Symptomatic Apical Periodontitis"
        : "Symptomatic Irreversible Pulpitis (Radiographic Pulpal Exposure)";

    return {
      provisionalDiagnosis: pulpDiag,
      clinicalReasoning: `Correlated from ${hasIopaPulpInvolvement ? "IOPA Pulp Involvement" : "Clinical Caries"} + ${isTender ? "TOP(+)" : "Symptoms"} + ${hasIopaCystOrAbscess || hasIopaApicalPeriodontitis ? "IOPA Periapical Changes" : "HoPI"}${hasComplexEndoAnatomy ? " [Complex Canal/Pulp Anatomy]" : ""}`,
      prognosis: { Endodontic: hasComplexEndoAnatomy ? "Fair" : "Good", Restorative: "Good", Periodontal: maxPocketDepth >= 6 ? "Fair" : "Good" },
      primary: { procedure: "RCT F/b Zirconia Crown", defaultCost: getLiveCost("RCT F/b Zirconia Crown"), category: "Ideal" },
      alternatives: [
        { procedure: "RCT F/b Emax Onlay", defaultCost: getLiveCost("RCT F/b Emax Onlay"), category: "Ideal" },
        { procedure: "RCT F/b PFM Crown", defaultCost: getLiveCost("RCT F/b PFM Crown"), category: "Replacement" },
        { procedure: "RCT F/b Composite Restoration only", defaultCost: getLiveCost("RCT F/b Composite Restoration only"), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 0E. 6-POINT PERIODONTAL CHARTING CORRELATION (AAP Stage II / III)
  // -------------------------------------------------------------------------
  if (maxPocketDepth >= 6 || toothFurcation === "II" || toothFurcation === "III" || toothMobility === "II") {
    return {
      provisionalDiagnosis: `Stage III Periodontitis (Pocket Depth ${maxPocketDepth || "≥6"}mm${toothFurcation ? `, Furcation Grade ${toothFurcation}` : ""}${toothMobility ? `, Mobility Grade ${toothMobility}` : ""})`,
      clinicalReasoning: "Correlated from 6-Point Periodontal Charting & Bone Support",
      prognosis: { Endodontic: "Good", Restorative: "Good", Periodontal: "Fair" },
      primary: { procedure: "Periodontal Surgery", defaultCost: getLiveCost("Periodontal Surgery"), category: "Surgical" },
      alternatives: [
        { procedure: "Deep Curettage", defaultCost: getLiveCost("Deep Curettage"), category: "Conservative" },
        { procedure: "Bone Augmentation Surgery", defaultCost: getLiveCost("Bone Augmentation Surgery"), category: "Advanced" },
        { procedure: "Tooth Splinting", defaultCost: getLiveCost("Tooth Splinting"), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 0F. DENTINAL CARIES + COLD/SWEET SENSITIVITY ONLY (REVERSIBLE PULPITIS)
  // -------------------------------------------------------------------------
  if ((surfCount > 0 || parsedIopa?.cariesDepth?.includes("Dentin (D)")) && hasReversibleSymptomsOnly) {
    return {
      provisionalDiagnosis: `Reversible Pulpitis with Dentinal Caries${shortSurfs ? ` (${shortSurfs})` : ""}`,
      clinicalReasoning: "Transient thermal/sweet sensitivity without spontaneous pain, tenderness, or periapical widening",
      prognosis: { Endodontic: "Excellent", Restorative: "Excellent", Periodontal: "Good" },
      primary: {
        procedure: surfCount >= 2 || parsedIopa?.cariesDepth?.includes("Dentin (D)")
          ? "Restoration Composite-Indirect Pulp Capping"
          : "Restoration Composite",
        defaultCost: getLiveCost(
          surfCount >= 2 || parsedIopa?.cariesDepth?.includes("Dentin (D)")
            ? "Restoration Composite-Indirect Pulp Capping"
            : "Restoration Composite"
        ),
        category: "Conservative",
      },
      alternatives: [
        { procedure: "Restoration Composite", defaultCost: getLiveCost("Restoration Composite"), category: "Conservative" },
        { procedure: "Restoration GIC", defaultCost: getLiveCost("Restoration GIC"), category: "Conservative" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 0G. 3D CBCT & OPG ADVANCED ENDODONTIC & IMPLANTOLOGY CORRELATION
  // -------------------------------------------------------------------------
  if (iopaLower.includes("vertical root fracture (vrf)") || iopaLower.includes("horizontal root fracture")) {
    return {
      provisionalDiagnosis: "Vertical / Horizontal Root Fracture (Confirmed on 3D CBCT)",
      clinicalReasoning: "3D CBCT cross-sectional slice confirms root fracture",
      prognosis: { Endodontic: "Poor", Restorative: "Poor", Periodontal: "Poor" },
      primary: { procedure: "Extraction", defaultCost: getLiveCost("Extraction"), category: "Surgical" },
      alternatives: [
        { procedure: "Extraction Surgical", defaultCost: getLiveCost("Extraction Surgical"), category: "Surgical" },
        { procedure: "Implant Supported Zirconia Crown", defaultCost: getLiveCost("Implant Supported Zirconia Crown"), category: "Advanced" },
      ],
    };
  }

  if (
    iopaLower.includes("missed mb2") ||
    iopaLower.includes("missed middle mesial") ||
    iopaLower.includes("missed lingual canal") ||
    iopaLower.includes("separated instrument")
  ) {
    return {
      provisionalDiagnosis: "Failed Endodontic Treatment (Missed Canal / Separated Instrument on 3D CBCT)",
      clinicalReasoning: "3D CBCT reveals untreated canal anatomy or separated intracanal instrument",
      prognosis: { Endodontic: "Fair", Restorative: "Good", Periodontal: "Good" },
      primary: { procedure: "RE-RCT F/b Zirconia Crown", defaultCost: getLiveCost("RE-RCT F/b Zirconia Crown"), category: "Ideal" },
      alternatives: [
        { procedure: "RE-RCT Only", defaultCost: getLiveCost("RE-RCT Only"), category: "Conservative" },
        { procedure: "Surgical Endodontics", defaultCost: getLiveCost("Surgical Endodontics"), category: "Advanced" },
      ],
    };
  }

  if (iopaLower.includes("strip perforation") || iopaLower.includes("furcation perforation")) {
    return {
      provisionalDiagnosis: "Iatrogenic Root / Furcation Perforation (Confirmed on 3D CBCT)",
      clinicalReasoning: "3D CBCT confirms root/furcation perforation requiring bioceramic MTA repair",
      prognosis: { Endodontic: "Fair", Restorative: "Fair", Periodontal: "Fair" },
      primary: { procedure: "RCT (Apexification)", defaultCost: getLiveCost("RCT (Apexification)"), category: "Advanced" },
      alternatives: [
        { procedure: "Surgical Endodontics", defaultCost: getLiveCost("Surgical Endodontics"), category: "Advanced" },
        { procedure: "Extraction", defaultCost: getLiveCost("Extraction"), category: "Surgical" },
      ],
    };
  }

  if (
    (text.includes("missing") || text.includes("extracted") || text.includes("edentulous")) &&
    (iopaLower.includes("sa-3") || iopaLower.includes("sa-4") || iopaLower.includes("direct sinus lift indicated"))
  ) {
    return {
      provisionalDiagnosis: "Maxillary Posterior Edentulism with Severe Sub-Antral Deficiency (CBCT SA-3 / SA-4)",
      clinicalReasoning: "CBCT/OPG shows residual sub-antral bone height less than 6mm requiring direct sinus augmentation",
      prognosis: { Endodontic: "Good", Restorative: "Good", Periodontal: "Good" },
      primary: {
        procedure: "Direct Sinus Lift Surgery with Bone Grafting",
        defaultCost: getLiveCost("Direct Sinus Lift Surgery with Bone Grafting"),
        category: "Advanced",
      },
      alternatives: [
        { procedure: "Indirect Sinus Lift Surgery with Bone Grafting", defaultCost: getLiveCost("Indirect Sinus Lift Surgery with Bone Grafting"), category: "Advanced" },
        { procedure: "Implant Supported Zirconia Crown", defaultCost: getLiveCost("Implant Supported Zirconia Crown"), category: "Ideal" },
      ],
    };
  }

  if (
    (text.includes("missing") || text.includes("extracted") || text.includes("edentulous")) &&
    (iopaLower.includes("sa-2") || iopaLower.includes("indirect sinus lift indicated"))
  ) {
    return {
      provisionalDiagnosis: "Maxillary Posterior Edentulism with Moderate Sinus Pneumatization (CBCT SA-2: 7-9mm)",
      clinicalReasoning: "CBCT/OPG indicates 7-9mm residual bone height suitable for osteotome indirect sinus lift",
      prognosis: { Endodontic: "Good", Restorative: "Good", Periodontal: "Good" },
      primary: {
        procedure: "Indirect Sinus Lift Surgery with Bone Grafting",
        defaultCost: getLiveCost("Indirect Sinus Lift Surgery with Bone Grafting"),
        category: "Advanced",
      },
      alternatives: [
        { procedure: "Implant Supported Zirconia Crown", defaultCost: getLiveCost("Implant Supported Zirconia Crown"), category: "Ideal" },
        { procedure: "Bridge Zirconia", defaultCost: getLiveCost("Bridge Zirconia"), category: "Replacement" },
      ],
    };
  }

  if (
    (text.includes("missing") || text.includes("extracted") || text.includes("edentulous")) &&
    (iopaLower.includes("class i:") || iopaLower.includes("class ii:") || iopaLower.includes("class iii:") || iopaLower.includes("knife-edge") || iopaLower.includes("gbr + resorbable"))
  ) {
    return {
      provisionalDiagnosis: "Edentulous Alveolar Ridge Defect (Seibert Class I/II/III / Knife-Edge Crest on CBCT)",
      clinicalReasoning: "CBCT/OPG demonstrates horizontal/vertical alveolar ridge deficiency requiring GBR",
      prognosis: { Endodontic: "Good", Restorative: "Good", Periodontal: "Fair" },
      primary: {
        procedure: "Bone Augmentation Surgery",
        defaultCost: getLiveCost("Bone Augmentation Surgery"),
        category: "Advanced",
      },
      alternatives: [
        { procedure: "Implant Supported Zirconia Crown", defaultCost: getLiveCost("Implant Supported Zirconia Crown"), category: "Ideal" },
        { procedure: "Bridge Zirconia", defaultCost: getLiveCost("Bridge Zirconia"), category: "Replacement" },
      ],
    };
  }

  // -------------------------------------------------------------------------
  // 1. COMPLETELY EDENTULOUS / FULL ARCH REHAB (ITI / ABOI Guidelines)
  // -------------------------------------------------------------------------
  if (text.includes("completely edentulous") || text.includes("all missing") || text.includes("full mouth rehab") || iopaLower.includes("complete edentulous") || iopaLower.includes("all-on-4 / 6")) {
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
// 🧠 15B. HOLISTIC MULTI-MODAL CLINICAL DIAGNOSIS & PROGNOSIS SYNTHESIZER
// =========================================================================
export interface HolisticSynthesisOutput {
  diagnoses: string[];
  prognosisMap: Record<string, { status: "Excellent" | "Good" | "Fair" | "Compromised" | "Poor"; notes: string }>;
  toothBreakdown: Array<{
    toothNo: string;
    diagnosis: string;
    reasoning: string;
    primary: TreatmentOption;
    alternatives: TreatmentOption[];
  }>;
}

/**
 * पेशंटची लक्षणे (CC + HoPI), Extraoral, Soft Tissue, Habits, 6-Point Perio Chart,
 * Odontogram आणि IOPA/OPG/CBCT रिपोर्ट्स एकत्र करून संपूर्ण निदान (Final Diagnosis) व Prognosis तयार करते.
 */
export function synthesizeHolisticClinicalDiagnosis(params: {
  chiefComplaint?: string;
  hopi?: string;
  extraoral?: string;
  softTissue?: string;
  habits?: string;
  periodontalNotes?: string;
  occlusionNotes?: string;
  orthodonticFindings?: string[];
  odontogramData?: Record<string, any>;
  periodontalChartData?: Record<string, any>;
  iopaReportNotes?: string;
  maxillaState?: string;
  mandibleState?: string;
  masterCatalog?: { name: string; cost: number }[];
}): HolisticSynthesisOutput {
  const diagnosesSet = new Set<string>();
  const prognosisMap: Record<string, { status: "Excellent" | "Good" | "Fair" | "Compromised" | "Poor"; notes: string }> = {};
  const toothBreakdown: HolisticSynthesisOutput["toothBreakdown"] = [];

  const catalog = params.masterCatalog || [];
  const oData = params.odontogramData || {};
  const pChart = params.periodontalChartData || {};
  const ccHopiLower = `${params.chiefComplaint || ""} ${params.hopi || ""}`.toLowerCase();
  const extraLower = (params.extraoral || "").toLowerCase();
  const softLower = (params.softTissue || "").toLowerCase();
  const habitsLower = (params.habits || "").toLowerCase();
  const perioLower = (params.periodontalNotes || "").toLowerCase();

  // 1. Collect all active teeth from Odontogram, Perio Chart, and IOPA Report Notes
  const activeTeethSet = new Set<string>();
  Object.keys(oData).forEach((k) => {
    if (oData[k]?.selected || oData[k]?.tender || (oData[k]?.cariousSurfaces && oData[k].cariousSurfaces.length > 0) || oData[k]?.notes) {
      activeTeethSet.add(k);
    }
  });
  Object.keys(pChart).forEach((k) => {
    const d = pChart[k];
    const maxPd = Array.isArray(d?.pd) ? Math.max(0, ...d.pd.map((v: any) => Number(v) || 0)) : 0;
    if (maxPd >= 4 || d?.mobility || d?.furcation) activeTeethSet.add(k);
  });
  if (params.iopaReportNotes) {
    const matches = params.iopaReportNotes.matchAll(/Tooth\s*#?\s*(\d{2})/gi);
    for (const m of matches) {
      if (m[1]) activeTeethSet.add(m[1]);
    }
  }

  const sortedTeeth = Array.from(activeTeethSet).sort((a, b) => Number(a) - Number(b));

  // 2. Tooth-by-Tooth Multi-Modal Resolution
  sortedTeeth.forEach((tStr) => {
    const tData = oData[tStr] || { selected: true };
    const tPerio = pChart[tStr];
    const parsedIopa = params.iopaReportNotes ? parseIopaTextForTooth(params.iopaReportNotes, tStr) : undefined;

    const ruleRes = resolveClinicalTreatmentOptions(tStr, tData, catalog, {
      chiefComplaint: params.chiefComplaint,
      hopi: params.hopi,
      extraoral: params.extraoral,
      softTissue: params.softTissue,
      habits: params.habits,
      periodontalStatus: params.periodontalNotes,
      perioChartTooth: tPerio,
      iopaText: parsedIopa?.matchedText || params.iopaReportNotes,
      iopaRaw: parsedIopa,
    });

    if (ruleRes.provisionalDiagnosis && ruleRes.provisionalDiagnosis !== "Clinical Examination / Observation") {
      diagnosesSet.add(`#${tStr}: ${ruleRes.provisionalDiagnosis}`);
    }

    toothBreakdown.push({
      toothNo: tStr,
      diagnosis: ruleRes.provisionalDiagnosis,
      reasoning: ruleRes.clinicalReasoning || "Clinical & Radiographic Correlation",
      primary: ruleRes.primary,
      alternatives: ruleRes.alternatives,
    });

    // Auto-calculate Tooth-wise Prognosis (Endodontic, Restorative, Periodontal)
    const maxPd = Array.isArray(tPerio?.pd) ? Math.max(0, ...tPerio.pd.map((v: any) => Number(v) || 0)) : 0;
    const endoProg = ruleRes.prognosis?.Endodontic || (parsedIopa?.periapicalPathology?.length ? "Fair" : "Good");
    const restoProg = ruleRes.prognosis?.Restorative || ((tData.cariousSurfaces?.length || 0) >= 3 ? "Fair" : "Good");
    const perioProg = ruleRes.prognosis?.Periodontal || (maxPd >= 6 || tPerio?.mobility === "III" ? "Poor" : maxPd >= 4 || tPerio?.mobility === "II" ? "Fair" : "Good");

    prognosisMap[`${tStr}_Endodontic`] = {
      status: endoProg,
      notes: parsedIopa?.periapicalPathology?.length ? parsedIopa.periapicalPathology.join(", ") : tData.tender ? "Tender to percussion" : "Normal apical periodontium",
    };
    prognosisMap[`${tStr}_Restorative`] = {
      status: restoProg,
      notes: tData.cariousSurfaces?.length ? `Surfaces: ${tData.cariousSurfaces.join(",")}` : "Restorable crown structure",
    };
    prognosisMap[`${tStr}_Periodontal`] = {
      status: perioProg,
      notes: maxPd > 0 ? `Max PD: ${maxPd}mm${tPerio?.mobility ? `, Grade ${tPerio.mobility} Mobility` : ""}` : "Adequate alveolar bone support",
    };
  });

  // 3. Soft Tissue, Extraoral & Oral Medicine Correlation
  if (softLower.includes("submucous fibrosis") || softLower.includes("osmf") || (extraLower.includes("restricted") && habitsLower.includes("gutkha"))) {
    diagnosesSet.add("Oral Submucous Fibrosis (OSMF)");
  }
  if (softLower.includes("leukoplakia")) diagnosesSet.add("Oral Leukoplakia (Potentially Malignant Lesion)");
  if (softLower.includes("lichen planus")) diagnosesSet.add("Oral Lichen Planus");
  if (softLower.includes("aphthous")) diagnosesSet.add("Recurrent Aphthous Stomatitis");
  if (softLower.includes("traumatic ulcer")) diagnosesSet.add("Traumatic Oral Ulcer");
  if (softLower.includes("candidiasis")) diagnosesSet.add("Oral Candidiasis");
  if (softLower.includes("tobacco pouch")) diagnosesSet.add("Tobacco Pouch Keratosis");
  if (extraLower.includes("tmj clicking") || extraLower.includes("tmj tenderness")) {
    diagnosesSet.add("Temporomandibular Joint Dysfunction (TMDs / MPDS)");
  }

  // 4. Generalized Periodontal & Arch Status Correlation
  if (params.maxillaState === "Edentulous" && params.mandibleState === "Edentulous") {
    diagnosesSet.add("Completely Edentulous Maxillary & Mandibular Arches");
  } else if (params.maxillaState === "Edentulous") {
    diagnosesSet.add("Completely Edentulous Maxillary Arch");
  } else if (params.mandibleState === "Edentulous") {
    diagnosesSet.add("Completely Edentulous Mandibular Arch");
  }

  if (perioLower.includes("generalized periodontitis") || perioLower.includes(">6 mm")) {
    diagnosesSet.add("Generalized Chronic Periodontitis (AAP Stage III)");
  } else if (perioLower.includes("4-5 mm") || perioLower.includes("recession")) {
    diagnosesSet.add("Localized / Mild-to-Moderate Periodontitis");
  } else if (perioLower.includes("bop") || ccHopiLower.includes("bleeding gums")) {
    diagnosesSet.add("Dental Plaque-Induced Gingivitis");
  }

  // 4B. OPG & CBCT Global Radiographic Correlation
  const radLower = (params.iopaReportNotes || "").toLowerCase();
  if (radLower.includes("radicular cyst") || radLower.includes("dentigerous cyst") || radLower.includes("keratocyst") || radLower.includes("ameloblastoma") || radLower.includes("odontoma")) {
    diagnosesSet.add("Odontogenic Jaw Cyst / Osseous Pathology (Confirmed on OPG/CBCT)");
  }
  if (radLower.includes("osteophytes") || radLower.includes("flattening of condyle") || radLower.includes("erosion / sclerosis") || radLower.includes("reduced joint space")) {
    diagnosesSet.add("TMJ Degenerative Joint Disease / Condylar Arthrosis (OPG)");
  }
  if (radLower.includes("oro-antral fistula")) {
    diagnosesSet.add("Oro-Antral Communication / Fistula");
  }
  if (radLower.includes("mandibular fracture") || radLower.includes("condylar fracture")) {
    diagnosesSet.add("Maxillofacial Mandibular / Condylar Fracture (OPG/CBCT)");
  }
  if (radLower.includes("generalized horizontal bone loss") || radLower.includes("vertical angular bone defects")) {
    diagnosesSet.add("Generalized Chronic Periodontitis with Alveolar Bone Loss (OPG)");
  }

  // 5. Fallback if no specific tooth was charted but Chief Complaint exists
  if (diagnosesSet.size === 0 && ccHopiLower) {
    if (ccHopiLower.includes("night pain") || ccHopiLower.includes("throbbing")) {
      diagnosesSet.add("Symptomatic Irreversible Pulpitis");
    } else if (ccHopiLower.includes("cold") || ccHopiLower.includes("sensitivity")) {
      diagnosesSet.add("Dentinal Hypersensitivity / Reversible Pulpitis");
    } else if (ccHopiLower.includes("cleaning") || ccHopiLower.includes("stain")) {
      diagnosesSet.add("Extrinsic Stains & Supragingival Calculus (Chronic Gingivitis)");
    }
  }

  return {
    diagnoses: Array.from(diagnosesSet),
    prognosisMap,
    toothBreakdown,
  };
}

/**
 * BloodReportWidget मधील मूल्यांचे (INR, BSL, HbA1C, Hb, Platelets, HBsAg, HIV) विश्लेषण करून
 * शस्त्रक्रिया आणि उपचारांपूर्वी तात्काळ क्लिनिकल सुरक्षा इशारे (Alerts) तयार करते.
 */
export function evaluateBloodReportSafety(reportNotesText?: string): Array<{ category: string; alert: string; color: string }> {
  const alerts: Array<{ category: string; alert: string; color: string }> = [];
  if (!reportNotesText || !reportNotesText.includes("[Blood Report]")) return alerts;

  const extractNumber = (labelPattern: RegExp): number | null => {
    const match = reportNotesText.match(labelPattern);
    if (match && match[1]) {
      const val = parseFloat(match[1]);
      return isNaN(val) ? null : val;
    }
    return null;
  };

  // 🛡️ SQA CLINICAL LOGIC FIX: Safely parse strict INR boundary without confusing it with PT value
  const inr = extractNumber(/INR(?:\s*:|\s*=|\s+)\s*([0-9.]+)/i) || extractNumber(/PT\s*\/\s*INR:\s*([0-9.]+)/i);
  if (inr !== null && inr > 1.5) {
    alerts.push({
      category: `🚨 HIGH INR (${inr})`,
      alert: `Elevated PT/INR (${inr} > 1.5): Severe post-extraction/surgical hemorrhage risk! Consult physician & use local hemostatics.`,
      color: "bg-red-600 text-white border-red-800 animate-pulse font-black",
    });
  }

  const bslR = extractNumber(/BSL\s*\(Random\):\s*([0-9.]+)/i);
  const bslF = extractNumber(/BSL\s*\(Fasting\):\s*([0-9.]+)/i);
  const bslPP = extractNumber(/BSL\s*\(Post Prandial\):\s*([0-9.]+)/i);
  const hba1c = extractNumber(/HbA1C:\s*([0-9.]+)/i);

  if ((bslR !== null && bslR > 200) || (bslF !== null && bslF > 140) || (bslPP !== null && bslPP > 200) || (hba1c !== null && hba1c > 7.5)) {
    const valStr = [
      bslR ? `BSL-R: ${bslR}` : "",
      bslF ? `BSL-F: ${bslF}` : "",
      hba1c ? `HbA1C: ${hba1c}%` : "",
    ].filter(Boolean).join(", ");
    alerts.push({
      category: `⚠️ HYPERGLYCEMIA (${valStr})`,
      alert: "Uncontrolled Blood Sugar: Defer elective implant/flap surgery or administer prophylactic antibiotic coverage. Risk of delayed wound healing.",
      color: "bg-amber-100 text-amber-950 border-amber-400 font-bold",
    });
  }

  const hb = extractNumber(/CBC\s*-\s*Hemoglobin:\s*([0-9.]+)/i);
  if (hb !== null && hb < 10) {
    alerts.push({
      category: `⚠️ ANAEMIA (Hb: ${hb} g/dL)`,
      alert: `Low Hemoglobin (${hb} g/dL < 10): Caution with surgical extractions and local anesthesia hypoxia.`,
      color: "bg-rose-100 text-rose-950 border-rose-400 font-bold",
    });
  }

  const plt = extractNumber(/CBC\s*-\s*Platelets:\s*([0-9.]+)/i);
  if (plt !== null && plt < 1.0) {
    alerts.push({
      category: `🚨 THROMBOCYTOPENIA (Platelets: ${plt}L)`,
      alert: `Low Platelet Count (${plt} Lakhs/cumm): High risk of spontaneous gingival bleeding & surgical oozing.`,
      color: "bg-red-600 text-white border-red-800 font-black",
    });
  }

  const bt = extractNumber(/BT\s*\(Bleeding Time\):\s*([0-9.]+)/i);
  const ct = extractNumber(/CT\s*\(Clotting Time\):\s*([0-9.]+)/i);
  if ((bt !== null && bt > 7) || (ct !== null && ct > 10)) {
    alerts.push({
      category: `🚨 PROLONGED BT/CT`,
      alert: `Prolonged Bleeding/Clotting Time (${bt ? `BT: ${bt}m ` : ""}${ct ? `CT: ${ct}m` : ""}): Coagulopathy screening required before surgery.`,
      color: "bg-red-600 text-white border-red-800 font-black",
    });
  }

  if (
    /HBsAg\s*\(Hepatitis B\):\s*(?!Non-Reactive)(Reactive|Positive|\+)/i.test(reportNotesText) ||
    /HIV\s*I\s*&\s*II\s*Antibody:\s*(?!Non-Reactive)(Reactive|Positive|\+)/i.test(reportNotesText)
  ) {
    alerts.push({
      category: "🚨 SEROPOSITIVE BIOHAZARD ALERT",
      alert: "Reactive Viral Serology (HBsAg / HIV): Strictly enforce universal biohazard precautions, double-gloving, and autoclave protocols.",
      color: "bg-red-600 text-white border-red-900 animate-pulse font-black",
    });
  }

  return alerts;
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

  // Paracetamol: 10-15 mg/kg/dose QDS/TDS (max 60 mg/kg/day, capped at 500mg single pediatric dose)
  if (dLower.includes("paracetamol") || dLower.includes("pcm") || dLower.includes("crocin") || dLower.includes("calpol")) {
    const singleMg = Math.min(500, Math.round(wt * 12.5));
    return {
      singleDoseMg: singleMg,
      frequency: "1-1-1",
      timing: "After Food",
      duration: "3 days (SOS for fever/pain)",
      instructions: `12.5 mg/kg/dose (Max 500mg/dose). Give ${singleMg} mg orally every 6-8 hours as needed for fever or pain. Do not exceed 4 doses in 24 hours.`,
    };
  }

  // Amoxicillin: 25-40 mg/kg/day in 2 or 3 divided doses (capped at 500mg single dose)
  if (dLower.includes("amoxicillin") || dLower.includes("novamox") || dLower.includes("mox")) {
    const dailyTotal = wt * 30;
    const singleMg = Math.min(500, Math.round(dailyTotal / 3));
    return {
      singleDoseMg: singleMg,
      frequency: "1-1-1",
      timing: "After Food",
      duration: "5 days",
      instructions: `30 mg/kg/day divided TDS (Max 500mg/dose). Give ${singleMg} mg orally every 8 hours for 5 full days. Complete the full antibiotic course.`,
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

// =========================================================================
// 🔩 18. CBCT & OPG TO IMPLANT PRE-REQUISITES AUTO-SYNC EXTRACTOR
// =========================================================================
export function extractImplantPrereqsFromReportsAndExam(params: {
  reportNotesText?: string;
  extraoralText?: string;
  softTissueText?: string;
  perioText?: string;
}): Record<string, string> {
  const mapped: Record<string, string> = {};
  const notes = params.reportNotesText || "";

  const extractTag = (regex: RegExp): string => {
    const m = notes.match(regex);
    return m && m[1] ? m[1].trim() : "";
  };

  // 1. CBCT & OPG Extractions
  const sac = extractTag(/SAC:\s*([^|\n]+)/i);
  const density = extractTag(/Density:\s*([^|\n]+)/i);
  const ridgeDefect = extractTag(/Ridge Defect:\s*([^|\n]+)/i);
  const sinusFloor = extractTag(/Sinus Floor:\s*([^|\n]+)/i);
  const safetyZone = extractTag(/Safety Zone:\s*([^|\n]+)/i);
  const protocol = extractTag(/Protocol:\s*([^|\n]+)/i);
  const cbctNotes = extractTag(/\[CBCT\]:.*?Notes:\s*([^|\n]+)/i);

  const opgSinus = extractTag(/Maxilla\/Sinus:\s*([^|\n]+)/i);
  const opgMandible = extractTag(/Mandible\/IAN:\s*([^|\n]+)/i);
  const opgImplantSite = extractTag(/Implant Site:\s*([^|\n]+)/i);
  const iopaProx = extractTag(/Proximity:\s*([^|\n]+)/i);

  // ht_2: Bone Quality - Misch Density (D1 / D2 / D3 / D4)
  if (density) {
    mapped["ht_2"] = density;
  }

  // ht_1: Bone Quantity - Height & Ridge Width (CBCT)
  const quantityParts = [ridgeDefect, cbctNotes, opgImplantSite].filter(Boolean);
  if (quantityParts.length > 0) {
    mapped["ht_1"] = quantityParts.join(" · ");
  }

  // ht_3: Vital Structures Safety Zone (IAN / Foramen / Sinus)
  const vitalParts = [
    sinusFloor ? `Sinus: ${sinusFloor}` : "",
    safetyZone ? `Nerve/Roots: ${safetyZone}` : "",
    !sinusFloor && opgSinus ? `Sinus (OPG): ${opgSinus}` : "",
    !safetyZone && opgMandible ? `IAN (OPG): ${opgMandible}` : "",
    iopaProx ? `IOPA Proximity: ${iopaProx}` : "",
  ].filter(Boolean);
  if (vitalParts.length > 0) {
    mapped["ht_3"] = vitalParts.join(" | ");
  }

  // ht_4: Skeletal Relationships - VDO & Ridge Morphology
  const skeletalParts = [sac, protocol].filter(Boolean);
  if (skeletalParts.length > 0) {
    mapped["ht_4"] = skeletalParts.join(" · ");
  }

  // Extra-Oral & Soft Tissue Correlation
  const eo = (params.extraoralText || "").trim();
  if (eo) {
    if (eo.toLowerCase().includes("symmetry") || eo.toLowerCase().includes("asymmetry")) {
      mapped["eo_1"] = eo.toLowerCase().includes("asymmetry") ? "Facial Asymmetry Noted" : "Normal Facial Symmetry";
    }
    if (eo.toLowerCase().includes("opening") || eo.toLowerCase().includes("35mm")) {
      mapped["eo_5"] = eo.toLowerCase().includes("restricted") ? "Restricted (<35mm)" : "Adequate Mouth Opening";
    }
  }

  const st = (params.softTissueText || "").trim();
  if (st) {
    mapped["st_5"] = st;
  }

  const perio = (params.perioText || "").trim();
  if (perio) {
    mapped["io_3"] = perio;
  }

  return mapped;
}
