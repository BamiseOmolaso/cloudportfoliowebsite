/** Rules for the CV files (a PDF and an optional Word copy) managed at Admin > CVs. */

export const MAX_CV_BYTES = 5 * 1024 * 1024;

/** The first bytes decide what the file is, not its name. */
export const isPdf = (bytes: Uint8Array): boolean =>
  String.fromCharCode(...Array.from(bytes.slice(0, 5))) === "%PDF-";

export const DOCX_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** The names of the files inside a zip, or none when it is not a readable zip. */
function zipNames(bytes: Uint8Array): string[] {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.length < 22 || b.readUInt32LE(0) !== 0x04034b50) return [];
  // The list of contents is at the end; a comment of up to 64 KB may follow it.
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > b.length) return [];
  const count = b.readUInt16LE(end + 10);
  let at = b.readUInt32LE(end + 16);
  const names: string[] = [];
  for (let i = 0; i < count; i++) {
    if (at + 46 > b.length || b.readUInt32LE(at) !== 0x02014b50) return [];
    const nameEnd = at + 46 + b.readUInt16LE(at + 28);
    if (nameEnd > b.length) return [];
    names.push(b.toString("utf8", at + 46, nameEnd));
    at = nameEnd + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return names;
}

/** A Word document (.docx) without macros. A .docx is a zip, so its contents decide. */
export function isDocx(bytes: Uint8Array): boolean {
  const names = zipNames(bytes).map((n) => n.toLowerCase());
  return (
    names.includes("[content_types].xml") &&
    names.includes("word/document.xml") &&
    !names.some((n) => n.endsWith("vbaproject.bin"))
  );
}

/** The Word file's name or address: the PDF's, ending in .docx. */
export const docxOf = (pdf: string): string => pdf.replace(/\.pdf$/i, ".docx");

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
