// Speech-to-text in the browser, shared by live sessions and mock interviews.

export type SttInfo = { provider: "deepgram" | "browser"; token?: string; error?: string; warning?: string };
export type Speech = { stop: () => void };
export type SpeechHandlers = {
  onFinal: (text: string) => void;
  onInterim: (text: string) => void;
  /** The speaker paused. */
  onPause?: () => void;
  onError: (message: string) => void;
};

// Minimal typing for Chrome's built-in speech recognition (not in every TS DOM lib).
type SpeechRec = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

export const inDesktopApp = () => "dragonDesktop" in window;

export const fetchStt = () => fetch("/api/live/stt-token").then((r) => r.json()) as Promise<SttInfo>;

/** Why listening isn't possible without Deepgram, or null when Chrome's built-in recognition will do. */
export function needsDeepgram(info: SttInfo, source: "mic" | "meeting") {
  // Chrome's built-in speech recognition does not work inside the desktop app.
  if (info.provider === "deepgram" || (source === "mic" && !inDesktopApp())) return null;
  if (info.warning) return "Deepgram rejected the key, so Dragon can't listen. Check DEEPGRAM_API_KEY in .env (it needs the Member role or higher).";
  return inDesktopApp()
    ? "Listening needs a Deepgram key. Add DEEPGRAM_API_KEY to .env. Until then, you can type instead."
    : "Listening to a meeting needs Deepgram. Add DEEPGRAM_API_KEY to .env, or switch to Microphone.";
}

export const openMicrophone = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });

export function startBrowserSpeech({ onFinal, onInterim, onPause, onError }: SpeechHandlers): Speech {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) throw new Error("This browser has no built-in speech recognition. Use Google Chrome, or add DEEPGRAM_API_KEY.");
  let stopped = false;
  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = "en-US";
  rec.onresult = (e) => {
    if (stopped) return;
    let live = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) {
        onFinal(r[0].transcript);
        onPause?.();
      } else live += r[0].transcript;
    }
    onInterim(live);
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed") onError("Microphone permission was denied. Allow it in the address bar and try again.");
    else if (e.error !== "no-speech" && e.error !== "aborted") onError(`Speech recognition error: ${e.error}`);
  };
  // Chrome stops recognition after a silence; restart while we are still listening.
  rec.onend = () => {
    if (stopped) return;
    try {
      rec.start();
    } catch {}
  };
  rec.start();
  return {
    stop: () => {
      stopped = true;
      rec.stop();
    },
  };
}

export function startDeepgramSpeech(audio: MediaStream, token: string, { onFinal, onInterim, onPause, onError }: SpeechHandlers): Speech {
  const params = new URLSearchParams({
    model: "nova-3",
    smart_format: "true",
    interim_results: "true",
    endpointing: "350",
    utterance_end_ms: "1200",
    vad_events: "true",
  });
  let stopped = false;
  let recorder: MediaRecorder | null = null;
  const ws = new WebSocket(`wss://api.deepgram.com/v1/listen?${params}`, ["bearer", token]);
  ws.onopen = () => {
    if (stopped) return;
    recorder = new MediaRecorder(audio, { mimeType: "audio/webm;codecs=opus" });
    recorder.ondataavailable = (e) => {
      if (!stopped && e.data.size > 0 && ws.readyState === WebSocket.OPEN) ws.send(e.data);
    };
    recorder.start(250);
  };
  ws.onmessage = (msg) => {
    if (stopped) return;
    const data = JSON.parse(String(msg.data));
    if (data.type === "Results") {
      const text: string = data.channel?.alternatives?.[0]?.transcript ?? "";
      if (data.is_final) {
        onFinal(text);
        if (data.speech_final) onPause?.();
      } else onInterim(text);
    } else if (data.type === "UtteranceEnd") onPause?.();
  };
  ws.onerror = () => !stopped && onError("Lost connection to the transcription service.");
  ws.onclose = (e) => {
    if (!stopped && e.code !== 1000) onError(`Transcription stopped (code ${e.code}). Start listening again to reconnect.`);
  };
  return {
    stop: () => {
      stopped = true;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "CloseStream" }));
      ws.close();
    },
  };
}

/** localStorage that never throws (private windows, blocked storage). */
export const store = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string | null) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {}
  },
};
export const pausedKey = (interviewId: string) => `dragon-paused-${interviewId}`;
