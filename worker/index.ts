interface Env {
  GROQ_API_KEY: string;
}

const GROQ = 'https://api.groq.com/openai/v1';
const fail = (message: string, status: number) => Response.json({ error: { message } }, { status });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method !== 'POST') return fail('Not found', 404);
    // Blocks other websites' browsers; it is not protection against scripts.
    if (req.headers.get('Origin') !== url.origin) return fail('Forbidden', 403);
    if (!env.GROQ_API_KEY) return fail('Server is not configured', 503);

    const auth = { Authorization: `Bearer ${env.GROQ_API_KEY}` };

    if (url.pathname === '/api/groq/chat') {
      const text = await req.text();
      if (text.length > 100_000) return fail('Request too large', 413);
      let input: Record<string, unknown>;
      try {
        input = JSON.parse(text);
      } catch {
        return fail('Bad request', 400);
      }
      return fetch(`${GROQ}/chat/completions`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          messages: input.messages,
          temperature: input.temperature,
          reasoning_effort: 'low',
          max_completion_tokens: Math.min(Number(input.max_completion_tokens) || 4096, 8192),
          response_format: input.response_format,
        }),
      });
    }

    if (url.pathname === '/api/groq/transcribe') {
      const file = (await req.formData()).get('file');
      if (!file || typeof file === 'string' || file.size > 10_000_000) return fail('Bad audio', 400);
      const form = new FormData();
      form.append('file', file, file.name);
      form.append('model', 'whisper-large-v3-turbo');
      form.append('language', 'uz');
      form.append('response_format', 'json');
      return fetch(`${GROQ}/audio/transcriptions`, { method: 'POST', headers: auth, body: form });
    }

    return fail('Not found', 404);
  },
};
