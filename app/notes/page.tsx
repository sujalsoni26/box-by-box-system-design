import type { Metadata } from "next";
import { NotesOverview } from "@/components/learning/notes-overview";

export const metadata: Metadata = { title: "Notes", description: "Every study note you have written, lesson by lesson." };

export default function NotesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6" data-companion-avoid="">
      <header className="mb-6 animate-rise">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-ink-3">Notes</p>
        <h1 className="mt-2 font-display text-[clamp(2rem,4.5vw,3rem)] font-extrabold leading-tight tracking-[-0.03em] text-ink">Your notes</h1>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">
          Every note you have written, lesson by lesson. They are saved in this browser, and in your account when you are signed in.
          To edit one, open its lesson.
        </p>
      </header>
      <NotesOverview />
    </div>
  );
}
