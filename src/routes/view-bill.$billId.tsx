import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import { 
  Receipt, Printer, ShieldCheck, 
  AlertTriangle, Loader2 
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/view-bill/$billId")({
  beforeLoad: () => {
    // 🔓 Explicitly bypass any auth check or session redirection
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
  const isSettled = balDue <= 0;
  const billItems = Array.isArray(bill.items) ? bill.items : [];

  const upiPayLink = `upi://pay?pa=${CLINIC_UPI_ID}&pn=${encodeURIComponent(CLINIC_NAME_UPI)}&am=${balDue}&cu=INR&tn=${encodeURIComponent(`${bill.registrationId}-${bill.billNo}`)}`;

  return (
    <div className="min-h-screen bg-slate-100/70 p-3 sm:p-6 font-sans text-xs">
      <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        
        {/* डिजिटल इनव्हॉइस ॲक्शन बार */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between flex-wrap gap-2.5 no-print">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-emerald-400" />
            <span className="font-bold text-xs text-slate-100">Official Authenticated Invoice</span>
          </div>
          <div className="flex items-center gap-2">
            {!isSettled && (
              <a
                href={upiPayLink}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 transition"
              >
                <span>Pay ₹{balDue} via UPI</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs shadow-sm flex items-center gap-1.5 transition cursor-pointer"
            >
              <Printer className="size-3.5" />
              <span>Download / Print</span>
            </button>
          </div>
        </div>

        {/* प्रत्यक्ष अधिकृत लेटरहेड व बिल */}
        <div className="p-6 space-y-4 print:p-0">
          <ClinicLetterhead
            patient={{
              name: bill.patientName,
              registrationId: bill.registrationId,
            }}
            issueDate={bill.date}
          />

          <div className="-mt-3 mb-2 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 flex justify-between px-2">
            <span>OFFICIAL TREATMENT INVOICE & RECEIPT</span>
            <span className="font-mono font-bold">BILL NO: {bill.billNo}</span>
          </div>

          <table className="w-full text-left text-[11px] border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-50">
                <th className="p-1.5 text-center w-8 border border-slate-400 font-black text-slate-900">#</th>
                <th className="p-1.5 border border-slate-400 font-black text-slate-900">SERVICE / PROCEDURE</th>
                <th className="p-1.5 w-24 text-right border border-slate-400 font-black text-slate-900">AMOUNT (₹)</th>
              </tr>
            </thead>
            <tbody className="text-slate-900">
              {bill.consultationFee ? (
                <tr>
                  <td className="p-1.5 font-mono text-center border border-slate-400">1</td>
                  <td className="p-1.5 font-bold border border-slate-400">Consultation & Examination</td>
                  <td className="p-1.5 font-mono font-bold text-right border border-slate-400">₹{bill.consultationFee}</td>
                </tr>
              ) : null}
              {bill.iopaFee ? (
                <tr>
                  <td className="p-1.5 font-mono text-center border border-slate-400">2</td>
                  <td className="p-1.5 font-bold border border-slate-400">Digital Radiograph (IOPA)</td>
                  <td className="p-1.5 font-mono font-bold text-right border border-slate-400">₹{bill.iopaFee}</td>
                </tr>
              ) : null}
              {billItems.map((it: any, idx: number) => (
                <tr key={idx}>
                  <td className="p-1.5 font-mono text-center border border-slate-400">
                    {(bill.consultationFee ? 1 : 0) + (bill.iopaFee ? 1 : 0) + idx + 1}
                  </td>
                  <td className="p-1.5 font-bold border border-slate-400">{it.treatmentName || it.treatment}</td>
                  <td className="p-1.5 font-mono font-bold text-right border border-slate-400">₹{it.cost || it.charges}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end pt-2">
            <div className="w-64 border border-slate-400 text-[11px]">
              <div className="flex justify-between p-1.5 border-b border-slate-300 font-bold">
                <span>Total Billed:</span>
                <span className="font-mono">₹{billTot}</span>
              </div>
              <div className="flex justify-between p-1.5 border-b border-slate-300 text-emerald-800 font-bold">
                <span>Total Received:</span>
                <span className="font-mono">₹{paidTot}</span>
              </div>
              <div className="flex justify-between p-1.5 font-black text-slate-900">
                <span>Balance Due:</span>
                <span className={`font-mono text-xs ${balDue > 0 ? "text-rose-700" : "text-emerald-700"}`}>
                  {balDue > 0 ? `₹${balDue}` : "NIL (FULLY SETTLED)"}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-300 flex items-end justify-between text-xs mt-4">
            <div className="text-[10px] text-slate-500 italic">
              Exempted from GST under Healthcare Services (SAC 999312).
            </div>
            <div className="text-right">
              <p className="font-extrabold text-slate-900 text-xs">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              <p className="text-[10px] text-slate-600 font-medium">Authorized Signature & Stamp</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}