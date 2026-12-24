export interface StoreLawItem {
  id: string;
  title: string;
  date: string;
  article: string;
  summary: string;
}

export interface RegionalCourt {
  id: string;
  region: string;
  name: string;
  address: string;
  phone: string;
}

export interface AiAdItem {
  id: string;
  title: string;
  subtitle: string;
  videoUrl: string;
  ctaText: string;
  ctaHref: string;
}

export interface StoreCodeItem {
  id: string;
  title: string;
  article: string;
  description: string;
}

export interface StoreConfig {
  source: 'supabase' | 'default';
  updatedAt: string;
  bhmAmount: number;
  mixAmount: number;
  proPrice: number;
  cardNumber: string;
  cardHolder: string;
  urgentBanner: string;
  holidayOverride: string;
  codes: StoreCodeItem[];
  newLaws: StoreLawItem[];
  regionalCourts: RegionalCourt[];
  aiAdIntervalMinutes: number;
  aiAds: AiAdItem[];
  bannedEmails: string[];
  familyGrantedEmails: string[];
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  email: string;
}

export interface YhqAnalysisResponse {
  canAppeal: boolean;
  appealChance: 'yuqori' | 'o‘rta' | 'past';
  verdictTitle: string;
  mjtkArticles: string[];
  analysis: string;
  evidenceChecklist: string[];
  complaintDraft: string;
}

export interface UserAccount {
  name: string;
  email: string;
  birthday: string; // YYYY-MM-DD
  authMethod: 'google' | 'github' | 'apple' | 'telegram' | 'email' | 'guest';
  proExpiresAt: string | null; // ISO date string
  proActivatedVia: 'receipt' | 'bot' | 'birthday' | 'code' | null;
  lastProCode?: string;
}

export interface DeadlineItem {
  id: string;
  title: string;
  category: 'jarima' | 'ijara' | 'sugurta' | 'sud' | 'boshqa';
  dueDate: string; // YYYY-MM-DD
  note?: string;
}

export interface SosContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
}

export interface VaultItemMeta {
  id: string;
  title: string;
  category: 'pasport' | 'shartnoma' | 'ypx' | 'diktofon' | 'ariza';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  textNote?: string;
}

export interface AiAdviceResponse {
  summary: string;
  legalProof: {
    codeName: string;
    article: string;
    explanation: string;
  };
  dialogueScript: {
    opponentLabel: string;
    whatToSay: string;
    nextSteps: string[];
  };
  suggestedDocumentType: string;
}

export interface ContractSentenceAnalysis {
  sentence: string;
  status: 'safe' | 'warning' | 'danger';
  explanation: string;
  lawArticle: string;
}

export interface ContractAnalysisResponse {
  overallRisk: 'low' | 'medium' | 'high';
  summary: string;
  sentences: ContractSentenceAnalysis[];
}

export interface HolidayInfo {
  id: string;
  name: string;
  greeting: string;
  subtitle: string;
  accentClass: string;
  ribbonBgClass: string;
}

export type LegalMapCategory = 'sud' | 'kadastr' | 'dxm' | 'notarius' | 'ypx';

export interface LegalMapPoint {
  id: string;
  name: string;
  category: LegalMapCategory;
  region: string;
  district: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  workHours: string;
  lunchHours: string;
  requiredDocs: string[];
}

export interface CourtSimQuestion {
  index: number;
  speaker: 'Sudya' | 'Qarshi tomon advokati';
  question: string;
  hint: string;
}

export interface CourtSimEvaluation {
  score: number;
  feedback: string;
  betterAnswer: string;
}

export interface ScamCheckResult {
  riskLevel: 'yuqori' | 'o‘rta' | 'past';
  verdictTitle: string;
  summary: string;
  redFlags: string[];
  legalBasis: string;
  officialCheckSteps: Array<{ portal: string; url: string; instruction: string }>;
}

export interface AnnulmentResult {
  canCancel: boolean;
  likelihood: 'yuqori' | 'o‘rta' | 'past';
  verdictTitle: string;
  proceduralErrors: string[];
  legalArticles: string[];
  complaintLetter: string;
}

export interface CyberShieldResult {
  riskPercent: number;
  riskLevel: 'xavfsiz' | 'shubhali' | 'yuqori_xavf' | 'kritik';
  scamCategory: string;
  verdictTitle: string;
  legalConclusion: string;
  jkArticles: string[];
  detectedIndicators: string[];
  immediateActions: string[];
  cyber102Steps: string[];
}

export interface LawRadarAnswer {
  headline: string;
  whatChanged: string;
  whoIsAffected: string;
  whatToDo: string[];
  legalArticles: string[];
}

export interface MigrationShieldResult {
  urgencyLevel: 'yuqori' | 'o‘rta' | 'shoshilinch';
  verdictTitle: string;
  legalBasis: string;
  rescuePlan: string[];
  evidenceToCollect: string[];
  embassyLetter: string;
}

export interface UtilityShieldResult {
  actualUsage: number;
  unitLabel: string;
  hasOvercharge: boolean;
  overchargeVerdict: string;
  estimatedFairAmountUzs: number | null;
  unfoundedDebtUzs: number | null;
  legalBasis: string;
  inspectionSteps: string[];
  demandLetter: string;
}

export interface FileForensicReport {
  fileName: string;
  extension: string;
  sizeBytes: number;
  sha256: string;
  magicSignature: string;
  isSpoofedExtension: boolean;
  riskSignals: string[];
  archiveEntries: string[];
  permissionsDetected: string[];
  extractedUrls: string[];
  scriptSnippet: string;
  isImage: boolean;
  isArchive: boolean;
}

export interface CyberDetectiveResult {
  trustScore: number;
  riskLevel: 'xavfsiz' | 'shubhali' | 'yuqori_xavf' | 'kritik';
  targetType: string;
  verdictTitle: string;
  identityAnalysis: string;
  scamPatterns: string[];
  legalGuidance: string;
  recommendedActions: string[];
}

export interface FakeReceiptResult {
  authenticityVerdict: 'haqiqiyga_o‘xshaydi' | 'shubhali' | 'soxta_ehtimoli_yuqori';
  fakeProbabilityPercent: number;
  providerDetected: string;
  verdictTitle: string;
  visualAnomalies: string[];
  verifiedElements: string[];
  legalWarning: string;
  nextSteps: string[];
}

export interface DeepfakeResult {
  fakeProbabilityPercent: number;
  verdict: 'tabiiy_kadr' | 'shubhali_tahrir' | 'deepfake_ehtimoli_yuqori';
  verdictTitle: string;
  facialAndLightingFindings: string[];
  metadataAndArtifactNotes: string[];
  legalProtection: string;
  recommendedActions: string[];
}

export interface ShopTrustResult {
  trustRatingPercent: number;
  verdict: 'ishonchli' | 'ehtiyotkorlik_zarur' | 'xavfli_oldindan_tolamang';
  verdictTitle: string;
  positiveSignals: string[];
  redFlags: string[];
  prepaymentAdvice: string;
  legalBasis: string;
}

export interface LocalPasswordAudit {
  length: number;
  entropyBits: number;
  strengthLabel: 'juda_zaif' | 'zaif' | 'o‘rta' | 'kuchli' | 'buzilmas';
  scorePercent: number;
  offlineCrackTime: string;
  onlineCrackTime: string;
  weaknesses: string[];
  improvements: string[];
}

export interface PasswordIncidentResult {
  urgencyLevel: 'shoshilinch' | 'yuqori' | 'profilaktik';
  verdictTitle: string;
  jkArticles: string[];
  containmentSteps: string[];
  officialReportGuide: string;
  preventionTips: string[];
}

export type InspectionHistoryKind = 'kiber' | 'maslahat' | 'shartnoma' | 'yhq';

export type InspectionHistoryItem =
  | {
      id: string;
      kind: 'kiber';
      title: string;
      targetLabel: string;
      summary: string;
      riskPercent: number;
      riskLevel: CyberShieldResult['riskLevel'];
      createdAt: string;
      payload: CyberShieldResult;
    }
  | {
      id: string;
      kind: 'maslahat';
      title: string;
      targetLabel: string;
      summary: string;
      createdAt: string;
      payload: AiAdviceResponse;
    }
  | {
      id: string;
      kind: 'shartnoma';
      title: string;
      targetLabel: string;
      summary: string;
      overallRisk: ContractAnalysisResponse['overallRisk'];
      createdAt: string;
      payload: ContractAnalysisResponse;
    }
  | {
      id: string;
      kind: 'yhq';
      title: string;
      targetLabel: string;
      summary: string;
      appealChance: YhqAnalysisResponse['appealChance'];
      createdAt: string;
      payload: YhqAnalysisResponse;
    };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewInspectionHistoryItem = DistributiveOmit<InspectionHistoryItem, 'id' | 'createdAt'>;

export type CyberBlacklistTargetType = 'telefon' | 'karta' | 'telegram' | 'havola';

export interface CyberBlacklistEntry {
  id: string;
  identifier: string;
  targetType: CyberBlacklistTargetType;
  description: string;
  evidence: string;
  reportsCount: number;
  createdAt: string;
  reporterLabel?: string;
}

export type PetitionAgencyId = 'iiv' | 'prokuratura' | 'sud' | 'mib' | 'soliq' | 'istemolchi';

export interface QuickPetitionResponse {
  agencyName: string;
  agencyAddress: string;
  topRightBlock: string;
  documentTitle: string;
  appliedArticles: string[];
  bodyText: string;
  signatureBlock: string;
}



