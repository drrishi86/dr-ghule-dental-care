import { createClient } from "@supabase/supabase-js";

// External Supabase project owned by the user. Values are read from
// VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY when set, with the user's own
// project credentials as defaults so the app works out of the box.
// The anon key is publishable and safe to ship in the browser bundle.
const supabaseUrl =
  import.meta.env["VITE_SUPABASE_URL"] ?? "https://nxvsjgcfgqtnahrfloxf.supabase.co";
const supabaseAnonKey =
  import.meta.env["VITE_SUPABASE_ANON_KEY"] ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im54dnNqZ2NmZ3F0bmFocmZsb3hmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkzODQ5NjcsImV4cCI6MjEwNDk2MDk2N30.iVAJ5ITVAokkY0YY_0NphwrwVGmyc9XBevFDQH9GULg";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type StaffRole = "dentist" | "receptionist";
