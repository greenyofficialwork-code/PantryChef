"use client";
import { useT } from "@/components/i18n";
import { BookOpen, Mic, Send, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { clearChat } from "@/app/actions/profile";
import { useListening } from "@/hooks/use-listening";
import { languageOf } from "@/lib/i18n/languages";
import type { RecipeCardData } from "@/lib/data/types";
import { postJson } from "@/lib/upload";
import { useToast } from "./toast";
import { Button, cx, IconButton, PageHeader } from "./ui";

interface Message { id: number; role: "user" | "assistant"; content: string }
const IDEAS = ["What should I use up first?", "Plan three dinners from my pantry", "What do people eat for breakfast in Vietnam?", "How do I store fresh herbs?"];

export function AssistantView({ history, aiReady, language }: { history: Message[]; aiReady: boolean; language: string }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [messages, setMessages] = useState(history);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState<number | null>(null);
  const [clearing, startClear] = useTransition();
  /** Well above any stored message id. */
  const nextId = useRef(1e12);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Not returned: newer browsers return a promise here, which React would call as a cleanup.
    void end.current?.scrollIntoView({ block: "end" });
  }, [messages]);
  const mic = useListening({ lang: languageOf(language).speech, canTranscribe: aiReady, onHeard: (t) => void send(t) });

  async function send(message: string) {
    message = message.trim();
    if (!message || busy) return;
    const id = nextId.current;
    nextId.current += 2;
    setText("");
    setBusy(true);
    setMessages((m) => [...m, { id, role: "user", content: message }, { id: id + 1, role: "assistant", content: "" }]);
    try {
      const res = await fetch("/api/assistant/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message }) });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? "Something went wrong. Please try again.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let r = await reader.read(); !r.done; r = await reader.read()) {
        const chunk = r.value;
        setMessages((m) => m.map((x) => (x.id === id + 1 ? { ...x, content: x.content + chunk } : x)));
      }
    } catch (e) {
      // Put the question back so it isn't lost.
      setMessages((m) => m.filter((x) => x.id < id));
      setText(message);
      toast(e instanceof TypeError ? t("The connection dropped. Please try again.") : e instanceof Error ? e.message : t("Something went wrong."), "error");
    }
    setBusy(false);
  }
  const toRecipe = async (m: Message) => {
    setMaking(m.id);
    try {
      const { recipes } = await postJson<{ recipes: RecipeCardData[] }>("/api/recipes/generate", { request: `Write up the main dish from this suggestion as one full recipe:\n${m.content.slice(0, 2800)}`, count: 1 });
      router.push(`/recipes/${recipes[0].id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : t("That didn't work."), "error");
      setMaking(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("Ask PantryChef")}>{messages.length > 0 && <Button variant="ghost" size="sm" busy={clearing} onClick={() => startClear(async () => { const r = await clearChat(); if (r.ok) setMessages([]); else toast(r.error, "error"); })}><Trash2 size={16} />{t("Clear chat")}</Button>}</PageHeader>
      {!aiReady && <p className="mb-5 rounded-2xl bg-honey p-5 text-honey-ink">{t("The AI assistant isn't connected yet. Add an OpenAI API key on the server to turn it on.")}</p>}
      {!messages.length && (
        <div className="py-6"><p className="max-w-lg text-lg text-soft">{t("I know what's in your pantry and what you can't eat. Ask about substitutions, techniques, timing or what to make this week.")}</p>
          <div className="mt-5 flex flex-wrap gap-2">{IDEAS.map((i) => <button key={i} type="button" disabled={!aiReady} onClick={() => void send(t(i))} className="min-h-11 rounded-full border border-line bg-card px-5 text-start hover:border-soft disabled:opacity-55">{t(i)}</button>)}</div></div>
      )}
      <ol className="space-y-4" aria-live="polite" aria-busy={busy}>
        {messages.map((m) => (
          <li key={m.id} className={cx("flex", m.role === "user" && "justify-end")}>
            <div className={cx("max-w-[88%] whitespace-pre-wrap rounded-3xl px-5 py-3.5 leading-relaxed", m.role === "user" ? "bg-leaf text-white" : "card")}>
              {m.content || <span className="text-soft">{t("Thinking…")}</span>}
              {m.role === "assistant" && m.content.length > 80 && !busy && <div className="mt-3 border-t border-line pt-2"><Button variant="ghost" size="sm" className="-ms-3" busy={making === m.id} disabled={making !== null} onClick={() => void toRecipe(m)}><BookOpen size={16} />{t("Turn this into a recipe")}</Button></div>}
            </div>
          </li>
        ))}
      </ol>
      <div ref={end} className="h-4" />
      <form className="card sticky bottom-20 z-20 mt-4 flex items-center gap-1 p-2 shadow-lift lg:bottom-6" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <IconButton label={mic.status === "listening" ? t("Stop listening") : t("Speak your question")} disabled={!aiReady || mic.status === "thinking"} className={mic.status === "listening" ? "listening bg-clay text-white hover:bg-clay hover:text-white" : ""} onClick={() => mic.toggle("tap")}><Mic size={20} /></IconButton>
        <input className="min-h-11 min-w-0 flex-1 bg-transparent px-2 outline-none" aria-label={t("Your question")} maxLength={2000} disabled={!aiReady} value={mic.interim || text} onChange={(e) => setText(e.target.value)} placeholder={mic.status === "listening" ? t("Listening…") : t("Ask anything about cooking")} />
        <IconButton label={t("Send")} type="submit" disabled={!aiReady || busy || !text.trim()} className="bg-leaf text-white hover:bg-leaf-deep hover:text-white"><Send size={18} /></IconButton>
      </form>
      {mic.problem && <p role="alert" className="mt-2 text-sm text-clay">{t(mic.problem)}</p>}
    </div>
  );
}
