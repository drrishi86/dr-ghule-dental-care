import { createClient } from "@supabase/supabase-js";

export type StaffRole = "dentist" | "receptionist";

const envObj = import.meta.env as Record<string, string | undefined>;

const supabaseUrl = envObj["VITE_SUPABASE_URL"] || "https://placeholder-domain.supabase.co";
const supabaseAnonKey = envObj["VITE_SUPABASE_ANON_KEY"] || "placeholder-anon-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});