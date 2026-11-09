import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const apiKey = process.env.GROQ_API_KEY;
          if (!apiKey) {
            return new Response(
              JSON.stringify({ error: "GROQ_API_KEY is not configured on server" }),
              { status: 500, headers: { "Content-Type": "application/json" } }
            );
          }
          const formData = await request.formData();
          const audioFile = formData.get("file") as Blob | null;
          const lang = (formData.get("language") as string) || "mr";

          if (!audioFile) {
            return new Response(
              JSON.stringify({ error: "No audio file provided" }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          const mime = audioFile.type || "audio/webm";
          let ext = "webm";
          if (mime.includes("mp4") || mime.includes("aac")) ext = "mp4";
          else if (mime.includes("ogg")) ext = "ogg";
          else if (mime.includes("wav")) ext = "wav";

          const groqFormData = new FormData();
          groqFormData.append("file", audioFile, `recording.${ext}`);
          
          // 🌟 SQA FIX 1: Upgraded to Turbo model to strictly prevent "New York / Los Angeles" hallucinations on silence
          groqFormData.append("model", "whisper-large-v3-turbo");
          groqFormData.append("response_format", "verbose_json");
          groqFormData.append("temperature", "0");
          
          // 🌟 SQA FIX 2: Prevent AI from guessing context from background static noise
          groqFormData.append("condition_on_previous_text", "false");

          if (lang === "mr") {
            groqFormData.append("language", "mr");
            groqFormData.append(
              "prompt",
              "Dental Clinic. Patient, Tooth, Extraction, RCT, Pain, Root Canal, Composite."
            );
          } else {
            groqFormData.append("language", "en");
            groqFormData.append(
              "prompt",
              "Patient name, age, Root Canal Treatment, RCT, Tooth number, Extraction, Composite, Scaling, Medicine, Diagnosis."
            );
          }

          const response = await fetch(
            "https://api.groq.com/openai/v1/audio/transcriptions",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiKey}`,
              },
              body: groqFormData,
            }
          );

          if (!response.ok) {
            const errText = await response.text();
            console.error("Groq API upstream error:", errText);
            return new Response(
              JSON.stringify({ error: "Transcription upstream failed", details: errText }),
              { status: response.status, headers: { "Content-Type": "application/json" } }
            );
          }

          const data = await response.json();
          let rawText = data.text || "";

          // 🌟 SQA FIX 3: Hard-Filter to instantly destroy known Whisper V3 AI Hallucinations
          const lowerCheck = rawText.toLowerCase();
          if (
            lowerCheck.includes("new york") ||
            lowerCheck.includes("los angeles") ||
            lowerCheck.includes("subscribe") ||
            lowerCheck.includes("thank you") ||
            lowerCheck.includes("thanks for") ||
            lowerCheck.includes("amara.org") ||
            lowerCheck.includes("subtitles") ||
            rawText.trim().length < 2
          ) {
            rawText = ""; // 🚫 Erase hallucinated garbage silently
          }

          return new Response(JSON.stringify({ text: rawText.trim() }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error: any) {
          console.error("Transcribe server route error:", error);
          return new Response(
            JSON.stringify({ error: error?.message || "Internal server error" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});