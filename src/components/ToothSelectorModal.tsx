import { useState } from "react";
import { X, Check, RotateCcw } from "lucide-react";

// Mapping FDI to Universal
const FDI_TO_UNIVERSAL: Record<number, number> = {
  // Q1 Maxillary Right
  18: 1, 17: 2, 16: 3, 15: 4, 14: 5, 13: 6, 12: 7, 11: 8,
  // Q2 Maxillary Left
  21: 9, 22: 10, 23: 11, 24: 12, 25: 13, 26: 14, 27: 15, 28: 16,
  // Q3 Mandibular Left
  38: 17, 37: 18, 36: 19, 35: 20, 34: 21, 33: 22, 32: 23, 31: 24,
  // Q4 Mandibular Right
  41: 25, 42: 26, 43: 27, 44: 28, 45: 29, 46: 30, 47: 31, 48: 32,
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
  const [notation, setNotation] = useState<"fdi" | "universal">("fdi");

  const [selectedTeeth, setSelectedTeeth] = useState<number[]>(() => {
    if (!initialValue) return [];
    return initialValue
      .split(/[,;\s]+/)
      .map((t) => parseInt(t.replace(/[^0-9]/g, ""), 10))
      .filter((n) => !isNaN(n) && n in FDI_TO_UNIVERSAL);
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

  const q1 = [18, 17, 16, 15, 14, 13, 12, 11];
  const q2 = [21, 22, 23, 24, 25, 26, 27, 28];
  const q4 = [48, 47, 46, 45, 44, 43, 42, 41];
  const q3 = [31, 32, 33, 34, 35, 36, 37, 38];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 font-sans text-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4"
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
                onClick={() => setNotation("fdi")}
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
                onClick={() => setNotation("universal")}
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

        {/* Quick Arch Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          <button
            type="button"
            onClick={() => setSelectedTeeth([...q1, ...q2])}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer"
          >
            + All Upper
          </button>
          <button
            type="button"
            onClick={() => setSelectedTeeth([...q4, ...q3])}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer"
          >
            + All Lower
          </button>
          <button
            type="button"
            onClick={() => setSelectedTeeth([13, 12, 11, 21, 22, 23])}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer"
          >
            + Upper Anterior
          </button>
          <button
            type="button"
            onClick={() => setSelectedTeeth([43, 42, 41, 31, 32, 33])}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer"
          >
            + Lower Anterior
          </button>
          <button
            type="button"
            onClick={() => setSelectedTeeth([])}
            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold text-[10px] ml-auto flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="size-3" /> Clear
          </button>
        </div>

        {/* 32 Teeth Anatomical Grid */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
          {/* Upper Maxillary Arch */}
          <div>
            <div className="flex justify-between text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
              <span>Upper Right (Q1)</span>
              <span>Upper Maxilla</span>
              <span>Upper Left (Q2)</span>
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

          {/* Lower Mandibular Arch */}
          <div>
            <div className="flex justify-between text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
              <span>Lower Right (Q4)</span>
              <span>Lower Mandible</span>
              <span>Lower Left (Q3)</span>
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