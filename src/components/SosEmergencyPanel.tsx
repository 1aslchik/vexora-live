import React, { useRef, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Flame,
  LifeBuoy,
  Loader2,
  MapPin,
  PhoneCall,
  Send,
  Shield,
  ShieldAlert,
  Siren,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type { SosContact } from '../types/qonun';
import { loadSosAddress, loadSosContacts, saveSosAddress, saveSosContacts } from '../utils/storage';
import { reportAction } from '../utils/actionFeedback';

interface SosEmergencyPanelProps {
  embedded?: boolean;
}

const OFFICIAL_EMERGENCY_NUMBERS: Array<{
  number: string;
  title: string;
  subtitle: string;
  accent: 'red' | 'emerald' | 'orange' | 'amber' | 'navy';
  icon: 'police' | 'medical' | 'fire' | 'rescue' | 'prosecutor';
}> = [
  {
    number: '102',
    title: 'Ichki ishlar (102)',
    subtitle: 'Jinoyat, tahdid, YTH va huquqbuzarlik',
    accent: 'red',
    icon: 'police',
  },
  {
    number: '103',
    title: 'Tez yordam (103)',
    subtitle: 'Shoshilinch tibbiy yordam chaqiruvi',
    accent: 'emerald',
    icon: 'medical',
  },
  {
    number: '101',
    title: 'Yong‘in xavfsizligi (101)',
    subtitle: 'Yong‘in va tutun xavfi holatida',
    accent: 'orange',
    icon: 'fire',
  },
  {
    number: '1050',
    title: 'FVV Qutqaruv (1050)',
    subtitle: 'Favqulodda vaziyatlar va qutqaruv',
    accent: 'amber',
    icon: 'rescue',
  },
  {
    number: '1007',
    title: 'Bosh prokuratura (1007)',
    subtitle: 'Mansabdor shaxslar noqonuniy harakati',
    accent: 'navy',
    icon: 'prosecutor',
  },
];

function formatTelHref(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : 'tel:102';
}

function getButtonClasses(accent: (typeof OFFICIAL_EMERGENCY_NUMBERS)[number]['accent']): string {
  switch (accent) {
    case 'red':
      return 'bg-red-600 hover:bg-red-700 text-white border-red-700';
    case 'emerald':
      return 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700';
    case 'orange':
      return 'bg-orange-600 hover:bg-orange-700 text-white border-orange-700';
    case 'amber':
      return 'bg-[#D97706] hover:bg-amber-700 text-white border-amber-700';
    case 'navy':
    default:
      return 'bg-[#0F172A] hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white border-slate-700';
  }
}

export const SosEmergencyPanel: React.FC<SosEmergencyPanelProps> = ({ embedded = false }) => {
  const [sosContacts, setSosContacts] = useState<SosContact[]>(() => loadSosContacts());
  const [contactName, setContactName] = useState('');
  const [contactRelation, setContactRelation] = useState('Ota-onam / Yaqinim');
  const [contactPhone, setContactPhone] = useState('');
  const [manualSosAddress, setManualSosAddress] = useState<string>(() => loadSosAddress());
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [sosSource, setSosSource] = useState<'gps' | 'manual' | null>(null);
  const [sosAddressNotice, setSosAddressNotice] = useState('');
  const [sosLocationLabel, setSosLocationLabel] = useState('');
  const [sosGoogleMapUrl, setSosGoogleMapUrl] = useState('');
  const [sosYandexMapUrl, setSosYandexMapUrl] = useState('');
  const [sosMessage, setSosMessage] = useState('');
  const [sosCopied, setSosCopied] = useState(false);
  const manualAddressRef = useRef<HTMLInputElement | null>(null);

  const handleAddSosContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim() || sosContacts.length >= 2) return;
    const next: SosContact[] = [
      ...sosContacts,
      {
        id: `sos-${Date.now()}`,
        name: contactName.trim(),
        relation: contactRelation.trim() || 'Yaqinim',
        phone: contactPhone.trim(),
      },
    ];
    setSosContacts(next);
    saveSosContacts(next);
    setContactName('');
    setContactPhone('');
    reportAction('SOS kontakt qo‘shildi');
  };

  const handleDeleteSosContact = (id: string) => {
    const next = sosContacts.filter((c) => c.id !== id);
    setSosContacts(next);
    saveSosContacts(next);
  };

  const handleSaveManualSosAddress = (e: React.FormEvent) => {
    e.preventDefault();
    saveSosAddress(manualSosAddress);
    if (manualSosAddress.trim()) {
      setSosAddressNotice('');
    }
    reportAction('SOS manzili saqlandi');
  };

  const triggerSosSignal = async () => {
    setGpsStatus('loading');
    setSosAddressNotice('');
    const savedAddress = manualSosAddress.trim();
    if (savedAddress) {
      saveSosAddress(savedAddress);
    }

    const buildSosPayload = (opts: {
      source: 'gps' | 'manual';
      locationLabel: string;
      googleUrl: string;
      yandexUrl: string;
    }) => {
      const addressLine = savedAddress && opts.source !== 'manual' ? ` Kiritilgan manzil: ${savedAddress}.` : '';
      const msg = `SHOSHILINCH SOS! Joylashuvim (${opts.locationLabel}).${addressLine} Google Maps: ${opts.googleUrl} | Yandex Maps: ${opts.yandexUrl} — Iltimos, darhol bog‘laning va yordam bering! (Vexora 24/7 SOS)`;
      setSosSource(opts.source);
      setSosLocationLabel(opts.locationLabel);
      setSosGoogleMapUrl(opts.googleUrl);
      setSosYandexMapUrl(opts.yandexUrl);
      setSosMessage(msg);
      setGpsStatus('ready');
      reportAction('SOS xabari tayyorlandi');
    };

    // 1. Faqat haqiqiy qurilma GPS (navigator.geolocation) orqali aniq koordinatani olish
    const tryBrowserGps = () =>
      new Promise<{ lat: number; lng: number } | null>((resolve) => {
        if (!('geolocation' in navigator)) {
          resolve(null);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
        );
      });

    const gpsCoords = await tryBrowserGps();
    if (gpsCoords) {
      const lat = gpsCoords.lat.toFixed(6);
      const lng = gpsCoords.lng.toFixed(6);
      buildSosPayload({
        source: 'gps',
        locationLabel: `Aniq GPS: ${lat}, ${lng}`,
        googleUrl: `https://maps.google.com/?q=${lat},${lng}`,
        yandexUrl: `https://yandex.uz/maps/?pt=${lng},${lat}&z=16&l=map`,
      });
      return;
    }

    // 2. GPS ishlamasa, IP bo'yicha taxmin qilmasdan faqat foydalanuvchi kiritgan aniq manzilni olish
    if (savedAddress) {
      const encodedQuery = encodeURIComponent(savedAddress);
      buildSosPayload({
        source: 'manual',
        locationLabel: `Mening aniq manzilim: ${savedAddress}`,
        googleUrl: `https://maps.google.com/?q=${encodedQuery}`,
        yandexUrl: `https://yandex.uz/maps/?text=${encodedQuery}`,
      });
      return;
    }

    // 3. GPS ham o'chirilgan, "Mening aniq manzilim" ham bo'sh bo'lsa — manzil kiritishni so'rash
    setSosSource(null);
    setSosMessage('');
    setSosLocationLabel('');
    setSosGoogleMapUrl('');
    setSosYandexMapUrl('');
    setGpsStatus('error');
    setSosAddressNotice(
      'Qurilma GPS ruxsati berilmagan yoki ishlamayapti. Iltimos, yuqoridagi «Mening aniq manzilim» katagiga turgan joyingizni yozing va SOS tugmasini qayta bosing.'
    );
    manualAddressRef.current?.focus();
  };

  const innerContent = (
    <div className="space-y-6">
      {/* 1-Klikda To'g'ridan-to'g'ri Qo'ng'iroq Qilish Paneli */}
      <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-red-200 dark:border-red-900/60 rounded-2xl shadow-md p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
              Barcha foydalanuvchilar uchun ochiq · 1 klikda qo‘ng‘iroq
            </p>
            <h3 className="mt-1 text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Siren className="w-5 h-5 text-red-600 dark:text-red-400" />
              Shoshilinch Davlat Xizmatlariga To‘g‘ridan-to‘g‘ri Qo‘ng‘iroq
            </h3>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Telefondan bosilganda darhol terish oynasi ochiladi
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {OFFICIAL_EMERGENCY_NUMBERS.map((item) => (
            <a
              key={item.number}
              href={`tel:${item.number}`}
              className={`group flex flex-col justify-between gap-2 p-4 rounded-xl border transition-transform active:scale-[0.99] shadow-sm ${getButtonClasses(item.accent)}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xl font-extrabold tracking-tight tabular-nums">{item.number}</span>
                {item.icon === 'police' && <ShieldAlert className="w-5 h-5 shrink-0 opacity-90" />}
                {item.icon === 'medical' && <Stethoscope className="w-5 h-5 shrink-0 opacity-90" />}
                {item.icon === 'fire' && <Flame className="w-5 h-5 shrink-0 opacity-90" />}
                {item.icon === 'rescue' && <LifeBuoy className="w-5 h-5 shrink-0 opacity-90" />}
                {item.icon === 'prosecutor' && <PhoneCall className="w-5 h-5 shrink-0 opacity-90" />}
              </div>
              <div>
                <p className="text-sm font-bold leading-snug">{item.title}</p>
                <p className="text-[11px] opacity-90 mt-0.5 leading-snug">{item.subtitle}</p>
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* Yaqinlar bilan 1-klik aloqa + 3-bosqichli GPS + Huquqiy Skript */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Yaqin insonlarga 1-klik Qo‘ng‘iroq va SOS GPS Xabar
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              2 tagacha ishonchli kontaktingizni qo‘shing — tugmani bosishingiz bilan darhol qo‘ng‘iroq qilishingiz yoki aniq GPS / saqlangan manzil havolasini yuborishingiz mumkin.
            </p>
          </div>

          {sosContacts.length < 2 && (
            <form onSubmit={handleAddSosContact} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Ism (masalan: Otam / Advokat)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={contactRelation}
                onChange={(e) => setContactRelation(e.target.value)}
                placeholder="Aloqa (Yaqinim / Advokat)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+998901234567"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Qo‘shish
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {sosContacts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 p-3 rounded-xl bg-white dark:bg-[#0B1120] border border-dashed border-slate-300 dark:border-slate-700">
                Hali yaqin inson raqami kiritilmagan. Yuqoridan qo‘shsangiz, 1-klikda qo‘ng‘iroq tugmasi shu yerda paydo bo‘ladi.
              </p>
            ) : (
              sosContacts.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {c.name} · <span className="text-[#D97706] dark:text-amber-400 text-xs">{c.relation}</span>
                    </p>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{c.phone}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={formatTelHref(c.phone)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      Qo‘ng‘iroq qilish
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteSosContact(c.id)}
                      className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-1.5 cursor-pointer"
                      aria-label="Kontaktni o‘chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Mening aniq manzilim (GPS ishlamaganda faqat shu manzil ishlatiladi) */}
          <form
            onSubmit={handleSaveManualSosAddress}
            className="space-y-2 p-3.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800"
          >
            <label htmlFor="sos-manual-address" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Mening aniq manzilim
            </label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Agar qurilmada GPS o‘chirilgan yoki bloklangan bo‘lsa, taxminiy shahar yozilmaydi — faqat shu katakka kiritilgan aniq manzilingiz olinadi.
            </p>
            <div className="flex gap-2">
              <input
                ref={manualAddressRef}
                id="sos-manual-address"
                type="text"
                value={manualSosAddress}
                onChange={(e) => {
                  setManualSosAddress(e.target.value);
                  if (e.target.value.trim()) setSosAddressNotice('');
                }}
                placeholder="Viloyat, tuman, ko‘cha / mo‘ljalni yozing..."
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Saqlash
              </button>
            </div>
          </form>

          {sosAddressNotice && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs sm:text-sm text-amber-950 dark:text-amber-200 font-medium">
              {sosAddressNotice}
            </div>
          )}

          <button
            type="button"
            disabled={gpsStatus === 'loading'}
            onClick={() => void triggerSosSignal()}
            className="w-full py-4 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-bold text-base flex items-center justify-center gap-2.5 cursor-pointer"
          >
            {gpsStatus === 'loading' ? <Loader2 className="w-5 h-5 animate-spin" /> : <MapPin className="w-5 h-5" />}
            {gpsStatus === 'loading' ? 'Qurilma GPS koordinatasi aniqlanmoqda...' : 'SOS — Joylashuv va tezkor xabarni tayyorlash'}
          </button>

          {sosMessage && (
            <div className="bg-white dark:bg-[#0B1120] border border-red-300 dark:border-red-500/40 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">Tayyor SOS xabari:</p>
                {sosSource && (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                      sosSource === 'gps'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sosSource === 'gps' ? 'Aniq qurilma GPS' : 'Mening aniq manzilim'}
                  </span>
                )}
              </div>
              {sosLocationLabel && <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{sosLocationLabel}</p>}
              <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">{sosMessage}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(sosMessage);
                    setSosCopied(true);
                    setTimeout(() => setSosCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {sosCopied ? 'Nusxalandi' : 'Xabarni nusxalash'}
                </button>
                {sosGoogleMapUrl && (
                  <a
                    href={sosGoogleMapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Google Maps
                  </a>
                )}
                {sosYandexMapUrl && (
                  <a
                    href={sosYandexMapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-amber-500 text-xs font-semibold text-white"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Yandex Maps
                  </a>
                )}
                {sosContacts.map((c) => (
                  <a
                    key={c.id}
                    href={`sms:${c.phone}?body=${encodeURIComponent(sosMessage)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
                  >
                    <Send className="w-3.5 h-3.5" />
                    SMS → {c.name}
                  </a>
                ))}
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(sosGoogleMapUrl || 'https://t.me/Vexorarasmiykanal')}&text=${encodeURIComponent(sosMessage)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Telegram orqali yuborish
                </a>
              </div>
            </div>
          )}
        </div>

        {/* 24/7 Emergency Call Script */}
        <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">24/7 Shoshilinch Qo‘ng‘iroq Skripti</h3>
          </div>
          <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-[#0F172A] dark:text-amber-400">
                1. YPX yoki IIO xodimi to‘xtatganda (Konstitutsiya 27-modda):
              </p>
              <p className="mt-1.5 italic text-slate-800 dark:text-slate-200">
                “Assalomu alaykum. Iltimos, xizmat guvohnomangizni ochiq holda ko‘rsating va to‘xtatish sababini aniq ayting. O‘z huquqimni himoya qilish maqsadida suhbatimizni yozib olyapman.”
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-[#0F172A] dark:text-amber-400">
                2. Ushlab turish yoki tintuv talab qilinganda (Miranda qoidasi · Konstitutsiya 27–28-modda):
              </p>
              <p className="mt-1.5 italic text-slate-800 dark:text-slate-200">
                “Men advokatim ishtirokisiz ko‘rsatma bermayman. Ushlab turish bayonnomasini rasmiylashtirib, yaqinlarimga xabar berish huquqimni ta’minlashingizni talab qilaman. Shaxsiy ko‘rik faqat 2 nafar xolis ishtirokida o‘tkazilishi shart.”
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-2">
              <p className="font-semibold text-[#D97706] dark:text-amber-400">3. Qo‘shimcha tezkor raqamlar (1 klikda qo‘ng‘iroq):</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href="tel:102"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-mono font-bold"
                >
                  <PhoneCall className="w-3 h-3" /> 102 IIV
                </a>
                <a
                  href="tel:103"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-mono font-bold"
                >
                  <PhoneCall className="w-3 h-3" /> 103 Tez yordam
                </a>
                <a
                  href="tel:101"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-mono font-bold"
                >
                  <PhoneCall className="w-3 h-3" /> 101 Yong‘in
                </a>
                <a
                  href="tel:1050"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-amber-700 text-white text-xs font-mono font-bold"
                >
                  <PhoneCall className="w-3 h-3" /> 1050 FVV
                </a>
                <a
                  href="tel:1007"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-mono font-bold"
                >
                  <PhoneCall className="w-3 h-3" /> 1007 Bosh prokuratura
                </a>
                <a
                  href="tel:1008"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-mono font-bold"
                >
                  <PhoneCall className="w-3 h-3" /> 1008 Adliya
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <section id="sos" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-8">
          <p className="text-xs font-semibold tracking-wider text-red-600 dark:text-red-400 uppercase">
            Favqulodda Tezkor Yordam · Bepul va PRO Uchun
          </p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            24/7 SOS Qo‘ng‘iroq va Joylashuv Tizimi
          </h2>
          <p className="mt-2 text-slate-600 dark:text-slate-300 text-base">
            102, 103, 101, 1050, 1007 hamda yaqinlaringiz raqamlariga 1 klikda qo‘ng‘iroq qiling va GPS yoki IP-manzil orqali xarita havolasi bilan tezkor SOS xabari yuboring.
          </p>
        </div>
        {innerContent}
      </div>
    </section>
  );
};
