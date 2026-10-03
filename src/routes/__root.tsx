import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Lock, ShieldCheck, KeyRound, AlertCircle } from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "../lib/auth";

const CLINIC_ACCESS_TOKEN_KEY = "clinic_portal_unlocked";
const ADMIN_PASSWORD_KEY = "clinic_admin_password";
const STAFF_PIN_KEY = "clinic_staff_pin";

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
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="clay-btn inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-2.5 font-display text-sm font-bold text-primary-foreground"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-2xl border border-input bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Go home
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
        content: "width=1366, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes",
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
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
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
    <html lang="en" className="min-w-[1366px]">
      <head>
        <HeadContent />
      </head>
      <body className="min-w-[1366px] overflow-x-auto bg-background text-foreground antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function ClinicSecurityGatekeeper({ children }: { children: ReactNode }) {
  const [isUnlocked, setIsUnlocked] = useState<boolean | null>(null);
  const [enteredPass, setEnteredPass] = useState("");
  const [passError, setPassError] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const token = sessionStorage.getItem(CLINIC_ACCESS_TOKEN_KEY);
      if (token === "true") {
        setIsUnlocked(true);
      } else {
        setIsUnlocked(false);
      }
    }
  }, []);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    // 2-Tier Password System
    const adminPass = localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
    const staffPass = localStorage.getItem(STAFF_PIN_KEY) || "CLINIC123";

    // Grant access if they enter EITHER the Staff PIN or the Admin Passphrase
    if (enteredPass.trim() === adminPass.trim() || enteredPass.trim() === staffPass.trim()) {
      sessionStorage.setItem(CLINIC_ACCESS_TOKEN_KEY, "true");
      setIsUnlocked(true);
      setPassError(false);
    } else {
      setPassError(true);
    }
  };

  if (isUnlocked === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-100 font-sans">
        <div className="flex items-center gap-2 text-sm font-bold">
          <div className="size-5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          <span>Securing practice workspace...</span>
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 font-sans p-6 text-slate-100">
        <div className="max-w-md w-full bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6 text-center">
          <div className="size-16 rounded-2xl bg-blue-600/10 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto shadow-inner">
            <Lock className="size-8" />
          </div>

          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              Dr. Ghule Dental Care & Root Canal Centre
            </h1>
            <p className="text-xs text-slate-400 mt-1 font-medium">
              Private Clinical Software · Authorized Practice Access Only
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <KeyRound className="size-3.5 text-blue-400" />
                Staff PIN or Admin Passphrase
              </label>
              <input
                type="password"
                required
                autoFocus
                placeholder="Enter authorized credentials"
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

          <div className="text-[11px] text-slate-500 font-medium space-y-1 bg-slate-800/50 p-3 rounded-xl border border-slate-800 text-left">
            <p className="flex justify-between">
              <span>Front Desk / Staff PIN:</span>
              <code className="text-slate-300 font-mono font-bold">CLINIC123</code>
            </p>
            <p className="flex justify-between">
              <span>Owner Admin Passphrase:</span>
              <code className="text-slate-300 font-mono font-bold">ADMIN123</code>
            </p>
            <p className="text-[9px] text-slate-500 italic text-center pt-1.5 mt-1.5 border-t border-slate-700/50">
              Only the Admin Passphrase can delete clinical records.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ClinicSecurityGatekeeper>
          <Outlet />
        </ClinicSecurityGatekeeper>
      </AuthProvider>
    </QueryClientProvider>
  );
}