import { act, fireEvent, render, screen } from "@testing-library/react";
import Cookies from "js-cookie";
import CookieChoiceButton from "@/components/CookieChoiceButton";
import CookieConsent from "@/components/CookieConsent";
import { VISITOR_COOKIE } from "@/lib/cookie-choice";

let path = "/";
jest.mock("next/navigation", () => ({ usePathname: () => path }));

const banner = () => screen.queryByRole("region", { name: "Cookie choice" });

beforeEach(() => {
  path = "/";
  Object.keys(Cookies.get()).forEach((name) => Cookies.remove(name));
});

describe("CookieConsent", () => {
  it("asks, sets nothing until answered, and closes after a no", () => {
    const { unmount } = render(<CookieConsent />);
    expect(banner()).toBeInTheDocument();
    expect(Cookies.get()).toEqual({});
    fireEvent.click(screen.getByRole("button", { name: "Essential only" }));
    expect(banner()).toBeNull();
    expect(Cookies.get(VISITOR_COOKIE)).toBeUndefined();
    unmount();
    render(<CookieConsent />);
    expect(banner()).toBeNull();
  });

  it("gives both answers the same look", () => {
    render(<CookieConsent />);
    const [no, yes] = screen.getAllByRole("button");
    expect(no.className).toBe(yes.className);
  });

  it("can be opened again to take back a yes", () => {
    render(
      <>
        <CookieConsent />
        <CookieChoiceButton />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Allow analytics" }));
    expect(Cookies.get(VISITOR_COOKIE)).toBeDefined();
    act(() =>
      screen.getByRole("button", { name: /change my cookie/i }).click(),
    );
    expect(banner()).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Essential only" }));
    expect(Cookies.get(VISITOR_COOKIE)).toBeUndefined();
  });

  it("stays out of the admin panel", () => {
    path = "/admin/blog";
    render(<CookieConsent />);
    expect(banner()).toBeNull();
  });
});
