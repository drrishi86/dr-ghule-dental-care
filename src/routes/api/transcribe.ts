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
          groqFormData.append("model", "whisper-large-v3");
          groqFormData.append("response_format", "verbose_json");
          groqFormData.append("temperature", "0");

          if (lang === "mr") {
            groqFormData.append("language", "mr");
            // 🌟 SQA FIX: Conversational Code-Switched Prompt. Whisper fails on word lists. It needs a natural sentence to stabilize its language model context.
            groqFormData.append(
              "prompt",
              "नमस्कार, डॉ. घुले डेंटल केअरमध्ये आपले स्वागत आहे. पेशंटला Grossly Decayed Root Piece आणि Dilaceration चा त्रास आहे, त्यामुळे Root Canal Treatment (RCT) किंवा Extraction करावे लागेल. IOPA X-Ray काढून Composite Restoration करूया."
            );
          } else {
            groqFormData.append("language", "en");
            groqFormData.append(
              "prompt",
              "Hello, welcome to Dr. Ghule Dental Care. The patient has a grossly decayed root piece and dilaceration, requiring Root Canal Treatment (RCT) or extraction. Let's take an IOPA X-Ray and do a composite restoration."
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