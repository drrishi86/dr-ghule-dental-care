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
          const audioFile = formData.get("file");
          const lang = formData.get("language") || "en";

          if (!audioFile) {
            return new Response(
              JSON.stringify({ error: "No audio file provided" }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          // Groq API साठी फॉर्म डेटा तयार करणे
          const groqFormData = new FormData();
          groqFormData.append("file", audioFile);
          groqFormData.append("model", "whisper-large-v3");
          groqFormData.append("response_format", "verbose_json");
          if (lang === "mr") {
            groqFormData.append("language", "mr");
          }

          // क्लिनिकल प्रॉम्ट ज्यामुळे विस्परला संदर्भ मिळून अचूकता वाढते
          groqFormData.append(
            "prompt",
            "Root Canal Treatment, RCT, EdgeEndo, EndoArch, NaOCl, EDTA, Sealapex, Bioceramic, Palodent V3, Z350 XT, Composite, Tooth #46, Implant, GBR, Extraction, Hypertension, Diabetes, Amoxiclav."
          );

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
            console.error("Groq API error:", errText);
            return new Response(
              JSON.stringify({ error: "Transcription failed from upstream AI" }),
              { status: response.status, headers: { "Content-Type": "application/json" } }
            );
          }

          const data = await response.json();
          return new Response(JSON.stringify({ text: data.text || "" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error: any) {
          console.error("Transcribe server handler error:", error);
          return new Response(
            JSON.stringify({ error: error?.message || "Internal server error" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});