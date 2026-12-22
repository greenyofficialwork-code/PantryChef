"use client";
import { useState, useTransition } from "react";
import { reviewSubmission } from "@/app/actions/admin";
import { useToast } from "../toast";
import { Button } from "../ui";

export function ReviewButtons({ id }: { id: string }) {
  const [note, setNote] = useState("");
  const [busy, start] = useTransition();
  const toast = useToast();
  const go = (approve: boolean) => start(async () => { const r = await reviewSubmission(id, approve, note); toast(r.ok ? (approve ? "Published as a community recipe." : "Sent back to the contributor.") : r.error, r.ok ? "ok" : "error"); });
  return <div className="flex flex-wrap gap-2 border-t border-line pt-4"><input className="field min-w-56 flex-1" aria-label="Note to the contributor" placeholder="Note to the contributor" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /><Button busy={busy} onClick={() => go(true)}>Approve</Button><Button variant="outline" disabled={busy} onClick={() => go(false)}>Reject</Button></div>;
}
