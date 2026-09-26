import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — ClinicDesk" },
      {
        name: "description",
        content: "Sign in to your dental clinic dashboard: appointments, patients and billing.",
      },
      { property: "og:title", content: "Sign in — ClinicDesk" },
      {
        property: "og:description",
        content: "Sign in to your dental clinic dashboard: appointments, patients and billing.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { signIn, session, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && session) {
    navigate({ to: "/dashboard", replace: true });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const { error: signInError } = await signIn(email.trim(), password);
    setSubmitting(false);
    if (signInError) {
      setError(signInError);
    } else {
      navigate({ to: "/dashboard", replace: true });
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="clay-chip grid size-16 place-items-center rounded-3xl bg-primary font-display text-2xl font-bold text-primary-foreground">
            C
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-foreground">
            ClinicDesk
          </h1>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            Your dental practice, in one calm board
          </p>
        </div>

        {/* Card */}
        <form
          onSubmit={handleSubmit}
          className="clay-card mt-8 rounded-[2rem] bg-card p-7"
        >
          <h2 className="font-display text-xl font-bold text-foreground">Sign in</h2>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            Welcome back to the clinic
          </p>

          <div className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground"
              >
                Work email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dr.you@clinic.in"
                className="w-full rounded-2xl border border-input bg-secondary px-4 py-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-muted-foreground"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-input bg-secondary px-4 py-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </div>

            {error && (
              <p className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-xs font-bold text-destructive">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="clay-btn w-full rounded-2xl bg-primary px-4 py-3.5 font-display text-sm font-bold text-primary-foreground disabled:opacity-60"
            >
              {submitting ? "Signing in…" : "Sign in to clinic"}
            </button>
          </div>
        </form>

        <p className="mt-6 text-center text-xs font-semibold text-muted-foreground">
          Dentists and receptionists use the same sign-in — your role is applied
          automatically.
        </p>
      </div>
    </div>
  );
}
