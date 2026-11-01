import React, { useState } from "react";
import { Sparkles, Layers } from "lucide-react";

export interface CompleteOpgFindings {
  generalDentition: string[];
  maxillaSinus: string[];
  mandibleAnatomy: string[];
  tmjStatus: string[];
  bonePathologies: string[];
  implantSiteAssessment: string[];
  opgNotes: string;
}

interface OpgWidgetProps {
  initialFindings?: Partial<CompleteOpgFindings>;
  onChange: (compiledSummary: string, rawFindings: CompleteOpgFindings) => void;
}

const DENTITION_OPTIONS = ["Full Complement", "Partial Edentulous", "Complete Edentulous", "Generalized Attrition", "Impacted 3rd Molars", "Supernumerary Teeth"];
const MAXILLA_SINUS = ["Sinus Clear Bilateral", "Mucosal Thickening", "Sinus Polyp/Pseudocyst", "Pneumatized Sinus", "Oro-Antral Fistula", "Alveolar Ridge Deficient"];
const MANDIBLE_ANATOMY = ["Normal Canal Course", "Low IAN Canal", "Mental Foramen Visible", "Bifid Mandibular Canal", "Stafne Bone Defect", "Basal Bone Intact"];
const TMJ_OPTIONS = ["Condyles Normal & Smooth", "Flattening of Condyle", "Osteophytes / Degenerative", "Erosion / Sclerosis", "Reduced Joint Space", "Hypermobility / Subluxation"];
const BONE_PATHOLOGIES = [
  "No Gross Pathology", "Radicular Cyst", "Dentigerous Cyst", "Keratocyst (KCOT)",
  "Ameloblastoma", "Odontoma (Complex/Compound)", "Mandibular Fracture", "Condylar Fracture",
  "Generalized Horizontal Bone Loss", "Vertical Angular Bone Defects", "Periapical Sclerosing Osteitis"
];
const IMPLANT_ASSESSMENT = [
  "Adequate Vertical Height", "Severe Vertical Resorption", "Direct Sinus Lift Indicated",
  "Indirect Sinus Lift Indicated", "Safe Distance from IAN (>2mm)", "Knife-edge Ridge (GBR Needed)",
  "Full Arch All-on-4 / 6 Candidate", "Bicortical Anchorage Available"
];

export function OpgInterpretationWidget({ initialFindings, onChange }: OpgWidgetProps) {
  const [generalDentition, setGeneralDentition] = useState<string[]>(initialFindings?.generalDentition || ["Full Complement"]);
  const [maxillaSinus, setMaxillaSinus] = useState<string[]>(initialFindings?.maxillaSinus || ["Sinus Clear Bilateral"]);
  const [mandibleAnatomy, setMandibleAnatomy] = useState<string[]>(initialFindings?.mandibleAnatomy || ["Normal Canal Course"]);
  const [tmjStatus, setTmjStatus] = useState<string[]>(initialFindings?.tmjStatus || ["Condyles Normal & Smooth"]);
  const [bonePathologies, setBonePathologies] = useState<string[]>(initialFindings?.bonePathologies || ["No Gross Pathology"]);
  const [implantSiteAssessment, setImplantSiteAssessment] = useState<string[]>(initialFindings?.implantSiteAssessment || []);
  const [opgNotes, setOpgNotes] = useState<string>(initialFindings?.opgNotes || "");

  // 🛡️ SQA REFERENTIAL STABILITY FIX: Object reference deep-compare (stringify) prevents mid-typing keystroke wipeouts
  const initialFindingsStr = JSON.stringify(initialFindings);
  React.useEffect(() => {
    if (initialFindings) {
      setGeneralDentition(initialFindings.generalDentition || ["Full Complement"]);
      setMaxillaSinus(initialFindings.maxillaSinus || ["Sinus Clear Bilateral"]);
      setMandibleAnatomy(initialFindings.mandibleAnatomy || ["Normal Canal Course"]);
      setTmjStatus(initialFindings.tmjStatus || ["Condyles Normal & Smooth"]);
      setBonePathologies(initialFindings.bonePathologies || ["No Gross Pathology"]);
      setImplantSiteAssessment(initialFindings.implantSiteAssessment || []);
      setOpgNotes(initialFindings.opgNotes || "");
    }
  }, [initialFindingsStr]);

  const emit = (updates: Partial<CompleteOpgFindings> = {}) => {
    const raw: CompleteOpgFindings = {
      generalDentition,
      maxillaSinus,
      mandibleAnatomy,
      tmjStatus,
      bonePathologies,
      implantSiteAssessment,
      opgNotes,
      ...updates,
    };

    const summary = [
      raw.generalDentition.length > 0 ? `Dentition: ${raw.generalDentition.join(", ")}` : "",
      raw.maxillaSinus.length > 0 ? `Maxilla/Sinus: ${raw.maxillaSinus.join(", ")}` : "",
      raw.mandibleAnatomy.length > 0 ? `Mandible/IAN: ${raw.mandibleAnatomy.join(", ")}` : "",
      raw.tmjStatus.length > 0 ? `TMJ: ${raw.tmjStatus.join(", ")}` : "",
      raw.bonePathologies.length > 0 ? `Pathology/Bone: ${raw.bonePathologies.join(", ")}` : "",
      raw.implantSiteAssessment.length > 0 ? `Implant Site: ${raw.implantSiteAssessment.join(", ")}` : "",
      raw.opgNotes ? `Notes: ${raw.opgNotes}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    onChange(summary, raw);
  };

  const toggleItem = (list: string[], item: string, setter: (val: string[]) => void, key: keyof CompleteOpgFindings) => {
    const updated = list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
    setter(updated);
    emit({ [key]: updated });
  };

  return (
    <div className="w-full rounded-2xl border border-indigo-200 bg-white p-2.5 text-[10.5px] font-sans shadow-xs space-y-1.5">
      <div className="flex items-center justify-between border-b border-indigo-100 pb-1">
        <span className="font-black text-indigo-950 text-xs flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-indigo-600" />
          OPG Panoramic Radiographic Evaluation Suite (General Anatomy, Bone Pathology &amp; Implantology)
        </span>
        <span className="text-[10px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.2 rounded border border-indigo-100">
          1-Click Rapid Pills
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-1.5">
        {/* 1. Dentition */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-indigo-900 block border-b border-slate-200 pb-0.5">
            1. Dentition Status
          </span>
          <div className="flex flex-wrap gap-0.5">
            {DENTITION_OPTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(generalDentition, item, setGeneralDentition, "generalDentition")}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                  generalDentition.includes(item) ? "bg-indigo-600 text-white border-indigo-700" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Maxilla & Sinus */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-sky-900 block border-b border-slate-200 pb-0.5">
            2. Maxilla &amp; Sinus
          </span>
          <div className="flex flex-wrap gap-0.5">
            {MAXILLA_SINUS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(maxillaSinus, item, setMaxillaSinus, "maxillaSinus")}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                  maxillaSinus.includes(item) ? "bg-sky-600 text-white border-sky-700" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Mandible & Canal */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-blue-900 block border-b border-slate-200 pb-0.5">
            3. Mandible &amp; IAN
          </span>
          <div className="flex flex-wrap gap-0.5">
            {MANDIBLE_ANATOMY.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(mandibleAnatomy, item, setMandibleAnatomy, "mandibleAnatomy")}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                  mandibleAnatomy.includes(item) ? "bg-blue-600 text-white border-blue-700" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 4. TMJ */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-purple-900 block border-b border-slate-200 pb-0.5">
            4. TMJ &amp; Condyle
          </span>
          <div className="flex flex-wrap gap-0.5">
            {TMJ_OPTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(tmjStatus, item, setTmjStatus, "tmjStatus")}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                  tmjStatus.includes(item) ? "bg-purple-600 text-white border-purple-700" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 5. General Bone Pathology */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-rose-900 block border-b border-slate-200 pb-0.5">
            5. Bone Pathologies
          </span>
          <div className="flex flex-wrap gap-0.5">
            {BONE_PATHOLOGIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(bonePathologies, item, setBonePathologies, "bonePathologies")}
                className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                  bonePathologies.includes(item) ? "bg-rose-700 text-white border-rose-800" : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* 6. Implant Site Assessment */}
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="font-black text-[10.5px] uppercase tracking-wider text-emerald-900 block border-b border-slate-200 pb-0.5">
            6. Implant Evaluation
          </span>
          <div className="flex flex-wrap gap-0.5">
            {IMPLANT_ASSESSMENT.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(implantSiteAssessment, item, setImplantSiteAssessment, "implantSiteAssessment")}
                className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold border cursor-pointer ${
                  implantSiteAssessment.includes(item) ? "bg-emerald-700 text-white border-emerald-800" : "bg-white text-slate-700 border-slate-200"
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
        placeholder="Additional OPG observations, radiolucency measurements, or surgical considerations..."
        value={opgNotes}
        onChange={(e) => {
          setOpgNotes(e.target.value);
          emit({ opgNotes: e.target.value });
        }}
        className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px] outline-none focus:border-indigo-600"
      />
    </div>
  );
}