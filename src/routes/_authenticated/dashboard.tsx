import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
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
  const routerState = useRouterState();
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
  const totalOutstanding = patients.reduce(
    (sum, p) => sum + (Number(p.outstandingBalance) || 0),
    0
  );
  const totalCollections = patients.reduce(
    (sum, p) => sum + (Number(p.totalPaid) || 0),
    0
  );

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

      {/* 2. Key Metric Stat Cards (Financial metrics hidden from receptionist) */}
      <div className={`grid gap-3 sm:gap-4 ${isReceptionist ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"}`}>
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

        {/* Doctor-Only Financial Stats */}
        {!isReceptionist && (
          <>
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

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Pending Balance</span>
                <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg text-sm">⚠️</span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-bold text-amber-600">
                  ₹ {loading ? "..." : totalOutstanding.toLocaleString("en-IN")}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">Patient dues outstanding</p>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 3. Today's Appointments Schedule */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Today's Schedule ({todayAppointments.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Patients booked for consultations and procedures today.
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
              <p className="text-sm font-medium text-slate-600">No appointments scheduled for today.</p>
              <p className="text-xs text-slate-400 mt-1">Click "Book Slot" above to schedule a patient visit.</p>
            </div>
          ) : (
            todayAppointments.map((appt) => (
              <div
                key={appt.id}
                className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/80 transition"
              >
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 text-xs font-bold bg-blue-50 text-blue-700 rounded-lg border border-blue-100 whitespace-nowrap">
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

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                    {appt.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 4. Quick Navigation Hub Cards (Clinical Dossier card hidden for receptionist) */}
      <div className={`grid gap-3 sm:gap-4 ${isReceptionist ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
        <Link
          to="/registration"
          search={isReceptionist ? { role: "receptionist" } : undefined}
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group"
        >
          <div className="text-2xl mb-2">📋</div>
          <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
            Patient Directory
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Search patient records, view case details, and register new patients.
          </p>
        </Link>

        <Link
          to="/billing"
          search={isReceptionist ? { role: "receptionist" } : undefined}
          className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group"
        >
          <div className="text-2xl mb-2">💳</div>
          <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
            Billing & Invoices
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Generate itemized clinic invoices, record payments, and track balances.
          </p>
        </Link>

        {!isReceptionist && (
          <Link
            to="/complete-report"
            className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition group"
          >
            <div className="text-2xl mb-2">📑</div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
              Patient Dossier
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Generate comprehensive medical reports with official letterhead print options.
            </p>
          </Link>
        )}
      </div>
    </div>
  );
}