"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { ArrowDown, ArrowUp, FileUp, Plus, Trash2 } from "lucide-react";
import { Field, TagInput } from "@/components/admin/forms";
import {
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  StatusBadge,
  button,
  inputClass,
} from "@/components/admin/ui";

interface Cv {
  id: string;
  name: string;
  summary: string;
  tags: string[];
  href: string;
  size: number | null;
  visible: boolean;
  file_updated_at: string;
  docx: {
    href: string;
    size: number | null;
    updated_at: string;
    older: boolean;
  } | null;
}

interface Details {
  name: string;
  summary: string;
  tags: string[];
}

const BLANK: Details = { name: "", summary: "", tags: [] };

/** Send a request to the CV API; throws the server's own explanation. */
async function send(url: string, method: string, body?: FormData | object) {
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    body: isForm ? body : body && JSON.stringify(body),
    headers:
      body && !isForm ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "That did not work. Try again.");
  }
}

function CvForm({
  id,
  initial,
  withFile,
  busy,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  id: string;
  initial: Details;
  withFile?: boolean;
  busy: boolean;
  submitLabel: string;
  onSubmit: (details: Details, file: File | null) => void;
  onCancel: () => void;
}) {
  const [details, setDetails] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(details, file);
      }}
    >
      <Field label="Name" htmlFor={`${id}-name`}>
        <input
          id={`${id}-name`}
          required
          maxLength={80}
          placeholder="Machine learning"
          className={inputClass}
          value={details.name}
          onChange={(e) => setDetails({ ...details, name: e.target.value })}
        />
      </Field>
      <Field
        label="Short summary"
        htmlFor={`${id}-summary`}
        hint="One or two lines shown on the card."
        counter={{ value: details.summary.length, max: 300 }}
      >
        <textarea
          id={`${id}-summary`}
          rows={2}
          maxLength={300}
          className={inputClass}
          value={details.summary}
          onChange={(e) => setDetails({ ...details, summary: e.target.value })}
        />
      </Field>
      <Field
        label="Skill tags"
        htmlFor={`${id}-tags`}
        hint="Press Enter after each one. Up to 8."
      >
        <TagInput
          id={`${id}-tags`}
          values={details.tags}
          placeholder="Python"
          onChange={(tags) =>
            setDetails((d) => ({ ...d, tags: tags.slice(0, 8) }))
          }
        />
      </Field>
      {withFile && (
        <Field label="PDF file" htmlFor={`${id}-file`} hint="PDF, up to 5 MB.">
          <input
            id={`${id}-file`}
            type="file"
            required
            accept="application/pdf"
            className={inputClass}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>
      )}
      <div className="flex gap-2">
        <button type="submit" className={button("primary")} disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        <button type="button" className={button("ghost")} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function AdminCvsPage() {
  const [cvs, setCvs] = useState<Cv[] | null>(null);
  const [storage, setStorage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/cvs");
      if (!res.ok) throw new Error("Could not load the CVs");
      const data = await res.json();
      setCvs(data.cvs);
      setStorage(data.storage);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the CVs");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  /** Do one change, say how it went, then show the list as the server has it. */
  const run = async (done: string, work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await work();
      setNotice(done);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (details: Details, file: File | null) => {
    if (!file) return;
    const body = new FormData();
    body.append("name", details.name);
    body.append("summary", details.summary);
    body.append("tags", details.tags.join(","));
    body.append("file", file);
    const ok = await run("CV added. It is hidden until you switch it on.", () =>
      send("/api/admin/cvs", "POST", body),
    );
    if (ok) setAdding(false);
  };

  const replace = (cv: Cv, file: File) => {
    const effect = cv.visible
      ? "Visitors will see the new file straight away."
      : "This CV is hidden, but anyone with its file link will get the new file.";
    if (!confirm(`Replace the PDF of "${cv.name}"? ${effect}`)) return;
    const body = new FormData();
    body.append("file", file);
    void run("PDF replaced.", () =>
      send(`/api/admin/cvs/${cv.id}`, "PUT", body),
    );
  };

  const saveDocx = (cv: Cv, file: File) => {
    if (
      !confirm(
        `Upload this Word file for "${cv.name}"? It is public, like the PDF. Check that it has no phone number, comments or tracked changes.`,
      )
    )
      return;
    const body = new FormData();
    body.append("file", file);
    void run("Word file saved.", () =>
      send(`/api/admin/cvs/${cv.id}/docx`, "PUT", body),
    );
  };

  const removeDocx = (cv: Cv) => {
    if (
      !confirm(
        `Remove the Word file of "${cv.name}"? The PDF stays. Links to the Word file stop working.`,
      )
    )
      return;
    void run("Word file removed.", () =>
      send(`/api/admin/cvs/${cv.id}/docx`, "DELETE"),
    );
  };

  const change = (cv: Cv, data: object, done: string) =>
    run(done, () => send(`/api/admin/cvs/${cv.id}`, "PATCH", data));

  const remove = (cv: Cv) => {
    if (
      !confirm(
        `Delete "${cv.name}"? Its files are removed from storage, links to them stop working and this cannot be undone.`,
      )
    )
      return;
    void run("CV deleted.", () => send(`/api/admin/cvs/${cv.id}`, "DELETE"));
  };

  return (
    <>
      <PageHeader
        title="CVs"
        subtitle="The CVs listed on your CV page. These files are public: check a CV has no phone number or address before you upload it."
        actions={
          <>
            <a
              className={button("secondary")}
              href="/cv"
              target="_blank"
              rel="noopener noreferrer"
            >
              View the page
            </a>
            <button
              type="button"
              className={button("primary")}
              onClick={() => setAdding(true)}
              disabled={adding || storage === "none"}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New CV
            </button>
          </>
        }
      />
      {storage === "local" && (
        <p className="mb-6 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          Local development: files are saved in this project&apos;s{" "}
          <code>public/cv</code> folder. On the live site they go to Cloudflare
          R2.
        </p>
      )}
      {storage === "none" && (
        <p className="mb-6 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          File storage is not set up on this server, so uploads are turned off.
        </p>
      )}
      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}
      <p role="status" className="mb-4 text-sm text-emerald-400">
        {notice}
      </p>

      {adding && (
        <Card className="mb-6 p-5">
          <h2 className="mb-4 text-lg font-semibold text-white">New CV</h2>
          <CvForm
            id="new"
            initial={BLANK}
            withFile
            busy={busy}
            submitLabel="Add CV"
            onSubmit={add}
            onCancel={() => setAdding(false)}
          />
        </Card>
      )}

      {cvs === null ? (
        <div className="h-32 animate-pulse rounded-xl bg-gray-900" aria-busy />
      ) : cvs.length === 0 ? (
        <Card>
          <EmptyState
            title="No CVs yet"
            body="Add one with New CV, then switch it on to list it on your CV page."
          />
        </Card>
      ) : (
        <ul className="space-y-4">
          {cvs.map((cv, i) => (
            <li key={cv.id}>
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-white">
                      {cv.name}
                      <StatusBadge
                        status={cv.visible ? "published" : "draft"}
                        label={cv.visible ? "shown" : "hidden"}
                      />
                    </h2>
                    <p className="mt-1 text-sm text-gray-400">{cv.summary}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      PDF updated{" "}
                      {format(new Date(cv.file_updated_at), "d MMM yyyy")}
                      {cv.size ? ` · ${Math.ceil(cv.size / 1024)} KB` : ""}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {cv.docx
                        ? `Word updated ${format(new Date(cv.docx.updated_at), "d MMM yyyy")}${
                            cv.docx.size
                              ? ` · ${Math.ceil(cv.docx.size / 1024)} KB`
                              : ""
                          }`
                        : "No Word file"}
                    </p>
                    {cv.docx?.older && (
                      <p className="mt-1 text-xs text-amber-300">
                        The PDF is newer than the Word file. Replace the Word
                        file too, so both say the same.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cv.visible}
                    aria-label={`Show ${cv.name} on the website`}
                    disabled={busy}
                    onClick={() =>
                      change(
                        cv,
                        { visible: !cv.visible },
                        cv.visible
                          ? `"${cv.name}" is now hidden.`
                          : `"${cv.name}" is now shown.`,
                      )
                    }
                    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
                      cv.visible ? "bg-purple-600" : "bg-gray-700"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                        cv.visible ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                </div>

                {editing === cv.id ? (
                  <div className="mt-4 border-t border-gray-800 pt-4">
                    <CvForm
                      id={cv.id}
                      initial={cv}
                      busy={busy}
                      submitLabel="Save"
                      onCancel={() => setEditing(null)}
                      onSubmit={async ({ name, summary, tags }) => {
                        if (await change(cv, { name, summary, tags }, "Saved."))
                          setEditing(null);
                      }}
                    />
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <a
                      className={button("secondary")}
                      href={cv.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View PDF
                    </a>
                    <label
                      className={`${button("secondary")} cursor-pointer focus-within:ring-2 focus-within:ring-purple-400`}
                    >
                      <FileUp className="h-4 w-4" aria-hidden="true" />
                      Replace PDF
                      <input
                        type="file"
                        accept="application/pdf"
                        className="sr-only"
                        disabled={busy || storage === "none"}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) replace(cv, file);
                        }}
                      />
                    </label>
                    {cv.docx && (
                      <a
                        className={button("secondary")}
                        href={cv.docx.href}
                        download
                      >
                        Download Word
                      </a>
                    )}
                    <label
                      className={`${button("secondary")} cursor-pointer focus-within:ring-2 focus-within:ring-purple-400`}
                    >
                      <FileUp className="h-4 w-4" aria-hidden="true" />
                      {cv.docx ? "Replace Word" : "Add Word"}
                      <input
                        type="file"
                        accept=".docx"
                        className="sr-only"
                        disabled={busy || storage === "none"}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) saveDocx(cv, file);
                        }}
                      />
                    </label>
                    {cv.docx && (
                      <button
                        type="button"
                        className={button("danger")}
                        disabled={busy}
                        onClick={() => removeDocx(cv)}
                      >
                        Remove Word
                      </button>
                    )}
                    <button
                      type="button"
                      className={button("secondary")}
                      onClick={() => setEditing(cv.id)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={button("ghost")}
                      aria-label={`Move ${cv.name} up`}
                      disabled={busy || i === 0}
                      onClick={() => change(cv, { move: "up" }, "Moved.")}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={button("ghost")}
                      aria-label={`Move ${cv.name} down`}
                      disabled={busy || i === cvs.length - 1}
                      onClick={() => change(cv, { move: "down" }, "Moved.")}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${button("danger")} ml-auto`}
                      disabled={busy}
                      onClick={() => remove(cv)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
