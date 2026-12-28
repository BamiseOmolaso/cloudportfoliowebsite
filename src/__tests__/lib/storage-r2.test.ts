/** @jest-environment node */
import { putObject } from "@/lib/storage";

const send = jest.fn();
jest.mock("@aws-sdk/client-s3", () => ({
  S3Client: class {
    send = (c: unknown) => send(c);
  },
  PutObjectCommand: class {
    constructor(public input: unknown) {}
  },
  DeleteObjectCommand: class {},
}));

describe("putObject on R2", () => {
  const saved = { ...process.env };
  beforeAll(() => {
    for (const k of [
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_MEDIA_BUCKET",
    ])
      process.env[k] = "x";
    process.env.R2_MEDIA_PUBLIC_URL = "https://media.example.com/";
  });
  afterAll(() => {
    process.env = saved;
  });
  beforeEach(() => send.mockReset().mockResolvedValue({}));

  it("tells the browser to save a file marked for download, under its own name", async () => {
    const url = await putObject(
      "cv/A_CV.docx",
      Buffer.from("x"),
      "t",
      "no-cache",
      {
        download: true,
      },
    );
    expect(url).toBe("https://media.example.com/cv/A_CV.docx");
    expect(send.mock.calls[0][0].input).toMatchObject({
      ContentDisposition: 'attachment; filename="A_CV.docx"',
      CacheControl: "no-cache",
    });
  });

  it("lets every other file open in the browser", async () => {
    await putObject("cv/A_CV.pdf", Buffer.from("x"), "application/pdf");
    expect(send.mock.calls[0][0].input).not.toHaveProperty(
      "ContentDisposition",
    );
  });
});
