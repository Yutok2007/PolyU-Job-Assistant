const DEFAULT_TIMEOUT_MS = 60_000;

export async function fetchJsonWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMessage: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<{ response: Response; body: any }> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const body = await response.json().catch((error: unknown) => {
      if ((error as { name?: string })?.name === "AbortError") throw error;
      return {};
    });
    return { response, body };
  } catch (error) {
    if ((error as { name?: string })?.name === "AbortError") throw new Error(timeoutMessage);
    throw error;
  } finally {
    globalThis.clearTimeout(timeout);
  }
}
