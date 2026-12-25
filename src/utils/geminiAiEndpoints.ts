// Direct browser-side prompt builders, JSON schemas, and response normalizers for all Vexora AI endpoints
// Executed via Google Gemini REST API in apiClient.ts (zero /api/* calls).

export interface GeminiPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface GeminiGenerateOptions {
  model: string;
  fallbackModel?: string;
  parts: GeminiPart[];
  systemInstruction?: string;
  maxOutputTokens?: number;
  responseSchema?: Record<string, unknown>;
  responseMimeType?: 'application/json';
}

export interface GeminiClientDeps {
  generateText: (options: GeminiGenerateOptions) => Promise<string>;
  synthesizeSpeechBase64: (text: string, voiceName?: 'Kore' | 'Charon', style?: string) => Promise<string>;
  parseJson: <T>(rawText: string | undefined) => T;
  createBadRequestError: (message: string) => Error;
}

const AI_ENDPOINTS = new Set([
  '/api/ai-advice',
  '/api/draft-application',
  '/api/analyze-contract',
  '/api/voice-judge',
  '/api/verify-receipt',
  '/api/pro-document',
  '/api/analyze-yhq',
  '/api/pro-pretenziya',
  '/api/tts',
  '/api/quick-chat',
  '/api/pro-court-sim',
  '/api/pro-scam-check',
  '/api/pro-annulment',
  '/api/cyber-shield',
  '/api/law-radar-ask',
  '/api/pro-migration-shield',
  '/api/pro-utility-shield',
  '/api/pro-cyber-detective',
  '/api/pro-fake-receipt',
  '/api/pro-deepfake',
  '/api/pro-shop-trust',
  '/api/pro-password-incident',
  '/api/voice-command',
  '/api/quick-petition',
]);

export function isAiEndpointUrl(url: string): boolean {
  const cleanPath = url.split('?')[0].trim();
  return AI_ENDPOINTS.has(cleanPath);
}

function getNameInstruction(userName?: string): string {
  const first = (userName || '').trim().split(/\s+/)[0];
  if (!first) return '';
  return ` Foydalanuvchining ismi: ${first}. Javobda albatta «${first}» yoki «Hurmatli ${first}» deb o'z ismi bilan murojaat qiling.`;
}

function generateRandomHex(bytesCount: number): string {
  const arr = new Uint8Array(bytesCount);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytesCount; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export async function dispatchAiEndpoint(
  url: string,
  rawBody: unknown,
  deps: GeminiClientDeps
): Promise<unknown> {
  const path = url.split('?')[0].trim();
  const body = rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};

  switch (path) {
    case '/api/ai-advice': {
      const question = typeof body.question === 'string' ? body.question : '';
      const category = typeof body.category === 'string' ? body.category : undefined;
      const bhmAmount = Number(body.bhmAmount) || 412000;
      const userName = typeof body.userName === 'string' ? body.userName : undefined;

      if (!question.trim()) {
        throw deps.createBadRequestError('Iltimos, huquqiy savolingizni kiriting.');
      }

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [{ text: `Toifa: ${category || 'Umumiy huquq'}. BHM: ${bhmAmount} so'm.\nSavol: ${question.trim()}` }],
        maxOutputTokens: 900,
        systemInstruction:
          "Siz O'zbekiston qonunchiligi bo'yicha Vexora (vexora.uz) huquqiy maslahatchisisiz. Faqat sof o'zbek tilida, juda qisqa, lo'nda va maksimal tezlikda javob bering. Konstitutsiya yoki tegishli kodeksning aniq moddasini ko'rsating." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            summary: {
              type: 'string',
              description: '1-blok: Oddiy tilda 1-2 ta qisqa va aniq xulosa gapi.',
            },
            legalProof: {
              type: 'object',
              properties: {
                codeName: { type: 'string', description: 'Kodeks/qonun nomi (masalan: Mehnat kodeksi)' },
                article: { type: 'string', description: 'Aniq modda va bandi (masalan: 154-modda)' },
                explanation: { type: 'string', description: 'Moddaning 1 ta qisqa gapi.' },
              },
              required: ['codeName', 'article', 'explanation'],
            },
            dialogueScript: {
              type: 'object',
              properties: {
                opponentLabel: { type: 'string', description: 'Kimga murojaat qilinmoqda (masalan: Ish beruvchiga)' },
                whatToSay: { type: 'string', description: "Qarshi tomonga aytish uchun 1 ta qisqa, qat'iy gap." },
                nextSteps: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '3 ta juda qisqa amaliy qadam.',
                },
              },
              required: ['opponentLabel', 'whatToSay', 'nextSteps'],
            },
            suggestedDocumentType: {
              type: 'string',
              description: "Ushbu holatga mos rasmiy ariza turi (masalan: Da'vo arizasi, Ma'muriy shikoyat).",
            },
          },
          required: ['summary', 'legalProof', 'dialogueScript', 'suggestedDocumentType'],
        },
      });
      return deps.parseJson<Record<string, unknown>>(raw);
    }

    case '/api/draft-application': {
      const fullName = typeof body.fullName === 'string' ? body.fullName : '';
      const address = typeof body.address === 'string' ? body.address : '';
      const phone = typeof body.phone === 'string' ? body.phone : '';
      const courtName = typeof body.courtName === 'string' ? body.courtName : '';
      const courtAddress = typeof body.courtAddress === 'string' ? body.courtAddress : '';
      const situation = typeof body.situation === 'string' ? body.situation : '';
      const legalProof = typeof body.legalProof === 'string' ? body.legalProof : '';
      const documentType = typeof body.documentType === 'string' ? body.documentType : '';

      if (!situation || !courtName) {
        throw deps.createBadRequestError('Ariza tuzish uchun vaziyat va hududiy sudni tanlang.');
      }

      const documentText = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          {
            text: `Hujjat turi: ${documentType || 'Rasmiy ariza'}\nSud/Idora: ${courtName} (${courtAddress || ''})\nArizachi: ${fullName || '[F.I.Sh.]'}\nManzil: ${address || '[Yashash manzili]'}\nTelefon: ${phone || '[Telefon raqami]'}\nVaziyat: ${situation}\nQonuniy asos: ${legalProof || ''}`,
          },
        ],
        systemInstruction:
          "O'zbekiston Respublikasi sudlari va davlat idoralariga topshiriladigan rasmiy ish yuritish standartlari (F.I.Sh., manzil, sarlavha, asosiy qism, qonuniy asoslar, SO'RAYMAN qismi, ilovalar, sana va imzo) asosida lo'nda va aniq ariza matnini sof o'zbek tilida tuzib bering. Ortiqcha markdown yulduzchalarisiz yozing.",
      });
      return { documentText };
    }

    case '/api/analyze-contract': {
      const text = typeof body.text === 'string' ? body.text : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const userName = typeof body.userName === 'string' ? body.userName : undefined;

      if (!text.trim() && !imageBase64) {
        throw deps.createBadRequestError('Shartnoma matnini kiriting yoki hujjat rasmini yuklang.');
      }

      const parts: GeminiPart[] = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text: text.trim()
          ? `Quyidagi shartnoma yoki hujjatning HAR BIR GAPINI alohida tekshirib tahlil qiling:\n\n${text.trim()}`
          : "Yuklangan hujjat rasmidagi barcha matnni o'qing va HAR BIR GAPINI (yoki bandini) alohida tekshirib, O'zbekiston qonunchiligiga mosligi va xavfli joylarini aniqlang.",
      });

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts,
        systemInstruction:
          "Siz O'zbekiston shartnoma huquqi bo'yicha ekspert-yuristsiz. Berilgan shartnoma matni yoki rasmidagi har bir gapni alohida ajratib tez va aniq tekshiring. Fuqarolik, Mehnat, Uy-joy kodekslari va Iste'molchilar qonuniga zid, nohaq penya, bir tomonlama bekor qilish yoki yashirin xavf soluvchi bandlarni 'danger', e'tibor talab qiladigan joylarni 'warning', xavfsiz gaplarni 'safe' deb belgilang. Har bir gap uchun qisqa izoh va tegishli kodeks moddasini yozing." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            overallRisk: { type: 'string', description: "Umumiy xavf darajasi: 'low', 'medium', yoki 'high'" },
            summary: { type: 'string', description: "Shartnoma bo'yicha qisqa umumiy xulosa (o'zbek tilida)." },
            sentences: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sentence: { type: 'string', description: 'Hujjatdagi aynan bitta gap yoki band.' },
                  status: { type: 'string', description: "'safe', 'warning', yoki 'danger'" },
                  explanation: { type: 'string', description: "Nima uchun xavfli, ogohlantiruvchi yoki xavfsiz ekanligi." },
                  lawArticle: {
                    type: 'string',
                    description: "O'zbekiston qonuni/kodeksi moddasi (xavfsiz bo'lsa 'Qonuniy' yoki tegishli modda).",
                  },
                },
                required: ['sentence', 'status', 'explanation', 'lawArticle'],
              },
            },
          },
          required: ['overallRisk', 'summary', 'sentences'],
        },
      });
      return deps.parseJson<Record<string, unknown>>(raw);
    }

    case '/api/voice-judge': {
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const transcriptText = typeof body.transcriptText === 'string' ? body.transcriptText : '';
      const history = Array.isArray(body.history)
        ? (body.history as Array<{ role?: string; text?: string }>)
        : [];
      const userName = typeof body.userName === 'string' ? body.userName : undefined;

      let userTranscript = transcriptText.trim();
      if (!userTranscript && audioBase64 && mimeType) {
        const transcribed = await deps.generateText({
          model: 'gemini-2.5-flash',
          fallbackModel: 'gemini-2.5-flash',
          parts: [
            { inlineData: { mimeType, data: audioBase64 } },
            {
              text: "Ushbu o'zbek tilidagi audio savolni so'zma-so'z aniq matnga o'giring. Faqat aytilgan matnni qaytaring.",
            },
          ],
        });
        userTranscript = transcribed.trim();
      }

      if (!userTranscript) {
        throw deps.createBadRequestError(
          'Ovoz aniqlanmadi. Iltimos, mikrofon orqali aniqroq gapiring yoki matn kiriting.'
        );
      }

      const historyContext = history
        .slice(-6)
        .map((h) => `${h.role === 'user' ? 'Fuqaro' : 'Ovozli Sudya'}: ${h.text || ''}`)
        .join('\n');

      const rawReply = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          {
            text: `${historyContext ? `Oldingi suhbat:\n${historyContext}\n\n` : ''}Fuqaroning yangi savoli: ${userTranscript}`,
          },
        ],
        systemInstruction:
          "Siz Vexora PRO (vexora.uz) tizimidagi 'Ovozli Sudya' — O'zbekistonning tajribali advokati va sudya maslahatchisisiz. Fuqaroga jonli muloqotda gaplashayotgandek tabiiy, sof va ravon o'zbek tilida 2-3 ta aniq gap bilan javob bering, tegishli O'zbekiston kodeksi moddasini ayting. Markdown belgilarini (*, #, **) ishlatmang." +
          getNameInstruction(userName),
      });

      const replyText = rawReply.replace(/[*#`]/g, '').trim();
      let outAudioBase64: string | null = null;
      try {
        outAudioBase64 = await deps.synthesizeSpeechBase64(
          replyText,
          'Charon',
          'Natural 1.0x normal speaking pace, calm, clear native Uzbek legal advisor speaking smoothly without rushing'
        );
      } catch {
        outAudioBase64 = null;
      }

      return {
        userTranscript,
        replyText,
        audioBase64: outAudioBase64,
        audioMimeType: outAudioBase64 ? 'audio/wav' : null,
      };
    }

    case '/api/verify-receipt': {
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const expectedAmount = Number(body.expectedAmount) || 49000;
      const cardNumber = typeof body.cardNumber === 'string' ? body.cardNumber : '';

      if (!imageBase64 || !mimeType || !mimeType.startsWith('image/')) {
        throw deps.createBadRequestError('To‘lov cheki rasmini (JPG/PNG/WebP) yuklang.');
      }

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          {
            text: `Ushbu rasm O'zbekiston to'lov tizimi (Click, Payme, Uzum, Humo, Uzcard yoki bank) to'lov cheki ekanligini tekshiring. Kutilayotgan PRO narxi: ${expectedAmount} so'm. Qabul qiluvchi karta: ${cardNumber}. Agar rasm haqiqiy to'lov cheki yoki o'tkazma skrinshoti bo'lsa (karta yoki summa mos kelsa yoxud muvaffaqiyatli o'tkazma ko'rinsa), isValidReceipt: true deb qaytaring. Agar bu umuman chek bo'lmasa (masalan, bo'sh rasm, selfi, manzara), isValidReceipt: false deb qaytaring.`,
          },
        ],
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            isValidReceipt: { type: 'boolean' },
            detectedAmount: { type: 'string' },
            detectedDate: { type: 'string' },
            reason: { type: 'string' },
          },
          required: ['isValidReceipt', 'detectedAmount', 'detectedDate', 'reason'],
        },
      });

      const parsed = deps.parseJson<{
        isValidReceipt: boolean;
        detectedAmount: string;
        detectedDate: string;
        reason: string;
      }>(raw);

      const issuedProCode = parsed.isValidReceipt ? `VEXORA-PRO-${generateRandomHex(3)}` : null;

      return {
        ...parsed,
        issuedProCode,
        durationDays: parsed.isValidReceipt ? 30 : 0,
      };
    }

    case '/api/pro-document': {
      const templateName = typeof body.templateName === 'string' ? body.templateName : '';
      const fullName = typeof body.fullName === 'string' ? body.fullName : '';
      const passportInfo = typeof body.passportInfo === 'string' ? body.passportInfo : '';
      const address = typeof body.address === 'string' ? body.address : '';
      const phone = typeof body.phone === 'string' ? body.phone : '';
      const opponentName = typeof body.opponentName === 'string' ? body.opponentName : '';
      const courtName = typeof body.courtName === 'string' ? body.courtName : '';
      const amount = typeof body.amount === 'string' ? body.amount : '';
      const details = typeof body.details === 'string' ? body.details : '';

      if (!templateName) {
        throw deps.createBadRequestError('Hujjat turini tanlang.');
      }

      const content = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          {
            text: `Hujjat turi: ${templateName}
Hududiy sud / Idora: ${courtName || 'Tegishli tumanlararo sud'}
Tuzuvchi (F.I.Sh.): ${fullName || '[F.I.Sh.]'}
Pasport / JSHSHIR: ${passportInfo || '[Kiritilmagan]'}
Manzil: ${address || '[Manzil]'}
Telefon: ${phone || '[Telefon]'}
Ikkinchi tomon / Javobgar: ${opponentName || '[Ikkinchi tomon F.I.Sh. / Tashkilot]'}
Summa (agar tegishli bo‘lsa): ${amount || '[Ko‘rsatilmagan]'}
Qo‘shimcha tafsilotlar: ${details || 'Standart qonuniy shartlar asosida'}`,
          },
        ],
        systemInstruction:
          "O'zbekiston Respublikasi qonunchiligi va rasmiy ish yuritish qoidalariga to'liq mos keladigan yuridik hujjat matnini tuzib bering. Tegishli kodeks moddalarini aniq ko'rsating. Hech qanday markdown belgilari (**, ##, *) ishlatmang — faqat toza rasmiy matn va bo'lim sarlavhalarini yozing.",
      });
      return { content };
    }

    case '/api/analyze-yhq': {
      const situation = typeof body.situation === 'string' ? body.situation : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const bhmAmount = Number(body.bhmAmount) || 412000;
      const userName = typeof body.userName === 'string' ? body.userName : undefined;

      if (!situation.trim() && !imageBase64) {
        throw deps.createBadRequestError('Chorrahadagi vaziyatni yozing yoki rasm/chizma yuklang.');
      }

      const parts: GeminiPart[] = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text: `Hozirgi BHM: ${bhmAmount} so'm.\nHaydovchi vaziyati: ${situation.trim() || 'Yuklangan chorraha/jarima rasmi asosida tahlil qiling.'}`,
      });

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts,
        systemInstruction:
          "Siz O'zbekiston Yo'l harakati qoidalari (YHQ) va MJtK bo'yicha ekspertsiz. Chorrahadagi vaziyat yoki rasm bo'yicha jarimani qaysi MJtK moddalari va YHQ bandlari asosida bekor qilish mumkinligini qisqa va aniq tahlil qiling (svetofor sariq signali YHQ 34-band, ko'rinmaydigan belgi MJtK 17, 271-moddalar, oxirgi zarurat MJtK 18-modda). Tayyor shikoyat matni (complaintDraft) tuzib bering." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            canAppeal: { type: 'boolean', description: 'Jarima ustidan shikoyat berib bekor qilish asosi bormi' },
            appealChance: { type: 'string', description: "'yuqori', 'o‘rta', yoki 'past'" },
            verdictTitle: { type: 'string', description: 'Qisqa huquqiy xulosa sarlavhasi' },
            mjtkArticles: {
              type: 'array',
              items: { type: 'string' },
              description: 'MJtK moddalari va YHQ bandlari',
            },
            analysis: { type: 'string', description: 'Batafsil tahlil (o‘zbek tilida)' },
            evidenceChecklist: {
              type: 'array',
              items: { type: 'string' },
              description: 'Jarimani bekor qilish uchun to‘planishi kerak bo‘lgan dalillar (videoregistrator, foto va h.k.)',
            },
            complaintDraft: {
              type: 'string',
              description: 'YHXBB yoki ma’muriy sudga topshiriladigan tayyor shikoyat matni (markdown belgilarisiz)',
            },
          },
          required: [
            'canAppeal',
            'appealChance',
            'verdictTitle',
            'mjtkArticles',
            'analysis',
            'evidenceChecklist',
            'complaintDraft',
          ],
        },
      });
      return deps.parseJson<Record<string, unknown>>(raw);
    }

    case '/api/pro-pretenziya': {
      const recipientType = typeof body.recipientType === 'string' ? body.recipientType : '';
      const senderName = typeof body.senderName === 'string' ? body.senderName : '';
      const senderPhone = typeof body.senderPhone === 'string' ? body.senderPhone : '';
      const recipientName = typeof body.recipientName === 'string' ? body.recipientName : '';
      const amount = typeof body.amount === 'string' ? body.amount : '';
      const deadlineDays = typeof body.deadlineDays === 'string' ? body.deadlineDays : '';
      const details = typeof body.details === 'string' ? body.details : '';

      if (!details.trim()) {
        throw deps.createBadRequestError('Ogohlantirish xati uchun holat tafsilotlarini kiriting.');
      }

      const content = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          {
            text: `Qabul qiluvchi toifa: ${recipientType || 'Qarzdor / Tashkilot'}
Yuboruvchi (F.I.Sh.): ${senderName || '[F.I.Sh.]'}
Telefon: ${senderPhone || '[Telefon]'}
Qabul qiluvchi (F.I.Sh. / Tashkilot nomi): ${recipientName || '[Qabul qiluvchi]'}
Talab summasi / Nizo predmeti: ${amount || '[Ko‘rsatilmagan]'}
Ixtiyoriy bajarish muddati: ${deadlineDays || '10 kun'}
Holat tafsiloti: ${details.trim()}`,
          },
        ],
        systemInstruction:
          "O'zbekiston Respublikasi qonunchiligi (Fuqarolik kodeksi, Mehnat kodeksi, Iste'molchilar huquqlarini himoya qilish to'g'risidagi qonun) asosida sudgacha yuboriladigan qat'iy yuridik tildagi RASMIY OGOHLANTIRISH XATI (PRETENZIYA / TALABNOMA) matnini tuzib bering. Belgilangan muddatda talab bajarilmasa sudga murojaat qilinishi, davlat boji, penya va advokatlik xarajatlari ham undirilishi qat'iy ko'rsatilsin. Markdown belgilarini (**, ##, *) ishlatmang.",
      });
      return { content };
    }

    case '/api/tts': {
      const text = typeof body.text === 'string' ? body.text : '';
      const cleaned = text.replace(/[*#`]/g, '').trim();
      if (!cleaned) {
        throw deps.createBadRequestError('O‘qish uchun matn kiritilmadi.');
      }
      const audioBase64 = await deps.synthesizeSpeechBase64(
        cleaned.slice(0, 1200),
        'Kore',
        'Natural 1.0x normal speaking pace, clear and calm native Uzbek announcer reading aloud smoothly without speeding up'
      );
      return {
        audioBase64,
        audioMimeType: 'audio/wav',
      };
    }

    case '/api/quick-chat': {
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
      const bhmAmount = Number(body.bhmAmount) || 412000;
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;
      const rawHistory = Array.isArray(body.history) ? body.history : [];

      if (!message) {
        throw deps.createBadRequestError('Xabar matnini kiriting.');
      }

      const historyText = rawHistory
        .slice(-6)
        .map((h) => {
          if (!h || typeof h !== 'object') return '';
          const rec = h as Record<string, unknown>;
          const speaker = rec.role === 'user' ? 'Foydalanuvchi' : 'Vexora';
          const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 500) : '';
          return text ? `${speaker}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n');

      const rawReply = await deps.generateText({
        model: 'gemini-2.5-flash',
        fallbackModel: 'gemini-2.5-flash',
        parts: [
          {
            text: `${historyText ? `Oldingi suhbat:\n${historyText}\n\n` : ''}Foydalanuvchi xabari: ${message}\n(Ma’lumot uchun: hozirgi BHM = ${bhmAmount.toLocaleString('uz-UZ')} so‘m.)`,
          },
        ],
        systemInstruction:
          "Siz Vexora (vexora.uz) platformasining jonli, samimiy va aqlli o'zbekcha suhbatdosh yordamchisisiz.\n" +
          "MUHIM QOIDALAR:\n" +
          "1. Suhbat tabiiy va tirik insondek bo'lsin! Agar foydalanuvchi salomlashsa ('Salom', 'Assalomu alaykum', 'Qalaysiz'), kundalik savol bersa yoki texnik/umumiy narsa so'rasa — majburlab qonun moddalari tiqmang, samimiy, qisqa va aniq javob bering.\n" +
          "2. Agar foydalanuvchi huquq, jarima, shartnoma, mehnat, kiber-firibgarlik yoki xavfsizlik haqida so'rasa — O'zbekiston Respublikasi amaldagi qonunchiligi va tegishli kodeks moddalariga tayangan holda lo'nda (2-4 gapda) aniq yechim bering.\n" +
          "3. Vexora haqida ma'lumotlar: rasmiy Telegram kanalimiz @Vexorarasmiykanal (https://t.me/Vexorarasmiykanal), rasmiy botimiz @vexora_rasmiy_bot (https://t.me/vexora_rasmiy_bot), sayt vexora.uz. Vexora PRO kodlari VEXORA-XXXX (masalan VEXORA-2026) formatida.\n" +
          "4. Markdown belgilarini (*, #, **) ishlatmang. O'zbek tilida sof va tushunarli yozing." +
          getNameInstruction(userName),
      });
      const reply = rawReply.replace(/[*#`]/g, '').trim();
      return { reply: reply || 'Savolingizni biroz aniqroq yozsangiz, jon deb yordam beraman.' };
    }

    case '/api/pro-court-sim': {
      const action = body.action;
      const caseText = typeof body.caseText === 'string' ? body.caseText : '';
      const role = typeof body.role === 'string' ? body.role : '';
      const question = typeof body.question === 'string' ? body.question : '';
      const userAnswer = typeof body.userAnswer === 'string' ? body.userAnswer : '';
      const qaHistory = Array.isArray(body.qaHistory)
        ? (body.qaHistory as Array<{ question: string; answer: string }>)
        : [];
      const userName = typeof body.userName === 'string' ? body.userName : undefined;

      if (action !== 'start' && action !== 'evaluate' && action !== 'strategy') {
        throw deps.createBadRequestError('Noto‘g‘ri simulyator amali ko‘rsatildi.');
      }

      const nameNote = getNameInstruction(userName);

      if (action === 'start') {
        if (!caseText.trim()) {
          throw deps.createBadRequestError('Sud ishi tafsilotini kiriting.');
        }
        const raw = await deps.generateText({
          model: 'gemini-2.5-flash',
          parts: [{ text: `Rol: ${role || 'Da’vogar'}. Sud ishi: ${caseText.trim()}` }],
          systemInstruction:
            "Siz O'zbekiston sudyasi va qarshi tomon advokati rolining eng qat'iy simulyatorisiz. Berilgan sud ishi bo'yicha sudda beriladigan 10 ta eng qiyin, chalg'ituvchi va hal qiluvchi savolni tuzing (ba'zisini 'Sudya', ba'zisini 'Qarshi tomon advokati' bersin). Har bir savolga qisqa yuridik maslahat (hint) ham yozing." +
            nameNote,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'object',
            properties: {
              intro: { type: 'string', description: 'Simulyatsiya boshlanishi bo‘yicha 1 gaplik murojaat' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    index: { type: 'integer' },
                    speaker: { type: 'string', description: "'Sudya' yoki 'Qarshi tomon advokati'" },
                    question: { type: 'string' },
                    hint: { type: 'string' },
                  },
                  required: ['index', 'speaker', 'question', 'hint'],
                },
              },
            },
            required: ['intro', 'questions'],
          },
        });
        return deps.parseJson<Record<string, unknown>>(raw);
      }

      if (action === 'evaluate') {
        if (!question.trim() || !userAnswer.trim()) {
          throw deps.createBadRequestError('Baholash uchun savol va javob matnini kiriting.');
        }
        const raw = await deps.generateText({
          model: 'gemini-2.5-flash',
          parts: [{ text: `Ish: ${caseText}\nSavol: ${question}\nFoydalanuvchi javobi: ${userAnswer}` }],
          systemInstruction:
            "Siz O'zbekiston sud amaliyoti bo'yicha ekspertsiz. Sudda berilgan savolga foydalanuvchi bergan javobni 10 ballik tizimda baholang, kamchiliklarini ko'rsating va O'zbekiston FPK/MJtK/FK bo'yicha eng to'g'ri, g'alaba keltiradigan namunaviy javobni yozing." +
            nameNote,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'object',
            properties: {
              score: { type: 'integer' },
              feedback: { type: 'string' },
              betterAnswer: { type: 'string' },
            },
            required: ['score', 'feedback', 'betterAnswer'],
          },
        });
        return deps.parseJson<Record<string, unknown>>(raw);
      }

      const historyText = qaHistory
        .map((item, idx) => `${idx + 1}) ${item.question}\nJavob: ${item.answer}`)
        .join('\n\n');
      const strategy = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          {
            text: `Ish: ${caseText}\nRol: ${role || 'Da’vogar'}\nSavol-javoblar:\n${historyText || 'Barcha 10 ta savol asosida'}`,
          },
        ],
        systemInstruction:
          "O'zbekiston FPK va sud amaliyotiga tayanib, fuqaroning sudda g'alaba qozonishi uchun aniq, qadam-baqadam YUTISH STRATEGIYASINI (dalillar tartibi, rad etilishi kerak bo'lgan qarshi dalillar, kodeks moddalari, yakuniy nutq formulasi) sof o'zbek tilida tuzib bering. Markdown yulduzchalarisiz yozing." +
          nameNote,
      });
      return { strategy };
    }

    case '/api/pro-scam-check': {
      const companyName = typeof body.companyName === 'string' ? body.companyName : '';
      const stir = typeof body.stir === 'string' ? body.stir : '';
      const suspiciousInput = typeof body.suspiciousInput === 'string' ? body.suspiciousInput : '';
      const userName = typeof body.userName === 'string' ? body.userName : undefined;

      if (!companyName.trim() && !stir.trim() && !suspiciousInput.trim()) {
        throw deps.createBadRequestError('Firma nomi, STIR (INN) yoki shubhali shartnoma/havolani kiriting.');
      }

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          {
            text: `Firma/shaxs: ${companyName || 'Kiritilmagan'}\nSTIR (INN): ${stir || 'Kiritilmagan'}\nShartnoma matni yoki havola: ${suspiciousInput || 'Kiritilmagan'}`,
          },
        ],
        systemInstruction:
          "Siz O'zbekistondagi moliyaviy va yuridik xavfsizlik ekspertisiz. Berilgan firma nomi, 9 xonali STIR (INN) tuzilishi, shartnoma matni yoki Telegram/veb havoladagi firibgarlik alomatlarini (JK 168-modda, 100% oldindan to'lov tuzoqlari, litsenziyasiz faoliyat, domen/rekvizit soxtaligi) tahlil qiling. Eslatma: jonli davlat bazasiga kirishimiz yo'q, shuning uchun xavf omillarini aniq ko'rsatib, foydalanuvchi aynan qaysi rasmiy O'zbekiston reestrlaridan (my.gov.uz, mib.uz, sud.uz, my.soliq.uz, fo.birdarcha.uz) qanday tekshirishi kerakligini qadam-baqadam yozing." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            riskLevel: { type: 'string', description: "'yuqori', 'o‘rta', yoki 'past'" },
            verdictTitle: { type: 'string' },
            summary: { type: 'string' },
            redFlags: { type: 'array', items: { type: 'string' } },
            legalBasis: { type: 'string' },
            officialCheckSteps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  portal: { type: 'string' },
                  url: { type: 'string' },
                  instruction: { type: 'string' },
                },
                required: ['portal', 'url', 'instruction'],
              },
            },
          },
          required: ['riskLevel', 'verdictTitle', 'summary', 'redFlags', 'legalBasis', 'officialCheckSteps'],
        },
      });
      return deps.parseJson<Record<string, unknown>>(raw);
    }

    case '/api/pro-annulment': {
      const docText = typeof body.docText === 'string' ? body.docText : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
      const fullName = typeof body.fullName === 'string' ? body.fullName : '';
      const address = typeof body.address === 'string' ? body.address : '';
      const courtName = typeof body.courtName === 'string' ? body.courtName : '';
      const userName = typeof body.userName === 'string' ? body.userName : undefined;

      if (!docText.trim() && !imageBase64) {
        throw deps.createBadRequestError('Jarima qarori yoki qarz hujjati matni/rasmini yuklang.');
      }

      const parts: GeminiPart[] = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text: `Sud: ${courtName || 'Tegishli tumanlararo ma’muriy / fuqarolik sudi'}\nArizachi: ${fullName || '[F.I.Sh.]'}\nManzil: ${address || '[Manzil]'}\nHujjat/vaziyat: ${docText.trim() || 'Yuklangan qaror/qarz hujjati rasmini o‘qib tahlil qiling.'}`,
      });

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts,
        systemInstruction:
          "Siz O'zbekiston ma'muriy va fuqarolik protsessual huquqi bo'yicha advokatsiz. Yuklangan jarima qarori yoki qarz/MIB talabnomasi matni/rasmidagi protsessual xatolarni (MJtK 17, 18, 36, 271, 281, 309, 315-moddalar; FK 150-modda 3 yillik da'vo muddati; xabardor qilinmaslik, dalil yetishmasligi) toping va jarima/qarzni bekor qilish uchun sudga tayyor rasmiy SHIKOYAT ARIZASINI tuzing (markdown belgilarisiz)." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            canCancel: { type: 'boolean' },
            likelihood: { type: 'string', description: "'yuqori', 'o‘rta', yoki 'past'" },
            verdictTitle: { type: 'string' },
            proceduralErrors: { type: 'array', items: { type: 'string' } },
            legalArticles: { type: 'array', items: { type: 'string' } },
            complaintLetter: { type: 'string' },
          },
          required: ['canCancel', 'likelihood', 'verdictTitle', 'proceduralErrors', 'legalArticles', 'complaintLetter'],
        },
      });
      return deps.parseJson<Record<string, unknown>>(raw);
    }

    case '/api/cyber-shield': {
      const rawInputType = typeof body.inputType === 'string' ? body.inputType.trim().slice(0, 80) : 'umumiy';
      const rawText = typeof body.text === 'string' ? body.text.trim().slice(0, 6000) : '';
      const rawUrl = typeof body.url === 'string' ? body.url.trim().slice(0, 1000) : '';
      const rawPhone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 60) : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;
      const rawFileReport =
        body.fileReport && typeof body.fileReport === 'object' ? (body.fileReport as Record<string, unknown>) : null;

      if (!rawText && !rawUrl && !rawPhone && !imageBase64 && !rawFileReport) {
        throw deps.createBadRequestError(
          'Tahlil qilish uchun shubhali SMS/matn, havola, telefon raqami, rasm yoki fayl (.apk, .ahk, .exe, .bat, .pdf, .zip) kiriting.'
        );
      }

      if (imageBase64) {
        if (!mimeType.startsWith('image/')) {
          throw deps.createBadRequestError(
            'Faqat rasm fayllari (JPG, PNG, WebP, GIF) multimodal ko‘rishga qabul qilinadi.'
          );
        }
        if (imageBase64.length > 14_000_000) {
          throw deps.createBadRequestError('Yuklangan rasm hajmi juda katta (maksimum 10 MB).');
        }
      }

      let fileSummaryBlock = '';
      if (rawFileReport) {
        const safeName = typeof rawFileReport.fileName === 'string' ? rawFileReport.fileName.slice(0, 200) : 'fayl';
        const safeExt = typeof rawFileReport.extension === 'string' ? rawFileReport.extension.slice(0, 30) : '';
        const safeSize = Number(rawFileReport.sizeBytes) || 0;
        const safeSha = typeof rawFileReport.sha256 === 'string' ? rawFileReport.sha256.slice(0, 100) : '';
        const safeMagic = typeof rawFileReport.magicSignature === 'string' ? rawFileReport.magicSignature.slice(0, 140) : '';
        const isSpoofed = Boolean(rawFileReport.isSpoofedExtension);
        const signals = Array.isArray(rawFileReport.riskSignals)
          ? rawFileReport.riskSignals.map((s) => String(s).slice(0, 240)).slice(0, 20)
          : [];
        const entries = Array.isArray(rawFileReport.archiveEntries)
          ? rawFileReport.archiveEntries.map((s) => String(s).slice(0, 160)).slice(0, 25)
          : [];
        const perms = Array.isArray(rawFileReport.permissionsDetected)
          ? rawFileReport.permissionsDetected.map((s) => String(s).slice(0, 80)).slice(0, 20)
          : [];
        const urls = Array.isArray(rawFileReport.extractedUrls)
          ? rawFileReport.extractedUrls.map((s) => String(s).slice(0, 200)).slice(0, 12)
          : [];
        const snippet = typeof rawFileReport.scriptSnippet === 'string' ? rawFileReport.scriptSnippet.slice(0, 1800) : '';

        fileSummaryBlock = [
          'FAYL STATIK FORENSIK HISOBOTI (fayl bajarilmagan, faqat binar/sarlavha tahlili):',
          `- Fayl nomi: ${safeName} (Kengaytmasi: ${safeExt}, Hajmi: ${safeSize} bayt)`,
          `- SHA-256: ${safeSha}`,
          `- Haqiqiy fayl imzosi (Magic Bytes): ${safeMagic}`,
          `- Kengaytma soxtalashtirilganmi: ${isSpoofed ? 'HA — JIDDIY XAVF' : 'Yo‘q'}`,
          signals.length > 0
            ? `- Aniqlangan xavfli signallar:\n  * ${signals.join('\n  * ')}`
            : '- Statik signallar: maxsus troyan imzosi topilmadi',
          perms.length > 0 ? `- Android/Tizim ruxsatlari: ${perms.join(', ')}` : '',
          entries.length > 0 ? `- Arxiv/APK ichidagi fayllar (namuna): ${entries.join(', ')}` : '',
          urls.length > 0 ? `- Fayl ichidan ajratilgan havolalar:\n  * ${urls.join('\n  * ')}` : '',
          snippet ? `- Skript / matn kodi parchasi:\n${snippet}` : '',
        ]
          .filter(Boolean)
          .join('\n');
      }

      const promptSegments = [
        `Tekshiruv turi: ${rawInputType || 'umumiy'}`,
        rawPhone ? `Tekshirilayotgan telefon raqami: ${rawPhone}` : '',
        rawUrl ? `Tekshirilayotgan havola/domen (tahlil uchun matn sifatida): ${rawUrl}` : '',
        rawText ? `Matn / SMS / Taklif mazmuni:\n${rawText}` : '',
        fileSummaryBlock,
        imageBase64 && !rawText && !rawUrl && !fileSummaryBlock
          ? 'Yuklangan to‘lov cheki, yozishma yoki sayt skrinshotini sinchiklab o‘qib, soxtalik va firibgarlik belgilarini aniqlang.'
          : '',
      ].filter(Boolean);

      const parts: GeminiPart[] = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({ text: promptSegments.join('\n\n') });

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        fallbackModel: 'gemini-2.5-flash',
        parts,
        systemInstruction:
          "Siz Vexora Kiber-Himoya markazining bosh kiberxavfsizlik tahlilchisi va O'zbekiston jinoyat huquqi bo'yicha katta ekspertisiz.\n" +
          "VAZIFA: Foydalanuvchi yuborgan SMS, Telegram/veb-havola, telefon raqami, rasm/chek yoki fayl (.apk, .ahk, .exe, .bat, .pdf, .zip) forensik hisobotini CHUQUR, MANTIQIY VA 100% OB'EKTIV tahlil qiling.\n" +
          "FAYL VA SKRIPT TAHLILI QOIDALARI:\n" +
          "- Agar faylda kengaytma soxtalashtirilgan bo'lsa (masalan .pdf niqobidagi .exe yoki qo'shaloq kengaytma .pdf.exe), yoki .apk ichida READ_SMS, RECEIVE_SMS, BIND_ACCESSIBILITY_SERVICE, REQUEST_INSTALL_PACKAGES ruxsatlari bo'lsa, yoki .ahk/.bat/.ps1/.exe ichida klaviatura tutish (keylogger), Telegram bot API ga ma'lumot jo'natish, powershell -enc, PDF /JavaScript chiqsa — bularning har birini batafsil tushuntiring va riskPercent 80-99% ('kritik' yoki 'yuqori_xavf') qo'ying.\n" +
          "- Agar fayl oddiy toza .pdf yoki xavfli ruxsat/buyruqsiz fayl bo'lsa — buni xolis ayting (yolg'on vahima qilmang), ammo noma'lum .apk/.exe/.bat/.ahk fayllarni tekshirilmagan manbadan ochmaslik bo'yicha oqilona ehtiyot choralarini yozing.\n" +
          "HAVOLA VA SMS TAHLILI:\n" +
          "- Rasmiy O'zbekiston davlat portallari (my.gov.uz, lex.uz, sud.uz, soliq.uz, cyber102.uz) va rasmiy domenlar soxta emas — agar ularda OTP so'rash yoki typosquatting (my-gov-uz.click, uzum-bonus.xyz) bo'lmasa riskPercent 5-18% ('xavfsiz').\n" +
          "- Agar OTP/SMS kod, karta CVV, 100% oldindan shaxsiy kartaga to'lov yoki soxta domen bo'lsa — riskPercent 75-100%.\n" +
          "HUQUQIY ASOS: O'zbekiston Jinoyat kodeksining 168-moddasi (Firibgarlik), 169-moddasi (O'g'irlik — AT orqali mablag' o'g'irlash), 278-1–278-7-moddalari (Kompyuter axborotidan qonunga xilof foydalanish, zararli dasturlar yaratish va tarqatish) ga aniq tayaning.\n" +
          "MUROJAAT TARTIBI: 102 va cyber102.uz Kiberxavfsizlik markaziga murojaat qilish hamda dalillarni (SHA-256, skrinshot, havola) saqlash qadamlarini bering. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            riskPercent: { type: 'integer', description: '0 dan 100 gacha xavf foizi' },
            riskLevel: { type: 'string', description: "'xavfsiz', 'shubhali', 'yuqori_xavf', yoki 'kritik'" },
            scamCategory: { type: 'string' },
            verdictTitle: { type: 'string' },
            legalConclusion: { type: 'string' },
            jkArticles: { type: 'array', items: { type: 'string' } },
            detectedIndicators: { type: 'array', items: { type: 'string' } },
            immediateActions: { type: 'array', items: { type: 'string' } },
            cyber102Steps: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'riskPercent',
            'riskLevel',
            'scamCategory',
            'verdictTitle',
            'legalConclusion',
            'jkArticles',
            'detectedIndicators',
            'immediateActions',
            'cyber102Steps',
          ],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      const rawPercent = Number(parsed.riskPercent);
      const clampedPercent = Number.isFinite(rawPercent) ? Math.max(0, Math.min(100, Math.round(rawPercent))) : 50;
      const validLevels = new Set(['xavfsiz', 'shubhali', 'yuqori_xavf', 'kritik']);
      const normalizedLevel =
        typeof parsed.riskLevel === 'string' && validLevels.has(parsed.riskLevel)
          ? parsed.riskLevel
          : clampedPercent >= 80
            ? 'kritik'
            : clampedPercent >= 60
              ? 'yuqori_xavf'
              : clampedPercent >= 30
                ? 'shubhali'
                : 'xavfsiz';

      return {
        riskPercent: clampedPercent,
        riskLevel: normalizedLevel,
        scamCategory: typeof parsed.scamCategory === 'string' ? parsed.scamCategory : 'Kiber-xavfsizlik tekshiruvi',
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Tekshiruv xulosasi',
        legalConclusion: typeof parsed.legalConclusion === 'string' ? parsed.legalConclusion : '',
        jkArticles: Array.isArray(parsed.jkArticles) ? parsed.jkArticles.map(String) : [],
        detectedIndicators: Array.isArray(parsed.detectedIndicators) ? parsed.detectedIndicators.map(String) : [],
        immediateActions: Array.isArray(parsed.immediateActions) ? parsed.immediateActions.map(String) : [],
        cyber102Steps: Array.isArray(parsed.cyber102Steps) ? parsed.cyber102Steps.map(String) : [],
      };
    }

    case '/api/law-radar-ask': {
      const lawTitle = typeof body.lawTitle === 'string' ? body.lawTitle.trim().slice(0, 300) : '';
      const lawArticle = typeof body.lawArticle === 'string' ? body.lawArticle.trim().slice(0, 200) : '';
      const lawSummary = typeof body.lawSummary === 'string' ? body.lawSummary.trim().slice(0, 1500) : '';
      const question = typeof body.question === 'string' ? body.question.trim().slice(0, 2000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!question && !lawTitle) {
        throw deps.createBadRequestError('Qonun mavzusi yoki savolingizni kiriting.');
      }

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          {
            text: `Qonun/o‘zgarish: ${lawTitle}\nModda/Hujjat: ${lawArticle}\nQisqa mazmuni: ${lawSummary}\nFoydalanuvchi savoli: ${question || 'Ushbu qonun o‘zgarishini oddiy tilda tushuntirib bering: nima o‘zgardi, kimga ta’sir qiladi va fuqaro nima qilishi kerak?'}`,
          },
        ],
        systemInstruction:
          "Siz O'zbekiston Respublikasi qonunchiligi bo'yicha huquqshunossiz. Faqat haqiqiy, amaldagi O'zbekiston Respublikasi kodekslari va qonunlariga (Konstitutsiya, MJtK, FK, MK, JK, Iste'molchilar huquqlari to'g'risidagi qonun) asoslanib javob bering. Hech qanday to'qima raqam, to'qima telefon yoki tasdiqlanmagan qaror raqamini o'ylab topmang; agar aniq mahalliy tarif yoki hujjat matnini tekshirish zarur bo'lsa, rasmiy lex.uz portali orqali ko'rishni tavsiya qiling. Javobni oddiy xalqchil o'zbek tilida, markdown belgilarisiz bering." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            whatChanged: { type: 'string' },
            whoIsAffected: { type: 'string' },
            whatToDo: { type: 'array', items: { type: 'string' } },
            legalArticles: { type: 'array', items: { type: 'string' } },
          },
          required: ['headline', 'whatChanged', 'whoIsAffected', 'whatToDo', 'legalArticles'],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      return {
        headline: typeof parsed.headline === 'string' ? parsed.headline : lawTitle || 'Huquqiy tushuntirish',
        whatChanged: typeof parsed.whatChanged === 'string' ? parsed.whatChanged : '',
        whoIsAffected: typeof parsed.whoIsAffected === 'string' ? parsed.whoIsAffected : '',
        whatToDo: Array.isArray(parsed.whatToDo) ? parsed.whatToDo.map(String) : [],
        legalArticles: Array.isArray(parsed.legalArticles) ? parsed.legalArticles.map(String) : [],
      };
    }

    case '/api/pro-migration-shield': {
      const country = typeof body.country === 'string' ? body.country.trim().slice(0, 120) : '';
      const problemType = typeof body.problemType === 'string' ? body.problemType.trim().slice(0, 160) : '';
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 150) : '';
      const passportNumber = typeof body.passportNumber === 'string' ? body.passportNumber.trim().slice(0, 60) : '';
      const cityAbroad = typeof body.cityAbroad === 'string' ? body.cityAbroad.trim().slice(0, 150) : '';
      const employerName = typeof body.employerName === 'string' ? body.employerName.trim().slice(0, 200) : '';
      const phoneOrContact = typeof body.phoneOrContact === 'string' ? body.phoneOrContact.trim().slice(0, 100) : '';
      const details = typeof body.details === 'string' ? body.details.trim().slice(0, 6000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!country || !details) {
        throw deps.createBadRequestError('Davlatni tanlang va yuzaga kelgan muammo tafsilotini yozing.');
      }

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts: [
          {
            text: [
              `Davlat: ${country}`,
              `Muammo turi: ${problemType || 'Mehnat migratsiyasi nizosi'}`,
              `Fuqaro F.I.Sh.: ${fullName || '[F.I.Sh.]'}`,
              `Pasport seriyasi/raqami: ${passportNumber || '[Pasport ma’lumoti]'}`,
              `Chet eldagi shahar/hudud: ${cityAbroad || '[Shahar/hudud]'}`,
              `Ish beruvchi / Tashkilot: ${employerName || '[Ish beruvchi nomi]'}`,
              `Aloqa telefoni: ${phoneOrContact || '[Telefon raqam]'}`,
              `Vaziyat tafsiloti:\n${details}`,
            ].join('\n'),
          },
        ],
        systemInstruction:
          "Siz O'zbekiston Respublikasining mehnat migratsiyasi, konsullik huquqi va xalqaro mehnat standartlari bo'yicha yuqori malakali yuristisiz.\n" +
          "QAT'IY QOIDALAR:\n" +
          "1. Faqat haqiqiy O'zbekiston qonunchiligi va rasmiy idoralarga tayaning: O'zbekiston Respublikasi Konstitutsiyasi (23-modda — chet eldagi fuqarolarni davlat tomonidan himoya qilish va homiylik), O'zbekiston Tashqi mehnat migratsiyasi agentligi (rasmiy 1282 ishonch telefoni va migration.uz portali), O'zbekiston Tashqi ishlar vazirligi (gov.uz/mfa) va tegishli davlatdagi O'zbekiston Elchixonasi / Bosh konsulxonasi.\n" +
          "2. Hech qanday to'qima telefon raqam, to'qima ko'cha manzili yoki soxta qonun raqami yozmang. Elchixona mahalliy manzilini bilmasangiz, aniq manzil va konsul raqamini migration.uz yoki gov.uz/mfa orqali olishni ko'rsating.\n" +
          "3. Agar pasport olib qo'yilgan bo'lsa, pasport fuqaroning va davlatning mulki ekanligi hamda uni ushlab turish noqonuniyligi haqida aniq huquqiy tayanch bering.\n" +
          "4. 'embassyLetter' maydonida O'zbekiston Respublikasining ushbu davlatdagi Elchixonasi (Konsullik bo'limi) hamda Tashqi mehnat migratsiyasi agentligi nomiga yuborish uchun to'liq rasmiy murojaat xatini tuzing (markdown belgilarisiz).\n" +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            urgencyLevel: { type: 'string', description: "'shoshilinch', 'yuqori', yoki 'o‘rta'" },
            verdictTitle: { type: 'string' },
            legalBasis: { type: 'string' },
            rescuePlan: { type: 'array', items: { type: 'string' } },
            evidenceToCollect: { type: 'array', items: { type: 'string' } },
            embassyLetter: { type: 'string' },
          },
          required: ['urgencyLevel', 'verdictTitle', 'legalBasis', 'rescuePlan', 'evidenceToCollect', 'embassyLetter'],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      const validUrgency = new Set(['shoshilinch', 'yuqori', 'o‘rta']);
      const urgencyLevel =
        typeof parsed.urgencyLevel === 'string' && validUrgency.has(parsed.urgencyLevel)
          ? parsed.urgencyLevel
          : 'yuqori';

      return {
        urgencyLevel,
        verdictTitle:
          typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Mehnat migratsiyasi himoya rejasi',
        legalBasis: typeof parsed.legalBasis === 'string' ? parsed.legalBasis : '',
        rescuePlan: Array.isArray(parsed.rescuePlan) ? parsed.rescuePlan.map(String) : [],
        evidenceToCollect: Array.isArray(parsed.evidenceToCollect) ? parsed.evidenceToCollect.map(String) : [],
        embassyLetter: typeof parsed.embassyLetter === 'string' ? parsed.embassyLetter : '',
      };
    }

    case '/api/pro-utility-shield': {
      const utilityType = body.utilityType === 'gaz' || body.utilityType === 'suv' ? body.utilityType : 'elektr';
      const lastReceiptReading =
        body.lastReceiptReading !== undefined && body.lastReceiptReading !== '' ? Number(body.lastReceiptReading) : NaN;
      const currentMeterReading =
        body.currentMeterReading !== undefined && body.currentMeterReading !== '' ? Number(body.currentMeterReading) : NaN;
      const claimedDebtUzs =
        body.claimedDebtUzs !== undefined && body.claimedDebtUzs !== '' ? Number(body.claimedDebtUzs) : NaN;
      const unitTariffUzs =
        body.unitTariffUzs !== undefined && body.unitTariffUzs !== '' ? Number(body.unitTariffUzs) : NaN;

      const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 150) : '';
      const address = typeof body.address === 'string' ? body.address.trim().slice(0, 250) : '';
      const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.trim().slice(0, 80) : '';
      const meterSerial = typeof body.meterSerial === 'string' ? body.meterSerial.trim().slice(0, 80) : '';
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 3000) : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      const hasValidReadings =
        Number.isFinite(lastReceiptReading) &&
        Number.isFinite(currentMeterReading) &&
        lastReceiptReading >= 0 &&
        currentMeterReading >= 0;

      if (!hasValidReadings && !imageBase64) {
        throw deps.createBadRequestError(
          'Oxirgi chek ko‘rsatkichi va hozirgi hisoblagich raqamini kiriting yoki hisoblagich/chek rasmini yuklang.'
        );
      }
      if (!Number.isFinite(claimedDebtUzs) || claimedDebtUzs < 0) {
        throw deps.createBadRequestError('Idora yozgan qarz summasini (so‘mda) to‘g‘ri kiriting.');
      }
      if (imageBase64) {
        if (!mimeType.startsWith('image/')) {
          throw deps.createBadRequestError('Faqat rasm fayllari (JPG, PNG, WebP) qabul qilinadi.');
        }
        if (imageBase64.length > 14_000_000) {
          throw deps.createBadRequestError('Yuklangan rasm hajmi juda katta (maksimum 10 MB).');
        }
      }

      const unitLabel = utilityType === 'elektr' ? 'kVt·soat' : 'm³';
      const providerTitle =
        utilityType === 'elektr'
          ? '«Hududiy elektr tarmoqlari» AJ (tuman/shahar ETK filiali)'
          : utilityType === 'gaz'
            ? '«Hududgazta’minot» AJ (tuman/shahar gaz ta’minoti bo‘limi)'
            : '«O‘zsuvta’minot» AJ (hududiy suv ta’minoti korxonasi)';

      const actualUsage = hasValidReadings ? Math.max(0, Number((currentMeterReading - lastReceiptReading).toFixed(2))) : 0;
      const hasTariff = Number.isFinite(unitTariffUzs) && unitTariffUzs > 0;
      const computedFairAmount = hasValidReadings && hasTariff ? Math.round(actualUsage * unitTariffUzs) : null;
      const computedUnfounded =
        computedFairAmount !== null ? Math.max(0, Math.round(claimedDebtUzs - computedFairAmount)) : null;

      const parts: GeminiPart[] = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text: [
          `Xizmat turi: ${providerTitle}`,
          `Abonent F.I.Sh.: ${fullName || '[F.I.Sh.]'}`,
          `Manzil: ${address || '[Yashash manzili]'}`,
          `Shaxsiy hisob raqami: ${accountNumber || '[Abonent hisob raqami]'}`,
          `Hisoblagich raqami: ${meterSerial || '[Hisoblagich raqami]'}`,
          hasValidReadings
            ? `Oxirgi to‘lov cheki ko‘rsatkichi: ${lastReceiptReading} ${unitLabel}\nHozirgi hisoblagich ko‘rsatkichi: ${currentMeterReading} ${unitLabel}\nHaqiqiy farq (iste’mol): ${actualUsage} ${unitLabel}`
            : 'Ko‘rsatkichlar yuklangan hisoblagich/chek rasmida ko‘rsatilgan.',
          `Idora yozgan qarz summasi: ${Math.round(claimedDebtUzs).toLocaleString('uz-UZ')} so‘m`,
          hasTariff
            ? `Foydalanuvchi ko‘rsatgan tarif: ${unitTariffUzs} so‘m / ${unitLabel}. Hisoblangan haqiqiy summa: ${computedFairAmount?.toLocaleString('uz-UZ')} so‘m. Asossiz ortiqcha qarz: ${computedUnfounded?.toLocaleString('uz-UZ')} so‘m.`
            : 'Aniq tarif foydalanuvchi tomonidan kiritilmagan — rasm/raqamlar asosida haqiqiy iste’molni tahlil qiling, to‘qima tarif yozmang.',
          notes ? `Qo‘shimcha izoh: ${notes}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      });

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        parts,
        systemInstruction:
          "Siz O'zbekiston kommunal xo'jalik va iste'molchilar huquqini himoya qilish bo'yicha advokatsiz.\n" +
          "QAT'IY QOIDALAR:\n" +
          "1. O'zbekiston Respublikasining «Iste'molchilarning huquqlarini himoya qilish to'g'risida»gi Qonuni (xususan 4, 19, 21 va 29-moddalar — ko'rsatilmagan xizmat uchun haq undirish taqiqlanishi, hisoblagich ko'rsatkichlari asosida qayta hisob-kitob qilish), hamda elektr/gaz/suv ta'minoti qoidalariga tayaning.\n" +
          "2. Agar yuklangan rasm bo'lsa, undagi hisoblagich ko'rsatkichi yoki chek raqamlarini tekshiring. Hech qachon to'qima tarif stavkalari yoki to'qima telefon raqamlarini o'ylab topmang (faqat rasmiy Raqobat qo'mitasi ishonch raqami 1159 ni shikoyat zaxirasi sifatida keltirish mumkin).\n" +
          "3. 'demandLetter' maydonida tegishli idoraga (" +
          providerTitle +
          ") hisoblagichni nazorat ko'rigidan o'tkazish dalolatnomasini tuzish va asossiz yozilgan qarzdorlikni hisobdan chiqarish bo'yicha to'liq rasmiy TALABNOMA (pretenziya) xatini yozing (markdown belgilarisiz).\n" +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            actualUsage: { type: 'number' },
            hasOvercharge: { type: 'boolean' },
            overchargeVerdict: { type: 'string' },
            legalBasis: { type: 'string' },
            inspectionSteps: { type: 'array', items: { type: 'string' } },
            demandLetter: { type: 'string' },
          },
          required: ['actualUsage', 'hasOvercharge', 'overchargeVerdict', 'legalBasis', 'inspectionSteps', 'demandLetter'],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      const finalUsage = hasValidReadings
        ? actualUsage
        : Number.isFinite(Number(parsed.actualUsage))
          ? Math.max(0, Number(parsed.actualUsage))
          : 0;

      return {
        actualUsage: finalUsage,
        unitLabel,
        hasOvercharge: typeof parsed.hasOvercharge === 'boolean' ? parsed.hasOvercharge : (computedUnfounded ?? 1) > 0,
        overchargeVerdict:
          typeof parsed.overchargeVerdict === 'string'
            ? parsed.overchargeVerdict
            : 'Qayta hisob-kitob talabnomasi tayyor.',
        estimatedFairAmountUzs: computedFairAmount,
        unfoundedDebtUzs: computedUnfounded,
        legalBasis: typeof parsed.legalBasis === 'string' ? parsed.legalBasis : '',
        inspectionSteps: Array.isArray(parsed.inspectionSteps) ? parsed.inspectionSteps.map(String) : [],
        demandLetter: typeof parsed.demandLetter === 'string' ? parsed.demandLetter : '',
      };
    }

    case '/api/pro-cyber-detective': {
      const targetType = typeof body.targetType === 'string' ? body.targetType.trim().slice(0, 60) : 'telefon';
      const rawQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 300) : '';
      const context = typeof body.context === 'string' ? body.context.trim().slice(0, 2000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!rawQuery) {
        throw deps.createBadRequestError(
          'Tekshirish uchun telefon raqami, karta boshlang‘ich 6–8 raqami yoki Telegram @username kiriting.'
        );
      }

      const safeQuery = rawQuery.replace(/\b(\d{6})\d{6,8}(\d{2,4})\b/g, '$1******$2');

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        fallbackModel: 'gemini-2.5-flash',
        parts: [
          {
            text: `Tekshiruv turi: ${targetType}\nKiritilgan identifikator: ${safeQuery}\nQo‘shimcha vaziyat: ${context || 'Ko‘rsatilmagan'}`,
          },
        ],
        systemInstruction:
          "Siz Vexora PRO tizimidagi 'Vexora Kiber-Detektiv' — O'zbekiston kiberxavfsizlik va moliyaviy firibgarlik sxemalarini tekshiruvchi ekspertsiz.\n" +
          "QAT'IY QOIDALAR:\n" +
          "1. TELEFON RAQAMI: O'zbekiston (+998 90/91 Beeline, 93/94/50 Ucell, 99/95 Uzmobile, 97/88 Mobiuz, 71/78 shahar) hamda xalqaro VoIP/xorijiy (+44, +1, +7, +371, +90 va h.k.) prefikslarini tekshiring. O'zbekiston banklari nomidan xorijiy yoki oddiy mobil raqamlardan qo'ng'iroq qilib SMS-kod (OTP) so'rash klassik vishing/social engineering firibgarligidir. Shuningdek, tasdiqlanmagan qora ro'yxat da'volarini to'qib chiqarmang — tuzilma, operator prefiksi va xatti-harakat alomatlari bo'yicha xolis xulosa bering.\n" +
          "2. KARTA RAQAMI (BIN): 8600/5614 (Uzcard), 9860/4073 (Humo), 4xxx (Visa), 5xxx (Mastercard) tuzilmasini tushuntiring; hech qachon karta CVV, amal qilish muddati yoki SMS-kod bermaslikni ogohlantiring. Agar begonaga 100% oldindan pul o'tkazish so'ralayotgan bo'lsa xavfni aniq ko'rsating.\n" +
          "3. TELEGRAM @USERNAME: Typosquatting (_support, _admin, _bot_official, bonus, p2p_kassa), yashirin profil, shaxsiy kartaga pul so'rash sxemalarini chuqur tahlil qiling.\n" +
          "4. O'zbekiston JK 168-modda (Firibgarlik), 169-modda va IIV Kiberxavfsizlik markazi (102 / cyber102.uz) tartibini bering. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            trustScore: { type: 'integer', description: '0 dan 100 gacha ishonchlilik balli (100 = eng ishonchli)' },
            riskLevel: { type: 'string', description: "'xavfsiz', 'shubhali', 'yuqori_xavf', yoki 'kritik'" },
            targetType: { type: 'string' },
            verdictTitle: { type: 'string' },
            identityAnalysis: { type: 'string' },
            scamPatterns: { type: 'array', items: { type: 'string' } },
            legalGuidance: { type: 'string' },
            recommendedActions: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'trustScore',
            'riskLevel',
            'targetType',
            'verdictTitle',
            'identityAnalysis',
            'scamPatterns',
            'legalGuidance',
            'recommendedActions',
          ],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      const trustScore = Math.max(0, Math.min(100, Math.round(Number(parsed.trustScore) || 50)));
      const validLevels = new Set(['xavfsiz', 'shubhali', 'yuqori_xavf', 'kritik']);
      const riskLevel =
        typeof parsed.riskLevel === 'string' && validLevels.has(parsed.riskLevel) ? parsed.riskLevel : 'shubhali';

      return {
        trustScore,
        riskLevel,
        targetType: typeof parsed.targetType === 'string' ? parsed.targetType : targetType,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Kiber-Detektiv xulosasi',
        identityAnalysis: typeof parsed.identityAnalysis === 'string' ? parsed.identityAnalysis : '',
        scamPatterns: Array.isArray(parsed.scamPatterns) ? parsed.scamPatterns.map(String) : [],
        legalGuidance: typeof parsed.legalGuidance === 'string' ? parsed.legalGuidance : '',
        recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions.map(String) : [],
      };
    }

    case '/api/pro-fake-receipt': {
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const expectedDetails =
        typeof body.expectedDetails === 'string' ? body.expectedDetails.trim().slice(0, 1000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!imageBase64 || !mimeType.startsWith('image/')) {
        throw deps.createBadRequestError('Tekshirish uchun to‘lov cheki skrinshotini (JPG, PNG, WebP) yuklang.');
      }
      if (imageBase64.length > 14_000_000) {
        throw deps.createBadRequestError('Rasm hajmi juda katta (maksimum 10 MB).');
      }

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        fallbackModel: 'gemini-2.5-flash',
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          {
            text: `Ushbu Click / Payme / Uzum / Paynet / Humo / Uzcard to'lov cheki skrinshotini forensik tahlil qiling.\nFoydalanuvchi izohi / kutilgan summa: ${expectedDetails || 'Ko‘rsatilmagan'}`,
          },
        ],
        systemInstruction:
          "Siz Vexora PRO 'Soxta Chek Fosh Qiluvchi' moliyaviy forensika ekspertisiz.\n" +
          "Rasmni sinchiklab tekshiring: (1) Shrift turi, qalinligi (bold/regular), raqamlar orasidagi masofa (kerning) va tekislanish (alignment) buzilishlari; (2) Summa, komissiya va sana-vaqt orasidagi nomuvofiqlik (masalan, 24 soatlik vaqt xatosi, bo'shliqlar, nuqta/vergul farqlari); (3) Tranzaksiya ID/fiskal chek raqami va QR-kod tiniqligi (qirqib yopishtirilgan bloklar, fon rangi farqi, Photoshop/Telegram tahrir izlari); (4) Click, Payme, Uzum Bank yoki Paynet interfeysining rasmiy elementlari.\n" +
          "MUHIM: Agar chekda tahrir izlari bo'lmasa va vizual jihatdan toza ko'rinsa ham, foydalanuvchiga yakuniy haqiqiylikni faqat o'z bank ilovasi/SMS-xabarnomasida pul tushganini ko'rish orqali tasdiqlashni eslating. Huquqiy asos: O'zbekiston JK 168-modda (Firibgarlik) va 228-modda (Hujjatlarni qalbakilashtirish). Markdown belgilarisiz sof o'zbek tilida javob bering." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            authenticityVerdict: {
              type: 'string',
              description: "'haqiqiyga_o‘xshaydi', 'shubhali', yoki 'soxta_ehtimoli_yuqori'",
            },
            fakeProbabilityPercent: { type: 'integer', description: '0 dan 100 gacha soxtalik ehtimoli' },
            providerDetected: { type: 'string' },
            verdictTitle: { type: 'string' },
            visualAnomalies: { type: 'array', items: { type: 'string' } },
            verifiedElements: { type: 'array', items: { type: 'string' } },
            legalWarning: { type: 'string' },
            nextSteps: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'authenticityVerdict',
            'fakeProbabilityPercent',
            'providerDetected',
            'verdictTitle',
            'visualAnomalies',
            'verifiedElements',
            'legalWarning',
            'nextSteps',
          ],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      const fakeProbabilityPercent = Math.max(0, Math.min(100, Math.round(Number(parsed.fakeProbabilityPercent) || 50)));
      const validVerdicts = new Set(['haqiqiyga_o‘xshaydi', 'shubhali', 'soxta_ehtimoli_yuqori']);
      const authenticityVerdict =
        typeof parsed.authenticityVerdict === 'string' && validVerdicts.has(parsed.authenticityVerdict)
          ? parsed.authenticityVerdict
          : fakeProbabilityPercent >= 65
            ? 'soxta_ehtimoli_yuqori'
            : fakeProbabilityPercent >= 30
              ? 'shubhali'
              : 'haqiqiyga_o‘xshaydi';

      return {
        authenticityVerdict,
        fakeProbabilityPercent,
        providerDetected: typeof parsed.providerDetected === 'string' ? parsed.providerDetected : 'Aniqlanmadi',
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Chek tahlili xulosasi',
        visualAnomalies: Array.isArray(parsed.visualAnomalies) ? parsed.visualAnomalies.map(String) : [],
        verifiedElements: Array.isArray(parsed.verifiedElements) ? parsed.verifiedElements.map(String) : [],
        legalWarning: typeof parsed.legalWarning === 'string' ? parsed.legalWarning : '',
        nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps.map(String) : [],
      };
    }

    case '/api/pro-deepfake': {
      const rawFrames = Array.isArray(body.frames) ? body.frames : [];
      const contextNote = typeof body.contextNote === 'string' ? body.contextNote.trim().slice(0, 1200) : '';
      const mediaKind = body.mediaKind === 'video' ? 'video kadrlar' : 'rasm';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      const validFrames = rawFrames
        .slice(0, 3)
        .filter((f): f is { base64: string; mimeType: string } => {
          if (!f || typeof f !== 'object') return false;
          const rec = f as Record<string, unknown>;
          return (
            typeof rec.base64 === 'string' &&
            rec.base64.length > 0 &&
            rec.base64.length <= 12_000_000 &&
            typeof rec.mimeType === 'string' &&
            rec.mimeType.startsWith('image/')
          );
        });

      if (validFrames.length === 0) {
        throw deps.createBadRequestError('Tahlil qilish uchun rasm yoki video fayl yuklang.');
      }

      const parts: GeminiPart[] = validFrames.map((f) => ({
        inlineData: { mimeType: f.mimeType, data: f.base64 },
      }));
      parts.push({
        text: `Yuklangan media turi: ${mediaKind} (${validFrames.length} ta kadr).\nFoydalanuvchi izohi: ${contextNote || 'Ko‘rsatilmagan'}\nUshbu rasm/kadr(lar)ni deepfake, AI-generatsiya va yuz almashtirish (face-swap) izlari bo‘yicha tekshiring.`,
      });

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        fallbackModel: 'gemini-2.5-flash',
        parts,
        systemInstruction:
          "Siz Vexora PRO 'Deepfake va Soxta Video/Rasm Aniqlovchisi' media-forensika ekspertisiz.\n" +
          "TAHLIL MEZONLARI:\n" +
          "- Yuz chiziqlari, quloqlar, barmoqlar, tishlar va ko'z qorachig'idagi aks-sado (reflection) simmetriyasi;\n" +
          "- Yuz va bo'yin/soch chegarasidagi xiralashish (blending halo), terining sun'iy silliqligi;\n" +
          "- Yorug'lik yo'nalishi va soya nomuvofiqligi, fonda buzilgan matnlar;\n" +
          "- Agar bir nechta video kadr berilgan bo'lsa, kadrlar orasida yuz shakli yoki yoritilishdagi keskin o'zgarish.\n" +
          "Xolislik: Oddiy kamera siqilishi (Telegram/WhatsApp siqishi) bilan haqiqiy AI deepfake izlarini adashtirmang. Agar tasvir tabiiy ko'rinsa ham, shubhali videoqo'ng'iroq/shantaj holatida O'zbekiston JK 139 (Tuhmat), 140 (Haqorat), 141-3 (Shaxsiy ma'lumotlarni qonunga xilof tarqatish) va 168-moddalari asosida 102 / cyber102.uz ga murojaat qilish bo'yicha maslahat bering. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            fakeProbabilityPercent: { type: 'integer', description: '0 dan 100 gacha AI/Deepfake ehtimoli' },
            verdict: {
              type: 'string',
              description: "'tabiiy_kadr', 'shubhali_tahrir', yoki 'deepfake_ehtimoli_yuqori'",
            },
            verdictTitle: { type: 'string' },
            facialAndLightingFindings: { type: 'array', items: { type: 'string' } },
            metadataAndArtifactNotes: { type: 'array', items: { type: 'string' } },
            legalProtection: { type: 'string' },
            recommendedActions: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'fakeProbabilityPercent',
            'verdict',
            'verdictTitle',
            'facialAndLightingFindings',
            'metadataAndArtifactNotes',
            'legalProtection',
            'recommendedActions',
          ],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      const fakeProbabilityPercent = Math.max(0, Math.min(100, Math.round(Number(parsed.fakeProbabilityPercent) || 40)));
      const validVerdicts = new Set(['tabiiy_kadr', 'shubhali_tahrir', 'deepfake_ehtimoli_yuqori']);
      const verdict =
        typeof parsed.verdict === 'string' && validVerdicts.has(parsed.verdict)
          ? parsed.verdict
          : fakeProbabilityPercent >= 65
            ? 'deepfake_ehtimoli_yuqori'
            : fakeProbabilityPercent >= 30
              ? 'shubhali_tahrir'
              : 'tabiiy_kadr';

      return {
        fakeProbabilityPercent,
        verdict,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Deepfake tekshiruvi xulosasi',
        facialAndLightingFindings: Array.isArray(parsed.facialAndLightingFindings)
          ? parsed.facialAndLightingFindings.map(String)
          : [],
        metadataAndArtifactNotes: Array.isArray(parsed.metadataAndArtifactNotes)
          ? parsed.metadataAndArtifactNotes.map(String)
          : [],
        legalProtection: typeof parsed.legalProtection === 'string' ? parsed.legalProtection : '',
        recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions.map(String) : [],
      };
    }

    case '/api/pro-shop-trust': {
      const shopLinkOrHandle =
        typeof body.shopLinkOrHandle === 'string' ? body.shopLinkOrHandle.trim().slice(0, 500) : '';
      const offerDetails = typeof body.offerDetails === 'string' ? body.offerDetails.trim().slice(0, 3000) : '';
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!shopLinkOrHandle && !offerDetails && !imageBase64) {
        throw deps.createBadRequestError(
          'Do‘kon havolasi/Telegram manzili, taklif matni yoki sahifa skrinshotini kiriting.'
        );
      }
      if (imageBase64 && (!mimeType.startsWith('image/') || imageBase64.length > 14_000_000)) {
        throw deps.createBadRequestError('Skrinshot rasm formati (JPG/PNG/WebP) va 10 MB gacha bo‘lishi kerak.');
      }

      const parts: GeminiPart[] = [];
      if (imageBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text: `Do‘kon/Kanal manzili: ${shopLinkOrHandle || 'Ko‘rsatilmagan'}\nTaklif, narx va to‘lov shartlari: ${offerDetails || 'Skrinshotdan o‘qing'}`,
      });

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        fallbackModel: 'gemini-2.5-flash',
        parts,
        systemInstruction:
          "Siz Vexora PRO 'Onlayn Do'kon va Telegram Kanal Ishonchlilik Reytingi' ekspertisiz.\n" +
          "Tahlil qiling: (1) Bozor narxidan 40-70% arzon 'super aksiya' yoki 'iPhone/avto yutuq' tuzoqlari; (2) 100% oldindan shaxsiy jismoniy shaxs kartasiga pul o'tkazish talabi; (3) O'chirilgan izohlar (kommentariya yopiq), STIR/MChJ/YaTT ma'lumoti va manzil yo'qligi, soxta sharhlar; (4) Domen/Telegram username soxtalashtirilishi.\n" +
          "Huquqiy asos: O'zbekiston 'Iste'molchilarning huquqlarini himoya qilish to'g'risida'gi Qonuni (4, 6, 18-moddalar — sotuvchi haqida to'liq ma'lumot berish, elektron savdo cheki) va JK 168-modda. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            trustRatingPercent: { type: 'integer', description: '0 dan 100 gacha ishonchlilik reytingi' },
            verdict: {
              type: 'string',
              description: "'ishonchli', 'ehtiyotkorlik_zarur', yoki 'xavfli_oldindan_tolamang'",
            },
            verdictTitle: { type: 'string' },
            positiveSignals: { type: 'array', items: { type: 'string' } },
            redFlags: { type: 'array', items: { type: 'string' } },
            prepaymentAdvice: { type: 'string' },
            legalBasis: { type: 'string' },
          },
          required: [
            'trustRatingPercent',
            'verdict',
            'verdictTitle',
            'positiveSignals',
            'redFlags',
            'prepaymentAdvice',
            'legalBasis',
          ],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      const trustRatingPercent = Math.max(0, Math.min(100, Math.round(Number(parsed.trustRatingPercent) || 40)));
      const validVerdicts = new Set(['ishonchli', 'ehtiyotkorlik_zarur', 'xavfli_oldindan_tolamang']);
      const verdict =
        typeof parsed.verdict === 'string' && validVerdicts.has(parsed.verdict)
          ? parsed.verdict
          : trustRatingPercent >= 70
            ? 'ishonchli'
            : trustRatingPercent >= 40
              ? 'ehtiyotkorlik_zarur'
              : 'xavfli_oldindan_tolamang';

      return {
        trustRatingPercent,
        verdict,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Do‘kon ishonchlilik reytingi',
        positiveSignals: Array.isArray(parsed.positiveSignals) ? parsed.positiveSignals.map(String) : [],
        redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.map(String) : [],
        prepaymentAdvice: typeof parsed.prepaymentAdvice === 'string' ? parsed.prepaymentAdvice : '',
        legalBasis: typeof parsed.legalBasis === 'string' ? parsed.legalBasis : '',
      };
    }

    case '/api/pro-password-incident': {
      const serviceOrEmailDomain =
        typeof body.serviceOrEmailDomain === 'string'
          ? body.serviceOrEmailDomain.trim().slice(0, 120)
          : 'Email / Telegram';
      const incidentType =
        typeof body.incidentType === 'string' ? body.incidentType.trim().slice(0, 160) : 'Akkauntga begona kirishi';
      const details = typeof body.details === 'string' ? body.details.trim().slice(0, 2000) : '';
      const userName = typeof body.userName === 'string' ? body.userName.trim().slice(0, 100) : undefined;

      if (!details) {
        throw deps.createBadRequestError(
          'Hodisa tafsilotini qisqacha yozing (masalan, begona qurilmadan kirish xabari keldi).'
        );
      }

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        fallbackModel: 'gemini-2.5-flash',
        parts: [{ text: `Servis / Domen: ${serviceOrEmailDomain}\nHodisa turi: ${incidentType}\nTafsilotlar:\n${details}` }],
        systemInstruction:
          "Siz Vexora PRO kiberxavfsizlik va O'zbekiston jinoyat huquqi (JK 278-1–278-7-moddalari) bo'yicha mutaxassissiz.\n" +
          "Akkaunt (email, Telegram, Instagram, bank ilovasi) o'g'irlanganda yoki ruxsatsiz kirish kuzatilganda darhol bajariladigan texnik himoya qadamlarini (sessiyalarni tugatish, parolni o'zgartirish, 2FA/Passkey yoqish, bank kartalarini vaqtincha bloklash) hamda O'zbekiston Jinoyat kodeksining 278-1, 278-2, 278-4 va 278-7-moddalari asosida 102 / cyber102.uz ga ariza berish yo'riqnomasini bering. Markdown belgilarisiz sof o'zbek tilida yozing." +
          getNameInstruction(userName),
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            urgencyLevel: { type: 'string', description: "'shoshilinch', 'yuqori', yoki 'profilaktik'" },
            verdictTitle: { type: 'string' },
            jkArticles: { type: 'array', items: { type: 'string' } },
            containmentSteps: { type: 'array', items: { type: 'string' } },
            officialReportGuide: { type: 'string' },
            preventionTips: { type: 'array', items: { type: 'string' } },
          },
          required: ['urgencyLevel', 'verdictTitle', 'jkArticles', 'containmentSteps', 'officialReportGuide', 'preventionTips'],
        },
      });

      const parsed = deps.parseJson<Record<string, unknown>>(raw);
      const validUrgency = new Set(['shoshilinch', 'yuqori', 'profilaktik']);
      const urgencyLevel =
        typeof parsed.urgencyLevel === 'string' && validUrgency.has(parsed.urgencyLevel) ? parsed.urgencyLevel : 'yuqori';

      return {
        urgencyLevel,
        verdictTitle: typeof parsed.verdictTitle === 'string' ? parsed.verdictTitle : 'Akkauntni himoya qilish rejasi',
        jkArticles: Array.isArray(parsed.jkArticles) ? parsed.jkArticles.map(String) : [],
        containmentSteps: Array.isArray(parsed.containmentSteps) ? parsed.containmentSteps.map(String) : [],
        officialReportGuide: typeof parsed.officialReportGuide === 'string' ? parsed.officialReportGuide : '',
        preventionTips: Array.isArray(parsed.preventionTips) ? parsed.preventionTips.map(String) : [],
      };
    }

    case '/api/voice-command': {
      const rawTranscript = typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 500) : '';
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';

      let transcript = rawTranscript;
      if (!transcript && audioBase64 && mimeType) {
        if (audioBase64.length > 8_000_000) {
          throw deps.createBadRequestError('Audio fayl hajmi juda katta.');
        }
        const transcribed = await deps.generateText({
          model: 'gemini-2.5-flash',
          fallbackModel: 'gemini-2.5-flash',
          parts: [
            { inlineData: { mimeType, data: audioBase64 } },
            {
              text: "Ushbu o'zbek yoki rus tilidagi qisqa ovozli buyruqni so'zma-so'z aniq matnga o'giring. Faqat aytilgan matnni qaytaring.",
            },
          ],
        });
        transcript = transcribed.trim();
      }

      if (!transcript) {
        throw deps.createBadRequestError('Ovozli buyruq eshitilmadi. Qaytadan gapirib ko‘ring.');
      }

      const lower = transcript.toLowerCase();
      const matchLocal = (): { action: string; spokenFeedback: string } | null => {
        if (/kiber|kibr|firib|skener|radar|xavf|virus/.test(lower)) {
          return { action: 'kiber', spokenFeedback: 'Kiber-Himoya bo‘limi ochildi.' };
        }
        if (/\bpro\b|vip|obuna|tarif/.test(lower)) {
          return { action: 'pro', spokenFeedback: 'Vexora PRO bo‘limiga o‘tildi.' };
        }
        if (/\bsos\b|102|103|101|yordam|favqulodda|qutqar/.test(lower)) {
          return { action: 'sos', spokenFeedback: 'SOS favqulodda yordam bo‘limi ochildi.' };
        }
        if (/yorliq|qr|kuyr|stiker/.test(lower)) {
          return { action: 'qr', spokenFeedback: 'QR Himoya Yorlig‘i bo‘limi ochildi.' };
        }
        if (/tungi|kechki|qorong|dark/.test(lower)) {
          return { action: 'theme_dark', spokenFeedback: 'Tungi rejim yoqildi.' };
        }
        if (/kunduz|yorug|oq rejim|light/.test(lower)) {
          return { action: 'theme_light', spokenFeedback: 'Kunduzgi rejim yoqildi.' };
        }
        if (/avto.?ovoz.*(yoq|och|qo‘sh|qosh)/.test(lower)) {
          return { action: 'auto_voice_on', spokenFeedback: 'Avto-ovoz yoqildi.' };
        }
        if (/avto.?ovoz.*(o‘ch|ochir|to‘xta|toxta)/.test(lower)) {
          return { action: 'auto_voice_off', spokenFeedback: 'Avto-ovoz o‘chirildi.' };
        }
        if (/maslahat|tahlil|savol|yurist|advokat/.test(lower)) {
          return { action: 'maslahat', spokenFeedback: 'Huquqiy Tahlil va Yechim bo‘limi ochildi.' };
        }
        if (/yhq|kamera|yo‘l|yol|haydovchi|ypx/.test(lower)) {
          return { action: 'yhq', spokenFeedback: 'YHQ Kamera tahlili ochildi.' };
        }
        if (/shartnoma|hujjat|ijara/.test(lower)) {
          return { action: 'shartnoma', spokenFeedback: 'Shartnoma tahlili ochildi.' };
        }
        if (/qonun|yangilik|2026/.test(lower)) {
          return { action: 'qonunlar', spokenFeedback: '2026 Qonunlar Radari ochildi.' };
        }
        if (/jarima|kalkulyator|bhm|aliment/.test(lower)) {
          return { action: 'kalkulyatorlar', spokenFeedback: 'Jarima va kalkulyatorlar bo‘limi ochildi.' };
        }
        if (/portal|davlat|my\.gov|lex/.test(lower)) {
          return { action: 'portallar', spokenFeedback: 'Davlat portallari bo‘limi ochildi.' };
        }
        if (/kabinet|profil|diktofon|seif|seyf/.test(lower)) {
          return { action: 'kabinet', spokenFeedback: 'Shaxsiy kabinet ochildi.' };
        }
        if (/bosh sahifa|asosiy|uyga|home/.test(lower)) {
          return { action: 'home', spokenFeedback: 'Bosh sahifaga qaytildi.' };
        }
        return null;
      };

      const deterministic = matchLocal();
      if (deterministic) {
        return { transcript, ...deterministic };
      }

      const allowedActions = [
        'kiber',
        'pro',
        'sos',
        'qr',
        'maslahat',
        'yhq',
        'shartnoma',
        'qonunlar',
        'kalkulyatorlar',
        'portallar',
        'kabinet',
        'home',
        'theme_dark',
        'theme_light',
        'auto_voice_on',
        'auto_voice_off',
        'unknown',
      ];

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        fallbackModel: 'gemini-2.5-flash',
        parts: [{ text: `Foydalanuvchi ovozli buyrug‘i: "${transcript}"` }],
        systemInstruction:
          "Siz Vexora platformasining ovozli navigatsiya boshqaruvchisisiz. Foydalanuvchining o'zbek yoki rus tilidagi buyrug'ini quyidagi ruxsat etilgan amallardan BIRIGA moslang:\n" +
          allowedActions.join(', ') +
          "\nAgar hech biriga mos kelmasa 'unknown' qaytaring. spokenFeedback maydoniga 1 ta qisqa sof o'zbekcha tasdiq gapi yozing.",
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            action: { type: 'string' },
            spokenFeedback: { type: 'string' },
          },
          required: ['action', 'spokenFeedback'],
        },
      });

      const parsed = deps.parseJson<{ action?: string; spokenFeedback?: string }>(raw);
      const action = parsed.action && allowedActions.includes(parsed.action) ? parsed.action : 'unknown';
      const spokenFeedback =
        typeof parsed.spokenFeedback === 'string' && parsed.spokenFeedback.trim()
          ? parsed.spokenFeedback.trim()
          : action === 'unknown'
            ? 'Buyruq tushunilmadi. Masalan: "Kiber-himoyani och" deb ayting.'
            : 'Buyruq bajarildi.';

      return { transcript, action, spokenFeedback };
    }

    case '/api/quick-petition': {
      const agencyId = typeof body.agencyId === 'string' ? body.agencyId : 'iiv';
      const cleanName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const cleanAddr = typeof body.address === 'string' ? body.address.trim() : '';
      const cleanPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const cleanIncident = typeof body.incidentSummary === 'string' ? body.incidentSummary.trim() : '';
      const cleanDemand = typeof body.demand === 'string' ? body.demand.trim() : '';

      if (!cleanName || !cleanIncident || !cleanDemand) {
        throw deps.createBadRequestError('Iltimos, F.I.Sh., nima bo‘lganligi tafsiloti va talabingizni to‘ldiring.');
      }

      const AGENCY_META: Record<string, { name: string; address: string }> = {
        iiv: {
          name: 'O‘zbekiston Respublikasi Ichki ishlar vazirligi / Hududiy IIBga',
          address: 'Toshkent sh., Yunus Rajabiy ko‘chasi, 1 (Tezkor aloqa: 102 / cyber102.uz)',
        },
        prokuratura: {
          name: 'O‘zbekiston Respublikasi Bosh prokuraturasiga',
          address: 'Toshkent sh., Yahyo G‘ulomov ko‘chasi, 66 (Ishonch telefoni: 1007)',
        },
        sud: {
          name: 'Fuqarolik / Ma’muriy ishlari bo‘yicha hududiy tumanlararo sudga',
          address: 'Ariza beruvchining yashash yoki javobgar joylashgan manzili bo‘yicha',
        },
        mib: {
          name: 'O‘zbekiston Respublikasi Majburiy ijro byurosiga (MIB)',
          address: 'Toshkent sh., Furqat ko‘chasi, 1 (Aloqa markazi: 1107)',
        },
        soliq: {
          name: 'O‘zbekiston Respublikasi Soliq qo‘mitasiga',
          address: 'Toshkent sh., Abdulla Qodiriy ko‘chasi, 13A (Aloqa markazi: 1198)',
        },
        istemolchi: {
          name: 'Raqobatni rivojlantirish va iste’molchilar huquqlarini himoya qilish qo‘mitasiga',
          address: 'Toshkent sh., Labzak ko‘chasi, 3 (Aloqa markazi: 1159)',
        },
      };

      const agency = AGENCY_META[agencyId] || AGENCY_META.iiv;
      const topRightBlock = [
        agency.name,
        `Manzil: ${agency.address}`,
        '',
        `Ariza beruvchi: ${cleanName}`,
        cleanAddr ? `Yashash manzili: ${cleanAddr}` : '',
        cleanPhone ? `Telefon: ${cleanPhone}` : '',
      ]
        .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
        .join('\n');

      const raw = await deps.generateText({
        model: 'gemini-2.5-flash',
        maxOutputTokens: 1300,
        parts: [
          {
            text:
              `Idora: ${agency.name}\n` +
              `Ariza beruvchi: ${cleanName}, Manzil: ${cleanAddr || 'ko‘rsatilmagan'}, Tel: ${cleanPhone || 'ko‘rsatilmagan'}\n` +
              `Nima bo‘ldi: ${cleanIncident}\n` +
              `Talab: ${cleanDemand}`,
          },
        ],
        systemInstruction:
          "Siz O'zbekiston Respublikasining tajribali yuristisiz. Foydalanuvchi kiritgan 4 ta ma'lumot asosida O'zbekiston davlat idoralari standartiga to'liq mos rasmiy ARIZA yoki SHIKOYAT ARIZASI matnini sof o'zbek tilida tuzib bering. Matnda albatta O'zbekiston Respublikasi kodekslari va qonunlarining aniq moddalarini (masalan, JK 168-modda, FK, Mehnat kodeksi, MJtK, Iste'molchilar huquqlarini himoya qilish to'g'risidagi qonun, Jismoniy va yuridik shaxslarning murojaatlari to'g'risidagi qonun) keltiring. Tepa o'ng burchak sarlavhasini bodyText ichida takrorlamang — bodyText to'g'ridan-to'g'ri murojaat mazmuni va talablardan boshlansin.",
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            documentTitle: {
              type: 'string',
              description: 'Hujjat sarlavhasi, masalan: ARIZA yoki SHIKOYAT ARIZASI',
            },
            appliedArticles: {
              type: 'array',
              items: { type: 'string' },
              description: 'Qo‘llanilgan O‘zbekiston qonunchiligi moddalari ro‘yxati',
            },
            bodyText: {
              type: 'string',
              description: 'Rasmiy ariza asosiy matni (qonuniy asoslash va aniq talab qismlari bilan).',
            },
          },
          required: ['documentTitle', 'appliedArticles', 'bodyText'],
        },
      });

      const parsed = deps.parseJson<{
        documentTitle?: string;
        appliedArticles?: string[];
        bodyText?: string;
      }>(raw);

      const nowDate = new Date();
      const dateStr = `${String(nowDate.getDate()).padStart(2, '0')}.${String(nowDate.getMonth() + 1).padStart(2, '0')}.${nowDate.getFullYear()} yil`;
      const signatureBlock = `Ariza topshirilgan sana: ${dateStr}\nAriza beruvchi: ___________________  ${cleanName}`;

      return {
        agencyName: agency.name,
        agencyAddress: agency.address,
        topRightBlock,
        documentTitle: (parsed.documentTitle || 'ARIZA').trim().toUpperCase(),
        appliedArticles: Array.isArray(parsed.appliedArticles) ? parsed.appliedArticles : [],
        bodyText: (parsed.bodyText || '').trim(),
        signatureBlock,
      };
    }

    default:
      throw deps.createBadRequestError(`Noma’lum AI endpoint: ${path}`);
  }
}
