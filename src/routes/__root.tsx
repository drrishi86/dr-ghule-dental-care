import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useNavigate,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, useRef, useMemo, type ReactNode } from "react";
import {
  Lock,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  Search,
  User,
  X,
  Stethoscope,
  Pill,
  CreditCard,
  FileText,
  Sparkles,
  Command,
  CloudCheck,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "../lib/auth";
import { GlobalVoiceTyping } from "@/components/GlobalVoiceTyping";
import {
  getLocalPatients,
  setActivePatientId,
  getActivePatientId,
  Patient,
  syncPatientsFromCloud,
  hydrateClinicStore,
} from "../lib/clinicStore";
import { supabase } from "@/lib/supabase";

const CLINIC_ACCESS_TOKEN_KEY = "clinic_portal_unlocked";
const ADMIN_PASSWORD_KEY = "clinic_admin_password";
const STAFF_PIN_KEY = "clinic_staff_pin";
const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // ५ मिनिटे डेटा फ्रेश राहील (वारंवार सर्व्हरवर कॉल जाणार नाही)
      gcTime: 1000 * 60 * 30,    // ३० मिनिटे मेमरीमध्ये कॅश राहील
      refetchOnWindowFocus: false, // टॅब बदलल्यावर विनाकारण री-लोड होणार नाही
    },
  },
});

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="clay-btn inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-2.5 font-display text-sm font-bold text-primary-foreground"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error("Root Boundary Caught:", error);
  const router = useRouter();
  useEffect(() => {
    if (typeof reportLovableError === "function") {
      reportLovableError(error, { boundary: "tanstack_root_error_component" });
    }
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 font-sans">
      <div className="max-w-md text-center p-8 bg-white rounded-3xl shadow-2xl border border-rose-200">
        <div className="size-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100">
          <AlertCircle className="size-7" />
        </div>
        <h1 className="text-lg font-black tracking-tight text-slate-900">
          सॉफ्टवेअरमध्ये तांत्रिक अडचण आली आहे
        </h1>
        <p className="mt-2 text-[11px] font-mono bg-slate-100 p-2 rounded-lg text-rose-700 text-left overflow-x-auto border border-slate-200">
          Error: {error?.message || "Unknown Runtime Exception"}
        </p>
        <p className="mt-3 text-xs text-slate-600 font-semibold leading-relaxed">
          ब्राऊझरच्या मेमरीमध्ये अडकलेला जुना डेटा याला कारणीभूत असू शकतो. कृपया खालील बटण दाबून ॲप रिफ्रेश करा.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
          <button
            onClick={() => {
              // 🌟 CODE AUDIT FIX: Clear corrupted cache to break infinite crash loops
              try {
                localStorage.removeItem("clinic_active_patient_id");
                localStorage.removeItem("clinic_active_episode_id");
                sessionStorage.removeItem("clinic_portal_unlocked");
              } catch(e) {}
              router.invalidate();
              reset();
              window.location.reload();
            }}
            className="inline-flex items-center justify-center rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all cursor-pointer"
          >
            <RefreshCw className="size-3.5 mr-1.5" />
            Clear Cache & Reload
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 shadow-2xs"
          >
            Go to Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes",
      },
      { title: "Dr. Ghule Dental Care — Practice Manager" },
      {
        name: "description",
        content:
          "Clinic management software for Dr. Ghule Dental Care & Root Canal Centre, Ambajogai.",
      },
      { name: "author", content: "Dr. Hrishikesh Ghule" },
      { property: "og:title", content: "Dr. Ghule Dental Care — Practice Manager" },
      {
        property: "og:description",
        content: "Appointments, patients, billing and clinical records for dental practice.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#2563eb" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "apple-touch-icon", href: "/ClinicLogo/ClinicLogo.png" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600;700&family=Nunito:wght@400;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="bg-background text-foreground antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function GlobalSpotlightSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const list = getLocalPatients();
    setPatients(list);
    syncPatientsFromCloud().then((cloudList) => {
      if (cloudList && cloudList.length > 0) setPatients(cloudList);
    }).catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setSelectedIndex(0);
    } else {
      setQuery("");
    }
  }, [isOpen]);

  const filteredPatients = useMemo(() => {
    if (!query.trim()) return patients.slice(0, 8);
    const q = query.toLowerCase().trim();
    
    const results: Patient[] = [];
    for (let i = 0; i < patients.length; i++) {
      const p = patients[i];
      if (
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.registrationId && p.registrationId.toLowerCase().includes(q)) ||
        (p.mobile && p.mobile.includes(q))
      ) {
        results.push(p);
      }
      if (results.length >= 10) break;
    }
    return results;
  }, [patients, query]);

  const selectPatientAndNavigate = (patient: Patient, destination?: string) => {
    setActivePatientId(patient.id);
    localStorage.setItem("clinic_active_patient_id", patient.id);
    window.dispatchEvent(new Event("clinic_active_patient_changed"));
    setIsOpen(false);
    if (destination) {
      navigate({ to: destination as any });
    }
  };

  const handleArrowNavigation = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredPatients.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredPatients.length - 1));
    } else if (e.key === "Enter" && filteredPatients[selectedIndex]) {
      e.preventDefault();
      selectPatientAndNavigate(filteredPatients[selectedIndex]);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-md p-4 pt-16 sm:pt-24"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden font-sans text-xs divide-y divide-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 bg-slate-50/50">
          <Search className="size-4 text-blue-600 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search patient by Name, Reg ID (e.g. 2026-09), or Mobile..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleArrowNavigation}
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 font-medium"
          />
          <kbd className="hidden sm:inline-flex items-center gap-1 rounded bg-slate-200/80 px-2 py-0.5 text-[10px] font-mono text-slate-600 font-bold">
            ESC
          </kbd>
          <button
            onClick={() => setIsOpen(false)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer sm:hidden"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredPatients.length === 0 ? (
            <div className="py-8 text-center text-slate-400 font-medium">
              No matching patient records found.
            </div>
          ) : (
            filteredPatients.map((p, idx) => {
              const isSelected = selectedIndex === idx;
              return (
                <div
                  key={p.id}
                  onClick={() => selectPatientAndNavigate(p)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between p-2.5 rounded-xl transition cursor-pointer ${
                    isSelected
                      ? "bg-blue-50/80 text-blue-900 border border-blue-200/70"
                      : "hover:bg-slate-50 text-slate-800 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-9 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 font-extrabold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                      {p.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-xs truncate flex items-center gap-2">
                        <span>{p.name}</span>
                        <span className="font-mono tabular-nums text-[10px] text-blue-700 font-bold bg-blue-100/70 px-1.5 py-0.2 rounded border border-blue-200/50">
                          {p.registrationId}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-medium truncate">
                        {p.age ? `${p.age} yrs` : ""} {p.gender ? `· ${p.gender}` : ""} {p.mobile ? `· ${p.mobile}` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectPatientAndNavigate(p, "/clinical-records");
                      }}
                      title="Open Clinical Exam"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-white transition"
                    >
                      <Stethoscope className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectPatientAndNavigate(p, "/prescriptions");
                      }}
                      title="Open Prescriptions"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-white transition"
                    >
                      <Pill className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectPatientAndNavigate(p, "/billing");
                      }}
                      title="Open Billing"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-white transition"
                    >
                      <CreditCard className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectPatientAndNavigate(p, "/complete-report");
                      }}
                      title="Open Complete Dossier"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-white transition"
                    >
                      <FileText className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 text-[10px] text-slate-400 font-medium">
          <span className="flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-slate-200 text-slate-700 font-mono font-bold">↑</kbd>
            <kbd className="px-1 py-0.5 rounded bg-slate-200 text-slate-700 font-mono font-bold">↓</kbd>
            to navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-mono font-bold">Enter</kbd>
            to lock patient
          </span>
          <span>Click any icon to jump directly</span>
        </div>
      </div>
    </div>
  );
}

function ClinicSecurityGatekeeper({ children }: { children: ReactNode }) {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  
  // 🌟 FIX: Added "/" (Login Page) to public routes to prevent endless loading spinner
  const isPublicRoute =
    currentPath === "/" ||
    currentPath === "/self-registration" ||
    currentPath.startsWith("/self-registration") ||
    currentPath === "/view-bill" ||
    currentPath.startsWith("/view-bill") ||
    currentPath === "/view-dossier" ||
    currentPath.startsWith("/view-dossier") ||
    currentPath === "/view-rx" ||
    currentPath.startsWith("/view-rx") ||
    currentPath === "/view-passbook" ||
    currentPath.startsWith("/view-passbook");

  const [isUnlocked, setIsUnlocked] = useState<boolean | null>(null);
  const [isDbReady, setIsDbReady] = useState(false);
  const [enteredPass, setEnteredPass] = useState("");
  const [passError, setPassError] = useState(false);

  useEffect(() => {
    let authSub: any;

    if (typeof window !== "undefined") {
      // 🚀 PHASE 2: Wait for Unlimited IndexedDB to load into RAM before booting app
      hydrateClinicStore().then(() => {
        setIsDbReady(true);
        
        if (isPublicRoute || currentPath === "/") return;
        
        const checkSupabaseSession = async () => {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            setIsUnlocked(true);
          } else {
            setIsUnlocked(false);
            window.location.href = "/";
          }
        };
        
        checkSupabaseSession();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT') {
            setIsUnlocked(false);
            window.location.href = "/";
          }
        });
        authSub = subscription;
      });
    }

    return () => {
      if (authSub) authSub.unsubscribe();
    };
  }, [isPublicRoute, currentPath]);

  if (!isDbReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-100 font-sans">
        <div className="flex flex-col items-center gap-4 text-sm font-bold">
          <div className="size-8 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
          <span className="text-blue-400 tracking-wider">Loading Database Engine...</span>
        </div>
      </div>
    );
  }

  if (isPublicRoute) {
    return <>{children}</>;
  }

  // 🌟 FIX: Added the missing handleUnlock function back
  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const adminPass = localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
    const staffPass = localStorage.getItem(STAFF_PIN_KEY) || "CLINIC123";
    const inputVal = enteredPass.trim();

    if (inputVal === adminPass.trim()) {
      sessionStorage.setItem(CLINIC_ACCESS_TOKEN_KEY, "true");
      const docSession = { name: "Dr. Hrishikesh Ghule", role: "dentist" as const };
      localStorage.setItem("clinic_session", JSON.stringify(docSession));
      localStorage.setItem("clinic_user_session", JSON.stringify(docSession));
      setIsUnlocked(true);
      setPassError(false);
      window.dispatchEvent(new Event("clinic_user_role_changed"));
    } else if (inputVal === staffPass.trim()) {
      sessionStorage.setItem(CLINIC_ACCESS_TOKEN_KEY, "true");
      const staffSession = { name: "Clinic Reception Desk", role: "receptionist" as const };
      localStorage.setItem("clinic_session", JSON.stringify(staffSession));
      localStorage.setItem("clinic_user_session", JSON.stringify(staffSession));
      setIsUnlocked(true);
      setPassError(false);
      window.dispatchEvent(new Event("clinic_user_role_changed"));
    } else {
      setPassError(true);
    }
  };

  if (isUnlocked === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-100 font-sans">
        <div className="flex items-center gap-2 text-sm font-bold">
          <div className="size-5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          <span>Verifying secure connection...</span>
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 font-sans p-6 text-slate-100">
        <div className="max-w-xl w-full bg-slate-900/95 backdrop-blur-xl border border-slate-800/90 rounded-3xl p-8 sm:p-10 shadow-2xl space-y-6 text-center">
          <div className="size-16 rounded-2xl bg-blue-600/10 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto shadow-inner">
            <Lock className="size-8" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white whitespace-nowrap">
              Dr. Ghule Dental Care & Root Canal Centre
            </h1>
            <p className="text-xs text-slate-400 mt-1.5 font-medium">
              Private Clinical Software · Authorized Practice Access Only
            </p>
          </div>
          <form onSubmit={handleUnlock} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <KeyRound className="size-3.5 text-blue-400" />
                Clinic Access Key
              </label>
              <input
                type="password"
                required
                autoFocus
                placeholder="••••••••••••"
                value={enteredPass}
                onChange={(e) => {
                  setEnteredPass(e.target.value);
                  setPassError(false);
                }}
                className="w-full rounded-2xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-sm text-white outline-none focus:border-blue-500 transition-colors tracking-widest font-mono"
              />
            </div>
            {passError && (
              <div className="flex items-center gap-1.5 text-rose-400 text-xs font-bold bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl">
                <AlertCircle className="size-4 shrink-0" />
                <span>Incorrect credentials. Unauthorized access prohibited.</span>
              </div>
            )}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 py-3 text-xs font-extrabold text-white shadow-lg shadow-blue-600/20 transition-all cursor-pointer"
            >
              <ShieldCheck className="size-4" />
              Unlock Practice Workspace
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <>
      <GlobalSpotlightSearch />
      {children}
    </>
  );
}

function ClinicCloudSyncBadge() {
  const [syncState, setSyncState] = useState<"synced" | "syncing" | "offline" | "pending">("synced");
  const [pendingCount, setPendingCount] = useState(0);

  const checkQueue = () => {
    try {
      const q = localStorage.getItem("clinic_pending_sync_queue");
      const parsed = q ? JSON.parse(q) : [];
      setPendingCount(parsed.length);
      if (!navigator.onLine) {
        setSyncState("offline");
      } else if (parsed.length > 0) {
        setSyncState("pending");
      } else {
        setSyncState("synced");
      }
    } catch {
      setPendingCount(0);
    }
  };

  const flushPendingQueue = async () => {
    if (!navigator.onLine) return;
    const { getPendingSyncQueue, processSyncQueue } = await import("../lib/clinicStore");
    const queue = getPendingSyncQueue();
    if (queue.length === 0) return;

    setSyncState("syncing");
    try {
      await processSyncQueue();
    } finally {
      checkQueue();
    }
  };

  useEffect(() => {
    checkQueue();
    const handleOnline = () => { flushPendingQueue(); window.dispatchEvent(new Event("clinic_network_online")); };
    const handleOffline = () => setSyncState("offline");
    const handleSyncing = () => {
      setSyncState("syncing");
      setTimeout(() => checkQueue(), 1500);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("clinic_patients_updated", handleSyncing);
    window.addEventListener("clinic_bills_updated", handleSyncing);
    window.addEventListener("clinic_receipts_updated", handleSyncing);
    window.addEventListener("clinic_sync_queue_cleared", checkQueue);
    window.addEventListener("storage", checkQueue);

    const interval = setInterval(checkQueue, 5000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("clinic_patients_updated", handleSyncing);
      window.removeEventListener("clinic_bills_updated", handleSyncing);
      window.removeEventListener("clinic_receipts_updated", handleSyncing);
      window.removeEventListener("clinic_sync_queue_cleared", checkQueue);
      window.removeEventListener("storage", checkQueue);
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="fixed top-2.5 right-3.5 z-40 hidden sm:flex items-center no-print">
      {syncState === "synced" && (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50/90 border border-emerald-200 text-emerald-800 text-[10px] font-bold shadow-2xs backdrop-blur-xs select-none">
          <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
          <CloudCheck className="size-3 text-emerald-600" />
          <span>Cloud 100% Synced</span>
        </div>
      )}
      {syncState === "syncing" && (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50/90 border border-amber-300 text-amber-900 text-[10px] font-bold shadow-2xs backdrop-blur-xs select-none">
          <RefreshCw className="size-3 text-amber-600 animate-spin" />
          <span>Syncing Data...</span>
        </div>
      )}
      {syncState === "pending" && (
        <button 
          onClick={() => { flushPendingQueue(); window.dispatchEvent(new Event("clinic_network_online")); }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50/90 border border-indigo-300 text-indigo-800 text-[10px] font-bold shadow-2xs backdrop-blur-xs cursor-pointer hover:bg-indigo-100 transition-colors"
          title="Click to force sync pending records to cloud"
        >
          <CloudCheck className="size-3 text-indigo-600" />
          <span>Sync Pending ({pendingCount})</span>
        </button>
      )}
      {syncState === "offline" && (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50/90 border border-rose-300 text-rose-800 text-[10px] font-bold shadow-2xs backdrop-blur-xs select-none">
          <WifiOff className="size-3 text-rose-600" />
          <span>Offline ({pendingCount} pending)</span>
        </div>
      )}
    </div>
  );
}

function RootComponent() {
  const context = Route.useRouteContext();
  const activeQueryClient = context?.queryClient || defaultQueryClient;
  return (
    <QueryClientProvider client={activeQueryClient}>
      <AuthProvider>
        <ClinicSecurityGatekeeper>
          <ClinicCloudSyncBadge />
          <Outlet />
          <GlobalVoiceTyping />
        </ClinicSecurityGatekeeper>
      </AuthProvider>
    </QueryClientProvider>
  );
}