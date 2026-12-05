/** Rules for the CV PDFs managed at Admin > CVs. */

export const MAX_CV_BYTES = 5 * 1024 * 1024;

/** The first bytes decide what the file is, not its name. */
export const isPdf = (bytes: Uint8Array): boolean =>
  String.fromCharCode(...Array.from(bytes.slice(0, 5))) === "%PDF-";

/** A readable object name for a new CV that no other CV is using. */
export function cvKey(name: string, taken: string[]): string {
  const words = (name.match(/[A-Za-z0-9]+/g) ?? [])
    .filter((w) => w.toLowerCase() !== "cv")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("_")
    .slice(0, 60);
  const base = ["cv/Oluwabamise_Omolaso", words, "CV"]
    .filter(Boolean)
    .join("_");
  const used = new Set(taken.map((k) => k.toLowerCase()));
  let key = `${base}.pdf`;
  for (let n = 2; used.has(key.toLowerCase()); n++) key = `${base}_${n}.pdf`;
  return key;
}

/** The public link: it changes whenever the file does, so no old copy is shown from a cache. */
export const cvHref = (url: string, fileUpdatedAt: Date): string =>
  `${url}?v=${fileUpdatedAt.getTime()}`;

/** "Python, SQL" -> ["Python", "SQL"], at most 8 short tags. */
export function parseTags(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  const tags = raw
    .split(",")
    .map((t) => t.trim().slice(0, 30))
    .filter(Boolean);
  return Array.from(new Set(tags)).slice(0, 8);
}
