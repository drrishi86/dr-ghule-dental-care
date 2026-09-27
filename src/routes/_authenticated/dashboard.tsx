import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  syncPatientsFromCloud,
  syncAppointmentsFromCloud,
  Patient,
  AppointmentRecord,
  getCurrentUserSession,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardView,
});

export function DashboardView() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const user = getCurrentUserSession();

  // Detect if this device is opened as receptionist
  const isReceptionist =
    user.role === "receptionist" ||
    (typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("role")?.toLowerCase() === "receptionist");

  useEffect(() => {
    async function loadData() {
      try {
        const [pts, appts] = await Promise.all([
          syncPatientsFromCloud(),
          syncAppointmentsFromCloud(),
        ]);
        setPatients(pts || []);
        setAppointments(appts || []);
      } catch (e) {
        console.error("Dashboard data load error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayDateFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const todayAppointments = appointments.filter((a) => a.date === todayStr);
  const totalPatients = patients.length;

  // Outstanding Dues Calculations
  const patientsWithDues = patients.filter(
    (p) => Number(p.outstandingBalance || 0) > 0
  );
  const totalOutstanding = patientsWithDues.reduce(
    (sum, p) => sum + (Number(p.outstandingBalance) || 0),
    0
  );
  const totalCollections = patients.reduce(
    (sum, p) => sum + (Number(p.totalPaid) || 0),
    0
  );

  // Treatment Pending Watchlist (Patients with scheduled or ongoing visits/exams)
  const treatmentPendingWatchlist = patients.filter(
    (p) => Number(p.clinicalExamCount || 0) > 0 || Number(p.outstandingBalance || 0) > 0
  ).slice(0, 5);

  return (
    <div className="space-y-6">
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Clinic Overview for {todayDateFormatted}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/registration"
            search={isReceptionist ? { role: "receptionist" } : undefined}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
          >
            <span>👤+</span>
            <span>Register Patient</span>
          </Link>

          <Link
            to="/appointments"
            search={isReceptionist ? { role: "receptionist" } : undefined}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl shadow-xs transition"
          >
            <span>📅</span>
            <span>Book Slot</span>
          </Link>

          <Link
            to="/billing"
            search={isReceptionist ? { role: "receptionist" } : undefined}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl shadow-xs transition"
          >
            <span>💳</span>
            <span>New Bill</span>
          </Link>
        </div>
      </div>

      {/* 2. Key Metric Stat Cards */}
      <div className={`grid gap-3 sm:gap-4 ${isReceptionist ? "grid-cols-2 lg:grid-cols-3" : "grid-cols-2 lg:grid-cols-4"}`}>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Today's Visits</span>
            <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg text-sm">📅</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900">
              {loading ? "..." : todayAppointments.length}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Scheduled for today</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Patients</span>
            <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-sm">👥</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900">
              {loading ? "..." : totalPatients}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Active in directory</p>
          </div>
        </div>

        {/* Doctor-Only Total Revenue Card */}
        {!isReceptionist && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Revenue</span>
              <span className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-sm">💰</span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-bold text-emerald-600">
                ₹ {loading ? "..." : totalCollections.toLocaleString("en-IN")}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">Total collected to date</p>
            </div>
          </div>
        )}

        {/* Pending Dues Card (Visible to Dentist + Receptionist to collect payments) */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Pending Balance</span>
            <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg text-sm">⚠️</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-amber-600">
              ₹ {loading ? "..." : totalOutstanding.toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{patientsWithDues.length} patients with dues</p>
          </div>
        </div>
      </div>

      {/* 3. Outstanding Dues & Overdue Collection Section (Dentist + Receptionist) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="text-amber-500">💳</span> Outstanding Patient Dues ({patientsWithDues.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Patients with pending bill balances requiring settlement.
            </p>
          </div>
          <Link
            to="/billing"
            search={isReceptionist ? { role: "receptionist" } : undefined}
            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition"
          >
            <span>Open Billing Ledger</span>
            <span>→</span>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-2.5 px-4">Patient Name</th>
                <th className="py-2.5 px-4">Reg ID</th>
                <th className="py-2.5 px-4">Phone</th>
                <th className="py-2.5 px-4">Total Paid (₹)</th>
                <th className="py-2.5 px-4 font-bold text-amber-700">Due Amount (₹)</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {patientsWithDues.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No pending patient dues. All accounts are settled!
                  </td>
                </tr>
              ) : (
                patientsWithDues.slice(0, 5).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4 font-bold text-slate-900">{p.name}</td>
                    <td className="py-2.5 px-4 text-slate-500">{p.registrationId || "—"}</td>
                    <td className="py-2.5 px-4 text-slate-600">{p.mobile || "—"}</td>
                    <td className="py-2.5 px-4 font-medium text-emerald-600">
                      ₹ {Number(p.totalPaid || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-amber-600">
                      ₹ {Number(p.outstandingBalance || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Link
                        to="/billing"
                        search={isReceptionist ? { role: "receptionist" } : undefined}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition"
                      >
                        Collect Due →
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Treatment Pending Watchlist & Today's Schedule (Side by Side on desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Treatment Pending Watchlist */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>🦷</span> Treatment Pending Watchlist
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Patients with active treatments or pending clinical procedures.
                </p>
              </div>
              <Link
                to={isReceptionist ? "/registration" : "/treatment-plan"}
                search={isReceptionist ? { role: "receptionist" } : undefined}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View Details →
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {treatmentPendingWatchlist.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No active treatments pending on the watchlist.
                </div>
              ) : (
                treatmentPendingWatchlist.map((pt) => (
                  <div
                    key={pt.id}
                    className="p-3 sm:p-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition"
                  >
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900">{pt.name}</h3>
                      <p className="text-[11px] text-slate-500">
                        Reg: {pt.registrationId || "—"} · {pt.gender}, {pt.age} yrs
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100 rounded-md">
                        {pt.clinicalExamCount || 0} Procedures
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Today's Appointments Schedule */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>📅</span> Today's Schedule ({todayAppointments.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Consultations and procedures booked for today.
                </p>
              </div>
              <Link
                to="/appointments"
                search={isReceptionist ? { role: "receptionist" } : undefined}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View Calendar →
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {todayAppointments.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-xs sm:text-sm font-medium text-slate-600">
                    No appointments scheduled for today.
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Click "Book Slot" above to schedule a patient visit.
                  </p>
                </div>
              ) : (
                todayAppointments.map((appt) => (
                  <div
                    key={appt.id}
                    className="p-3 sm:p-4 flex items-center justify-between gap-2 hover:bg-slate-50/80 transition"
                  >
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-1 text-xs font-bold bg-blue-50 text-blue-700 rounded-lg border border-blue-100 whitespace-nowrap">
                        {appt.timeSlot}
                      </span>
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                          {appt.patientName}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Reg: {appt.registrationId} · {appt.visitType}
                        </p>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                      {appt.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Quick Navigation Hub Cards (Including Detailed Analysis Arrow for Dentist) */}
      <div className={`grid gap-3 sm:gap-4 ${isReceptionist ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
        <Link
          to="/registration"
          search={isReceptionist ? { role: "receptionist" } : undefined}
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group flex flex-col justify-between"
        >
          <div>
            <div className="text-2xl mb-2">📋</div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
              Patient Directory
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Search patient records, view case details, and register new patients.
            </p>
          </div>
          <div className="text-xs font-semibold text-blue-600 mt-3 flex items-center gap-1">
            <span>Open Directory</span>
            <span>→</span>
          </div>
        </Link>

        <Link
          to="/billing"
          search={isReceptionist ? { role: "receptionist" } : undefined}
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group flex flex-col justify-between"
        >
          <div>
            <div className="text-2xl mb-2">💳</div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
              Billing & Invoices
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Generate itemized clinic invoices, record payments, and track balances.
            </p>
          </div>
          <div className="text-xs font-semibold text-blue-600 mt-3 flex items-center gap-1">
            <span>Open Billing Ledger</span>
            <span>→</span>
          </div>
        </Link>

        {!isReceptionist && (
          <Link
            to="/analysis"
            className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group flex flex-col justify-between"
          >
            <div>
              <div className="text-2xl mb-2">📈</div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
                Detailed Analysis
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Visual revenue analytics, monthly trends, patient demographics, and clinic KPIs.
              </p>
            </div>
            <div className="text-xs font-semibold text-blue-600 mt-3 flex items-center gap-1">
              <span>View Detailed Analysis</span>
              <span>→</span>
            </div>
          </Link>
        )}
      </div>
    </div>
  );
}