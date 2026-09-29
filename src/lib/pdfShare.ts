/**
 * Universal PDF Generator & WhatsApp File Sharer
 * Generates an actual PDF file from any HTML element using html2pdf.js
 * - On Mobile: Uses Web Share API (navigator.share with files) to attach the actual .pdf in WhatsApp.
 * - On Desktop/PC: Automatically downloads the .pdf and opens WhatsApp Web with the patient's chat.
 */

export async function generateAndSharePDF(
  elementId: string,
  fileName: string,
  patientMobile?: string,
  shareTitle?: string
): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    alert("Document element not found for PDF export.");
    return;
  }

  // Ensure clean filename
  const cleanBaseName = (fileName || "Dr-Ghule-Dental-Care-Document")
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  const fullFileName = `${cleanBaseName}.pdf`;

  try {
    // Dynamic import to support client-side bundling
    const html2pdfModule = await import("html2pdf.js");
    const html2pdf = (html2pdfModule as any).default || html2pdfModule;

    const opt = {
      margin: [10, 10, 10, 10],
      filename: fullFileName,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, letterRendering: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    };

    // Generate PDF Blob directly from HTML DOM
    const pdfBlob: Blob = await html2pdf()
      .set(opt)
      .from(element)
      .output("blob");

    const pdfFile = new File([pdfBlob], fullFileName, {
      type: "application/pdf",
      lastModified: Date.now(),
    });

    // Check if device supports direct file sharing (Android & iOS mobile browsers)
    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [pdfFile] });

    if (canShareFiles) {
      await navigator.share({
        files: [pdfFile],
        title: shareTitle || "Dr. Ghule Dental Care",
        text: `Please find attached your ${shareTitle || "document"} from Dr. Ghule Dental Care & Root Canal Centre.`,
      });
      return;
    }

    // Desktop / Fallback Workflow:
    // 1. Trigger instant download of the PDF file to local PC
    const blobUrl = URL.createObjectURL(pdfBlob);
    const downloadLink = document.createElement("a");
    downloadLink.href = blobUrl;
    downloadLink.download = fullFileName;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

    // 2. Open WhatsApp Web with patient number prefilled
    let cleanMobile = (patientMobile || "").replace(/\D/g, "");
    if (cleanMobile.length === 10) {
      cleanMobile = `91${cleanMobile}`;
    }

    const noteText = `Dr. Ghule Dental Care: Your PDF document (${fullFileName}) has been generated and downloaded to your computer. Please attach and send it here.`;
    const waUrl = cleanMobile
      ? `https://web.whatsapp.com/send?phone=${cleanMobile}&text=${encodeURIComponent(noteText)}`
      : `https://web.whatsapp.com/send?text=${encodeURIComponent(noteText)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  } catch (error: any) {
    if (error.name === "AbortError") {
      // User cancelled native share sheet
      return;
    }
    console.error("PDF generation or sharing error:", error);
    alert("Unable to generate PDF directly. You can use 'Print' -> 'Save as PDF'.");
  }
}