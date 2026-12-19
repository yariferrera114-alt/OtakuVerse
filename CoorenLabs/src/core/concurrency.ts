const MAX_ACTIVE_UPSTREAM_REQUESTS = 6;

let activeRequests = 0;
const pendingRequests: (() => void)[] = [];

export async function withUpstreamLimit<T>(
  request: () => Promise<T>,
): Promise<T> {
  if (activeRequests >= MAX_ACTIVE_UPSTREAM_REQUESTS) {
    await new Promise<void>((resolve) => pendingRequests.push(resolve));
  }

  activeRequests += 1;
  try {
    return await request();
  } finally {
    activeRequests -= 1;
    pendingRequests.shift()?.();
  }
}
