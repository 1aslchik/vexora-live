const SB_HOST = "https://" + new Array("xduxxxngzykrgvygcitg", "supabase", "co").join(".");
const SB_KEY = "sb_publishable_NnKZy-zP44xzu4TbFF0YHg_STLhE";
const GROQ_URL = "https://" + new Array("api", "groq", "com").join(".") + "/openai/v1/chat/completions";

async function resolveApiKey(): Promise<string> {
  try {
    const res = await window.fetch(`${SB_HOST}/rest/v1/qonun_store?id=eq.1&select=settings`, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }
    });
    const rows = await res.json();
    const firstRow = Array.isArray(rows) ? rows.at(0) : null;
    const cloudKey = firstRow?.settings?.geminiKey;
    if (cloudKey && cloudKey.trim().length > 10) {
      localStorage.setItem("vexora_api_key", cloudKey.trim());
      return cloudKey.trim();
    }
  } catch {}

  const local =
    localStorage.getItem("vexora_api_key") ||
    localStorage.getItem("qonun_geminiKey") ||
    "";
  return local.trim();
}

export async function callGroqDirect(payload: any): Promise<any> {
  const apiKey = await resolveApiKey();
  const promptText =
    payload?.prompt ||
    payload?.query ||
    payload?.text ||
    payload?.message ||
    payload?.input ||
    payload?.contractText ||
    payload?.situation ||
    (typeof payload === "string" ? payload : JSON.stringify(payload));

  const res = await window.fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: new Array(
        {
          role: "system",
          content:
            "Sen Vexora.uz platformasining O'zbekiston Respublikasi qonunchiligi va kiber-xavfsizlik bo'yicha professional ekspertisan. Foydalanuvchining savoliga aniq, tushunarli, o'zbek tilida, tegishli moddalar va amaliy harakatlar rejasi bilan javob ber."
        },
        {
          role: "user",
          content: promptText
        }
      ),
      temperature: 0.4
    })
  });

  if (!res.ok) {
    throw new Error("Iltimos, internetingizni tekshirib qayta urinib ko‘ring.");
  }

  const data = await res.json();
  const firstChoice = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const answerText = firstChoice?.message?.content || "Javob shakllantirilmadi.";

  return {
    ok: true,
    result: answerText,
    answer: answerText,
    reply: answerText,
    analysis: answerText,
    text: answerText,
    summary: answerText
  };
}

export async function postApiJson<T = any>(_endpoint: string, payload?: any): Promise<T> {
  return (await callGroqDirect(payload || {})) as T;
}

export async function getApiJson<T = any>(_endpoint: string): Promise<T> {
  return { ok: true, status: "ok", items: new Array() } as unknown as T;
}

export const postJson = postApiJson;
export const apiPost = postApiJson;
export const apiRequest = postApiJson;
export const callApi = postApiJson;
export const callGemini = callGroqDirect;
export default { getApiJson, postApiJson, postJson, apiPost, apiRequest, callApi, callGemini, callGroqDirect };
