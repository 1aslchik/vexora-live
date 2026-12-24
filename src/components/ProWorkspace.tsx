import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Bot,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileX2,
  FolderOpen,
  Gavel,
  Globe2,
  KeyRound,
  Loader2,
  Lock,
  Mic,
  PhoneCall,
  Printer,
  QrCode,
  Receipt,
  SearchCheck,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Square,
  Trash2,
  Unlock,
  Upload,
  Users,
  Volume2,
  Zap,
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
import { VoiceDictationButton } from './VoiceDictationButton';
import { playExclusiveAudioUrl, speakUzbekText } from '../utils/uzbekTts';
import { reportAction } from '../utils/actionFeedback';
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
import { ProVipCard3D } from './ProVipCard3D';
import { VexoraPersonalCyberMonitor } from './VexoraPersonalCyberMonitor';
import { ProCaseMemoryVault } from './ProCaseMemoryVault';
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

const TELEGRAM_ADD_GROUP_URL = 'https://t.me/vexora_rasmiy_bot?startgroup=true';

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
    detail:
      'Pasport asl nusxasi, da’vo arizasi (2 nusxa), davlat boji kvitansiyasi, shartnoma va barcha dalillarni (chek, audio, yozishmalar) tartiblab papkaga soling.',
  },
  {
    step: '02. Sud zaliga kirish va nutq odobi',
    detail:
      'Sudya zalga kirganda o‘rningizdan turing. Murojaat qilganda faqat «Hurmatli sudya!» deb boshlang, qarshi tomonning gapini bo‘lmang.',
  },
  {
    step: '03. Dalillarni asoslash va kodeksga tayanish',
    detail:
      'Hissiyotga berilmay, aniq sana, summa va moddalarni ayting. «Men O‘zbekiston Fuqarolik kodeksining ...-moddasiga asosan talab qilaman» iborasini qo‘llang.',
  },
  {
    step: '04. Qaror va apellyatsiya muddati',
    detail:
      'Sud qaroridan norozi bo‘lsangiz, qaror topshirilgan kundan boshlab qonunda belgilangan muddatda (fuqarolik ishlarida 1 oy, ma’muriy ishda 10–20 kun) apellyatsiya shikoyati bering.',
  },
];

type ProToolId =
  | 'voice'
  | 'vault'
  | 'docs'
  | 'pretenziya'
  | 'family'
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
  | 'memory'
  | 'activate';

const PRO_TOOL_TABS: Array<{
  id: ProToolId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'voice', label: '1. Ovozli Sudya', icon: PhoneCall },
  { id: 'vault', label: '2. Yuridik Seyf (PIN)', icon: Lock },
  { id: 'docs', label: '4. 15 Hujjat & Sud Rejasi', icon: FileText },
  { id: 'pretenziya', label: '5. Pretenziya Xati', icon: AlertOctagon },
  { id: 'family', label: '6. Oila Himoyasi', icon: Users },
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
  { id: 'memory', label: 'AI Yurist Xotirasi', icon: FolderOpen },
  { id: 'activate', label: '19. Tezkor Faollashtirish', icon: Crown },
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
  const [activeTool, setActiveTool] = useState<ProToolId>(
    openActivateSignal > 0 ? 'activate' : 'voice'
  );

  // Receipt & PRO Code Activation state
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [receiptResult, setReceiptResult] = useState<{
    ok: boolean;
    message: string;
    issuedProCode?: string;
  } | null>(null);
  const [copiedCard, setCopiedCard] = useState(false);
  const [copiedProCode, setCopiedProCode] = useState(false);
  const [copiedShareCode, setCopiedShareCode] = useState(false);
  const [proCodeInput, setProCodeInput] = useState('');
  const [proCodeLoading, setProCodeLoading] = useState(false);
  const [proCodeError, setProCodeError] = useState('');
  const [proCodeSuccess, setProCodeSuccess] = useState('');

  // 1. Voice Judge state
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [voiceInputText, setVoiceInputText] = useState('');
  const [voiceMessages, setVoiceMessages] = useState<
    Array<{ role: 'user' | 'judge'; text: string; audioUrl?: string }>
  >([
    {
      role: 'judge',
      text: 'Assalomu alaykum! Men Vexora Ovozli Sudya maslahatchisiman. Muammongizni mikrofon orqali gapirib bering, men sizga sof o‘zbek tilida ovozli tushuntirib beraman.',
    },
  ]);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<BlobPart[]>([]);

  // 2. Vault PIN & Files state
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

  // 4. 15 Document Constructor state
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

  // 5. Pretenziya (Official Warning Letter) state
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

  // 6. Family Protection (1 Code — 3 Devices: owner + 2 family members)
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

  // --- Receipt Verification ---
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
            message:
              data.reason ||
              'Yuklangan rasm haqiqiy to‘lov chekiga o‘xshamadi. Iltimos, aniq chek skrinshotini yuklang.',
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

  // --- PRO / VIP Code Activation ---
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
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        if (err.code === 'ALREADY_USED') {
          markCodeUsedLocally(normalized);
        }
        setProCodeError(err.message);
        return;
      }

      if (normalized !== 'ASLIDDIN-VIP-2026' && isCodeUsedLocally(normalized)) {
        setProCodeError(
          '❌ Bu kod allaqachon boshqa foydalanuvchi tomonidan ishlatilgan (bir martalik kod)!'
        );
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
        const label =
          normalized === 'ASLIDDIN-VIP-2026' ? 'Loyiha egasi VIP (Bepul)' : 'Vexora PRO kodi';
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

  // --- 1. Voice Judge Handlers ---
  const sendVoiceTurn = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    transcriptText?: string;
  }) => {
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
      if (data.replyText) {
        void speakUzbekText(data.replyText, `voice-judge-${Date.now()}`);
      } else if (audioUrl) {
        void playExclusiveAudioUrl(audioUrl, `voice-judge-${Date.now()}`);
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
      const recorder = new MediaRecorder(
        stream,
        MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined
      );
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
          void sendVoiceTurn({ audioBase64: base64, mimeType: blob.type || 'audio/webm' });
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

  // --- 2. Vault PIN Handlers ---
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
      setPinError('Eski maxfiy kod noto‘g‘ri!');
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
    reportAction('Hujjat seyfdan o‘chirildi', { type: 'info' });
  };

  // --- 4. PRO 15 Docs Constructor ---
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

  // --- 5. PRO Pretenziya Generator ---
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

  // --- 6. Oilaviy PRO Himoya (1 ta Kod — 3 ta Qurilma) ---
  const handleAddFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = famEmail.trim().toLowerCase();
    if (!famName.trim() || !cleanEmail || familyMembers.length >= 2) return;
    if (familyMembers.some((m) => m.email.toLowerCase() === cleanEmail)) {
      setFamMsg('Bu qurilma / email allaqachon oilaviy himoyaga ulangan.');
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
    setFamMsg(`${cleanEmail} oilaviy VIP himoya va 3 ta qurilma rejimiga ulandi!`);
    reportAction('Oilaviy qurilma himoyaga ulandi');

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
      <h4 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
        {featureTitle} — Vexora PRO funksiyasi
      </h4>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Ushbu eksklyuziv huquqiy va kiber-himoya vositasi Vexora PRO obunachilar uchun ochiq. To‘lov chekini yuklab 1–5 soniya ichida PRO kod oling yoki maxsus VEXORA / VIP kodingizni kiriting.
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
    <section
      id="pro"
      className="pt-24 pb-16 scroll-mt-24 border-t border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-[#0B1120]/45 text-slate-900 dark:text-slate-100"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Hero + 3D VIP Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">
                04. Vexora PRO · VIP Paket
              </p>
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
              Ovozli Sudya, PIN-kodli Yuridik Seyf, 15 Hujjat &amp; Sud Rejasi, Pretenziya, Oila Himoyasi (3 qurilma), Sud Simulyatori, Kiber-Detektiv, Soxta Chek &amp; Deepfake Fosh Qiluvchi, Parol Radari, QR Yorliq hamda AI Yurist Xotirasi.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setActiveTool('activate')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <Crown className="w-4 h-4" />
                {proStatus.active
                  ? 'VIP Obuna Holati'
                  : `PRO Faollashtirish (${proPrice.toLocaleString('uz-UZ')} so‘m)`}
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

        {/* Vexora Shaxsiy Kiber-Monitor */}
        <VexoraPersonalCyberMonitor compact />

        {/* Restored PRO Tool Selector Bar (WITHOUT 3. 24/7 SOS & Skript and 7. Xarita & GPS Navigator) */}
        <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md">
          {PRO_TOOL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTool === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTool(tab.id)}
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

        {/* Active PRO Tool Panel */}
        <div>
          {/* 1. OVOZLI SUDYA */}
          {activeTool === 'voice' &&
            (proStatus.active ? (
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl shadow-md bg-[#0F172A] dark:bg-[#D97706] text-white flex items-center justify-center">
                      <PhoneCall className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        Ovozli Sudya — Jonli Huquqiy Suhbat
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Mikrofon tugmasini bosib o‘zbek tilida gapiring — Sudya tiniq ovozda javob beradi
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {voiceMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl text-sm leading-relaxed ${
                        m.role === 'judge'
                          ? 'bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 mr-6'
                          : 'bg-[#0F172A] dark:bg-[#D97706] text-white ml-10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">
                          {m.role === 'judge' ? 'Vexora Ovozli Sudya' : 'Siz'}
                        </span>
                        {m.role === 'judge' && (
                          <div className="flex items-center gap-2">
                            {m.audioUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  void playExclusiveAudioUrl(m.audioUrl!, `voice-replay-${idx}`)
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] dark:text-amber-400 hover:underline cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                                Audio
                              </button>
                            )}
                            <SpeakButton compact text={m.text} speechId={`judge-msg-${idx}`} />
                          </div>
                        )}
                      </div>
                      <p>{m.text}</p>
                    </div>
                  ))}
                  {voiceProcessing && (
                    <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/40 text-xs font-semibold text-[#D97706] dark:text-amber-300">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sudya javob tayyorlamoqda...
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={voiceRecording ? stopVoiceCallRecording : startVoiceCallRecording}
                    disabled={voiceProcessing}
                    className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                      voiceRecording
                        ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                        : 'bg-[#D97706] hover:bg-amber-600 text-white'
                    }`}
                  >
                    {voiceRecording ? (
                      <>
                        <Square className="w-4 h-4" />
                        To‘xtatish va yuborish
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        Mikrofon orqali gapirish
                      </>
                    )}
                  </button>

                  <VoiceDictationButton
                    onTranscript={(spoken) =>
                      setVoiceInputText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                    }
                  />

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!voiceInputText.trim() || voiceProcessing) return;
                      const txt = voiceInputText.trim();
                      setVoiceInputText('');
                      void sendVoiceTurn({ transcriptText: txt });
                    }}
                    className="flex-1 min-w-[220px] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={voiceInputText}
                      onChange={(e) => setVoiceInputText(e.target.value)}
                      placeholder="Yoki savolingizni shu yerga yozing..."
                      className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={voiceProcessing || !voiceInputText.trim()}
                      className="inline-flex items-center justify-center p-2.5 rounded-xl bg-[#0F172A] dark:bg-[#D97706] text-white disabled:opacity-50 cursor-pointer"
                      aria-label="Yuborish"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                {voiceError && (
                  <p className="text-xs text-red-700 dark:text-red-400">{voiceError}</p>
                )}
              </div>
            ) : (
              renderLockedGate('1. Ovozli Sudya')
            ))}

          {/* 2. YURIDIK SEYF (PIN) */}
          {activeTool === 'vault' &&
            (proStatus.active ? (
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#0F172A] dark:bg-[#D97706] text-white flex items-center justify-center">
                      {vaultUnlocked ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        PIN-kodli Shaxsiy Yuridik Seyf
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Pasport, shartnoma va dalil yozuvlaringiz SHA-256 PIN bilan himoyalanib faqat qurilmangizda saqlanadi
                      </p>
                    </div>
                  </div>
                  {vaultUnlocked && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setChangingPin((v) => !v)}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        PIN o‘zgartirish
                      </button>
                      <button
                        type="button"
                        onClick={() => setVaultUnlocked(false)}
                        className="px-3 py-1.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        Qulflash
                      </button>
                    </div>
                  )}
                </div>

                {!pinHash ? (
                  <form onSubmit={handleCreatePin} className="max-w-sm space-y-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Seyf uchun yangi PIN kod yarating (kamida 4 raqam)
                    </p>
                    <input
                      type="password"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Yangi PIN kod"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono"
                    />
                    <input
                      type="password"
                      value={pinConfirm}
                      onChange={(e) => setPinConfirm(e.target.value)}
                      placeholder="PIN kodni tasdiqlang"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono"
                    />
                    {pinError && <p className="text-xs text-red-600 dark:text-red-400">{pinError}</p>}
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold cursor-pointer"
                    >
                      Seyfni yaratish va ochish
                    </button>
                  </form>
                ) : !vaultUnlocked ? (
                  <form onSubmit={handleUnlockVault} className="max-w-sm space-y-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Seyfni ochish uchun PIN kodni kiriting
                    </p>
                    <input
                      type="password"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="PIN kod"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono"
                    />
                    {pinError && <p className="text-xs text-red-600 dark:text-red-400">{pinError}</p>}
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold cursor-pointer"
                    >
                      Seyfni ochish
                    </button>
                  </form>
                ) : (
                  <div className="space-y-5">
                    {changingPin && (
                      <form
                        onSubmit={handleChangePin}
                        className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3"
                      >
                        <input
                          type="password"
                          required
                          value={oldPinInput}
                          onChange={(e) => setOldPinInput(e.target.value)}
                          placeholder="Eski PIN"
                          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-sm font-mono"
                        />
                        <input
                          type="password"
                          required
                          value={newPinInput}
                          onChange={(e) => setNewPinInput(e.target.value)}
                          placeholder="Yangi PIN"
                          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-sm font-mono"
                        />
                        <input
                          type="password"
                          required
                          value={newPinConfirm}
                          onChange={(e) => setNewPinConfirm(e.target.value)}
                          placeholder="Tasdiqlang"
                          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-sm font-mono"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-[#D97706] text-white text-xs font-semibold px-4 py-2 cursor-pointer"
                        >
                          Yangilash
                        </button>
                        {pinError && (
                          <p className="sm:col-span-4 text-xs text-red-600 dark:text-red-400">
                            {pinError}
                          </p>
                        )}
                      </form>
                    )}

                    <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <input
                        type="text"
                        value={vaultTitle}
                        onChange={(e) => setVaultTitle(e.target.value)}
                        placeholder="Hujjat nomi"
                        className="sm:col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-sm"
                      />
                      <select
                        value={vaultCat}
                        onChange={(e) => setVaultCat(e.target.value as VaultItemMeta['category'])}
                        className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-sm"
                      >
                        <option value="pasport">Pasport / ID</option>
                        <option value="shartnoma">Shartnoma</option>
                        <option value="ypx">YPX / Dalil</option>
                        <option value="diktofon">Diktofon yozuvi</option>
                        <option value="ariza">Ariza</option>
                      </select>
                      <label className="sm:col-span-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold px-4 py-2.5 cursor-pointer">
                        {vaultUploadBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        Fayl yuklash
                        <input
                          type="file"
                          onChange={handleVaultFileUpload}
                          disabled={vaultUploadBusy}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {vaultItems.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Hozircha seyfda saqlangan fayllar yo‘q.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {vaultItems.map((item) => (
                          <div
                            key={item.id}
                            className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {item.title}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                                {item.category} · {(item.sizeBytes / 1024).toFixed(1)} KB ·{' '}
                                {new Date(item.createdAt).toLocaleDateString('uz-UZ')}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleVaultDownload(item)}
                                className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                                aria-label="Yuklab olish"
                              >
                                <Download className="w-4 h-4 text-[#D97706]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleVaultDelete(item.id)}
                                className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                                aria-label="O‘chirish"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              renderLockedGate('2. Yuridik Seyf (PIN)')
            ))}

          {/* 4. 15 HUJJAT & SUD REJASI */}
          {activeTool === 'docs' &&
            (proStatus.active ? (
              <div className="space-y-6">
                <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      15 ta Rasmiy Hujjat Konstruktori
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Shablonni tanlab ma’lumotlarni kiriting — Word (.doc) va PDF formatida yuklab oling.
                    </p>
                  </div>

                  <form onSubmit={handleGenerateProDoc} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="sm:col-span-2 lg:col-span-2">
                      <label className="block text-xs font-semibold mb-1">Hujjat shabloni</label>
                      <select
                        value={docTemplate}
                        onChange={(e) => setDocTemplate(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                      >
                        {PRO_DOC_TEMPLATES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Hududiy sud</label>
                      <select
                        value={docCourtId}
                        onChange={(e) => setDocCourtId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                      >
                        {regionalCourts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.region} — {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={docFullName}
                      onChange={(e) => setDocFullName(e.target.value)}
                      placeholder="F.I.Sh."
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      value={docPassport}
                      onChange={(e) => setDocPassport(e.target.value)}
                      placeholder="Pasport seriyasi / JShShIR"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      value={docPhone}
                      onChange={(e) => setDocPhone(e.target.value)}
                      placeholder="Telefon (+998...)"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      value={docAddress}
                      onChange={(e) => setDocAddress(e.target.value)}
                      placeholder="Yashash manzili"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      value={docOpponent}
                      onChange={(e) => setDocOpponent(e.target.value)}
                      placeholder="Javobgar / Ikkinchi tomon"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="text"
                      value={docAmount}
                      onChange={(e) => setDocAmount(e.target.value)}
                      placeholder="Summa (so‘mda)"
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                    />
                    <textarea
                      rows={3}
                      value={docDetails}
                      onChange={(e) => setDocDetails(e.target.value)}
                      placeholder="Vaziyat tafsilotlarini qisqacha yozing..."
                      className="sm:col-span-2 lg:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                    />
                    <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                      <button
                        type="submit"
                        disabled={docLoading}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {docLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <FileText className="w-4 h-4" />
                        )}
                        {docLoading ? 'Hujjat tuzilmoqda...' : 'Hujjatni yaratish'}
                      </button>
                    </div>
                  </form>

                  {docError && <p className="text-xs text-red-600 dark:text-red-400">{docError}</p>}

                  {generatedDoc && (
                    <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <span className="font-bold text-sm">{docTemplate}</span>
                        <div className="flex flex-wrap gap-2">
                          <SpeakButton compact text={generatedDoc} />
                          <button
                            type="button"
                            onClick={() => downloadAsWordDoc(docTemplate, generatedDoc)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D97706] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Word (.doc)
                          </button>
                          <button
                            type="button"
                            onClick={() => printAsPdf(docTemplate, generatedDoc)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            PDF
                          </button>
                        </div>
                      </div>
                      <pre className="whitespace-pre-wrap font-serif text-sm leading-relaxed">
                        {generatedDoc}
                      </pre>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {COURT_PREP_STEPS.map((s) => (
                    <div
                      key={s.step}
                      className="rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-4"
                    >
                      <p className="text-xs font-mono font-bold text-[#D97706] dark:text-amber-400">
                        {s.step}
                      </p>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {s.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              renderLockedGate('4. 15 Hujjat & Sud Rejasi')
            ))}

          {/* 5. PRETENZIYA XATI */}
          {activeTool === 'pretenziya' &&
            (proStatus.active ? (
              <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    Rasmiy Ogohlantirish Xati (Pretenziya) Generatori
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Sudgacha nizoni hal qilish uchun qarshi tomonga qonuniy pretenziya tayyorlang.
                  </p>
                </div>

                <form
                  onSubmit={handleGeneratePretenziya}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  <select
                    value={pretRecipientType}
                    onChange={(e) => setPretRecipientType(e.target.value)}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                  >
                    <option>Qarzdor jismoniy shaxsga</option>
                    <option>Do‘kon / Tadbirkorga</option>
                    <option>Ish beruvchi tashkilotga</option>
                    <option>Bank / Sug‘urta kompaniyasiga</option>
                  </select>
                  <input
                    type="text"
                    value={pretSenderName}
                    onChange={(e) => setPretSenderName(e.target.value)}
                    placeholder="Yuboruvchi (F.I.Sh.)"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={pretSenderPhone}
                    onChange={(e) => setPretSenderPhone(e.target.value)}
                    placeholder="Telefoningiz"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={pretRecipientName}
                    onChange={(e) => setPretRecipientName(e.target.value)}
                    placeholder="Qabul qiluvchi nomi"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={pretAmount}
                    onChange={(e) => setPretAmount(e.target.value)}
                    placeholder="Talab summasi"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={pretDeadlineDays}
                    onChange={(e) => setPretDeadlineDays(e.target.value)}
                    placeholder="Ijro muddati (masalan: 7 bank kuni)"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                  />
                  <textarea
                    rows={3}
                    required
                    value={pretDetails}
                    onChange={(e) => setPretDetails(e.target.value)}
                    placeholder="Nizo va talab tafsilotlari..."
                    className="sm:col-span-2 lg:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm"
                  />
                  <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={pretLoading || !pretDetails.trim()}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F172A] dark:bg-[#D97706] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {pretLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <AlertOctagon className="w-4 h-4" />
                      )}
                      {pretLoading ? 'Pretenziya tuzilmoqda...' : 'Pretenziya xatini tuzish'}
                    </button>
                  </div>
                </form>

                {pretError && <p className="text-xs text-red-600 dark:text-red-400">{pretError}</p>}

                {pretResult && (
                  <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <span className="font-bold text-sm">Rasmiy Ogohlantirish Xati (Pretenziya)</span>
                      <div className="flex flex-wrap gap-2">
                        <SpeakButton compact text={pretResult} />
                        <button
                          type="button"
                          onClick={() => downloadAsWordDoc('Rasmiy_pretenziya', pretResult)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D97706] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Word (.doc)
                        </button>
                        <button
                          type="button"
                          onClick={() => printAsPdf('Rasmiy pretenziya', pretResult)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      </div>
                    </div>
                    <pre className="whitespace-pre-wrap font-serif text-sm leading-relaxed">
                      {pretResult}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              renderLockedGate('5. Pretenziya Xati')
            ))}

          {/* 6. OILA HIMOYASI (1 TA KOD — 3 TA QURILMA) */}
          {activeTool === 'family' &&
            (proStatus.active ? (
              <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
                      <Users className="w-4 h-4" />
                      1 ta Kod — 3 ta Qurilma
                    </div>
                    <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      Oilaviy PRO Himoya (1 ta Kod — 3 ta Qurilma)
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
                      O‘zingizdan tashqari yana 2 ta yaqin insoningiz (ota-ona yoki turmush o‘rtog‘i) qurilmasini VIP himoyaga ulang.
                    </p>
                  </div>
                  <span className="font-mono text-xs px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300/70 dark:border-amber-700/50 text-[#D97706] dark:text-amber-300 font-bold">
                    Ulangan: {1 + familyMembers.length} / 3 qurilma
                  </span>
                </div>

                {account?.lastProCode && (
                  <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700/50 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs">
                      <Smartphone className="w-4 h-4 text-[#D97706] shrink-0" />
                      <span>Oilaviy ulashish uchun VIP kodingiz:</span>
                      <span className="font-mono font-bold text-[#D97706] dark:text-amber-300 tracking-wider">
                        {account.lastProCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(account.lastProCode || '');
                        setCopiedShareCode(true);
                        reportAction('VIP kod nusxalandi', { speak: false });
                        window.setTimeout(() => setCopiedShareCode(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-[#D97706] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedShareCode ? 'Nusxalandi' : 'Kodni nusxalash'}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-amber-300 dark:border-amber-500/40">
                    <p className="text-[11px] font-mono font-bold text-[#D97706] dark:text-amber-400">
                      1-QURILMA · ASOSIY
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white truncate">
                      {account?.name || 'Asosiy PRO egasi'} (Siz)
                    </p>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {account?.email || 'Faol qurilma'}
                    </p>
                  </div>

                  {[0, 1].map((slotIdx) => {
                    const member = familyMembers[slotIdx];
                    if (member) {
                      return (
                        <div
                          key={member.id}
                          className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-emerald-300 dark:border-emerald-700/60 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {slotIdx + 2}-QURILMA · ULANGAN
                            </p>
                            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white truncate">
                              {member.name}
                            </p>
                            <p className="text-xs text-[#D97706] dark:text-amber-400 font-medium">
                              {member.relation}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {member.email}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteFamilyMember(member.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                            aria-label="O‘chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={`empty-${slotIdx}`}
                        className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC]/50 dark:bg-[#0B1120]/50 flex flex-col justify-center"
                      >
                        <p className="text-[11px] font-mono font-bold text-slate-400">
                          {slotIdx + 2}-QURILMA · BO‘SH
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Ota-ona yoki turmush o‘rtog‘ingizni quyidan ulang
                        </p>
                      </div>
                    );
                  })}
                </div>

                {familyMembers.length < 2 ? (
                  <form
                    onSubmit={handleAddFamilyMember}
                    className="bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3"
                  >
                    <input
                      type="text"
                      required
                      value={famName}
                      onChange={(e) => setFamName(e.target.value)}
                      placeholder="Yaqin insoningiz ismi"
                      className="sm:col-span-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2.5 text-sm"
                    />
                    <select
                      value={famRelation}
                      onChange={(e) => setFamRelation(e.target.value)}
                      className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3 py-2.5 text-sm"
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
                      placeholder="Email manzili"
                      className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-3.5 py-2.5 text-sm"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-2 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold px-4 py-2.5 cursor-pointer"
                    >
                      Ulash
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    Barcha 3 ta qurilma himoyalangan.
                  </p>
                )}

                {famMsg && <p className="text-xs text-emerald-700 dark:text-emerald-400">{famMsg}</p>}
              </div>
            ) : (
              renderLockedGate('6. Oila Himoyasi (1 ta Kod — 3 ta Qurilma)')
            ))}

          {/* 8. SUD SIMULYATORI */}
          {activeTool === 'court-sim' &&
            (proStatus.active ? (
              <ProCourtSimulator userName={effectiveUserName} />
            ) : (
              renderLockedGate('8. Sud Simulyatori')
            ))}

          {/* 9. FIRIBGARNI FOSH QILISH */}
          {activeTool === 'scam-check' &&
            (proStatus.active ? (
              <ProScamChecker userName={effectiveUserName} />
            ) : (
              renderLockedGate('9. Firibgarni Fosh Qilish')
            ))}

          {/* 10. JARIMA / QARZNI BEKOR QILISH */}
          {activeTool === 'annulment' &&
            (proStatus.active ? (
              <ProAnnulmentWizard regionalCourts={regionalCourts} userName={effectiveUserName} />
            ) : (
              renderLockedGate('10. Jarima / Qarzni Bekor Qilish')
            ))}

          {/* 11. MEHNAT MIGRATSIYASI */}
          {activeTool === 'migration' &&
            (proStatus.active ? (
              <ProMigrationShield userName={effectiveUserName} />
            ) : (
              renderLockedGate('11. Mehnat Migratsiyasi')
            ))}

          {/* 12. KOMMUNAL QARZ HIMOYASI */}
          {activeTool === 'utility' &&
            (proStatus.active ? (
              <ProUtilityShield userName={effectiveUserName} />
            ) : (
              renderLockedGate('12. Kommunal Qarz Himoyasi')
            ))}

          {/* 13. KIBER-DETEKTIV */}
          {activeTool === 'cyber-detective' &&
            (proStatus.active ? (
              <ProCyberDetective userName={effectiveUserName} />
            ) : (
              renderLockedGate('13. Kiber-Detektiv')
            ))}

          {/* 14. SOXTA CHEK FOSH QILUVCHI */}
          {activeTool === 'fake-receipt' &&
            (proStatus.active ? (
              <ProFakeReceiptDetector userName={effectiveUserName} />
            ) : (
              renderLockedGate('14. Soxta Chek Fosh Qiluvchi')
            ))}

          {/* 15. DEEPFAKE RADARI */}
          {activeTool === 'deepfake' &&
            (proStatus.active ? (
              <ProDeepfakeDetector userName={effectiveUserName} />
            ) : (
              renderLockedGate('15. Deepfake Radari')
            ))}

          {/* 16. DO'KON / KANAL REYTINGI */}
          {activeTool === 'shop-trust' &&
            (proStatus.active ? (
              <ProShopTrustChecker userName={effectiveUserName} />
            ) : (
              renderLockedGate('16. Do‘kon / Kanal Reytingi')
            ))}

          {/* 17. EMAIL & PAROL RADARI */}
          {activeTool === 'password-radar' &&
            (proStatus.active ? (
              <ProPasswordSecurityRadar userName={effectiveUserName} />
            ) : (
              renderLockedGate('17. Email & Parol Radari')
            ))}

          {/* 18. QR HIMOYA YORLIG'I */}
          {activeTool === 'qr-badge' && <VexoraQrBadgeSection />}

          {/* AI YURIST XOTIRASI */}
          {activeTool === 'memory' &&
            (proStatus.active ? (
              <ProCaseMemoryVault />
            ) : (
              renderLockedGate('Shaxsiy AI Yurist Xotirasi (Mening Ishlarim Tarixi)')
            ))}

          {/* 19. TEZKOR FAOLLASHTIRISH */}
          {activeTool === 'activate' && (
            <div
              ref={activatePanelRef}
              className="scroll-mt-24 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start"
            >
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D97706] dark:text-amber-400">
                  <Crown className="w-4 h-4" />
                  Avtomatik 1–5 Soniyalik Tezkor Faollashtirish
                </div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Vexora PRO —{' '}
                  <span className="font-mono tabular-nums text-[#D97706] dark:text-amber-400">
                    {proPrice.toLocaleString('uz-UZ')} so‘m
                  </span>{' '}
                  / oy
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  To‘lovni amalga oshirgandan so‘ng chek skrinshotini shu yerga yuklang. AI chekni 1–5 soniya ichida tekshirib sizga 1 oylik PRO kodi beradi va Vexora PRO rejimini darhol yoqadi.
                </p>

                {cardNumber && cardNumber.trim() ? (
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Qabul qiluvchi karta ({cardHolder})
                      </p>
                      <p className="mt-1 text-lg font-bold font-mono tracking-wider text-slate-900 dark:text-white">
                        {cardNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(cardNumber.replace(/\s+/g, ''));
                        setCopiedCard(true);
                        setTimeout(() => setCopiedCard(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-blue-900 text-xs font-semibold text-white cursor-pointer shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedCard ? 'Nusxalandi' : 'Karta nusxalash'}
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-[#0B1120] border border-amber-300 dark:border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-sm font-medium text-amber-950 dark:text-amber-100">
                      Karta raqami tez orada qo&apos;shiladi (Admin:{' '}
                      <span className="font-mono text-[#D97706] dark:text-amber-400">
                        @vexora_rasmiy_bot
                      </span>
                      )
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

                <div className="p-5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#D97706] dark:text-amber-400">
                    <KeyRound className="w-4 h-4" />
                    PRO yoki VIP kod orqali kirish
                  </div>
                  <form onSubmit={handleRedeemProCode} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={proCodeInput}
                      onChange={(e) => setProCodeInput(e.target.value)}
                      placeholder="PRO yoki VIP kodni kiriting"
                      className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 text-sm font-mono uppercase"
                    />
                    <button
                      type="submit"
                      disabled={proCodeLoading || !proCodeInput.trim()}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#D97706] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {proCodeLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <KeyRound className="w-4 h-4" />
                      )}
                      {proCodeLoading ? 'Tekshirilmoqda...' : 'Kodni faollashtirish'}
                    </button>
                  </form>

                  {proCodeError && (
                    <p className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg p-2.5">
                      {proCodeError}
                    </p>
                  )}

                  {proCodeSuccess && (
                    <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-600/50 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{proCodeSuccess}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-4">
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                  To‘lov chekini yuklash (Click / Payme / Uzum)
                </span>
                <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 bg-blue-50/40 dark:bg-[#0F172A]/60 p-8 text-center transition-colors cursor-pointer">
                  {receiptLoading ? (
                    <>
                      <Loader2 className="w-8 h-8 text-amber-600 dark:text-amber-400 animate-spin" />
                      <span className="mt-3 text-sm font-semibold">Chek tekshirilmoqda...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-amber-600 dark:text-amber-400" />
                      <span className="mt-3 text-sm font-semibold">Chek rasmini tanlang</span>
                      <span className="mt-1 text-xs text-slate-500">JPG, PNG yoki WebP skrinshot</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptUpload}
                    disabled={receiptLoading}
                    className="hidden"
                  />
                </label>

                {receiptError && (
                  <p className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl p-3">
                    {receiptError}
                  </p>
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
                          <p className="text-[11px] text-slate-500">1 oylik PRO kodingiz:</p>
                          <p className="font-mono text-sm font-bold text-[#D97706] tracking-wider">
                            {receiptResult.issuedProCode}
                          </p>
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-xs font-semibold text-white cursor-pointer shrink-0"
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

        {/* Telegram Guruh va Kanal Kiber-Qalqoni (@vexora_rasmiy_bot) */}
        <div className="rounded-2xl border border-sky-300/70 dark:border-sky-700/60 bg-gradient-to-br from-slate-950 via-[#0C192E] to-slate-900 text-white shadow-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
              <ShieldCheck className="w-4 h-4" />
              Vexora PRO · Telegram Himoya
            </div>
            <h3 className="mt-1 text-lg sm:text-xl font-bold text-white">
              🛡️ Telegram Guruh va Kanal Kiber-Qalqoni (@vexora_rasmiy_bot)
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-sky-100 leading-relaxed">
              Botni guruhga qo‘shgach, unga «Xabarlarni o‘chirish» (Administrator) huquqini bering — shunda zararli .apk, .exe, .ahk va fishing havolalarni 1 soniyada o‘chiradi
            </p>
          </div>
          {proStatus.active ? (
            <a
              href={TELEGRAM_ADD_GROUP_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-sm font-bold whitespace-nowrap shrink-0"
            >
              <Bot className="w-4 h-4" />
              Botni guruhga qo‘shish
              <ExternalLink className="w-4 h-4" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTool('activate')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-500 text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              PRO bilan faollashtirish
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
