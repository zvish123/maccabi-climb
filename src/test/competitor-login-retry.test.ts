import { describe, expect, it, vi } from "vitest";

import { retryCompetitorSignIn } from "@/lib/competitor-login-retry";

describe("competitor sign-in retries", () => {
  it("does not retry a successful sign-in", async () => {
    const session = { access_token: "token" };
    const signIn = vi.fn().mockResolvedValue(session);
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(retryCompetitorSignIn(signIn, sleep)).resolves.toBe(session);
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("retries a rejection until sign-in succeeds", async () => {
    const session = { access_token: "token" };
    const signIn = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error("temporarily unavailable"))
      .mockResolvedValue(session);
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(retryCompetitorSignIn(signIn, sleep)).resolves.toBe(session);
    expect(signIn).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it("stops after five attempts so the visitor gets a clear failure", async () => {
    const signIn = vi.fn().mockResolvedValue(null);
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(retryCompetitorSignIn(signIn, sleep)).resolves.toBeNull();
    expect(signIn).toHaveBeenCalledTimes(5);
    expect(sleep).toHaveBeenCalledTimes(4);
    const expectedBaseDelays = [400, 900, 1800, 3000];
    sleep.mock.calls.forEach(([delay], index) => {
      const base = expectedBaseDelays[index] ?? 0;
      expect(delay).toBeGreaterThanOrEqual(base);
      expect(delay).toBeLessThan(base + 250);
    });
  });
});
