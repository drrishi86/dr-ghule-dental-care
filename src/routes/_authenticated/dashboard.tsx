import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Users,
  CalendarDays,
  DollarSign,
  AlertCircle,
  TrendingUp,
  Stethoscope,
  Plus,
  ArrowRight,
  Clock,
  CheckCircle2,
  Receipt,
  FileText,
  UserPlus,
} from "lucide-react";
import {
  Patient,
  WorkdoneItem,
  BillRecord,
  setActivePatientId,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const APPOINTMENTS_STORAGE_KEY = "clinic_appointments_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const EXPENSES_STORAGE_KEY = "clinic_expenses_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";

export function DashboardPage() {
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().split("T")[0];

  // Retrieve central store data
  const patients: Patient[] = useMemo(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(PATIENTS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  }, []);

  const appointments = useMemo(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  }, []);

  const receipts = useMemo(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(RECEIPTS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  }, []);

  const expenses = useMemo(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(EXPENSES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  }, []);

  const workdoneList: WorkdoneItem[] = useMemo(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(WORKDONE_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  }, []);

  const bills: BillRecord[] = useMemo(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(BILLS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  }, []);

  // Today's appointments
  const todayAppointments = useMemo(() => {
    return appointments.filter(
      (a: any) => a.date === todayStr && a.status !== "Cancelled"
    );
  }, [appointments, todayStr]);

  // Today's collections
  const todayCollections = useMemo(() => {
    const todayFormattedIN = new Date().toLocaleDateString("en-IN");
    return receipts
      .filter((r: any) => r.date === todayFormattedIN || r.isoDate?.startsWith(todayStr))
      .reduce((sum: number, r: any) => sum + (Number(r.amount) || 0), 0);
  }, [receipts, todayStr]);

  // Total outstanding dues across clinic
  const totalOutstandingDues = useMemo(() => {
    return patients.reduce(
      (sum, p) => sum + (Number(p.outstandingBalance) || 0),
      0
    );
  }, [patients]);

  // Treatment pending cases
  const pendingCases = useMemo(() => {
    return workdoneList.filter((w) => w.status === "Pending");
  }, [workdoneList]);

  // Fast-track navigation helper
  const handleOpenPatientPanel = (patientId: string, route: string) => {
    setActivePatientId(patientId);
    navigate({ to: route as any });
  };

  return (
    <div className="space-y-5 font-sans text-xs">
      {/* Top Welcome & Fast Action Hub */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">
            Dr. Ghule Dental Care & Root Canal Centre
          </h1>
          <p className="text-xs text-muted-foreground">
            Welcome back! Clinic overview for {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate({ to: "/registration" })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition"
          >
            <UserPlus className="size-4" />
            + Register Patient
          </button>
          <button
            onClick={() => navigate({ to: "/appointments" })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground shadow-xs hover:bg-muted transition"
          >
            <CalendarDays className="size-4 text-primary" />
            Book Slot
          </button>
          <button
            onClick={() => navigate({ to: "/expenses" })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground shadow-xs hover:bg-muted transition"
          >
            <DollarSign className="size-4 text-emerald-600" />
            Expense
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Today's Appointments */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-muted-foreground">Today's Appointments</span>
            <span className="rounded-lg bg-primary/10 p-1.5 text-primary">
              <CalendarDays className="size-4" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-foreground">{todayAppointments.length}</p>
          <span className="text-[10px] text-muted-foreground">Scheduled for today</span>
        </div>

        {/* Total Registered Patients */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-muted-foreground">Total Patients</span>
            <span className="rounded-lg bg-blue-500/10 p-1.5 text-blue-600">
              <Users className="size-4" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-foreground">{patients.length}</p>
          <span className="text-[10px] text-muted-foreground">Active in directory</span>
        </div>

        {/* Today's Collections */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-muted-foreground">Today's Collection</span>
            <span className="rounded-lg bg-emerald-500/10 p-1.5 text-emerald-600">
              <DollarSign className="size-4" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-emerald-600">
            ₹{todayCollections.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-muted-foreground">Receipts collected today</span>
        </div>

        {/* Treatment Pending Patients */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-muted-foreground">Treatment Pending</span>
            <span className="rounded-lg bg-amber-500/10 p-1.5 text-amber-600">
              <Clock className="size-4" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-amber-500">{pendingCases.length}</p>
          <span className="text-[10px] text-amber-600">Cases under progress</span>
        </div>

        {/* Outstanding Dues */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-muted-foreground">Outstanding Dues</span>
            <span className="rounded-lg bg-destructive/10 p-1.5 text-destructive">
              <AlertCircle className="size-4" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold text-destructive">
            ₹{totalOutstandingDues.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-destructive">Patient balances due</span>
        </div>
      </div>

      {/* Main Grid: Today's Schedule & Treatment Pending Cases */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Today's Appointments List */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <div>
              <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                <CalendarDays className="size-4 text-primary" />
                Today's Patient Schedule ({todayAppointments.length})
              </h2>
              <p className="text-[10px] text-muted-foreground">
                Patients booked for consultations and procedures today.
              </p>
            </div>
            <button
              onClick={() => navigate({ to: "/appointments" })}
              className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
            >
              All Slots <ArrowRight className="size-3" />
            </button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {todayAppointments.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                No appointments scheduled for today. Click &quot;Book Slot&quot; to add one.
              </p>
            ) : (
              todayAppointments.map((app: any) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-background hover:border-primary transition"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-foreground">{app.patientName}</span>
                      <span className="font-mono text-[10px] text-primary font-bold">
                        {app.registrationId}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{app.visitType}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 font-mono text-[10px] font-bold text-foreground">
                      <Clock className="size-3 text-primary" />
                      {app.timeSlot}
                    </span>
                    <button
                      onClick={() => handleOpenPatientPanel(app.patientId, "/clinical-records")}
                      title="Open Clinical Exam"
                      className="rounded-lg bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary hover:bg-primary/20"
                    >
                      Examine →
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Treatment Pending Cases Watchlist */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <div>
              <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                <Clock className="size-4 text-amber-500" />
                Treatment Pending Watchlist ({pendingCases.length})
              </h2>
              <p className="text-[10px] text-muted-foreground">
                Patients with active unfinished procedures synced from Workdone.
              </p>
            </div>
            <button
              onClick={() => navigate({ to: "/workdone" })}
              className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
            >
              Work Log <ArrowRight className="size-3" />
            </button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {pendingCases.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                All patient treatments are completed. Nil pending cases!
              </p>
            ) : (
              pendingCases.map((w) => {
                const pat = patients.find((p) => p.id === w.patientId);
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-amber-500/30 bg-amber-50/20 dark:bg-amber-950/10 hover:border-amber-500 transition"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-foreground">{pat?.name || "Patient"}</span>
                        <span className="font-mono text-[10px] text-primary font-bold">
                          {pat?.registrationId}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">{w.procedureDone}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      {w.nextAppointmentDate ? (
                        <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
                          Next: {w.nextAppointmentDate}
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-600 font-semibold">Appointment Needed</span>
                      )}
                      <button
                        onClick={() => handleOpenPatientPanel(w.patientId, "/workdone")}
                        className="rounded-lg bg-amber-500 px-2 py-1 text-[10px] font-bold text-white hover:bg-amber-600"
                      >
                        Update
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Financial Health Summary Footer */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-foreground">Clinic Financial Health Snapshot</h3>
            <p className="text-[11px] text-muted-foreground">
              Total Receipts Recorded: {receipts.length} | Registered Patients: {patients.length} | Total Invoices: {bills.length}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate({ to: "/billing" })}
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              Open Billing Ledger <ArrowRight className="size-3" />
            </button>
            <span className="text-muted-foreground">|</span>
            <button
              onClick={() => navigate({ to: "/analysis" })}
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              Detailed Analysis <ArrowRight className="size-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}