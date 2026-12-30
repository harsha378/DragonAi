"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fetchStt, inDesktopApp, needsSpeechKey, openMicrophone, pausedKey, startBrowserSpeech, startOpenAISpeech, store, type Speech } from "@/lib/speech-client";
import { PausedNotice, SharingPauseBar } from "@/components/app/SharingPause";
import { Camera, Eye, EyeOff, Loader2, Mic, MonitorUp, PauseCircle, PictureInPicture2, Send, Sparkles, Square, Zap } from "lucide-react";

type Mode = "answer" | "screen" | "chat";
type AnswerItem = { id: string; question: string; text: string; streaming: boolean; mode: Mode };
type Source = "mic" | "meeting";

// Chrome options that are not in the TS DOM lib yet. On Windows, sharing the entire screen with
// system audio captures any meeting app (Zoom, Teams, Meet...), not just browser tabs.
const MEETING_CAPTURE = {
  video: true,
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  systemAudio: "include",
  selfBrowserSurface: "exclude",
} as DisplayMediaStreamOptions;

type PanelHost = { requestWindow: (options: { width: number; height: number }) => Promise<Window> };

const SETTINGS_KEY = "dragon-live-settings";

const formatLeft = (ms: number) => {
  const minutes = Math.ceil(ms / 60_000);
  return ms <= 0 ? "Time is up" : minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m left` : `${minutes}m left`;
};

const MIN_WORDS_TO_AUTO_ANSWER = 4;
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function LiveSession({
  interviewId,
  endsAt,
  initial,
  hasPdfResume,
  hasJobDescription,
}: {
  interviewId: string;
  /** When this credit's 3 hours run out (ms since epoch). */
  endsAt: number;
  initial: { id: string; question: string; answer: string }[];
  hasPdfResume: boolean;
  hasJobDescription: boolean;
}) {
  // null until the saved state is read, so a paused session never flashes its answers.
  const [paused, setPaused] = useState<boolean | null>(null);
  const [source, setSource] = useState<Source>("mic");
  const [listening, setListening] = useState(false);
  const [engine, setEngine] = useState<"openai" | "browser" | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [interim, setInterim] = useState("");
  const [pending, setPending] = useState("");
  const [autoAnswer, setAutoAnswer] = useState(true);
  const [saveMine, setSaveMine] = useState(true);
  const [savingMine, setSavingMine] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [panel, setPanel] = useState<Window | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<AnswerItem[]>(() =>
    initial.map((q) => ({ id: q.id, question: q.question, text: q.answer || "No suggestion was saved for this question.", streaming: false, mode: "answer" as Mode })).reverse(),
  );

  const pendingRef = useRef("");
  const autoRef = useRef(true);
  const listeningRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const speechRef = useRef<Speech | null>(null);
  // The candidate's own voice, kept apart from the meeting so their real answers can be saved.
  const myMicRef = useRef<MediaStream | null>(null);
  const mySpeechRef = useRef<Speech | null>(null);
  const answering = useRef<{ id: string | null; waiting: string[] } | null>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const startAttempt = useRef(0);
  const pausedRef = useRef(true);
  const inFlight = useRef(new Set<AbortController>());
  // What to bring back when the user turns the pause off.
  const restore = useRef({ panel: false, listening: false });
  const transcriptEnd = useRef<HTMLDivElement>(null);

  useEffect(() => void (autoRef.current = autoAnswer), [autoAnswer]);
  useEffect(() => {
    // Braces matter: newer Chrome returns a promise here, which React would treat as a cleanup function.
    transcriptEnd.current?.scrollIntoView({ block: "end" });
  }, [lines, interim]);

  const saveSpoken = useCallback((questionId: string, text: string) => {
    // One at a time, so sentences are stored in the order they were said.
    saving.current = saving.current
      .then(() => fetch("/api/live/spoken", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ questionId, text }), keepalive: true }))
      .then((res) => {
        if (!res.ok) throw new Error();
      })
      .catch(() => setError("Part of your spoken answer could not be saved."));
  }, []);

  const onMyWords = useCallback(
    (text: string) => {
      const t = text.trim();
      const target = answering.current;
      if (!t || !target || pausedRef.current) return;
      if (target.id) saveSpoken(target.id, t);
      else target.waiting.push(t);
    },
    [saveSpoken],
  );

  const ask = useCallback(
    async (question: string, mode: Mode = "answer", image?: string) => {
      const q = question.trim();
      if (pausedRef.current || (!q && !image)) return;
      const controller = new AbortController();
      inFlight.current.add(controller);
      if (mode === "answer") {
        pendingRef.current = "";
        setPending("");
      }
      const target = { id: null as string | null, waiting: [] as string[] };
      if (mode === "answer") answering.current = target;
      const id = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const label = mode === "screen" ? `Screen${q ? `: ${q}` : ""}` : q;
      setAnswers((prev) => [{ id, question: label, text: "", streaming: true, mode }, ...prev]);
      const update = (fn: (a: AnswerItem) => AnswerItem) => setAnswers((prev) => prev.map((a) => (a.id === id ? fn(a) : a)));

      try {
        const res = await fetch("/api/live/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ interviewId, question: q, mode, image }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          update((a) => ({ ...a, text: `⚠ ${data.error ?? `Request failed (${res.status}).`}`, streaming: false }));
          return;
        }
        target.id = res.headers.get("X-Question-Id");
        if (target.id && target.waiting.length) saveSpoken(target.id, target.waiting.splice(0).join(" "));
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
        if (!controller.signal.aborted) return update((a) => ({ ...a, text: a.text + "\n\n⚠ Connection lost.", streaming: false }));
        // Paused mid-answer: drop the partial answer and keep the question so it can be answered after resuming.
        setAnswers((prev) => prev.filter((a) => a.id !== id));
        if (mode === "answer") {
          pendingRef.current = `${q} ${pendingRef.current}`.trim();
          setPending(pendingRef.current);
        }
      } finally {
        inFlight.current.delete(controller);
      }
    },
    [interviewId, saveSpoken],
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
    startAttempt.current++; // cancels a start that is still waiting for permission
    listeningRef.current = false;
    setListening(false);
    setInterim("");
    speechRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    mySpeechRef.current?.stop();
    myMicRef.current?.getTracks().forEach((t) => t.stop());
    speechRef.current = null;
    streamRef.current = null;
    mySpeechRef.current = null;
    myMicRef.current = null;
    setSavingMine(false);
  }, []);

  useEffect(() => stop, [stop]);

  // Count down the credit's 3 hours. The server enforces the same limit.
  useEffect(() => {
    const tick = () => {
      const left = endsAt - Date.now();
      setTimeLeft(left);
      if (left > 0) return;
      clearInterval(timer);
      if (listeningRef.current) stop();
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [endsAt, stop]);

  const start = useCallback(async () => {
    if (pausedRef.current) return;
    setError(null);
    const attempt = ++startAttempt.current;
    const cancelled = () => attempt !== startAttempt.current;
    const handlers = { onFinal: addFinal, onInterim: setInterim, onPause: onUtteranceEnd, onError: setError };
    try {
      let info = await fetchStt();
      if (cancelled()) return;
      if (info.error) throw new Error(info.error);
      const problem = needsSpeechKey(info, source);
      if (problem) throw new Error(problem);

      if (info.provider === "browser") {
        speechRef.current = startBrowserSpeech(handlers);
        listeningRef.current = true;
        setListening(true);
        setEngine("browser");
        return;
      }

      let audio: MediaStream;
      if (source === "meeting") {
        const display = await navigator.mediaDevices.getDisplayMedia(MEETING_CAPTURE);
        if (cancelled()) return display.getTracks().forEach((t) => t.stop());
        if (display.getAudioTracks().length === 0) {
          display.getTracks().forEach((t) => t.stop());
          throw new Error("No audio was shared. Choose Entire screen (any app) or the meeting's Chrome tab, and turn on the audio switch in Chrome's window.");
        }
        streamRef.current = display;
        audio = new MediaStream(display.getAudioTracks());
        // Tokens live for 60 seconds and choosing what to share can take longer, so get a fresh one.
        info = await fetchStt();
        if (cancelled()) return;
        if (!info.token) throw new Error(info.error ?? "Could not connect to the transcription service. Try again.");
      } else {
        audio = await openMicrophone();
        if (cancelled()) return audio.getTracks().forEach((t) => t.stop());
        streamRef.current = audio;
      }
      // If the user stops sharing from Chrome's own bar, stop listening too.
      streamRef.current.getTracks().forEach((t) => t.addEventListener("ended", () => listeningRef.current && stop()));

      speechRef.current = startOpenAISpeech(audio, info.token!, handlers);
      listeningRef.current = true;
      setListening(true);
      setEngine("openai");

      if (source !== "meeting" || !saveMine) return;
      // A missing microphone must not stop Dragon from hearing the meeting.
      try {
        const mic = await openMicrophone();
        if (cancelled()) return mic.getTracks().forEach((t) => t.stop());
        myMicRef.current = mic;
        const mine = await fetchStt();
        if (cancelled()) return;
        if (!mine.token) throw new Error();
        mySpeechRef.current = startOpenAISpeech(mic, mine.token, { onFinal: onMyWords, onInterim: () => {}, onError: () => setSavingMine(false) });
        setSavingMine(true);
      } catch {
        if (cancelled()) return;
        myMicRef.current?.getTracks().forEach((t) => t.stop());
        myMicRef.current = null;
        setError("Dragon can hear the meeting, but not your microphone, so your own answers won't be saved. Check the microphone and start listening again.");
      }
    } catch (e) {
      if (cancelled()) return;
      stop();
      const err = e as Error & { name?: string };
      setError(
        err.name === "NotAllowedError"
          ? "Permission denied. Allow microphone or screen sharing in the browser and try again."
          : err.name === "InvalidStateError"
            ? "Chrome needs a fresh click to share audio. Press Start listening again."
            : err.message || "Could not start listening.",
      );
    }
  }, [source, saveMine, addFinal, onMyWords, onUtteranceEnd, stop]);

  const captureScreen = useCallback(async () => {
    if (pausedRef.current) return;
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
    const targets = panel ? [window, panel] : [window];
    targets.forEach((w) => w.addEventListener("keydown", onKey));
    return () => targets.forEach((w) => w.removeEventListener("keydown", onKey));
  }, [ask, captureScreen, panel]);

  // Floating answers: a small always-on-top window, so answers stay visible over any meeting app.
  const togglePanel = useCallback(async () => {
    if (panel) return panel.close();
    if (pausedRef.current) return;
    setError(null);
    // The desktop app turns this named window into an always-on-top one.
    const host: PanelHost | undefined = inDesktopApp()
      ? {
          requestWindow: async ({ width, height }) => {
            const w = window.open("about:blank", "dragon-answers", `width=${width},height=${height}`);
            if (!w) throw new Error("blocked");
            return w;
          },
        }
      : (window as unknown as { documentPictureInPicture?: PanelHost }).documentPictureInPicture;
    if (!host) return setError("Floating answers need an up-to-date Google Chrome or Microsoft Edge on a computer.");
    try {
      const w = await host.requestWindow({ width: 420, height: 560 });
      if (pausedRef.current) return w.close();
      document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style').forEach((el) => {
        const copy = el.cloneNode(true) as HTMLElement;
        if (el instanceof HTMLLinkElement) (copy as HTMLLinkElement).href = el.href;
        w.document.head.append(copy);
      });
      w.document.title = "Dragon answers";
      w.document.documentElement.className = document.documentElement.className;
      w.document.body.className = document.body.className;
      w.addEventListener("pagehide", () => setPanel(null));
      setHidden(false);
      setPanel(w);
    } catch {
      setError("Could not open the floating answers. Click the switch again.");
    }
  }, [panel]);

  useEffect(() => () => panel?.close(), [panel]);

  // Restore this session's pause and the saved settings. Otherwise the desktop app is ready straight
  // away: meeting audio selected and floating answers open.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    let saved: { source?: Source; autoAnswer?: boolean; saveMine?: boolean } = {};
    try {
      saved = JSON.parse(store.get(SETTINGS_KEY) ?? "{}") ?? {};
    } catch {}
    if (saved.source === "mic" || saved.source === "meeting") setSource(saved.source);
    else if (inDesktopApp()) setSource("meeting");
    if (typeof saved.autoAnswer === "boolean") setAutoAnswer(saved.autoAnswer);
    if (typeof saved.saveMine === "boolean") setSaveMine(saved.saveMine);

    const wasPaused = store.get(pausedKey(interviewId)) === "1";
    pausedRef.current = wasPaused;
    setPaused(wasPaused);
    if (!inDesktopApp()) return;
    if (wasPaused) restore.current.panel = true;
    else void togglePanel();
  }, [interviewId, togglePanel]);

  const saveSettings = (next: { source?: Source; autoAnswer?: boolean; saveMine?: boolean }) => store.set(SETTINGS_KEY, JSON.stringify({ source, autoAnswer, saveMine, ...next }));

  // Pause for Sharing: nothing listens, nothing is answered and nothing is shown, for anyone.
  const pause = () => {
    pausedRef.current = true;
    restore.current = { panel: Boolean(panel), listening: listeningRef.current };
    stop();
    inFlight.current.forEach((c) => c.abort());
    panel?.close();
    setError(null);
    setPaused(true);
    store.set(pausedKey(interviewId), "1");
  };

  const resume = async () => {
    pausedRef.current = false;
    setPaused(false);
    store.set(pausedKey(interviewId), null);
    const { panel: reopen, listening: relisten } = restore.current;
    if (reopen && !panel) await togglePanel();
    if (!relisten || pausedRef.current) return;
    // A browser tab needs a new click before it can capture meeting audio again.
    if (source === "mic" || inDesktopApp()) await start();
    else setError("Press Start listening to share the meeting audio again.");
  };

  if (paused === null) return <Loader2 className="animate-spin text-brand-600" aria-label="Loading" />;
  if (paused) {
    return (
      <>
        <SharingPauseBar paused onToggle={resume} />
        <PausedNotice />
      </>
    );
  }

  return (
    <>
    <SharingPauseBar paused={false} onToggle={pause} />
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      {/* Listening + transcript */}
      <section className="card flex min-h-[480px] flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-sm" role="radiogroup" aria-label="Audio source">
            {(
              [
                ["mic", "Microphone", Mic],
                ["meeting", "Meeting audio", MonitorUp],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={source === id}
                disabled={listening}
                onClick={() => {
                  setSource(id);
                  saveSettings({ source: id });
                }}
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
            <button type="button" onClick={start} disabled={timeLeft !== null && timeLeft <= 0} className="btn-primary !py-2 disabled:opacity-50">
              <Mic size={15} /> Start listening
            </button>
          )}
        </div>

        {source === "meeting" ? (
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={saveMine}
              disabled={listening}
              onChange={(e) => {
                setSaveMine(e.target.checked);
                saveSettings({ saveMine: e.target.checked });
              }}
              className="mt-0.5 accent-brand-600"
            />
            <span>
              Save my spoken answers {savingMine && <strong className="text-emerald-700">(saving)</strong>}
              <span className="block text-slate-500">Uses your microphone even when you are muted in the meeting. Wear headphones so it hears only you.</span>
            </span>
          </label>
        ) : (
          <p className="mt-3 text-xs text-slate-500">Microphone mode can&apos;t tell voices apart, so your own answers aren&apos;t saved. Use Meeting audio for that.</p>
        )}

        {source === "meeting" && !listening && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <strong>Zoom, Teams or any app:</strong> choose Entire screen and turn on system audio. <strong>Meeting in Chrome:</strong> choose its tab and turn on tab audio. Let the
            other person know they are being transcribed.
          </p>
        )}

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${listening ? "animate-pulse bg-emerald-500" : "bg-slate-300"}`} />
            {listening ? `Listening${engine === "browser" ? " (Chrome speech)" : " (OpenAI)"}` : "Not listening"}
          </span>
          {timeLeft !== null && <span className={timeLeft < 10 * 60_000 ? "font-semibold text-red-600" : ""}>{formatLeft(timeLeft)}</span>}
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={autoAnswer} onChange={(e) => {
                setAutoAnswer(e.target.checked);
                saveSettings({ autoAnswer: e.target.checked });
              }} className="accent-brand-600" />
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
            <Sparkles size={18} className="text-brand-600" /> Answers
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(panel)}
              onClick={togglePanel}
              title={inDesktopApp() ? "Keeps answers on top of your meeting. Hidden from screen sharing." : "Keeps answers on top of your meeting. Visible to others if you share your entire screen."}
              className="btn-ghost !px-3 !py-1.5 text-xs"
            >
              <PictureInPicture2 size={14} /> Floating answers
              <span className={`ml-1 inline-flex h-4 w-7 items-center rounded-full p-0.5 transition ${panel ? "justify-end bg-brand-600" : "justify-start bg-slate-300"}`}>
                <span className="h-3 w-3 rounded-full bg-white" />
              </span>
            </button>
            <button type="button" onClick={() => setHidden((v) => !v)} className="btn-ghost !px-3 !py-1.5 text-xs" aria-pressed={hidden}>
              {hidden ? <Eye size={14} /> : <EyeOff size={14} />} {hidden ? "Show" : "Hide"} <kbd className="ml-1 rounded bg-slate-100 px-1.5 font-mono text-[10px] text-slate-500">Alt+H</kbd>
            </button>
          </div>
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
            <AnswerCards answers={answers} />
          </div>
        )}
      </section>

      {panel &&
        createPortal(
          <div className="flex h-screen flex-col bg-white p-3">
            <div className="flex items-center justify-between gap-2 pb-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${listening ? "animate-pulse bg-emerald-500" : "bg-slate-300"}`} />
                {listening ? "Listening" : "Not listening"}
                {timeLeft !== null && ` · ${formatLeft(timeLeft)}`}
              </span>
              <button type="button" onClick={() => setHidden((v) => !v)} className="btn-ghost !px-3 !py-1.5 text-xs">
                {hidden ? <Eye size={14} /> : <EyeOff size={14} />} {hidden ? "Show answers" : "Hide answers"}
              </button>
            </div>
            <button type="button" onClick={pause} className="btn-ghost mb-2 !py-1.5 text-xs">
              <PauseCircle size={14} /> Pause for Sharing
            </button>
            {error && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
              {hidden ? (
                <p className="pt-6 text-center text-sm text-slate-400">Answers hidden.</p>
              ) : answers.length === 0 ? (
                <p className="pt-6 text-center text-sm text-slate-500">Answers appear here when a question is heard.</p>
              ) : (
                <AnswerCards answers={answers} />
              )}
            </div>
          </div>,
          panel.document.body,
        )}
    </div>
    </>
  );
}

function AnswerCards({ answers }: { answers: AnswerItem[] }) {
  return answers.map((a) => (
    <article key={a.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{a.mode === "screen" ? "On screen" : "Question"}</p>
      <p className="mt-1 text-sm text-slate-600">{a.question}</p>
      <div className="mt-3 border-t border-slate-100 pt-3 text-[15px] leading-relaxed text-slate-900">
        {a.text ? <AnswerText text={a.text} /> : <Loader2 size={18} className="animate-spin text-brand-600" />}
        {a.streaming && a.text && <span className="ml-0.5 inline-block h-4 w-1.5 animate-blink bg-brand-600 align-middle" />}
      </div>
    </article>
  ));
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
