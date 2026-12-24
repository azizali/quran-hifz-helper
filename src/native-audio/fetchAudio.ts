const TIMEOUT_MS = 30_000;

export type DownloadOptions = {
  onProgress?: (loaded: number, total: number) => void;
  /** Stops the download. Ayat already saved are kept. */
  signal?: AbortSignal;
};

/**
 * One ayah's audio, read to its end. A stalled connection ends in an error the
 * reader can see and retry, rather than a download that never finishes.
 */
export const fetchAudio = async (url: string, signal?: AbortSignal): Promise<Response> => {
  // By hand, since iOS 16 has no AbortSignal.any to join the two reasons to stop.
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener("abort", stop);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    stop();
  }, TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Failed to download ${url}: HTTP ${response.status}`);
    // The body can stall too, so it is read here, within the time limit.
    return new Response(await response.arrayBuffer(), { status: response.status, headers: response.headers });
  } catch (error) {
    if (timedOut) throw new Error("the connection timed out", { cause: error });
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
};
