import React from "react";

interface ModblOdontogramViewProps {
  dentitionType: "Adult" | "Deciduous" | "Mixed";
  odontogramData: Record<string, any>;
  activeTooth: number | null;
  batchSelectedTeeth: number[];
  iopaTeeth: string[];
  onSelectTooth: (toothNumber: number) => void;
  onToggleSurface: (toothNumber: number, surface: string) => void;
}

const ADULT_Q1 = [18, 17, 16, 15, 14, 13, 12, 11];
const ADULT_Q2 = [21, 22, 23, 24, 25, 26, 27, 28];
const ADULT_Q4 = [48, 47, 46, 45, 44, 43, 42, 41];
const ADULT_Q3 = [31, 32, 33, 34, 35, 36, 37, 38];

const DECIDUOUS_Q5 = [55, 54, 53, 52, 51];
const DECIDUOUS_Q6 = [61, 62, 63, 64, 65];
const DECIDUOUS_Q8 = [85, 84, 83, 82, 81];
const DECIDUOUS_Q7 = [71, 72, 73, 74, 75];

export const ModblOdontogramView: React.FC<ModblOdontogramViewProps> = ({
  dentitionType,
  odontogramData,
  activeTooth,
  batchSelectedTeeth,
  iopaTeeth,
  onSelectTooth,
  onToggleSurface,
}) => {
  const renderToothBlock = (t: number) => {
    const toothEntry = odontogramData[t.toString()];
    const isCharted = Boolean(toothEntry?.selected);
    const surfs: string[] = toothEntry?.cariousSurfaces || [];
    const isFocused = activeTooth === t;
    const isInBatch = batchSelectedTeeth.includes(t);
    const hasIopa = iopaTeeth.includes(t.toString());

    return (
      <div
        key={t}
        onClick={() => onSelectTooth(t)}
        className={`relative flex flex-col items-center p-1 rounded-xl border transition-all cursor-pointer select-none shrink-0 ${
          isFocused
            ? "border-blue-600 bg-blue-50/90 ring-2 ring-blue-500 shadow-md scale-105 z-10"
            : isInBatch
            ? "border-amber-500 bg-amber-50 ring-2 ring-amber-300"
            : isCharted && (surfs.length > 0 || toothEntry?.notes || toothEntry?.tender)
            ? "border-blue-400 bg-blue-50/50 shadow-2xs"
            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
        }`}
      >
        {hasIopa && (
          <span className="absolute -top-1 -right-1 size-3 bg-blue-600 border border-white rounded-full flex items-center justify-center text-[7px] text-white font-black">
            X
          </span>
        )}
        <span className={`font-mono text-[10px] font-black mb-0.5 ${isCharted ? "text-blue-950" : "text-slate-600"}`}>
          #{t}
        </span>

        {/* 🔲 सुबक २D MODBL क्रॉस-सेक्शन बॉक्स (सर्व १६ दात सरळ रेषेत बसण्यासाठी) */}
        <div className="relative size-10 border border-slate-400 rounded-lg overflow-hidden bg-slate-100 shadow-inner">
          {/* Buccal / Labial */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSurface(t, "Buccal/Labial");
            }}
            title="Buccal / Labial"
            className={`absolute top-0 inset-x-0 h-2.5 text-[7px] font-black flex items-center justify-center transition border-b border-slate-300 ${
              surfs.includes("Buccal/Labial") ? "bg-rose-500 text-white font-bold" : "bg-white text-slate-500 hover:bg-rose-100"
            }`}
          >
            B
          </button>

          {/* Lingual / Palatal */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSurface(t, "Lingual/Palatal");
            }}
            title="Lingual / Palatal"
            className={`absolute bottom-0 inset-x-0 h-2.5 text-[7px] font-black flex items-center justify-center transition border-t border-slate-300 ${
              surfs.includes("Lingual/Palatal") ? "bg-rose-500 text-white font-bold" : "bg-white text-slate-500 hover:bg-rose-100"
            }`}
          >
            L
          </button>

          {/* Mesial */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSurface(t, "Mesial");
            }}
            title="Mesial"
            className={`absolute left-0 top-2.5 bottom-2.5 w-2.5 text-[7px] font-black flex items-center justify-center transition border-r border-slate-300 ${
              surfs.includes("Mesial") ? "bg-rose-500 text-white font-bold" : "bg-white text-slate-500 hover:bg-rose-100"
            }`}
          >
            M
          </button>

          {/* Distal */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSurface(t, "Distal");
            }}
            title="Distal"
            className={`absolute right-0 top-2.5 bottom-2.5 w-2.5 text-[7px] font-black flex items-center justify-center transition border-l border-slate-300 ${
              surfs.includes("Distal") ? "bg-rose-500 text-white font-bold" : "bg-white text-slate-500 hover:bg-rose-100"
            }`}
          >
            D
          </button>

          {/* Occlusal */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSurface(t, "Occlusal");
            }}
            title="Occlusal"
            className={`absolute inset-2 text-[7.5px] font-black flex items-center justify-center transition rounded-xs ${
              surfs.includes("Occlusal") ? "bg-rose-600 text-white font-black" : "bg-white text-slate-800 hover:bg-rose-100"
            }`}
          >
            O
          </button>
        </div>

        {/* पृष्ठभाग संक्षिप्त टॅग */}
        <span className="text-[8px] font-mono font-black text-rose-700 min-h-[12px] mt-0.5">
          {surfs.length > 0 ? surfs.map((s) => s[0]).join("") : "—"}
        </span>
      </div>
    );
  };

  return (
    <div className="relative rounded-3xl border border-slate-200 bg-slate-50/50 p-3 sm:p-5 shadow-inner overflow-x-auto">
      <div className="absolute inset-x-4 top-1/2 h-px bg-slate-300 pointer-events-none -translate-y-1/2" />
      <div className="absolute inset-y-4 left-1/2 w-px bg-slate-300 pointer-events-none -translate-x-1/2" />

      {/* Maxillary Arch (Upper - १८ ते ११ आणि २१ ते २८) */}
      <div className="grid grid-cols-2 gap-4 pb-4 min-w-[760px]">
        {/* Upper Right (Q1 / Q5) */}
        <div className="flex flex-col items-end gap-1.5 pr-3">
          {(dentitionType === "Adult" || dentitionType === "Mixed") && (
            <div className="flex justify-end gap-1 flex-nowrap">
              {ADULT_Q1.map((t) => renderToothBlock(t))}
            </div>
          )}
          {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
            <div className="flex justify-end gap-1 flex-nowrap">
              {DECIDUOUS_Q5.map((t) => renderToothBlock(t))}
            </div>
          )}
        </div>

        {/* Upper Left (Q2 / Q6) */}
        <div className="flex flex-col items-start gap-1.5 pl-3">
          {(dentitionType === "Adult" || dentitionType === "Mixed") && (
            <div className="flex justify-start gap-1 flex-nowrap">
              {ADULT_Q2.map((t) => renderToothBlock(t))}
            </div>
          )}
          {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
            <div className="flex justify-start gap-1 flex-nowrap">
              {DECIDUOUS_Q6.map((t) => renderToothBlock(t))}
            </div>
          )}
        </div>
      </div>

      {/* Mandibular Arch (Lower - ४८ ते ४१ आणि ३१ ते ३८) */}
      <div className="grid grid-cols-2 gap-4 pt-4 min-w-[760px]">
        {/* Lower Right (Q4 / Q8) */}
        <div className="flex flex-col items-end gap-1.5 pr-3">
          {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
            <div className="flex justify-end gap-1 flex-nowrap">
              {DECIDUOUS_Q8.map((t) => renderToothBlock(t))}
            </div>
          )}
          {(dentitionType === "Adult" || dentitionType === "Mixed") && (
            <div className="flex justify-end gap-1 flex-nowrap">
              {ADULT_Q4.map((t) => renderToothBlock(t))}
            </div>
          )}
        </div>

        {/* Lower Left (Q3 / Q7) */}
        <div className="flex flex-col items-start gap-1.5 pl-3">
          {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
            <div className="flex justify-start gap-1 flex-nowrap">
              {DECIDUOUS_Q7.map((t) => renderToothBlock(t))}
            </div>
          )}
          {(dentitionType === "Adult" || dentitionType === "Mixed") && (
            <div className="flex justify-start gap-1 flex-nowrap">
              {ADULT_Q3.map((t) => renderToothBlock(t))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};