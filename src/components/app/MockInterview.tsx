"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, Loader2, Mic, Square, Volume2 } from "lucide-react";
import { fetchStt, needsDeepgram, openMicrophone, pausedKey, startBrowserSpeech, startDeepgramSpeech, store, type Speech } from "@/lib/speech-client";
import { PausedNotice, SharingPauseBar } from "@/components/app/SharingPause";

type Question = { id: string; position: number; question: string };
type Feedback = { score: number; feedback: string; betterAnswer: string; last: boolean };
type Help = "answer" | "hints" | "none";

const HELP: [Help, string][] = [
  ["answer", "Full answer"],
  ["hints", "Hints"],
  ["none", "No help"],
];
const HELP_KEY = "dragon-mock-help";

async function post<T>(body: object): Promise<T> {
  const res = await fetch("/api/mock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
  return data as T;
}

export function MockInterview({ interviewId, total }: { interviewId: string; total: number }) {
  const router = useRouter();
  // null until the saved state is read, so a paused session never flashes its content.
  const [paused, setPaused] = useState<boolean | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [interim, setInterim] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [help, setHelp] = useState<Help>("hints");
  const [helpText, setHelpText] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState<"next" | "submit" | "finish" | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pausedRef = useRef(true);
  const speechRef = useRef<Speech | null>(null);
  const micRef = useRef<MediaStream | null>(null);
  const attempt = useRef(0);

  const stopRecording = useCallback(() => {
    attempt.current++;
    speechRef.current?.stop();
    micRef.current?.getTracks().forEach((t) => t.stop());
    speechRef.current = null;
    micRef.current = null;
    setRecording(false);
    setInterim("");
  }, []);

  const speak = useCallback((text: string) => {
    if (pausedRef.current || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }, []);

  const next = useCallback(async () => {
    setBusy("next");
    setError(null);
    try {
      const data = await post<{ question?: Question; done?: boolean }>({ action: "next", interviewId });
      setFeedback(null);
      setAnswer("");
      setQuestion(data.question ?? null);
      setDone(Boolean(data.done));
      if (data.question) speak(data.question.question);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }, [interviewId, speak]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const saved = store.get(HELP_KEY);
    if (HELP.some(([id]) => id === saved)) setHelp(saved as Help);
    const wasPaused = store.get(pausedKey(interviewId)) === "1";
    pausedRef.current = wasPaused;
    setPaused(wasPaused);
    if (!wasPaused) void next();
  }, [interviewId, next]);

  useEffect(
    () => () => {
      stopRecording();
      window.speechSynthesis?.cancel();
    },
    [stopRecording],
  );

  // Fetch help for the current question. Pausing, answering or changing level cancels it.
  const questionId = question?.id;
  const answered = feedback !== null;
  useEffect(() => {
    setHelpText("");
    if (!questionId || answered || paused !== false || help === "none") return;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch("/api/mock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "help", interviewId, level: help }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error ?? "Could not load help.");
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done: end, value } = await reader.read();
          if (end || controller.signal.aborted) break;
          const chunk = decoder.decode(value, { stream: true });
          setHelpText((t) => t + chunk);
        }
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      }
    })();
    return () => controller.abort();
  }, [questionId, answered, paused, help, interviewId]);

  const record = async () => {
    setError(null);
    window.speechSynthesis?.cancel(); // don't transcribe the interviewer's voice
    const mine = ++attempt.current;
    const handlers = {
      onFinal: (t: string) => {
        setInterim("");
        if (t.trim()) setAnswer((a) => `${a} ${t.trim()}`.trim().slice(0, 6000));
      },
      onInterim: setInterim,
      onError: (message: string) => {
        stopRecording();
        setError(message);
      },
    };
    try {
      const info = await fetchStt();
      if (info.error) throw new Error(info.error);
      const problem = needsDeepgram(info, "mic");
      if (problem) throw new Error(problem);
      if (mine !== attempt.current) return;
      if (info.provider === "browser") speechRef.current = startBrowserSpeech(handlers);
      else {
        const mic = await openMicrophone();
        if (mine !== attempt.current) return mic.getTracks().forEach((t) => t.stop());
        micRef.current = mic;
        speechRef.current = startDeepgramSpeech(mic, info.token!, handlers);
      }
      setRecording(true);
    } catch (e) {
      if (mine !== attempt.current) return;
      stopRecording();
      setError((e as Error).name === "NotAllowedError" ? "Microphone permission was denied. Allow it and try again." : (e as Error).message);
    }
  };

  const submit = async (text: string) => {
    if (!question) return;
    stopRecording();
    window.speechSynthesis?.cancel();
    setBusy("submit");
    setError(null);
    try {
      setFeedback(await post<Feedback>({ action: "submit", interviewId, questionId: question.id, answer: text }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const finish = async () => {
    stopRecording();
    window.speechSynthesis?.cancel();
    setBusy("finish");
    setError(null);
    try {
      await post({ action: "finish", interviewId });
      store.set(pausedKey(interviewId), null);
      router.push(`/interviews/${interviewId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  };

  const togglePause = () => {
    const value = !pausedRef.current;
    pausedRef.current = value;
    setPaused(value);
    store.set(pausedKey(interviewId), value ? "1" : null);
    if (value) {
      stopRecording();
      window.speechSynthesis?.cancel();
    } else if (!question && !done && !busy) void next();
  };

  if (paused === null) return <Loader2 className="animate-spin text-brand-600" aria-label="Loading" />;

  return (
    <>
      <SharingPauseBar paused={paused} onToggle={togglePause} />
      {paused ? (
        <PausedNotice />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="card p-5">
            {question ? (
              <>
                <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
                  <span>
                    Question {question.position} of {total}
                  </span>
                  <button type="button" onClick={() => speak(question.question)} className="btn-ghost !px-3 !py-1.5 text-xs normal-case">
                    <Volume2 size={14} /> Hear it again
                  </button>
                </div>
                <h2 className="mt-3 font-display text-xl font-semibold leading-relaxed text-slate-900">{question.question}</h2>
              </>
            ) : done ? (
              <p className="text-slate-700">That was the last question. Finish to see your scorecard.</p>
            ) : (
              busy === "next" && (
                <p className="inline-flex items-center gap-2 text-sm text-slate-500">
                  <Loader2 size={16} className="animate-spin" /> Thinking of a question...
                </p>
              )
            )}

            {question && !feedback && (
              <>
                <label htmlFor="mock-answer" className="mt-5 block text-sm font-medium text-slate-700">
                  Your answer
                </label>
                <textarea
                  id="mock-answer"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  maxLength={6000}
                  rows={7}
                  placeholder="Press Speak and answer aloud, or type here."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                />
                {interim && <p className="mt-1 text-sm text-slate-400">{interim}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={recording ? stopRecording : record} disabled={busy !== null} className={`btn-ghost !py-2 ${recording ? "text-red-600" : ""}`}>
                    {recording ? <Square size={15} /> : <Mic size={15} />} {recording ? "Stop speaking" : "Speak"}
                  </button>
                  <button type="button" onClick={() => submit(answer)} disabled={!answer.trim() || busy !== null} className="btn-primary !py-2 disabled:opacity-50">
                    {busy === "submit" && <Loader2 size={15} className="animate-spin" />} Submit answer
                  </button>
                  <button type="button" onClick={() => submit("")} disabled={busy !== null} className="btn-ghost !py-2">
                    Skip
                  </button>
                </div>
              </>
            )}

            {feedback && (
              <div className="mt-5 space-y-4 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-700">
                <p className="font-display text-2xl font-bold text-slate-900">{feedback.score}/100</p>
                <p>{feedback.feedback}</p>
                {feedback.betterAnswer && (
                  <div className="rounded-xl border border-brand-500/15 bg-brand-500/[0.04] p-4">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-brand-700">A stronger answer</p>
                    <p className="whitespace-pre-wrap">{feedback.betterAnswer}</p>
                  </div>
                )}
                {!feedback.last && (
                  <button type="button" onClick={next} disabled={busy !== null} className="btn-primary !py-2">
                    {busy === "next" && <Loader2 size={15} className="animate-spin" />} Next question
                  </button>
                )}
              </div>
            )}

            {error && (
              <div role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
                {!question && !done && (
                  <button type="button" onClick={next} className="ml-2 font-semibold underline">
                    Try again
                  </button>
                )}
              </div>
            )}
            <button type="button" onClick={finish} disabled={busy !== null} className={`${done || feedback?.last ? "btn-primary" : "btn-ghost"} mt-6 !py-2`}>
              {busy === "finish" ? <Loader2 size={15} className="animate-spin" /> : <Flag size={15} />} Finish and see scorecard
            </button>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold text-slate-900">Help</h2>
            <div className="mt-3 flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-sm" role="radiogroup" aria-label="Help level">
              {HELP.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={help === id}
                  onClick={() => {
                    setHelp(id);
                    store.set(HELP_KEY, id);
                  }}
                  className={`flex-1 rounded-lg px-2 py-1.5 ${help === id ? "bg-white font-semibold text-brand-700 shadow-sm" : "text-slate-600"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div data-testid="mock-help" className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">
              {help === "none" ? (
                <p className="text-sm text-slate-500">No help this time. Answer it like the real interview.</p>
              ) : feedback || !question ? (
                <p className="text-sm text-slate-500">Help appears here with the next question.</p>
              ) : (
                helpText || <Loader2 size={18} className="animate-spin text-brand-600" />
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
