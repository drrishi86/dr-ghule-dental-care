import { useState, useEffect, useRef } from "react";
import { Mic, MicOff } from "lucide-react";

export function GlobalVoiceTyping() {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // ब्राउझरमधील Speech Recognition तपासणे
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN"; // भारतीय इंग्रजी उच्चार अचूक ओळखण्यासाठी

    recognition.onresult = (event: any) => {
      let currentTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          currentTranscript += event.results[i][0].transcript + " ";
        }
      }

      if (currentTranscript.trim()) {
        const activeEl = document.activeElement as HTMLInputElement | HTMLTextAreaElement;

        // कर्सर सध्या ज्या इनपुट बॉक्स किंवा टेक्स्टएरियामध्ये आहे, तिथे मजकूर लिहिणे
        if (
          activeEl &&
          (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA") &&
          !activeEl.disabled &&
          !activeEl.readOnly
        ) {
          const start = activeEl.selectionStart || activeEl.value.length;
          const end = activeEl.selectionEnd || activeEl.value.length;
          const textBefore = activeEl.value.substring(0, start);
          const textAfter = activeEl.value.substring(end);

          const newText = textBefore + (textBefore && !textBefore.endsWith(" ") ? " " : "") + currentTranscript.trim() + " " + textAfter;

          // React state ला बदल समजावा म्हणून नेटिव्ह व्हॅल्यू सेटर वापरणे
          const nativeSetter = Object.getOwnPropertyDescriptor(
            window[activeEl.tagName === "INPUT" ? "HTMLInputElement" : "HTMLTextAreaElement"].prototype,
            "value"
          )?.set;

          if (nativeSetter) {
            nativeSetter.call(activeEl, newText);
          } else {
            activeEl.value = newText;
          }

          // React साठी इनपुट इव्हेंट ट्रिगर करणे
          activeEl.dispatchEvent(new Event("input", { bubbles: true }));
          activeEl.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    };

    recognition.onerror = (event: any) => {
      console.warn("Speech recognition error:", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.error("Mic start error:", err);
      }
    }
  };

  if (!isSupported) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[9999] flex items-center gap-2 font-sans select-none">
      {isListening && (
        <span className="bg-rose-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg animate-pulse flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-white animate-ping" />
          Listening (बोलणे चालू ठेवा)...
        </span>
      )}
      <button
        type="button"
        onClick={toggleListening}
        title={isListening ? "Stop Voice Typing" : "Start Voice Typing (Click on any box and speak)"}
        className={`size-12 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 cursor-pointer ${
          isListening
            ? "bg-rose-600 text-white scale-110 ring-4 ring-rose-300"
            : "bg-indigo-600 hover:bg-indigo-700 text-white hover:scale-105"
        }`}
      >
        {isListening ? <MicOff className="size-5" /> : <Mic className="size-5" />}
      </button>
    </div>
  );
}