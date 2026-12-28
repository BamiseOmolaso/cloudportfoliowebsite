import { fireEvent, render, screen } from "@testing-library/react";
import ErrorPage from "@/app/error";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import NotFound from "@/app/not-found";
import { FOCUS_KEY } from "@/content/focus";

const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
jest.mock("@/app/fonts", () => ({ fontVars: "" }));
const mockEdits = jest.fn();
const mockHidden = jest.fn();
jest.mock("@/lib/site-content", () => ({ getOverrides: () => mockEdits() }));
jest.mock("@/lib/focus", () => ({ hiddenPages: () => mockHidden() }));

const SECRET = "connect ECONNREFUSED database";

describe("when a page crashes", () => {
  beforeEach(() =>
    jest.spyOn(console, "error").mockImplementation(() => undefined),
  );
  afterEach(() => jest.restoreAllMocks());

  it("offers another try and Home, and never shows the error", () => {
    const reset = jest.fn();
    render(<ErrorPage error={new Error(SECRET)} reset={reset} />);
    expect(screen.queryByText(new RegExp(SECRET))).toBeNull();
    expect(screen.getByRole("link", { name: "Go to Home" })).toHaveAttribute(
      "href",
      "/",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refresh).toHaveBeenCalled();
    expect(reset).toHaveBeenCalled();
  });

  it("does the same when the crash is in the browser", () => {
    const Broken = () => {
      throw new Error(SECRET);
    };
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByText("Something went wrong.")).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(SECRET))).toBeNull();
  });
});

describe("page not found", () => {
  const projects = () =>
    screen.getByRole("link", { name: "See my projects" }).getAttribute("href");
  it("leads to the projects", async () => {
    mockEdits.mockResolvedValue({ "notFoundPage.title": "Edited title" });
    mockHidden.mockResolvedValue([]);
    render(await NotFound());
    expect(projects()).toBe("/projects");
    expect(screen.getByText("Edited title")).toBeInTheDocument();
  });
  it("leads to the data projects in the data version", async () => {
    mockEdits.mockResolvedValue({ [FOCUS_KEY]: "data" });
    mockHidden.mockResolvedValue(["/projects", "/cloud"]);
    render(await NotFound());
    expect(projects()).toBe("/data");
  });
});
