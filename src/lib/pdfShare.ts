/**
 * Universal PDF Generator & WhatsApp File Sharer
 * Dynamically loads html2pdf from CDN without local bundle dependencies.
 * - On Mobile: Uses Web Share API (navigator.share with files) to attach the actual .pdf to WhatsApp.
 * - On Desktop/PC: Downloads the .pdf to the PC and opens WhatsApp Web with the patient's contact.
 */

function loadHtml2PdfCDN(): Promise<any> {
  return new Promise((resolve, reject) => {
    if ((window as any).html2pdf) {
      resolve((window as any).html2pdf);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
    script.integrity = "sha512-GsLlZN/3F2ErC5ifS5QtgpiJtWQV46GjG488au79NPxK8c2D+rYd5f5mJm9wKj3s1N2xI5f/gXp4nF5D9e0s+A==";
    script.crossOrigin = "anonymous";
    script.referrerPolicy = "no-referrer";

    script.onload = () => {
      if ((window as any).html2pdf) {
        resolve((window as any).html2pdf);
      } else {
        reject(new Error("html2pdf failed to initialize."));
      }
    };

    script.onerror = () => reject(new Error("Failed to load html2pdf script from CDN."));
    document.head.appendChild(script);
  });
}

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
    const html2pdf = await loadHtml2PdfCDN();

    const opt = {
      margin: [10, 10, 10, 10],
      filename: fullFileName,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, letterRendering: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    };

    const pdfBlob: Blob = await html2pdf()
      .set(opt)
      .from(element)
      .output("blob");

    const pdfFile = new File([pdfBlob], fullFileName, {
      type: "application/pdf",
      lastModified: Date.now(),
    });

    // 1. Mobile Browsers (Android / iOS) -> Native Share Sheet (attaches file to WhatsApp)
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

    // 2. Desktop Fallback (PC / Mac) -> Auto-download PDF & open WhatsApp Web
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

    const noteText = `Dr. Ghule Dental Care: Your PDF document (${fullFileName}) has been saved to your downloads. You can attach it to this chat.`;
    const waUrl = cleanMobile
      ? `https://api.whatsapp.com/send?phone=${cleanMobile}&text=${encodeURIComponent(noteText)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(noteText)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  } catch (error: any) {
    if (error.name === "AbortError") {
      return;
    }
    console.error("PDF generation or sharing error:", error);
    alert("Unable to generate PDF directly. You can use 'Print' -> 'Save as PDF'.");
  }
}