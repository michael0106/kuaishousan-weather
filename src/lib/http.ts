// Shared fetch helpers built on AbortSignal.timeout() and AbortSignal.any() (Baseline, with fallback).

export interface IDeadlineFetchOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  priority?: RequestPriority;
  cache?: RequestCache;
}

function createRequestSignal(userSignal: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  if (typeof AbortSignal.timeout === 'function' && typeof AbortSignal.any === 'function') {
    const deadline = AbortSignal.timeout(timeoutMs);
    return {
      signal: userSignal ? AbortSignal.any([userSignal, deadline]) : deadline,
      cleanup: () => undefined,
    };
  }

  // Fallback for older runtimes without AbortSignal.timeout / AbortSignal.any.
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));
  }, timeoutMs);
  const onUserAbort = () => controller.abort(userSignal?.reason);
  if (userSignal) {
    if (userSignal.aborted) onUserAbort();
    else userSignal.addEventListener('abort', onUserAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      userSignal?.removeEventListener('abort', onUserAbort);
    },
  };
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function formatErrorMessage(error: unknown, fallback = '请求失败，请稍后重试'): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export async function fetchWithDeadline(
  url: string | URL,
  options: IDeadlineFetchOptions = {},
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 12000;
  const { signal, cleanup } = createRequestSignal(options.signal, timeoutMs);
  try {
    return await fetch(url, {
      signal,
      priority: options.priority ?? 'auto',
      cache: options.cache,
    });
  } catch (error) {
    if (options.signal?.aborted || isAbortError(error)) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error(`网络请求超时（${Math.round(timeoutMs / 1000)} 秒未响应），请稍后重试`, { cause: error });
    }
    if (error instanceof TypeError) {
      throw new Error('网络连接失败，请检查网络后重试', { cause: error });
    }
    throw error;
  } finally {
    cleanup();
  }
}

export async function fetchJsonWithDeadline<T>(
  url: string | URL,
  options: IDeadlineFetchOptions = {},
): Promise<T> {
  const response = await fetchWithDeadline(url, options);
  if (!response.ok) {
    throw new Error(`请求失败（HTTP ${response.status}）`);
  }
  return (await response.json()) as T;
}
