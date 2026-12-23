/** @jest-environment node */
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { withTimeout } from "@/lib/timeout";

afterEach(() => {
  jest.useRealTimers();
});

/** Work that never answers. */
const silence = () => new Promise<never>(() => undefined);

describe("withTimeout", () => {
  it("passes on the answer and leaves no timer behind", async () => {
    jest.useFakeTimers();
    await expect(
      withTimeout(Promise.resolve("ok"), 1000, "Resend"),
    ).resolves.toBe("ok");
    expect(jest.getTimerCount()).toBe(0);
  });

  it("passes on a failure and leaves no timer behind", async () => {
    jest.useFakeTimers();
    await expect(
      withTimeout(Promise.reject(new Error("refused")), 1000, "Resend"),
    ).rejects.toThrow("refused");
    expect(jest.getTimerCount()).toBe(0);
  });

  it("gives up on work that never answers", async () => {
    jest.useFakeTimers();
    const result = withTimeout(silence(), 1000, "Resend");
    const check = expect(result).rejects.toThrow(
      "Resend did not answer in time",
    );
    await jest.advanceTimersByTimeAsync(1000);
    await check;
    expect(jest.getTimerCount()).toBe(0);
  });
});
