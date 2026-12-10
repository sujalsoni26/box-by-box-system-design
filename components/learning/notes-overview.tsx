"use client";
import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, Check, Copy, NotebookPen, Search } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { getLesson, lessonHref, modules } from "@/lib/curriculum";
import { cn } from "@/lib/utils";
import { useNotesHydrated, useNotesStore, type LessonNote } from "@/stores/notes-store";
import type { Lesson } from "@/types/curriculum";

/*
 * Every study note in one place (the Notes tab). Notes are written in each lesson (components/learning/lesson-notes.tsx)
 * and kept in the notes store: in this browser, and in the account for signed-in learners. Here they can be read,
 * searched, copied and opened in their lesson; editing stays in the lesson, next to what the note is about.
 */

interface Entry {
  slug: string;
  note: LessonNote;
  lesson: Lesson | undefined;
}

type Order = "course" | "recent";

/** Notes longer than this start folded, with "Show all". */
const FOLD_CHARS = 600;
const FOLD_LINES = 10;

const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const edited = (at: number) => (at > 0 ? `Edited ${dateFormat.format(at)}` : "Edited earlier");

/** "Lesson 4.2 · Title", or the address for a note whose lesson is no longer in the course. */
const lessonLabel = (e: Entry) => (e.lesson ? `${e.lesson.number} ${e.lesson.title}` : e.slug);

/** All notes as plain text, for Copy all. */
function asText(entries: Entry[]): string {
  return entries.map((e) => `Lesson ${lessonLabel(e)}\n${edited(e.note.updatedAt)}\n\n${e.note.text.trim()}`).join("\n\n---\n\n");
}

function useCopy(): [boolean, (text: string) => void] {
  const [copied, setCopied] = useState(false);
  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      },
      () => {},
    );
  };
  return [copied, copy];
}

export function NotesOverview() {
  const hydrated = useNotesHydrated();
  const notes = useNotesStore((s) => s.notes);
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<Order>("course");
  const [copiedAll, copyAll] = useCopy();
  const searchId = useId();

  if (!hydrated) return <div aria-busy="true" className="min-h-[20rem]" />;

  const all: Entry[] = Object.entries(notes).map(([slug, note]) => ({ slug, note, lesson: getLesson(slug) }));
  if (!all.length) return <NoNotes />;

  const moduleCount = new Set(all.map((e) => e.lesson?.moduleId ?? "other")).size;
  const q = query.trim().toLowerCase();
  const shown = all
    .filter((e) => !q || e.note.text.toLowerCase().includes(q) || lessonLabel(e).toLowerCase().includes(q))
    .sort((a, b) =>
      order === "recent"
        ? b.note.updatedAt - a.note.updatedAt
        : (a.lesson?.index ?? Number.MAX_SAFE_INTEGER) - (b.lesson?.index ?? Number.MAX_SAFE_INTEGER),
    );

  // In course order, notes are grouped under their module (in course order); notes whose lesson left the course last.
  const groups =
    order === "course"
      ? [
          ...modules
            .map((m) => ({ key: m.id, title: `${m.number}. ${m.title}`, entries: shown.filter((e) => e.lesson?.moduleId === m.id) }))
            .filter((g) => g.entries.length),
          ...(shown.some((e) => !e.lesson) ? [{ key: "other", title: "Lessons no longer in the course", entries: shown.filter((e) => !e.lesson) }] : []),
        ]
      : [{ key: "recent", title: "", entries: shown }];

  return (
    <div data-testid="notes-overview">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={searchId} className="relative min-w-0 flex-1 basis-60">
          <span className="sr-only">Search your notes</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your notes"
            data-testid="notes-search"
            className="w-full rounded-lg border border-line-strong bg-surface py-2.5 pl-9 pr-3 text-base text-ink outline-none placeholder:text-ink-3 focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30"
          />
        </label>
        <div role="group" aria-label="Order" className="flex rounded-lg border border-line-strong bg-surface p-0.5">
          {(
            [
              ["course", "Course order"],
              ["recent", "Recently edited"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={order === value}
              onClick={() => setOrder(value)}
              data-testid={`notes-order-${value}`}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-bold transition-colors",
                order === value ? "bg-accent-soft text-link" : "text-ink-2 hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <Button size="sm" variant="secondary" onClick={() => copyAll(asText(shown))} data-testid="notes-copy-all" className="py-2.5">
          {copiedAll ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
          {copiedAll ? "Copied" : q ? "Copy these" : "Copy all"}
        </Button>
      </div>

      <p role="status" className="mt-4 text-sm text-ink-3" data-testid="notes-count">
        {q
          ? `${shown.length} of ${all.length} note${all.length === 1 ? "" : "s"} match “${query.trim()}”.`
          : `${all.length} note${all.length === 1 ? "" : "s"} across ${moduleCount} module${moduleCount === 1 ? "" : "s"}.`}
      </p>

      {shown.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-line-strong p-6 text-center text-ink-2">No note matches that search.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-10">
          {groups.map((g) => (
            <section key={g.key} aria-label={g.title || "Notes"}>
              {g.title ? <h2 className="mb-3 font-display text-lg font-bold text-ink">{g.title}</h2> : null}
              <ul className="flex flex-col gap-3">
                {g.entries.map((e) => (
                  <li key={e.slug}>
                    <NoteCard entry={e} query={q} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function NoteCard({ entry, query }: { entry: Entry; query: string }) {
  const { slug, note, lesson } = entry;
  const long = note.text.length > FOLD_CHARS || note.text.split("\n").length > FOLD_LINES;
  const [expanded, setExpanded] = useState(false);
  const [copied, copy] = useCopy();
  // A search that only matches deep inside a long note opens it, so the match can be seen.
  const open = !long || expanded || (query !== "" && note.text.toLowerCase().includes(query));
  const textId = useId();

  return (
    <article className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5" data-testid="note-card" data-slug={slug}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="min-w-0 font-bold text-ink">
          {lesson ? (
            <Link href={lessonHref(slug)} className="hover:text-link hover:underline">
              <span className="font-mono text-sm text-ink-3">{lesson.number}</span> {lesson.title}
            </Link>
          ) : (
            <span>{slug}</span>
          )}
        </h3>
        <span className="shrink-0 font-mono text-xs text-ink-3">{edited(note.updatedAt)}</span>
      </header>
      <p
        id={textId}
        className={cn("mt-2 whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed text-ink-2", !open && "line-clamp-6")}
        data-testid="note-text"
      >
        {note.text}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {lesson ? (
          <Link href={lessonHref(slug)} className={buttonClasses("ghost", "sm")}>
            Open lesson
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        ) : null}
        <Button size="sm" variant="ghost" onClick={() => copy(note.text)}>
          {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
        {long && !(query !== "" && note.text.toLowerCase().includes(query)) ? (
          <Button size="sm" variant="ghost" aria-expanded={expanded} aria-controls={textId} onClick={() => setExpanded((x) => !x)}>
            {expanded ? "Show less" : "Show all"}
          </Button>
        ) : null}
      </div>
    </article>
  );
}

function NoNotes() {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong p-8 text-center" data-testid="notes-empty">
      <NotebookPen aria-hidden="true" className="mx-auto size-8 text-ink-3" />
      <h2 className="mt-3 font-display text-xl font-bold text-ink">No notes yet</h2>
      <p className="mx-auto mt-2 max-w-md text-ink-2">
        Open any lesson and write in its <strong>Notes</strong> panel (or press <kbd className="rounded border border-line-strong px-1 font-mono text-sm">N</kbd> on a
        lesson for the large view). Every note shows up here.
      </p>
      <Link href="/learn" className={cn(buttonClasses("primary", "md"), "mt-5")}>
        Go to the lessons
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}
