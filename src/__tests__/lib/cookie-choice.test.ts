import Cookies from "js-cookie";
import {
  allowedVisitorId,
  CHOICE_COOKIE,
  readChoice,
  saveChoice,
  VISITOR_COOKIE,
} from "@/lib/cookie-choice";

const ID = "3f2b8c1e-4a5d-4e6f-8a7b-9c0d1e2f3a4b";

beforeEach(() => {
  Object.keys(Cookies.get()).forEach((name) => Cookies.remove(name));
});

describe("cookie choice", () => {
  it("is unanswered, with no visitor cookie, until someone answers", () => {
    expect(readChoice()).toBeNull();
    expect(Cookies.get(VISITOR_COOKIE)).toBeUndefined();
  });

  it("sets a usable visitor number after a yes, and keeps it on a second yes", () => {
    saveChoice("analytics");
    const id = Cookies.get(VISITOR_COOKIE);
    expect(allowedVisitorId(Cookies.get(CHOICE_COOKIE), id)).toBe(id);
    saveChoice("analytics");
    expect(Cookies.get(VISITOR_COOKIE)).toBe(id);
  });

  it("sets nothing optional after a no, and deletes the number when a yes is taken back", () => {
    saveChoice("essential");
    expect(Cookies.get()).toEqual({ [CHOICE_COOKIE]: "essential" });
    saveChoice("analytics");
    saveChoice("essential");
    expect(Cookies.get(VISITOR_COOKIE)).toBeUndefined();
  });

  it("asks again when only the old banner was answered, and removes its cookies", () => {
    Cookies.set("portfolio_cookie_consent", "true");
    expect(readChoice()).toBeNull();
    saveChoice("essential");
    expect(Cookies.get("portfolio_cookie_consent")).toBeUndefined();
  });

  it("ignores a visitor number without a yes, or one that is not a real number", () => {
    expect(allowedVisitorId("essential", ID)).toBeNull();
    expect(allowedVisitorId(undefined, ID)).toBeNull();
    expect(allowedVisitorId("analytics", "someone@example.com")).toBeNull();
    expect(allowedVisitorId("analytics", ID)).toBe(ID);
  });
});
