import { useState } from "react";
import { Share2, Loader2 } from "lucide-react";
import { generateAndSharePDF } from "@/lib/pdfShare";

interface SharePDFButtonProps {
  elementId: string;
  fileName: string;
  patientMobile?: string;
  buttonText?: string;
  shareTitle?: string;
}

export function SharePDFButton({
  elementId,
  fileName,
  patientMobile,
  buttonText = "Share PDF (WhatsApp)",
  shareTitle = "Dr. Ghule Dental Care Record",
}: SharePDFButtonProps) {
  const [isSharing, setIsSharing] = useState(false);

  const handleShare = async () => {
    setIsSharing(true);
    try {
      await generateAndSharePDF(elementId, fileName, patientMobile, shareTitle);
    } catch (e) {
      console.error("PDF share failed:", e);
      window.print();
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <button
      type="button"
      disabled={isSharing}
      onClick={handleShare}
      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
    >
      {isSharing ? (
        <>
          <Loader2 className="size-3.5 animate-spin" />
          <span>Generating PDF...</span>
        </>
      ) : (
        <>
          <Share2 className="size-3.5" />
          <span>{buttonText}</span>
        </>
      )}
    </button>
  );
}