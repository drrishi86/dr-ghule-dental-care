import React, { useState } from "react";
import { Check, Plus, Sparkles, Layers } from "lucide-react";

export interface CompleteIopaFindings {
  cariesSurfaces: string[];
  cariesDepth: string[];
  calcifications: string[];
  canalCount: string;
  canalLumen: string;
  canalCurvature: string[];
  rootAnatomy: string[];
  apicalClosure: string;
  proximity: string[];
  laminaDura: string;
  periapicalPathology: string[];
  priorTreatment: string[];
  treatmentQuality: string;
  hasSecondaryCaries: boolean;
  notes: string;
}

interface IopaWidgetProps {
  initialFindings?: Partial<CompleteIopaFindings>;
  onChange: (findings: CompleteIopaFindings) => void;
}

const CARIES_SURFACES = ["Occlusal (O)", "Mesial (M)", "Distal (D)", "Buccal (B)", "Labial (La)", "Lingual (Li)", "Palatal (P)", "Pulp Floor", "Grossly Decayed", "Root Piece"];
const CARIES_DEPTH = ["Enamel (E)", "Dentin (D)", "Pulp (P)", "Root (R)"];
const CALCIFICATIONS = ["Coronal", "Radicular"];
const CANAL_COUNTS = ["1", "2", "3", "4", "5", "6", "7"];
const CANAL_LUMEN = ["Normal", "Widened", "Obliterated", "Not Visible"];
const CANAL_CURVES = ["Straight Canal", "Canal Dilaceration"];
const ROOT_ANATOMY = ["Straight Root", "Root Dilaceration", "Radix Entomolaris", "Radix Paramolaris", "Molarised Premolar"];
const APICAL_CLOSURE = ["Complete", "Incomplete (Blunderbuss)"];
const PROXIMITY_LIST = ["Safe Distance", "Near IANB", "Near Mental Nerve", "Near Maxillary Sinus"];
const LAMINA_DURA = ["Intact", "Widened", "Lost"];
const PERIAPICAL_LIST = [
  "Apical Periodontitis",
  "Periapical Abscess",
  "Periapical Cyst",
  "J-shaped Radiolucency",
  "Vertical Root Fracture",
  "Horizontal Root Fracture",
  "Internal Resorption",
  "External Resorption",
  "Condensing Osteitis"
];
const PRIOR_TREATMENT = ["Restoration", "Crown", "Bridge", "RCT Treated", "Non-RCT Treated"];
const PRIOR_QUALITY = ["None", "Adequate", "Inadequate"];

export function IopaInterpretationWidget({ initialFindings, onChange }: IopaWidgetProps) {
  const [cariesSurfaces, setCariesSurfaces] = useState<string[]>(initialFindings?.cariesSurfaces || []);
  const [cariesDepth, setCariesDepth] = useState<string[]>(initialFindings?.cariesDepth || []);
  const [calcifications, setCalcifications] = useState<string[]>(initialFindings?.calcifications || []);
  const [canalCount, setCanalCount] = useState<string>(initialFindings?.canalCount || "");
  const [canalLumen, setCanalLumen] = useState<string>(initialFindings?.canalLumen || "Normal");
  const [canalCurvature, setCanalCurvature] = useState<string[]>(initialFindings?.canalCurvature || []);
  const [rootAnatomy, setRootAnatomy] = useState<string[]>(initialFindings?.rootAnatomy || []);
  const [apicalClosure, setApicalClosure] = useState<string>(initialFindings?.apicalClosure || "Complete");
  const [proximity, setProximity] = useState<string[]>(initialFindings?.proximity || ["Safe Distance"]);
  const [laminaDura, setLaminaDura] = useState<string>(initialFindings?.laminaDura || "Intact");
  const [periapical, setPeriapical] = useState<string[]>(initialFindings?.periapicalPathology || []);
  const [priorTreatment, setPriorTreatment] = useState<string[]>(initialFindings?.priorTreatment || []);
  const [treatmentQuality, setTreatmentQuality] = useState<string>(initialFindings?.treatmentQuality || "None");
  const [hasSecondaryCaries, setHasSecondaryCaries] = useState<boolean>(initialFindings?.hasSecondaryCaries || false);
  const [notes, setNotes] = useState<string>(initialFindings?.notes || "");

  const [customTagInput, setCustomTagInput] = useState("");
  const [allPathologies, setAllPathologies] = useState<string[]>(PERIAPICAL_LIST);

  const emit = (updates: Partial<CompleteIopaFindings> = {}) => {
    onChange({
      cariesSurfaces,
      cariesDepth,
      calcifications,
      canalCount,
      canalLumen,
      canalCurvature,
      rootAnatomy,
      apicalClosure,
      proximity,
      laminaDura,
      periapicalPathology: periapical,
      priorTreatment,
      treatmentQuality,
      hasSecondaryCaries,
      notes,
      ...updates,
    });
  };

  const toggleArrayItem = (list: string[], item: string, setter: (val: string[]) => void, key: keyof CompleteIopaFindings) => {
    const updated = list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
    setter(updated);
    emit({ [key]: updated });
  };

  return (
    <div className="rounded-2xl border border-blue-200 bg-white p-3 space-y-2.5 text-xs font-sans shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
        <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-blue-600" />
          Rapid Chairside IOPA Interpretation Panel
        </span>
        <span className="text-[10px] text-slate-500 font-mono">1-Click Selection Matrix</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {/* BLOCK 1: CARIES & CROWN STATUS */}
        <div className="p-2 rounded-xl bg-slate-50/80 border border-slate-200 space-y-1.5">
          <div className="flex justify-between items-center">
            <span className="font-extrabold text-[10px] uppercase tracking-wider text-slate-700">1. Caries & Coronal Status</span>
            <span className="text-[9px] text-slate-400 font-semibold">Surface & Depth</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {CARIES_SURFACES.map((surf) => {
              const active = cariesSurfaces.includes(surf);
              return (
                <button
                  key={surf}
                  type="button"
                  onClick={() => toggleArrayItem(cariesSurfaces, surf, setCariesSurfaces, "cariesSurfaces")}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition border cursor-pointer ${
                    active ? "bg-blue-600 text-white border-blue-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {surf}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1 pt-1 border-t border-slate-200">
            <span className="text-[9px] font-bold text-slate-500 mr-1">Depth:</span>
            {CARIES_DEPTH.map((depth) => {
              const active = cariesDepth.includes(depth);
              return (
                <button
                  key={depth}
                  type="button"
                  onClick={() => toggleArrayItem(cariesDepth, depth, setCariesDepth, "cariesDepth")}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition border cursor-pointer ${
                    active ? "bg-rose-600 text-white border-rose-700" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {depth}
                </button>
              );
            })}
          </div>
        </div>

        {/* BLOCK 2: PULP CHAMBER & CANALS */}
        <div className="p-2 rounded-xl bg-slate-50/80 border border-slate-200 space-y-1.5">
          <span className="font-extrabold text-[10px] uppercase tracking-wider text-slate-700 block">2. Pulp Chamber & Canal Anatomy</span>
          <div className="flex items-center gap-1">
            <span className="text-[9px] font-bold text-slate-500">Canals:</span>
            {CANAL_COUNTS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  const val = canalCount === c ? "" : c;
                  setCanalCount(val);
                  emit({ canalCount: val });
                }}
                className={`size-5 rounded flex items-center justify-center text-[10px] font-mono font-bold border cursor-pointer ${
                  canalCount === c ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {c}
              </button>
            ))}
            <span className="text-[9px] font-bold text-slate-500 ml-2">Calcification:</span>
            {CALCIFICATIONS.map((calc) => {
              const active = calcifications.includes(calc);
              return (
                <button
                  key={calc}
                  type="button"
                  onClick={() => toggleArrayItem(calcifications, calc, setCalcifications, "calcifications")}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                    active ? "bg-amber-600 text-white border-amber-700" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {calc}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <select
              value={canalLumen}
              onChange={(e) => {
                setCanalLumen(e.target.value);
                emit({ canalLumen: e.target.value });
              }}
              className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-800 outline-none"
            >
              {CANAL_LUMEN.map((l) => (
                <option key={l} value={l}>Lumen: {l}</option>
              ))}
            </select>

            <select
              value={apicalClosure}
              onChange={(e) => {
                setApicalClosure(e.target.value);
                emit({ apicalClosure: e.target.value });
              }}
              className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-800 outline-none"
            >
              {APICAL_CLOSURE.map((ac) => (
                <option key={ac} value={ac}>Apex: {ac}</option>
              ))}
            </select>
          </div>
        </div>

        {/* BLOCK 3: ROOT & CANAL ARCHITECTURE */}
        <div className="p-2 rounded-xl bg-slate-50/80 border border-slate-200 space-y-1.5">
          <span className="font-extrabold text-[10px] uppercase tracking-wider text-slate-700 block">3. Root Architecture & Variations</span>
          <div className="flex flex-wrap gap-1">
            {ROOT_ANATOMY.map((r) => {
              const active = rootAnatomy.includes(r);
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => toggleArrayItem(rootAnatomy, r, setRootAnatomy, "rootAnatomy")}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                    active ? "bg-purple-600 text-white border-purple-700" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        {/* BLOCK 4: SURROUNDING STRUCTURES & LAMINA DURA */}
        <div className="p-2 rounded-xl bg-slate-50/80 border border-slate-200 space-y-1.5">
          <div className="flex justify-between items-center">
            <span className="font-extrabold text-[10px] uppercase tracking-wider text-slate-700">4. Lamina Dura & Proximity</span>
            <select
              value={laminaDura}
              onChange={(e) => {
                setLaminaDura(e.target.value);
                emit({ laminaDura: e.target.value });
              }}
              className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-800 outline-none"
            >
              {LAMINA_DURA.map((ld) => (
                <option key={ld} value={ld}>Lamina Dura: {ld}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1">
            {PROXIMITY_LIST.map((prox) => {
              const active = proximity.includes(prox);
              return (
                <button
                  key={prox}
                  type="button"
                  onClick={() => toggleArrayItem(proximity, prox, setProximity, "proximity")}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                    active ? "bg-teal-600 text-white border-teal-700" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {prox}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* BLOCK 5: PERIAPICAL PATHOLOGIES (Full Width) */}
      <div className="p-2 rounded-xl bg-slate-50/80 border border-slate-200 space-y-1">
        <span className="font-extrabold text-[10px] uppercase tracking-wider text-slate-700 block">5. Periapical Pathologies & Lesions</span>
        <div className="flex flex-wrap gap-1">
          {allPathologies.map((patho) => {
            const active = periapical.includes(patho);
            return (
              <button
                key={patho}
                type="button"
                onClick={() => toggleArrayItem(periapical, patho, setPeriapical, "periapicalPathology")}
                className={`px-2 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer flex items-center gap-0.5 ${
                  active ? "bg-rose-700 text-white border-rose-800" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {active && <Check className="size-2.5" />}
                <span>{patho}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* BLOCK 6: PREVIOUS DENTAL TREATMENT */}
      <div className="p-2 rounded-xl bg-slate-50/80 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="font-extrabold text-[10px] uppercase tracking-wider text-slate-700 mr-1">6. Prior Treatment:</span>
          {PRIOR_TREATMENT.map((pt) => {
            const active = priorTreatment.includes(pt);
            return (
              <button
                key={pt}
                type="button"
                onClick={() => toggleArrayItem(priorTreatment, pt, setPriorTreatment, "priorTreatment")}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                  active ? "bg-slate-800 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {pt}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={treatmentQuality}
            onChange={(e) => {
              setTreatmentQuality(e.target.value);
              emit({ treatmentQuality: e.target.value });
            }}
            className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-800 outline-none"
          >
            {PRIOR_QUALITY.map((q) => (
              <option key={q} value={q}>Status: {q}</option>
            ))}
          </select>

          <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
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
      </div>

      {/* QUICK OBSERVATION NOTE */}
      <input
        type="text"
        placeholder="Additional specific radiographic notes (if any)..."
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value);
          emit({ notes: e.target.value });
        }}
        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] outline-none focus:border-blue-600 font-medium"
      />
    </div>
  );
}