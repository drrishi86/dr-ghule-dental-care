import React, { useState } from "react";
import { Check, Sparkles } from "lucide-react";

export interface CompleteIopaFindings {
  cariesSurfaces: string[];
  cariesDepth: string[];
  cariesNotes: string;
  calcifications: string[];
  canalCount: string;
  canalSpace: string;
  canalCurvature: string[];
  pulpCanalNotes: string;
  rootAnatomy: string[];
  apicalClosure: string;
  rootArchNotes: string;
  boneLevel: string[];
  boneAdequacy: string;
  boneSupportNotes: string;
  impaction: string[];
  impactionNotes: string;
  laminaDura: string;
  laminaDuraNotes: string;
  proximity: string[];
  proximityNotes: string;
  periapicalPathology: string[];
  periapicalNotes: string;
  priorTreatment: string[];
  treatmentQuality: string;
  hasSecondaryCaries: boolean;
  priorTreatmentNotes: string;
}

interface IopaWidgetProps {
  initialFindings?: Partial<CompleteIopaFindings>;
  // 🛡️ SYSTEM INTEGRATION FIX: Aligned signature with OPG and CBCT widgets for seamless master-controller data flow
  onChange: (compiledSummary: string, rawFindings: CompleteIopaFindings) => void;
}

const CARIES_SURFACES = ["O", "M", "D", "B", "La", "Li", "P", "Pulp Floor", "Grossly Decayed", "Root Piece"];
const CARIES_DEPTH = ["Enamel (E)", "Dentin (D)", "Pulp (P)", "Root (R)"];
const CALCIFICATIONS = ["Coronal", "Radicular"];
const CANAL_COUNTS = ["1", "2", "3", "4", "5", "6", "7"];
const CANAL_SPACE = ["Normal", "Widened", "Obliterated", "Not Visible"];
const CANAL_CURVES = ["Straight", "Dilaceration"];
const ROOT_ANATOMY = ["Straight", "Dilaceration", "Radix Entomolaris", "Radix Paramolaris", "Molarised Premolar"];
const APICAL_CLOSURE = ["Complete", "Incomplete (Blunderbuss)"];
const BONE_LEVEL = ["Cervical", "Middle", "Apical"];
const ADEQUACY_OPTIONS = ["Adequate", "Inadequate"];
const IMPACTION_TYPES = ["Mesioangular", "Distoangular", "Horizontal", "Vertical"];
const LAMINA_DURA = ["Intact", "Widened", "Lost"];
const PROXIMITY_LIST = ["Safe Distance", "Near IANB", "Near Mental Nerve", "Near Maxillary Sinus"];
const PERIAPICAL_LIST = [
  "Apical Periodontitis", "Periapical Abscess", "Periapical Cyst",
  "J-shaped Radiolucency", "Vertical Root Fracture", "Horizontal Root Fracture",
  "Internal Resorption", "External Resorption", "Condensing Osteitis"
];
const PRIOR_TREATMENT = [
  "Restoration", "Crown", "Bridge", "RCT Treated", "Non-RCT Endodontic", "Extraction"
];

export function IopaInterpretationWidget({ initialFindings, onChange }: IopaWidgetProps) {
  const [cariesSurfaces, setCariesSurfaces] = useState<string[]>(initialFindings?.cariesSurfaces || []);
  const [cariesDepth, setCariesDepth] = useState<string[]>(initialFindings?.cariesDepth || []);
  const [cariesNotes, setCariesNotes] = useState<string>(initialFindings?.cariesNotes || "");

  const [calcifications, setCalcifications] = useState<string[]>(initialFindings?.calcifications || []);
  const [canalCount, setCanalCount] = useState<string>(initialFindings?.canalCount || "");
  const [canalSpace, setCanalSpace] = useState<string>(initialFindings?.canalSpace || "Normal");
  const [canalCurvature, setCanalCurvature] = useState<string[]>(initialFindings?.canalCurvature || []);
  const [pulpCanalNotes, setPulpCanalNotes] = useState<string>(initialFindings?.pulpCanalNotes || "");

  const [rootAnatomy, setRootAnatomy] = useState<string[]>(initialFindings?.rootAnatomy || []);
  const [apicalClosure, setApicalClosure] = useState<string>(initialFindings?.apicalClosure || "Complete");
  const [rootArchNotes, setRootArchNotes] = useState<string>(initialFindings?.rootArchNotes || "");

  const [boneLevel, setBoneLevel] = useState<string[]>(initialFindings?.boneLevel || []);
  const [boneAdequacy, setBoneAdequacy] = useState<string>(initialFindings?.boneAdequacy || "");
  const [boneSupportNotes, setBoneSupportNotes] = useState<string>(initialFindings?.boneSupportNotes || "");

  const [impaction, setImpaction] = useState<string[]>(initialFindings?.impaction || []);
  const [impactionNotes, setImpactionNotes] = useState<string>(initialFindings?.impactionNotes || "");

  const [laminaDura, setLaminaDura] = useState<string>(initialFindings?.laminaDura || "Intact");
  const [laminaDuraNotes, setLaminaDuraNotes] = useState<string>(initialFindings?.laminaDuraNotes || "");

  const [proximity, setProximity] = useState<string[]>(initialFindings?.proximity || ["Safe Distance"]);
  const [proximityNotes, setProximityNotes] = useState<string>(initialFindings?.proximityNotes || "");

  const [periapical, setPeriapical] = useState<string[]>(initialFindings?.periapicalPathology || []);
  const [periapicalNotes, setPeriapicalNotes] = useState<string>(initialFindings?.periapicalNotes || "");

  const [priorTreatment, setPriorTreatment] = useState<string[]>(initialFindings?.priorTreatment || []);
  const [treatmentQuality, setTreatmentQuality] = useState<string>(initialFindings?.treatmentQuality || "");
  const [hasSecondaryCaries, setHasSecondaryCaries] = useState<boolean>(initialFindings?.hasSecondaryCaries || false);
  const [priorTreatmentNotes, setPriorTreatmentNotes] = useState<string>(initialFindings?.priorTreatmentNotes || "");

  // 🛡️ SQA REFERENTIAL STABILITY FIX: Object reference deep-compare (stringify) prevents mid-typing keystroke wipeouts
  const initialFindingsStr = JSON.stringify(initialFindings);
  React.useEffect(() => {
    if (initialFindings) {
      setCariesSurfaces(initialFindings.cariesSurfaces || []);
      setCariesDepth(initialFindings.cariesDepth || []);
      setCariesNotes(initialFindings.cariesNotes || "");
      setCalcifications(initialFindings.calcifications || []);
      setCanalCount(initialFindings.canalCount || "");
      setCanalSpace(initialFindings.canalSpace || "Normal");
      setCanalCurvature(initialFindings.canalCurvature || []);
      setPulpCanalNotes(initialFindings.pulpCanalNotes || "");
      setRootAnatomy(initialFindings.rootAnatomy || []);
      setApicalClosure(initialFindings.apicalClosure || "Complete");
      setRootArchNotes(initialFindings.rootArchNotes || "");
      setBoneLevel(initialFindings.boneLevel || []);
      setBoneAdequacy(initialFindings.boneAdequacy || "");
      setBoneSupportNotes(initialFindings.boneSupportNotes || "");
      setImpaction(initialFindings.impaction || []);
      setImpactionNotes(initialFindings.impactionNotes || "");
      setLaminaDura(initialFindings.laminaDura || "Intact");
      setLaminaDuraNotes(initialFindings.laminaDuraNotes || "");
      setProximity(initialFindings.proximity || ["Safe Distance"]);
      setProximityNotes(initialFindings.proximityNotes || "");
      setPeriapical(initialFindings.periapicalPathology || []);
      setPeriapicalNotes(initialFindings.periapicalNotes || "");
      setPriorTreatment(initialFindings.priorTreatment || []);
      setTreatmentQuality(initialFindings.treatmentQuality || "");
      setHasSecondaryCaries(initialFindings.hasSecondaryCaries || false);
      setPriorTreatmentNotes(initialFindings.priorTreatmentNotes || "");
    }
  }, [initialFindingsStr]);

  const emit = (updates: Partial<CompleteIopaFindings> = {}) => {
    const raw: CompleteIopaFindings = {
      cariesSurfaces,
      cariesDepth,
      cariesNotes,
      calcifications,
      canalCount,
      canalSpace,
      canalCurvature,
      pulpCanalNotes,
      rootAnatomy,
      apicalClosure,
      rootArchNotes,
      boneLevel,
      boneAdequacy,
      boneSupportNotes,
      impaction,
      impactionNotes,
      laminaDura,
      laminaDuraNotes,
      proximity,
      proximityNotes,
      periapicalPathology: periapical,
      periapicalNotes,
      priorTreatment,
      treatmentQuality,
      hasSecondaryCaries,
      priorTreatmentNotes,
      ...updates,
    };

    // 🛡️ DATA-FLOW FIX: Auto-compile readable summary for the master clinical ledger
    const summary = [
      raw.cariesSurfaces.length > 0 ? `Caries: ${raw.cariesSurfaces.join(", ")}` : "",
      raw.canalCount ? `Canals: ${raw.canalCount} (${raw.canalSpace})` : "",
      raw.boneLevel.length > 0 ? `Bone: ${raw.boneLevel.join(", ")}` : "",
      raw.periapicalPathology.length > 0 ? `Periapical: ${raw.periapicalPathology.join(", ")}` : "",
      raw.impaction.length > 0 ? `Impaction: ${raw.impaction.join(", ")}` : "",
      raw.priorTreatment.length > 0 ? `Prior Tx: ${raw.priorTreatment.join(", ")}` : "",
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
    <div className="w-full rounded-2xl border border-blue-200 bg-white p-2 text-[10.5px] font-sans shadow-xs space-y-1.5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-1">
        <span className="font-black text-slate-900 text-xs flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-blue-600" />
          Rapid Chairside IOPA Interpretation Panel (Horizontal One-Line Zero-Scroll Grid)
        </span>
        <span className="text-[10px] text-blue-700 font-bold bg-blue-50 px-2 py-0.2 rounded border border-blue-100">
          All Headings &amp; Options Visible Concurrently
        </span>
      </div>

      {/* 5-Column High Density Grid - All 9 Sections Visible at One Time */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-1.5">
        
        {/* COL 1: 1. CARIES & 6. LAMINA DURA */}
        <div className="space-y-1.5 flex flex-col justify-between">
          {/* SECTION 1: CARIES */}
          <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-blue-900 block border-b border-slate-200 pb-0.5">
              1. Caries
            </span>
            <div className="flex flex-wrap gap-0.5">
              {CARIES_SURFACES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleItem(cariesSurfaces, s, setCariesSurfaces, "cariesSurfaces")}
                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer ${
                    cariesSurfaces.includes(s) ? "bg-blue-600 text-white border-blue-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-0.5 pt-0.5 border-t border-slate-200">
              {CARIES_DEPTH.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleItem(cariesDepth, d, setCariesDepth, "cariesDepth")}
                  className={`px-1 py-0.2 rounded text-[9px] font-bold border cursor-pointer ${
                    cariesDepth.includes(d) ? "bg-rose-600 text-white border-rose-700" : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Caries notes..."
              value={cariesNotes}
              onChange={(e) => {
                setCariesNotes(e.target.value);
                emit({ cariesNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-blue-500"
            />
          </div>

          {/* SECTION 6: LAMINA DURA */}
          <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-cyan-900 block border-b border-slate-200 pb-0.5">
              6. Lamina Dura
            </span>
            <div className="flex flex-wrap gap-0.5">
              {LAMINA_DURA.map((ld) => (
                <button
                  key={ld}
                  type="button"
                  onClick={() => {
                    setLaminaDura(ld);
                    emit({ laminaDura: ld });
                  }}
                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer ${
                    laminaDura === ld ? "bg-cyan-700 text-white border-cyan-800" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {ld}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Lamina dura notes..."
              value={laminaDuraNotes}
              onChange={(e) => {
                setLaminaDuraNotes(e.target.value);
                emit({ laminaDuraNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* COL 2: 2. PULP CHAMBER & CANAL SPACE */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 flex flex-col justify-between">
          <div>
            <span className="font-black text-[10.5px] uppercase tracking-wider text-indigo-900 block border-b border-slate-200 pb-0.5">
              2. Pulp Chamber &amp; Canal Space
            </span>
            <div className="flex items-center gap-0.5 flex-wrap pt-0.5">
              <span className="text-[9px] font-bold text-slate-500">Canals:</span>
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

            <div className="flex items-center gap-0.5 flex-wrap pt-1">
              <span className="text-[9px] font-bold text-slate-500">Calcification:</span>
              {CALCIFICATIONS.map((cl) => (
                <button
                  key={cl}
                  type="button"
                  onClick={() => toggleItem(calcifications, cl, setCalcifications, "calcifications")}
                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold border cursor-pointer ${
                    calcifications.includes(cl) ? "bg-amber-600 text-white border-amber-700" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {cl}
                </button>
              ))}
            </div>

            <div className="pt-1 border-t border-slate-200 space-y-0.5">
              <span className="text-[9px] font-bold text-slate-500 block">canal Space:</span>
              <div className="flex flex-wrap gap-0.5">
                {CANAL_SPACE.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => {
                      setCanalSpace(sp);
                      emit({ canalSpace: sp });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer ${
                      canalSpace === sp ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1 flex items-center gap-0.5 flex-wrap">
              <span className="text-[9px] font-bold text-slate-500">Curve:</span>
              {CANAL_CURVES.map((cv) => (
                <button
                  key={cv}
                  type="button"
                  onClick={() => toggleItem(canalCurvature, cv, setCanalCurvature, "canalCurvature")}
                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold border cursor-pointer ${
                    canalCurvature.includes(cv) ? "bg-purple-600 text-white border-purple-700" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {cv}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            placeholder="Canal space notes..."
            value={pulpCanalNotes}
            onChange={(e) => {
              setPulpCanalNotes(e.target.value);
              emit({ pulpCanalNotes: e.target.value });
            }}
            className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-indigo-500"
          />
        </div>

        {/* COL 3: 3. ROOT ARCHITECTURE & 7. PROXIMITY */}
        <div className="space-y-1.5 flex flex-col justify-between">
          {/* SECTION 3: ROOT ARCHITECTURE & APICAL CLOSURE */}
          <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-purple-900 block border-b border-slate-200 pb-0.5">
              3. Root Architecture &amp; Apical Closure
            </span>
            <div className="flex flex-wrap gap-0.5">
              {ROOT_ANATOMY.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => toggleItem(rootAnatomy, r, setRootAnatomy, "rootAnatomy")}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                    rootAnatomy.includes(r) ? "bg-purple-700 text-white border-purple-800" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="pt-0.5 border-t border-slate-200 space-y-0.5">
              <span className="text-[9px] font-bold text-slate-500 block">Apical Closure:</span>
              <div className="flex flex-wrap gap-0.5">
                {APICAL_CLOSURE.map((ac) => (
                  <button
                    key={ac}
                    type="button"
                    onClick={() => {
                      setApicalClosure(ac);
                      emit({ apicalClosure: ac });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      apicalClosure === ac ? "bg-emerald-600 text-white border-emerald-700" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {ac}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              placeholder="Root & apex notes..."
              value={rootArchNotes}
              onChange={(e) => {
                setRootArchNotes(e.target.value);
                emit({ rootArchNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-purple-500"
            />
          </div>

          {/* SECTION 7: PROXIMITY TO VITAL STRUCTURES */}
          <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-teal-900 block border-b border-slate-200 pb-0.5">
              7. Proximity to Vital Structures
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
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-teal-500"
            />
          </div>
        </div>

        {/* COL 4: 4. BONE SUPPORT & 5. IMPACTION */}
        <div className="space-y-1.5 flex flex-col justify-between">
          {/* SECTION 4: BONE SUPPORT */}
          <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-emerald-900 block border-b border-slate-200 pb-0.5">
              4. Bone Support
            </span>
            <div className="flex items-center gap-0.5 flex-wrap">
              <span className="text-[9px] font-bold text-slate-500">Level:</span>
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
            <div className="flex items-center gap-0.5 flex-wrap pt-0.5 border-t border-slate-200">
              <span className="text-[9px] font-bold text-slate-500">Status:</span>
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
            <input
              type="text"
              placeholder="Bone support notes..."
              value={boneSupportNotes}
              onChange={(e) => {
                setBoneSupportNotes(e.target.value);
                emit({ boneSupportNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-emerald-500"
            />
          </div>

          {/* SECTION 5: IMPACTION */}
          <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-amber-900 block border-b border-slate-200 pb-0.5">
              5. Impaction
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
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* COL 5: 8. PERIAPICAL PATHOLOGIES & 9. PREVIOUS DENTAL TREATMENT */}
        <div className="space-y-1.5 flex flex-col justify-between">
          {/* SECTION 8: PERIAPICAL PATHOLOGIES */}
          <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-rose-900 block border-b border-slate-200 pb-0.5">
              8. Periapical Pathologies
            </span>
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
            <input
              type="text"
              placeholder="Periapical lesion notes..."
              value={periapicalNotes}
              onChange={(e) => {
                setPeriapicalNotes(e.target.value);
                emit({ periapicalNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-rose-500"
            />
          </div>

          {/* SECTION 9: PREVIOUS DENTAL TREATMENT */}
          <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-black text-[10.5px] uppercase tracking-wider text-slate-800 block border-b border-slate-200 pb-0.5">
              9. Previous Dental Treatment
            </span>
            <div className="flex flex-wrap gap-0.5">
              {PRIOR_TREATMENT.map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => toggleItem(priorTreatment, pt, setPriorTreatment, "priorTreatment")}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                    priorTreatment.includes(pt) ? "bg-slate-800 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {pt}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-1 pt-0.5 border-t border-slate-200">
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
                    className={`px-1 py-0.2 rounded text-[8.5px] font-bold border cursor-pointer ${
                      treatmentQuality === q ? "bg-indigo-700 text-white border-indigo-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-0.5 text-[8.5px] font-bold text-rose-700 bg-rose-50 px-1 py-0.2 rounded border border-rose-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasSecondaryCaries}
                  onChange={(e) => {
                    setHasSecondaryCaries(e.target.checked);
                    emit({ hasSecondaryCaries: e.target.checked });
                  }}
                  className="size-2.5"
                />
                <span>Sec. Caries</span>
              </label>
            </div>
            <input
              type="text"
              placeholder="Prior work notes..."
              value={priorTreatmentNotes}
              onChange={(e) => {
                setPriorTreatmentNotes(e.target.value);
                emit({ priorTreatmentNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none focus:border-slate-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}