import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import { 
  Receipt, Printer, ShieldCheck, 
  AlertTriangle, Loader2 
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

// 🔓 १००% पब्लिक राऊट - लॉगिन पासवर्ड बायपास
export const Route = createFileRoute("/view-bill/$billId")({
  beforeLoad: () => {
    return {};
  },
  component: PublicViewBillPage,
});

const CLINIC_UPI_ID = "9067801333@okbizaxis";
const CLINIC_NAME_UPI = "Dr Ghule Dental Care";

function PublicViewBillPage() {
  const params = Route.useParams() as { billId: string };
  const billId = params.billId;
  const [bill, setBill] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function fetchPublicBill() {
      try {
        if (!billId) {
          setErrorMsg("अवैध बिल क्रमांक (Invalid Bill Reference).");
          setLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from("bills")
          .select("*")
          .or(`bill_no.eq.${billId},id.eq.${billId}`)
          .maybeSingle();

        if (error || !data) {
          try {
            const raw = localStorage.getItem("clinic_bills_data");
            const localBills = raw ? JSON.parse(raw) : [];
            const found = localBills.find((b: any) => (b.billNo === billId || b.id === billId || b.bill_no === billId));
            if (found) {
              setBill(found);
            } else {
              setErrorMsg("सदर बिलाचा तपशील उपलब्ध नाही किंवा बिल क्रमांक चुकीचा आहे.");
            }
          } catch {
            setErrorMsg("सदर बिलाचा तपशील उपलब्ध नाही.");
          }
        } else {
          setBill({
            id: data.id,
            billNo: data.bill_no,
            patientName: data.patient_name,
            registrationId: data.registration_id,
            date: data.date,
            consultationFee: data.consultation_fee,
            iopaFee: data.iopa_fee,
            totalAmount: data.total_amount,
            paidAmount: data.paid_amount,
            balanceDue: data.balance_due,
            discount: data.discount || 0,
            status: data.status,
            items: data.items || [],
          });
        }
      } catch (err: any) {
        setErrorMsg("बिल लोड करताना तांत्रिक अडचण आली.");
      } finally {
        setLoading(false);
      }
    }
    fetchPublicBill();
  }, [billId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 font-sans">
        <div className="flex flex-col items-center gap-3 text-emerald-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-xs text-slate-700">अधिकृत डिजिटल बिल लोड होत आहे...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !bill) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans text-center">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 shadow-xl border border-slate-200 space-y-3">
          <AlertTriangle className="size-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-extrabold text-slate-900">डिजिटल इनव्हॉइस आढळले नाही</h2>
          <p className="text-xs text-slate-500 font-medium">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const billTot = Number(bill.totalAmount || 0);
  const paidTot = Number(bill.paidAmount || 0);
  const balDue = Number(bill.balanceDue || 0);
  const billDiscount = Number(bill.discount || 0);
  const isSettled = balDue <= 0;
  const billItems = Array.isArray(bill.items) ? bill.items : [];

  const upiPayLink = `upi://pay?pa=${CLINIC_UPI_ID}&pn=${encodeURIComponent(CLINIC_NAME_UPI)}&am=${balDue}&cu=INR&tn=${encodeURIComponent(`${bill.registrationId}-${bill.billNo}`)}`;

  return (
    <div className="min-h-screen bg-slate-100/70 p-2 sm:p-6 font-sans text-xs print:p-0 print:bg-white">
      
      {/* A4 प्रिंट मीडिया स्टाईल्स (कडक A4 लेआउट व पेज-ब्रेक संरक्षण) */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 10mm;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
          .page-break-avoid {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      {/* मुख्य A4 कंटेनर (Max 210mm - स्क्रीन आणि प्रिंट दोन्हीसाठी समान प्रमाणबद्ध) */}
      <div className="max-w-[210mm] mx-auto bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:rounded-none print:max-w-none print:w-full">
        
        {/* डिजिटल ॲक्शन बार (मोबाईल व डेस्कटॉप स्क्रीनवर दिसेल, प्रिंटमध्ये आपोआप लपेल) */}
        <div className="p-3.5 sm:p-4 bg-slate-900 text-white flex items-center justify-between flex-wrap gap-2.5 no-print">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-emerald-400 shrink-0" />
            <div>
              <span className="font-extrabold text-xs text-slate-100 block leading-tight">Official Clinical Invoice</span>
              <span className="text-[10px] text-slate-400 font-mono">Bill No: {bill.billNo}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isSettled && (
              <a
                href={upiPayLink}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 transition"
              >
                <span>Pay ₹{balDue.toLocaleString("en-IN")} via UPI</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 transition cursor-pointer"
            >
              <Printer className="size-3.5" />
              <span>Download A4 PDF / Print</span>
            </button>
          </div>
        </div>

        {/* प्रत्यक्ष A4 इनव्हॉइस शीट */}
        <div className="p-4 sm:p-8 space-y-3.5 print:p-0 leading-normal">
          
          {/* क्लिनिकचे अधिकृत लेटरहेड */}
          <ClinicLetterhead
            patient={{
              name: bill.patientName,
              registrationId: bill.registrationId,
            }}
            issueDate={bill.date}
          />

          {/* इनव्हॉइस हेडर पट्टी */}
          <div className="-mt-2 mb-2 py-1 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 flex justify-between px-2 page-break-avoid">
            <span>OFFICIAL TREATMENT INVOICE &amp; PAYMENT RECEIPT</span>
            <span className="font-mono font-bold">BILL NO: {bill.billNo}</span>
          </div>

          {/* उपचारांची विस्तृत व सुटसुटीत A4 टेबल (कॉलम रुंदी फिक्स केली आहे जेणेकरून नावे तुटणार नाहीत) */}
          <div className="overflow-x-auto page-break-avoid">
            <table className="w-full text-left text-[11px] border-collapse border border-slate-400">
              <thead>
                <tr className="bg-slate-50">
                  <th className="p-2 text-center w-10 border border-slate-400 font-black text-slate-900">#</th>
                  <th className="p-2 border border-slate-400 font-black text-slate-900">SERVICE / PROCEDURE DESCRIPTION</th>
                  <th className="p-2 text-center w-32 border border-slate-400 font-black text-slate-900">STAGE / PHASE</th>
                  <th className="p-2 text-right w-28 border border-slate-400 font-black text-slate-900">AMOUNT (₹)</th>
                </tr>
              </thead>
              <tbody className="text-slate-900">
                {bill.consultationFee ? (
                  <tr>
                    <td className="p-2 font-mono text-center border border-slate-400 text-slate-700 font-bold">1</td>
                    <td className="p-2 font-bold border border-slate-400">Consultation &amp; Clinical Oral Examination</td>
                    <td className="p-2 text-center font-medium border border-slate-400 text-slate-600">Diagnostic</td>
                    <td className="p-2 font-mono font-bold text-right border border-slate-400">₹{Number(bill.consultationFee).toLocaleString("en-IN")}</td>
                  </tr>
                ) : null}
                {bill.iopaFee ? (
                  <tr>
                    <td className="p-2 font-mono text-center border border-slate-400 text-slate-700 font-bold">
                      {bill.consultationFee ? 2 : 1}
                    </td>
                    <td className="p-2 font-bold border border-slate-400">Digital Radiograph (IOPA X-Ray)</td>
                    <td className="p-2 text-center font-medium border border-slate-400 text-slate-600">Diagnostic</td>
                    <td className="p-2 font-mono font-bold text-right border border-slate-400">₹{Number(bill.iopaFee).toLocaleString("en-IN")}</td>
                  </tr>
                ) : null}
                {billItems.map((it: any, idx: number) => {
                  const itemNumber = (bill.consultationFee ? 1 : 0) + (bill.iopaFee ? 1 : 0) + idx + 1;
                  return (
                    <tr key={idx}>
                      <td className="p-2 font-mono text-center border border-slate-400 text-slate-700 font-bold">{itemNumber}</td>
                      <td className="p-2 font-bold border border-slate-400 text-slate-950 whitespace-normal">
                        {it.treatmentName || it.treatment || "Dental Procedure"}
                      </td>
                      <td className="p-2 text-center font-medium border border-slate-400 text-slate-600">
                        {it.phase && it.phase !== "Full Package" ? it.phase : "Complete Treatment"}
                      </td>
                      <td className="p-2 font-mono font-bold text-right border border-slate-400">
                        ₹{Number(it.cost || it.charges || 0).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  );
                })}
                {billDiscount > 0 && (
                  <tr>
                    <td colSpan={3} className="p-2 font-bold text-right border border-slate-400 text-rose-700">
                      Special Clinic Concession / Discount:
                    </td>
                    <td className="p-2 font-mono font-bold text-right border border-slate-400 text-rose-700">
                      - ₹{billDiscount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* आर्थिक ताळेबंद (Total, Paid, Balance) */}
          <div className="flex justify-end pt-2 page-break-avoid">
            <div className="w-72 border border-slate-400 text-xs">
              <div className="flex justify-between p-2 border-b border-slate-300 font-bold">
                <span className="text-slate-700">Total Billed Value:</span>
                <span className="font-mono text-slate-900">₹{billTot.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between p-2 border-b border-slate-300 text-emerald-800 font-bold bg-slate-50/50">
                <span>Amount Received to Date:</span>
                <span className="font-mono">₹{paidTot.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between p-2 font-black text-slate-900 bg-white">
                <span>Balance Due:</span>
                <span className={`font-mono text-sm ${balDue > 0 ? "text-rose-700" : "text-emerald-700 font-black"}`}>
                  {balDue > 0 ? `₹${balDue.toLocaleString("en-IN")}` : "NIL (FULLY SETTLED)"}
                </span>
              </div>
            </div>
          </div>

          {/* अधिकृत डॉक्टर्स सही आणि GST सूट नोंद */}
          <div className="pt-8 border-t border-slate-300 flex items-end justify-between text-xs mt-6 page-break-avoid">
            <div className="text-[10px] text-slate-500 italic space-y-0.5">
              <p>• Exempted from GST under Healthcare Services (SAC 999312).</p>
              <p className="font-mono">Generated: {new Date().toLocaleDateString("en-IN")}</p>
            </div>
            <div className="text-right">
              <p className="font-extrabold text-slate-900 text-xs">
                Dr. Hrishikesh Ghule / Dr. Ashwini Ghule
              </p>
              <p className="text-[10px] text-slate-600 font-medium">
                Authorized Signature &amp; Clinic Stamp
              </p>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}