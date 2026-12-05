import { cvHref, cvKey, isPdf, parseTags } from "@/lib/cv";

const bytes = (s: string) => Uint8Array.from(Buffer.from(s));

describe("CV file rules", () => {
  it("accepts a file only when its first bytes say PDF", () => {
    expect(isPdf(bytes("%PDF-1.7 ..."))).toBe(true);
    expect(isPdf(bytes("<svg></svg>"))).toBe(false);
    expect(isPdf(bytes("%PD"))).toBe(false);
  });

  it("builds a readable file address from the name", () => {
    expect(cvKey("Machine learning", [])).toBe(
      "cv/Oluwabamise_Omolaso_Machine_Learning_CV.pdf",
    );
    expect(cvKey("DevOps CV", [])).toBe("cv/Oluwabamise_Omolaso_DevOps_CV.pdf");
    expect(cvKey("../../etc", [])).toBe("cv/Oluwabamise_Omolaso_Etc_CV.pdf");
    expect(cvKey("!!!", [])).toBe("cv/Oluwabamise_Omolaso_CV.pdf");
  });

  it("never reuses the address of another CV", () => {
    const first = cvKey("DevOps", []);
    const second = cvKey("devops", [first]);
    expect(second).not.toBe(first);
    expect(second).toBe("cv/Oluwabamise_Omolaso_Devops_CV_2.pdf");
    expect(cvKey("devops", [first, second])).toMatch(/_CV_3\.pdf$/);
  });

  it("changes the public link when the file is replaced", () => {
    const url = "https://media.example.com/cv/a.pdf";
    const a = cvHref(url, new Date("2026-12-01T00:00:00Z"));
    const b = cvHref(url, new Date("2026-12-02T00:00:00Z"));
    expect(a.startsWith(`${url}?v=`)).toBe(true);
    expect(a).not.toBe(b);
  });

  it("tidies a list of skill tags", () => {
    expect(parseTags(" Python, SQL ,,Python ")).toEqual(["Python", "SQL"]);
    expect(parseTags("a,b,c,d,e,f,g,h,i,j")).toHaveLength(8);
    expect(parseTags("x".repeat(60))[0]).toHaveLength(30);
    expect(parseTags(null)).toEqual([]);
  });
});
