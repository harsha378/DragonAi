// Speech-to-text in the browser, shared by live sessions and mock interviews.

export type SttInfo = { provider: "openai" | "browser"; token?: string; error?: string; warning?: string };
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

/** Why listening isn't possible without an OpenAI key, or null when Chrome's built-in recognition will do. */
export function needsSpeechKey(info: SttInfo, source: "mic" | "meeting") {
  // Chrome's built-in speech recognition does not work inside the desktop app.
  if (info.provider === "openai" || (source === "mic" && !inDesktopApp())) return null;
  if (info.warning) return "OpenAI rejected the key, so Dragon can't listen. Check OPENAI_API_KEY in .env.";
  return inDesktopApp()
    ? "Listening needs an OpenAI key. Add OPENAI_API_KEY to .env. Until then, you can type instead."
    : "Listening to a meeting needs OpenAI. Add OPENAI_API_KEY to .env, or switch to Microphone.";
}

export const openMicrophone = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });

export function startBrowserSpeech({ onFinal, onInterim, onPause, onError }: SpeechHandlers): Speech {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) throw new Error("This browser has no built-in speech recognition. Use Google Chrome, or add OPENAI_API_KEY.");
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

export function startOpenAISpeech(audio: MediaStream, token: string, { onFinal, onInterim, onPause, onError }: SpeechHandlers): Speech {
  let stopped = false;
  let ctx: AudioContext | null = null;
  let node: ScriptProcessorNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  const partial: Record<string, string> = {};
  const ws = new WebSocket("wss://api.openai.com/v1/realtime?intent=transcription", ["realtime", `openai-insecure-api-key.${token}`]);

  ws.onopen = () => {
    if (stopped) return;
    // The Realtime API takes 24 kHz 16-bit PCM, base64-encoded.
    ctx = new AudioContext({ sampleRate: 24000 });
    source = ctx.createMediaStreamSource(audio);
    node = ctx.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = (e) => {
      if (stopped || ws.readyState !== WebSocket.OPEN) return;
      const f32 = e.inputBuffer.getChannelData(0);
      const bytes = new Uint8Array(f32.length * 2);
      const view = new DataView(bytes.buffer);
      for (let i = 0; i < f32.length; i++) view.setInt16(i * 2, Math.max(-1, Math.min(1, f32[i])) * 0x7fff, true);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      ws.send(JSON.stringify({ type: "input_audio_buffer.append", audio: btoa(bin) }));
    };
    source.connect(node);
    node.connect(ctx.destination); // required for onaudioprocess to fire; the output buffer is silent
  };
  ws.onmessage = (msg) => {
    if (stopped) return;
    const data = JSON.parse(String(msg.data));
    if (data.type === "conversation.item.input_audio_transcription.delta") {
      partial[data.item_id] = (partial[data.item_id] ?? "") + (data.delta ?? "");
      onInterim(partial[data.item_id]);
    } else if (data.type === "conversation.item.input_audio_transcription.completed") {
      delete partial[data.item_id];
      const text = String(data.transcript ?? "").trim();
      if (text) onFinal(text);
      onInterim("");
      onPause?.();
    } else if (data.type === "error") {
      onError(data.error?.message ?? "The transcription service reported an error.");
    }
  };
  ws.onerror = () => !stopped && onError("Lost connection to the transcription service.");
  ws.onclose = (e) => {
    if (!stopped && e.code !== 1000) onError(`Transcription stopped (code ${e.code}). Start listening again to reconnect.`);
  };
  return {
    stop: () => {
      stopped = true;
      node?.disconnect();
      source?.disconnect();
      void ctx?.close();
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
