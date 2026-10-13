import { useState, useEffect, useRef } from "react";
import { Mic, MicOff } from "lucide-react";

export function GlobalVoiceTyping() {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const recognitionRef = useRef<any>(null);
  
  // युझरने शेवटच्या ज्या इनपुट बॉक्सवर क्लिक केले होते तो लक्षात ठेवण्यासाठी Ref
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    // युझर ज्या ज्या इनपुट किंवा टेक्स्टएरियावर क्लिक करेल, तो रेकॉर्ड ठेवणे
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA") &&
        !(target as HTMLInputElement).disabled &&
        !(target as HTMLInputElement).readOnly
      ) {
        lastFocusedInputRef.current = target as HTMLInputElement | HTMLTextAreaElement;
      }
    };

    document.addEventListener("focusin", handleFocusIn);

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return () => {
        document.removeEventListener("focusin", handleFocusIn);
      };
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN"; // भारतीय इंग्रजीसाठी

    recognition.onresult = (event: any) => {
      let currentTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          currentTranscript += event.results[i][0].transcript + " ";
        }
      }

      if (currentTranscript.trim()) {
        // आधी शेवटचा फोकस केलेला इनपुट बॉक्स वापरणे
        const targetEl = lastFocusedInputRef.current || (document.activeElement as HTMLInputElement | HTMLTextAreaElement);

        if (
          targetEl &&
          (targetEl.tagName === "INPUT" || targetEl.tagName === "TEXTAREA") &&
          !targetEl.disabled &&
          !targetEl.readOnly
        ) {
          const start = targetEl.selectionStart || targetEl.value.length;
          const end = targetEl.selectionEnd || targetEl.value.length;
          const textBefore = targetEl.value.substring(0, start);
          const textAfter = targetEl.value.substring(end);

          const newText =
            textBefore +
            (textBefore && !textBefore.endsWith(" ") ? " " : "") +
            currentTranscript.trim() +
            " " +
            textAfter;

          // React State अपडेट होण्यासाठी
          const nativeSetter = Object.getOwnPropertyDescriptor(
            window[targetEl.tagName === "INPUT" ? "HTMLInputElement" : "HTMLTextAreaElement"].prototype,
            "value"
          )?.set;

          if (nativeSetter) {
            nativeSetter.call(targetEl, newText);
          } else {
            targetEl.value = newText;
          }

          targetEl.dispatchEvent(new Event("input", { bubbles: true }));
          targetEl.dispatchEvent(new Event("change", { bubbles: true }));
          
          // कर्सर पुन्हा त्या बॉक्समध्ये सक्रिय ठेवणे
          targetEl.focus();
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

    return () => {
      document.removeEventListener("focusin", handleFocusIn);
    };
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
        // मायक्रोफोन सुरू होताच कर्सर पुन्हा मूळ बॉक्समध्ये नेणे
        if (lastFocusedInputRef.current) {
          lastFocusedInputRef.current.focus();
        }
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
        // 👈 onMouseDown द्वारे कर्सर बॉक्समधून सुटणे (blur होणे) रोखले जाईल
        onMouseDown={(e) => {
          e.preventDefault();
        }}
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