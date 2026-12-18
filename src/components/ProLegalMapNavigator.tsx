import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Clock,
  Compass,
  FileCheck,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Play,
  Radar,
  Search,
  Square,
  Volume2,
} from 'lucide-react';
import type { LegalMapCategory, LegalMapPoint, RegionalCourt } from '../types/qonun';
import { mergeSupabaseCourtsIntoMap } from '../data/uzbekistanLegalMap';
import { SpeakButton } from './SpeakButton';
import { speakUzbekText } from '../utils/uzbekTts';
import { reportAction } from '../utils/actionFeedback';

interface ProLegalMapNavigatorProps {
  regionalCourts: RegionalCourt[];
  userName?: string;
}

const CATEGORY_TABS: Array<{ id: 'all' | LegalMapCategory; label: string }> = [
  { id: 'all', label: 'Barchasi' },
  { id: 'sud', label: 'Sudlar' },
  { id: 'kadastr', label: 'Kadastr' },
  { id: 'dxm', label: 'DXM' },
  { id: 'notarius', label: 'Notarius' },
  { id: 'ypx', label: 'YPX / Radar' },
];

const CATEGORY_META: Record<LegalMapCategory, { label: string; color: string; short: string }> = {
  sud: { label: 'Sud binosi', color: '#1E3A8A', short: 'S' },
  kadastr: { label: 'Kadastr palatasi', color: '#059669', short: 'K' },
  dxm: { label: 'Davlat xizmatlari markazi', color: '#D97706', short: 'D' },
  notarius: { label: 'Notarius idorasi', color: '#7C3AED', short: 'N' },
  ypx: { label: 'YPX posti / Radar', color: '#DC2626', short: 'R' },
};

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function getTurnDirectionLabel(lat1: number, lng1: number, lat2: number, lng2: number): string {
  const dLng = lng2 - lng1;
  const dLat = lat2 - lat1;
  const angle = (Math.atan2(dLng, dLat) * 180) / Math.PI;
  if (angle > 25 && angle < 155) return 'sharqqa (o‘ngga buriling)';
  if (angle < -25 && angle > -155) return 'g‘arbga (chapga buriling)';
  return 'to‘g‘riga harakatlaning';
}

export const ProLegalMapNavigator: React.FC<ProLegalMapNavigatorProps> = ({ regionalCourts, userName }) => {
  const allPoints = useMemo(() => mergeSupabaseCourtsIntoMap(regionalCourts), [regionalCourts]);
  const regions = useMemo(() => Array.from(new Set(allPoints.map((p) => p.region))), [allPoints]);

  const [categoryFilter, setCategoryFilter] = useState<'all' | LegalMapCategory>('all');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPoint, setSelectedPoint] = useState<LegalMapPoint>(() => {
    return allPoints.find((p) => p.id === 'qash-nishon-dxm') || allPoints[0];
  });

  // Map & Layer refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);

  // Navigator & Demo Simulation state
  const [navMode, setNavMode] = useState<'idle' | 'gps' | 'demo'>('idle');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [navInstruction, setNavInstruction] = useState('');
  const [navDistanceLeft, setNavDistanceLeft] = useState<number | null>(null);
  const [radarWarning, setRadarWarning] = useState('');
  const watchIdRef = useRef<number | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const spokenAlertsRef = useRef<Set<string>>(new Set());

  const filteredPoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPoints.filter((p) => {
      const catOk = categoryFilter === 'all' || p.category === categoryFilter;
      const regOk = regionFilter === 'all' || p.region === regionFilter;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.district.toLowerCase().includes(q) ||
        p.region.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q);
      return catOk && regOk && qOk;
    });
  }, [allPoints, categoryFilter, regionFilter, searchQuery]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [38.6862, 65.4148],
      zoom: 7,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  // Refresh markers when filteredPoints or selectedPoint changes
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    filteredPoints.forEach((pt) => {
      const meta = CATEGORY_META[pt.category];
      const isSelected = selectedPoint?.id === pt.id;
      const icon = L.divIcon({
        className: '',
        iconSize: [isSelected ? 36 : 28, isSelected ? 36 : 28],
        iconAnchor: [isSelected ? 18 : 14, isSelected ? 18 : 14],
        html: `<div style="width:${isSelected ? 36 : 28}px;height:${isSelected ? 36 : 28}px;border-radius:9999px;background:${meta.color};color:#ffffff;border:${isSelected ? '3px solid #F59E0B' : '2px solid #ffffff'};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${isSelected ? 14 : 11}px;box-shadow:0 4px 12px rgba(15,23,42,0.35);">${meta.short}</div>`,
      });

      const marker = L.marker([pt.lat, pt.lng], { icon });
      marker.bindTooltip(`${pt.name} (${pt.district})`, { direction: 'top', offset: [0, -14] });
      marker.on('click', () => {
        setSelectedPoint(pt);
        map.flyTo([pt.lat, pt.lng], Math.max(map.getZoom(), 13), { duration: 0.6 });
      });
      marker.addTo(layer);
    });
  }, [filteredPoints, selectedPoint]);

  // Clean up active navigation timers/watchers on unmount
  const stopNavigation = () => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
    routeLayerRef.current?.clearLayers();
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    setNavMode('idle');
    setGpsLoading(false);
    setRadarWarning('');
    setNavDistanceLeft(null);
    setNavInstruction('');
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const updateUserPositionMarker = (lat: number, lng: number) => {
    const map = mapRef.current;
    if (!map) return;

    const userIcon = L.divIcon({
      className: '',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      html: `<div style="width:24px;height:24px;border-radius:9999px;background:#2563EB;border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(37,99,235,0.28);"></div>`,
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([lat, lng]);
    } else {
      userMarkerRef.current = L.marker([lat, lng], { icon: userIcon, zIndexOffset: 1000 }).addTo(map);
    }
  };

  const startLiveGpsNavigation = async () => {
    if (!selectedPoint) return;
    stopNavigation();
    spokenAlertsRef.current.clear();

    if (!('geolocation' in navigator)) {
      setNavInstruction('Brauzeringizda GPS aniqlash qo‘llab-quvvatlanmaydi. "Demo marshrut" tugmasini bosing.');
      return;
    }

    setNavMode('gps');
    setGpsLoading(true);
    setNavInstruction('GPS joylashuvingiz aniqlanmoqda...');

    const firstName = (userName || '').trim().split(/\s+/)[0];
    const startGreeting = firstName
      ? `${firstName}, ${selectedPoint.name} tomon marshrut boshlandi.`
      : `${selectedPoint.name} tomon marshrut boshlandi.`;

    let initialRouteDrawn = false;

    const handleCoords = async (lat: number, lng: number) => {
      setGpsLoading(false);
      updateUserPositionMarker(lat, lng);

      const dist = haversineMeters(lat, lng, selectedPoint.lat, selectedPoint.lng);
      setNavDistanceLeft(dist);

      // Check nearby YPX / radar points within 450 meters
      const nearbyRadar = allPoints.find(
        (p) => p.category === 'ypx' && haversineMeters(lat, lng, p.lat, p.lng) <= 450
      );
      if (nearbyRadar) {
        const radarText = `Diqqat! Oldinda radar va kamera bor, tezlikni pasaytiring! (${nearbyRadar.name})`;
        setRadarWarning(radarText);
        if (!spokenAlertsRef.current.has(`radar-${nearbyRadar.id}`)) {
          spokenAlertsRef.current.add(`radar-${nearbyRadar.id}`);
          void speakUzbekText('Diqqat! Oldinda radar va kamera bor, tezlikni pasaytiring!', 'nav-radar');
        }
      } else {
        setRadarWarning('');
      }

      if (!initialRouteDrawn && mapRef.current && routeLayerRef.current) {
        initialRouteDrawn = true;
        let coords: Array<[number, number]> = [
          [lat, lng],
          [selectedPoint.lat, selectedPoint.lng],
        ];
        try {
          const osrmRes = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${lng},${lat};${selectedPoint.lng},${selectedPoint.lat}?overview=full&geometries=geojson`
          );
          if (osrmRes.ok) {
            const osrmData = await osrmRes.json();
            const rawCoords = osrmData?.routes?.[0]?.geometry?.coordinates;
            if (Array.isArray(rawCoords) && rawCoords.length > 1) {
              coords = rawCoords.map((c: [number, number]) => [c[1], c[0]]);
            }
          }
        } catch {
          // Keep straight-line fallback
        }

        routeLayerRef.current.clearLayers();
        const polyline = L.polyline(coords, { color: '#D97706', weight: 5, opacity: 0.9 }).addTo(routeLayerRef.current);
        mapRef.current.fitBounds(polyline.getBounds(), { padding: [48, 48] });
        void speakUzbekText(startGreeting, 'nav-start');
      }

      if (dist <= 60) {
        setNavInstruction('Manzilga yetib keldingiz!');
        if (!spokenAlertsRef.current.has('arrived')) {
          spokenAlertsRef.current.add('arrived');
          void speakUzbekText('Manzilga yetib keldingiz', 'nav-arrived');
        }
      } else if (dist <= 220) {
        const msg = '200 metrdan so‘ng o‘ngga buriling';
        setNavInstruction(`${msg} (${formatDistance(dist)})`);
        if (!spokenAlertsRef.current.has('turn-200')) {
          spokenAlertsRef.current.add('turn-200');
          void speakUzbekText(msg, 'nav-turn-200');
        }
      } else {
        const dir = getTurnDirectionLabel(lat, lng, selectedPoint.lat, selectedPoint.lng);
        setNavInstruction(`Manzilgacha ${formatDistance(dist)} · Yo‘nalish: ${dir}`);
      }
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void handleCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setGpsLoading(false);
        setNavMode('idle');
        setNavInstruction('GPS ruxsati berilmadi. Navigator ovozini sinash uchun "Demo marshrut" tugmasini bosing.');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  const startDemoNavigation = () => {
    if (!selectedPoint || !mapRef.current || !routeLayerRef.current) return;
    stopNavigation();
    setNavMode('demo');
    reportAction('O‘zbekcha GPS navigator ishga tushdi', { speak: false });

    const destLat = selectedPoint.lat;
    const destLng = selectedPoint.lng;
    const waypoints: Array<{
      lat: number;
      lng: number;
      distanceLeft: number;
      instruction: string;
      voicePrompt: string;
      radar?: string;
    }> = [
      {
        lat: destLat - 0.018,
        lng: destLng - 0.016,
        distanceLeft: 2100,
        instruction: `${selectedPoint.name} tomon marshrut boshlandi (2.1 km). To‘g‘riga harakatlaning.`,
        voicePrompt: `Marshrut boshlandi. ${selectedPoint.name}gacha ikki kilometr.`,
      },
      {
        lat: destLat - 0.011,
        lng: destLng - 0.008,
        distanceLeft: 950,
        instruction: '200 metrdan so‘ng o‘ngga buriling.',
        voicePrompt: '200 metrdan so‘ng o‘ngga buriling',
      },
      {
        lat: destLat - 0.005,
        lng: destLng - 0.003,
        distanceLeft: 420,
        instruction: 'Diqqat! Oldinda radar va kamera bor, tezlikni pasaytiring!',
        voicePrompt: 'Diqqat! Oldinda radar va kamera bor, tezlikni pasaytiring!',
        radar: 'Oldinda YPX kamera va radar (50 km/soat cheklov)',
      },
      {
        lat: destLat - 0.002,
        lng: destLng - 0.001,
        distanceLeft: 150,
        instruction: 'Chapga buriling — manzil yaqin.',
        voicePrompt: 'Chapga buriling',
      },
      {
        lat: destLat,
        lng: destLng,
        distanceLeft: 0,
        instruction: `Manzilga yetib keldingiz: ${selectedPoint.name}`,
        voicePrompt: 'Manzilga yetib keldingiz',
      },
    ];

    routeLayerRef.current.clearLayers();
    const polyCoords = waypoints.map((w) => [w.lat, w.lng] as [number, number]);
    const routeLine = L.polyline(polyCoords, { color: '#D97706', weight: 5, dashArray: '8 6' }).addTo(routeLayerRef.current);

    // Draw radar icon on waypoint 2
    const radarPin = L.divIcon({
      className: '',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#DC2626;color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;box-shadow:0 3px 10px rgba(220,38,38,0.45);">R</div>`,
    });
    L.marker([waypoints[2].lat, waypoints[2].lng], { icon: radarPin })
      .bindTooltip('Kamera / Radar nuqtasi')
      .addTo(routeLayerRef.current);

    mapRef.current.fitBounds(routeLine.getBounds(), { padding: [50, 50] });

    waypoints.forEach((wp, idx) => {
      const timer = window.setTimeout(() => {
        updateUserPositionMarker(wp.lat, wp.lng);
        mapRef.current?.panTo([wp.lat, wp.lng], { animate: true });
        setNavDistanceLeft(wp.distanceLeft);
        setNavInstruction(wp.instruction);
        setRadarWarning(wp.radar || '');
        void speakUzbekText(wp.voicePrompt, `demo-nav-${idx}-${Date.now()}`);
      }, idx * 4500);
      demoTimersRef.current.push(timer);
    });
  };

  const quickFocusArea = (searchTerm: string, regionVal: string) => {
    setRegionFilter(regionVal);
    setSearchQuery(searchTerm);
    const match = allPoints.find(
      (p) =>
        (regionVal === 'all' || p.region === regionVal) &&
        (!searchTerm ||
          p.district.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.name.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    if (match) {
      setSelectedPoint(match);
      mapRef.current?.flyTo([match.lat, match.lng], 13, { duration: 0.7 });
    }
  };

  const selectedMeta = selectedPoint ? CATEGORY_META[selectedPoint.category] : CATEGORY_META.sud;

  return (
    <div className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-md p-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-[#D97706] dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
            <Compass className="w-4 h-4" />
            O‘zbekiston Yuridik Xaritasi · O‘zbekcha GPS Navigator
          </div>
          <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
            Sud, Kadastr, DXM, Notarius va YPX/Radar Xaritasi
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
            Barcha viloyat va tumanlar (jumladan Qashqadaryo, Nishon tumani) bo‘yicha idoralar manzili, ish vaqti, kerakli hujjatlar hamda sof o‘zbek tilida gapiradigan GPS yo‘l ko‘rsatkich.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => quickFocusArea('Nishon', 'Qashqadaryo viloyati')}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Nishon tumani
          </button>
          <button
            type="button"
            onClick={() => quickFocusArea('', 'Qashqadaryo viloyati')}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Qashqadaryo
          </button>
          <button
            type="button"
            onClick={() => quickFocusArea('', 'Toshkent shahri')}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Toshkent
          </button>
          <button
            type="button"
            onClick={() => quickFocusArea('', 'all')}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:border-[#D97706] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Butun O‘zbekiston
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tuman, shahar yoki idora nomi (masalan: Nishon, Kadastr)..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#D97706] focus:outline-none"
          >
            <option value="all">Barcha viloyatlar ({regions.length})</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4 flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-[#0F172A] dark:bg-[#D97706] text-white'
                  : 'bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#D97706]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Navigator Banner */}
      {navMode !== 'idle' && (
        <div className="rounded-2xl bg-[#0F172A] text-white border border-[#D97706] p-4 space-y-2.5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {gpsLoading ? (
                <Loader2 className="w-5 h-5 text-[#D97706] animate-spin shrink-0" />
              ) : (
                <Navigation className="w-5 h-5 text-[#D97706] shrink-0" />
              )}
              <div>
                <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
                  {navMode === 'demo' ? 'Demo GPS Navigator (O‘zbekcha ovoz)' : 'Jonli GPS Navigator'}
                  {navDistanceLeft !== null && ` · Qolgan masofa: ${formatDistance(navDistanceLeft)}`}
                </p>
                <p className="text-sm sm:text-base font-bold text-white mt-0.5">{navInstruction}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={stopNavigation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5" />
              To‘xtatish
            </button>
          </div>
          {radarWarning && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-600/25 border border-red-400/50 text-xs sm:text-sm text-red-100 font-semibold">
              <Radar className="w-4 h-4 text-red-400 shrink-0" />
              <span>{radarWarning}</span>
            </div>
          )}
        </div>
      )}

      {/* Main Split: Leaflet Map + Selected POI + Filtered List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-md bg-slate-100 dark:bg-slate-900">
            <div ref={mapContainerRef} className="w-full h-[380px] sm:h-[430px] z-10" />
          </div>

          {/* Map Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 px-1">
            {(Object.keys(CATEGORY_META) as LegalMapCategory[]).map((key) => {
              const meta = CATEGORY_META[key];
              return (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-4 h-4 rounded-full text-[10px] font-bold text-white inline-flex items-center justify-center"
                    style={{ backgroundColor: meta.color }}
                  >
                    {meta.short}
                  </span>
                  <span>{meta.label}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Right Side: Selected Place Inspector + Directory List */}
        <div className="lg:col-span-5 space-y-4">
          {selectedPoint && (
            <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[#D97706] dark:text-amber-400">
                    {selectedMeta.label} · {selectedPoint.region}
                  </span>
                  <h4 className="mt-1 text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {selectedPoint.name}
                  </h4>
                </div>
                <SpeakButton
                  compact
                  speechId={`map-poi-${selectedPoint.id}`}
                  text={`${selectedPoint.name}. Manzili: ${selectedPoint.address}. Ish vaqti: ${selectedPoint.workHours}, tushlik: ${selectedPoint.lunchHours}. Kerakli hujjatlar: ${selectedPoint.requiredDocs.join(', ')}.`}
                />
              </div>

              <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                  <span>{selectedPoint.address} ({selectedPoint.district})</span>
                </p>
                <p className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                  <span>
                    Ish vaqti: <strong className="text-slate-900 dark:text-white">{selectedPoint.workHours}</strong> · Tushlik:{' '}
                    <strong className="text-slate-900 dark:text-white">{selectedPoint.lunchHours}</strong>
                  </span>
                </p>
                {selectedPoint.phone && (
                  <p className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#D97706] shrink-0" />
                    <span className="font-mono">{selectedPoint.phone}</span>
                  </p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-[#D97706]" />
                  O‘zingiz bilan olib boriladigan hujjatlar:
                </p>
                <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {selectedPoint.requiredDocs.map((doc, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="font-mono text-[#D97706] font-bold">{idx + 1}.</span>
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={startLiveGpsNavigation}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Navigation className="w-4 h-4" />
                  GPS Marshrut
                </button>
                <button
                  type="button"
                  onClick={startDemoNavigation}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Play className="w-4 h-4 text-[#D97706]" />
                  Demo marshrut
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5 text-[#D97706]" />
                  Ovozli sinov:
                </span>
                <button
                  type="button"
                  onClick={() => void speakUzbekText('200 metrdan so‘ng o‘ngga buriling', 'nav-test-right')}
                  className="text-[11px] px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  O‘ngga buriling
                </button>
                <button
                  type="button"
                  onClick={() => void speakUzbekText('Diqqat! Oldinda radar va kamera bor, tezlikni pasaytiring!', 'nav-test-radar')}
                  className="text-[11px] px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-red-700 dark:text-red-300 cursor-pointer inline-flex items-center gap-1"
                >
                  <AlertTriangle className="w-3 h-3" />
                  Radar ogohlantirishi
                </button>
              </div>
            </div>
          )}

          {/* Filtered Points Scrollable List */}
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span>Topilgan nuqtalar: {filteredPoints.length} ta</span>
              <span className="text-[11px] text-slate-400">Tanlash uchun bosing</span>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPoints.length === 0 ? (
                <p className="p-4 text-xs text-slate-500 text-center">Qidiruv bo‘yicha idora topilmadi.</p>
              ) : (
                filteredPoints.map((pt) => {
                  const active = selectedPoint?.id === pt.id;
                  const meta = CATEGORY_META[pt.category];
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => {
                        setSelectedPoint(pt);
                        mapRef.current?.flyTo([pt.lat, pt.lng], 13, { duration: 0.6 });
                      }}
                      className={`w-full text-left px-4 py-3 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-50/70 dark:bg-amber-950/30'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold" style={{ color: meta.color }}>
                          {meta.label} · {pt.district}
                        </p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{pt.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{pt.address}</p>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0 mt-1">{pt.workHours}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
