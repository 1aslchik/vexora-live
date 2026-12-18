import type { FileForensicReport, LocalPasswordAudit } from '../types/qonun';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeSha256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return toHex(new Uint8Array(digest));
}

function detectMagicSignature(bytes: Uint8Array): { label: string; kind: 'pe' | 'zip_or_apk' | 'pdf' | 'png' | 'jpeg' | 'gif' | 'webp' | 'elf' | 'text_or_other' } {
  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return { label: 'MZ (Windows PE / EXE / DLL bajariluvchi fayl)', kind: 'pe' };
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
  ) {
    return { label: 'PK (ZIP / APK / DOCX arxiv tuzilmasi)', kind: 'zip_or_apk' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { label: '%PDF (PDF hujjat)', kind: 'pdf' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return { label: 'ELF (Linux/Android native binary)', kind: 'elf' };
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { label: 'PNG rasm', kind: 'png' };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { label: 'JPEG rasm', kind: 'jpeg' };
  }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return { label: 'GIF rasm', kind: 'gif' };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { label: 'WEBP rasm', kind: 'webp' };
  }
  return { label: 'Matn / Skript / Noma’lum binar sarlavha', kind: 'text_or_other' };
}

function extractZipEntriesFromBuffer(bytes: Uint8Array): string[] {
  // Parse ZIP Central Directory (EOCD 0x06054b50 -> CD 0x02014b50) without external libs
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const maxSearch = Math.min(bytes.length, 65557);
  let eocdOffset = -1;

  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - maxSearch); i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  const entries: string[] = [];
  if (eocdOffset >= 0 && eocdOffset + 20 <= bytes.length) {
    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    let ptr = cdOffset;
    const cdEnd = Math.min(bytes.length, cdOffset + cdSize);

    while (ptr + 46 <= cdEnd && entries.length < 180) {
      if (
        bytes[ptr] !== 0x50 ||
        bytes[ptr + 1] !== 0x4b ||
        bytes[ptr + 2] !== 0x01 ||
        bytes[ptr + 3] !== 0x02
      ) {
        break;
      }
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      if (ptr + 46 + nameLen <= bytes.length) {
        const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
        if (name) entries.push(name);
      }
      ptr += 46 + nameLen + extraLen + commentLen;
    }
  }

  // Fallback: scan local file headers (0x04034b50) if EOCD was truncated
  if (entries.length === 0) {
    for (let i = 0; i + 30 < Math.min(bytes.length, 2_000_000) && entries.length < 80; i++) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x03 && bytes[i + 3] === 0x04) {
        const nameLen = view.getUint16(i + 26, true);
        if (nameLen > 0 && nameLen < 260 && i + 30 + nameLen <= bytes.length) {
          const name = decoder.decode(bytes.subarray(i + 30, i + 30 + nameLen));
          if (/^[\x20-\x7E\u0400-\u04FF]+$/.test(name)) {
            entries.push(name);
          }
        }
      }
    }
  }

  return Array.from(new Set(entries));
}

function scanAsciiAndUtf16Strings(bytes: Uint8Array, limitBytes = 2_500_000): string {
  const slice = bytes.subarray(0, Math.min(bytes.length, limitBytes));
  const asciiMatches = new TextDecoder('latin1').decode(slice);
  // Also extract UTF-16LE printable strings (common in AndroidManifest.xml binary XML & Windows PE)
  let utf16Chars = '';
  for (let i = 0; i + 1 < slice.length && utf16Chars.length < 60_000; i += 2) {
    const lo = slice[i];
    const hi = slice[i + 1];
    if (hi === 0 && lo >= 32 && lo <= 126) {
      utf16Chars += String.fromCharCode(lo);
    } else if (utf16Chars.length > 0 && !utf16Chars.endsWith(' ')) {
      utf16Chars += ' ';
    }
  }
  return `${asciiMatches}\n${utf16Chars}`;
}

const DANGEROUS_ANDROID_PERMISSIONS = [
  'READ_SMS',
  'RECEIVE_SMS',
  'SEND_SMS',
  'BIND_ACCESSIBILITY_SERVICE',
  'REQUEST_INSTALL_PACKAGES',
  'SYSTEM_ALERT_WINDOW',
  'READ_CONTACTS',
  'READ_CALL_LOG',
  'RECORD_AUDIO',
  'CAMERA',
  'ACCESS_FINE_LOCATION',
  'QUERY_ALL_PACKAGES',
  'RECEIVE_BOOT_COMPLETED',
  'BIND_NOTIFICATION_LISTENER_SERVICE',
  'WRITE_SETTINGS',
];

const DANGEROUS_SCRIPT_SIGNATURES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /powershell(\.exe)?/i, label: 'PowerShell chaqiruvi aniqlandi' },
  { pattern: /-enc(odedcommand)?\s+[A-Za-z0-9+/=]{12,}/i, label: 'Yashirin Base64 shifrlangan PowerShell buyrug‘i' },
  { pattern: /invoke-webrequest|iwr\s+http|curl\s+http|wget\s+http|urlmon|urldownloadtofile/i, label: 'Tashqi serverdan fayl yuklab olish buyrug‘i' },
  { pattern: /cmd\.exe\s*\/c|wscript|cscript|mshta|rundll32|regsvr32|schtasks|certutil\s+-urlcache/i, label: 'Tizim jarayonini yashirin ishga tushirish (Living-off-the-Land)' },
  { pattern: /HKEY_LOCAL_MACHINE|HKEY_CURRENT_USER|\\Run\b|reg\s+add/i, label: 'Windows reestriga avto-yuklash (Persistence) yozuvi' },
  { pattern: /api\.telegram\.org\/bot[0-9]{6,}:[A-Za-z0-9_-]{20,}/i, label: 'Telegram Bot API tokeni orqali ma’lumot uzatish izi' },
  { pattern: /discord\.com\/api\/webhooks/i, label: 'Discord Webhook orqali ma’lumot o‘g‘irlash izi' },
  { pattern: /KeyWait|InputHook|SetWindowsHookEx|GetAsyncKeyState|SendInput|ClipBoard|ControlSend/i, label: 'Klaviatura / Ekran / Bufer (Keylogger/AutoHotkey) tutish buyrug‘i' },
  { pattern: /\/JavaScript|\/JS\s|\/OpenAction|\/Launch|\/EmbeddedFile/i, label: 'PDF ichida yashirin JavaScript yoki avtomatik bajariluvchi kod' },
  { pattern: /CreateRemoteThread|VirtualAllocEx|WriteProcessMemory|IsDebuggerPresent/i, label: 'Xotiraga kod kiritish / Antivirusdan yashirinish API chaqiruvi (PE)' },
];

export async function analyzeFileForensics(file: File): Promise<FileForensicReport> {
  const fileName = file.name || 'noma_lum_fayl';
  const lowerName = fileName.toLowerCase();
  const dotIdx = lowerName.lastIndexOf('.');
  const extension = dotIdx >= 0 ? lowerName.slice(dotIdx) : '';

  const maxInspectBytes = Math.min(file.size, 8 * 1024 * 1024);
  const sliceBlob = file.slice(0, maxInspectBytes);
  const buffer = await sliceBlob.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const sha256 = await computeSha256(buffer);
  const magic = detectMagicSignature(bytes);

  const riskSignals: string[] = [];
  let archiveEntries: string[] = [];
  const permissionsDetected: string[] = [];
  let extractedUrls: string[] = [];
  let scriptSnippet = '';

  // Double extension check (e.g. hujjat.pdf.exe or rasm.jpg.apk)
  const nameParts = lowerName.split('.');
  if (nameParts.length >= 3) {
    const prevExt = nameParts[nameParts.length - 2];
    if (['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'xls', 'xlsx', 'mp4', 'txt'].includes(prevExt) && ['.exe', '.bat', '.cmd', '.ahk', '.apk', '.vbs', '.ps1', '.scr', '.js'].includes(extension)) {
      riskSignals.push(`Qo‘shaloq kengaytma hiylasi (masalan .${prevExt}${extension}) — oddiy hujjat niqobi ostidagi bajariluvchi fayl!`);
    }
  }

  // Extension vs magic bytes spoofing check
  let isSpoofedExtension = false;
  if (extension === '.pdf' && magic.kind !== 'pdf') {
    isSpoofedExtension = true;
    riskSignals.push(`Soxtalashtirilgan PDF: fayl kengaytmasi .pdf, lekin ichki imzosi "${magic.label}"!`);
  } else if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(extension) && !['jpeg', 'png', 'webp', 'gif'].includes(magic.kind)) {
    isSpoofedExtension = true;
    riskSignals.push(`Soxtalashtirilgan rasm: kengaytmasi ${extension}, lekin haqiqiy tuzilmasi "${magic.label}"!`);
  } else if (extension === '.apk' && magic.kind !== 'zip_or_apk') {
    isSpoofedExtension = true;
    riskSignals.push(`Shubhali APK: ichki tuzilmasi standart Android APK (ZIP) arxiviga mos kelmadi.`);
  } else if (extension === '.exe' && magic.kind === 'pe') {
    riskSignals.push('Windows bajariluvchi dasturi (.exe / MZ header) — tasdiqlanmagan manbadan ochish kompyuterni zararlaydi.');
  }

  const isArchive = magic.kind === 'zip_or_apk' || ['.zip', '.apk'].includes(extension);
  const isImage = ['png', 'jpeg', 'gif', 'webp'].includes(magic.kind);

  if (isArchive) {
    archiveEntries = extractZipEntriesFromBuffer(bytes);
    const exeInArchive = archiveEntries.filter((e) => /\.(exe|bat|cmd|vbs|ps1|ahk|scr|apk|dll|jar)$/i.test(e));
    if (extension === '.zip' && exeInArchive.length > 0) {
      riskSignals.push(`ZIP arxiv ichida xavfli bajariluvchi fayllar topildi: ${exeInArchive.slice(0, 6).join(', ')}`);
    }
    if (extension === '.apk') {
      const hasManifest = archiveEntries.some((e) => e === 'AndroidManifest.xml');
      const hasDex = archiveEntries.some((e) => /classes\d*\.dex$/i.test(e));
      if (!hasManifest || !hasDex) {
        riskSignals.push('APK tuzilmasi nostandart (AndroidManifest.xml yoki classes.dex topilmadi).');
      }
    }
  }

  const textReadable = !isImage && bytes.length > 0;
  if (textReadable) {
    const combinedText = scanAsciiAndUtf16Strings(bytes);

    for (const perm of DANGEROUS_ANDROID_PERMISSIONS) {
      if (combinedText.includes(perm)) {
        permissionsDetected.push(perm);
      }
    }
    if (permissionsDetected.includes('READ_SMS') || permissionsDetected.includes('RECEIVE_SMS')) {
      riskSignals.push('Bank SMS kodlarini (OTP) o‘qish ruxsati (READ_SMS / RECEIVE_SMS) topildi — karta o‘g‘irlovchi troyan belgisi!');
    }
    if (permissionsDetected.includes('BIND_ACCESSIBILITY_SERVICE')) {
      riskSignals.push('Ekran va tugmalarni yashirin boshqarish (BIND_ACCESSIBILITY_SERVICE) ruxsati aniqlandi!');
    }
    if (permissionsDetected.includes('REQUEST_INSTALL_PACKAGES')) {
      riskSignals.push('Foydalanuvchidan yashirincha boshqa APK o‘rnatish (REQUEST_INSTALL_PACKAGES) ruxsati!');
    }

    for (const sig of DANGEROUS_SCRIPT_SIGNATURES) {
      if (sig.pattern.test(combinedText)) {
        riskSignals.push(sig.label);
      }
    }

    const urlMatches = combinedText.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s"'<>)]{0,80})?/g) || [];
    extractedUrls = Array.from(new Set(urlMatches)).slice(0, 12);
    if (extractedUrls.some((u) => /api\.telegram\.org\/bot/i.test(u))) {
      riskSignals.push('Fayl ichida Telegram Bot API havolasi topildi — o‘g‘irlangan ma’lumotlarni yuborish kanali bo‘lishi mumkin.');
    }

    // For text-based scripts (.ahk, .bat, .ps1, .vbs, .js, .cmd, .txt), capture readable excerpt
    if (['.ahk', '.bat', '.cmd', '.ps1', '.vbs', '.js', '.txt', '.json', '.html', '.svg'].includes(extension)) {
      const cleanText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 4096));
      scriptSnippet = cleanText.replace(/\u0000/g, '').slice(0, 1800);
    }
  }

  return {
    fileName,
    extension: extension || '(kengaytmasiz)',
    sizeBytes: file.size,
    sha256: file.size > maxInspectBytes ? `${sha256} (dastlabki 8 MB)` : sha256,
    magicSignature: magic.label,
    isSpoofedExtension,
    riskSignals: Array.from(new Set(riskSignals)),
    archiveEntries: archiveEntries.slice(0, 25),
    permissionsDetected,
    extractedUrls,
    scriptSnippet,
    isImage,
    isArchive,
  };
}

function formatCrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 1) return '1 soniyadan kam (darhol)';
  if (seconds < 60) return `${Math.round(seconds)} soniya`;
  const mins = seconds / 60;
  if (mins < 60) return `${Math.round(mins)} daqiqa`;
  const hours = mins / 60;
  if (hours < 24) return `${Math.round(hours)} soat`;
  const days = hours / 24;
  if (days < 365) return `${Math.round(days)} kun`;
  const years = days / 365.25;
  if (years < 1000) return `${Math.round(years)} yil`;
  if (years < 1_000_000) return `${Math.round(years / 1000)} ming yil`;
  if (years < 1_000_000_000) return `${Math.round(years / 1_000_000)} million yil`;
  return 'Milliards yildan ortiq (amaliy jihatdan buzilmas)';
}

const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty',
  'qwerty123',
  'password',
  'parol',
  'parol123',
  'uzbekistan',
  'tashkent',
  'toshkent',
  'admin',
  'admin123',
  '000000',
  '111111',
  '7777777',
  'salom123',
]);

export function localPasswordAudit(password: string, emailHint = ''): LocalPasswordAudit {
  const pwd = password || '';
  const length = pwd.length;
  const hasLower = /[a-z]/.test(pwd);
  const hasUpper = /[A-Z]/.test(pwd);
  const hasDigit = /\d/.test(pwd);
  const hasSymbol = /[^A-Za-z0-9]/.test(pwd);

  let pool = 0;
  if (hasLower) pool += 26;
  if (hasUpper) pool += 26;
  if (hasDigit) pool += 10;
  if (hasSymbol) pool += 33;
  if (pool === 0) pool = 1;

  let entropyBits = length > 0 ? Math.round(length * Math.log2(pool)) : 0;
  const weaknesses: string[] = [];
  const improvements: string[] = [];

  const lower = pwd.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    entropyBits = Math.min(entropyBits, 12);
    weaknesses.push('Eng ko‘p tarqalgan tayyor lug‘at paroli — xakerlar bazasida birinchi soniyada chiqadi.');
  }

  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf)/i.test(pwd)) {
    entropyBits = Math.max(8, entropyBits - 18);
    weaknesses.push('Ketma-ket raqamlar yoki klaviatura qatorlari (1234, qwer...) ishlatilgan.');
  }

  if (/(.)\1{2,}/.test(pwd)) {
    entropyBits = Math.max(8, entropyBits - 12);
    weaknesses.push('Bir xil belgi ketma-ket takrorlangan (masalan, 111 yoki aaa).');
  }

  if (/(19[7-9]\d|20[0-2]\d)/.test(pwd)) {
    entropyBits = Math.max(10, entropyBits - 10);
    weaknesses.push('Yil raqami (masalan 1998, 2024, 2026) topildi — tug‘ilgan yil taxmin qilish oson.');
  }

  const emailLocal = emailHint.split('@')[0]?.toLowerCase().trim();
  if (emailLocal && emailLocal.length >= 3 && lower.includes(emailLocal)) {
    entropyBits = Math.max(10, entropyBits - 22);
    weaknesses.push('Parol ichida emailingiz nomi qismi qatnashgan — bu jiddiy zaiflik.');
  }

  if (length < 12) {
    weaknesses.push(`Uzunlik yetarli emas (${length} belgi). Xavfsiz minimal standart — kamida 12–16 belgi.`);
    improvements.push('Parol uzunligini kamida 14–16 belgiga yetkazing.');
  }
  if (!hasUpper || !hasLower) {
    improvements.push('Katta (A–Z) va kichik (a–z) harflarni aralashtiring.');
  }
  if (!hasDigit) {
    improvements.push('Tasodifiy raqamlar qo‘shing (lekin tug‘ilgan sana yoki telefon raqami emas).');
  }
  if (!hasSymbol) {
    improvements.push('Maxsus belgilar (!@#$%^&*) qo‘shing.');
  }
  if (improvements.length === 0) {
    improvements.push('Har bir muhim servis (bank, Google, Telegram) uchun alohida noyob parol va 2FA (ikki bosqichli tasdiqlash) ishlating.');
  }

  // Realistic cracking speed assumptions:
  // Offline GPU cluster (fast hash / leaked DB): 10^10 guesses/sec
  // Online rate-limited login: 100 guesses/sec
  const combinations = Math.pow(2, Math.min(entropyBits, 128));
  const avgGuesses = combinations / 2;
  const offlineSeconds = avgGuesses / 1e10;
  const onlineSeconds = avgGuesses / 100;

  let strengthLabel: LocalPasswordAudit['strengthLabel'] = 'juda_zaif';
  if (entropyBits >= 90 && weaknesses.length === 0) strengthLabel = 'buzilmas';
  else if (entropyBits >= 72) strengthLabel = 'kuchli';
  else if (entropyBits >= 52) strengthLabel = 'o‘rta';
  else if (entropyBits >= 34) strengthLabel = 'zaif';

  const scorePercent = Math.max(4, Math.min(100, Math.round((entropyBits / 96) * 100)));

  return {
    length,
    entropyBits,
    strengthLabel,
    scorePercent,
    offlineCrackTime: formatCrackTime(offlineSeconds),
    onlineCrackTime: formatCrackTime(onlineSeconds),
    weaknesses,
    improvements,
  };
}

export function generateStrongPassword(length = 18): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*()-_=+[]{}';
  const all = upper + lower + digits + symbols;

  const pick = (charset: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return charset[arr[0] % charset.length];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

export async function extractVideoFrames(file: File, maxFrames = 2): Promise<Array<{ base64: string; mimeType: string }>> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    const cleanup = () => {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
    };

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Video kadrlarini o‘qish vaqti tugadi.'));
    }, 15000);

    video.onloadedmetadata = async () => {
      try {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2;
        const times = maxFrames === 1 ? [Math.min(0.5, duration * 0.3)] : [Math.min(0.6, duration * 0.2), Math.min(duration * 0.7, Math.max(0.8, duration - 0.3))];
        const frames: Array<{ base64: string; mimeType: string }> = [];

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas konteksti ochilmadi.');
        }

        const scale = Math.min(1, 960 / Math.max(video.videoWidth || 640, video.videoHeight || 480));
        canvas.width = Math.max(320, Math.round((video.videoWidth || 640) * scale));
        canvas.height = Math.max(240, Math.round((video.videoHeight || 480) * scale));

        for (const t of times) {
          await new Promise<void>((resSeek, rejSeek) => {
            const onSeeked = () => {
              video.removeEventListener('seeked', onSeeked);
              resSeek();
            };
            const onErr = () => {
              video.removeEventListener('error', onErr);
              rejSeek(new Error('Video kadriga o‘tishda xatolik.'));
            };
            video.addEventListener('seeked', onSeeked, { once: true });
            video.addEventListener('error', onErr, { once: true });
            video.currentTime = Math.max(0, Math.min(t, Math.max(0.1, duration - 0.05)));
          });

          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          const base64 = dataUrl.split(',')[1] || '';
          if (base64) {
            frames.push({ base64, mimeType: 'image/jpeg' });
          }
        }

        clearTimeout(timeout);
        cleanup();
        if (frames.length === 0) {
          reject(new Error('Videodan kadr olib bo‘lmadi.'));
        } else {
          resolve(frames);
        }
      } catch (err) {
        clearTimeout(timeout);
        cleanup();
        reject(err);
      }
    };

    video.onerror = () => {
      clearTimeout(timeout);
      cleanup();
      reject(new Error('Video fayl brauzerda o‘qilmadi (.mp4 yoki .webm formatdan foydalaning).'));
    };
  });
}
