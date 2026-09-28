import jsPDF from "jspdf";
import html2canvas from "html2canvas";

export async function generateAndSharePDF(
  elementId: string,
  fileName: string,
  patientMobile?: string,
  shareTitle: string = "Dr. Ghule Dental Care Document"
) {
  if (typeof window === "undefined") return;

  const element = document.getElementById(elementId);
  if (!element) {
    alert("Document element not found.");
    return;
  }

  try {
    // 1. Render high-resolution canvas from DOM element
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.95);

    // 2. Create A4 PDF (210mm x 297mm)
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 10;
    const imgWidth = pageWidth - margin * 2;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = margin;

    pdf.addImage(imgData, "JPEG", margin, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", margin, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    // 3. Output as File Blob
    const pdfBlob = pdf.output("blob");
    const pdfFile = new File([pdfBlob], `${fileName}.pdf`, {
      type: "application/pdf",
    });

    // 4. Native Web Share API (Mobile WhatsApp / Gmail sharing)
    if (
      typeof navigator !== "undefined" &&
      navigator.canShare &&
      navigator.canShare({ files: [pdfFile] })
    ) {
      await navigator.share({
        title: shareTitle,
        text: "Please find your post-operative instructions sheet attached from Dr. Ghule Dental Care & Root Canal Centre.",
        files: [pdfFile],
      });
      return;
    }

    // 5. Desktop Fallback: Download the PDF directly and open WhatsApp chat
    const downloadUrl = URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = `${fileName}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);

    if (patientMobile) {
      const cleanPhone = patientMobile.replace(/\D/g, "");
      const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(
        `*Dr. Ghule Dental Care & Root Canal Centre*\n\nYour post-op instructions sheet (${fileName}.pdf) has been downloaded. Please check your downloads and follow the instructions carefully.\n\nHelpline: 9067801333`
      )}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }
  } catch (error) {
    console.error("PDF generation error:", error);
    window.print();
  }
}