import React, { useState } from 'react';
import { Calculator, BellPlus, Search, Check } from 'lucide-react';
import type { DeadlineItem } from '../types/qonun';
import { reportAction } from '../utils/actionFeedback';

interface CalculatorsSectionProps {
  bhmAmount: number;
  mixAmount: number;
  onAddDeadline: (item: Omit<DeadlineItem, 'id'>) => void;
}

interface FineEntry {
  id: string;
  article: string;
  title: string;
  multiplier: number;
  category: string;
}

const FINES_DATA: FineEntry[] = [
  { id: 'f1', article: 'MJtK 125-modda 1-qism', title: 'Xavfsizlik kamarini taqmaslik yoki texnik ko‘rikdan o‘tmaslik', multiplier: 0.5, category: 'YPX' },
  { id: 'f2', article: 'MJtK 128-3-modda 1-qism', title: 'Tezlikni 20 km/soatgacha oshirish', multiplier: 1, category: 'YPX' },
  { id: 'f3', article: 'MJtK 128-4-modda 1-qism', title: 'Svetoforning taqiqlovchi signaliga o‘tish', multiplier: 2, category: 'YPX' },
  { id: 'f4', article: 'MJtK 128-3-modda 2-qism', title: 'Tezlikni 20–40 km/soatgacha oshirish', multiplier: 5, category: 'YPX' },
  { id: 'f5', article: 'MJtK 128-1-modda', title: 'Haydash vaqtida telefondan foydalanish', multiplier: 3, category: 'YPX' },
  { id: 'f6', article: 'MJtK 135-modda 1-qism', title: 'Hujjatlarsiz transport boshqarish', multiplier: 1, category: 'YPX' },
  { id: 'f7', article: 'MJtK 128-3-modda 3-qism', title: 'Tezlikni 40 km/soatdan ortiq oshirish', multiplier: 9, category: 'YPX' },
  { id: 'f8', article: 'MJtK 126-modda 1-qism', title: 'Ruxsatsiz oyna qoraytirish (tonirovka)', multiplier: 25, category: 'YPX' },
  { id: 'f9', article: 'MJtK 49-modda 1-qism', title: 'Mehnat va mehnatni muhofaza qilish qonunchiligini buzish', multiplier: 5, category: 'Mehnat' },
  { id: 'f10', article: 'MJtK 178-modda', title: 'Iste’molchilar huquqlarini buzish (narx/kafolat)', multiplier: 3, category: 'Savdo' },
];

export const CalculatorsSection: React.FC<CalculatorsSectionProps> = ({ bhmAmount, mixAmount, onAddDeadline }) => {
  const [activeTab, setActiveTab] = useState<'fines' | 'alimony' | 'mix'>('fines');

  // Fines state
  const [fineQuery, setFineQuery] = useState('');
  const [customMultiplier, setCustomMultiplier] = useState('1');
  const [addedFineId, setAddedFineId] = useState<string | null>(null);

  // Alimony & Penya state
  const [calcMode, setCalcMode] = useState<'alimony' | 'penya'>('alimony');
  const [monthlySalary, setMonthlySalary] = useState('4500000');
  const [childrenCount, setChildrenCount] = useState(1);
  const [principalDebt, setPrincipalDebt] = useState('10000000');
  const [dailyRate, setDailyRate] = useState('0.4');
  const [overdueDays, setOverdueDays] = useState('30');

  // MIX Child allowance state
  const [familySize, setFamilySize] = useState(4);
  const [familyIncome, setFamilyIncome] = useState('2200000');
  const [childrenUnder3, setChildrenUnder3] = useState(1);
  const [children3To18, setChildren3To18] = useState(1);

  const filteredFines = FINES_DATA.filter(
    (f) =>
      f.title.toLowerCase().includes(fineQuery.toLowerCase()) ||
      f.article.toLowerCase().includes(fineQuery.toLowerCase()) ||
      f.category.toLowerCase().includes(fineQuery.toLowerCase())
  );

  const customMultVal = Math.max(0, Number(customMultiplier) || 0);
  const customFull = Math.round(customMultVal * bhmAmount);
  const customDiscount50 = Math.round(customFull * 0.5);
  const customDiscount30 = Math.round(customFull * 0.7);

  const handleTrackFineDeadline = (id: string, title: string, amount50: number) => {
    const due = new Date();
    due.setDate(due.getDate() + 14);
    const dueDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
    onAddDeadline({
      title: `Jarima 50% chegirma (${amount50.toLocaleString('uz-UZ')} so‘m)`,
      category: 'jarima',
      dueDate,
      note: title,
    });
    setAddedFineId(id);
    setTimeout(() => setAddedFineId(null), 2500);
  };

  // Alimony computation (Oila kodeksi 99-modda)
  const salaryNum = Math.max(0, Number(monthlySalary) || 0);
  const alimonyShare = childrenCount === 1 ? 0.25 : childrenCount === 2 ? 1 / 3 : 0.5;
  const alimonyMonthly = Math.round(salaryNum * alimonyShare);
  const alimonyMinFloor = Math.round(childrenCount * 305000);

  // Penya computation
  const debtNum = Math.max(0, Number(principalDebt) || 0);
  const rateNum = Math.max(0, Number(dailyRate) || 0);
  const daysNum = Math.max(0, Number(overdueDays) || 0);
  const rawPenya = Math.round(debtNum * (rateNum / 100) * daysNum);

  // MIX calculation
  const famMembers = Math.max(1, familySize);
  const totalFamIncome = Math.max(0, Number(familyIncome) || 0);
  const perCapita = Math.round(totalFamIncome / famMembers);
  const isEligibleMix = perCapita <= mixAmount && (childrenUnder3 > 0 || children3To18 > 0);
  const totalKids = childrenUnder3 + children3To18;
  let estimatedAllowance = 0;
  if (isEligibleMix && totalKids > 0) {
    if (childrenUnder3 > 0) {
      estimatedAllowance += 325000;
      const remainingOther = Math.max(0, totalKids - 1);
      if (remainingOther >= 1) estimatedAllowance += 150000;
      if (remainingOther >= 2) estimatedAllowance += (remainingOther - 1) * 100000;
    } else {
      estimatedAllowance += 250000;
      const remainingOther = Math.max(0, totalKids - 1);
      if (remainingOther >= 1) estimatedAllowance += 150000;
      if (remainingOther >= 2) estimatedAllowance += (remainingOther - 1) * 100000;
    }
  }

  return (
    <section id="kalkulyatorlar" className="pt-24 pb-12 scroll-mt-24 bg-white/40 dark:bg-[#0B1120]/45">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">03. Dinamik Hisoblagichlar</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Dinamik Jarimalar, Aliment va MIX Kalkulyatorlari
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300 text-base">
              Barcha hisob-kitoblar tashqi bazadagi joriy BHM (<span className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-amber-400">{bhmAmount.toLocaleString('uz-UZ')} so‘m</span>) va MIX (<span className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-amber-400">{mixAmount.toLocaleString('uz-UZ')} so‘m</span>) ko‘rsatkichlariga avtomatik bog‘langan.
            </p>
          </div>

          {/* Segmented control */}
          <div className="flex flex-wrap items-center gap-1 p-1.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl w-fit shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab('fines')}
              className={`px-3.5 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'fines'
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              Jarimalar (50% chegirma)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('alimony')}
              className={`px-3.5 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'alimony'
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              Aliment va Penya
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mix')}
              className={`px-3.5 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'mix'
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              Bolalar nafaqasi (MIX)
            </button>
          </div>
        </div>

        {/* TAB 1: FINES */}
        {activeTab === 'fines' && (
          <div className="mt-8 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
              <div>
                <label className="block text-sm font-semibold text-[#0F172A] dark:text-slate-200">Erkin BHM hisoblagich</label>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={customMultiplier}
                    onChange={(e) => setCustomMultiplier(e.target.value)}
                    className="w-32 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-base font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                  />
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-300">× BHM</span>
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Istalgan BHM koeffitsiyentini kiriting (masalan: 0.5, 3, 5, 25).</p>
                <button
                  type="button"
                  onClick={() =>
                    reportAction('Jarima hisoblandi', {
                      spokenText: `Jarima hisoblandi. 15 kunda 50 foiz chegirma bilan ${customDiscount50.toLocaleString('uz-UZ')} so‘m.`,
                    })
                  }
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  Hisoblash
                </button>
              </div>

              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-xs text-slate-500 dark:text-slate-400">To‘liq jarima (30 kundan keyin)</span>
                  <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                    {customFull.toLocaleString('uz-UZ')} so‘m
                  </p>
                </div>
                <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl p-4 shadow-sm">
                  <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">15 kunda (50% chegirma)</span>
                  <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-900 dark:text-emerald-200">
                    {customDiscount50.toLocaleString('uz-UZ')} so‘m
                  </p>
                </div>
                <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-4 shadow-sm">
                  <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">16–30 kunda (30% chegirma)</span>
                  <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-900 dark:text-amber-200">
                    {customDiscount30.toLocaleString('uz-UZ')} so‘m
                  </p>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md overflow-hidden bg-white dark:bg-[#0F172A]">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC] dark:bg-[#0F172A]">
                <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">Eng ko‘p uchraydigan jarimalar jadvali</span>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fineQuery}
                    onChange={(e) => setFineQuery(e.target.value)}
                    placeholder="Modda yoki qoidabuzarlik izlash..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] pl-9 pr-3 py-1.5 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-[#F8FAFC]/80 dark:bg-[#0B1120]">
                      <th className="py-3 px-4">Modda va tavsif</th>
                      <th className="py-3 px-4 text-right">BHM</th>
                      <th className="py-3 px-4 text-right">To‘liq summa</th>
                      <th className="py-3 px-4 text-right">15 kunda (-50%)</th>
                      <th className="py-3 px-4 text-right">Eslatgich</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {filteredFines.map((fine) => {
                      const full = Math.round(fine.multiplier * bhmAmount);
                      const half = Math.round(full * 0.5);
                      const isAdded = addedFineId === fine.id;

                      return (
                        <tr key={fine.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-[#0F172A] dark:text-white">{fine.title}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {fine.category} · {fine.article}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {fine.multiplier} BHM
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {full.toLocaleString('uz-UZ')} so‘m
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            {half.toLocaleString('uz-UZ')} so‘m
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleTrackFineDeadline(fine.id, fine.title, half)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#D97706] hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-medium text-[#0F172A] dark:text-slate-200 transition-colors cursor-pointer"
                            >
                              {isAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  Qo‘shildi
                                </>
                              ) : (
                                <>
                                  <BellPlus className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
                                  15 kunni eslatish
                                </>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ALIMONY & PENYA */}
        {activeTab === 'alimony' && (
          <div className="mt-8 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
            <div className="flex flex-wrap items-center gap-2 mb-6">
              <button
                type="button"
                onClick={() => setCalcMode('alimony')}
                className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                  calcMode === 'alimony'
                    ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                    : 'bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                Aliment kalkulyatori
              </button>
              <button
                type="button"
                onClick={() => setCalcMode('penya')}
                className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                  calcMode === 'penya'
                    ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                    : 'bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                Penya (kechikish) kalkulyatori
              </button>
            </div>

            {calcMode === 'alimony' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">To‘lovchining oylik daromadi (so‘m)</label>
                    <input
                      type="number"
                      min="0"
                      step="100000"
                      value={monthlySalary}
                      onChange={(e) => setMonthlySalary(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-base font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Voyaga yetmagan bolalar soni</label>
                    <div className="mt-2 flex gap-2">
                      {[1, 2, 3, 4].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => {
                            setChildrenCount(num);
                            const nextShare = num === 1 ? 0.25 : num === 2 ? 1 / 3 : 0.5;
                            const nextVal = Math.round(salaryNum * nextShare);
                            reportAction('Aliment hisoblandi', {
                              spokenText: `Aliment hisoblandi: oylik ${nextVal.toLocaleString('uz-UZ')} so‘m.`,
                            });
                          }}
                          className={`flex-1 py-2.5 rounded-xl text-sm font-semibold font-mono cursor-pointer transition-colors ${
                            childrenCount === num
                              ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                              : 'bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {num === 4 ? '4+' : num}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      reportAction('Aliment hisoblandi', {
                        spokenText: `Aliment hisoblandi: oylik ${alimonyMonthly.toLocaleString('uz-UZ')} so‘m.`,
                      })
                    }
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" />
                    Alimentni hisoblash
                  </button>
                </div>

                <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Oila kodeksi 99-modda</span>
                    <span className="font-semibold text-[#D97706] dark:text-amber-400">
                      Ulush: {childrenCount === 1 ? '25% (1/4)' : childrenCount === 2 ? '33.3% (1/3)' : '50% (1/2)'}
                    </span>
                  </div>
                  <div>
                    <span className="text-sm text-slate-600 dark:text-slate-300">Oylik aliment miqdori:</span>
                    <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                      {alimonyMonthly.toLocaleString('uz-UZ')} so‘m
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-400">Yillik jami aliment:</span>
                    <span className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-white">
                      {(alimonyMonthly * 12).toLocaleString('uz-UZ')} so‘m
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Eslatma: Oila kodeksiga ko‘ra har bir bola uchun minimal chegara ({alimonyMinFloor.toLocaleString('uz-UZ')} so‘m atrofida) hisobga olinadi. Rasmiy daromad bo‘lmaganda o‘rtacha ish haqi asosida hisoblanadi.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Asosiy qarz summasi (so‘m)</label>
                    <input
                      type="number"
                      min="0"
                      step="100000"
                      value={principalDebt}
                      onChange={(e) => setPrincipalDebt(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Kunlik penya (%)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={dailyRate}
                        onChange={(e) => setDailyRate(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Kechikkan kunlar soni</label>
                      <input
                        type="number"
                        min="0"
                        value={overdueDays}
                        onChange={(e) => setOverdueDays(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      reportAction('Penya hisoblandi', {
                        spokenText: `Penya hisoblandi: ${rawPenya.toLocaleString('uz-UZ')} so‘m.`,
                      })
                    }
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" />
                    Penyadan hisob chiqarish
                  </button>
                </div>

                <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-5 space-y-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Fuqarolik kodeksi 260–262, 326-moddalar</span>
                  <div>
                    <span className="text-sm text-slate-600 dark:text-slate-300">Hisoblangan penya summasi:</span>
                    <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#D97706] dark:text-amber-400">
                      {rawPenya.toLocaleString('uz-UZ')} so‘m
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-400">Qarz + Penya jami:</span>
                    <span className="font-mono tabular-nums font-bold text-[#0F172A] dark:text-white">
                      {(debtNum + rawPenya).toLocaleString('uz-UZ')} so‘m
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sud amaliyotida penya summasi odatda asosiy qarzning 50% idan ({Math.round(debtNum * 0.5).toLocaleString('uz-UZ')} so‘m) oshmasligi inobatga olinadi.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MIX CHILD ALLOWANCE */}
        {activeTab === 'mix' && (
          <div className="mt-8 bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Oila a’zolari soni</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={familySize}
                      onChange={(e) => setFamilySize(Math.max(1, Number(e.target.value) || 1))}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">Jami oylik daromad (so‘m)</label>
                    <input
                      type="number"
                      min="0"
                      step="100000"
                      value={familyIncome}
                      onChange={(e) => setFamilyIncome(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">3 yoshgacha bolalar</label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      value={childrenUnder3}
                      onChange={(e) => setChildrenUnder3(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F172A] dark:text-slate-300">3–18 yoshdagi bolalar</label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      value={children3To18}
                      onChange={(e) => setChildren3To18(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 font-mono tabular-nums text-[#0F172A] dark:text-white focus:border-[#D97706] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    reportAction('Nafaqa hisoblandi', {
                      spokenText: isEligibleMix
                        ? `Nafaqa hisoblandi: oilangiz oylik ${estimatedAllowance.toLocaleString('uz-UZ')} so‘m bolalar nafaqasiga mos keladi.`
                        : 'Nafaqa hisoblandi: jon boshiga daromad belgilangan chegaradan yuqori.',
                    })
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
                >
                  <Calculator className="w-4 h-4" />
                  Nafaqani hisoblash
                </button>
              </div>

              <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Joriy MIX chegarasi: <strong className="font-mono text-[#0F172A] dark:text-white">{mixAmount.toLocaleString('uz-UZ')} so‘m</strong></span>
                  <Calculator className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-300">Jon boshiga oylik daromad:</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                    {perCapita.toLocaleString('uz-UZ')} so‘m
                  </span>
                </div>

                <div
                  className={`rounded-xl p-4 border ${
                    isEligibleMix
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-200'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-200'
                  }`}
                >
                  <p className="text-sm font-semibold">
                    {isEligibleMix
                      ? 'Bolalar nafaqasi olish huquqiga ega (MIX mezoniga mos)'
                      : perCapita > mixAmount
                      ? 'Jon boshiga daromad MIX chegarasidan yuqori'
                      : 'Nafaqa hisoblash uchun 18 yoshgacha bolalar sonini kiriting'}
                  </p>
                  {isEligibleMix && (
                    <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums">
                      {estimatedAllowance.toLocaleString('uz-UZ')} so‘m / oy
                    </p>
                  )}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Ariza «Yagona ijtimoiy himoya reyestri» orqali mahalla fuqarolar yig‘ini yoki my.gov.uz portali orqali topshiriladi.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
