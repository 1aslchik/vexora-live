// Shared safe fetch helpers for backend /api/* endpoints

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function getApiJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  const raw = await res.text();
  let parsed: (T & { error?: string; code?: string }) | null = null;
  if (raw.trim()) {
    try {
      parsed = JSON.parse(raw) as T & { error?: string; code?: string };
    } catch {
      throw new ApiError(`Server javobini o‘qib bo‘lmadi (HTTP ${res.status}).`, res.status);
    }
  }
  if (!res.ok) {
    throw new ApiError(parsed?.error || `So‘rov xatoligi (HTTP ${res.status}).`, res.status, parsed?.code);
  }
  if (!parsed) {
    throw new ApiError('Server bo‘sh javob qaytardi.', res.status);
  }
  return parsed;
}

export async function postApiJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  let parsed: (T & { error?: string; code?: string }) | null = null;
  if (raw.trim()) {
    try {
      parsed = JSON.parse(raw) as T & { error?: string; code?: string };
    } catch {
      throw new ApiError(`Server javobini o‘qib bo‘lmadi (HTTP ${res.status}).`, res.status);
    }
  }
  if (!res.ok) {
    throw new ApiError(parsed?.error || `Server xatoligi (HTTP ${res.status}).`, res.status, parsed?.code);
  }
  if (!parsed) {
    throw new ApiError('Server bo‘sh javob qaytardi.', res.status);
  }
  return parsed;
}
