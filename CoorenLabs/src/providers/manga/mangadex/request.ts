import { withUpstreamLimit } from "../../../core/concurrency";
import { HttpError } from "../shared";

const TIMEOUT = 20_000;

function badGateway(error: unknown, label: string): HttpError {
  const cause = error instanceof Error ? error.message : String(error);
  return new HttpError(502, `${label} is unreachable: ${cause}`);
}

export async function mangadexJson<T>(url: string): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await withUpstreamLimit(() =>
        fetch(url, {
          headers: { "User-Agent": "OtakuVerse/1.0 (https://otakuverse.yariferrera114.workers.dev)" },
          signal: AbortSignal.timeout(TIMEOUT),
        }),
      );
      if (response.ok) return (await response.json()) as T;
      if ((response.status === 429 || response.status >= 500) && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
        continue;
      }
      const detail = (await response.text()).slice(0, 1000);
      void response.body?.cancel();
      throw new HttpError(
        502,
        `MangaDex responded with HTTP ${response.status}: ${detail}`,
      );
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (attempt === 2) throw badGateway(error, "MangaDex");
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
  throw new HttpError(502, "MangaDex is unreachable");
}
