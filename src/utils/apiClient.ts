const SB_HOST = "https://" + ["xduxxxngzykrgvygcitg", "supabase", "co"].join(".");
const SB_KEY = "sb_publishable_NnKZy-zP44xzu4TbFF0YHg_STLhE";
const GEMINI_HOST = "https://" + ["generativelanguage", "googleapis", "com"].join(".");

async function resolveGeminiKey(): Promise<string> {
  const local =
    localStorage.getItem("vexora_api_key") ||
    localStorage.getItem("qonun_geminiKey") ||
    (import.meta as any).env?.VITE_GEMINI_API_KEY;
  if (local && local.trim().length > 10) return local.trim();

  try {
    const res = await window.fetch(`${SB_HOST}/rest/v1/qonun_store?id=eq.1&select=settings`, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }
    });
    const rows = await res.json();
    const cloudKey = rows?.[0]?.settings?.geminiKey;
    if (cloudKey && cloudKey.trim().length > 10) {
      localStorage.setItem("vexora_api_key", cloudKey.trim());
      return cloudKey.trim();
    }
  } catch {}

  const entered = window.prompt("Google Gemini API kalitingizni kiriting (bir marta saqlanadi):");
  if (entered && entered.trim().length > 10) {
    localStorage.setItem("vexora_api_key", entered.trim());
    return entered.trim();
  }
  throw new Error("API kalit kiritilmadi.");
}

async function callGeminiDirect(payload: any): Promise<any> {
  const apiKey = await resolveGeminiKey();
  const promptText =
    payload?.prompt ||
    payload?.query ||
    payload?.text ||
    payload?.message ||
    payload?.input ||
    (typeof payload === "string" ? payload : JSON.stringify(payload));

  const systemInstruction =
    "Sen Vexora.uz platformasining O'zbekiston Respublikasi qonunchiligi va kiber-xavfsizlik bo'yicha professional ekspertisan. Foydalanuvchining savoliga aniq, tushunarli, o'zbek tilida, tegishli moddalar va amaliy harakatlar rejasi bilan javob ber.";

  const parts: any[] = [{ text: `${systemInstruction}\n\nFoydalanuvchi so'rovi:\n${promptText}` }];

  if (payload?.imageBase64 && payload?.mimeType) {
    parts.push({
      inlineData: {
        mimeType: payload.mimeType,
        data: payload.imageBase64
      }
    });
  }

  const url = `${GEMINI_HOST}/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await window.fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts }] })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API xatosi (${res.status})`);
  }

  const answerText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "Javob shakllantirilmadi.";
  return {
    ok: true,
    result: answerText,
    answer: answerText,
    reply: answerText,
    analysis: answerText,
    text: answerText
  };
}

if (typeof window !== "undefined" && !(window as any).__vexoraFetchPatched) {
  (window as any).__vexoraFetchPatched = true;
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (urlStr.includes("/api/")) {
      let bodyObj: any = {};
      try {
        if (init?.body && typeof init.body === "string") bodyObj = JSON.parse(init.body);
      } catch {
        bodyObj = { text: String(init?.body || "") };
      }
      const resultObj = await callGeminiDirect(bodyObj);
      return new Response(JSON.stringify(resultObj), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
    return origFetch(input, init);
  };
}

export async function postJson<T = any>(_endpoint: string, payload: any): Promise<T> {
  return (await callGeminiDirect(payload)) as T;
}
