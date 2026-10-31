import React, { useState } from "react";
import { Check, Plus, Sparkles } from "lucide-react";

export interface IopaFindings {
  crownStatus: string[];
  calcifications: string[];
  rootArchitecture: string[];
  proximityToStructures: string[];
  laminaDura: string;
  periapicalLesions: string[];
  customNotes: string;
}

interface IopaWidgetProps {
  initialFindings?: Partial<IopaFindings>;
  onChange: (findings: IopaFindings) => void;
}

const DEFAULT_CROWN = ["Caries: Enamel", "Caries: Dentin", "Caries: Pulp", "Root Stumps"];
const DEFAULT_CALCIFICATIONS = ["Coronal Calcification", "Radicular Calcification"];
const DEFAULT_ARCH = ["Straight", "Dilaceration", "Apex: Complete", "Apex: Incomplete", "Radix Entomolaris", "Radix Paramolaris"];
const DEFAULT_PROXIMITY = ["Near IANB", "Near Mental Nerve", "Near Maxillary Sinus"];
const DEFAULT_PERIAPICAL = [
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

export function IopaInterpretationWidget({ initialFindings, onChange }: IopaWidgetProps) {
  const [crownStatus, setCrownStatus] = useState<string[]>(initialFindings?.crownStatus || []);
  const [calcifications, setCalcifications] = useState<string[]>(initialFindings?.calcifications || []);
  const [rootArch, setRootArch] = useState<string[]>(initialFindings?.rootArchitecture || []);
  const [proximity, setProximity] = useState<string[]>(initialFindings?.proximityToStructures || []);
  const [laminaDura, setLaminaDura] = useState<string>(initialFindings?.laminaDura || "Intact");
  const [periapical, setPeriapical] = useState<string[]>(initialFindings?.periapicalLesions || []);
  const [customNotes, setCustomNotes] = useState<string>(initialFindings?.customNotes || "");

  const [customTagInput, setCustomTagInput] = useState("");
  const [allPeriapicalTags, setAllPeriapicalTags] = useState<string[]>(DEFAULT_PERIAPICAL);

  const triggerChange = (
    c = crownStatus,
    cal = calcifications,
    arc = rootArch,
    prox = proximity,
    ld = laminaDura,
    per = periapical,
    notes = customNotes
  ) => {
    onChange({
      crownStatus: c,
      calcifications: cal,
      rootArchitecture: arc,
      proximityToStructures: prox,
      laminaDura: ld,
      periapicalLesions: per,
      customNotes: notes,
    });
  };

  const togglePill = (list: string[], item: string, setter: (val: string[]) => void) => {
    const updated = list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
    setter(updated);
    triggerChange(
      setter === setCrownStatus ? updated : crownStatus,
      setter === setCalcifications ? updated : calcifications,
      setter === setRootArch ? updated : rootArch,
      setter === setProximity ? updated : proximity,
      laminaDura,
      setter === setPeriapical ? updated : periapical,
      customNotes
    );
  };

  const addCustomTag = () => {
    if (!customTagInput.trim()) return;
    const tag = customTagInput.trim();
    if (!allPeriapicalTags.includes(tag)) {
      const updatedTags = [...allPeriapicalTags, tag];
      setAllPeriapicalTags(updatedTags);
      togglePill(periapical, tag, setPeriapical);
    }
    setCustomTagInput("");
  };

  return (
    <div className="rounded-2xl border border-blue-200 bg-white p-3.5 space-y-3 text-xs font-sans shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center gap-1.5">
          <div className="p-1 rounded-lg bg-blue-50 text-blue-600">
            <Sparkles className="size-3.5" />
          </div>
          <h4 className="font-extrabold text-slate-900 text-xs">IOPA Radiographic Interpretation Matrix</h4>
        </div>
      </div>

      {/* Grid Layout to make everything ultra-compact & fit screen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        
        {/* 1. Crown & Root Status */}
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <label className="block font-bold text-slate-700 text-[10px] uppercase tracking-wider">1. Crown / Root</label>
          <div className="flex flex-wrap gap-1">
            {DEFAULT_CROWN.map((item) => {
              const active = crownStatus.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => togglePill(crownStatus, item, setCrownStatus)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                    active ? "bg-blue-600 text-white border-blue-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {active && <Check className="size-2.5 inline mr-0.5" />}
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Calcifications */}
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <label className="block font-bold text-slate-700 text-[10px] uppercase tracking-wider">2. Calcifications</label>
          <div className="flex flex-wrap gap-1">
            {DEFAULT_CALCIFICATIONS.map((item) => {
              const active = calcifications.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => togglePill(calcifications, item, setCalcifications)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                    active ? "bg-amber-600 text-white border-amber-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {active && <Check className="size-2.5 inline mr-0.5" />}
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Root Canal Architecture */}
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <label className="block font-bold text-slate-700 text-[10px] uppercase tracking-wider">3. Canal Architecture</label>
          <div className="flex flex-wrap gap-1">
            {DEFAULT_ARCH.map((item) => {
              const active = rootArch.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => togglePill(rootArch, item, setRootArch)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                    active ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {active && <Check className="size-2.5 inline mr-0.5" />}
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Proximity & Lamina Dura */}
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="font-bold text-slate-700 text-[10px] uppercase tracking-wider">4. Proximity / Lamina Dura</label>
            <select
              value={laminaDura}
              onChange={(e) => {
                setLaminaDura(e.target.value);
                triggerChange(crownStatus, calcifications, rootArch, proximity, e.target.value, periapical, customNotes);
              }}
              className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-800 outline-none"
            >
              <option value="Intact">Lamina Dura: Intact</option>
              <option value="Widened">Lamina Dura: Widened</option>
              <option value="Lost">Lamina Dura: Lost</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {DEFAULT_PROXIMITY.map((item) => {
              const active = proximity.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => togglePill(proximity, item, setProximity)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                    active ? "bg-rose-600 text-white border-rose-700" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {active && <Check className="size-2.5 inline mr-0.5" />}
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5. Periapical Pathologies (Full Width Compact Grid) */}
      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div className="flex items-center justify-between">
          <label className="font-bold text-slate-700 text-[10px] uppercase tracking-wider">5. Periapical Pathologies & Lesions (1-Click Sync)</label>
          <span className="text-[9px] text-indigo-600 font-bold">AI Clinical Rule Sync Active</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {allPeriapicalTags.map((item) => {
            const active = periapical.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => togglePill(periapical, item, setPeriapical)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer border flex items-center gap-0.5 ${
                  active ? "bg-rose-700 text-white border-rose-800 shadow-2xs" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {active && <Check className="size-2.5" />}
                <span>{item}</span>
              </button>
            );
          })}
        </div>

        {/* Add Custom Pathology Pill */}
        <div className="flex items-center gap-1.5 pt-1">
          <input
            type="text"
            placeholder="Add custom finding pill..."
            value={customTagInput}
            onChange={(e) => setCustomTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomTag();
              }
            }}
            className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] outline-none focus:border-blue-600"
          />
          <button
            type="button"
            onClick={addCustomTag}
            className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[10px] hover:bg-slate-800 transition cursor-pointer flex items-center gap-1"
          >
            <Plus className="size-3" />
            <span>Add Pill</span>
          </button>
        </div>
      </div>

      {/* Additional Notes */}
      <div className="space-y-1">
        <label className="block font-bold text-slate-700 text-[10px] uppercase tracking-wider">Radiographic Observations Notes</label>
        <input
          type="text"
          value={customNotes}
          onChange={(e) => {
            setCustomNotes(e.target.value);
            triggerChange(crownStatus, calcifications, rootArch, proximity, laminaDura, periapical, e.target.value);
          }}
          placeholder="Additional comments on bone density, root resorption..."
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:border-blue-600 font-medium"
        />
      </div>
    </div>
  );
}