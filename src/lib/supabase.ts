import { createClient } from "@supabase/supabase-js";

export type StaffRole = "dentist" | "receptionist";

const envUrl = import.meta.env.VITE_SUPABASE_URL;
const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!envUrl || !envAnonKey || envUrl.includes("placeholder") || envAnonKey.includes("placeholder")) {
    console.error("FATAL SECURITY ERROR: Supabase Credentials Missing in Environment Variables.");
}

export const supabase = createClient(envUrl, envAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});