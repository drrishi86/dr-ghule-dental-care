import React, { useState } from "react";
import { Sparkles, Activity } from "lucide-react";

export interface CompleteCbctFindings {
  fovSelection: string[];
  boneDimensions: string[];
  boneDensityMisch: string;
  nerveSinusProximity: string[];
  implantPlanning3D: string[];
  endoPathologies3D: string[];
  cystsTumors3D: string[];
  cbctNotes: string;
}

interface CbctWidgetProps {
  initialFindings?: Partial<CompleteCbctFindings>;
  onChange: (compiledSummary: string, rawFindings: CompleteCbctFindings) => void;
}

const FOV_OPTIONS = ["Single Tooth (Endo FOV)", "Segmental / Quadrant", "Full Maxilla", "Full Mandible", "Dual Arch (Bimaxillary)", "Bilateral TMJ"];
const BONE_DIMENSIONS = [">10mm Vertical Height", "<8mm Reduced Height", ">6mm Wide Ridge", "<4mm Knife-edge Ridge", "Hourglass / Concave Ridge", "Lingual Undercut Present"];
const BONE_DENSITY_MISCH = ["D1 (>1250 HU Dense Cortical)", "D2 (850-1250 HU Thick Porous)", "D3 (350-850 HU Thin Porous)", "D4 (150-350 HU Fine Trabecular)"];
const NERVE_SINUS_PROXIMITY = [">2mm Safety from IAN", "<1mm Critical to IAN", "Mental Loop Anterior Ext (>3mm)", "Sinus Septum Present", "Pneumatization to Crest", "Incisive Canal Enlarged"];
const IMPLANT_PLANNING_3D = [
  "Immediate Implant Feasible", "Delayed Protocol Post-GBR", "Ridge Split Indicated",
  "Direct Sinus Floor Elevation Needed", "Indirect Sinus Elevation (Osteotome)",
  "Custom Surgical Guide Indicated", "Zygomatic / Pterygoid Feasible"
];
const ENDO_PATHOLOGIES_3D = [
  "Missed MB2 Canal", "Missed Middle Mesial (MM)", "Missed Lingual Canal",
  "Vertical Root Fracture (VRF)", "Horizontal Root Fracture", "Mid-Root Perforation",
  "Furcation Perforation", "Strip Perforation", "Separated Instrument (Apical/Mid)",
  "Under-extended Gutta-Percha (>2mm)", "Over-extended Extrusion", "Internal Resorption 3D",
  "External Invasive Resorption", "Periapical Cortical Fenestration", "Apical Resorption with Open Apex"
];
const CYSTS_TUMORS_3D = [
  "No 3D Cortical Expansion", "Buccal Cortical Plate Expansion", "Lingual Plate Perforation",
  "Unilocular Radiolucency with Well-defined Border", "Multilocular Soap-Bubble Appearance",
  "Tooth Displacement Observed", "Root Resorption of Adjacent Teeth", "Impacted Canine / Molar Proximity"
];

export function CbctInterpretationWidget({ initialFindings, onChange }: CbctWidgetProps) {
  const [fovSelection, setFovSelection] = useState<string[]>(initialFindings?.fovSelection || ["Single Tooth (Endo FOV)"]);
  const [boneDimensions, setBoneDimensions] = useState<string[]>(initialFindings?.boneDimensions || []);
  const [boneDensityMisch, setBoneDensityMisch] = useState<string>(initialFindings?.boneDensityMisch || "D2 (850-1250 HU Thick Porous)");
  const [nerveSinusProximity, setNerveSinusProximity] = useState<string[]>(initialFindings?.nerveSinusProximity || [">2mm Safety from IAN"]);
  const [implantPlanning3D, setImplantPlanning3D] = useState<string[]>(initialFindings?.implantPlanning3D || []);
  const [endoPathologies3D, setEndoPathologies3D] = useState<string[]>(initialFindings?.endoPathologies3D || []);
  const [cystsTumors3D, setCystsTumors3D] = useState<string[]>(initialFindings?.cystsTumors3D || ["No 3D Cortical Expansion"]);
  const [cbctNotes, setCbctNotes] = useState<string>(initialFindings?.cbctNotes || "");

  const emit = (updates: Partial<CompleteCbctFindings> = {}) => {
    const raw: CompleteCbctFindings = {
      fovSelection,
      boneDimensions,
      boneDensityMisch,
      nerveSinusProximity,
      implantPlanning3D,
      endoPathologies3D,
      cystsTumors3D,
      cbctNotes,
      ...updates,
    };

    const summary = [
      raw.fovSelection.length > 0 ? `FOV: ${raw.fovSelection.join(", ")}` : "",
      raw.boneDimensions.length > 0 ? `Bone Dim: ${raw.boneDimensions.join(", ")}` : "",
      raw.boneDensityMisch ? `Density: ${raw.boneDensityMisch}` : "",
      raw.nerveSinusProximity.length > 0 ? `Nerve/Sinus: ${raw.nerveSinusProximity.join(", ")}` : "",
      raw.implantPlanning3D.length > 0 ? `Implant 3D: ${raw.implantPlanning3D.join(", ")}` : "",
      raw.endoPathologies3D.length > 0 ? `Endodontic 3D: ${raw.endoPathologies3D.join(", ")}` : "",
      raw.cystsTumors3D.length > 0 ? `Cortical/Pathology: ${raw.cystsTumors3D.join(", ")}` : "",
      raw.cbctNotes ? `Notes: ${raw.cbctNotes}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    onChange(summary, raw);
  };

  const toggleItem = (list: string[], item: string, setter: (val: string[]) => void, key: keyof CompleteCbctFindings) => {
    const updated = list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
    setter(updated);
    emit({ [key]: updated });
  };

  return (
    <div className="w-full rounded-2xl border border-sky-300 bg-white p-2.5 text-[10.5px] font-sans shadow-xs space-y-1.5">
      <div className="flex items-center justify-between border-b border-sky-100 pb-1">
        <span className="font-black text-sky-950 text-xs flex items-center gap-1.5">
          <Activity className="size-3.5 text-sky-600" />
          CBCT 3D Multi-Planar Evaluation Suite (Endodontic, Bone Volume &amp; Implantology)
        </span>
        <span className="text-[10px] text-sky-800 font-bold bg-sky-50 px-2 py-0.2 rounded border border-sky-200">
          Cross-Sectional &amp; Axial Matrix
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-1.5">
        {/* 1. FOV & Density */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-sky-900 block border-b border-slate-200 pb-0.5">
            1. FOV &amp; Misch Density
          </span>
          <div className="flex flex-wrap gap-0.5">
            {FOV_OPTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(fovSelection, item, setFovSelection, "fovSelection")}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                  fovSelection.includes(item) ? "bg-sky-600 text-white border-sky-700" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="pt-1 border-t border-slate-200">
            <span className="text-[9px] font-bold text-slate-500 block mb-0.5">Density:</span>
            {BONE_DENSITY_MISCH.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setBoneDensityMisch(d);
                  emit({ boneDensityMisch: d });
                }}
                className={`w-full text-left px-1.5 py-0.5 rounded text-[8.5px] font-bold border mb-0.5 cursor-pointer truncate ${
                  boneDensityMisch === d ? "bg-sky-700 text-white border-sky-800" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Bone Dimensions */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-indigo-900 block border-b border-slate-200 pb-0.5">
            2. Ridge Dimensions (3D)
          </span>
          <div className="flex flex-wrap gap-0.5">
            {BONE_DIMENSIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(boneDimensions, item, setBoneDimensions, "boneDimensions")}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                  boneDimensions.includes(item) ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Nerve & Sinus */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-teal-900 block border-b border-slate-200 pb-0.5">
            3. Nerve &amp; Sinus Proximity
          </span>
          <div className="flex flex-wrap gap-0.5">
            {NERVE_SINUS_PROXIMITY.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(nerveSinusProximity, item, setNerveSinusProximity, "nerveSinusProximity")}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                  nerveSinusProximity.includes(item) ? "bg-teal-700 text-white border-teal-800" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Implant Planning 3D */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-emerald-900 block border-b border-slate-200 pb-0.5">
            4. Implant Protocol (3D)
          </span>
          <div className="flex flex-wrap gap-0.5">
            {IMPLANT_PLANNING_3D.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(implantPlanning3D, item, setImplantPlanning3D, "implantPlanning3D")}
                className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                  implantPlanning3D.includes(item) ? "bg-emerald-700 text-white border-emerald-800" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Endodontic Pathologies 3D */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-rose-900 block border-b border-slate-200 pb-0.5">
            5. Endodontics 3D
          </span>
          <div className="flex flex-wrap gap-0.5">
            {ENDO_PATHOLOGIES_3D.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(endoPathologies3D, item, setEndoPathologies3D, "endoPathologies3D")}
                className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                  endoPathologies3D.includes(item) ? "bg-rose-700 text-white border-rose-800" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 6. Cortical Plates, Cysts & Tumors */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-amber-900 block border-b border-slate-200 pb-0.5">
            6. Cortical &amp; Pathology
          </span>
          <div className="flex flex-wrap gap-0.5">
            {CYSTS_TUMORS_3D.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(cystsTumors3D, item, setCystsTumors3D, "cystsTumors3D")}
                className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                  cystsTumors3D.includes(item) ? "bg-amber-700 text-white border-amber-800" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      <input
        type="text"
        placeholder="Exact slice numbers, coronal/sagittal/axial measurements (e.g. #36 VRF confirmed on axial slice 42)..."
        value={cbctNotes}
        onChange={(e) => {
          setCbctNotes(e.target.value);
          emit({ cbctNotes: e.target.value });
        }}
        className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px] outline-none focus:border-sky-600"
      />
    </div>
  );
}