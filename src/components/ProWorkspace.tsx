import React, { useEffect, useRef, useState } from 'react';
import {
  Crown,
  PhoneCall,
  Lock,
  Unlock,
  KeyRound,
  Siren,
  Upload,
  FileText,
  Download,
  Printer,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  Volume2,
  Send,
  Copy,
  Trash2,
  ClipboardCheck,
  ExternalLink,
  AlertOctagon,
  Users,
  Compass,
  Gavel,
  ShieldAlert,
  FileX2,
  Globe2,
  Zap,
  SearchCheck,
  Receipt,
  Eye,
  ShoppingBag,
  ShieldCheck,
  QrCode,
} from 'lucide-react';
import type { FamilyMember, RegionalCourt, UserAccount, VaultItemMeta } from '../types/qonun';
import { isProActive } from '../utils/holidays';
import {
  deleteVaultBlob,
  getStoredVaultPinHash,
  getVaultBlob,
  hashPin,
  isCodeUsedLocally,
  loadFamilyMembers,
  loadVaultMeta,
  markCodeUsedLocally,
  putVaultBlob,
  saveFamilyMembers,
  saveVaultMeta,
  setStoredVaultPinHash,
} from '../utils/storage';
import { downloadAsWordDoc, printAsPdf } from '../utils/docExport';
import { SpeakButton } from './SpeakButton';
import { playExclusiveAudioUrl, speakUzbekText } from '../utils/uzbekTts';
import { reportAction } from '../utils/actionFeedback';
import { ProLegalMapNavigator } from './ProLegalMapNavigator';
import { ProCourtSimulator } from './ProCourtSimulator';
import { ProScamChecker } from './ProScamChecker';
import { ProAnnulmentWizard } from './ProAnnulmentWizard';
import { ProMigrationShield } from './ProMigrationShield';
import { ProUtilityShield } from './ProUtilityShield';
import { ProCyberDetective } from './ProCyberDetective';
import { ProFakeReceiptDetector } from './ProFakeReceiptDetector';
import { ProDeepfakeDetector } from './ProDeepfakeDetector';
import { ProShopTrustChecker } from './ProShopTrustChecker';
import { ProPasswordSecurityRadar } from './ProPasswordSecurityRadar';
import { VexoraQrBadgeSection } from './VexoraQrBadgeSection';
import { SosEmergencyPanel } from './SosEmergencyPanel';
import { ProVipCard3D } from './ProVipCard3D';
import { VexoraPersonalCyberMonitor } from './VexoraPersonalCyberMonitor';
import { ApiError, postApiJson } from '../utils/apiClient';

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const byteChars = atob(base64);
  const bytes = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    bytes[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

interface ProWorkspaceProps {
  account: UserAccount | null;
  userName?: string;
  familyGrantedEmails?: string[];
  proPrice: number;
  cardNumber: string;
  cardHolder: string;
  regionalCourts: RegionalCourt[];
  onActivatePro: (via: 'receipt' | 'bot' | 'code', durationDays?: number, proCode?: string) => void;
  onFamilyChange?: (emails: string[]) => void;
  onOpenAuth: () => void;
  vaultRefreshKey: number;
  openActivateSignal?: number;
}

const PRO_DOC_TEMPLATES = [
  'Da’vo arizasi (Fuqarolik ishlari bo‘yicha sudga)',
  'Ma’muriy shikoyat (YPX jarimasi ustidan)',
  'Tilxat (Qarz oldi-berdi majburiyati)',
  'Uy-joy ijara shartnomasi',
  'Ishonchnoma (Umumiy / Avtotransport)',
  'Mehnat shartnomasi buzilishi / Ish haqi undirish arizasi',
  'Aliment undirish to‘g‘risida ariza',
  'Iste’molchi huquqini tiklash da’vo arizasi',
  'Prokuraturaga shikoyat arizasi',
  'Tushuntirish xati (Ish / YPX)',
  'Kafolat xati (To‘lov majburiyati)',
  'Nikohdan ajrashish to‘g‘risida da’vo arizasi',
  'Merosni qabul qilish to‘g‘risida ariza',
  'Sug‘urta to‘lovini undirish talabnomasi',
  'Tadbirkorlik hamkorlik shartnomasi',
];

const COURT_PREP_STEPS = [
  {
    step: '01. Sudgacha hujjatlar paketi',
    detail: 'Pasport asl nusxasi, da’vo arizasi (2 nusxa), davlat boji kvitansiyasi, shartnoma va barcha dalillarni (chek, audio, yozishmalar) tartiblab papkaga soling.',
  },
  {
    step: '02. Sud zaliga kirish va nutq odobi',
    detail: 'Sudya zalga kirganda o‘rningizdan turing. Murojaat qilganda faqat «Hurmatli sudya!» deb boshlang, qolgan tomonning gapini bo‘lmang.',
  },
  {
    step: '03. Dalillarni asoslash va kodeksga tayanish',
    detail: 'Hissiyotga berilmay, aniq sana, summa va moddalarni ayting. «Men O‘zbekiston Fuqarolik kodeksining ...-moddasiga asosan talab qilaman» iborasini qo‘llang.',
  },
  {
    step: '04. Qaror va apellyatsiya muddati',
    detail: 'Sud qaroridan norozi bo‘lsangiz, qaror topshirilgan kundan boshlab qonunda belgilangan muddatda (fuqarolik ishlarida 1 oy, ma’muriy ishda 10–20 kun) apellyatsiya shikoyati bering.',
  },
];

export const ProWorkspace: React.FC<ProWorkspaceProps> = ({
  account,
  userName,
  familyGrantedEmails = [],
  proPrice,
  cardNumber,
  cardHolder,
  regionalCourts,
  onActivatePro,
  onFamilyChange,
  onOpenAuth,
  vaultRefreshKey,
  openActivateSignal = 0,
}) => {
  const effectiveUserName = userName || account?.name || '';
  const proStatus = isProActive(account, new Date(), familyGrantedEmails);
  const activatePanelRef = useRef<HTMLDivElement | null>(null);
  const [activeTool, setActiveTool] = useState<
    | 'voice'
    | 'vault'
    | 'sos'
    | 'docs'
    | 'pretenziya'
    | 'family'
    | 'map'
    | 'court-sim'
    | 'scam-check'
    | 'annulment'
    | 'migration'
    | 'utility'
    | 'cyber-detective'
    | 'fake-receipt'
    | 'deepfake'
    | 'shop-trust'
    | 'password-radar'
    | 'qr-badge'
    | 'activate'
  >(openActivateSignal > 0 ? 'activate' : 'voice');

  // 1. Receipt & PRO Code Activation state
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [receiptResult, setReceiptResult] = useState<{ ok: boolean; message: string; issuedProCode?: string } | null>(null);
  const [copiedCard, setCopiedCard] = useState(false);
  const [copiedProCode, setCopiedProCode] = useState(false);
  const [proCodeInput, setProCodeInput] = useState('');
  const [proCodeLoading, setProCodeLoading] = useState(false);
  const [proCodeError, setProCodeError] = useState('');
  const [proCodeSuccess, setProCodeSuccess] = useState('');

  // 2. Voice Judge state
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [voiceInputText, setVoiceInputText] = useState('');
  const [voiceMessages, setVoiceMessages] = useState<Array<{ role: 'user' | 'judge'; text: string; audioUrl?: string }>>([
    {
      role: 'judge',
      text: 'Assalomu alaykum! Men Vexora Ovozli Sudya maslahatchisiman. Muammongizni mikrofon orqali gapirib bering, men sizga sof o‘zbek tilida ovozli tushuntirib beraman.',
    },
  ]);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<BlobPart[]>([]);

  // 3. Vault PIN & Files state
  const [pinHash, setPinHash] = useState<string | null>(() => getStoredVaultPinHash());
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');
  const [changingPin, setChangingPin] = useState(false);
  const [oldPinInput, setOldPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');
  const [vaultItems, setVaultItems] = useState<VaultItemMeta[]>(() => loadVaultMeta());
  const [vaultTitle, setVaultTitle] = useState('');
  const [vaultCat, setVaultCat] = useState<VaultItemMeta['category']>('shartnoma');
  const [vaultUploadBusy, setVaultUploadBusy] = useState(false);

  // 5. 15 Document Constructor state
  const [docTemplate, setDocTemplate] = useState(PRO_DOC_TEMPLATES[0]);
  const [docCourtId, setDocCourtId] = useState(regionalCourts[0]?.id || '');
  const [docFullName, setDocFullName] = useState(account?.name || '');
  const [docPassport, setDocPassport] = useState('');
  const [docAddress, setDocAddress] = useState('');
  const [docPhone, setDocPhone] = useState('');
  const [docOpponent, setDocOpponent] = useState('');
  const [docAmount, setDocAmount] = useState('');
  const [docDetails, setDocDetails] = useState('');
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState('');
  const [generatedDoc, setGeneratedDoc] = useState('');

  // 6. Pretenziya (Official Warning Letter) state
  const [pretRecipientType, setPretRecipientType] = useState('Qarzdor jismoniy shaxsga');
  const [pretSenderName, setPretSenderName] = useState(account?.name || '');
  const [pretSenderPhone, setPretSenderPhone] = useState('');
  const [pretRecipientName, setPretRecipientName] = useState('');
  const [pretAmount, setPretAmount] = useState('');
  const [pretDeadlineDays, setPretDeadlineDays] = useState('7 bank kuni');
  const [pretDetails, setPretDetails] = useState('');
  const [pretLoading, setPretLoading] = useState(false);
  const [pretError, setPretError] = useState('');
  const [pretResult, setPretResult] = useState('');

  // 7. Family Protection (1 PRO -> 3 people: owner + 2 family emails)
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(() => loadFamilyMembers());
  const [famName, setFamName] = useState('');
  const [famRelation, setFamRelation] = useState('Ota-onam');
  const [famEmail, setFamEmail] = useState('');
  const [famMsg, setFamMsg] = useState('');

  useEffect(() => {
    setVaultItems(loadVaultMeta());
  }, [vaultRefreshKey]);

  useEffect(() => {
    if (openActivateSignal > 0) {
      setActiveTool('activate');
      window.setTimeout(() => {
        activatePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [openActivateSignal]);

  useEffect(() => {
    if (account?.name && !docFullName) {
      setDocFullName(account.name);
    }
  }, [account, docFullName]);

  // --- Receipt Verification (1-5 seconds) -> Issues 1-month PRO code ---
  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setReceiptLoading(true);
    setReceiptError('');
    setReceiptResult(null);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.split(',')[1] || '';
        const data = await postApiJson<{
          isValidReceipt: boolean;
          detectedAmount?: string;
          detectedDate?: string;
          reason?: string;
          issuedProCode?: string | null;
          durationDays?: number;
        }>('/api/verify-receipt', {
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
          expectedAmount: proPrice,
          cardNumber,
          email: account?.email || '',
          name: account?.name || '',
        });

        if (data.isValidReceipt) {
          onActivatePro('receipt', data.durationDays || 30, data.issuedProCode || undefined);
          setReceiptResult({
            ok: true,
            issuedProCode: data.issuedProCode || undefined,
            message: `Chek tasdiqlandi (${data.detectedAmount || proPrice.toLocaleString('uz-UZ') + ' so‘m'}). Sizga 1 oylik PRO kodi berildi va Vexora PRO rejimi faollashtirildi!`,
          });
          reportAction('Chek tasdiqlandi, PRO obuna faollashtirildi');
        } else {
          setReceiptResult({
            ok: false,
            message: data.reason || 'Yuklangan rasm haqiqiy to‘lov chekiga o‘xshamadi. Iltimos, aniq chek skrinshotini yuklang.',
          });
        }
      } catch (err) {
        setReceiptError(err instanceof Error ? err.message : 'Chekni tekshirishda xatolik.');
      } finally {
        setReceiptLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // --- Bir Martalik PRO / VIP Kodini Faollashtirish ---
  const handleRedeemProCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = proCodeInput.trim();
    const normalized = cleaned.toUpperCase();
    if (!normalized) return;

    setProCodeLoading(true);
    setProCodeError('');
    setProCodeSuccess('');

    try {
      const data = await postApiJson<{
        ok: boolean;
        code: string;
        durationDays: number;
        label: string;
      }>('/api/redeem-pro-code', {
        code: normalized,
        email: account?.email || '',
        name: account?.name || '',
      });

      if (normalized !== 'ASLIDDIN-VIP-2026') {
        markCodeUsedLocally(normalized);
      }
      onActivatePro('code', data.durationDays || 30, data.code);
      setProCodeSuccess(`${data.label || 'PRO kod'} (${data.code}) muvaffaqiyatli faollashtirildi!`);
      setProCodeInput('');
      reportAction('PRO obuna faollashtirildi');
    } catch (err) {
      // Server aniq rad etgan bo'lsa (masalan 409 ALREADY_USED yoki 400 noto'g'ri kod), hech qachon faollashtirmaymiz
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        if (err.code === 'ALREADY_USED') {
          markCodeUsedLocally(normalized);
        }
        setProCodeError(err.message);
        return;
      }

      // Faqat tarmoq/server uzilganda lokal tekshiruv
      if (normalized !== 'ASLIDDIN-VIP-2026' && isCodeUsedLocally(normalized)) {
        setProCodeError('❌ Bu kod allaqachon boshqa foydalanuvchi tomonidan ishlatilgan (bir martalik kod)!');
        return;
      }

      if (
        normalized === 'ASLIDDIN-VIP-2026' ||
        normalized === 'VEXORA2026' ||
        /^VEXORA-\d{4}$/.test(normalized) ||
        normalized === 'QONUN2026' ||
        /^QONUN-\d{4}$/.test(normalized)
      ) {
        const days = normalized === 'ASLIDDIN-VIP-2026' ? 3650 : 30;
        const label = normalized === 'ASLIDDIN-VIP-2026' ? 'Loyiha egasi VIP (Bepul)' : 'Vexora PRO kodi';
        if (normalized !== 'ASLIDDIN-VIP-2026') {
          markCodeUsedLocally(normalized);
        }
        onActivatePro('code', days, normalized);
        setProCodeSuccess(`${label} (${normalized}) faollashtirildi!`);
        setProCodeInput('');
        reportAction('PRO obuna faollashtirildi');
        return;
      }
      setProCodeError(err instanceof Error ? err.message : 'Kod noto‘g‘ri yoki muddati tugagan.');
    } finally {
      setProCodeLoading(false);
    }
  };

  // --- Voice Judge Handlers (Strictly Single-Voice 1.0x) ---
  const sendVoiceTurn = async (payload: { audioBase64?: string; mimeType?: string; transcriptText?: string }) => {
    setVoiceProcessing(true);
    setVoiceError('');
    try {
      const data = await postApiJson<{
        userTranscript: string;
        replyText: string;
        audioBase64: string | null;
        audioMimeType: string | null;
      }>('/api/voice-judge', {
        ...payload,
        userName: effectiveUserName,
        history: voiceMessages.map((m) => ({ role: m.role, text: m.text })),
      });

      const audioUrl =
        data.audioBase64 && data.audioMimeType
          ? base64ToBlobUrl(data.audioBase64, data.audioMimeType)
          : undefined;
      if (audioUrl) {
        void playExclusiveAudioUrl(audioUrl, `voice-judge-${Date.now()}`);
      } else if (data.replyText) {
        void speakUzbekText(data.replyText, `voice-judge-${Date.now()}`);
      }

      setVoiceMessages((prev) => [
        ...prev,
        { role: 'user', text: data.userTranscript },
        { role: 'judge', text: data.replyText, audioUrl },
      ]);
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Ovozli Sudya bilan aloqada xatolik.');
    } finally {
      setVoiceProcessing(false);
    }
  };

  const startVoiceCallRecording = async () => {
    setVoiceError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      const recorder = new MediaRecorder(stream, MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined);
      voiceChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(voiceChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1] || '';
          sendVoiceTurn({ audioBase64: base64, mimeType: blob.type || 'audio/webm' });
        };
        reader.readAsDataURL(blob);
      };
      voiceRecorderRef.current = recorder;
      recorder.start();
      setVoiceRecording(true);
    } catch {
      setVoiceError('Mikrofon ruxsati berilmadi. Pastdagi matn maydonidan ham suhbatlashishingiz mumkin.');
    }
  };

  const stopVoiceCallRecording = () => {
    if (voiceRecorderRef.current && voiceRecorderRef.current.state !== 'inactive') {
      voiceRecorderRef.current.stop();
    }
    setVoiceRecording(false);
  };

  // --- Vault PIN Handlers ---
  const handleCreatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (pinInput.length < 4) {
      setPinError('Maxfiy kod kamida 4 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError('Kiritilgan kodlar bir-biriga mos kelmadi.');
      return;
    }
    const h = await hashPin(pinInput);
    setStoredVaultPinHash(h);
    setPinHash(h);
    setVaultUnlocked(true);
    setPinInput('');
    setPinConfirm('');
    reportAction('Seyf paroli saqlandi');
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (!pinHash) return;
    const h = await hashPin(pinInput);
    if (h !== pinHash) {
      setPinError('Noto‘g‘ri maxfiy kod! Qaytadan urinib ko‘ring.');
      return;
    }
    setVaultUnlocked(true);
    setPinInput('');
    reportAction('Seyf ochildi');
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (!pinHash) return;
    const oldH = await hashPin(oldPinInput);
    if (oldH !== pinHash) {
      setPinError('Eski maxfiy kod noto‘g‘ri! Kodni almashtirish uchun avval eski kodni to‘g‘ri kiriting.');
      return;
    }
    if (newPinInput.length < 4) {
      setPinError('Yangi kod kamida 4 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (newPinInput !== newPinConfirm) {
      setPinError('Yangi kod va tasdiqlash mos kelmadi.');
      return;
    }
    const nextH = await hashPin(newPinInput);
    setStoredVaultPinHash(nextH);
    setPinHash(nextH);
    setChangingPin(false);
    setOldPinInput('');
    setNewPinInput('');
    setNewPinConfirm('');
    reportAction('Seyf paroli yangilandi');
  };

  const handleVaultFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVaultUploadBusy(true);
    try {
      const id = `vault-${Date.now()}`;
      await putVaultBlob(id, file);
      const nextMeta: VaultItemMeta = {
        id,
        title: vaultTitle.trim() || file.name,
        category: vaultCat,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        createdAt: new Date().toISOString(),
      };
      const updated = [nextMeta, ...vaultItems];
      setVaultItems(updated);
      saveVaultMeta(updated);
      setVaultTitle('');
      reportAction('Hujjat seyfga saqlandi');
    } finally {
      setVaultUploadBusy(false);
    }
  };

  const handleVaultDownload = async (item: VaultItemMeta) => {
    const blob = await getVaultBlob(item.id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleVaultDelete = async (id: string) => {
    await deleteVaultBlob(id);
    const updated = vaultItems.filter((v) => v.id !== id);
    setVaultItems(updated);
    saveVaultMeta(updated);
    reportAction('Hujjat seyfden o‘chirildi', { spokenText: 'Hujjat seyfdan o‘chirildi' });
  };

  // --- PRO 15 Docs Constructor ---
  const handleGenerateProDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocLoading(true);
    setDocError('');
    setGeneratedDoc('');
    const court = regionalCourts.find((c) => c.id === docCourtId);

    try {
      const data = await postApiJson<{ content: string }>('/api/pro-document', {
        templateName: docTemplate,
        fullName: docFullName,
        passportInfo: docPassport,
        address: docAddress,
        phone: docPhone,
        opponentName: docOpponent,
        courtName: court ? `${court.region} — ${court.name}` : undefined,
        amount: docAmount,
        details: docDetails,
      });
      setGeneratedDoc(data.content || '');
      reportAction('Rasmiy hujjat tuzildi');
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Hujjat yaratishda xatolik.');
    } finally {
      setDocLoading(false);
    }
  };

  // --- PRO Pretenziya Generator ---
  const handleGeneratePretenziya = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pretDetails.trim()) return;
    setPretLoading(true);
    setPretError('');
    setPretResult('');

    try {
      const data = await postApiJson<{ content: string }>('/api/pro-pretenziya', {
        recipientType: pretRecipientType,
        senderName: pretSenderName || account?.name,
        senderPhone: pretSenderPhone,
        recipientName: pretRecipientName,
        amount: pretAmount,
        deadlineDays: pretDeadlineDays,
        details: pretDetails,
      });
      setPretResult(data.content || '');
      reportAction('Ogohlantirish xati tuzildi');
    } catch (err) {
      setPretError(err instanceof Error ? err.message : 'Pretenziya tuzishda xatolik.');
    } finally {
      setPretLoading(false);
    }
  };

  // --- PRO Family Protection (Owner + 2 Family Members = 3 People) ---
  const handleAddFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = famEmail.trim().toLowerCase();
    if (!famName.trim() || !cleanEmail || familyMembers.length >= 2) return;
    if (familyMembers.some((m) => m.email.toLowerCase() === cleanEmail)) {
      setFamMsg('Bu email allaqachon oilaviy himoyaga qo‘shilgan.');
      return;
    }

    const next: FamilyMember[] = [
      ...familyMembers,
      { id: `fam-${Date.now()}`, name: famName.trim(), relation: famRelation, email: cleanEmail },
    ];
    setFamilyMembers(next);
    saveFamilyMembers(next);
    const allEmails = next.map((m) => m.email);
    onFamilyChange?.(allEmails);
    setFamName('');
    setFamEmail('');
    setFamMsg(`${cleanEmail} VIP himoya va 24/7 SOS GPS tizimiga bepul ulandi!`);
    reportAction('Oila a’zosi himoyaga ulandi');

    try {
      await postApiJson('/api/users-log', {
        email: account?.email || 'pro-user',
        name: account?.name || 'PRO egasi',
        action: 'family_pro_invite',
        familyEmails: allEmails,
        details: `${famName.trim()} (${famRelation}) ulandi`,
      });
    } catch {
      // ignore network error
    }
  };

  const handleDeleteFamilyMember = (id: string) => {
    const next = familyMembers.filter((m) => m.id !== id);
    setFamilyMembers(next);
    saveFamilyMembers(next);
    onFamilyChange?.(next.map((m) => m.email));
    setFamMsg('');
  };

  const renderLockedGate = (featureTitle: string) => (
    <div className="bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 rounded-2xl shadow-md p-8 border border-slate-200 dark:border-slate-800 text-center max-w-2xl mx-auto">
      <div className="w-12 h-12 rounded-2xl shadow-md bg-amber-100 dark:bg-[#D97706]/20 text-[#D97706] dark:text-amber-400 flex items-center justify-center mx-auto">
        <Crown className="w-6 h-6" />
      </div>
      <h4 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">{featureTitle} — Vexora PRO funksiyasi</h4>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Ushbu eksklyuziv huquqiy va kiber-himoya vositasi Vexora PRO obunachilar uchun ochiq. To‘lov chekini yuklab 1–5 soniya ichida 1 oylik PRO kod oling yoki maxsus VEXORA-XXXX / VIP kodni kiriting.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setActiveTool('activate')}
          className="px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-sm font-semibold cursor-pointer"
        >
          PRO yoqish / Kod kiritish
        </button>
        {!account && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-blue-900 dark:hover:bg-slate-700 text-white dark:text-slate-100 text-sm font-semibold cursor-pointer"
          >
            Kirish / Tug‘ilgan kun sovg‘asi
          </button>
        )}
      </div>
    </div>
  );

  return (
    <section id="pro" className="pt-24 pb-12 scroll-mt-24 border-t border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-[#0B1120]/45 text-slate-900 dark:text-slate-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">04. Vexora PRO · VIP Paket</p>
              {proStatus.active && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-950 bg-amber-300 dark:bg-amber-400 px-2.5 py-0.5 rounded-md">
                  <Crown className="w-3.5 h-3.5" />
                  VIP Himoyalangan · {proStatus.expiresLabel}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Shaxsiy Himoya, Kiber-Forensika va Yuridik Ekotizim
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300 text-base">
              Ovozli Sudya, PIN-kodli Yuridik Seyf, Kiber-Detektiv, Soxta Chek &amp; Deepfake Fosh Qiluvchi, Do‘kon Reytingi, Parol Xavfsizlik Radari, 24/7 SOS hamda Rasmiy QR Himoya Yorlig‘i.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setActiveTool('activate')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <Crown className="w-4 h-4" />
                {proStatus.active ? 'VIP Obuna Holati' : `PRO Faollashtirish (${proPrice.toLocaleString('uz-UZ')} so‘m)`}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <ProVipCard3D
              holderName={effectiveUserName}
              proActive={proStatus.active}
              proCode={account?.lastProCode || null}
              expiresLabel={proStatus.expiresLabel}
              onActivateClick={() => setActiveTool('activate')}
            />
          </div>
        </div>

        {/* Vexora Shaxsiy Kiber-Monitor (VIP Profil uchun yo'nalish bo'yicha himoya) */}
        <VexoraPersonalCyberMonitor compact />

        {/* Tool selector bar */}
        <div className="mt-8 flex flex-wrap gap-2 p-1.5 bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md">
          {[
            { id: 'voice', label: '1. Ovozli Sudya', icon: PhoneCall },
            { id: 'vault', label: '2. Yuridik Seyf (PIN)', icon: Lock },
            { id: 'sos', label: '3. 24/7 SOS & Skript', icon: Siren },
            { id: 'docs', label: '4. 15 Hujjat & Sud Rejasi', icon: FileText },
            { id: 'pretenziya', label: '5. Pretenziya Xati', icon: AlertOctagon },
            { id: 'family', label: '6. Oila Himoyasi (3 kishi)', icon: Users },
            { id: 'map', label: '7. Xarita & GPS Navigator', icon: Compass },
            { id: 'court-sim', label: '8. Sud Simulyatori', icon: Gavel },
            { id: 'scam-check', label: '9. Firibgarni Fosh Qilish', icon: ShieldAlert },
            { id: 'annulment', label: '10. Jarima / Qarzni Bekor Qilish', icon: FileX2 },
            { id: 'migration', label: '11. Mehnat Migratsiyasi', icon: Globe2 },
            { id: 'utility', label: '12. Kommunal Qarz Himoyasi', icon: Zap },
            { id: 'cyber-detective', label: '13. Kiber-Detektiv', icon: SearchCheck },
            { id: 'fake-receipt', label: '14. Soxta Chek Fosh Qiluvchi', icon: Receipt },
            { id: 'deepfake', label: '15. Deepfake Radari', icon: Eye },
            { id: 'shop-trust', label: '16. Do‘kon / Kanal Reytingi', icon: ShoppingBag },
            { id: 'password-radar', label: '17. Email & Parol Radari', icon: ShieldCheck },
            { id: 'qr-badge', label: '18. QR Himoya Yorlig‘i', icon: QrCode },
            { id: 'activate', label: '19. Tezkor Faollashtirish', icon: Crown },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTool === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTool(tab.id as typeof activeTool)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-8">
          {/* 1. OVOZLI SUDYA */}
          {activeTool === 'voice' && (
            proStatus.active ? (
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl shadow-md bg-[#0F172A] dark:bg-[#D97706] text-white flex items-center justify-center">
                      <PhoneCall className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">Ovozli Sudya — Jonli Huquqiy Suhbat</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Mikrofon tugmasini bosib o‘zbek tilida gapiring — Sudya ovoz chiqarib javob beradi</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {voiceMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={`p-4 rounded-2xl shadow-md max-w-2xl ${
                        msg.role === 'user'
                          ? 'ml-auto bg-[#0F172A] text-white border border-blue-900'
                          : 'bg-white dark:bg-amber-950/30 text-slate-900 dark:text-amber-50 border border-slate-200 dark:border-amber-500/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className={`text-xs font-semibold ${msg.role === 'user' ? 'text-amber-300' : 'text-[#D97706] dark:text-amber-400'}`}>
                          {msg.role === 'user' ? 'Siz' : 'Ovozli Sudya (Vexora)'}
                        </p>
                        {msg.role === 'judge' && (
                          <SpeakButton compact text={msg.text} />
                        )}
                      </div>
                      <p className="text-sm leading-relaxed">{msg.text}</p>
                      {msg.audioUrl && (
                        <div className="mt-3 flex items-center gap-2">
                          <Volume2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                          <audio controls src={msg.audioUrl} className="h-8 w-full max-w-xs" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  {!voiceRecording ? (
                    <button
                      type="button"
                      disabled={voiceProcessing}
                      onClick={startVoiceCallRecording}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-sm font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {voiceProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
                      {voiceProcessing ? 'Sudya javob tayyorlamoqda...' : 'Ovozli savol berish'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopVoiceCallRecording}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Square className="w-4 h-4" />
                      Gapni tugatish va yuborish
                    </button>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!voiceInputText.trim() || voiceProcessing) return;
                      const txt = voiceInputText.trim();
                      setVoiceInputText('');
                      sendVoiceTurn({ transcriptText: txt });
                    }}
                    className="flex-1 flex gap-2"
                  >
                    <input
                      type="text"
                      value={voiceInputText}
                      onChange={(e) => setVoiceInputText(e.target.value)}
                      placeholder="Yoki savolni yozib yuboring (ovozda javob olasiz)..."
                      className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={voiceProcessing || !voiceInputText.trim()}
                      className="px-4 py-2.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-blue-900 dark:hover:bg-slate-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                {voiceError && <p className="text-xs text-red-600 dark:text-red-400">{voiceError}</p>}
              </div>
            ) : (
              renderLockedGate('Ovozli Sudya / Jonli Huquqiy Suhbat')
            )
          )}

          {/* 2. YURIDIK SEYF (PIN) */}
          {activeTool === 'vault' && (
            proStatus.active ? (
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
                {!vaultUnlocked ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                    <div className="overflow-hidden rounded-2xl shadow-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] aspect-square max-w-sm mx-auto w-full">
                      <img
                        src="/src/assets/images/vault_security_seal_1797141139949.jpg"
                        alt="Vexora Yuridik Seyf himoya muhri"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div>
                      <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D97706] dark:text-amber-400">
                        <Lock className="w-4 h-4" />
                        Shaxsiy Yuridik Hujjatlar Seyfi
                      </div>
                      <h3 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                        {pinHash ? 'Seyf qulflangan — maxfiy kodni kiriting' : 'Birinchi kirish: maxfiy kod o‘rnating'}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                        Pasport nusxasi, shartnomalar, YPX bayonnomalari, diktofon yozuvlari va arizalaringiz faqat sizning kodingiz bilan ochiladi.
                      </p>

                      {!pinHash ? (
                        <form onSubmit={handleCreatePin} className="mt-5 space-y-3">
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={8}
                            value={pinInput}
                            onChange={(e) => setPinInput(e.target.value)}
                            placeholder="Yangi maxfiy kod (kamida 4 belgi)"
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-slate-900 dark:text-white font-mono tracking-widest focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                          />
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={8}
                            value={pinConfirm}
                            onChange={(e) => setPinConfirm(e.target.value)}
                            placeholder="Maxfiy kodni tasdiqlang"
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-slate-900 dark:text-white font-mono tracking-widest focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                          />
                          {pinError && <p className="text-xs text-red-600 dark:text-red-400">{pinError}</p>}
                          <button
                            type="submit"
                            className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white font-semibold text-sm cursor-pointer"
                          >
                            Maxfiy kodni o‘rnatish va seyfni ochish
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={handleUnlockVault} className="mt-5 space-y-3">
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={8}
                            value={pinInput}
                            onChange={(e) => setPinInput(e.target.value)}
                            placeholder="Maxfiy kodni kiriting"
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-3 text-slate-900 dark:text-white font-mono tracking-widest focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                          />
                          {pinError && <p className="text-xs text-red-600 dark:text-red-400">{pinError}</p>}
                          <button
                            type="submit"
                            className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white font-semibold text-sm cursor-pointer"
                          >
                            Seyfni ochish
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <Unlock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Yuridik Seyf ochiq ({vaultItems.length} ta hujjat)</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setChangingPin((v) => !v);
                            setPinError('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          Kodni almashtirish
                        </button>
                        <button
                          type="button"
                          onClick={() => setVaultUnlocked(false)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Qulflash
                        </button>
                      </div>
                    </div>

                    {changingPin && (
                      <form onSubmit={handleChangePin} className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <input
                          type="password"
                          inputMode="numeric"
                          value={oldPinInput}
                          onChange={(e) => setOldPinInput(e.target.value)}
                          placeholder="Avval eski kodni kiriting"
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
                        />
                        <input
                          type="password"
                          inputMode="numeric"
                          value={newPinInput}
                          onChange={(e) => setNewPinInput(e.target.value)}
                          placeholder="Yangi kod"
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
                        />
                        <input
                          type="password"
                          inputMode="numeric"
                          value={newPinConfirm}
                          onChange={(e) => setNewPinConfirm(e.target.value)}
                          placeholder="Yangi kodni tasdiqlang"
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[#D97706] hover:bg-amber-500 text-white text-sm font-semibold px-4 py-2 cursor-pointer"
                        >
                          Saqlash
                        </button>
                        {pinError && <p className="sm:col-span-4 text-xs text-red-600 dark:text-red-400">{pinError}</p>}
                      </form>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                      <input
                        type="text"
                        value={vaultTitle}
                        onChange={(e) => setVaultTitle(e.target.value)}
                        placeholder="Hujjat nomi (masalan: Pasport nusxasi)"
                        className="sm:col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                      />
                      <select
                        value={vaultCat}
                        onChange={(e) => setVaultCat(e.target.value as VaultItemMeta['category'])}
                        className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                      >
                        <option value="pasport">Pasport nusxasi</option>
                        <option value="shartnoma">Shartnoma</option>
                        <option value="ypx">YPX bayonnomasi</option>
                        <option value="diktofon">Diktofon yozuvi</option>
                        <option value="ariza">Ariza</option>
                      </select>
                      <label className="sm:col-span-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-sm font-semibold px-4 py-2.5 cursor-pointer">
                        {vaultUploadBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                        Fayl yuklash
                        <input type="file" onChange={handleVaultFileUpload} className="hidden" />
                      </label>
                    </div>

                    <div className="space-y-2.5">
                      {vaultItems.length === 0 ? (
                        <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl">
                          Seyf bo‘sh. Pasport, shartnoma, YPX bayonnomasi yoki audio dalillarni yuklang.
                        </p>
                      ) : (
                        vaultItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-4 p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                                {item.category} · {(item.sizeBytes / 1024).toFixed(1)} KB · {new Date(item.createdAt).toLocaleDateString('uz-UZ')}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleVaultDownload(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-slate-800 hover:bg-blue-900 dark:hover:bg-slate-700 text-xs font-medium text-white cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Yuklab olish
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVaultDelete(item.id)}
                                className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                aria-label="O‘chirish"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              renderLockedGate('Shaxsiy Yuridik Hujjatlar Seyfi')
            )
          )}

          {/* 3. 24/7 SOS + 1-KLIK QO'NG'IROQ + GPS (Oddiy va PRO barcha foydalanuvchilar uchun ochiq) */}
          {activeTool === 'sos' && <SosEmergencyPanel embedded />}

          {/* 4. 15 XIL RASMIY HUJJATLAR KONSTRUKTORI + SUDGA TAYYORGARLIK REJASI */}
          {activeTool === 'docs' && (
            proStatus.active ? (
              <div className="space-y-8">
                <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">Cheksiz Rasmiy Hujjatlar Konstruktori (15 xil shablon)</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Word (.doc) va PDF formatda cheksiz yuklab oling</p>
                    </div>
                  </div>

                  <form onSubmit={handleGenerateProDoc} className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Hujjat shablonini tanlang (15 tur)</label>
                      <select
                        value={docTemplate}
                        onChange={(e) => setDocTemplate(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                      >
                        {PRO_DOC_TEMPLATES.map((t, idx) => (
                          <option key={t} value={t}>
                            {idx + 1}. {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Hududiy sud / Idora</label>
                      <select
                        value={docCourtId}
                        onChange={(e) => setDocCourtId(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                      >
                        {regionalCourts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.region} — {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">F.I.Sh.</label>
                      <input
                        type="text"
                        value={docFullName}
                        onChange={(e) => setDocFullName(e.target.value)}
                        placeholder="Karimov Jasur Alisherovich"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Pasport / JSHSHIR (ixtiyoriy)</label>
                      <input
                        type="text"
                        value={docPassport}
                        onChange={(e) => setDocPassport(e.target.value)}
                        placeholder="AD 1234567"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Telefon</label>
                      <input
                        type="tel"
                        value={docPhone}
                        onChange={(e) => setDocPhone(e.target.value)}
                        placeholder="+998 90 123 45 67"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Manzil</label>
                      <input
                        type="text"
                        value={docAddress}
                        onChange={(e) => setDocAddress(e.target.value)}
                        placeholder="Toshkent sh., Yunusobod tumani"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Ikkinchi tomon / Javobgar</label>
                      <input
                        type="text"
                        value={docOpponent}
                        onChange={(e) => setDocOpponent(e.target.value)}
                        placeholder="MChJ / Fuqaro F.I.Sh."
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Summa (so‘m)</label>
                      <input
                        type="text"
                        value={docAmount}
                        onChange={(e) => setDocAmount(e.target.value)}
                        placeholder="15 000 000 so‘m"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Asosiy tafsilotlar va talablar</label>
                      <textarea
                        rows={3}
                        value={docDetails}
                        onChange={(e) => setDocDetails(e.target.value)}
                        placeholder="Sana, vaziyat va aniq talabingizni yozing..."
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                      <button
                        type="submit"
                        disabled={docLoading}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-blue-900 dark:hover:bg-amber-500 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {docLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                        {docLoading ? 'Hujjat tuzilmoqda...' : 'Hujjatni yaratish'}
                      </button>
                    </div>
                  </form>

                  {docError && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{docError}</p>}

                  {generatedDoc && (
                    <div className="mt-6 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl shadow-md p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                        <span className="font-bold text-sm">{docTemplate}</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <SpeakButton compact text={generatedDoc} />
                          <button
                            type="button"
                            onClick={() => {
                              downloadAsWordDoc(docTemplate, generatedDoc);
                              reportAction('Hujjat yuklab olindi');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-semibold cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Word (.doc) yuklab olish
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              printAsPdf(docTemplate, generatedDoc);
                              reportAction('Hujjat chop etishga tayyorlandi');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] hover:bg-blue-900 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            PDF yuklab olish
                          </button>
                        </div>
                      </div>
                      <pre className="mt-4 whitespace-pre-wrap font-serif text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                        {generatedDoc}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Sudga Tayyorgarlik Rejasi */}
                <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
                  <div className="flex items-center gap-2.5 mb-5">
                    <ClipboardCheck className="w-5 h-5 text-[#0F172A] dark:text-amber-400" />
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">Sudga Tayyorgarlik Rejasi va O‘zini Tutish Qoidalari</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {COURT_PREP_STEPS.map((item) => (
                      <div key={item.step} className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-amber-400">{item.step}</p>
                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              renderLockedGate('15 xil Hujjat Konstruktori va Sudga Tayyorgarlik Rejasi')
            )
          )}

          {/* 5. RASMIY OGOHLANTIRISH XATI (PRETENZIYA) GENERATORI */}
          {activeTool === 'pretenziya' && (
            proStatus.active ? (
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
                <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
                    <AlertOctagon className="w-4 h-4" />
                    Sudgacha hal qilish · 1 klikda Pretenziya
                  </div>
                  <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">Rasmiy Ogohlantirish Xati (Pretenziya) Generatori</h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Qarzdor, ish beruvchi yoki sifatsiz tovar sotgan do‘konga suddan oldin yuboriladigan qat’iy yuridik talabnoma tuzing va Word (.doc) formatida yuklab oling.
                  </p>
                </div>

                <form onSubmit={handleGeneratePretenziya} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Kimga yuborilmoqda</label>
                    <select
                      value={pretRecipientType}
                      onChange={(e) => setPretRecipientType(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                    >
                      <option value="Qarzdor jismoniy shaxsga">Qarzdor jismoniy shaxsga</option>
                      <option value="Ish beruvchiga (maosh kechikishi)">Ish beruvchiga (maosh / huquq buzilishi)</option>
                      <option value="Sifatsiz tovar sotgan do‘kon / MChJga">Sifatsiz tovar sotgan do‘kon / MChJga</option>
                      <option value="Ijarachi / Pudratchi tashkilotga">Ijarachi / Pudratchi tashkilotga</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Qabul qiluvchi (F.I.Sh. yoki MChJ nomi)</label>
                    <input
                      type="text"
                      value={pretRecipientName}
                      onChange={(e) => setPretRecipientName(e.target.value)}
                      placeholder="Masalan: «Baraka Savdo» MChJ direktoriga"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Talab summasi / Nizo predmeti</label>
                    <input
                      type="text"
                      value={pretAmount}
                      onChange={(e) => setPretAmount(e.target.value)}
                      placeholder="12 500 000 so‘m"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Sizning F.I.Sh.</label>
                    <input
                      type="text"
                      value={pretSenderName}
                      onChange={(e) => setPretSenderName(e.target.value)}
                      placeholder="Azimov Bekzod"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Telefon raqamingiz</label>
                    <input
                      type="tel"
                      value={pretSenderPhone}
                      onChange={(e) => setPretSenderPhone(e.target.value)}
                      placeholder="+998 90 123 45 67"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Bajarish muddati</label>
                    <input
                      type="text"
                      value={pretDeadlineDays}
                      onChange={(e) => setPretDeadlineDays(e.target.value)}
                      placeholder="7 bank kuni"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Vaziyat va qat’iy talab tafsilotlari</label>
                    <textarea
                      rows={3}
                      value={pretDetails}
                      onChange={(e) => setPretDetails(e.target.value)}
                      placeholder="Masalan: 2026-yil 10-oktabrda tilxat asosida 12 500 000 so‘m qarz berilgan, muddati o‘tgan bo‘lsa-da qaytarilmayapti..."
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={pretLoading || !pretDetails.trim()}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-blue-900 dark:hover:bg-amber-500 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {pretLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertOctagon className="w-4 h-4" />}
                      {pretLoading ? 'Pretenziya tuzilmoqda...' : 'Pretenziya xatini tuzish'}
                    </button>
                  </div>
                </form>

                {pretError && <p className="text-xs text-red-600 dark:text-red-400">{pretError}</p>}

                {pretResult && (
                  <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl shadow-md p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                      <span className="font-bold text-sm">Rasmiy Ogohlantirish Xati (Pretenziya)</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <SpeakButton compact text={pretResult} />
                        <button
                          type="button"
                          onClick={() => {
                            downloadAsWordDoc('Rasmiy_ogohlantirish_pretenziya', pretResult);
                            reportAction('Ogohlantirish xati yuklab olindi');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Word (.doc) yuklab olish
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            printAsPdf('Rasmiy ogohlantirish xati (Pretenziya)', pretResult);
                            reportAction('Ogohlantirish xati chop etishga tayyorlandi');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] hover:bg-blue-900 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      </div>
                    </div>
                    <pre className="mt-4 whitespace-pre-wrap font-serif text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {pretResult}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              renderLockedGate('Rasmiy Ogohlantirish Xati (Pretenziya) Generatori')
            )
          )}

          {/* 6. OILA A'ZOLARI UCHUN HIMOYA (1 TA PRO - 3 TA YAQIN ODAM) */}
          {activeTool === 'family' && (
            proStatus.active ? (
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
                      <Users className="w-4 h-4" />
                      1 ta PRO obuna · 3 ta himoyalangan shaxs
                    </div>
                    <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">Oila A’zolari Uchun Bepul VIP Himoya</h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
                      O‘zingizdan tashqari 2 ta yaqin insoningizning (ota-onangiz yoki turmush o‘rtog‘ingiz) email manzilini kiriting — ular ham Vexora VIP himoyasi va 24/7 SOS GPS tizimiga bepul ulanadi.
                    </p>
                  </div>
                  <span className="font-mono text-xs px-3 py-1.5 rounded-lg bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-amber-400 font-semibold">
                    Ulangan: {1 + familyMembers.length} / 3 kishi
                  </span>
                </div>

                {/* Owner slot */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-amber-300 dark:border-amber-500/30 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">1. {account?.name || 'Asosiy PRO egasi'} (Siz)</p>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{account?.email || 'Profil egasi'}</p>
                  </div>
                  <span className="text-xs font-bold text-[#D97706] dark:text-amber-400">Asosiy VIP himoya</span>
                </div>

                {/* Up to 2 family member slots */}
                <div className="space-y-3">
                  {familyMembers.map((m, i) => (
                    <div key={m.id} className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {i + 2}. {m.name} · <span className="text-[#D97706] dark:text-amber-400 text-xs font-medium">{m.relation}</span>
                        </p>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">{m.email} · VIP + 24/7 SOS GPS faol</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteFamilyMember(m.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-900 cursor-pointer"
                        aria-label="O‘chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {familyMembers.length < 2 ? (
                  <form onSubmit={handleAddFamilyMember} className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <input
                      type="text"
                      required
                      value={famName}
                      onChange={(e) => setFamName(e.target.value)}
                      placeholder="Yaqin insoningiz ismi"
                      className="sm:col-span-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                    <select
                      value={famRelation}
                      onChange={(e) => setFamRelation(e.target.value)}
                      className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                    >
                      <option value="Ota-onam">Ota-onam</option>
                      <option value="Turmush o‘rtog‘im">Turmush o‘rtog‘im</option>
                      <option value="Farzandim / Yaqinim">Farzandim / Yaqinim</option>
                    </select>
                    <input
                      type="email"
                      required
                      value={famEmail}
                      onChange={(e) => setFamEmail(e.target.value)}
                      placeholder="Email manzili (gmail/mail)"
                      className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-2 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-sm font-semibold px-4 py-2.5 cursor-pointer"
                    >
                      Ulash
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    Barcha 3 ta o‘rin band (Siz + 2 ta oila a’zosi VIP himoya va 24/7 SOS GPS ga ulangan).
                  </p>
                )}

                {famMsg && <p className="text-xs text-emerald-700 dark:text-emerald-400">{famMsg}</p>}
              </div>
            ) : (
              renderLockedGate('Oila A’zolari Uchun Himoya (1 ta PRO — 3 ta Yaqin Odam)')
            )
          )}

          {/* 7. O'ZBEKISTON YURIDIK XARITASI + O'ZBEKCHA GPS NAVIGATOR */}
          {activeTool === 'map' && (
            proStatus.active ? (
              <ProLegalMapNavigator regionalCourts={regionalCourts} userName={effectiveUserName} />
            ) : (
              renderLockedGate('O‘zbekiston Yuridik Xaritasi va O‘zbekcha GPS Navigator')
            )
          )}

          {/* 8. JONLI SUD SIMULYATORI */}
          {activeTool === 'court-sim' && (
            proStatus.active ? (
              <ProCourtSimulator userName={effectiveUserName} />
            ) : (
              renderLockedGate('Jonli Sud Simulyatori (10 ta Eng Qiyin Savol)')
            )
          )}

          {/* 9. FIRIBGAR VA HAMKORNI 10 SONIYADA FOSH QILISH */}
          {activeTool === 'scam-check' && (
            proStatus.active ? (
              <ProScamChecker userName={effectiveUserName} />
            ) : (
              renderLockedGate('Firibgar va Hamkorni Fosh Qilish')
            )
          )}

          {/* 10. JARIMA VA QARZLARNI QONUNIY BEKOR QILISH */}
          {activeTool === 'annulment' && (
            proStatus.active ? (
              <ProAnnulmentWizard regionalCourts={regionalCourts} userName={effectiveUserName} />
            ) : (
              renderLockedGate('Jarima va Qarzlarni Qonuniy Bekor Qilish Ustasi')
            )
          )}

          {/* 11. XALQARO VA O'ZBEKISTON MEHNAT MIGRATSIYASI HUQUQIY QALQONI */}
          {activeTool === 'migration' && (
            proStatus.active ? (
              <ProMigrationShield userName={effectiveUserName} />
            ) : (
              renderLockedGate('Xalqaro va O‘zbekiston Mehnat Migratsiyasi Huquqiy Qalqoni')
            )
          )}

          {/* 12. KOMMUNAL TO'LOVLAR ASOSSIZ QARZDORLIKKA QARSHI HIMOYA */}
          {activeTool === 'utility' && (
            proStatus.active ? (
              <ProUtilityShield userName={effectiveUserName} />
            ) : (
              renderLockedGate('Kommunal To‘lovlar (Elektr, Gaz, Suv) Asossiz Qarzdorlikka Qarshi Himoya')
            )
          )}

          {/* 13. VEXORA KIBER-DETEKTIV */}
          {activeTool === 'cyber-detective' && (
            proStatus.active ? (
              <ProCyberDetective userName={effectiveUserName} />
            ) : (
              renderLockedGate('Vexora Kiber-Detektiv')
            )
          )}

          {/* 14. SOXTA CHEK FOSH QILUVCHI */}
          {activeTool === 'fake-receipt' && (
            proStatus.active ? (
              <ProFakeReceiptDetector userName={effectiveUserName} />
            ) : (
              renderLockedGate('Soxta Chek Fosh Qiluvchi')
            )
          )}

          {/* 15. DEEPFAKE VA SOXTA VIDEO/RASM ANIQLOVCHISI */}
          {activeTool === 'deepfake' && (
            proStatus.active ? (
              <ProDeepfakeDetector userName={effectiveUserName} />
            ) : (
              renderLockedGate('Deepfake va Soxta Video/Rasm Aniqlovchisi')
            )
          )}

          {/* 16. ONLAYN DO'KON VA TELEGRAM KANAL ISHONCHLILIK REYTINGI */}
          {activeTool === 'shop-trust' && (
            proStatus.active ? (
              <ProShopTrustChecker userName={effectiveUserName} />
            ) : (
              renderLockedGate('Onlayn Do‘kon va Telegram Kanal Ishonchlilik Reytingi')
            )
          )}

          {/* 17. EMAIL VA PAROL XAVFSIZLIK RADARI */}
          {activeTool === 'password-radar' && (
            proStatus.active ? (
              <ProPasswordSecurityRadar userName={effectiveUserName} />
            ) : (
              renderLockedGate('Email va Parol Xavfsizlik Radari')
            )
          )}

          {/* 18. VEXORA RASMIY QR HIMOYA YORLIG'I */}
          {activeTool === 'qr-badge' && <VexoraQrBadgeSection />}

          {/* 19. 1-5 SONIYALIK TEZKOR FAOLLASHTIRISH VA PRO KOD */}
          {activeTool === 'activate' && (
            <div ref={activatePanelRef} className="scroll-mt-24 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D97706] dark:text-amber-400">
                  <Crown className="w-4 h-4" />
                  Avtomatik 1–5 Soniyalik Tezkor Faollashtirish
                </div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Vexora PRO — <span className="font-mono tabular-nums text-[#D97706] dark:text-amber-400">{proPrice.toLocaleString('uz-UZ')} so‘m</span> / oy
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  To‘lovni amalga oshirgandan so‘ng chek skrinshotini shu yerga yuklang. AI chekni 1–5 soniya ichida tekshirib sizga 1 oylik PRO kodi beradi va Vexora PRO rejimini darhol yoqadi.
                </p>

                {cardNumber && cardNumber.trim() ? (
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Qabul qiluvchi karta ({cardHolder})</p>
                      <p className="mt-1 text-lg font-bold font-mono tracking-wider text-slate-900 dark:text-white">{cardNumber}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(cardNumber.replace(/\s+/g, ''));
                        setCopiedCard(true);
                        setTimeout(() => setCopiedCard(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-blue-900 dark:hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedCard ? 'Nusxalandi' : 'Karta nusxalash'}
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-[#0B1120] border border-amber-300 dark:border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-sm font-medium text-amber-950 dark:text-amber-100">
                      Karta raqami tez orada qo&apos;shiladi (Admin: <span className="font-mono text-[#D97706] dark:text-amber-400">@vexora_rasmiy_bot</span>)
                    </p>
                    <a
                      href="https://t.me/vexora_rasmiy_bot"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D97706] hover:bg-amber-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                    >
                      Botga yozish
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {/* PRO / VIP Code Activation Form */}
                <div className="p-5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#D97706] dark:text-amber-400">
                    <KeyRound className="w-4 h-4" />
                    PRO yoki VIP kod orqali kirish
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sizda maxsus PRO kodi yoki VIP kirish kodi bo‘lsa, to‘lovsiz darhol faollashtiring:
                  </p>
                  <form onSubmit={handleRedeemProCode} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={proCodeInput}
                      onChange={(e) => setProCodeInput(e.target.value)}
                      placeholder="PRO yoki VIP kodni kiriting"
                      className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 text-sm font-mono uppercase text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:normal-case focus:border-[#1E3A8A] dark:focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={proCodeLoading || !proCodeInput.trim()}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#D97706] hover:bg-blue-900 dark:hover:bg-amber-500 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {proCodeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                      {proCodeLoading ? 'Tekshirilmoqda...' : 'Kodni faollashtirish'}
                    </button>
                  </form>

                  {proCodeError && (
                    <p className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg p-2.5">{proCodeError}</p>
                  )}

                  {proCodeSuccess && (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-600/50 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{proCodeSuccess}</span>
                    </div>
                  )}
                </div>

                <div className="pt-1">
                  <a
                    href="https://t.me/vexora_rasmiy_bot"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#D97706] dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 underline underline-offset-4"
                  >
                    Yoki @vexora_rasmiy_bot orqali chek yuborish
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-4">
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">To‘lov chekini yuklash (Click / Payme / Uzum)</span>
                <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 bg-blue-50/40 dark:bg-[#0F172A]/60 p-8 text-center transition-colors cursor-pointer">
                  {receiptLoading ? (
                    <>
                      <Loader2 className="w-8 h-8 text-amber-600 dark:text-amber-400 animate-spin" />
                      <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">Chek tekshirilmoqda (1–5 soniya)...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-amber-600 dark:text-amber-400" />
                      <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">Chek rasmini tanlang</span>
                      <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">JPG, PNG yoki WebP skrinshot</span>
                    </>
                  )}
                  <input type="file" accept="image/*" onChange={handleReceiptUpload} disabled={receiptLoading} className="hidden" />
                </label>

                {receiptError && (
                  <p className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl p-3">{receiptError}</p>
                )}

                {receiptResult && (
                  <div
                    className={`p-4 rounded-xl border text-sm space-y-3 ${
                      receiptResult.ok
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-600/50 text-emerald-900 dark:text-emerald-200'
                        : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-700/50 text-red-900 dark:text-red-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                      <p>{receiptResult.message}</p>
                    </div>

                    {receiptResult.ok && receiptResult.issuedProCode && (
                      <div className="p-3 rounded-lg bg-white dark:bg-[#0F172A]/90 border border-emerald-300 dark:border-emerald-500/40 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">1 oylik PRO kodingiz:</p>
                          <p className="font-mono text-sm font-bold text-[#D97706] dark:text-amber-400 tracking-wider">{receiptResult.issuedProCode}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (receiptResult.issuedProCode) {
                              navigator.clipboard.writeText(receiptResult.issuedProCode);
                              setCopiedProCode(true);
                              setTimeout(() => setCopiedProCode(false), 2000);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-slate-800 hover:bg-blue-900 dark:hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copiedProCode ? 'Nusxalandi' : 'Nusxalash'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
