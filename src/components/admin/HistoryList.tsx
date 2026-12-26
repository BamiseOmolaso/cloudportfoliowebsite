"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReadableChange } from "@/content/history";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  button,
  inputClass,
} from "./ui";

interface Save {
  id: string;
  page: string;
  at: string;
  changes: ReadableChange[];
  undone: boolean;
  changedSince: boolean;
}

const when = (at: string) =>
  new Date(at).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function Side({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="min-w-0 rounded-lg border border-gray-800 bg-gray-950 p-3">
      <p className="mb-1 text-xs text-gray-500">{title}</p>
      {lines.length === 0 ? (
        <p className="text-sm text-gray-500">Nothing</p>
      ) : (
        lines.map((line, i) => (
          <p
            key={i}
            className="whitespace-pre-line break-words text-sm text-gray-200"
          >
            {line}
          </p>
        ))
      )}
    </div>
  );
}

/** Every save made at Pages and Site focus, with what it changed and a button to put it back. */
export default function HistoryList({
  pages,
  initial,
}: {
  pages: { id: string; title: string }[];
  initial: string;
}) {
  const [page, setPage] = useState(initial);
  const [saves, setSaves] = useState<Save[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/history${page ? `?page=${page}` : ""}`,
      );
      if (!res.ok) throw new Error();
      setSaves((await res.json()) as Save[]);
    } catch {
      setError("Could not load the history");
    }
  }, [page]);
  useEffect(() => {
    load();
  }, [load]);

  const restore = async (s: Save) => {
    const later = s.changedSince
      ? " It was changed again later, and that is replaced too."
      : "";
    if (!confirm(`Put back what was there before ${when(s.at)}?${later}`))
      return;
    setBusy(true);
    setDone("");
    try {
      const res = await fetch("/api/admin/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: s.id }),
      });
      if (!res.ok) {
        const why = await res.json().catch(() => null);
        throw new Error(why?.error ?? "Could not restore");
      }
      await load();
      setDone("Restored. The live page shows it now.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not restore");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="History"
        subtitle="What each save at Pages and Site focus changed. Restore puts back what was there before it. The last 200 saves are kept."
        actions={
          <select
            className={`${inputClass} !w-auto`}
            aria-label="Show saves for"
            value={page}
            onChange={(e) => setPage(e.target.value)}
          >
            <option value="">All pages</option>
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        }
      />
      {error && <ErrorBanner message={error} onRetry={load} />}
      <p
        role="status"
        className={
          done
            ? "mb-6 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
            : "sr-only"
        }
      >
        {done}
      </p>
      {saves?.length === 0 && (
        <EmptyState
          title="No saves yet"
          body="From now on, each save is listed here."
        />
      )}
      <ol className="space-y-4">
        {saves?.map((s) => (
          <li key={s.id}>
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    {s.page}
                  </h2>
                  <p className="text-sm text-gray-400">
                    <time dateTime={s.at}>{when(s.at)}</time>
                    {s.changedSince && !s.undone && " · changed again since"}
                  </p>
                </div>
                {s.undone ? (
                  <span className="text-sm text-gray-500">Already undone</span>
                ) : (
                  <button
                    type="button"
                    className={button("secondary")}
                    disabled={busy}
                    aria-label={`Restore ${s.page} to before ${when(s.at)}`}
                    onClick={() => restore(s)}
                  >
                    Restore
                  </button>
                )}
              </div>
              <div className="space-y-4">
                {s.changes.map((c, i) => (
                  <div key={i}>
                    <h3 className="mb-2 text-sm font-medium text-gray-200">
                      {c.label}
                    </h3>
                    {c.before.length + c.after.length === 0 ? (
                      <p className="text-sm text-gray-400">
                        The order was changed.
                      </p>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Side title="Before" lines={c.before} />
                        <Side title="After" lines={c.after} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </>
  );
}
