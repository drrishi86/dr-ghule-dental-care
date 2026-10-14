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
          const lang = (formData.get("language") as string) || "en";

          if (!audioFile) {
            return new Response(
              JSON.stringify({ error: "No audio file provided" }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          // फाईलचे योग्य नाव आणि एक्सटेंशन निश्चित करणे
          const mime = audioFile.type || "audio/webm";
          let ext = "webm";
          if (mime.includes("mp4") || mime.includes("aac")) ext = "mp4";
          else if (mime.includes("ogg")) ext = "ogg";
          else if (mime.includes("wav")) ext = "wav";

          const groqFormData = new FormData();
          groqFormData.append("file", audioFile, `recording.${ext}`);
          groqFormData.append("model", "whisper-large-v3");
          groqFormData.append("response_format", "verbose_json");
          groqFormData.append("temperature", "0"); // कल्पकता नको, जे ऐकले तेच तंतोतंत लिहा

          if (lang === "mr") {
            groqFormData.append("language", "mr");
            // अस्खलित ग्रामीण मराठी आणि स्थानिक नावांचा कडक प्रॉम्प्ट
            groqFormData.append(
              "prompt",
              "रुग्णाचे नाव, वय, गाव, तक्रार, बाळासाहेब, शंकर, शिव, रुक्मिणी, पार्वती, रामकिशन, दात दुखणे, कीड लागली, सूज, तपासणी, औषध, अंबाजोगाई, बीड."
            );
          } else {
            groqFormData.append("language", "en");
            groqFormData.append(
              "prompt",
              "Root Canal Treatment, RCT, EdgeEndo, EndoArch, NaOCl, EDTA, Sealapex, Bioceramic, Palodent V3, Z350 XT, Composite, Tooth #46, Implant, GBR, Extraction, Hypertension, Diabetes, Amoxiclav."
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
          return new Response(JSON.stringify({ text: data.text || "" }), {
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