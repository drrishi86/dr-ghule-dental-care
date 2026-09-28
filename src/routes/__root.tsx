import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useLocation,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X, Stethoscope, LogOut } from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider, useAuth } from "../lib/auth";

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
      { name: "viewport", content: "width=device-width, initial-scale=1" },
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
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MobileNavigationWrapper>
          <Outlet />
        </MobileNavigationWrapper>
      </AuthProvider>
    </QueryClientProvider>
  );
}

// Mobile-friendly wrapper that provides a top mobile header and hamburger drawer for authenticated routes
function MobileNavigationWrapper({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const isLoginPage = location.pathname === "/";

  // Auto close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Mobile Header Bar (Visible on mobile screens < 768px) */}
      <div className="md:hidden flex items-center justify-between border-b border-border bg-card px-4 py-3 sticky top-0 z-40 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shadow-xs">
            DG
          </div>
          <div>
            <h1 className="font-bold text-xs text-foreground leading-tight">Dr. Ghule Dental Care</h1>
            <p className="text-[10px] text-muted-foreground">Practice Manager</p>
          </div>
        </div>

        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-xl bg-muted/60 text-foreground hover:bg-muted transition cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {/* Mobile Slide-out Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Drawer (Slides in from left) */}
      <div
        className={`md:hidden fixed inset-y-0 left-0 z-50 w-72 bg-card border-r border-border shadow-2xl transform transition-transform duration-300 ease-in-out flex flex-col ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border p-4">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm shadow-xs">
              DG
            </div>
            <div>
              <h2 className="font-bold text-xs text-foreground">Dr. Ghule Dental Care</h2>
              <p className="text-[10px] text-muted-foreground">Root Canal & Implant Centre</p>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1 text-xs">
          <MobileNavLink to="/dashboard" label="Dashboard" />
          <MobileNavLink to="/registration" label="Registration & Directory" />
          <MobileNavLink to="/appointments" label="Appointments" />
          <MobileNavLink to="/clinical-records" label="Clinical Records" />
          <MobileNavLink to="/reports" label="Reports & X-rays" />
          <MobileNavLink to="/prescriptions" label="Prescriptions" />
          <MobileNavLink to="/treatment-plan" label="Treatment Plan" />
          <MobileNavLink to="/workdone" label="Workdone & Post-Op" />
          <MobileNavLink to="/billing" label="Billing & Receipts" />
          <MobileNavLink to="/complete-report" label="Complete Patient Dossier" />
          <MobileNavLink to="/master-entries" label="Master Entries" />
          <MobileNavLink to="/expenses" label="Clinic Expenses & Payroll" />
          <MobileNavLink to="/analysis" label="Financial & Clinical Analysis" />
        </div>

        <div className="p-3 border-t border-border">
          <Link
            to="/"
            onClick={() => {
              localStorage.removeItem("clinic_session");
              localStorage.removeItem("clinic_user_session");
            }}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-destructive/10 text-destructive py-2.5 text-xs font-bold hover:bg-destructive/20 transition cursor-pointer"
          >
            <LogOut className="size-4" />
            Sign Out
          </Link>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">{children}</div>
    </div>
  );
}

function MobileNavLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl font-semibold text-foreground hover:bg-primary/10 hover:text-primary transition"
    >
      <Stethoscope className="size-4 text-primary" />
      <span>{label}</span>
    </Link>
  );
}