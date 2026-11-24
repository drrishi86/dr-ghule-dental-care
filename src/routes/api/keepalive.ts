import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/api/keepalive")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { data, error } = await supabase.rpc("ping_keep_alive");
          if (error) {
            console.error("Supabase keep-alive error:", error);
            return new Response(
              JSON.stringify({ ok: false, error: error.message }),
              {
                status: 500,
                headers: {
                  "Content-Type": "application/json",
                  "Cache-Control": "no-store",
                },
              }
            );
          }

          return new Response(
            JSON.stringify({
              ok: true,
              status: "supabase-active",
              result: data,
              checkedAt: new Date().toISOString(),
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json",
                "Cache-Control": "no-store",
              },
            }
          );
        } catch (err: any) {
          console.error("Keep-alive route exception:", err);
          return new Response(
            JSON.stringify({ ok: false, error: err?.message || "Internal server error" }),
            {
              status: 500,
              headers: {
                "Content-Type": "application/json",
                "Cache-Control": "no-store",
              },
            }
          );
        }
      },
    },
  },
});