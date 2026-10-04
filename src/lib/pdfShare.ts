import jsPDF from "jspdf";
import html2canvas from "html2canvas";

/**
 * Universal High-Reliability PDF Generator & Direct WhatsApp Dispatcher
 * Uses an isolated off-screen render clone to avoid modal scroll/overflow freezes.
 */
export async function generateAndSharePDF(
  elementId: string,
  fileName: string,
  patientMobile?: string,
  shareTitle?: string
): Promise<void> {
  const original = document.getElementById(elementId);
  if (!original) {
    alert("Document element not found for PDF export.");
    return;
  }

  const cleanBaseName = (fileName || "Dr-Ghule-Dental-Care-Document")
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  const fullFileName = `${cleanBaseName}.pdf`;

  // Clone into clean off-screen container to completely bypass modal scroll/clipping
  const clone = original.cloneNode(true) as HTMLElement;
  clone.style.position = "fixed";
  clone.style.left = "-9999px";
  clone.style.top = "0";
  clone.style.width = "794px"; // Standard A4 pixel width at 96 DPI
  clone.style.maxWidth = "none";
  clone.style.height = "auto";
  clone.style.maxHeight = "none";
  clone.style.overflow = "visible";
  clone.style.backgroundColor = "#ffffff";
  clone.style.zIndex = "-1000";

  document.body.appendChild(clone);

  try {
    const canvas = await html2canvas(clone, {
      scale: 1.5,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: "#ffffff",
      imageTimeout: 4000,
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.92);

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

    // 1. Native Web Share API (Direct file attachment on mobile browsers)
    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [pdfFile] });

    if (canShareFiles) {
      try {
        await navigator.share({
          files: [pdfFile],
          title: shareTitle || "Dr. Ghule Dental Care Record",
          text: `Dr. Ghule Dental Care & Root Canal Centre: Official clinical document for ${shareTitle || "Patient"}.`,
        });
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }

    // 2. Desktop Fallback: Download file locally and launch WhatsApp Web chat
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

    const noteText = `*Dr. Ghule Dental Care & Root Canal Centre*\n\nYour digital document (*${fullFileName}*) has been generated and downloaded to your device.\n\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;
    const waUrl = cleanMobile
      ? `https://api.whatsapp.com/send?phone=${cleanMobile}&text=${encodeURIComponent(noteText)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(noteText)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  } catch (error: any) {
    if (error.name === "AbortError") return;
    console.error("PDF generation error:", error);
    alert("Could not generate PDF. Please use 'Print / Save PDF'.");
  } finally {
    if (clone && clone.parentNode) {
      clone.parentNode.removeChild(clone);
    }
  }
}