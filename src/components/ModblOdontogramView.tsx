import React, { useState, useEffect } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";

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
  // 🔍 झूम स्टेट (100% कॉम्पॅक्ट वि. 125% मोठा टच-कम्फर्ट व्ह्यू)
  const [isZoomed, setIsZoomed] = useState<boolean>(false);

  // ⌨️ कीबोर्ड शॉर्टकट्स (Esc to Clear, Arrow Keys to Traverse)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // जर युझर इनपुट किंवा टेक्स्टएरियामध्ये टाईप करत असेल तर शॉर्टकट रोखणे
      const target = e.target as HTMLElement;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      if (e.key === "Escape") {
        if (activeTooth) {
          e.preventDefault();
          onSelectTooth(activeTooth); // Toggle off / Clear focus
        }
      } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        // 🛡️ PERFORMANCE FIX: Prevent Rapid-Fire UI Freeze if user holds down arrow keys
        if (e.repeat) {
          e.preventDefault();
          return;
        }
        
        if (activeTooth) {
          e.preventDefault();
          // 🌟 Unified sequence supporting Mixed Dentition keyboard traversal, preventing pediatric teeth from being skipped
          const sequence = dentitionType === "Deciduous"
            ? [...DECIDUOUS_Q5, ...DECIDUOUS_Q6, ...DECIDUOUS_Q7, ...DECIDUOUS_Q8]
            : dentitionType === "Mixed"
            ? [...ADULT_Q1, ...DECIDUOUS_Q5, ...ADULT_Q2, ...DECIDUOUS_Q6, ...ADULT_Q3, ...DECIDUOUS_Q7, ...ADULT_Q4, ...DECIDUOUS_Q8]
            : [...ADULT_Q1, ...ADULT_Q2, ...ADULT_Q3, ...ADULT_Q4];
            
          const currIdx = sequence.indexOf(activeTooth);
          if (currIdx !== -1) {
            if (e.key === "ArrowRight" && currIdx < sequence.length - 1) {
              onSelectTooth(sequence[currIdx + 1]);
            } else if (e.key === "ArrowLeft" && currIdx > 0) {
              onSelectTooth(sequence[currIdx - 1]);
            }
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTooth, onSelectTooth, dentitionType]); // 🛡️ SQA LATENT BUG FIX: Added dentitionType to prevent stale closure navigation

  const handleSurfaceClick = (t: number, surface: string, e: React.MouseEvent | React.TouchEvent) => {
    // 🛡️ UI/UX FIX: Prevent aggressive touch-hijacking on mobile where the parent container fires before the child button
    e.preventDefault();
    e.stopPropagation();
    onToggleSurface(t, surface);
  };

  const renderToothBlock = (t: number) => {
    const toothEntry = odontogramData[t.toString()];
    const isCharted = Boolean(toothEntry?.selected);
    const surfs: string[] = toothEntry?.cariousSurfaces || [];
    const isFocused = activeTooth === t;
    const isInBatch = batchSelectedTeeth.includes(t);
    const hasIopa = iopaTeeth.includes(t.toString());
    const notesLower = (toothEntry?.notes || "").toLowerCase();

    const isImplant = notesLower.includes("implant");
    const isRct = notesLower.includes("rct");
    const isCrown = notesLower.includes("crown") || notesLower.includes("cap");
    const isRestored = notesLower.includes("restoration") || notesLower.includes("fill");
    const isExtracted = notesLower.includes("extracted") || notesLower.includes("missing");
    const isImpacted = notesLower.includes("impacted");
    const isMobility = notesLower.includes("mobility");

    return (
      <div
        key={t}
        onClick={() => onSelectTooth(t)}
        className={`relative flex-1 min-w-0 ${
          isZoomed ? "max-w-[72px] min-w-[58px]" : "max-w-[56px]"
        } flex flex-col items-center py-1 px-0.5 rounded-xl border-2 transition-all cursor-pointer select-none ${
          isFocused
            ? "border-blue-600 bg-blue-50/90 ring-2 ring-blue-300 shadow-md scale-105 z-10"
            : isInBatch
            ? "border-amber-500 bg-amber-50 ring-2 ring-amber-300"
            : isImplant
            ? "border-cyan-500 bg-cyan-50/70"
            : isRct
            ? "border-emerald-500 bg-emerald-50/70"
            : isCrown
            ? "border-purple-500 bg-purple-50/70"
            : isRestored
            ? "border-blue-500 bg-blue-50/70"
            : isExtracted
            ? "border-slate-400 bg-slate-100 opacity-60"
            : isImpacted
            ? "border-amber-500 bg-amber-50/70"
            : isMobility
            ? "border-rose-500 bg-rose-50/70"
            : isCharted && (surfs.length > 0 || toothEntry?.notes || toothEntry?.tender)
            ? "border-indigo-400 bg-indigo-50/50"
            : "border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50"
        }`}
      >
        {hasIopa && (
          <span className="absolute -top-1 -right-1 size-3.5 bg-blue-600 border border-white rounded-full flex items-center justify-center text-[7px] text-white font-black z-10">
            X
          </span>
        )}
        <span className={`font-mono ${isZoomed ? "text-xs mb-1" : "text-[10px] mb-0.5"} font-black ${isCharted ? "text-blue-950 font-extrabold" : "text-slate-600"}`}>
          #{t}
        </span>

        {/* 🔲 MODBL बॉक्स (झूम स्थितीत मोठा होऊन क्लिकिंग सोपे करतो) */}
        <div
          className={`relative w-full aspect-square ${
            isZoomed ? "max-w-[58px] border-2" : "max-w-[46px] border"
          } border-slate-400 rounded-lg overflow-hidden bg-slate-100 shadow-inner`}
        >
          {/* Buccal / Labial */}
          <button
            type="button"
            onClick={(e) => handleSurfaceClick(t, "Buccal/Labial", e)}
            onTouchEnd={(e) => handleSurfaceClick(t, "Buccal/Labial", e)}
            title="Buccal / Labial"
            className={`absolute top-0 inset-x-0 ${
              isZoomed ? "h-3.5 text-[8.5px]" : "h-3 text-[7.5px]"
            } font-black flex items-center justify-center transition border-b border-slate-300 cursor-pointer ${
              surfs.includes("Buccal/Labial") ? "bg-rose-500 text-white font-bold" : "bg-white text-slate-600 hover:bg-rose-100"
            }`}
          >
            B
          </button>

          {/* Lingual / Palatal */}
          <button
            type="button"
            onClick={(e) => handleSurfaceClick(t, "Lingual/Palatal", e)}
            onTouchEnd={(e) => handleSurfaceClick(t, "Lingual/Palatal", e)}
            title="Lingual / Palatal"
            className={`absolute bottom-0 inset-x-0 ${
              isZoomed ? "h-3.5 text-[8.5px]" : "h-3 text-[7.5px]"
            } font-black flex items-center justify-center transition border-t border-slate-300 cursor-pointer ${
              surfs.includes("Lingual/Palatal") ? "bg-rose-500 text-white font-bold" : "bg-white text-slate-600 hover:bg-rose-100"
            }`}
          >
            L
          </button>

          {/* Mesial */}
          <button
            type="button"
            onClick={(e) => handleSurfaceClick(t, "Mesial", e)}
            onTouchEnd={(e) => handleSurfaceClick(t, "Mesial", e)}
            title="Mesial"
            className={`absolute left-0 ${
              isZoomed ? "top-3.5 bottom-3.5 w-3.5 text-[8.5px]" : "top-3 bottom-3 w-3 text-[7.5px]"
            } font-black flex items-center justify-center transition border-r border-slate-300 cursor-pointer ${
              surfs.includes("Mesial") ? "bg-rose-500 text-white font-bold" : "bg-white text-slate-600 hover:bg-rose-100"
            }`}
          >
            M
          </button>

          {/* Distal */}
          <button
            type="button"
            onClick={(e) => handleSurfaceClick(t, "Distal", e)}
            onTouchEnd={(e) => handleSurfaceClick(t, "Distal", e)}
            title="Distal"
            className={`absolute right-0 ${
              isZoomed ? "top-3.5 bottom-3.5 w-3.5 text-[8.5px]" : "top-3 bottom-3 w-3 text-[7.5px]"
            } font-black flex items-center justify-center transition border-l border-slate-300 cursor-pointer ${
              surfs.includes("Distal") ? "bg-rose-500 text-white font-bold" : "bg-white text-slate-600 hover:bg-rose-100"
            }`}
          >
            D
          </button>

          {/* Occlusal / Incisal */}
          <button
            type="button"
            onClick={(e) => handleSurfaceClick(t, "Occlusal", e)}
            onTouchEnd={(e) => handleSurfaceClick(t, "Occlusal", e)}
            title="Occlusal / Incisal"
            className={`absolute ${
              isZoomed ? "inset-3.5 text-[10px]" : "inset-2.5 text-[8.5px]"
            } font-black flex items-center justify-center transition rounded-xs cursor-pointer ${
              surfs.includes("Occlusal") ? "bg-rose-600 text-white font-black shadow-2xs" : "bg-white text-slate-900 hover:bg-rose-100"
            }`}
          >
            O
          </button>
        </div>

        {/* पृष्ठभाग संक्षिप्त टॅग */}
        <span className={`${isZoomed ? "text-[9.5px] min-h-[14px]" : "text-[8.5px] min-h-[12px]"} font-mono font-black text-rose-700 mt-0.5`}>
          {surfs.length > 0 ? surfs.map((s) => s[0]).join("") : "—"}
        </span>
      </div>
    );
  };

  return (
    <div className="w-full relative rounded-3xl border border-slate-200 bg-slate-50/50 p-2 sm:p-3 shadow-inner">
      {/* 🔍 झूम आणि शॉर्टकट टूलबार पट्टी */}
      <div className="flex items-center justify-between mb-2 px-1">
        <div className="flex items-center gap-2 text-[10px] text-slate-500 font-semibold">
          <span>कीबोर्ड: <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-700 font-mono font-bold">Esc</kbd> अन-फोकस</span>
          <span>·</span>
          <span><kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-700 font-mono font-bold">←</kbd> <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-700 font-mono font-bold">→</kbd> शेजारचा दात</span>
        </div>
        
        <button
          type="button"
          onClick={() => setIsZoomed(!isZoomed)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
            isZoomed
              ? "bg-indigo-600 text-white border-indigo-700 shadow-xs scale-105"
              : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50"
          }`}
          title={isZoomed ? "स्विच करा 100% कॉम्पॅक्ट व्ह्यू" : "मोठा टच कम्फर्ट व्ह्यू (125%)"}
        >
          {isZoomed ? <ZoomOut className="size-3.5" /> : <ZoomIn className="size-3.5" />}
          <span>{isZoomed ? "Comfort 125%" : "Scale 100%"}</span>
        </button>
      </div>

      <div className={`w-full ${isZoomed ? "overflow-x-auto pb-2" : "overflow-hidden"}`}>
        <div className="relative min-w-full">
          <div className="absolute inset-x-2 top-1/2 h-px bg-slate-300 pointer-events-none -translate-y-1/2" />
          <div className="absolute inset-y-2 left-1/2 w-px bg-slate-300 pointer-events-none -translate-x-1/2" />

          {/* Maxillary Arch (Upper - १८ ते ११ आणि २१ ते २८) */}
          <div className="grid grid-cols-2 gap-2 sm:gap-4 pb-3 w-full">
            {/* Upper Right (Q1 / Q5) */}
            <div className="flex flex-col items-end gap-1 pr-1 sm:pr-2">
              {(dentitionType === "Adult" || dentitionType === "Mixed") && (
                <div className="flex justify-end gap-1 w-full">
                  {ADULT_Q1.map((t) => renderToothBlock(t))}
                </div>
              )}
              {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
                <div className="flex justify-end gap-1 w-full">
                  {DECIDUOUS_Q5.map((t) => renderToothBlock(t))}
                </div>
              )}
            </div>

            {/* Upper Left (Q2 / Q6) */}
            <div className="flex flex-col items-start gap-1 pl-1 sm:pr-2">
              {(dentitionType === "Adult" || dentitionType === "Mixed") && (
                <div className="flex justify-start gap-1 w-full">
                  {ADULT_Q2.map((t) => renderToothBlock(t))}
                </div>
              )}
              {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
                <div className="flex justify-start gap-1 w-full">
                  {DECIDUOUS_Q6.map((t) => renderToothBlock(t))}
                </div>
              )}
            </div>
          </div>

          {/* Mandibular Arch (Lower - ४८ ते ४१ आणि ३१ ते ३८) */}
          <div className="grid grid-cols-2 gap-2 sm:gap-4 pt-3 w-full">
            {/* Lower Right (Q4 / Q8) */}
            <div className="flex flex-col items-end gap-1 pr-1 sm:pr-2">
              {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
                <div className="flex justify-end gap-1 w-full">
                  {DECIDUOUS_Q8.map((t) => renderToothBlock(t))}
                </div>
              )}
              {(dentitionType === "Adult" || dentitionType === "Mixed") && (
                <div className="flex justify-end gap-1 w-full">
                  {ADULT_Q4.map((t) => renderToothBlock(t))}
                </div>
              )}
            </div>

            {/* Lower Left (Q3 / Q7) */}
            <div className="flex flex-col items-start gap-1 pl-1 sm:pr-2">
              {(dentitionType === "Deciduous" || dentitionType === "Mixed") && (
                <div className="flex justify-start gap-1 w-full">
                  {DECIDUOUS_Q7.map((t) => renderToothBlock(t))}
                </div>
              )}
              {(dentitionType === "Adult" || dentitionType === "Mixed") && (
                <div className="flex justify-start gap-1 w-full">
                  {ADULT_Q3.map((t) => renderToothBlock(t))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};