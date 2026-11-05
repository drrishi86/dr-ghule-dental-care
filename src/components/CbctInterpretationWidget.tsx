import React, { useState } from "react";
import { Sparkles, ShieldCheck } from "lucide-react";

export interface CompleteCbctFindings {
  sacClassification: string;
  ridgeMorphologySeibert: string[];
  boneDensityMisch: string;
  crestDimensions: string[];
  subAntralSinusClass: string[];
  nerveSafetyClearance: string[];
  implantSurgicalProtocol: string[];
  endoPathologies3D: string[];
  cbctNotes: string;
}

interface CbctWidgetProps {
  initialFindings?: Partial<CompleteCbctFindings>;
  onChange: (compiledSummary: string, rawFindings: CompleteCbctFindings) => void;
}

// 🌐 International Standards (ITI, ABOI/ID, ICOI, ESE)
const ITI_SAC_CLASSIFICATION = [
  "ITI: Straightforward",
  "ITI: Advanced",
  "ITI: Complex (High Risk)"
];

const SEIBERT_CAWOOD_DEFECTS = [
  "Class I: Horizontal / Width Defect (<4mm)",
  "Class II: Vertical Height Defect (<8mm)",
  "Class III: Combined Horizontal & Vertical Defect",
  "Intact Alveolar Architecture (Width ≥6mm, Height ≥10mm)",
  "Severe Knife-Edge Crest",
  "Concave / Lingual Undercut Risk"
];

const MISCH_DENSITY = [
  "D1: Dense Cortical (>1250 HU)",
  "D2: Thick Porous (850-1250 HU)",
  "D3: Thin Porous (350-850 HU)",
  "D4: Fine Trabecular (150-350 HU)"
];

const SUBANTRAL_SINUS_SA = [
  "SA-1: ≥10mm (Standard Implant)",
  "SA-2: 7-9mm (Indirect Osteotome Lift)",
  "SA-3: 4-6mm (Direct Lateral Lift + Immediate)",
  "SA-4: <4mm (Direct Lateral Lift Staged)",
  "Septum Present (Risk of Tear)",
  "Schneiderian Membrane Thickened (>2mm)"
];

const NERVE_SAFETY_ZONE = [
  "IAN Clearance ≥2mm (ITI Safe)",
  "IAN Proximity <1mm (High Neuro Risk)",
  "Mental Loop Anterior Ext (>3mm)",
  "Incisive Canal / Nasopalatine Foramen Large",
  "Adjacent Root Proximity ≥1.5mm (Safe)",
  "Inter-Implant Clearance ≥3mm Available"
];

const IMPLANT_SURGICAL_PROTOCOL = [
  "Type 1: Immediate Post-Extraction",
  "Type 2: Early Healing (4-8 Wks)",
  "Type 3: Late Healing (12-16 Wks)",
  "Type 4: Mature Bone Site",
  "GBR + Resorbable Membrane Mandatory",
  "Titanium Mesh / Non-Resorbable GBR",
  "Ridge Split / Expansion Indicated",
  "Computer Guided Static Surgical Template"
];

const ENDO_PATHOLOGY_3D = [
  "Missed MB2 Canal",
  "Missed Middle Mesial (MM)",
  "Missed Lingual Canal",
  "Vertical Root Fracture (VRF)",
  "Horizontal Root Fracture",
  "Mid-Root / Strip Perforation",
  "Furcation Perforation",
  "Separated Instrument in Canal",
  "Cortical Plate Fenestration",
  "Apical Resorption / Open Apex"
];

export function CbctInterpretationWidget({ initialFindings, onChange }: CbctWidgetProps) {
  const [sacClassification, setSacClassification] = useState<string>(initialFindings?.sacClassification || "ITI: Straightforward");
  const [ridgeMorphologySeibert, setRidgeMorphologySeibert] = useState<string[]>(initialFindings?.ridgeMorphologySeibert || []);
  const [boneDensityMisch, setBoneDensityMisch] = useState<string>(initialFindings?.boneDensityMisch || "D2: Thick Porous (850-1250 HU)");
  const [subAntralSinusClass, setSubAntralSinusClass] = useState<string[]>(initialFindings?.subAntralSinusClass || []);
  const [nerveSafetyClearance, setNerveSafetyClearance] = useState<string[]>(initialFindings?.nerveSafetyClearance || ["IAN Clearance ≥2mm (ITI Safe)"]);
  const [implantSurgicalProtocol, setImplantSurgicalProtocol] = useState<string[]>(initialFindings?.implantSurgicalProtocol || []);
  const [endoPathologies3D, setEndoPathologies3D] = useState<string[]>(initialFindings?.endoPathologies3D || []);
  const [cbctNotes, setCbctNotes] = useState<string>(initialFindings?.cbctNotes || "");

  // 🛡️ SQA REFERENTIAL STABILITY FIX: Object reference deep-compare (stringify) prevents mid-typing keystroke wipeouts
  const initialFindingsStr = JSON.stringify(initialFindings);
  React.useEffect(() => {
    if (initialFindings) {
      setSacClassification(initialFindings.sacClassification || "ITI: Straightforward");
      setRidgeMorphologySeibert(initialFindings.ridgeMorphologySeibert || []);
      setBoneDensityMisch(initialFindings.boneDensityMisch || "D2: Thick Porous (850-1250 HU)");
      setSubAntralSinusClass(initialFindings.subAntralSinusClass || []);
      setNerveSafetyClearance(initialFindings.nerveSafetyClearance || ["IAN Clearance ≥2mm (ITI Safe)"]);
      setImplantSurgicalProtocol(initialFindings.implantSurgicalProtocol || []);
      setEndoPathologies3D(initialFindings.endoPathologies3D || []);
      setCbctNotes(initialFindings.cbctNotes || "");
    }
  }, [initialFindingsStr]);

  const emit = (updates: Partial<CompleteCbctFindings> = {}) => {
    const raw: CompleteCbctFindings = {
      sacClassification,
      ridgeMorphologySeibert,
      boneDensityMisch,
      // 🛡️ SQA DATA-LOSS FIX: Preserved hidden incoming data properties (crestDimensions) to prevent destructive silent overrides during UI edits
      crestDimensions: initialFindings?.crestDimensions || [], 
      subAntralSinusClass,
      nerveSafetyClearance,
      implantSurgicalProtocol,
      endoPathologies3D,
      cbctNotes,
      ...updates,
    };

    const summary = [
      raw.sacClassification ? `SAC: ${raw.sacClassification}` : "",
      raw.boneDensityMisch ? `Density: ${raw.boneDensityMisch}` : "",
      raw.ridgeMorphologySeibert.length > 0 ? `Ridge Defect: ${raw.ridgeMorphologySeibert.join(", ")}` : "",
      raw.subAntralSinusClass.length > 0 ? `Sinus Floor: ${raw.subAntralSinusClass.join(", ")}` : "",
      raw.nerveSafetyClearance.length > 0 ? `Safety Zone: ${raw.nerveSafetyClearance.join(", ")}` : "",
      raw.implantSurgicalProtocol.length > 0 ? `Protocol: ${raw.implantSurgicalProtocol.join(", ")}` : "",
      raw.endoPathologies3D.length > 0 ? `Endo 3D: ${raw.endoPathologies3D.join(", ")}` : "",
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
          <ShieldCheck className="size-4 text-sky-600" />
          Advanced 3D CBCT Implantology &amp; Endodontic Matrix (ITI / ABOI / ICOI Standards)
        </span>
        <span className="text-[10px] text-sky-800 font-bold bg-sky-50 px-2 py-0.2 rounded border border-sky-200">
          Precision Cross-Sectional Analysis
        </span>
      </div>

      {/* 6-Column High-Density Grid (Fits seamlessly without jumping) */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-1.5">
        {/* COL 1: ITI SAC & MISCH DENSITY */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 flex flex-col justify-between">
          <div>
            <span className="font-black text-[10px] uppercase tracking-wider text-sky-950 block border-b border-slate-200 pb-0.5">
              1. ITI SAC Classification
            </span>
            <div className="space-y-0.5 pt-0.5">
              {ITI_SAC_CLASSIFICATION.map((sac) => (
                <button
                  key={sac}
                  type="button"
                  onClick={() => {
                    setSacClassification(sac);
                    emit({ sacClassification: sac });
                  }}
                  className={`w-full text-left px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer truncate ${
                    sacClassification === sac ? "bg-sky-700 text-white border-sky-800 shadow-2xs" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {sac}
                </button>
              ))}
            </div>
            <div className="pt-1 border-t border-slate-200">
              <span className="text-[9px] font-extrabold text-slate-600 block mb-0.5">Misch Bone Density:</span>
              {MISCH_DENSITY.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setBoneDensityMisch(d);
                    emit({ boneDensityMisch: d });
                  }}
                  className={`w-full text-left px-1.5 py-0.5 rounded text-[8.5px] font-bold border mb-0.5 cursor-pointer truncate ${
                    boneDensityMisch === d ? "bg-sky-800 text-white border-sky-900" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* COL 2: RIDGE DEFECT & MORPHOLOGY */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10px] uppercase tracking-wider text-indigo-900 block border-b border-slate-200 pb-0.5">
            2. Seibert / Cawood Ridge Defect
          </span>
          <div className="space-y-0.5">
            {SEIBERT_CAWOOD_DEFECTS.map((def) => (
              <button
                key={def}
                type="button"
                onClick={() => toggleItem(ridgeMorphologySeibert, def, setRidgeMorphologySeibert, "ridgeMorphologySeibert")}
                className={`w-full text-left px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer truncate ${
                  ridgeMorphologySeibert.includes(def) ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200"
                }`}
                title={def}
              >
                {def}
              </button>
            ))}
          </div>
        </div>

        {/* COL 3: SUB-ANTRAL SINUS MORPHOLOGY */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10px] uppercase tracking-wider text-teal-900 block border-b border-slate-200 pb-0.5">
            3. Maxillary Sinus Floor (SA)
          </span>
          <div className="space-y-0.5">
            {SUBANTRAL_SINUS_SA.map((sa) => (
              <button
                key={sa}
                type="button"
                onClick={() => toggleItem(subAntralSinusClass, sa, setSubAntralSinusClass, "subAntralSinusClass")}
                className={`w-full text-left px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer truncate ${
                  subAntralSinusClass.includes(sa) ? "bg-teal-700 text-white border-teal-800" : "bg-white text-slate-700 border-slate-200"
                }`}
                title={sa}
              >
                {sa}
              </button>
            ))}
          </div>
        </div>

        {/* COL 4: NERVE & ROOT SAFETY CLEARANCE */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10px] uppercase tracking-wider text-rose-900 block border-b border-slate-200 pb-0.5">
            4. Safety Clearance (IAN &amp; Roots)
          </span>
          <div className="space-y-0.5">
            {NERVE_SAFETY_ZONE.map((nz) => (
              <button
                key={nz}
                type="button"
                onClick={() => toggleItem(nerveSafetyClearance, nz, setNerveSafetyClearance, "nerveSafetyClearance")}
                className={`w-full text-left px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer truncate ${
                  nerveSafetyClearance.includes(nz) ? "bg-rose-700 text-white border-rose-800" : "bg-white text-slate-700 border-slate-200"
                }`}
                title={nz}
              >
                {nz}
              </button>
            ))}
          </div>
        </div>

        {/* COL 5: SURGICAL & GBR PROTOCOL */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10px] uppercase tracking-wider text-emerald-900 block border-b border-slate-200 pb-0.5">
            5. ITI Implant Timing &amp; GBR
          </span>
          <div className="space-y-0.5">
            {IMPLANT_SURGICAL_PROTOCOL.map((prot) => (
              <button
                key={prot}
                type="button"
                onClick={() => toggleItem(implantSurgicalProtocol, prot, setImplantSurgicalProtocol, "implantSurgicalProtocol")}
                className={`w-full text-left px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer truncate ${
                  implantSurgicalProtocol.includes(prot) ? "bg-emerald-700 text-white border-emerald-800" : "bg-white text-slate-700 border-slate-200"
                }`}
                title={prot}
              >
                {prot}
              </button>
            ))}
          </div>
        </div>

        {/* COL 6: ENDODONTIC PATHOLOGY 3D */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10px] uppercase tracking-wider text-amber-900 block border-b border-slate-200 pb-0.5">
            6. Endodontic 3D Pathology
          </span>
          <div className="space-y-0.5">
            {ENDO_PATHOLOGY_3D.map((endo) => (
              <button
                key={endo}
                type="button"
                onClick={() => toggleItem(endoPathologies3D, endo, setEndoPathologies3D, "endoPathologies3D")}
                className={`w-full text-left px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer truncate ${
                  endoPathologies3D.includes(endo) ? "bg-amber-700 text-white border-amber-800" : "bg-white text-slate-700 border-slate-200"
                }`}
                title={endo}
              >
                {endo}
              </button>
            ))}
          </div>
        </div>
      </div>

      <input
        type="text"
        placeholder="Exact CBCT slice, bone measurements (e.g., #46 Site: Height 11.4mm, Width 6.2mm, D2 Bone, 3.2mm to IAN)..."
        value={cbctNotes}
        onChange={(e) => {
          const safeVal = e.target.value.replace(/\|/g, "/");
          setCbctNotes(safeVal);
          emit({ cbctNotes: safeVal });
        }}
        className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px] outline-none focus:border-sky-600 font-medium"
      />
    </div>
  );
}