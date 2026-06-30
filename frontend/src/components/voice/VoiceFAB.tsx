import React, { useState, useEffect, useCallback } from 'react';
import { Mic } from 'lucide-react';

interface VoiceFABProps {
  onTranscript: (text: string) => void;
}

export const VoiceFAB: React.FC<VoiceFABProps> = ({ onTranscript }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);

  useEffect(() => {
    // Initialize Web Speech API
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognizer = new SpeechRecognition();
      recognizer.continuous = false;
      recognizer.interimResults = false;
      recognizer.lang = 'en-US';

      recognizer.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        if (text) {
          onTranscript(text);
        }
        setIsRecording(false);
      };

      recognizer.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(false);
      };

      recognizer.onend = () => {
        setIsRecording(false);
      };

      setRecognition(recognizer);
    }
  }, [onTranscript]);

  const toggleRecording = useCallback(() => {
    if (!recognition) {
      alert('Speech recognition is not supported in your browser.');
      return;
    }

    if (isRecording) {
      recognition.stop();
      setIsRecording(false);
    } else {
      try {
        recognition.start();
        setIsRecording(true);
      } catch (e) {
        console.error("Failed to start speech recognition", e);
      }
    }
  }, [isRecording, recognition]);

  return (
    <button
      type="button"
      onClick={toggleRecording}
      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-300 shadow-lg border ${
        isRecording 
          ? 'bg-red-500/20 text-red-400 border-red-500/50 hover:bg-red-500/30' 
          : 'glass text-gray-400 hover:text-white border-white/10 hover:border-white/20 hover:bg-white/5'
      }`}
    >
      {isRecording ? (
        <span className="relative flex h-5 w-5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
          <Mic className="relative inline-flex rounded-full h-5 w-5" />
        </span>
      ) : (
        <Mic className="w-5 h-5" />
      )}
    </button>
  );
};
