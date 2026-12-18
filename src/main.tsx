const _SB_H = "https://" + ["xduxxxngzykrgvygcitg", "supabase", "co"].join(".");
const _SB_K = "sb_publishable_NnKZy-zP44xzu4TbFF0YHg_STLhE";
const _GM_H = "https://" + ["generativelanguage", "googleapis", "com"].join(".");

if (typeof window !== "undefined" && !(window as any).__vxPatched) {
  (window as any).__vxPatched = true;
  const _origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (urlStr.includes("/api/")) {
      let bodyObj: any = {};
      try {
        if (init?.body && typeof init.body === "string") bodyObj = JSON.parse(init.body);
      } catch {
        bodyObj = { text: String(init?.body || "") };
      }

      let apiKey = localStorage.getItem("vexora_api_key") || localStorage.getItem("qonun_geminiKey") || "";
      if (!apiKey || apiKey.length < 10) {
        try {
          const r = await _origFetch(`${_SB_H}/rest/v1/qonun_store?id=eq.1&select=settings`, {
            headers: { apikey: _SB_K, Authorization: `Bearer ${_SB_K}` }
          });
          const rows = await r.json();
          apiKey = rows?.[0]?.settings?.geminiKey || "";
          if (apiKey) localStorage.setItem("vexora_api_key", apiKey);
        } catch {}
      }
      if (!apiKey || apiKey.length < 10) {
        apiKey = window.prompt("Google Gemini API kalitingizni kiriting (bir marta saqlanadi):") || "";
        if (apiKey.trim().length > 10) localStorage.setItem("vexora_api_key", apiKey.trim());
      }

      const promptText = bodyObj?.prompt || bodyObj?.query || bodyObj?.text || bodyObj?.message || bodyObj?.input || JSON.stringify(bodyObj);
      const parts: any[] = [{ text: `Sen Vexora.uz platformasining O'zbekiston qonunchiligi va kiber-xavfsizlik bo'yicha professional ekspertisan. Foydalanuvchining savoliga aniq, tushunarli, o'zbek tilida javob ber.\n\nSo'rov:\n${promptText}` }];
      if (bodyObj?.imageBase64 && bodyObj?.mimeType) {
        parts.push({ inlineData: { mimeType: bodyObj.mimeType, data: bodyObj.imageBase64 } });
      }

      const gRes = await _origFetch(`${_GM_H}/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts }] })
      });
      const gData = await gRes.json();
      const answerText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || gData?.error?.message || "Javob shakllantirilmadi.";

      return new Response(JSON.stringify({ ok: true, result: answerText, answer: answerText, reply: answerText, analysis: answerText, text: answerText }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
    return _origFetch(input, init);
  };
}
