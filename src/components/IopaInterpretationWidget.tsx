import React, { useState } from "react";
import { Sparkles, FileText } from "lucide-react";

export interface CompleteIopaFindings {
  cariesSurfaces: string[];
  cariesDepth: string[];
  crownCondition: string[];
  cariesNotes: string;
  pulpChamber: string;
  pulpChamberNotes: string;
  calcifications: string[];
  rootCount: string;
  rootAnatomy: string[];
  apicalClosure: string;
  canalCount: string;
  canalCurvature: string[];
  canalSpace: string;
  pulpCanalNotes: string;
  rootArchNotes: string;
  boneLevel: string[];
  boneAdequacy: string;
  boneSupportNotes: string;
  laminaDura: string;
  laminaDuraNotes: string;
  periapicalPathology: string[];
  periapicalNotes: string;
  proximity: string[];
  proximityNotes: string;
  priorTreatment: string[];
  treatmentQuality: string;
  hasSecondaryCaries: boolean;
  priorTreatmentNotes: string;
  impaction: string[];
  impactionNotes: string;
  overallIopaNotes: string;
}

interface IopaWidgetProps {
  initialFindings?: Partial<CompleteIopaFindings>;
  onChange: (compiledSummary: string, rawFindings: CompleteIopaFindings) => void;
}

const CARIES_SURFACES = ["O", "M", "D", "B", "La", "Li", "P", "Pulp Floor"];
const CARIES_INVOLVING = ["E", "D", "P"];
const CROWN_DESTRUCTION = ["Root piece", "Grossly Decayed"];

const PULP_CHAMBER_STATUS = ["Normal", "Calcified"];

const ROOT_COUNTS = ["1", "2", "3", "4", "5", "6"];
const ROOT_ARCHITECTURE = ["Straight", "Dilaceration", "Radix Entomolaris", "Radix Paramolaris", "Molarised Premolar"];
const APICAL_CLOSURE = ["Complete", "Incomplete (Blunderbuss)"];
const CANAL_COUNTS = ["1", "2", "3", "4", "5", "6", "7"];
const CANAL_ARCHITECTURE = ["Straight", "Narrowed", "Tortuous"];
const CANAL_SPACE = ["Normal", "Widened", "Obliterated", "Not Visible"];

const BONE_LEVEL = ["Cervical", "Middle", "Apical"];
const ADEQUACY_OPTIONS = ["Adequate", "Inadequate"];

const LAMINA_DURA = ["Intact", "Widened", "Lost"];
const PERIAPICAL_LIST = [
  "Apical Periodontitis", "Periapical Abscess", "Periapical Cyst",
  "J-shaped Radiolucency", "Vertical Root Fracture", "Horizontal Root Fracture",
  "Internal Resorption", "External Resorption", "Condensing Osteitis"
];

const PROXIMITY_LIST = ["Safe Distance", "Near IANB", "Near Mental Nerve", "Near Maxillary Sinus"];

const PRIOR_TREATMENT = ["Restoration", "Crown", "Bridge", "RCT Treated", "Non-RCT", "Extraction"];

const IMPACTION_TYPES = ["Mesioangular", "Distoangular", "Horizontal", "Vertical"];

export function IopaInterpretationWidget({ initialFindings, onChange }: IopaWidgetProps) {
  // 1. Crown
  const [cariesSurfaces, setCariesSurfaces] = useState<string[]>(initialFindings?.cariesSurfaces || []);
  const [cariesDepth, setCariesDepth] = useState<string[]>(initialFindings?.cariesDepth || []);
  const [crownCondition, setCrownCondition] = useState<string[]>(initialFindings?.crownCondition || []);
  const [cariesNotes, setCariesNotes] = useState<string>(initialFindings?.cariesNotes || "");

  // 2. Pulp Chamber
  const [pulpChamber, setPulpChamber] = useState<string>(initialFindings?.pulpChamber || "Normal");
  const [pulpChamberNotes, setPulpChamberNotes] = useState<string>(initialFindings?.pulpChamberNotes || "");
  const [calcifications, setCalcifications] = useState<string[]>(initialFindings?.calcifications || []);

  // 3. Root (A, B, C, D)
  const [rootCount, setRootCount] = useState<string>(initialFindings?.rootCount || "");
  const [rootAnatomy, setRootAnatomy] = useState<string[]>(initialFindings?.rootAnatomy || []);
  const [apicalClosure, setApicalClosure] = useState<string>(initialFindings?.apicalClosure || "Complete");
  const [canalCount, setCanalCount] = useState<string>(initialFindings?.canalCount || "");
  const [canalCurvature, setCanalCurvature] = useState<string[]>(initialFindings?.canalCurvature || []);
  const [canalSpace, setCanalSpace] = useState<string>(initialFindings?.canalSpace || "Normal");
  const [rootArchNotes, setRootArchNotes] = useState<string>(initialFindings?.rootArchNotes || "");
  const [pulpCanalNotes, setPulpCanalNotes] = useState<string>(initialFindings?.pulpCanalNotes || "");

  // 4. Bone Support
  const [boneLevel, setBoneLevel] = useState<string[]>(initialFindings?.boneLevel || []);
  const [boneAdequacy, setBoneAdequacy] = useState<string>(initialFindings?.boneAdequacy || "");
  const [boneSupportNotes, setBoneSupportNotes] = useState<string>(initialFindings?.boneSupportNotes || "");

  // 5. Peri-Apical
  const [laminaDura, setLaminaDura] = useState<string>(initialFindings?.laminaDura || "Intact");
  const [laminaDuraNotes, setLaminaDuraNotes] = useState<string>(initialFindings?.laminaDuraNotes || "");
  const [periapical, setPeriapical] = useState<string[]>(initialFindings?.periapicalPathology || []);
  const [periapicalNotes, setPeriapicalNotes] = useState<string>(initialFindings?.periapicalNotes || "");

  // 6. Proximity to Vital Structures
  const [proximity, setProximity] = useState<string[]>(initialFindings?.proximity || ["Safe Distance"]);
  const [proximityNotes, setProximityNotes] = useState<string>(initialFindings?.proximityNotes || "");

  // 7. Previous Dental Treatment
  const [priorTreatment, setPriorTreatment] = useState<string[]>(initialFindings?.priorTreatment || []);
  const [treatmentQuality, setTreatmentQuality] = useState<string>(initialFindings?.treatmentQuality || "");
  const [hasSecondaryCaries, setHasSecondaryCaries] = useState<boolean>(initialFindings?.hasSecondaryCaries || false);
  const [priorTreatmentNotes, setPriorTreatmentNotes] = useState<string>(initialFindings?.priorTreatmentNotes || "");

  // 8. Impaction
  const [impaction, setImpaction] = useState<string[]>(initialFindings?.impaction || []);
  const [impactionNotes, setImpactionNotes] = useState<string>(initialFindings?.impactionNotes || "");

  // Bottom Overall Separate Input Box
  const [overallIopaNotes, setOverallIopaNotes] = useState<string>(initialFindings?.overallIopaNotes || "");

  const initialFindingsStr = JSON.stringify(initialFindings);
  React.useEffect(() => {
    if (initialFindings) {
      setCariesSurfaces(initialFindings.cariesSurfaces || []);
      setCariesDepth(initialFindings.cariesDepth || []);
      setCrownCondition(initialFindings.crownCondition || []);
      setCariesNotes(initialFindings.cariesNotes || "");
      setPulpChamber(initialFindings.pulpChamber || "Normal");
      setPulpChamberNotes(initialFindings.pulpChamberNotes || "");
      setCalcifications(initialFindings.calcifications || []);
      setRootCount(initialFindings.rootCount || "");
      setRootAnatomy(initialFindings.rootAnatomy || []);
      setApicalClosure(initialFindings.apicalClosure || "Complete");
      setCanalCount(initialFindings.canalCount || "");
      setCanalCurvature(initialFindings.canalCurvature || []);
      setCanalSpace(initialFindings.canalSpace || "Normal");
      setRootArchNotes(initialFindings.rootArchNotes || "");
      setPulpCanalNotes(initialFindings.pulpCanalNotes || "");
      setBoneLevel(initialFindings.boneLevel || []);
      setBoneAdequacy(initialFindings.boneAdequacy || "");
      setBoneSupportNotes(initialFindings.boneSupportNotes || "");
      setLaminaDura(initialFindings.laminaDura || "Intact");
      setLaminaDuraNotes(initialFindings.laminaDuraNotes || "");
      setPeriapical(initialFindings.periapicalPathology || []);
      setPeriapicalNotes(initialFindings.periapicalNotes || "");
      setProximity(initialFindings.proximity || ["Safe Distance"]);
      setProximityNotes(initialFindings.proximityNotes || "");
      setPriorTreatment(initialFindings.priorTreatment || []);
      setTreatmentQuality(initialFindings.treatmentQuality || "");
      setHasSecondaryCaries(initialFindings.hasSecondaryCaries || false);
      setPriorTreatmentNotes(initialFindings.priorTreatmentNotes || "");
      setImpaction(initialFindings.impaction || []);
      setImpactionNotes(initialFindings.impactionNotes || "");
      setOverallIopaNotes(initialFindings.overallIopaNotes || "");
    }
  }, [initialFindingsStr]);

  const emit = (updates: Partial<CompleteIopaFindings> = {}) => {
    const raw: CompleteIopaFindings = {
      cariesSurfaces,
      cariesDepth,
      crownCondition,
      cariesNotes,
      pulpChamber,
      pulpChamberNotes,
      calcifications,
      rootCount,
      rootAnatomy,
      apicalClosure,
      canalCount,
      canalCurvature,
      canalSpace,
      pulpCanalNotes,
      rootArchNotes,
      boneLevel,
      boneAdequacy,
      boneSupportNotes,
      laminaDura,
      laminaDuraNotes,
      periapicalPathology: periapical,
      periapicalNotes,
      proximity,
      proximityNotes,
      priorTreatment,
      treatmentQuality,
      hasSecondaryCaries,
      priorTreatmentNotes,
      impaction,
      impactionNotes,
      overallIopaNotes,
      ...updates,
    };

    const crownParts: string[] = [];
    if (raw.cariesSurfaces.length > 0) crownParts.push(`Caries Surface: ${raw.cariesSurfaces.join(", ")}`);
    if (raw.cariesDepth.length > 0) crownParts.push(`Caries Involving: ${raw.cariesDepth.join(", ")}`);
    if (raw.crownCondition.length > 0) crownParts.push(`Crown Status: ${raw.crownCondition.join(", ")}`);
    if (raw.cariesNotes.trim()) crownParts.push(`Crown Note: ${raw.cariesNotes.trim()}`);

    const pulpParts: string[] = [];
    if (raw.pulpChamber && raw.pulpChamber !== "Normal") pulpParts.push(`Pulp Chamber: ${raw.pulpChamber}`);
    if (raw.pulpChamberNotes.trim()) pulpParts.push(`Pulp Note: ${raw.pulpChamberNotes.trim()}`);

    const rootParts: string[] = [];
    if (raw.rootCount) rootParts.push(`No. of Roots: ${raw.rootCount}`);
    if (raw.rootAnatomy.length > 0) rootParts.push(`Root Arch: ${raw.rootAnatomy.join(", ")}`);
    if (raw.apicalClosure && raw.apicalClosure !== "Complete") rootParts.push(`Apex: ${raw.apicalClosure}`);
    if (raw.canalCount) rootParts.push(`Canals: ${raw.canalCount}`);
    if (raw.canalCurvature.length > 0) rootParts.push(`Canal Arch: ${raw.canalCurvature.join(", ")}`);
    if (raw.canalSpace && raw.canalSpace !== "Normal") rootParts.push(`Canal Space: ${raw.canalSpace}`);
    if (raw.rootArchNotes.trim()) rootParts.push(`Root Note: ${raw.rootArchNotes.trim()}`);

    const boneParts: string[] = [];
    if (raw.boneLevel.length > 0) boneParts.push(`Bone Level: ${raw.boneLevel.join(", ")}`);
    if (raw.boneAdequacy) boneParts.push(`Bone Status: ${raw.boneAdequacy}`);
    if (raw.boneSupportNotes.trim()) boneParts.push(`Bone Note: ${raw.boneSupportNotes.trim()}`);

    const periapicalParts: string[] = [];
    if (raw.laminaDura && raw.laminaDura !== "Intact") periapicalParts.push(`Lamina Dura: ${raw.laminaDura}`);
    if (raw.periapicalPathology.length > 0) periapicalParts.push(`Peri-Apical: ${raw.periapicalPathology.join(", ")}`);
    if (raw.periapicalNotes.trim()) periapicalParts.push(`Peri-Apical Note: ${raw.periapicalNotes.trim()}`);

    const proxParts: string[] = [];
    const activeProx = raw.proximity.filter((p) => p !== "Safe Distance");
    if (activeProx.length > 0) proxParts.push(`Proximity: ${activeProx.join(", ")}`);
    if (raw.proximityNotes.trim()) proxParts.push(`Proximity Note: ${raw.proximityNotes.trim()}`);

    const priorParts: string[] = [];
    if (raw.priorTreatment.length > 0) priorParts.push(`Prior Tx: ${raw.priorTreatment.join(", ")}`);
    if (raw.treatmentQuality) priorParts.push(`Quality: ${raw.treatmentQuality}`);
    if (raw.hasSecondaryCaries) priorParts.push(`Sec. Caries: Present`);
    if (raw.priorTreatmentNotes.trim()) priorParts.push(`Prior Tx Note: ${raw.priorTreatmentNotes.trim()}`);

    const impParts: string[] = [];
    if (raw.impaction.length > 0) impParts.push(`Impaction: ${raw.impaction.join(", ")}`);
    if (raw.impactionNotes.trim()) impParts.push(`Impaction Note: ${raw.impactionNotes.trim()}`);

    const summary = [
      ...crownParts,
      ...pulpParts,
      ...rootParts,
      ...boneParts,
      ...periapicalParts,
      ...proxParts,
      ...priorParts,
      ...impParts,
      raw.overallIopaNotes.trim() ? `IOPA Summary Note: ${raw.overallIopaNotes.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    onChange(summary, raw);
  };

  const toggleItem = (list: string[], item: string, setter: (val: string[]) => void, key: keyof CompleteIopaFindings) => {
    const updated = list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
    setter(updated);
    emit({ [key]: updated });
  };

  return (
    <div className="w-full rounded-2xl border border-blue-200 bg-white p-2.5 text-[10.5px] font-sans shadow-xs space-y-2">
      <div className="flex items-center justify-between border-b border-slate-100 pb-1">
        <span className="font-black text-slate-900 text-xs flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-blue-600" />
          Rapid Chairside IOPA Interpretation Panel (8-Section Structured Diagnostic Grid)
        </span>
        <span className="text-[10px] text-blue-700 font-bold bg-blue-50 px-2 py-0.2 rounded border border-blue-100">
          Synced with Diagnosis, Prognosis &amp; Treatment Plan
        </span>
      </div>

      {/* 5-Column High-Density Grid housing all 8 Structured Sections */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2">
        
        {/* COL 1: 1. CROWN & 2. PULP CHAMBER */}
        <div className="space-y-2 flex flex-col justify-between">
          {/* SECTION 1: CROWN */}
          <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-blue-900 block border-b border-slate-200 pb-0.5">
              1. Crown
            </span>

            <div className="space-y-0.5">
              <span className="text-[9px] font-bold text-slate-600 block">1. Carious Surface:</span>
              <div className="flex flex-wrap gap-0.5">
                {CARIES_SURFACES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleItem(cariesSurfaces, s, setCariesSurfaces, "cariesSurfaces")}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      cariesSurfaces.includes(s) ? "bg-blue-600 text-white border-blue-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-0.5 pt-0.5 border-t border-slate-200">
              <span className="text-[9px] font-bold text-slate-600 block">2. Caries involving:</span>
              <div className="flex flex-wrap gap-1">
                {CARIES_INVOLVING.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleItem(cariesDepth, d, setCariesDepth, "cariesDepth")}
                    className={`px-2 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      cariesDepth.includes(d) ? "bg-rose-600 text-white border-rose-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-0.5 pt-0.5 border-t border-slate-200">
              <span className="text-[9px] font-bold text-slate-600 block">3. Root piece / Grossly Decayed:</span>
              <div className="flex flex-wrap gap-1">
                {CROWN_DESTRUCTION.map((cd) => (
                  <button
                    key={cd}
                    type="button"
                    onClick={() => toggleItem(crownCondition, cd, setCrownCondition, "crownCondition")}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      crownCondition.includes(cd) ? "bg-red-700 text-white border-red-800" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {cd}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              placeholder="Crown & caries notes..."
              value={cariesNotes}
              onChange={(e) => {
                setCariesNotes(e.target.value);
                emit({ cariesNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-blue-500"
            />
          </div>

          {/* SECTION 2: PULP CHAMBER */}
          <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-indigo-900 block border-b border-slate-200 pb-0.5">
              2. Pulp Chamber
            </span>
            <div className="flex flex-wrap gap-1">
              {PULP_CHAMBER_STATUS.map((pc) => (
                <button
                  key={pc}
                  type="button"
                  onClick={() => {
                    const nextVal = pulpChamber === pc ? "" : pc;
                    setPulpChamber(nextVal);
                    const nextCalc = nextVal === "Calcified" ? ["Coronal"] : [];
                    setCalcifications(nextCalc);
                    emit({ pulpChamber: nextVal, calcifications: nextCalc });
                  }}
                  className={`px-2 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer ${
                    pulpChamber === pc ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {pc}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Pulp chamber notes..."
              value={pulpChamberNotes}
              onChange={(e) => {
                setPulpChamberNotes(e.target.value);
                emit({ pulpChamberNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* COL 2: 3. ROOT (A, B, C, D) */}
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 flex flex-col justify-between">
          <div className="space-y-1.5">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-purple-900 block border-b border-slate-200 pb-0.5">
              3. Root
            </span>

            {/* A. No. of Roots & Root Architecture */}
            <div className="space-y-1">
              <div className="flex items-center gap-0.5 flex-wrap">
                <span className="text-[9px] font-bold text-slate-600 mr-0.5">A. No. of Roots:</span>
                {ROOT_COUNTS.map((rc) => (
                  <button
                    key={rc}
                    type="button"
                    onClick={() => {
                      const v = rootCount === rc ? "" : rc;
                      setRootCount(v);
                      emit({ rootCount: v });
                    }}
                    className={`size-4 rounded flex items-center justify-center text-[9px] font-mono font-bold border cursor-pointer ${
                      rootCount === rc ? "bg-purple-700 text-white border-purple-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {rc}
                  </button>
                ))}
              </div>
              <div className="space-y-0.5">
                <span className="text-[9px] font-bold text-slate-500 block">Root Architecture:</span>
                <div className="flex flex-wrap gap-0.5">
                  {ROOT_ARCHITECTURE.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleItem(rootAnatomy, r, setRootAnatomy, "rootAnatomy")}
                      className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                        rootAnatomy.includes(r) ? "bg-purple-700 text-white border-purple-800" : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* B. Apical Closure */}
            <div className="pt-1 border-t border-slate-200 space-y-0.5">
              <span className="text-[9px] font-bold text-slate-600 block">B. Apical Closure:</span>
              <div className="flex flex-wrap gap-0.5">
                {APICAL_CLOSURE.map((ac) => (
                  <button
                    key={ac}
                    type="button"
                    onClick={() => {
                      setApicalClosure(ac);
                      emit({ apicalClosure: ac });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                      apicalClosure === ac ? "bg-emerald-600 text-white border-emerald-700" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {ac}
                  </button>
                ))}
              </div>
            </div>

            {/* C. Canal - No. of Canals & Canal Architecture */}
            <div className="pt-1 border-t border-slate-200 space-y-1">
              <div className="flex items-center gap-0.5 flex-wrap">
                <span className="text-[9px] font-bold text-slate-600 mr-0.5">C. No. of Canals:</span>
                {CANAL_COUNTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      const v = canalCount === c ? "" : c;
                      setCanalCount(v);
                      emit({ canalCount: v });
                    }}
                    className={`size-4 rounded flex items-center justify-center text-[9px] font-mono font-bold border cursor-pointer ${
                      canalCount === c ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="space-y-0.5">
                <span className="text-[9px] font-bold text-slate-500 block">Canal Architecture:</span>
                <div className="flex flex-wrap gap-0.5">
                  {CANAL_ARCHITECTURE.map((cv) => (
                    <button
                      key={cv}
                      type="button"
                      onClick={() => toggleItem(canalCurvature, cv, setCanalCurvature, "canalCurvature")}
                      className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                        canalCurvature.includes(cv) ? "bg-indigo-700 text-white border-indigo-800" : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {cv}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* D. Canal Space */}
            <div className="pt-1 border-t border-slate-200 space-y-0.5">
              <span className="text-[9px] font-bold text-slate-600 block">D. Canal Space:</span>
              <div className="flex flex-wrap gap-0.5">
                {CANAL_SPACE.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => {
                      setCanalSpace(sp);
                      emit({ canalSpace: sp });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                      canalSpace === sp ? "bg-blue-700 text-white border-blue-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <input
            type="text"
            placeholder="Root & canal notes..."
            value={rootArchNotes}
            onChange={(e) => {
              setRootArchNotes(e.target.value);
              emit({ rootArchNotes: e.target.value });
            }}
            className="w-full bg-white border border-slate-200 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-purple-500"
          />
        </div>

        {/* COL 3: 4. BONE SUPPORT & 6. PROXIMITY TO VITAL STRUCTURES */}
        <div className="space-y-2 flex flex-col justify-between">
          {/* SECTION 4: BONE SUPPORT */}
          <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-emerald-900 block border-b border-slate-200 pb-0.5">
              4. Bone Support
            </span>
            <div className="space-y-0.5">
              <span className="text-[9px] font-bold text-slate-600 block">A. Level:</span>
              <div className="flex flex-wrap gap-0.5">
                {BONE_LEVEL.map((bl) => (
                  <button
                    key={bl}
                    type="button"
                    onClick={() => toggleItem(boneLevel, bl, setBoneLevel, "boneLevel")}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      boneLevel.includes(bl) ? "bg-emerald-700 text-white border-emerald-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {bl}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-0.5 pt-0.5 border-t border-slate-200">
              <span className="text-[9px] font-bold text-slate-600 block">B. Status:</span>
              <div className="flex flex-wrap gap-0.5">
                {ADEQUACY_OPTIONS.map((ad) => (
                  <button
                    key={ad}
                    type="button"
                    onClick={() => {
                      const v = boneAdequacy === ad ? "" : ad;
                      setBoneAdequacy(v);
                      emit({ boneAdequacy: v });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      boneAdequacy === ad ? "bg-emerald-900 text-white border-emerald-950" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {ad}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              placeholder="Bone support notes..."
              value={boneSupportNotes}
              onChange={(e) => {
                setBoneSupportNotes(e.target.value);
                emit({ boneSupportNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-emerald-500"
            />
          </div>

          {/* SECTION 6: PROXIMITY TO VITAL STRUCTURES */}
          <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-teal-900 block border-b border-slate-200 pb-0.5">
              6. Proximity to Vital Structures
            </span>
            <div className="flex flex-wrap gap-0.5">
              {PROXIMITY_LIST.map((pr) => (
                <button
                  key={pr}
                  type="button"
                  onClick={() => toggleItem(proximity, pr, setProximity, "proximity")}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                    proximity.includes(pr) ? "bg-teal-700 text-white border-teal-800" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {pr}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Proximity notes..."
              value={proximityNotes}
              onChange={(e) => {
                setProximityNotes(e.target.value);
                emit({ proximityNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-teal-500"
            />
          </div>
        </div>

        {/* COL 4: 5. PERI-APICAL (A. Lamina Dura, B. Pathologies) */}
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 flex flex-col justify-between">
          <div className="space-y-1.5">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-rose-900 block border-b border-slate-200 pb-0.5">
              5. Peri-Apical
            </span>

            <div className="space-y-0.5">
              <span className="text-[9px] font-bold text-slate-600 block">A. Lamina Dura:</span>
              <div className="flex flex-wrap gap-0.5">
                {LAMINA_DURA.map((ld) => (
                  <button
                    key={ld}
                    type="button"
                    onClick={() => {
                      setLaminaDura(ld);
                      emit({ laminaDura: ld });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      laminaDura === ld ? "bg-cyan-700 text-white border-cyan-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {ld}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-0.5 pt-1 border-t border-slate-200">
              <span className="text-[9px] font-bold text-slate-600 block">B. Peri-Apical Pathology:</span>
              <div className="flex flex-wrap gap-0.5">
                {PERIAPICAL_LIST.map((pp) => (
                  <button
                    key={pp}
                    type="button"
                    onClick={() => toggleItem(periapical, pp, setPeriapical, "periapicalPathology")}
                    className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                      periapical.includes(pp) ? "bg-rose-700 text-white border-rose-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {pp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <input
            type="text"
            placeholder="Peri-apical & lamina dura notes..."
            value={periapicalNotes}
            onChange={(e) => {
              setPeriapicalNotes(e.target.value);
              emit({ periapicalNotes: e.target.value });
            }}
            className="w-full bg-white border border-slate-200 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-rose-500"
          />
        </div>

        {/* COL 5: 7. PREVIOUS DENTAL TREATMENT & 8. IMPACTION */}
        <div className="space-y-2 flex flex-col justify-between">
          {/* SECTION 7: PREVIOUS DENTAL TREATMENT */}
          <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-slate-800 block border-b border-slate-200 pb-0.5">
              7. Previous Dental Treatment
            </span>
            <div className="space-y-0.5">
              <span className="text-[9px] font-bold text-slate-600 block">A. Treatment:</span>
              <div className="flex flex-wrap gap-0.5">
                {PRIOR_TREATMENT.map((pt) => (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => toggleItem(priorTreatment, pt, setPriorTreatment, "priorTreatment")}
                    className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                      priorTreatment.includes(pt) ? "bg-slate-800 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {pt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-0.5 pt-0.5 border-t border-slate-200">
              <span className="text-[9px] font-bold text-slate-600 block">B. Quality of Previous Tx:</span>
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <div className="flex items-center gap-0.5">
                  {ADEQUACY_OPTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        const v = treatmentQuality === q ? "" : q;
                        setTreatmentQuality(v);
                        emit({ treatmentQuality: v });
                      }}
                      className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                        treatmentQuality === q ? "bg-indigo-700 text-white border-indigo-800" : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-1 text-[8.5px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasSecondaryCaries}
                    onChange={(e) => {
                      setHasSecondaryCaries(e.target.checked);
                      emit({ hasSecondaryCaries: e.target.checked });
                    }}
                    className="size-2.5"
                  />
                  <span>C. Sec. Caries</span>
                </label>
              </div>
            </div>

            <input
              type="text"
              placeholder="Prior treatment notes..."
              value={priorTreatmentNotes}
              onChange={(e) => {
                setPriorTreatmentNotes(e.target.value);
                emit({ priorTreatmentNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-slate-500"
            />
          </div>

          {/* SECTION 8: IMPACTION */}
          <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-amber-900 block border-b border-slate-200 pb-0.5">
              8. Impaction
            </span>
            <div className="flex flex-wrap gap-0.5">
              {IMPACTION_TYPES.map((im) => (
                <button
                  key={im}
                  type="button"
                  onClick={() => toggleItem(impaction, im, setImpaction, "impaction")}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                    impaction.includes(im) ? "bg-amber-600 text-white border-amber-700" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {im}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Impaction angulation notes..."
              value={impactionNotes}
              onChange={(e) => {
                setImpactionNotes(e.target.value);
                emit({ impactionNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </div>

      {/* SEPARATE OVERALL NOTES / INPUT BOX AT THE BOTTOM (ABOVE ATTACH DIAGNOSTIC SCANS) */}
      <div className="pt-1.5 border-t border-blue-100">
        <div className="flex items-center gap-2 bg-blue-50/50 p-1.5 rounded-xl border border-blue-200">
          <span className="text-[9.5px] font-black uppercase tracking-wider text-blue-950 flex items-center gap-1 shrink-0 px-1">
            <FileText className="size-3 text-blue-600" />
            Overall IOPA Notes:
          </span>
          <input
            type="text"
            placeholder="Type additional radiographic observations, working length, bone loss %, or diagnostic remarks..."
            value={overallIopaNotes}
            onChange={(e) => {
              setOverallIopaNotes(e.target.value);
              emit({ overallIopaNotes: e.target.value });
            }}
            className="w-full bg-white border border-blue-200 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-900 outline-none focus:border-blue-600 shadow-2xs"
          />
        </div>
      </div>
    </div>
  );
}
