"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, MicOff, Play, Volume2 } from "lucide-react";
import { DownloadMenu } from "@/components/app/download-menu";
import { Busy, ErrorNote, Field, Panel, Score, Tag, inputClass, textareaClass } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/hooks/use-request";
import { useSpeech } from "@/hooks/use-speech";
import { aiSettings, api, track } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { Interview, InterviewMode } from "@/lib/types";
import { formatDate, newId } from "@/lib/utils";

const MODES: [InterviewMode, string][] = [["behavioral", "Behavioral"], ["technical", "Technical"], ["system_design", "System design"], ["hr", "Recruiter call"]];
const LANGUAGES: [string, string][] = [["English", "en-US"], ["English (India)", "en-IN"], ["Hindi", "hi-IN"], ["Kannada", "kn-IN"], ["Tamil", "ta-IN"], ["Telugu", "te-IN"], ["Marathi", "mr-IN"], ["Bengali", "bn-IN"], ["Spanish", "es-ES"], ["French", "fr-FR"], ["German", "de-DE"], ["Portuguese", "pt-BR"], ["Japanese", "ja-JP"], ["Arabic", "ar-SA"]];

type Setup = { mode: InterviewMode; company: string; role: string; level: string; count: number; language: string; jobDescription: string };

export function InterviewRunner({ voice = false }: { voice?: boolean }) {
  const { profile, resume, interviews, addInterview } = useStore();
  const [setup, setSetup] = useState<Setup>({ mode: "behavioral", company: profile.targetCompany, role: profile.targetRole, level: "Mid", count: 5, language: "English", jobDescription: "" });
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<Interview | null>(null);
  const { busy, error, run } = useRequest();
  const set = (name: keyof Setup) => (event: { target: { value: string } }) => setSetup((current) => ({ ...current, [name]: name === "count" ? Number(event.target.value) : event.target.value }));

  const start = () =>
    run("Preparing questions", async (signal) => {
      const data = await api<{ questions: string[]; notice?: string }>("/api/interview/questions", { signal, body: { ...setup, resumeText: resume?.text ?? "", settings: aiSettings() } });
      setQuestions(data.questions);
      setAnswers(data.questions.map(() => ""));
      setNotice(data.notice ?? "");
      setIndex(0);
      setResult(null);
    });
  const finish = () =>
    run("Reviewing your answers", async (signal) => {
      const review = await api<Pick<Interview, "answers" | "summary" | "reviewedBy">>("/api/interview/review", { signal, body: { mode: setup.mode, role: setup.role, level: setup.level, language: setup.language, answers: questions.map((question, i) => ({ question, answer: answers[i] })), settings: aiSettings() } });
      const interview: Interview = { id: newId(), company: setup.company, role: setup.role, mode: setup.mode, level: setup.level, ...review, finishedAt: new Date().toISOString() };
      addInterview(interview);
      setResult(interview);
      setQuestions([]);
      track("interview_completed");
    });

  if (result) return <InterviewResult interview={result} onAgain={() => setResult(null)} />;

  if (questions.length > 0) {
    return (
      <div className="space-y-4">
        {notice && <ErrorNote>{notice}</ErrorNote>}
        <Question key={index} voice={voice} locale={LANGUAGES.find(([name]) => name === setup.language)?.[1] ?? "en-US"} number={index + 1} total={questions.length} question={questions[index]} answer={answers[index]} onAnswer={(text) => setAnswers((current) => current.map((item, i) => (i === index ? text : item)))} />
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="outline" disabled={index === 0 || Boolean(busy)} onClick={() => setIndex(index - 1)}>Back</Button>
          {index < questions.length - 1 ? <Button onClick={() => setIndex(index + 1)}>Next question <ArrowRight aria-hidden /></Button> : <Button disabled={Boolean(busy) || answers.every((item) => !item.trim())} onClick={() => void finish()}>Finish and get feedback</Button>}
        </div>
        {busy && <Busy>{busy}…</Busy>}
        <ErrorNote>{error}</ErrorNote>
        <button type="button" className="text-sm text-muted-foreground underline" onClick={() => { if (window.confirm("Stop this interview? Your answers will be lost.")) setQuestions([]); }}>Stop the interview</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Panel title="Set up">
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void start(); }}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Type"><select className={inputClass} value={setup.mode} onChange={set("mode")}>{MODES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field>
            <Field label="Role"><input className={inputClass} value={setup.role} maxLength={120} onChange={set("role")} placeholder="Backend engineer" /></Field>
            <Field label="Company (optional)"><input className={inputClass} value={setup.company} maxLength={100} onChange={set("company")} /></Field>
            <Field label="Level"><select className={inputClass} value={setup.level} onChange={set("level")}>{["Intern", "Entry", "Mid", "Senior", "Staff", "Manager"].map((name) => <option key={name}>{name}</option>)}</select></Field>
            <Field label="Questions"><select className={inputClass} value={setup.count} onChange={set("count")}>{[3, 5, 8].map((count) => <option key={count}>{count}</option>)}</select></Field>
            <Field label="Language"><select className={inputClass} value={setup.language} onChange={set("language")}>{LANGUAGES.map(([name]) => <option key={name}>{name}</option>)}</select></Field>
          </div>
          <Field label="Job description (optional)" hint="Questions then cover the skills this job asks for."><textarea className={textareaClass} rows={3} value={setup.jobDescription} onChange={set("jobDescription")} /></Field>
          <Button disabled={Boolean(busy)}><Play aria-hidden /> Start</Button>
          {busy && <Busy>{busy}…</Busy>}
          <ErrorNote>{error}</ErrorNote>
        </form>
      </Panel>
      {interviews.length > 0 && (
        <Panel title="Earlier interviews">
          <ul className="divide-y">{interviews.slice(0, 10).map((item) => (
            <li key={item.id}><button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:text-primary" onClick={() => setResult(item)}><span><span className="font-medium">{item.role || "General"}{item.company && `, ${item.company}`}</span> <span className="text-sm text-muted-foreground">{MODES.find(([id]) => id === item.mode)?.[1]}, {formatDate(item.finishedAt)}</span></span>{item.summary && <Score size="sm" value={item.summary.score} />}</button></li>
          ))}</ul>
        </Panel>
      )}
    </div>
  );
}

function Question({ voice, locale, number, total, question, answer, onAnswer }: { voice: boolean; locale: string; number: number; total: number; question: string; answer: string; onAnswer: (text: string) => void }) {
  const [seconds, setSeconds] = useState(0);
  const latest = useRef(answer);
  useEffect(() => { latest.current = answer; }, [answer]);
  const speech = useSpeech(locale, (words) => onAnswer(`${latest.current}${latest.current && !latest.current.endsWith(" ") ? " " : ""}${words}`));
  const { speak, stopSpeaking } = speech;
  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    if (voice) speak(question);
    return () => {
      clearInterval(timer);
      stopSpeaking();
    };
  }, [voice, question, speak, stopSpeaking]);

  return (
    <Panel>
      <div className="mb-3 flex justify-between text-sm text-muted-foreground"><span>Question {number} of {total}</span><span className="tabular-nums" aria-label="Time on this question">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span></div>
      <h2 className="mb-4 text-xl font-semibold leading-snug">{question}</h2>
      {voice && (
        <div className="mb-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            {speech.canListen && <Button type="button" variant={speech.listening ? "destructive" : "default"} onClick={() => (speech.listening ? speech.stop() : speech.start())}>{speech.listening ? <MicOff aria-hidden /> : <Mic aria-hidden />} {speech.listening ? "Stop recording" : "Answer out loud"}</Button>}
            {speech.canSpeak && <Button type="button" variant="outline" onClick={() => speak(question)}><Volume2 aria-hidden /> Hear it again</Button>}
          </div>
          {!speech.canListen && <p className="text-sm text-muted-foreground">This browser cannot turn speech into text. Use Chrome, Edge or Safari, or type your answer.</p>}
          {speech.listening && <p role="status" className="text-sm text-primary">Listening… {speech.partial}</p>}
          <ErrorNote>{speech.error}</ErrorNote>
        </div>
      )}
      <Field label={voice ? "What we heard. You can correct it." : "Your answer"}><textarea className={textareaClass} rows={9} maxLength={10_000} value={answer} onChange={(event) => onAnswer(event.target.value)} /></Field>
      <p className="mt-2 text-sm text-muted-foreground">{answer.split(/\s+/).filter(Boolean).length} words. Two minutes of speaking is about 250.</p>
    </Panel>
  );
}

function InterviewResult({ interview, onAgain }: { interview: Interview; onAgain: () => void }) {
  const { summary, answers } = interview;
  const report = [`# Interview: ${interview.role || "General"}${interview.company ? `, ${interview.company}` : ""}`, `Score: ${summary?.score ?? 0} of 100`, summary?.text, ...answers.map((item, i) => `## ${i + 1}. ${item.question}\n\n**Your answer (${item.score} of 100)**\n\n${item.answer || "No answer"}\n\n**Feedback**\n\n${item.feedback}${item.better ? `\n\n**Try it like this**\n\n${item.better}` : ""}`)].filter(Boolean).join("\n\n");
  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4"><div><Score value={summary?.score ?? 0} /><p className="mt-2 max-w-2xl text-sm text-muted-foreground">{summary?.text}</p></div><div className="flex gap-2"><DownloadMenu name="interview" source={{ kind: "markdown", title: "", content: report }} /><Button size="sm" onClick={onAgain}>New interview</Button></div></div>
        {summary && summary.strengths.length + summary.improvements.length > 0 && <div className="mt-5 grid gap-5 sm:grid-cols-2">{[["What worked", summary.strengths], ["Work on", summary.improvements]].map(([title, items]) => (items as string[]).length > 0 && <div key={title as string}><h3 className="mb-2 font-medium">{title as string}</h3><ul className="list-disc space-y-1 pl-5 text-sm">{(items as string[]).map((item) => <li key={item}>{item}</li>)}</ul></div>)}</div>}
      </Panel>
      {answers.map((item, i) => (
        <Panel key={`${i}-${item.question}`} title={`${i + 1}. ${item.question}`} actions={<Tag tone={item.score >= 75 ? "good" : item.score >= 50 ? "warn" : "bad"}>{item.score} of 100</Tag>}>
          <div className="space-y-3 text-sm"><p className="whitespace-pre-line text-muted-foreground">{item.answer || "No answer"}</p><p>{item.feedback}</p>{item.better && <div className="rounded-lg bg-muted p-3"><p className="mb-1 font-medium">Try it like this</p><p className="whitespace-pre-line">{item.better}</p></div>}</div>
        </Panel>
      ))}
    </div>
  );
}
