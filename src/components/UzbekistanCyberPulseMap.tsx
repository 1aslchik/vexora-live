import React, { useState } from 'react';
import { MapPin, ShieldCheck, ArrowRight } from 'lucide-react';
import type { RegionalCourt } from '../types/qonun';

interface UzbekistanCyberPulseMapProps {
  regionalCourts: RegionalCourt[];
  onOpenCyber?: () => void;
  onOpenAdvice?: () => void;
}

interface MapRegionNode {
  id: string;
  name: string;
  city: string;
  x: number;
  y: number;
  delay: string;
  statusNote: string;
}

const UZBEKISTAN_NODES: MapRegionNode[] = [
  {
    id: 'karakalpakstan',
    name: 'Qoraqalpog‘iston',
    city: 'Nukus',
    x: 150,
    y: 118,
    delay: '0s',
    statusNote: 'Huquqiy va kiber-himoya impulsi faol',
  },
  {
    id: 'khorezm',
    name: 'Xorazm',
    city: 'Urganch',
    x: 245,
    y: 192,
    delay: '0.4s',
    statusNote: 'Onlayn savdo va SMS firibgarlik nazorati',
  },
  {
    id: 'navoi',
    name: 'Navoiy',
    city: 'Navoiy',
    x: 375,
    y: 215,
    delay: '0.8s',
    statusNote: 'Mehnat va shartnoma tahlili faol',
  },
  {
    id: 'bukhara',
    name: 'Buxoro',
    city: 'Buxoro',
    x: 350,
    y: 270,
    delay: '1.1s',
    statusNote: 'Buxoro tumanlararo sud bazasi va himoya',
  },
  {
    id: 'samarkand',
    name: 'Samarqand',
    city: 'Samarqand',
    x: 458,
    y: 278,
    delay: '0.3s',
    statusNote: 'Samarqand viloyati kiber-qalqoni faol',
  },
  {
    id: 'kashkadarya',
    name: 'Qashqadaryo',
    city: 'Qarshi',
    x: 432,
    y: 332,
    delay: '0.7s',
    statusNote: 'Qarshi va tumanlar huquqiy himoyasi',
  },
  {
    id: 'surkhandarya',
    name: 'Surxondaryo',
    city: 'Termiz',
    x: 482,
    y: 382,
    delay: '1.3s',
    statusNote: 'Termiz va janubiy hudud himoya tarmog‘i',
  },
  {
    id: 'jizzakh',
    name: 'Jizzax / Sirdaryo',
    city: 'Jizzax',
    x: 512,
    y: 244,
    delay: '0.9s',
    statusNote: 'YPX va yo‘l harakati himoyasi faol',
  },
  {
    id: 'tashkent-city',
    name: 'Toshkent',
    city: 'Toshkent sh.',
    x: 572,
    y: 205,
    delay: '0.1s',
    statusNote: 'Vexora Bosh Kiber-Markazi · 102 / cyber102.uz',
  },
  {
    id: 'fergana',
    name: 'Farg‘ona vodiysi',
    city: 'Farg‘ona / Andijon / Namangan',
    x: 668,
    y: 236,
    delay: '0.6s',
    statusNote: 'Vodiy hududlari tezkor himoya zanjiri',
  },
];

export const UzbekistanCyberPulseMap: React.FC<UzbekistanCyberPulseMapProps> = ({
  regionalCourts,
  onOpenCyber,
  onOpenAdvice,
}) => {
  const [selectedNode, setSelectedNode] = useState<MapRegionNode>(UZBEKISTAN_NODES[8]); // Toshkent default

  const matchedCourt = regionalCourts.find(
    (c) =>
      c.id === selectedNode.id ||
      c.region.toLowerCase().includes(selectedNode.name.split(' ')[0].toLowerCase())
  );

  return (
    <section className="py-12 bg-white/45 dark:bg-[#0B1120]/50 backdrop-blur-[2px]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#D97706] dark:text-amber-400 uppercase">
              Milliy Himoya Tarmog‘i
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              O‘zbekiston Jonli Kiber-Impuls Xaritasi
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Respublikaning barcha hududlari bo‘yicha huquqiy maslahat, kiber-firibgarlik nazorati va hududiy sud ma’lumotlari — istalgan viloyat nuqtasini bosing.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>14 ta hududiy sud va 24/7 kiber-himoya ulandi</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Interactive SVG Uzbekistan Map */}
          <div className="lg:col-span-8 rounded-3xl border border-slate-200 dark:border-slate-800 vexora-glass-card p-4 sm:p-6 shadow-md">
            <svg
              viewBox="0 0 780 430"
              className="w-full h-auto select-none"
              role="img"
              aria-label="O‘zbekiston hududlari jonli kiber-impuls xaritasi"
            >
              <defs>
                <linearGradient id="uzMapFill" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(217, 119, 6, 0.14)" />
                  <stop offset="100%" stopColor="rgba(37, 99, 235, 0.12)" />
                </linearGradient>
              </defs>

              {/* Coordinate hairline grid */}
              <g stroke="currentColor" className="text-slate-300/45 dark:text-slate-700/45" strokeWidth="0.6">
                <line x1="60" y1="100" x2="730" y2="100" strokeDasharray="3 5" />
                <line x1="60" y1="200" x2="730" y2="200" strokeDasharray="3 5" />
                <line x1="60" y1="300" x2="730" y2="300" strokeDasharray="3 5" />
                <line x1="200" y1="35" x2="200" y2="395" strokeDasharray="3 5" />
                <line x1="400" y1="35" x2="400" y2="395" strokeDasharray="3 5" />
                <line x1="600" y1="35" x2="600" y2="395" strokeDasharray="3 5" />
              </g>

              {/* Stylized proportional Uzbekistan border silhouette */}
              <path
                d="M 88 70 L 182 46 L 235 88 L 285 112 L 325 148 L 415 156 L 478 192 L 548 168 L 605 156 L 635 190 L 706 196 L 734 228 L 702 264 L 642 260 L 588 228 L 542 256 L 516 294 L 528 338 L 496 398 L 456 394 L 444 356 L 385 330 L 324 294 L 278 232 L 210 212 L 188 182 L 118 164 L 82 124 Z"
                fill="url(#uzMapFill)"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                className="text-[#D97706]/70 dark:text-amber-400/75"
              />

              {/* Subtle fiber-link lines radiating from Toshkent */}
              <g stroke="currentColor" className="text-sky-600/35 dark:text-sky-400/35" strokeWidth="1.2" strokeDasharray="4 4">
                {UZBEKISTAN_NODES.filter((n) => n.id !== 'tashkent-city').map((n) => (
                  <line key={`link-${n.id}`} x1="572" y1="205" x2={n.x} y2={n.y} />
                ))}
              </g>

              {/* Animated Regional Light-Wave Pulse Nodes */}
              {UZBEKISTAN_NODES.map((node) => {
                const isSelected = selectedNode.id === node.id;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNode(node)}
                    className="cursor-pointer group"
                  >
                    {/* Light wave ripple ring */}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isSelected ? 16 : 12}
                      fill="none"
                      stroke={isSelected ? '#D97706' : '#38BDF8'}
                      strokeWidth="1.6"
                      className="vexora-pulse-wave"
                      style={{ animationDelay: node.delay }}
                    />
                    {/* Halo */}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isSelected ? 9 : 6.5}
                      className={isSelected ? 'fill-[#D97706]/30' : 'fill-amber-500/20'}
                    />
                    {/* Core dot */}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isSelected ? 5.5 : 4.2}
                      className={
                        isSelected
                          ? 'fill-[#D97706] stroke-white stroke-[1.5]'
                          : 'fill-[#0F172A] dark:fill-amber-400 stroke-white dark:stroke-[#0B1120] stroke-[1.2]'
                      }
                    />
                    {/* City label */}
                    <text
                      x={node.x}
                      y={node.y - 12}
                      textAnchor="middle"
                      className={`text-[10.5px] font-semibold select-none ${
                        isSelected
                          ? 'fill-[#D97706] dark:fill-amber-300 font-bold'
                          : 'fill-slate-700 dark:fill-slate-200'
                      }`}
                    >
                      {node.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Region Inspector Panel */}
          <div className="lg:col-span-4 rounded-3xl border border-slate-200 dark:border-slate-800 vexora-glass-card p-6 shadow-md space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D97706] dark:text-amber-400">
              <MapPin className="w-4 h-4" />
              Hududiy Impuls Tafsiloti
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#0F172A] dark:text-white">{selectedNode.name}</h3>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">{selectedNode.city}</p>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{selectedNode.statusNote}</p>

            {matchedCourt && (
              <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                <p className="font-bold text-[#0F172A] dark:text-white">{matchedCourt.name}</p>
                <p className="text-slate-600 dark:text-slate-400">{matchedCourt.address}</p>
                <p className="font-mono text-[#D97706] dark:text-amber-400">{matchedCourt.phone}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {UZBEKISTAN_NODES.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedNode(n)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    selectedNode.id === n.id
                      ? 'bg-[#D97706] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {n.name}
                </button>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              {onOpenCyber && (
                <button
                  type="button"
                  onClick={onOpenCyber}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#D97706] text-white text-xs font-semibold cursor-pointer"
                >
                  Kiber-Skener
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {onOpenAdvice && (
                <button
                  type="button"
                  onClick={onOpenAdvice}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-[#0F172A] dark:text-white text-xs font-semibold cursor-pointer"
                >
                  Huquqiy Tahlil
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
