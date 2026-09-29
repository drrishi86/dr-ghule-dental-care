import jsPDF from "jspdf";
import html2canvas from "html2canvas";

/**
 * Universal PDF Generator & WhatsApp File Sharer
 * Works across Android, iOS, Chrome, Safari, and Desktop PC.
 * - On Mobile: Uses Web Share API (navigator.share with files) to attach the actual .pdf directly into WhatsApp.
 * - On PC: Automatically downloads the .pdf file and opens WhatsApp Web.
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
    // 1. Capture clean canvas with crossOrigin enabled and mobile scaling
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: element.scrollWidth,
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.95);

    // 2. Format to A4 Portrait PDF
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 10;
    const printWidth = pageWidth - margin * 2;
    const printHeight = (canvas.height * printWidth) / canvas.width;

    if (printHeight <= pageHeight - margin * 2) {
      pdf.addImage(imgData, "JPEG", margin, margin, printWidth, printHeight);
    } else {
      // Multi-page handling
      let heightLeft = printHeight;
      let position = margin;

      pdf.addImage(imgData, "JPEG", margin, position, printWidth, printHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - printHeight;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", margin, position, printWidth, printHeight);
        heightLeft -= pageHeight;
      }
    }

    const pdfBlob = pdf.output("blob");

    const pdfFile = new File([pdfBlob], fullFileName, {
      type: "application/pdf",
      lastModified: Date.now(),
    });

    // 3. Mobile Check: Native Share Sheet (attaches .pdf file to WhatsApp)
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

    // 4. PC Desktop Fallback: Instant download + open WhatsApp Web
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

    const noteText = `Dr. Ghule Dental Care: Your PDF (${fullFileName}) has been downloaded to your computer. Please attach and send it in this chat.`;
    const waUrl = cleanMobile
      ? `https://api.whatsapp.com/send?phone=${cleanMobile}&text=${encodeURIComponent(noteText)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(noteText)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  } catch (error: any) {
    if (error.name === "AbortError") {
      return;
    }
    console.error("PDF generation error:", error);
    alert("Could not generate PDF directly. Please use 'Print' -> 'Save as PDF'.");
  }
}