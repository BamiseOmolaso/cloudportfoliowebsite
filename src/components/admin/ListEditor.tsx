"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Card, StatusBadge, Switch, button, inputClass } from "./ui";
import { VERSIONS } from "./versions";

export interface ListField {
  key: string;
  label: string;
  kind: "text" | "textarea" | "select" | "switch" | "words" | "link" | "image";
  options?: string[];
  optionLabels?: Record<string, string>;
  optional?: boolean;
  help?: string;
}
export type FlatItem = Record<string, string | boolean>;
export interface PageList {
  id: string;
  title: string;
  noun: string;
  name: string;
  newestFirst: boolean;
  fields: ListField[];
  items: FlatItem[];
  edited: boolean;
  /** What an item follows when no version is chosen for it; null means both. */
  autoLabel: string | null;
}

/**
 * One list of a page: add, edit, show or hide, move and remove its items. It only changes the
 * draft; the page's Save button stores it.
 */
export default function ListEditor({
  list,
  items,
  onChange,
  onReset,
  saving,
  find = "",
}: {
  list: PageList;
  items: FlatItem[];
  onChange: (items: FlatItem[]) => void;
  onReset: () => void;
  saving: boolean;
  /** The id of a box to start with, from the search: its item is open. */
  find?: string;
}) {
  // Which item is open for editing. One at a time keeps a long list readable.
  const [open, setOpen] = useState<number | null>(() => {
    const start = `list-${list.id}-`;
    const index = find.startsWith(start)
      ? parseInt(find.slice(start.length), 10)
      : NaN;
    return index < items.length ? index : null;
  });

  const set = (index: number, key: string, value: string | boolean) =>
    onChange(
      items.map((it, i) => (i === index ? { ...it, [key]: value } : it)),
    );

  const add = () => {
    const blank: FlatItem = {};
    for (const f of list.fields)
      if (f.kind === "select" && f.options) blank[f.key] = f.options[0];
    onChange(list.newestFirst ? [blank, ...items] : [...items, blank]);
    setOpen(list.newestFirst ? 0 : items.length);
  };
  const move = (index: number, by: -1 | 1) => {
    const to = index + by;
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    [next[index], next[to]] = [next[to], next[index]];
    onChange(next);
    if (open === index) setOpen(to);
    else if (open === to) setOpen(index);
  };
  const remove = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
    setOpen(null);
  };

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">
            {list.title}
            {list.edited && (
              <span className="ml-2 align-middle">
                <StatusBadge status="edited" />
              </span>
            )}
          </h2>
          <p className="mt-1 text-sm text-gray-400">
            {list.newestFirst && "Newest at the top. "}
            Switch one off to hide it and keep it here, or remove it. Save to
            apply.
          </p>
        </div>
        <div className="flex gap-2">
          {list.edited && (
            <button
              type="button"
              className={button("ghost")}
              onClick={onReset}
              disabled={saving}
            >
              Reset to original
            </button>
          )}
          <button type="button" className={button("secondary")} onClick={add}>
            Add {list.noun}
          </button>
        </div>
      </div>
      <ol className="divide-y divide-gray-800 rounded-lg border border-gray-800">
        {items.map((item, i) => {
          const name = String(item[list.name] || `New ${list.noun}`);
          const shown = item.hidden !== true;
          const isOpen = open === i;
          const panel = `list-${list.id}-${i}`;
          return (
            <li key={i} className="px-3 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex shrink-0 flex-col">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label={`Move ${name} up`}
                    className="rounded p-0.5 text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-25"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === items.length - 1}
                    aria-label={`Move ${name} down`}
                    className="rounded p-0.5 text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-25"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="min-w-0 flex-1 basis-40">
                  <p
                    className={`text-sm font-medium ${shown ? "text-white" : "text-gray-500 line-through"}`}
                  >
                    {name}
                  </p>
                  {typeof item.when === "string" && list.name !== "when" && (
                    <p className="text-xs text-gray-500">{item.when}</p>
                  )}
                </div>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    className={button("ghost")}
                    aria-expanded={isOpen}
                    aria-controls={panel}
                    aria-label={`${isOpen ? "Close" : "Edit"} ${name}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    {isOpen ? "Close" : "Edit"}
                  </button>
                  <button
                    type="button"
                    className={button("danger")}
                    aria-label={`Remove ${name}`}
                    onClick={() => remove(i)}
                  >
                    Remove
                  </button>
                  <Switch
                    checked={shown}
                    onChange={(v) => set(i, "hidden", !v)}
                    label={`Show ${name}`}
                  />
                </div>
              </div>
              {isOpen && (
                <div id={panel} className="mt-4 space-y-4 pb-2">
                  {list.fields.map((f) => {
                    const id = `${panel}-${f.key}`;
                    const value = item[f.key];
                    const common = {
                      id,
                      value: typeof value === "string" ? value : "",
                      className: inputClass,
                      "aria-describedby": f.help ? `${id}-help` : undefined,
                    };
                    return (
                      <div key={f.key}>
                        <label
                          htmlFor={f.kind === "switch" ? undefined : id}
                          className="mb-1.5 block text-sm font-medium text-gray-200"
                        >
                          {f.label}
                          {f.optional && (
                            <span className="font-normal text-gray-500">
                              {" "}
                              (optional)
                            </span>
                          )}
                        </label>
                        {f.kind === "switch" ? (
                          <Switch
                            checked={value === true}
                            onChange={(v) => set(i, f.key, v)}
                            label={f.label}
                          />
                        ) : f.kind === "select" ? (
                          <select
                            {...common}
                            onChange={(e) => set(i, f.key, e.target.value)}
                          >
                            {f.options?.map((o) => (
                              <option key={o} value={o}>
                                {f.optionLabels?.[o] ?? o}
                              </option>
                            ))}
                          </select>
                        ) : f.kind === "textarea" ? (
                          <textarea
                            {...common}
                            rows={3}
                            maxLength={1000}
                            onChange={(e) => set(i, f.key, e.target.value)}
                          />
                        ) : (
                          <input
                            {...common}
                            type="text"
                            maxLength={500}
                            onChange={(e) => set(i, f.key, e.target.value)}
                          />
                        )}
                        {f.help && (
                          <p
                            id={`${id}-help`}
                            className="mt-1 text-xs text-gray-500"
                          >
                            {f.help}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  <div>
                    <label
                      htmlFor={`${panel}-audience`}
                      className="mb-1.5 block text-sm font-medium text-gray-200"
                    >
                      Show it in
                    </label>
                    <select
                      id={`${panel}-audience`}
                      className={inputClass}
                      value={
                        typeof item.audience === "string" ? item.audience : ""
                      }
                      onChange={(e) => set(i, "audience", e.target.value)}
                    >
                      {list.autoLabel && (
                        <option value="">{list.autoLabel} (default)</option>
                      )}
                      {VERSIONS.map((v) => (
                        <option
                          key={v.value}
                          value={
                            v.value === "both" && !list.autoLabel ? "" : v.value
                          }
                        >
                          {v.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-gray-500">
                      Used when the site shows only one side. See Site focus.
                    </p>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
