/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { zipOf } from "../utils/zip";

type Fn = (...a: unknown[]) => Promise<unknown>;
const cv = {
  findMany: jest.fn<Fn>(),
  findUnique: jest.fn<Fn>(),
  create: jest.fn<Fn>(),
  update: jest.fn<Fn>(),
  delete: jest.fn<Fn>(),
};
const transaction = jest.fn<Fn>();
const putObject = jest.fn<Fn>();
const deleteObject = jest.fn<Fn>();
let mode = "r2";

jest.mock("@/lib/db", () => ({
  db: { cv, $transaction: (a: unknown) => transaction(a) },
}));
jest.mock("@/lib/storage", () => ({
  putObject: (...a: unknown[]) => putObject(...a),
  deleteObject: (...a: unknown[]) => deleteObject(...a),
  publicUrlFor: (key: string) => `https://media.example.com/${key}`,
  storageMode: () => mode,
}));
jest.mock("@/lib/api-security", () => ({
  secureAdminRoute: (handler: (...a: unknown[]) => unknown) => (req: unknown) =>
    handler(req),
  handleError: (_e: unknown, message: string) =>
    new Response(JSON.stringify({ error: message }), { status: 500 }),
}));

let list: typeof import("@/app/api/admin/cvs/route");
let one: typeof import("@/app/api/admin/cvs/[id]/route");
let word: typeof import("@/app/api/admin/cvs/[id]/docx/route");
beforeAll(async () => {
  list = await import("@/app/api/admin/cvs/route");
  one = await import("@/app/api/admin/cvs/[id]/route");
  word = await import("@/app/api/admin/cvs/[id]/docx/route");
});

const row = (over: Record<string, unknown> = {}) => ({
  id: "a",
  name: "DevOps",
  summary: "",
  tags: [],
  key: "cv/Oluwabamise_Omolaso_DevOps_CV.pdf",
  url: "https://media.example.com/cv/Oluwabamise_Omolaso_DevOps_CV.pdf",
  size: 10,
  visible: false,
  position: 0,
  fileUpdatedAt: new Date("2026-12-05T00:00:00Z"),
  docxSize: null,
  docxUpdatedAt: null,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mode = "r2";
  cv.findMany.mockResolvedValue([]);
  cv.create.mockImplementation(async (a) =>
    row((a as { data: Record<string, unknown> }).data),
  );
  cv.update.mockImplementation(async (a) =>
    row((a as { data: Record<string, unknown> }).data),
  );
  cv.delete.mockResolvedValue(row());
  putObject.mockResolvedValue("https://media.example.com/x.pdf");
  deleteObject.mockResolvedValue(undefined);
  transaction.mockResolvedValue([]);
});

const form = (
  method: string,
  fields: Record<string, string>,
  file?: string | Uint8Array,
) => {
  const body = new FormData();
  Object.entries(fields).forEach(([k, v]) => body.append(k, v));
  if (file !== undefined)
    body.append(
      "file",
      new File([file as BlobPart], "cv.pdf", { type: "application/pdf" }),
    );
  return new Request("http://x/api/admin/cvs", { method, body }) as never;
};
const json = (method: string, data: unknown) =>
  new Request("http://x/api/admin/cvs/a", {
    method,
    body: JSON.stringify(data),
    headers: { "content-type": "application/json" },
  }) as never;
const at = (id = "a") => ({ params: Promise.resolve({ id }) });

describe("adding a CV", () => {
  it("stores the PDF, hidden, with a no-cache header", async () => {
    const res = await list.POST(
      form("POST", { name: "Machine learning", tags: "Python" }, "%PDF-1.7"),
    );
    expect(res.status).toBe(201);
    const data = (
      cv.create.mock.calls[0][0] as { data: Record<string, unknown> }
    ).data;
    expect(data.visible).toBe(false);
    expect(data.tags).toEqual(["Python"]);
    expect(putObject).toHaveBeenCalledWith(
      "cv/Oluwabamise_Omolaso_Machine_Learning_CV.pdf",
      expect.any(Buffer),
      "application/pdf",
      "no-cache",
    );
  });

  it("refuses a file that is not really a PDF", async () => {
    const res = await list.POST(form("POST", { name: "X" }, "<html>"));
    expect(res.status).toBe(415);
    expect(putObject).not.toHaveBeenCalled();
    expect(cv.create).not.toHaveBeenCalled();
  });

  it("asks for a name and a file", async () => {
    expect((await list.POST(form("POST", {}, "%PDF-1.7"))).status).toBe(400);
    expect((await list.POST(form("POST", { name: "X" }))).status).toBe(400);
  });

  it("leaves no broken row when the upload fails", async () => {
    putObject.mockRejectedValue(new Error("down"));
    const res = await list.POST(form("POST", { name: "X" }, "%PDF-1.7"));
    expect(res.status).toBe(500);
    expect(cv.delete).toHaveBeenCalled();
  });

  it("is refused when storage is not set up", async () => {
    mode = "none";
    const res = await list.POST(form("POST", { name: "X" }, "%PDF-1.7"));
    expect(res.status).toBe(503);
  });
});

describe("changing a CV", () => {
  it("replaces the file at the same address", async () => {
    cv.findUnique.mockResolvedValue(row());
    const res = await one.PUT(form("PUT", {}, "%PDF-1.7 new"), at());
    expect(res.status).toBe(200);
    expect(putObject.mock.calls[0][0]).toBe(row().key);
  });

  it("switches a CV on", async () => {
    cv.findUnique.mockResolvedValue(row());
    const res = await one.PATCH(json("PATCH", { visible: true }), at());
    expect(res.status).toBe(200);
    expect(cv.update).toHaveBeenCalledWith({
      where: { id: "a" },
      data: { visible: true },
    });
  });

  it("moves a CV up by swapping places", async () => {
    cv.findUnique.mockResolvedValue(row({ id: "b", position: 1 }));
    cv.findMany.mockResolvedValue([row(), row({ id: "b", position: 1 })]);
    const res = await one.PATCH(json("PATCH", { move: "up" }), at("b"));
    expect(res.status).toBe(200);
    expect(cv.update.mock.calls.map((c) => c[0])).toEqual([
      { where: { id: "b" }, data: { position: 0 } },
      { where: { id: "a" }, data: { position: 1 } },
    ]);
  });

  it("refuses unknown fields such as the file address", async () => {
    cv.findUnique.mockResolvedValue(row());
    const res = await one.PATCH(json("PATCH", { url: "https://evil" }), at());
    expect(res.status).toBe(400);
    expect(cv.update).not.toHaveBeenCalled();
  });

  it("deletes the file and the row", async () => {
    cv.findUnique.mockResolvedValue(row());
    const res = await one.DELETE(json("DELETE", {}), at());
    expect(res.status).toBe(200);
    expect(deleteObject).toHaveBeenCalledWith(row().key);
    expect(cv.delete).toHaveBeenCalled();
  });

  it("says when the CV does not exist", async () => {
    cv.findUnique.mockResolvedValue(null);
    expect((await one.DELETE(json("DELETE", {}), at())).status).toBe(404);
  });
});

describe("the Word copy", () => {
  const docx = zipOf(["[Content_Types].xml", "word/document.xml"]);
  const key = "cv/Oluwabamise_Omolaso_DevOps_CV.docx";
  const withWord = (day: string) =>
    row({ docxSize: 5, docxUpdatedAt: new Date(`2026-12-${day}T00:00:00Z`) });

  it("is stored next to the PDF, to be downloaded", async () => {
    cv.findUnique.mockResolvedValue(row());
    const res = await word.PUT(form("PUT", {}, docx), at());
    expect(res.status).toBe(200);
    const call = putObject.mock.calls[0];
    expect(call[0]).toBe(key);
    expect(call[4]).toEqual({ download: true });
    expect((await res.json()).docx.href).toContain(`${key}?v=`);
  });

  it.each([
    ["a PDF", "%PDF-1.7"],
    ["a plain zip", zipOf(["a.txt"])],
    [
      "a file with macros",
      zipOf([
        "[Content_Types].xml",
        "word/document.xml",
        "word/vbaProject.bin",
      ]),
    ],
  ])("refuses %s", async (_name, file) => {
    cv.findUnique.mockResolvedValue(row());
    const res = await word.PUT(form("PUT", {}, file), at());
    expect(res.status).toBe(415);
    expect(putObject).not.toHaveBeenCalled();
  });

  it("refuses a file over 5 MB", async () => {
    cv.findUnique.mockResolvedValue(row());
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    expect((await word.PUT(form("PUT", {}, big), at())).status).toBe(413);
  });

  it("is not accepted as the PDF", async () => {
    cv.findUnique.mockResolvedValue(row());
    expect((await one.PUT(form("PUT", {}, docx), at())).status).toBe(415);
  });

  it("can be removed without touching the PDF or the CV", async () => {
    cv.findUnique.mockResolvedValue(withWord("06"));
    const res = await word.DELETE(json("DELETE", {}), at());
    expect(res.status).toBe(200);
    expect(deleteObject.mock.calls).toEqual([[key]]);
    expect(cv.delete).not.toHaveBeenCalled();
    expect((await res.json()).docx).toBeNull();
  });

  it("goes when the CV is deleted", async () => {
    cv.findUnique.mockResolvedValue(withWord("06"));
    await one.DELETE(json("DELETE", {}), at());
    expect(deleteObject.mock.calls).toEqual([[key], [row().key]]);
  });

  it("is marked when the PDF is newer", async () => {
    cv.findMany.mockResolvedValue([withWord("04"), withWord("06"), row()]);
    const res = await list.GET(json("PUT", {}));
    const { cvs } = await res.json();
    expect(
      cvs.map((c: { docx: { older: boolean } | null }) => c.docx?.older),
    ).toEqual([true, false, undefined]);
  });

  it("says when the CV does not exist", async () => {
    cv.findUnique.mockResolvedValue(null);
    expect((await word.PUT(form("PUT", {}, docx), at())).status).toBe(404);
    expect((await word.DELETE(json("DELETE", {}), at())).status).toBe(404);
  });
});
