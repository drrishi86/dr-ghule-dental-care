import { useState } from "react";
import { X, Check, RotateCcw, Baby } from "lucide-react";

// Mapping FDI to Universal (Adult: 11-48, Primary: 51-85)
const FDI_TO_UNIVERSAL: Record<number, string | number> = {
  // Q1 Maxillary Right
  18: 1, 17: 2, 16: 3, 15: 4, 14: 5, 13: 6, 12: 7, 11: 8,
  // Q2 Maxillary Left
  21: 9, 22: 10, 23: 11, 24: 12, 25: 13, 26: 14, 27: 15, 28: 16,
  // Q3 Mandibular Left
  38: 17, 37: 18, 36: 19, 35: 20, 34: 21, 33: 22, 32: 23, 31: 24,
  // Q4 Mandibular Right
  41: 25, 42: 26, 43: 27, 44: 28, 45: 29, 46: 30, 47: 31, 48: 32,

  // Pediatric Primary Q5 (Upper Right: A-E)
  55: "A", 54: "B", 53: "C", 52: "D", 51: "E",
  // Pediatric Primary Q6 (Upper Left: F-J)
  61: "F", 62: "G", 63: "H", 64: "I", 65: "J",
  // Pediatric Primary Q7 (Lower Left: K-O)
  75: "K", 74: "L", 73: "M", 72: "N", 71: "O",
  // Pediatric Primary Q8 (Lower Right: P-T)
  81: "P", 82: "Q", 83: "R", 84: "S", 85: "T",
};

interface ToothSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialValue?: string;
  onSelectTeeth: (teethStr: string) => void;
}

export function ToothSelectorModal({
  isOpen,
  onClose,
  initialValue = "",
  onSelectTeeth,
}: ToothSelectorModalProps) {
  // 🛡️ UI/UX FIX: Remember notation preference across modal opens
  const [notation, setNotation] = useState<"fdi" | "universal">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("clinic_tooth_notation") as "fdi" | "universal") || "fdi";
    }
    return "fdi";
  });

  const handleNotationChange = (val: "fdi" | "universal") => {
    setNotation(val);
    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_tooth_notation", val);
    }
  };

  const [dentitionType, setDentitionType] = useState<"permanent" | "primary">(() => {
    if (!initialValue) return "permanent";
    // 🛡️ SQA DATA-LOSS FIX: Bi-directional parsing ensures Universal letters (A-T) are correctly identified as Primary teeth, preventing silent charting destruction on edit.
    const hasPrimary = initialValue.split(/[,;\s]+/).some((t) => {
      const cleanT = t.trim().toUpperCase();
      const fdiEntry = Object.entries(FDI_TO_UNIVERSAL).find(([_, univ]) => String(univ) === cleanT);
      const num = fdiEntry ? Number(fdiEntry[0]) : parseInt(cleanT.replace(/[^0-9]/g, ""), 10);
      return !isNaN(num) && num >= 51 && num <= 85;
    });
    return hasPrimary ? "primary" : "permanent";
  });

  const [selectedTeeth, setSelectedTeeth] = useState<number[]>(() => {
    if (!initialValue) return [];
    // 🌟 BUG FIX: Bi-directional parser support for Pediatric Universal Notation (A-T).
    // Prevents non-numeric stripping that destroys primary tooth letters causing silent data loss on re-edit.
    return initialValue.split(/[,;\s]+/).map((t) => {
      let cleanT = t.trim().toUpperCase();
      if (cleanT.startsWith("#")) cleanT = cleanT.substring(1);
      
      // Check if it's a Universal Letter (A-T)
      const fdiEntry = Object.entries(FDI_TO_UNIVERSAL).find(([fdi, univ]) => String(univ) === cleanT);
      if (fdiEntry) return Number(fdiEntry[0]);
      
      // Check if the number is actually a Universal Number (1-32) that maps to FDI
      const numericVal = parseInt(cleanT.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(numericVal)) {
        if (notation === "universal") {
           const fdiFromUniv = Object.entries(FDI_TO_UNIVERSAL).find(([fdi, univ]) => univ === numericVal);
           if (fdiFromUniv) return Number(fdiFromUniv[0]);
        }
        return numericVal;
      }
      return NaN;
    }).filter((n) => !isNaN(n) && n in FDI_TO_UNIVERSAL);
  });

  if (!isOpen) return null;

  const toggleTooth = (fdiNum: number) => {
    setSelectedTeeth((prev) =>
      prev.includes(fdiNum) ? prev.filter((t) => t !== fdiNum) : [...prev, fdiNum]
    );
  };

  const getDisplayNumber = (fdiNum: number) => {
    if (notation === "universal") {
      return FDI_TO_UNIVERSAL[fdiNum] ?? fdiNum;
    }
    return fdiNum;
  };

  const handleApply = () => {
    const formatted = selectedTeeth
      .sort((a, b) => a - b)
      .map((t) => getDisplayNumber(t))
      .join(", ");
    onSelectTeeth(formatted);
    onClose();
  };

  // Permanent Dentition Quadrants (11-48)
  const q1 = [18, 17, 16, 15, 14, 13, 12, 11];
  const q2 = [21, 22, 23, 24, 25, 26, 27, 28];
  const q4 = [48, 47, 46, 45, 44, 43, 42, 41];
  const q3 = [31, 32, 33, 34, 35, 36, 37, 38];

  // Primary / Deciduous Dentition Quadrants (51-85)
  const q5 = [55, 54, 53, 52, 51];
  const q6 = [61, 62, 63, 64, 65];
  const q8 = [85, 84, 83, 82, 81];
  const q7 = [71, 72, 73, 74, 75];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 font-sans text-xs"
      onClick={onClose}
    >
      <div
        // 🛡️ SQA TOUCH-HIJACK FIX: Added overscroll-contain to prevent mobile scroll-bleed and Z-index freezing
        className="w-full max-w-2xl max-h-[95vh] flex flex-col rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4 overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Interactive Dental Arch Tooth Selector
            </h3>
            <p className="text-[11px] text-slate-500">
              Click individual teeth or select quadrants to assign to the procedure.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => handleNotationChange("fdi")}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  notation === "fdi"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                FDI (11–48)
              </button>
              <button
                type="button"
                onClick={() => handleNotationChange("universal")}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  notation === "universal"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Universal (1–32)
              </button>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Dentition Selector (Adult vs Pediatric) */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-[11px] font-bold border border-slate-200">
            <button
              type="button"
              onClick={() => setDentitionType("permanent")}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                dentitionType === "permanent"
                  ? "bg-white text-blue-700 shadow-2xs font-extrabold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Permanent (11–48)
            </button>
            <button
              type="button"
              onClick={() => setDentitionType("primary")}
              className={`px-3 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                dentitionType === "primary"
                  ? "bg-white text-purple-700 shadow-2xs font-extrabold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Baby className="size-3" />
              Primary / Milk Teeth (51–85)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSelectedTeeth([])}
            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="size-3" /> Clear All
          </button>
        </div>

        {/* Anatomical Grid Rendering */}
        <div className="flex-1 overflow-y-auto min-h-0 pr-1">
        {dentitionType === "permanent" ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
            {/* Upper Maxillary Arch (18-28) */}
            <div>
              <div className="flex justify-between text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
                <span>Upper Right (Q1: 18-11)</span>
                <span className="text-slate-600 font-bold">Maxillary Arch</span>
                <span>Upper Left (Q2: 21-28)</span>
              </div>
              <div className="grid grid-cols-16 gap-1">
                {[...q1, ...q2].map((fdiNum) => {
                  const isSelected = selectedTeeth.includes(fdiNum);
                  return (
                    <button
                      key={fdiNum}
                      type="button"
                      onClick={() => toggleTooth(fdiNum)}
                      className={`h-9 rounded-xl flex items-center justify-center font-mono font-extrabold text-[11px] transition shadow-2xs border cursor-pointer ${
                        isSelected
                          ? "bg-blue-600 text-white border-blue-700 shadow-xs scale-105"
                          : "bg-white text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-blue-50/40"
                      }`}
                    >
                      {getDisplayNumber(fdiNum)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-dashed border-slate-300" />

            {/* Lower Mandibular Arch (48-38) */}
            <div>
              <div className="flex justify-between text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
                <span>Lower Right (Q4: 48-41)</span>
                <span className="text-slate-600 font-bold">Mandibular Arch</span>
                <span>Lower Left (Q3: 31-38)</span>
              </div>
              <div className="grid grid-cols-16 gap-1">
                {[...q4, ...q3].map((fdiNum) => {
                  const isSelected = selectedTeeth.includes(fdiNum);
                  return (
                    <button
                      key={fdiNum}
                      type="button"
                      onClick={() => toggleTooth(fdiNum)}
                      className={`h-9 rounded-xl flex items-center justify-center font-mono font-extrabold text-[11px] transition shadow-2xs border cursor-pointer ${
                        isSelected
                          ? "bg-blue-600 text-white border-blue-700 shadow-xs scale-105"
                          : "bg-white text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-blue-50/40"
                      }`}
                    >
                      {getDisplayNumber(fdiNum)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-purple-200 bg-purple-50/30 p-4 space-y-4">
            {/* Primary Upper Arch (55-65) */}
            <div>
              <div className="flex justify-between text-[10px] font-extrabold text-purple-700 uppercase tracking-wider mb-2">
                <span>Upper Right (Q5: 55-51)</span>
                <span className="font-bold">Primary Maxilla</span>
                <span>Upper Left (Q6: 61-65)</span>
              </div>
              <div className="grid grid-cols-10 gap-1.5 max-w-lg mx-auto">
                {[...q5, ...q6].map((fdiNum) => {
                  const isSelected = selectedTeeth.includes(fdiNum);
                  return (
                    <button
                      key={fdiNum}
                      type="button"
                      onClick={() => toggleTooth(fdiNum)}
                      className={`h-9 rounded-xl flex items-center justify-center font-mono font-extrabold text-[11px] transition shadow-2xs border cursor-pointer ${
                        isSelected
                          ? "bg-purple-600 text-white border-purple-700 shadow-xs scale-105"
                          : "bg-white text-purple-900 border-purple-200 hover:border-purple-400 hover:bg-purple-100/50"
                      }`}
                    >
                      {getDisplayNumber(fdiNum)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-dashed border-purple-200" />

            {/* Primary Lower Arch (85-75) */}
            <div>
              <div className="flex justify-between text-[10px] font-extrabold text-purple-700 uppercase tracking-wider mb-2">
                <span>Lower Right (Q8: 85-81)</span>
                <span className="font-bold">Primary Mandible</span>
                <span>Lower Left (Q7: 71-75)</span>
              </div>
              <div className="grid grid-cols-10 gap-1.5 max-w-lg mx-auto">
                {[...q8, ...q7].map((fdiNum) => {
                  const isSelected = selectedTeeth.includes(fdiNum);
                  return (
                    <button
                      key={fdiNum}
                      type="button"
                      onClick={() => toggleTooth(fdiNum)}
                      className={`h-9 rounded-xl flex items-center justify-center font-mono font-extrabold text-[11px] transition shadow-2xs border cursor-pointer ${
                        isSelected
                          ? "bg-purple-600 text-white border-purple-700 shadow-xs scale-105"
                          : "bg-white text-purple-900 border-purple-200 hover:border-purple-400 hover:bg-purple-100/50"
                      }`}
                    >
                      {getDisplayNumber(fdiNum)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        </div>

        {/* Selected Output & Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div className="font-medium text-slate-600">
            Selected:{" "}
            <span className="font-mono font-bold text-blue-700">
              {selectedTeeth.length > 0
                ? selectedTeeth
                    .sort((a, b) => a - b)
                    .map((t) => getDisplayNumber(t))
                    .join(", ")
                : "None"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Check className="size-3.5" />
              Apply Teeth
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}