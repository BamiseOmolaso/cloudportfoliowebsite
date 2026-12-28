import { contact, record } from "@/content/portfolio";
import { contactFor, recordFor } from "@/lib/site-content";

jest.mock("@/lib/db", () => ({ db: {} }));
// `cache` only exists in React's server build.
jest.mock("react", () => ({
  ...jest.requireActual<object>("react"),
  cache: (fn: unknown) => fn,
}));

describe("contactFor", () => {
  it("leaves the client work sentence out until it is switched on", () => {
    expect(contactFor({}).clientWork).toBe("");
    expect(
      contactFor({
        "layout.contact": '[{"id":"clientWork","visible":true}]',
      }).clientWork,
    ).toBe(contact.clientWork);
  });
});

describe("recordFor", () => {
  it("leaves the GMC line out until it is switched on", () => {
    expect(recordFor({}).registration).toBe("");
    expect(
      recordFor({
        "layout.about": '[{"id":"registration","visible":true}]',
      }).registration,
    ).toBe(record.registration);
  });
});
