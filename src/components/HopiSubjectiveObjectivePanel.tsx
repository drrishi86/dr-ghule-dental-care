import React, { useState, useEffect } from "react";
import {
  ClipboardList,
  Plus,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Activity,
  Eye,
  Sparkles,
} from "lucide-react";

export interface EndoTestRow {
  id: string;
  tooth: string;
  cold: string;
  heat: string;
  ept: string;
  perc: string;
  palp: string;
  mob: string;
  biteStick: string;
  discolor: string;
  mb: string;
  b: string;
  db: string;
  dl: string;
  l: string;
  ml: string;
  recessn: string;
  furcation: string;
  bop: string;
}

interface HopiSOState {
  natureOfPain: string;
  quality: string[];
  onset: string[];
  location: string[];
  radiatingTo: string;
  duration: string[];
  initiatedBy: string[];
  relievedBy: string[];
  facialSwelling: string;
  lNodesSwollen: string;
  softTissuesWnl: boolean;
  softTissuesNote: string;
  intraoralSwelling: string[];
  swellingLocation: string;
  sinusTract: string;
  clinicalCrown: string[];
  testRows: EndoTestRow[];
  alveolarBone: string[];
  laminaDura: string[];
  roots: string[];
  pulpChamber: string[];
  pulpCanal: string[];
  radCrown: string[];
  sinusTractTracesTo: string;
}

const makeBlankRow = (tooth = ""): EndoTestRow => ({
  id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  tooth,
  cold: "",
  heat: "",
  ept: "",
  perc: "",
  palp: "",
  mob: "",
  biteStick: "",
  discolor: "",
  mb: "",
  b: "",
  db: "",
  dl: "",
  l: "",
  ml: "",
  recessn: "",
  furcation: "",
  bop: "",
});

const createEmptyState = (): HopiSOState => ({
  natureOfPain: "",
  quality: [],
  onset: [],
  location: [],
  radiatingTo: "",
  duration: [],
  initiatedBy: [],
  relievedBy: [],
  facialSwelling: "",
  lNodesSwollen: "",
  softTissuesWnl: false,
  softTissuesNote: "",
  intraoralSwelling: [],
  swellingLocation: "",
  sinusTract: "",
  clinicalCrown: [],
  testRows: [makeBlankRow()],
  alveolarBone: [],
  laminaDura: [],
  roots: [],
  pulpChamber: [],
  pulpCanal: [],
  radCrown: [],
  sinusTractTracesTo: "",
});

const NATURE_OPTIONS = ["None", "Mild", "Moderate", "Severe"];
const QUALITY_OPTIONS = ["Dull", "Sharp", "Throbbing", "Constant"];
const ONSET_OPTIONS = ["Stim Required", "Intermittent", "Spontaneous"];
const LOCATION_OPTIONS = ["Localized", "Diffuse", "Referred"];
const DURATION_OPTIONS = ["Seconds", "Minutes", "Hours", "Constant"];
const INITIATED_OPTIONS = [
  "Cold",
  "Heat",
  "Sweet",
  "Spontaneous",
  "Palpation",
  "Mastication",
  "Supination",
  "Keeps awake at night",
];
const RELIEVED_OPTIONS = ["Cold", "Heat", "OTC-Meds", "Narc-Meds"];

const YES_NO_OPTIONS = ["Yes", "No"];
const SWELLING_OPTIONS = ["Yes", "No", "Mild", "Moderate", "Severe"];
const SINUS_TRACT_OPTIONS = ["Yes", "No", "Closed"];
const CLINICAL_CROWN_OPTIONS = ["Restn", "Caries", "Exposure", "Fracture"];

const RAD_ALVEOLAR_BONE = [
  "WNL",
  "Apical lucency",
  "Lateral lucency",
  "Ap / Lat opacity",
  "Crestal bone loss",
];
const RAD_LAMINA_DURA = ["WNL", "Obscure", "Broken", "Widened"];
const RAD_ROOTS = [
  "WNL",
  "Curvature",
  "Resorption",
  "Perforation",
  "Dilaceration",
  "Fracture",
  "Long",
  "Sinus / IAN",
];
const RAD_PULP_CHAMBER = [
  "WNL",
  "Calcification",
  "Pulp Stone",
  "Exposure",
  "Resorption",
  "Perforation",
];
const RAD_PULP_CANAL = [
  "WNL",
  "Calcification",
  "Bifurcated",
  "Resorption",
  "Prior RCT",
  "Furcation Involvement",
  "Perforation",
];
const RAD_CROWN = ["WNL", "Caries", "Restoration", "Crown", "Dens in dente"];

const TEST_COLS: { key: keyof EndoTestRow; label: string; width: string; isPerio?: boolean }[] = [
  { key: "tooth", label: "#", width: "w-12" },
  { key: "cold", label: "Cold", width: "w-14" },
  { key: "heat", label: "Heat", width: "w-14" },
  { key: "ept", label: "EPT", width: "w-14" },
  { key: "perc", label: "Perc", width: "w-14" },
  { key: "palp", label: "Palp", width: "w-14" },
  { key: "mob", label: "Mob", width: "w-14" },
  { key: "biteStick", label: "Bite Stick", width: "w-16" },
  { key: "discolor", label: "Discolor", width: "w-16" },
  { key: "mb", label: "MB", width: "w-11", isPerio: true },
  { key: "b", label: "B", width: "w-11", isPerio: true },
  { key: "db", label: "DB", width: "w-11", isPerio: true },
  { key: "dl", label: "DL", width: "w-11", isPerio: true },
  { key: "l", label: "L", width: "w-11", isPerio: true },
  { key: "ml", label: "ML", width: "w-11", isPerio: true },
  { key: "recessn", label: "Recessn", width: "w-16", isPerio: true },
  { key: "furcation", label: "Furcation", width: "w-16", isPerio: true },
  { key: "bop", label: "Bleed-Probing", width: "w-20", isPerio: true },
];

function stripStructuredLines(text: string): string {
  return (text || "")
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      return !t.startsWith("S (Subjective):") && !t.startsWith("O (Objective):");
    })
    .join("\n")
    .trim();
}

function serializeHopiSO(state: HopiSOState): { sLine: string; oLine: string } {
  const sParts: string[] = [];
  if (state.natureOfPain) sParts.push(`Nature of Pain: ${state.natureOfPain}`);
  if (state.quality.length) sParts.push(`Quality: ${state.quality.join(", ")}`);
  if (state.onset.length) sParts.push(`Onset: ${state.onset.join(", ")}`);
  if (state.location.length) sParts.push(`Location: ${state.location.join(", ")}`);
  if (state.radiatingTo.trim()) sParts.push(`Radiating to: ${state.radiatingTo.trim()}`);
  if (state.duration.length) sParts.push(`Duration: ${state.duration.join(", ")}`);
  if (state.initiatedBy.length) sParts.push(`Initiated by: ${state.initiatedBy.join(", ")}`);
  if (state.relievedBy.length) sParts.push(`Relieved by: ${state.relievedBy.join(", ")}`);

  const oParts: string[] = [];

  const eoParts: string[] = [];
  if (state.facialSwelling) eoParts.push(`Facial swelling: ${state.facialSwelling}`);
  if (state.lNodesSwollen) eoParts.push(`L Nodes swollen: ${state.lNodesSwollen}`);
  if (eoParts.length) oParts.push(`Extraoral [${eoParts.join("; ")}]`);

  const ioParts: string[] = [];
  if (state.softTissuesWnl || state.softTissuesNote.trim()) {
    const stText = [state.softTissuesWnl ? "WNL" : "", state.softTissuesNote.trim()]
      .filter(Boolean)
      .join(" - ");
    ioParts.push(`Soft tissues: ${stText}`);
  }
  if (state.intraoralSwelling.length) {
    ioParts.push(`Swelling: ${state.intraoralSwelling.join(", ")}`);
  }
  if (state.swellingLocation.trim()) {
    ioParts.push(`Location: ${state.swellingLocation.trim()}`);
  }
  if (state.sinusTract) ioParts.push(`Sinus tract: ${state.sinusTract}`);
  if (state.clinicalCrown.length) {
    ioParts.push(`Clinical crown: ${state.clinicalCrown.join(", ")}`);
  }
  if (ioParts.length) oParts.push(`Intraoral [${ioParts.join("; ")}]`);

  const rowStrings = state.testRows
    .map((r) => {
      const pairs: string[] = [];
      TEST_COLS.forEach((col) => {
        if (col.key === "tooth") return;
        const val = (r[col.key] || "").trim();
        if (val) pairs.push(`${col.label}=${val}`);
      });
      if (!r.tooth.trim() && pairs.length === 0) return "";
      return `#${r.tooth.trim() || "?"}: ${pairs.join(", ")}`;
    })
    .filter(Boolean);
  if (rowStrings.length) oParts.push(`Tests [${rowStrings.join(" ; ")}]`);

  const radParts: string[] = [];
  if (state.alveolarBone.length) radParts.push(`Alveolar Bone: ${state.alveolarBone.join(", ")}`);
  if (state.laminaDura.length) radParts.push(`Lamina Dura: ${state.laminaDura.join(", ")}`);
  if (state.roots.length) radParts.push(`Roots: ${state.roots.join(", ")}`);
  if (state.pulpChamber.length) radParts.push(`Pulp Chamber: ${state.pulpChamber.join(", ")}`);
  if (state.pulpCanal.length) radParts.push(`Pulp Canal: ${state.pulpCanal.join(", ")}`);
  if (state.radCrown.length) radParts.push(`Crown: ${state.radCrown.join(", ")}`);
  if (state.sinusTractTracesTo.trim()) {
    radParts.push(`Sinus Tract Traces to: ${state.sinusTractTracesTo.trim()}`);
  }
  if (radParts.length) oParts.push(`Radiographic [${radParts.join("; ")}]`);

  return {
    sLine: sParts.length ? `S (Subjective): ${sParts.join(" | ")}` : "",
    oLine: oParts.length ? `O (Objective): ${oParts.join(" | ")}` : "",
  };
}

function parseHopiSOFromText(text: string): HopiSOState {
  const state = createEmptyState();
  if (!text) return state;

  const lines = text.split("\n").map((l) => l.trim());
  const sLine = lines.find((l) => l.startsWith("S (Subjective):"));
  const oLine = lines.find((l) => l.startsWith("O (Objective):"));

  const splitCsv = (val: string) =>
    val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  if (sLine) {
    const body = sLine.replace("S (Subjective):", "").trim();
    body.split("|").forEach((part) => {
      const idx = part.indexOf(":");
      if (idx === -1) return;
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (key === "Nature of Pain") state.natureOfPain = val;
      else if (key === "Quality") state.quality = splitCsv(val);
      else if (key === "Onset") state.onset = splitCsv(val);
      else if (key === "Location") state.location = splitCsv(val);
      else if (key === "Radiating to") state.radiatingTo = val;
      else if (key === "Duration") state.duration = splitCsv(val);
      else if (key === "Initiated by") state.initiatedBy = splitCsv(val);
      else if (key === "Relieved by") state.relievedBy = splitCsv(val);
    });
  }

  if (oLine) {
    const eoMatch = oLine.match(/Extraoral \[([^\]]*)\]/);
    if (eoMatch && eoMatch[1]) {
      eoMatch[1].split(";").forEach((p) => {
        const idx = p.indexOf(":");
        if (idx === -1) return;
        const k = p.slice(0, idx).trim();
        const v = p.slice(idx + 1).trim();
        if (k === "Facial swelling") state.facialSwelling = v;
        else if (k === "L Nodes swollen") state.lNodesSwollen = v;
      });
    }

    const ioMatch = oLine.match(/Intraoral \[([^\]]*)\]/);
    if (ioMatch && ioMatch[1]) {
      ioMatch[1].split(";").forEach((p) => {
        const idx = p.indexOf(":");
        if (idx === -1) return;
        const k = p.slice(0, idx).trim();
        const v = p.slice(idx + 1).trim();
        if (k === "Soft tissues") {
          if (v === "WNL") {
            state.softTissuesWnl = true;
          } else if (v.startsWith("WNL - ")) {
            state.softTissuesWnl = true;
            state.softTissuesNote = v.replace("WNL - ", "").trim();
          } else {
            state.softTissuesNote = v;
          }
        } else if (k === "Swelling") state.intraoralSwelling = splitCsv(v);
        else if (k === "Location") state.swellingLocation = v;
        else if (k === "Sinus tract") state.sinusTract = v;
        else if (k === "Clinical crown") state.clinicalCrown = splitCsv(v);
      });
    }

    const testMatch = oLine.match(/Tests \[([^\]]*)\]/);
    if (testMatch && testMatch[1]) {
      const parsedRows: EndoTestRow[] = [];
      testMatch[1]
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((rowStr) => {
          const idx = rowStr.indexOf(":");
          const toothPart = idx !== -1 ? rowStr.slice(0, idx).replace("#", "").trim() : "";
          const fieldsPart = idx !== -1 ? rowStr.slice(idx + 1).trim() : "";
          const row = makeBlankRow(toothPart === "?" ? "" : toothPart);
          fieldsPart
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .forEach((kv) => {
              const eqIdx = kv.indexOf("=");
              if (eqIdx === -1) return;
              const lbl = kv.slice(0, eqIdx).trim();
              const val = kv.slice(eqIdx + 1).trim();
              const matchedCol = TEST_COLS.find((c) => c.label === lbl);
              if (matchedCol && matchedCol.key !== "tooth") {
                row[matchedCol.key] = val;
              }
            });
          parsedRows.push(row);
        });
      if (parsedRows.length > 0) state.testRows = parsedRows;
    }

    const radMatch = oLine.match(/Radiographic \[([^\]]*)\]/);
    if (radMatch && radMatch[1]) {
      radMatch[1].split(";").forEach((p) => {
        const idx = p.indexOf(":");
        if (idx === -1) return;
        const k = p.slice(0, idx).trim();
        const v = p.slice(idx + 1).trim();
        if (k === "Alveolar Bone") state.alveolarBone = splitCsv(v);
        else if (k === "Lamina Dura") state.laminaDura = splitCsv(v);
        else if (k === "Roots") state.roots = splitCsv(v);
        else if (k === "Pulp Chamber") state.pulpChamber = splitCsv(v);
        else if (k === "Pulp Canal") state.pulpCanal = splitCsv(v);
        else if (k === "Crown") state.radCrown = splitCsv(v);
        else if (k === "Sinus Tract Traces to") state.sinusTractTracesTo = v;
      });
    }
  }

  return state;
}

interface Props {
  value: string;
  onChange: (val: string) => void;
  chartedTeeth: number[];
  resetKey: string;
}

export function HopiSubjectiveObjectivePanel({
  value,
  onChange,
  chartedTeeth,
  resetKey,
}: Props) {
  const [soState, setSoState] = useState<HopiSOState>(() => parseHopiSOFromText(value));
  const [activeSubTab, setActiveSubTab] = useState<"subjective" | "objective" | "both">("subjective");
  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    setSoState(parseHopiSOFromText(value));
  }, [resetKey]);

  const commitState = (next: HopiSOState) => {
    setSoState(next);
    const baseText = stripStructuredLines(value);
    const { sLine, oLine } = serializeHopiSO(next);
    const merged = [baseText, sLine, oLine].filter(Boolean).join("\n");
    onChange(merged);
  };

  const toggleMulti = (
    field:
      | "quality"
      | "onset"
      | "location"
      | "duration"
      | "initiatedBy"
      | "relievedBy"
      | "clinicalCrown",
    opt: string
  ) => {
    const arr = soState[field];
    const nextArr = arr.includes(opt) ? arr.filter((x) => x !== opt) : [...arr, opt];
    commitState({ ...soState, [field]: nextArr });
  };

  const toggleRadMulti = (
    field: "alveolarBone" | "laminaDura" | "roots" | "pulpChamber" | "pulpCanal" | "radCrown",
    opt: string
  ) => {
    const arr = soState[field];
    let nextArr: string[];
    if (opt === "WNL") {
      nextArr = arr.includes("WNL") ? [] : ["WNL"];
    } else {
      const withoutWnl = arr.filter((x) => x !== "WNL");
      nextArr = withoutWnl.includes(opt)
        ? withoutWnl.filter((x) => x !== opt)
        : [...withoutWnl, opt];
    }
    commitState({ ...soState, [field]: nextArr });
  };

  const toggleSwelling = (opt: string) => {
    const arr = soState.intraoralSwelling;
    let nextArr: string[];
    if (opt === "No") {
      nextArr = arr.includes("No") ? [] : ["No"];
    } else if (opt === "Yes") {
      const withoutNo = arr.filter((x) => x !== "No");
      nextArr = withoutNo.includes("Yes")
        ? withoutNo.filter((x) => x !== "Yes")
        : ["Yes", ...withoutNo];
    } else {
      const severities = ["Mild", "Moderate", "Severe"];
      const withoutNoOrSev = arr.filter((x) => x !== "No" && !severities.includes(x));
      if (arr.includes(opt)) {
        nextArr = withoutNoOrSev;
      } else {
        const base = withoutNoOrSev.includes("Yes") ? withoutNoOrSev : ["Yes", ...withoutNoOrSev];
        nextArr = [...base, opt];
      }
    }
    commitState({ ...soState, intraoralSwelling: nextArr });
  };

  const updateRowCell = (rowId: string, key: keyof EndoTestRow, cellValue: string) => {
    const nextRows = soState.testRows.map((r) =>
      r.id === rowId ? { ...r, [key]: cellValue } : r
    );
    commitState({ ...soState, testRows: nextRows });
  };

  const handleAddRow = () => {
    commitState({ ...soState, testRows: [...soState.testRows, makeBlankRow()] });
  };

  const handleRemoveRow = (rowId: string) => {
    const remaining = soState.testRows.filter((r) => r.id !== rowId);
    commitState({
      ...soState,
      testRows: remaining.length > 0 ? remaining : [makeBlankRow()],
    });
  };

  const handleImportChartedTeeth = () => {
    if (!chartedTeeth || chartedTeeth.length === 0) {
      alert("No teeth marked in Odontogram yet. You can type tooth numbers directly in the # column.");
      return;
    }
    const existingNonEmpty = soState.testRows.filter((r) => {
      return (
        r.tooth.trim() ||
        TEST_COLS.some((c) => c.key !== "tooth" && (r[c.key] || "").trim().length > 0)
      );
    });
    const existingToothSet = new Set(existingNonEmpty.map((r) => r.tooth.trim()));
    const added = chartedTeeth
      .map(String)
      .filter((t) => !existingToothSet.has(t))
      .map((t) => makeBlankRow(t));
    const combined = [...existingNonEmpty, ...added];
    commitState({ ...soState, testRows: combined.length > 0 ? combined : [makeBlankRow()] });
  };

  const handleClearAll = () => {
    if (!confirm("Clear all Subjective & Objective HoPI selections?")) return;
    commitState(createEmptyState());
  };

  const { sLine, oLine } = serializeHopiSO(soState);
  const hasAnyData = Boolean(sLine || oLine);

  const pillBtn = (active: boolean, tone: "indigo" | "teal" | "blue" = "indigo") => {
    if (active) {
      if (tone === "teal") return "bg-teal-600 text-white border-teal-700 shadow-2xs";
      if (tone === "blue") return "bg-blue-600 text-white border-blue-700 shadow-2xs";
      return "bg-indigo-600 text-white border-indigo-700 shadow-2xs";
    }
    if (tone === "teal") return "bg-white text-teal-900 border-teal-200 hover:bg-teal-50";
    if (tone === "blue") return "bg-white text-blue-900 border-blue-200 hover:bg-blue-50";
    return "bg-white text-indigo-950 border-indigo-200 hover:bg-indigo-50";
  };

  return (
    <div className="rounded-2xl border-2 border-indigo-200 bg-white shadow-xs overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 py-3 bg-gradient-to-r from-indigo-50 via-blue-50/70 to-teal-50/60 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-xl bg-indigo-600 text-white shadow-2xs">
            <ClipboardList className="size-4" />
          </span>
          <div>
            <h3 className="font-extrabold text-xs sm:text-sm text-indigo-950 flex items-center gap-1.5">
              <span>Structured HoPI Examination — S. (Subjective) &amp; O. (Objective)</span>
              {hasAnyData && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold">
                  ✓ Synced to HoPI
                </span>
              )}
            </h3>
            <p className="text-[10.5px] text-slate-600 font-medium">
              Tap options below to auto-populate History of Present Illness (Subjective pain profile &amp; Objective findings)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex rounded-xl border border-indigo-200 bg-white p-0.5 shadow-2xs text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                setIsExpanded(true);
                setActiveSubTab("subjective");
              }}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                activeSubTab === "subjective"
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-slate-600 hover:text-indigo-900"
              }`}
            >
              S. Subjective
            </button>
            <button
              type="button"
              onClick={() => {
                setIsExpanded(true);
                setActiveSubTab("objective");
              }}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                activeSubTab === "objective"
                  ? "bg-teal-600 text-white shadow-2xs"
                  : "text-slate-600 hover:text-teal-900"
              }`}
            >
              O. Objective
            </button>
            <button
              type="button"
              onClick={() => {
                setIsExpanded(true);
                setActiveSubTab("both");
              }}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                activeSubTab === "both"
                  ? "bg-slate-800 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Both S &amp; O
            </button>
          </div>

          {hasAnyData && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 text-[10.5px] font-bold cursor-pointer"
              title="Clear all Subjective & Objective selections"
            >
              <RotateCcw className="size-3" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[10.5px] font-bold cursor-pointer"
          >
            {isExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            <span>{isExpanded ? "Hide" : "Expand"}</span>
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 space-y-5 bg-slate-50/40">
          {/* ================= S. (SUBJECTIVE) ================= */}
          {(activeSubTab === "subjective" || activeSubTab === "both") && (
            <div className="rounded-2xl border border-indigo-200 bg-white p-4 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between border-b border-indigo-100 pb-2">
                <span className="font-extrabold text-xs uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                  <Activity className="size-3.5 text-indigo-600" />
                  S. (SUBJECTIVE) — Pain Characteristics &amp; History
                </span>
                <span className="text-[10px] font-semibold text-slate-400">
                  1-Click Select / Deselect
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Nature of Pain */}
                <div className="bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                  <span className="block text-[10.5px] font-extrabold text-slate-700 uppercase">
                    Nature of Pain
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {NATURE_OPTIONS.map((opt) => {
                      const active = soState.natureOfPain === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            commitState({
                              ...soState,
                              natureOfPain: active ? "" : opt,
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${pillBtn(active, "indigo")}`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quality */}
                <div className="bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                  <span className="block text-[10.5px] font-extrabold text-slate-700 uppercase">
                    Quality
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUALITY_OPTIONS.map((opt) => {
                      const active = soState.quality.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleMulti("quality", opt)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${pillBtn(active, "indigo")}`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Onset */}
                <div className="bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                  <span className="block text-[10.5px] font-extrabold text-slate-700 uppercase">
                    Onset
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ONSET_OPTIONS.map((opt) => {
                      const active = soState.onset.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleMulti("onset", opt)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${pillBtn(active, "indigo")}`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Duration */}
                <div className="bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                  <span className="block text-[10.5px] font-extrabold text-slate-700 uppercase">
                    Duration
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DURATION_OPTIONS.map((opt) => {
                      const active = soState.duration.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleMulti("duration", opt)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${pillBtn(active, "indigo")}`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Location + Radiating to */}
                <div className="md:col-span-2 bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/80 flex flex-wrap items-center gap-2">
                  <span className="text-[10.5px] font-extrabold text-slate-700 uppercase mr-1">
                    Location:
                  </span>
                  {LOCATION_OPTIONS.map((opt) => {
                    const active = soState.location.includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleMulti("location", opt)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${pillBtn(active, "indigo")}`}
                      >
                        {active ? "✓ " : ""}
                        {opt}
                      </button>
                    );
                  })}
                  <div className="flex items-center gap-1.5 flex-1 min-w-[200px] ml-auto">
                    <span className="text-[10.5px] font-bold text-slate-600 whitespace-nowrap">
                      Radiating to:
                    </span>
                    <input
                      type="text"
                      placeholder="e.g. Ear, Temple, Jaw, Neck..."
                      value={soState.radiatingTo}
                      onChange={(e) =>
                        commitState({ ...soState, radiatingTo: e.target.value })
                      }
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Initiated by */}
                <div className="md:col-span-2 bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                  <span className="block text-[10.5px] font-extrabold text-slate-700 uppercase">
                    Initiated by
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {INITIATED_OPTIONS.map((opt) => {
                      const active = soState.initiatedBy.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleMulti("initiatedBy", opt)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${pillBtn(active, "indigo")}`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Relieved by */}
                <div className="md:col-span-2 bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                  <span className="block text-[10.5px] font-extrabold text-slate-700 uppercase">
                    Relieved by
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {RELIEVED_OPTIONS.map((opt) => {
                      const active = soState.relievedBy.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleMulti("relievedBy", opt)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${pillBtn(active, "indigo")}`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= O. (OBJECTIVE) ================= */}
          {(activeSubTab === "objective" || activeSubTab === "both") && (
            <div className="rounded-2xl border border-teal-200 bg-white p-4 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-teal-100 pb-2">
                <span className="font-extrabold text-xs uppercase tracking-wider text-teal-900 flex items-center gap-1.5">
                  <Eye className="size-3.5 text-teal-600" />
                  O. (OBJECTIVE) — Extraoral, Intraoral, Vitality/Perio &amp; Radiographic Findings
                </span>
              </div>

              {/* Extraoral & Intraoral Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Extraoral */}
                <div className="bg-teal-50/40 p-3 rounded-xl border border-teal-100 space-y-2.5">
                  <h4 className="font-extrabold text-[11px] uppercase tracking-wider text-teal-900">
                    Extraoral
                  </h4>
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-lg border border-teal-100">
                    <span className="text-[11px] font-bold text-slate-700">Facial swelling:</span>
                    <div className="flex gap-1.5">
                      {YES_NO_OPTIONS.map((opt) => {
                        const active = soState.facialSwelling === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              commitState({
                                ...soState,
                                facialSwelling: active ? "" : opt,
                              })
                            }
                            className={`px-3 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${pillBtn(active, "teal")}`}
                          >
                            {active ? "✓ " : ""}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-lg border border-teal-100">
                    <span className="text-[11px] font-bold text-slate-700">L Nodes swollen:</span>
                    <div className="flex gap-1.5">
                      {YES_NO_OPTIONS.map((opt) => {
                        const active = soState.lNodesSwollen === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              commitState({
                                ...soState,
                                lNodesSwollen: active ? "" : opt,
                              })
                            }
                            className={`px-3 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${pillBtn(active, "teal")}`}
                          >
                            {active ? "✓ " : ""}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Intraoral */}
                <div className="bg-teal-50/40 p-3 rounded-xl border border-teal-100 space-y-2">
                  <h4 className="font-extrabold text-[11px] uppercase tracking-wider text-teal-900">
                    Intraoral
                  </h4>

                  {/* Soft tissues */}
                  <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-lg border border-teal-100">
                    <span className="text-[11px] font-bold text-slate-700">Soft tissues:</span>
                    <button
                      type="button"
                      onClick={() =>
                        commitState({
                          ...soState,
                          softTissuesWnl: !soState.softTissuesWnl,
                        })
                      }
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${pillBtn(soState.softTissuesWnl, "teal")}`}
                    >
                      {soState.softTissuesWnl ? "✓ " : ""}WNL
                    </button>
                    <input
                      type="text"
                      placeholder="Other soft tissue finding..."
                      value={soState.softTissuesNote}
                      onChange={(e) =>
                        commitState({ ...soState, softTissuesNote: e.target.value })
                      }
                      className="flex-1 min-w-[130px] rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] font-medium outline-none focus:border-teal-500"
                    />
                  </div>

                  {/* Swelling */}
                  <div className="bg-white p-2 rounded-lg border border-teal-100 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-700 mr-1">Swelling:</span>
                      {SWELLING_OPTIONS.map((opt) => {
                        const active = soState.intraoralSwelling.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => toggleSwelling(opt)}
                            className={`px-2 py-0.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${pillBtn(active, "teal")}`}
                          >
                            {active ? "✓ " : ""}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10.5px] font-bold text-slate-600">Location:</span>
                      <input
                        type="text"
                        placeholder="e.g. Buccal vestibule #36..."
                        value={soState.swellingLocation}
                        onChange={(e) =>
                          commitState({ ...soState, swellingLocation: e.target.value })
                        }
                        className="flex-1 rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] font-medium outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>

                  {/* Sinus tract */}
                  <div className="flex flex-wrap items-center gap-1.5 bg-white p-2 rounded-lg border border-teal-100">
                    <span className="text-[11px] font-bold text-slate-700 mr-1">Sinus tract:</span>
                    {SINUS_TRACT_OPTIONS.map((opt) => {
                      const active = soState.sinusTract === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            commitState({
                              ...soState,
                              sinusTract: active ? "" : opt,
                            })
                          }
                          className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${pillBtn(active, "teal")}`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {/* Clinical crown */}
                  <div className="flex flex-wrap items-center gap-1.5 bg-white p-2 rounded-lg border border-teal-100">
                    <span className="text-[11px] font-bold text-slate-700 mr-1">
                      Clinical crown:
                    </span>
                    {CLINICAL_CROWN_OPTIONS.map((opt) => {
                      const active = soState.clinicalCrown.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleMulti("clinicalCrown", opt)}
                          className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${pillBtn(active, "teal")}`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Diagnostic Testing & Periodontal Exam Table */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-[11px] uppercase tracking-wider text-slate-800">
                    Tooth Vitality, Percussion &amp; Periodontal Exam Table
                  </span>
                  <div className="flex items-center gap-1.5">
                    {chartedTeeth.length > 0 && (
                      <button
                        type="button"
                        onClick={handleImportChartedTeeth}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 text-[10.5px] font-bold cursor-pointer"
                      >
                        <Sparkles className="size-3" />
                        <span>Import Charted Teeth ({chartedTeeth.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddRow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white hover:bg-teal-700 text-[10.5px] font-bold cursor-pointer shadow-2xs"
                    >
                      <Plus className="size-3" />
                      <span>Add Tooth Row</span>
                    </button>
                  </div>
                </div>

                <datalist id="endo-test-codes">
                  <option value="N" />
                  <option value="0" />
                  <option value="+" />
                  <option value="++" />
                  <option value="+++" />
                  <option value="L" />
                  <option value="D" />
                  <option value="Yes" />
                  <option value="No" />
                </datalist>

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-[10.5px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                        <th colSpan={9} className="py-1.5 px-2 text-left font-extrabold border-r border-slate-200">
                          Endodontic Testing
                        </th>
                        <th colSpan={9} className="py-1.5 px-2 text-center font-extrabold bg-teal-50/80 text-teal-900 border-r border-slate-200">
                          Periodontal Exam
                        </th>
                        <th className="w-7"></th>
                      </tr>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        {TEST_COLS.map((col) => (
                          <th
                            key={col.key}
                            className={`py-1.5 px-1 text-center font-bold border-r border-slate-200 whitespace-nowrap ${
                              col.isPerio ? "bg-teal-50/40 text-teal-900" : ""
                            }`}
                          >
                            {col.label}
                          </th>
                        ))}
                        <th className="py-1 px-1 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {soState.testRows.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          {TEST_COLS.map((col) => (
                            <td key={col.key} className="p-1 border-r border-slate-100">
                              <input
                                type="text"
                                list={col.key === "tooth" || col.isPerio ? undefined : "endo-test-codes"}
                                placeholder={col.key === "tooth" ? "36" : ""}
                                value={row[col.key]}
                                onChange={(e) => updateRowCell(row.id, col.key, e.target.value)}
                                className={`${col.width} w-full rounded border border-slate-200 bg-white px-1 py-1 text-center font-mono text-[11px] font-bold outline-none focus:border-teal-500`}
                              />
                            </td>
                          ))}
                          <td className="p-1 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(row.id)}
                              className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                              title="Remove row"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-[10.5px] text-center font-semibold text-slate-600 bg-white py-1 px-2 rounded-lg border border-slate-200">
                  (Normal: <strong>N</strong> &nbsp;·&nbsp; No Response: <strong>0</strong> &nbsp;·&nbsp; Mild: <strong>+</strong> &nbsp;·&nbsp; Moderate: <strong>++</strong> &nbsp;·&nbsp; Severe: <strong>+++</strong> &nbsp;·&nbsp; Lingered: <strong>L</strong> &nbsp;·&nbsp; Delayed: <strong>D</strong>)
                </p>
              </div>

              {/* Radiographic Findings */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/30 p-3 space-y-2">
                <h4 className="font-extrabold text-[11px] uppercase tracking-wider text-blue-950">
                  Radiographic Findings
                </h4>

                <div className="space-y-1.5">
                  {(
                    [
                      { key: "alveolarBone", label: "Alveolar Bone", options: RAD_ALVEOLAR_BONE },
                      { key: "laminaDura", label: "Lamina Dura", options: RAD_LAMINA_DURA },
                      { key: "roots", label: "Roots", options: RAD_ROOTS },
                      { key: "pulpChamber", label: "Pulp Chamber", options: RAD_PULP_CHAMBER },
                      { key: "pulpCanal", label: "Pulp Canal", options: RAD_PULP_CANAL },
                      { key: "radCrown", label: "Crown", options: RAD_CROWN },
                    ] as const
                  ).map((row) => (
                    <div
                      key={row.key}
                      className="flex flex-wrap items-center gap-1.5 bg-white p-2 rounded-lg border border-blue-100"
                    >
                      <span className="text-[11px] font-extrabold text-slate-700 w-28 shrink-0">
                        {row.label}:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {row.options.map((opt) => {
                          const active = soState[row.key].includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => toggleRadMulti(row.key, opt)}
                              className={`px-2 py-0.5 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${pillBtn(active, "blue")}`}
                            >
                              {active ? "✓ " : ""}
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-lg border border-blue-100">
                    <span className="text-[11px] font-extrabold text-slate-700 w-28 shrink-0">
                      Sinus Tract:
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">Traces to:</span>
                    <input
                      type="text"
                      placeholder="e.g. Mesial root apex of #36..."
                      value={soState.sinusTractTracesTo}
                      onChange={(e) =>
                        commitState({ ...soState, sinusTractTracesTo: e.target.value })
                      }
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
