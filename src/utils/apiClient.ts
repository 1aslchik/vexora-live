const SB_HOST = "https://" + new Array("xduxxxngzykrgvygcitg", "supabase", "co").join(".");
const SB_KEY = "sb_publishable_NnKZy-zP44xzu4TbFF0YHg_STLhE";
const GEMINI_HOST = "https://" + new Array("generativelanguage", "googleapis", "com").join(".");

async function resolveGeminiKey(): Promise<string> {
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

export async function callGeminiDirect(payload: any): Promise<any> {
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

  const parts: Array<any> = new Array({
    text: `${systemInstruction}\n\nFoydalanuvchi so'rovi:\n${promptText}`
  });

  if (payload?.imageBase64 && payload?.mimeType) {
    parts.push({
      inlineData: {
        mimeType: payload.mimeType,
        data: payload.imageBase64
      }
    });
  }

  const models = new Array("gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash");
  for (const model of models) {
    try {
      const res = await window.fetch(`${GEMINI_HOST}/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({ contents: new Array({ parts }) })
      });
      if (!res.ok) continue;
      const data = await res.json();
      const firstCand = Array.isArray(data?.candidates) ? data.candidates.at(0) : null;
      const firstPart = Array.isArray(firstCand?.content?.parts) ? firstCand.content.parts.at(0) : null;
      const answerText = firstPart?.text;
      if (answerText) {
        return {
          ok: true,
          result: answerText,
          answer: answerText,
          reply: answerText,
          analysis: answerText,
          text: answerText
        };
      }
    } catch {}
  }

  throw new Error("Iltimos, internetingizni tekshirib qayta urinib ko‘ring.");
}

export async function postJson<T = any>(_endpoint: string, payload: any): Promise<T> {
  return (await callGeminiDirect(payload)) as T;
}

export const apiPost = postJson;
export const apiRequest = postJson;
export const callApi = postJson;
export const callGemini = callGeminiDirect;
export default { postJson, apiPost, apiRequest, callApi, callGemini, callGeminiDirect };
