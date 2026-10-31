import React, { useState } from "react";
import { Check, Plus, X, ShieldAlert, Sparkles } from "lucide-react";

export interface IopaFindings {
  crownStatus: string[];        // Enamel (E), Dentin (D), Pulp (P), Root (R)
  calcifications: string[];     // Coronal, Radicular
  rootArchitecture: string[];   // Straight, Dilaceration, Complete/Incomplete Apex, Radix Entomolaris, Radix Paramolaris
  proximityToStructures: string[]; // IANB, Mental Nerve, Maxillary Sinus
  laminaDura: string;           // Intact / Widened / Lost
  periapicalLesions: string[];  // Apical Periodontitis, Abscess, Cyst, J-shaped, Root Fracture, Resorption, Condensing Osteitis
  customNotes: string;
}

interface IopaWidgetProps {
  initialFindings?: Partial<IopaFindings>;
  onChange: (findings: IopaFindings) => void;
}

const DEFAULT_CROWN = ["Caries in Enamel (E)", "Caries in Dentin (D)", "Caries involving Pulp (P)", "Root Stumps (R)"];
const DEFAULT_CALCIFICATIONS = ["Coronal Calcification", "Radicular Calcification"];
const DEFAULT_ARCH = ["Straight Canals", "Dilaceration Present", "Apical Closure: Complete", "Apical Closure: Incomplete", "Radix Entomolaris", "Radix Paramolaris"];
const DEFAULT_PROXIMITY = ["Close to IANB", "Close to Mental Nerve", "Close to Maxillary Sinus"];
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
  const [activeCategory, setActiveCategory] = useState<"crown" | "calc" | "arch" | "prox" | "peri">("peri");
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
    if (activeCategory === "peri" && !allPeriapicalTags.includes(tag)) {
      const updatedTags = [...allPeriapicalTags, tag];
      setAllPeriapicalTags(updatedTags);
      togglePill(periapical, tag, setPeriapical);
    }
    setCustomTagInput("");
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4 text-xs font-sans shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
            <Sparkles className="size-4" />
          </div>
          <div>
            <h4 className="font-extrabold text-slate-900 text-sm">IOPA Diagnostic Interpretation</h4>
            <p className="text-[10px] text-slate-500">1-click selectable finding pills & clinical decision sync matrix</p>
          </div>
        </div>
      </div>

      {/* 1. Crown Status */}
      <div className="space-y-1.5">
        <label className="block font-bold text-slate-700 text-[11px] uppercase tracking-wider">1. Crown & Root Status</label>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_CROWN.map((item) => {
            const active = crownStatus.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => togglePill(crownStatus, item, setCrownStatus)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                  active ? "bg-blue-600 text-white border-blue-700 shadow-2xs" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {active && <Check className="size-3 inline mr-1" />}
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Calcifications */}
      <div className="space-y-1.5">
        <label className="block font-bold text-slate-700 text-[11px] uppercase tracking-wider">2. Pulp Chamber & Canal Calcifications</label>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_CALCIFICATIONS.map((item) => {
            const active = calcifications.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => togglePill(calcifications, item, setCalcifications)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                  active ? "bg-amber-600 text-white border-amber-700 shadow-2xs" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {active && <Check className="size-3 inline mr-1" />}
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Root Canal Architecture & Anatomy */}
      <div className="space-y-1.5">
        <label className="block font-bold text-slate-700 text-[11px] uppercase tracking-wider">3. Root Canal Architecture & Variations</label>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_ARCH.map((item) => {
            const active = rootArch.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => togglePill(rootArch, item, setRootArch)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                  active ? "bg-indigo-600 text-white border-indigo-700 shadow-2xs" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {active && <Check className="size-3 inline mr-1" />}
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Proximity to Vital Structures */}
      <div className="space-y-1.5">
        <label className="block font-bold text-slate-700 text-[11px] uppercase tracking-wider">4. Proximity to Vital Anatomical Structures</label>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_PROXIMITY.map((item) => {
            const active = proximity.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  togglePill(proximity, item, setProximity);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                  active ? "bg-rose-600 text-white border-rose-700 shadow-2xs" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {active && <Check className="size-3 inline mr-1" />}
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Lamina Dura & Periapical Findings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div>
          <label className="block font-bold text-slate-700 text-[11px] uppercase tracking-wider mb-1">5. Lamina Dura Status</label>
          <select
            value={laminaDura}
            onChange={(e) => {
              setLaminaDura(e.target.value);
              triggerChange(crownStatus, calcifications, rootArch, proximity, e.target.value, periapical, customNotes);
            }}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="Intact">Intact / Normal</option>
            <option value="Widened">Widened PDL Space</option>
            <option value="Lost">Lost / Deficient</option>
          </select>
        </div>
      </div>

      {/* 6. Periapical Pathologies (Addable / Editable / Removable Pills) */}
      <div className="space-y-2 pt-1 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <label className="block font-bold text-slate-700 text-[11px] uppercase tracking-wider">6. Periapical Pathologies & Lesions (1-Click Select)</label>
          <span className="text-[10px] text-slate-400 font-medium">Syncs with Treatment Plan AI</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {allPeriapicalTags.map((item) => {
            const active = periapical.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => togglePill(periapical, item, setPeriapical)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border flex items-center gap-1 ${
                  active ? "bg-rose-700 text-white border-rose-800 shadow-xs scale-102" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {active && <Check className="size-3" />}
                <span>{item}</span>
              </button>
            );
          })}
        </div>

        {/* Add Custom Pathology Tag */}
        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            placeholder="Add custom radiological finding..."
            value={customTagInput}
            onChange={(e) => setCustomTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomTag();
              }
            }}
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-blue-600"
          />
          <button
            type="button"
            onClick={addCustomTag}
            className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition cursor-pointer flex items-center gap-1"
          >
            <Plus className="size-3.5" />
            <span>Add Pill</span>
          </button>
        </div>
      </div>

      {/* Additional Radiographic Notes */}
      <div className="space-y-1">
        <label className="block font-bold text-slate-700 text-[11px] uppercase tracking-wider">Radiographic Notes & Impressions</label>
        <textarea
          rows={2}
          value={customNotes}
          onChange={(e) => {
            setCustomNotes(e.target.value);
            triggerChange(crownStatus, calcifications, rootArch, proximity, laminaDura, periapical, e.target.value);
          }}
          placeholder="Additional comments on bone density, root resorption patterns..."
          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs outline-none focus:border-blue-600 resize-none font-medium leading-relaxed"
        />
      </div>
    </div>
  );
}