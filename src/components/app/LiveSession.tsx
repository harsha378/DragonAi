"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Eye, EyeOff, Loader2, Mic, MonitorUp, Send, Sparkles, Square, Zap } from "lucide-react";

type Mode = "answer" | "screen" | "chat";
type AnswerItem = { id: string; question: string; text: string; streaming: boolean; mode: Mode };
type Source = "mic" | "tab";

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

const MIN_WORDS_TO_AUTO_ANSWER = 4;
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function LiveSession({
  interviewId,
  initial,
  hasPdfResume,
  hasJobDescription,
}: {
  interviewId: string;
  initial: { id: string; question: string; answer: string }[];
  hasPdfResume: boolean;
  hasJobDescription: boolean;
}) {
  const [source, setSource] = useState<Source>("mic");
  const [listening, setListening] = useState(false);
  const [engine, setEngine] = useState<"deepgram" | "browser" | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [interim, setInterim] = useState("");
  const [pending, setPending] = useState("");
  const [autoAnswer, setAutoAnswer] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<AnswerItem[]>(() =>
    initial.map((q) => ({ id: q.id, question: q.question, text: q.answer, streaming: false, mode: "answer" as Mode })).reverse(),
  );

  const pendingRef = useRef("");
  const autoRef = useRef(true);
  const listeningRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const transcriptEnd = useRef<HTMLDivElement>(null);

  useEffect(() => void (autoRef.current = autoAnswer), [autoAnswer]);
  useEffect(() => transcriptEnd.current?.scrollIntoView({ block: "end" }), [lines, interim]);

  const ask = useCallback(
    async (question: string, mode: Mode = "answer", image?: string) => {
      const q = question.trim();
      if (!q && !image) return;
      if (mode === "answer") {
        pendingRef.current = "";
        setPending("");
      }
      const id = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const label = mode === "screen" ? `Screen${q ? `: ${q}` : ""}` : q;
      setAnswers((prev) => [{ id, question: label, text: "", streaming: true, mode }, ...prev]);
      const update = (fn: (a: AnswerItem) => AnswerItem) => setAnswers((prev) => prev.map((a) => (a.id === id ? fn(a) : a)));

      try {
        const res = await fetch("/api/live/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ interviewId, question: q, mode, image }),
        });
        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          update((a) => ({ ...a, text: `⚠ ${data.error ?? `Request failed (${res.status}).`}`, streaming: false }));
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          update((a) => ({ ...a, text: a.text + chunk }));
        }
        update((a) => ({ ...a, streaming: false }));
      } catch {
        update((a) => ({ ...a, text: a.text + "\n\n⚠ Connection lost.", streaming: false }));
      }
    },
    [interviewId],
  );

  const addFinal = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      setLines((prev) => [...prev.slice(-300), t]);
      setInterim("");
      pendingRef.current = `${pendingRef.current} ${t}`.trim();
      setPending(pendingRef.current);
    },
    [],
  );

  // The speaker paused: if auto-answer is on and enough was said, answer it.
  const onUtteranceEnd = useCallback(() => {
    if (autoRef.current && wordCount(pendingRef.current) >= MIN_WORDS_TO_AUTO_ANSWER) void ask(pendingRef.current);
  }, [ask]);

  const stop = useCallback(() => {
    listeningRef.current = false;
    setListening(false);
    setInterim("");
    try {
      if (recorderRef.current?.state !== "inactive") recorderRef.current?.stop();
    } catch {}
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "CloseStream" }));
    ws?.close();
    recRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    wsRef.current = null;
    recorderRef.current = null;
    recRef.current = null;
    streamRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const startBrowserEngine = useCallback(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) throw new Error("This browser has no built-in speech recognition. Use Google Chrome, or add DEEPGRAM_API_KEY.");
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          addFinal(r[0].transcript);
          onUtteranceEnd();
        } else live += r[0].transcript;
      }
      setInterim(live);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setError("Microphone permission was denied. Allow it in the address bar and try again.");
      else if (e.error !== "no-speech" && e.error !== "aborted") setError(`Speech recognition error: ${e.error}`);
    };
    // Chrome stops recognition after a silence; restart while we are still listening.
    rec.onend = () => {
      if (listeningRef.current && recRef.current === rec) {
        try {
          rec.start();
        } catch {}
      }
    };
    recRef.current = rec;
    rec.start();
  }, [addFinal, onUtteranceEnd]);

  const startDeepgram = useCallback(
    (audio: MediaStream, token: string) => {
      const params = new URLSearchParams({
        model: "nova-3",
        smart_format: "true",
        interim_results: "true",
        endpointing: "350",
        utterance_end_ms: "1200",
        vad_events: "true",
      });
      const ws = new WebSocket(`wss://api.deepgram.com/v1/listen?${params}`, ["bearer", token]);
      wsRef.current = ws;
      ws.onopen = () => {
        const recorder = new MediaRecorder(audio, { mimeType: "audio/webm;codecs=opus" });
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) ws.send(e.data);
        };
        recorder.start(250);
        recorderRef.current = recorder;
      };
      ws.onmessage = (msg) => {
        const data = JSON.parse(String(msg.data));
        if (data.type === "Results") {
          const text: string = data.channel?.alternatives?.[0]?.transcript ?? "";
          if (data.is_final) {
            addFinal(text);
            if (data.speech_final) onUtteranceEnd();
          } else setInterim(text);
        } else if (data.type === "UtteranceEnd") onUtteranceEnd();
      };
      ws.onerror = () => setError("Lost connection to the transcription service.");
      ws.onclose = (e) => {
        if (listeningRef.current && e.code !== 1000) setError(`Transcription stopped (code ${e.code}). Press Start listening to reconnect.`);
      };
    },
    [addFinal, onUtteranceEnd],
  );

  const start = useCallback(async () => {
    setError(null);
    try {
      const info = (await fetch("/api/live/stt-token").then((r) => r.json())) as { provider: "deepgram" | "browser"; token?: string; error?: string };
      if (info.error) throw new Error(info.error);

      if (info.provider === "browser") {
        if (source === "tab") throw new Error("Listening to a meeting tab needs Deepgram. Add DEEPGRAM_API_KEY to .env, or switch to Microphone.");
        listeningRef.current = true;
        setListening(true);
        setEngine("browser");
        startBrowserEngine();
        return;
      }

      let audio: MediaStream;
      if (source === "tab") {
        // Chrome only shares audio from a tab when "Also share tab audio" is ticked.
        const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        if (display.getAudioTracks().length === 0) {
          display.getTracks().forEach((t) => t.stop());
          throw new Error('No audio was shared. Pick the meeting tab and turn on "Also share tab audio".');
        }
        streamRef.current = display;
        audio = new MediaStream(display.getAudioTracks());
      } else {
        audio = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        streamRef.current = audio;
      }
      // If the user stops sharing from Chrome's own bar, stop listening too.
      streamRef.current.getTracks().forEach((t) => t.addEventListener("ended", () => listeningRef.current && stop()));

      listeningRef.current = true;
      setListening(true);
      setEngine("deepgram");
      startDeepgram(audio, info.token!);
    } catch (e) {
      stop();
      const err = e as Error & { name?: string };
      setError(
        err.name === "NotAllowedError"
          ? "Permission denied. Allow microphone or screen sharing in the browser and try again."
          : err.message || "Could not start listening.",
      );
    }
  }, [source, startBrowserEngine, startDeepgram, stop]);

  const captureScreen = useCallback(async () => {
    setError(null);
    let temp: MediaStream | null = null;
    try {
      // Reuse an active tab share if it has video; otherwise ask for a one-off capture.
      const active = streamRef.current?.getVideoTracks()[0];
      const stream = active ? new MediaStream([active]) : (temp = await navigator.mediaDevices.getDisplayMedia({ video: true }));
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((r) => setTimeout(r, 250));
      const scale = Math.min(1, 1600 / (video.videoWidth || 1600));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round((video.videoWidth || 1280) * scale);
      canvas.height = Math.round((video.videoHeight || 720) * scale);
      canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
      video.pause();
      const jpeg = canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
      void ask(typed, "screen", jpeg);
      setTyped("");
    } catch (e) {
      if ((e as Error).name !== "NotAllowedError") setError("Could not capture the screen.");
    } finally {
      temp?.getTracks().forEach((t) => t.stop());
    }
  }, [ask, typed]);

  // Keyboard shortcuts: Alt+H hide/show answers, Alt+A answer now, Alt+S explain screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "h") setHidden((v) => !v);
      else if (k === "a") void ask(pendingRef.current);
      else if (k === "s") void captureScreen();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ask, captureScreen]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      {/* Listening + transcript */}
      <section className="card flex min-h-[480px] flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-sm" role="radiogroup" aria-label="Audio source">
            {(
              [
                ["mic", "Microphone", Mic],
                ["tab", "Meeting tab", MonitorUp],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={source === id}
                disabled={listening}
                onClick={() => setSource(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition disabled:opacity-60 ${source === id ? "bg-white font-semibold text-brand-700 shadow-sm" : "text-slate-600"}`}
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
          {listening ? (
            <button type="button" onClick={stop} className="btn-ghost !py-2 text-red-600">
              <Square size={15} /> Stop
            </button>
          ) : (
            <button type="button" onClick={start} className="btn-primary !py-2">
              <Mic size={15} /> Start listening
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${listening ? "animate-pulse bg-emerald-500" : "bg-slate-300"}`} />
            {listening ? `Listening${engine === "browser" ? " (Chrome speech)" : " (Deepgram)"}` : "Not listening"}
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={autoAnswer} onChange={(e) => setAutoAnswer(e.target.checked)} className="accent-brand-600" />
            Auto-answer
          </label>
        </div>

        <div className="mt-3 flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700" aria-live="polite">
          {lines.length === 0 && !interim ? (
            <p className="text-slate-400">The transcript appears here. Start listening, or type a question below.</p>
          ) : (
            <>
              {lines.map((l, i) => (
                <p key={i} className="mb-1.5">
                  {l}
                </p>
              ))}
              {interim && <p className="text-slate-400">{interim}</p>}
            </>
          )}
          <div ref={transcriptEnd} />
        </div>

        {pending && (
          <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-800">
            <span className="font-semibold">Waiting to answer:</span> {pending}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => ask(pendingRef.current)} disabled={!pending} className="btn-ghost !py-2 disabled:opacity-50">
            <Zap size={15} /> Answer now
          </button>
          <button type="button" onClick={captureScreen} className="btn-ghost !py-2">
            <Camera size={15} /> Explain screen
          </button>
        </div>

        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(typed);
            setTyped("");
          }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type a question to test, e.g. Tell me about yourself"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
            maxLength={6000}
          />
          <button type="submit" disabled={!typed.trim()} className="btn-primary !px-3 !py-2 disabled:opacity-50" aria-label="Ask">
            <Send size={16} />
          </button>
        </form>

        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
        {(!hasPdfResume || !hasJobDescription) && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            For answers based on your real experience, {!hasPdfResume ? "upload your resume as a PDF" : ""}
            {!hasPdfResume && !hasJobDescription ? " and " : ""}
            {!hasJobDescription ? "paste the job description" : ""} on your <a href="/profile" className="underline">profile</a>.
          </p>
        )}
      </section>

      {/* Answers */}
      <section className="card flex min-h-[480px] flex-col p-5">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
            <Sparkles size={18} className="text-brand-600" /> Answers
          </h2>
          <button type="button" onClick={() => setHidden((v) => !v)} className="btn-ghost !px-3 !py-1.5 text-xs" aria-pressed={hidden}>
            {hidden ? <Eye size={14} /> : <EyeOff size={14} />} {hidden ? "Show" : "Hide"} <kbd className="ml-1 rounded bg-slate-100 px-1.5 font-mono text-[10px] text-slate-500">Alt+H</kbd>
          </button>
        </div>

        {hidden ? (
          <div className="mt-4 flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
            Answers hidden. Press Alt+H to show.
          </div>
        ) : answers.length === 0 ? (
          <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            <p className="font-medium text-slate-700">No answers yet</p>
            <p className="mt-1 max-w-sm">
              When a question is heard, Dragon answers here automatically. Shortcuts: <kbd className="font-mono">Alt+A</kbd> answer now, <kbd className="font-mono">Alt+S</kbd> explain screen.
            </p>
          </div>
        ) : (
          <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
            {answers.map((a) => (
              <article key={a.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{a.mode === "screen" ? "On screen" : "Question"}</p>
                <p className="mt-1 text-sm text-slate-600">{a.question}</p>
                <div className="mt-3 border-t border-slate-100 pt-3 text-[15px] leading-relaxed text-slate-900">
                  {a.text ? <AnswerText text={a.text} /> : <Loader2 size={18} className="animate-spin text-brand-600" />}
                  {a.streaming && a.text && <span className="ml-0.5 inline-block h-4 w-1.5 animate-blink bg-brand-600 align-middle" />}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Renders plain text with fenced code blocks shown as code. */
function AnswerText({ text }: { text: string }) {
  // Every fence (opening or closing) splits the text, and the capture group (language) lands
  // between pieces. Dropping those leaves segments that alternate: text, code, text, code...
  const segments = text.split(/```(\w+)?\n?/).filter((_, i) => i % 2 === 0);
  return (
    <>
      {segments.map((seg, i) =>
        i % 2 === 0 ? (
          seg && (
            <span key={i} className="whitespace-pre-wrap">
              {seg}
            </span>
          )
        ) : (
          <pre key={i} className="my-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[13px] leading-6 text-slate-100">
            <code>{seg.replace(/\n$/, "")}</code>
          </pre>
        ),
      )}
    </>
  );
}
