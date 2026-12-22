const MAX_SIGN_IN_ATTEMPTS = 5;
const RETRY_DELAYS_MS = [400, 900, 1800, 3000] as const;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries a rejected sign-in inside the original login request, so the per-minute login
 * counter is not incremented again. Jitter keeps a crowd from retrying in one synchronized wave.
 */
export async function retryCompetitorSignIn<T>(
  signIn: () => Promise<T | null>,
  sleep: (ms: number) => Promise<void> = wait,
): Promise<T | null> {
  for (let attempt = 0; attempt < MAX_SIGN_IN_ATTEMPTS; attempt += 1) {
    try {
      const result = await signIn();
      if (result !== null) return result;
    } catch {
      // A failed auth request is retried; the caller returns a clear error after the last one.
    }

    if (attempt < MAX_SIGN_IN_ATTEMPTS - 1) {
      const baseDelay = RETRY_DELAYS_MS[attempt] ?? 0;
      await sleep(baseDelay + Math.floor(Math.random() * 250));
    }
  }
  return null;
}
