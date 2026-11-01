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
  onChange: (findings: CompleteIopaFindings) => void;
}

const CARIES_SURFACES = [
  "Occlusal (O)", "Mesial (M)", "Distal (D)", "Buccal (B)",
  "Labial (La)", "Lingual (Li)", "Palatal (P)", "Pulp Floor",
  "Grossly Decayed", "Root Piece"
];
const CARIES_DEPTH = ["Enamel (E)", "Dentin (D)", "Pulp (P)", "Root (R)"];
const CALCIFICATIONS = ["Coronal", "Radicular"];
const CANAL_COUNTS = ["1", "2", "3", "4", "5", "6", "7"];
const CANAL_SPACE = ["Normal", "Widened", "Obliterated", "Not Visible"];
const CANAL_CURVES = ["Straight", "Dilaceration"];
const ROOT_ANATOMY = ["Straight", "Dilaceration", "Radix Entomolaris", "Radix Paramolaris", "Molarised Premolar"];
const APICAL_CLOSURE = ["Complete", "Incomplete (Blunderbuss)"];
const BONE_LEVEL = ["Cervical Level", "Middle Level", "Apical Level"];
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

  const emit = (updates: Partial<CompleteIopaFindings> = {}) => {
    onChange({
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
    });
  };

  const toggleArrayItem = (list: string[], item: string, setter: (val: string[]) => void, key: keyof CompleteIopaFindings) => {
    const updated = list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
    setter(updated);
    emit({ [key]: updated });
  };

  return (
    <div className="w-full rounded-2xl border border-blue-200 bg-white p-2.5 space-y-2 text-[11px] font-sans shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
        <span className="font-black text-slate-900 text-xs flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-blue-600" />
          Rapid Chairside IOPA Interpretation Panel (No Dropdowns · Zero-Scroll Grid)
        </span>
        <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
          1-Click Pills Active
        </span>
      </div>

      {/* 3-Column Balanced Compact Grid to Fit Complete Screen Without Scroll */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
        {/* COL 1: CARIES & PULP/CANAL SPACE */}
        <div className="space-y-2 flex flex-col justify-between">
          {/* SECTION 1: CARIES */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1.5">
            <span className="font-black text-[11px] uppercase tracking-wider text-blue-900 block border-b border-slate-200 pb-0.5">
              1. Caries
            </span>
            <div className="flex flex-wrap gap-1">
              {CARIES_SURFACES.map((surf) => {
                const active = cariesSurfaces.includes(surf);
                return (
                  <button
                    key={surf}
                    type="button"
                    onClick={() => toggleArrayItem(cariesSurfaces, surf, setCariesSurfaces, "cariesSurfaces")}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition border cursor-pointer ${
                      active ? "bg-blue-600 text-white border-blue-700 shadow-2xs" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {active && <Check className="size-2.5 inline mr-0.5" />}
                    {surf}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1 pt-1 border-t border-slate-200 flex-wrap">
              <span className="text-[9.5px] font-extrabold text-slate-600 mr-1">Involving:</span>
              {CARIES_DEPTH.map((depth) => {
                const active = cariesDepth.includes(depth);
                return (
                  <button
                    key={depth}
                    type="button"
                    onClick={() => toggleArrayItem(cariesDepth, depth, setCariesDepth, "cariesDepth")}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition border cursor-pointer ${
                      active ? "bg-rose-600 text-white border-rose-700 shadow-2xs" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {depth}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              placeholder="Caries notes..."
              value={cariesNotes}
              onChange={(e) => {
                setCariesNotes(e.target.value);
                emit({ cariesNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-blue-500"
            />
          </div>

          {/* SECTION 2: PULP CHAMBER & CANAL SPACE */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1.5">
            <span className="font-black text-[11px] uppercase tracking-wider text-indigo-900 block border-b border-slate-200 pb-0.5">
              2. Pulp Chamber & Canal Space
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[9.5px] font-extrabold text-slate-600">Canals:</span>
              {CANAL_COUNTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    const val = canalCount === c ? "" : c;
                    setCanalCount(val);
                    emit({ canalCount: val });
                  }}
                  className={`size-4.5 rounded flex items-center justify-center text-[10px] font-mono font-bold border cursor-pointer ${
                    canalCount === c ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {c}
                </button>
              ))}
              <span className="text-[9.5px] font-extrabold text-slate-600 ml-1">Calcification:</span>
              {CALCIFICATIONS.map((calc) => {
                const active = calcifications.includes(calc);
                return (
                  <button
                    key={calc}
                    type="button"
                    onClick={() => toggleArrayItem(calcifications, calc, setCalcifications, "calcifications")}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      active ? "bg-amber-600 text-white border-amber-700" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {calc}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1 pt-1 border-t border-slate-200">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[9.5px] font-extrabold text-slate-600">canal Space:</span>
                {CANAL_SPACE.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => {
                      setCanalSpace(sp);
                      emit({ canalSpace: sp });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      canalSpace === sp ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[9.5px] font-extrabold text-slate-600">Curvature:</span>
                {CANAL_CURVES.map((cv) => {
                  const active = canalCurvature.includes(cv);
                  return (
                    <button
                      key={cv}
                      type="button"
                      onClick={() => toggleArrayItem(canalCurvature, cv, setCanalCurvature, "canalCurvature")}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                        active ? "bg-purple-600 text-white border-purple-700" : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {cv}
                    </button>
                  );
                })}
              </div>
            </div>

            <input
              type="text"
              placeholder="Canal space & chamber notes..."
              value={pulpCanalNotes}
              onChange={(e) => {
                setPulpCanalNotes(e.target.value);
                emit({ pulpCanalNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* COL 2: ROOT ARCHITECTURE, APICAL CLOSURE, BONE SUPPORT & IMPACTION */}
        <div className="space-y-2 flex flex-col justify-between">
          {/* SECTION 3: ROOT ARCHITECTURE & APICAL CLOSURE */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1.5">
            <span className="font-black text-[11px] uppercase tracking-wider text-purple-900 block border-b border-slate-200 pb-0.5">
              3. Root Architecture & Apical Closure
            </span>
            <div className="flex flex-wrap gap-1">
              {ROOT_ANATOMY.map((r) => {
                const active = rootAnatomy.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleArrayItem(rootAnatomy, r, setRootAnatomy, "rootAnatomy")}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      active ? "bg-purple-700 text-white border-purple-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1 pt-1 border-t border-slate-200 flex-wrap">
              <span className="text-[9.5px] font-extrabold text-slate-600">Apical Closure:</span>
              {APICAL_CLOSURE.map((ac) => (
                <button
                  key={ac}
                  type="button"
                  onClick={() => {
                    setApicalClosure(ac);
                    emit({ apicalClosure: ac });
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                    apicalClosure === ac ? "bg-emerald-600 text-white border-emerald-700" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {ac}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Root & apex notes..."
              value={rootArchNotes}
              onChange={(e) => {
                setRootArchNotes(e.target.value);
                emit({ rootArchNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-purple-500"
            />
          </div>

          {/* SECTION 4: BONE SUPPORT */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1.5">
            <span className="font-black text-[11px] uppercase tracking-wider text-emerald-900 block border-b border-slate-200 pb-0.5">
              4. Bone Support
            </span>
            <div className="flex items-center justify-between gap-1 flex-wrap">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[9.5px] font-extrabold text-slate-600">Level:</span>
                {BONE_LEVEL.map((lvl) => {
                  const active = boneLevel.includes(lvl);
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => toggleArrayItem(boneLevel, lvl, setBoneLevel, "boneLevel")}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                        active ? "bg-emerald-700 text-white border-emerald-800" : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1">
                {ADEQUACY_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      const val = boneAdequacy === opt ? "" : opt;
                      setBoneAdequacy(val);
                      emit({ boneAdequacy: val });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      boneAdequacy === opt ? "bg-emerald-800 text-white border-emerald-900" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              placeholder="Bone support & alveolar height notes..."
              value={boneSupportNotes}
              onChange={(e) => {
                setBoneSupportNotes(e.target.value);
                emit({ boneSupportNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-emerald-500"
            />
          </div>

          {/* SECTION 5: IMPACTION */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1.5">
            <span className="font-black text-[11px] uppercase tracking-wider text-amber-900 block border-b border-slate-200 pb-0.5">
              5. Impaction
            </span>
            <div className="flex flex-wrap gap-1">
              {IMPACTION_TYPES.map((imp) => {
                const active = impaction.includes(imp);
                return (
                  <button
                    key={imp}
                    type="button"
                    onClick={() => toggleArrayItem(impaction, imp, setImpaction, "impaction")}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      active ? "bg-amber-600 text-white border-amber-700" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {imp}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              placeholder="Impaction angulation & ramal notes..."
              value={impactionNotes}
              onChange={(e) => {
                setImpactionNotes(e.target.value);
                emit({ impactionNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* COL 3: LAMINA DURA, PROXIMITY, PERIAPICAL & PRIOR TREATMENT */}
        <div className="space-y-2 flex flex-col justify-between">
          {/* SECTION 6: LAMINA DURA (SEPARATE SECTION) */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1">
            <span className="font-black text-[11px] uppercase tracking-wider text-cyan-900 block border-b border-slate-200 pb-0.5">
              6. Lamina Dura
            </span>
            <div className="flex flex-wrap gap-1">
              {LAMINA_DURA.map((ld) => (
                <button
                  key={ld}
                  type="button"
                  onClick={() => {
                    setLaminaDura(ld);
                    emit({ laminaDura: ld });
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                    laminaDura === ld ? "bg-cyan-700 text-white border-cyan-800" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {ld}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Lamina dura status notes..."
              value={laminaDuraNotes}
              onChange={(e) => {
                setLaminaDuraNotes(e.target.value);
                emit({ laminaDuraNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-cyan-500"
            />
          </div>

          {/* SECTION 7: PROXIMITY TO VITAL STRUCTURES (SEPARATE SECTION) */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1">
            <span className="font-black text-[11px] uppercase tracking-wider text-teal-900 block border-b border-slate-200 pb-0.5">
              7. Proximity to Vital Structures
            </span>
            <div className="flex flex-wrap gap-1">
              {PROXIMITY_LIST.map((prox) => {
                const active = proximity.includes(prox);
                return (
                  <button
                    key={prox}
                    type="button"
                    onClick={() => toggleArrayItem(proximity, prox, setProximity, "proximity")}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      active ? "bg-teal-700 text-white border-teal-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {prox}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              placeholder="Vital structure proximity notes..."
              value={proximityNotes}
              onChange={(e) => {
                setProximityNotes(e.target.value);
                emit({ proximityNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-teal-500"
            />
          </div>

          {/* SECTION 8: PERIAPICAL PATHOLOGIES */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1">
            <span className="font-black text-[11px] uppercase tracking-wider text-rose-900 block border-b border-slate-200 pb-0.5">
              8. Periapical Pathologies
            </span>
            <div className="flex flex-wrap gap-1">
              {PERIAPICAL_LIST.map((patho) => {
                const active = periapical.includes(patho);
                return (
                  <button
                    key={patho}
                    type="button"
                    onClick={() => toggleArrayItem(periapical, patho, setPeriapical, "periapicalPathology")}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border cursor-pointer ${
                      active ? "bg-rose-700 text-white border-rose-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {active && <Check className="size-2 inline mr-0.5" />}
                    {patho}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              placeholder="Periapical lesion size/border notes..."
              value={periapicalNotes}
              onChange={(e) => {
                setPeriapicalNotes(e.target.value);
                emit({ periapicalNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-rose-500"
            />
          </div>

          {/* SECTION 9: PREVIOUS DENTAL TREATMENT */}
          <div className="p-2 rounded-xl bg-slate-50/90 border border-slate-200 space-y-1">
            <span className="font-black text-[11px] uppercase tracking-wider text-slate-800 block border-b border-slate-200 pb-0.5">
              9. Previous Dental Treatment
            </span>
            <div className="flex flex-wrap gap-1">
              {PRIOR_TREATMENT.map((pt) => {
                const active = priorTreatment.includes(pt);
                return (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => toggleArrayItem(priorTreatment, pt, setPriorTreatment, "priorTreatment")}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      active ? "bg-slate-800 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {pt}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200 flex-wrap">
              <div className="flex items-center gap-1">
                <span className="text-[9.5px] font-extrabold text-slate-600">Status:</span>
                {ADEQUACY_OPTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      const val = treatmentQuality === q ? "" : q;
                      setTreatmentQuality(val);
                      emit({ treatmentQuality: val });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                      treatmentQuality === q ? "bg-indigo-700 text-white border-indigo-800" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-1 cursor-pointer text-[9.5px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                <input
                  type="checkbox"
                  checked={hasSecondaryCaries}
                  onChange={(e) => {
                    setHasSecondaryCaries(e.target.checked);
                    emit({ hasSecondaryCaries: e.target.checked });
                  }}
                  className="size-3"
                />
                <span>Secondary Caries</span>
              </label>
            </div>
            <input
              type="text"
              placeholder="Overhangs, marginal fit, obturation length notes..."
              value={priorTreatmentNotes}
              onChange={(e) => {
                setPriorTreatmentNotes(e.target.value);
                emit({ priorTreatmentNotes: e.target.value });
              }}
              className="w-full bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] outline-none focus:border-slate-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}