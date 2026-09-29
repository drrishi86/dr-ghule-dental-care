import jsPDF from "jspdf";
import html2canvas from "html2canvas";

/**
 * Universal High-Reliability PDF Generator & WhatsApp File Sharer
 * Works across Android, iOS, Chrome, Safari, and Desktop PC.
 * Safe for scanned images, Base64 data URLs, and complex patient dossiers.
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

  const cleanBaseName = (fileName || "Dr-Ghule-Dental-Care-Document")
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  const fullFileName = `${cleanBaseName}.pdf`;

  try {
    // Scroll element to top before capture to avoid clipped canvas
    const originalScrollTop = element.scrollTop;
    element.scrollTop = 0;

    // Capture with optimized settings that don't hang on attached report images
    const canvas = await html2canvas(element, {
      scale: 1.5,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: "#ffffff",
      imageTimeout: 5000, // Do not hang if an image takes time
    });

    element.scrollTop = originalScrollTop;

    const imgData = canvas.toDataURL("image/jpeg", 0.9);

    // Standard A4 Portrait PDF
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 8;
    const printWidth = pageWidth - margin * 2;
    const printHeight = (canvas.height * printWidth) / canvas.width;

    if (printHeight <= pageHeight - margin * 2) {
      pdf.addImage(imgData, "JPEG", margin, margin, printWidth, printHeight);
    } else {
      let heightLeft = printHeight;
      let position = margin;

      pdf.addImage(imgData, "JPEG", margin, position, printWidth, printHeight);
      heightLeft -= (pageHeight - margin * 2);

      while (heightLeft > 0) {
        position = heightLeft - printHeight + margin;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", margin, position, printWidth, printHeight);
        heightLeft -= (pageHeight - margin * 2);
      }
    }

    const pdfBlob = pdf.output("blob");

    const pdfFile = new File([pdfBlob], fullFileName, {
      type: "application/pdf",
      lastModified: Date.now(),
    });

    // 1. Mobile Browsers (Android / iOS) -> Native Share Sheet (attaches .pdf directly to WhatsApp)
    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [pdfFile] });

    if (canShareFiles) {
      await navigator.share({
        files: [pdfFile],
        title: shareTitle || "Dr. Ghule Dental Care",
        text: `Dr. Ghule Dental Care & Root Canal Centre: Attached document for ${shareTitle || "Patient"}.`,
      });
      return;
    }

    // 2. PC / Desktop Fallback: Instant download + open WhatsApp Web
    const blobUrl = URL.createObjectURL(pdfBlob);
    const downloadLink = document.createElement("a");
    downloadLink.href = blobUrl;
    downloadLink.download = fullFileName;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

    let cleanMobile = (patientMobile || "").replace(/\D/g, "");
    if (cleanMobile.length === 10) {
      cleanMobile = `91${cleanMobile}`;
    }

    const noteText = `Dr. Ghule Dental Care: Your PDF (${fullFileName}) has been saved to your downloads. You can attach it to this chat.`;
    const waUrl = cleanMobile
      ? `https://web.whatsapp.com/send?phone=${cleanMobile}&text=${encodeURIComponent(noteText)}`
      : `https://web.whatsapp.com/send?text=${encodeURIComponent(noteText)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  } catch (error: any) {
    if (error.name === "AbortError") {
      return;
    }
    console.error("PDF generation error:", error);
    alert("Could not generate PDF directly. Please use 'Print Selected Sections' -> 'Save as PDF'.");
  }
}