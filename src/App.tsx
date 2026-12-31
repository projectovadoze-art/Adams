import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Volume2, VolumeX, Pause, Play, RotateCcw, Zap, Crosshair, Eye, Sun, Moon, ShoppingBag, Shirt, X, ListChecks, Navigation } from 'lucide-react';
import { AdamsBlockEngine } from './game/engine';
import type { BottomStyle, GlassesStyle, HatStyle, HudSnapshot, TopStyle, WeaponId } from './game/types';

function TouchJoystick({ onChange }: { onChange: (dx: number, dy: number) => void }) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxRadius = 42;

  const updateFromEvent = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawX = e.clientX - cx;
    const rawY = e.clientY - cy;
    const d = Math.hypot(rawX, rawY);
    const clampedD = Math.min(d, maxRadius);
    const nx = d > 0.001 ? rawX / d : 0;
    const ny = d > 0.001 ? rawY / d : 0;
    const kx = nx * clampedD;
    const ky = ny * clampedD;
    setKnob({ x: kx, y: ky });
    onChange(kx / maxRadius, ky / maxRadius);
  };

  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromEvent(e);
  };

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromEvent(e);
  };

  const handleEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleEnd}
      onPointerCancel={handleEnd}
      className="pointer-events-auto relative w-[124px] h-[124px] rounded-full bg-[#16202A]/45 border-[3px] border-[#FFFDF5]/70 flex items-center justify-center touch-none select-none"
      aria-label="Move joystick"
    >
      <div className="w-2.5 h-2.5 rounded-full bg-[#FFFDF5]/35" />
      <div
        className="absolute w-[54px] h-[54px] rounded-full bg-[#FFFDF5]/90 border-[3px] border-[#1E293B] shadow-[0_4px_0_rgba(15,23,42,0.45)] pointer-events-none"
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  );
}

function FirePad({
  onFire,
}: {
  onFire: (firing: boolean, aimDx?: number, aimDy?: number) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);

  const emitAim = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / 36;
    const dy = (e.clientY - (rect.top + rect.height / 2)) / 36;
    onFire(true, dx, dy);
  };

  return (
    <div
      ref={ref}
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        emitAim(e);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        emitAim(e);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        pointerIdRef.current = null;
        setActive(false);
        onFire(false, 0, 0);
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        pointerIdRef.current = null;
        setActive(false);
        onFire(false, 0, 0);
      }}
      className={`pointer-events-auto w-[84px] h-[84px] rounded-full border-[3px] border-[#1E293B] shadow-[0_5px_0_#1E293B] flex flex-col items-center justify-center gap-0.5 touch-none select-none transition-transform ${
        active ? 'bg-[#FB7185] translate-y-0.5' : 'bg-[#E11D48]'
      }`}
      aria-label="Fire blaster"
    >
      <Crosshair className="w-7 h-7 text-[#FFFDF5]" />
      <span className="font-display font-extrabold text-[11px] leading-none text-[#FFFDF5]">FIRE</span>
    </div>
  );
}

function SlingshotIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21v-7" />
      <path d="M12 14L6 5" />
      <path d="M12 14l6-9" />
      <path d="M6 6.5c3.5 2.5 8.5 2.5 12 0" stroke="#FDE047" strokeWidth="1.8" />
    </svg>
  );
}

function WaterGunIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10h14l2 2-2 2H9l-1 6H5l1-6H3z" fill="currentColor" fillOpacity="0.25" />
      <rect x="6" y="5" width="7" height="5" rx="2" fill="#FACC15" stroke="currentColor" strokeWidth="1.8" />
      <path d="M19 12h2.5" stroke="#7DD3FC" strokeWidth="2.4" />
    </svg>
  );
}

function NerfIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="8" width="15" height="6" rx="1.5" fill="currentColor" fillOpacity="0.28" />
      <path d="M6 14l-1.5 6h3.5l1-6" fill="currentColor" fillOpacity="0.28" />
      <rect x="18" y="9.5" width="3.5" height="3" rx="0.8" fill="#38BDF8" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill={filled ? '#FBBF24' : 'rgba(15,23,42,0.45)'} stroke={filled ? '#78350F' : 'rgba(255,255,255,0.45)'} strokeWidth="2">
      <path d="M12 2.8l2.85 5.77 6.37.93-4.61 4.49 1.09 6.34L12 17.34l-5.7 2.99 1.09-6.34L2.78 9.5l6.37-.93L12 2.8z" />
    </svg>
  );
}

function TitleLockup() {
  return (
    <svg viewBox="0 0 540 165" className="w-full max-w-[500px] h-auto drop-shadow-[0_12px_24px_rgba(15,23,42,0.48)]" aria-label="Adams Block">
      {/* Subtle angled painted street-sign ribbon */}
      <g transform="rotate(-2.2 270 82)">
        {/* Outer shadow */}
        <rect x="26" y="24" width="494" height="122" rx="18" fill="#0F172A" opacity="0.45" />
        {/* Enamel cream border */}
        <rect x="20" y="18" width="494" height="122" rx="18" fill="#FFFDF5" stroke="#1E293B" strokeWidth="5" />
        {/* Classic neighborhood street-sign emerald plate */}
        <rect x="30" y="28" width="474" height="102" rx="12" fill="#1F6F4A" stroke="#154F34" strokeWidth="3" />
        {/* Corner rivets */}
        <circle cx="46" cy="44" r="4" fill="#FFFDF5" opacity="0.85" />
        <circle cx="488" cy="44" r="4" fill="#FFFDF5" opacity="0.85" />
        <circle cx="46" cy="114" r="4" fill="#FFFDF5" opacity="0.85" />
        <circle cx="488" cy="114" r="4" fill="#FFFDF5" opacity="0.85" />
        {/* Bold street sign title */}
        <text
          x="267"
          y="96"
          textAnchor="middle"
          fill="#FFFDF5"
          stroke="#0F2E1F"
          strokeWidth="3"
          paintOrder="stroke"
          style={{
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontWeight: 800,
            fontSize: '64px',
            letterSpacing: '-0.02em',
          }}
        >
          ADAMS BLOCK
        </text>
        {/* Warm yellow avenue stripe */}
        <rect x="132" y="108" width="270" height="7" rx="3.5" fill="#FBBF24" />
      </g>
    </svg>
  );
}

const WEAPONS: Array<{
  id: WeaponId;
  keyNum: string;
  label: string;
  shortMatch: string;
  matchDesc: string;
  lvlHint: string;
  color: string;
}> = [
  {
    id: 'slingshot',
    keyNum: '1',
    label: 'Slingshot',
    shortMatch: 'vs Red',
    matchDesc: '2x vs Red Rockets & Captain',
    lvlHint: 'Lv.3 Triple Shot',
    color: '#D97706',
  },
  {
    id: 'watergun',
    keyNum: '2',
    label: 'Water Gun',
    shortMatch: 'vs Zmb',
    matchDesc: '2x vs Zombies & Scouts',
    lvlHint: 'Lv.3 Hydro Jet',
    color: '#0EA5E9',
  },
  {
    id: 'nerf',
    keyNum: '3',
    label: 'Nerf',
    shortMatch: 'vs Mon',
    matchDesc: '2x vs Hall Monitors & Parents',
    lvlHint: 'Lv.3 Twin-Barrel',
    color: '#F97316',
  },
];

const HAT_STYLES: Array<{ id: HatStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'cap', label: 'Cap' },
  { id: 'backcap', label: 'Back Cap' },
  { id: 'bucket', label: 'Bucket' },
  { id: 'beanie', label: 'Beanie' },
];
const GLASSES_STYLES: Array<{ id: GlassesStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'classic', label: 'Shades' },
  { id: 'aviator', label: 'Aviator' },
  { id: 'sport', label: 'Visor' },
  { id: 'retro', label: 'Retro' },
];
const TOP_STYLES: Array<{ id: TopStyle; label: string }> = [
  { id: 'jersey', label: 'Jersey' },
  { id: 'polo', label: 'Polo' },
  { id: 'tshirt', label: 'Tee' },
];
const BOTTOM_STYLES: Array<{ id: BottomStyle; label: string }> = [
  { id: 'jeans', label: 'Jeans' },
  { id: 'shorts', label: 'Shorts' },
];
const HAT_COLORS = ['#FBBF24', '#EF4444', '#1E3A8A', '#15803D', '#FFFDF5', '#7C3AED'];
const TOP_COLORS = ['#2563EB', '#DC2626', '#15803D', '#F59E0B', '#EC4899', '#1E293B'];
const BOTTOM_COLORS = ['#1E3A5F', '#60A5FA', '#1E293B', '#D4B996', '#334155', '#B91C1C'];
const SNEAKERS: Array<{ label: string; color: string; sole: string }> = [
  { label: 'Crimson', color: '#E11D48', sole: '#FFFDF5' },
  { label: 'White', color: '#F8FAFC', sole: '#CBD5E1' },
  { label: 'Volt', color: '#84CC16', sole: '#0F172A' },
  { label: 'Royal', color: '#2563EB', sole: '#F8FAFC' },
  { label: 'Gold', color: '#F59E0B', sole: '#1E293B' },
  { label: 'Stealth', color: '#1E293B', sole: '#EF4444' },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<AdamsBlockEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touchCap = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const narrow = window.innerWidth < 820;
      const enabled = coarse || touchCap || narrow;
      setIsTouch(enabled);
      engineRef.current?.setTouchMode(enabled);
    };

    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new AdamsBlockEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engine.setRadarCanvas(radarCanvasRef.current);
    engineRef.current = engine;
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => {
      window.removeEventListener('resize', checkTouch);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setRadarCanvas(radarCanvasRef.current);
  }, [hud?.phase, isTouch]);

  useEffect(() => {
    engineRef.current?.setPreviewCharacter(styleOpen && hud?.phase === 'playing');
  }, [styleOpen, hud?.phase]);

  useEffect(() => {
    if (!shopOpen && !styleOpen && !missionsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        setShopOpen(false);
        setStyleOpen(false);
        setMissionsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shopOpen, styleOpen, missionsOpen]);

  useEffect(() => {
    if (hud && hud.phase !== 'playing') {
      if (shopOpen) setShopOpen(false);
      if (styleOpen) setStyleOpen(false);
      if (missionsOpen) setMissionsOpen(false);
    }
  }, [hud?.phase, shopOpen, styleOpen, missionsOpen]);

  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 100;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#53863B]">
      {/* Isolated full-viewport game canvas */}
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${hud?.phase === 'playing' ? 'cursor-crosshair' : 'cursor-default'}`}
      />

      {/* TITLE SCREEN OVERLAY */}
      {hud?.phase === 'title' && (
        <div
          className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center px-6"
          style={{
            background:
              'linear-gradient(180deg, rgba(15,23,42,0.28) 0%, rgba(15,23,42,0.18) 50%, rgba(15,23,42,0.52) 100%)',
          }}
        >
          <div className="flex flex-col items-center gap-6 max-w-xl text-center">
            <TitleLockup />

            <p className="text-[#FFFDF5] font-semibold text-base sm:text-lg hud-text-shadow max-w-md">
              Walk or ride bikes, scooters &amp; skateboards across 16 blocks. Run missions for cash, upgrade blasters &amp; survive night zombies.
            </p>

            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="group relative inline-flex items-center justify-center gap-2.5 px-10 py-3.5 rounded-xl bg-[#FBBF24] hover:bg-[#FCD34D] active:translate-y-0.5 text-[#1E293B] font-display font-extrabold text-xl border-[3px] border-[#1E293B] shadow-[0_6px_0_#1E293B] transition-transform duration-150 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-[#1E293B]" />
              <span>Play</span>
            </button>

            <div className="text-xs sm:text-sm font-semibold text-[#FFFDF5]/95 hud-text-shadow tracking-tight">
              {isTouch
                ? 'Left Stick Drive/Steer · Hold Fire to Blast · Tap Ride · Tap View'
                : 'WASD Walk/Steer · Space/Click Auto-Aim Fire · 1–3 Blaster · E Ride · V View · Shift Boost'}
            </div>

            {hud.completedMissions.length > 0 && (
              <div className="text-xs font-mono-num font-bold text-[#FDE68A] hud-text-shadow">
                Saved Cash ${hud.cash} · {hud.completedMissions.length}/{hud.totalMissions} Missions Done · Best {hud.bestScore}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING HUD (low-occlusion, pointer-events-none wrapper, no backdrop-filter) */}
      {hud && (hud.phase === 'playing' || hud.phase === 'paused') && (
        <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-4 sm:p-5">
          {/* TOP ROW */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-left: Block Name, Compact Mobile Radar & Mission Objective */}
            <div className="flex flex-col gap-1.5 max-w-[340px]">
              <div className="inline-flex items-center gap-2 bg-[#16202A]/82 text-[#FFFDF5] px-2.5 sm:px-3 py-1.5 rounded-lg border-2 border-[#FFFDF5]/70 max-w-[142px] sm:max-w-none">
                <span className="font-display font-extrabold text-xs sm:text-base leading-none whitespace-nowrap truncate">
                  {hud.blockName}
                </span>
              </div>

              {isTouch && (
                <div className="rounded-xl overflow-hidden border-2 border-[#FFFDF5]/85 bg-[#141A21]/90 shadow-[0_4px_0_rgba(15,23,42,0.45)] w-[98px] h-[98px]">
                  <canvas ref={radarCanvasRef} width={168} height={168} className="w-full h-full block" />
                </div>
              )}

              {hud.activeMission ? (
                <div
                  className={`bg-[#16202A]/90 text-[#FFFDF5] px-3 py-2 rounded-lg border-2 border-[#FBBF24] ${
                    isTouch ? 'max-w-[215px]' : 'max-w-[300px]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-xs sm:text-sm text-[#FDE047] truncate">
                      {hud.activeMission.title}
                    </span>
                    <span className="font-mono-num font-bold text-[11px] sm:text-xs text-[#FFFDF5] shrink-0">
                      {hud.activeMission.progress}/{hud.activeMission.target}
                      {hud.activeMission.timer > 0 ? ` · ${hud.activeMission.timer}s` : ''}
                    </span>
                  </div>
                  <div className="text-[11px] sm:text-xs font-semibold text-[#F8FAFC] mt-0.5 leading-snug">
                    {hud.activeMission.goal}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#FDE68A]/95 mt-1 leading-snug">
                    {hud.activeMission.howTo}
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShopOpen(false);
                    setStyleOpen(false);
                    setMissionsOpen(true);
                  }}
                  className="pointer-events-auto text-left text-xs font-semibold text-[#FFFDF5] hud-text-shadow flex flex-col gap-0.5 pl-0.5 cursor-pointer group"
                >
                  <span className="font-mono-num text-[#FDE68A] group-hover:underline">
                    Missions {hud.completedMissions.length}/{hud.totalMissions}
                  </span>
                  {hud.nextMissionName && (
                    <span className="text-[#FFFDF5]/95 truncate max-w-[205px] sm:max-w-[260px]">
                      Follow arrow: {hud.nextMissionName}
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Top-center: Brief Mission Toast */}
            {hud.toast && (
              <div className="hidden md:flex flex-col items-center text-center bg-[#16202A]/90 border-2 border-[#FFFDF5]/80 px-4 py-2 rounded-xl max-w-md shadow-[0_6px_0_rgba(15,23,42,0.45)]">
                <span
                  className={`font-display font-extrabold text-sm ${
                    hud.toast.tone === 'success'
                      ? 'text-[#4ADE80]'
                      : hud.toast.tone === 'warn'
                        ? 'text-[#FCA5A5]'
                        : 'text-[#FDE047]'
                  }`}
                >
                  {hud.toast.title}
                  {hud.toast.reward ? ` · ${hud.toast.reward}` : ''}
                </span>
                <span className="text-xs text-[#F1F5F9]">{hud.toast.subtitle}</span>
              </div>
            )}

            {/* Top-right: Cash, Day/Night, Shop, View, Audio & Pause */}
            <div className="flex flex-col items-end gap-1.5 sm:gap-2">
              <div className="flex items-center justify-end flex-wrap gap-1.5 sm:gap-2 max-w-[230px] sm:max-w-none">
                <div className="bg-[#16202A]/88 border-2 border-[#4ADE80] px-2.5 sm:px-3 py-1 rounded-lg flex items-center gap-1">
                  <span className="font-mono-num font-extrabold text-sm sm:text-lg text-[#4ADE80] leading-none">
                    ${hud.cash}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShopOpen(false);
                    setStyleOpen(false);
                    setMissionsOpen(true);
                  }}
                  aria-label="Open missions guide"
                  className="pointer-events-auto h-9 sm:h-10 px-2 sm:px-2.5 rounded-lg bg-[#4ADE80] border-2 border-[#1E293B] text-[#1E293B] hover:bg-[#86EFAC] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  <span className="font-display font-extrabold text-xs leading-none">
                    {hud.completedMissions.length}/{hud.totalMissions}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShopOpen(false);
                    setMissionsOpen(false);
                    setStyleOpen(true);
                  }}
                  aria-label="Customize character"
                  className="pointer-events-auto h-9 sm:h-10 px-2 sm:px-2.5 rounded-lg bg-[#38BDF8] border-2 border-[#1E293B] text-[#1E293B] hover:bg-[#7DD3FC] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Shirt className="w-3.5 h-3.5" />
                  <span className="font-display font-extrabold text-xs leading-none">Style</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStyleOpen(false);
                    setMissionsOpen(false);
                    setShopOpen(true);
                  }}
                  aria-label="Open upgrade shop"
                  className="pointer-events-auto h-9 sm:h-10 px-2 sm:px-2.5 rounded-lg bg-[#FBBF24] border-2 border-[#1E293B] text-[#1E293B] hover:bg-[#FCD34D] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span className="font-display font-extrabold text-xs leading-none">Shop</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleDayNight()}
                  aria-label={hud.isNight ? 'Switch to daytime' : 'Switch to nighttime'}
                  className={`pointer-events-auto h-9 sm:h-10 px-2 sm:px-2.5 rounded-lg border-2 flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                    hud.isNight
                      ? 'bg-[#1E1B4B]/92 border-[#A5B4FC] text-[#E0E7FF] hover:bg-[#312E81]'
                      : 'bg-[#16202A]/88 border-[#FDE047]/80 text-[#FFFDF5] hover:bg-[#243444]'
                  }`}
                >
                  {hud.isNight ? (
                    <Moon className="w-3.5 h-3.5 text-[#A5B4FC]" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-[#FDE047]" />
                  )}
                  <span className="font-display font-bold text-xs leading-none">
                    {hud.isNight ? (hud.zombiesCount > 0 ? `Night ${hud.zombiesCount}` : 'Night') : 'Day'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleCameraView()}
                  aria-label="Switch camera view"
                  className="pointer-events-auto h-9 sm:h-10 px-2 sm:px-2.5 rounded-lg bg-[#16202A]/88 border-2 border-[#FFFDF5]/75 text-[#FFFDF5] hover:bg-[#243444] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5 text-[#FDE047]" />
                  <span className="font-display font-bold text-xs leading-none">
                    {hud.cameraView === 'street'
                      ? '3D Street'
                      : hud.cameraView === 'angled'
                        ? 'Angled'
                        : 'Top'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#16202A]/88 border-2 border-[#FFFDF5]/75 text-[#FFFDF5] hover:bg-[#243444] flex items-center justify-center cursor-pointer transition-colors"
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  aria-label="Pause game"
                  className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#16202A]/88 border-2 border-[#FFFDF5]/75 text-[#FFFDF5] hover:bg-[#243444] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>

              {/* Dryness / Energy bar */}
              <div className="flex items-center gap-2 bg-[#16202A]/84 px-2.5 py-1 rounded-lg border border-[#FFFDF5]/60">
                <span className="text-[11px] font-bold text-[#F8FAFC] leading-none">Energy</span>
                <div className="w-24 h-2.5 rounded-full bg-[#334155] overflow-hidden">
                  <div
                    className="h-full transition-transform duration-150 origin-left"
                    style={{
                      transform: `scaleX(${hpPct / 100})`,
                      backgroundColor: hpPct > 55 ? '#4ADE80' : hpPct > 28 ? '#FBBF24' : '#F43F5E',
                    }}
                  />
                </div>
                <span className="font-mono-num text-[11px] font-bold text-[#FFFDF5] w-7 text-right">
                  {hud.hp}
                </span>
              </div>

              {/* Trouble Stars (0-5) */}
              <div className="flex items-center gap-0.5" aria-label={`Trouble level ${hud.troubleLevel} of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <StarIcon key={n} filled={n <= hud.troubleLevel} />
                ))}
              </div>
            </div>
          </div>

          {/* BOTTOM ROW */}
          {isTouch && hud.phase === 'playing' ? (
            <div className="flex items-end justify-between gap-2 pb-1">
              {/* Left thumbstick */}
              <div className="flex flex-col items-start gap-2">
                <TouchJoystick onChange={(dx, dy) => engineRef.current?.setTouchMove(dx, dy)} />
              </div>

              {/* Right thumb action cluster: weapon switcher + Ride/Boost/Fire */}
              <div className="flex flex-col items-end gap-2.5">
                {hud.prompt && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.triggerInteract();
                    }}
                    className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FBBF24] border-[3px] border-[#1E293B] text-[#1E293B] font-display font-extrabold text-xs shadow-[0_4px_0_#1E293B] active:translate-y-0.5 whitespace-nowrap touch-none"
                  >
                    <span>{hud.prompt.label}</span>
                  </button>
                )}

                <div className="flex items-end gap-2.5">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.setTouchBoost(true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      engineRef.current?.setTouchBoost(false);
                    }}
                    onPointerCancel={() => engineRef.current?.setTouchBoost(false)}
                    className="pointer-events-auto w-[62px] h-[62px] rounded-full bg-[#F59E0B] border-[3px] border-[#1E293B] text-[#1E293B] shadow-[0_4px_0_#1E293B] active:translate-y-0.5 flex flex-col items-center justify-center touch-none select-none"
                    aria-label="Boost or jump"
                  >
                    <Zap className="w-5 h-5 fill-[#1E293B]" />
                    <span className="font-display font-extrabold text-[9px] leading-none mt-0.5">
                      {hud.vehicleType === 'skateboard' ? 'OLLIE' : 'BOOST'}
                    </span>
                  </button>
                  <FirePad onFire={(f, ax, ay) => engineRef.current?.setTouchFire(f, ax, ay)} />
                </div>

                {/* Compact blaster strip */}
                <div className="pointer-events-auto flex items-center gap-1">
                  {WEAPONS.map((w) => {
                    const active = hud.weapon === w.id;
                    const lvl =
                      w.id === 'slingshot'
                        ? hud.upgrades.slingshotLvl
                        : w.id === 'watergun'
                          ? hud.upgrades.watergunLvl
                          : hud.upgrades.nerfLvl;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          engineRef.current?.selectWeapon(w.id);
                        }}
                        className={`flex flex-col items-center justify-center min-w-[58px] py-1 px-1.5 rounded-lg border-2 touch-none ${
                          active
                            ? 'bg-[#FFFDF5] text-[#1E293B] border-[#1E293B] shadow-[0_3px_0_#1E293B]'
                            : 'bg-[#16202A]/82 text-[#F1F5F9] border-[#FFFDF5]/50'
                        }`}
                      >
                        <div className="flex items-center gap-0.5">
                          {w.id === 'slingshot' && <SlingshotIcon className="w-4 h-4" />}
                          {w.id === 'watergun' && <WaterGunIcon className="w-4 h-4" />}
                          {w.id === 'nerf' && <NerfIcon className="w-4 h-4" />}
                          <span className="font-mono-num text-[9px] font-extrabold leading-none text-[#F59E0B]">
                            L{lvl}
                          </span>
                        </div>
                        <span className="text-[8px] font-bold opacity-85 leading-none mt-0.5 whitespace-nowrap">
                          {w.shortMatch}
                        </span>
                        <span className="font-mono-num text-[9px] font-bold leading-none mt-0.5">
                          {hud.ammo[w.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-end justify-between gap-4">
              {/* Desktop corner radar minimap */}
              <div className="rounded-2xl overflow-hidden border-[3px] border-[#FFFDF5]/85 bg-[#141A21]/92 shadow-[0_6px_0_rgba(15,23,42,0.45)] w-[148px] h-[148px] shrink-0">
                <canvas ref={radarCanvasRef} width={168} height={168} className="w-full h-full block" />
              </div>

              {/* Contextual interaction prompt (bottom-center) */}
              {hud.prompt && (
                <div className="pointer-events-auto absolute bottom-5 left-1/2 -translate-x-1/2 z-10">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerInteract()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#16202A]/92 border-2 border-[#FDE047] text-[#FFFDF5] font-display font-bold text-sm shadow-[0_4px_0_rgba(15,23,42,0.5)] cursor-pointer whitespace-nowrap"
                  >
                    <span className="font-mono-num bg-[#FBBF24] text-[#1E293B] px-1.5 py-0.5 rounded text-xs font-extrabold leading-none">
                      {hud.prompt.key}
                    </span>
                    <span>{hud.prompt.label}</span>
                  </button>
                </div>
              )}

              {/* Right cluster: Ride speed + Weapon selector */}
              <div className="flex flex-col items-end gap-2">
                {hud.vehicleType && (
                  <div className="bg-[#16202A]/88 border-2 border-[#FFFDF5]/70 px-3 py-1 rounded-lg flex items-center gap-2 text-[#FFFDF5]">
                    <span className="font-display font-bold text-xs uppercase tracking-wide text-[#FDE047]">
                      {hud.vehicleType === 'bike'
                        ? 'BMX Bike'
                        : hud.vehicleType === 'scooter'
                          ? 'Scooter'
                          : 'Skateboard'}
                    </span>
                    <span className="font-mono-num font-bold text-sm">{hud.vehicleSpeedKmh} mph</span>
                  </div>
                )}

                <div className="pointer-events-auto flex items-center gap-1.5">
                  {WEAPONS.map((w) => {
                    const active = hud.weapon === w.id;
                    const ammoVal = hud.ammo[w.id];
                    const maxVal = hud.maxAmmo[w.id];
                    const lvl =
                      w.id === 'slingshot'
                        ? hud.upgrades.slingshotLvl
                        : w.id === 'watergun'
                          ? hud.upgrades.watergunLvl
                          : hud.upgrades.nerfLvl;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => engineRef.current?.selectWeapon(w.id)}
                        className={`flex flex-col items-center justify-center w-[84px] py-1.5 px-1.5 rounded-lg border-2 transition-transform cursor-pointer ${
                          active
                            ? 'bg-[#FFFDF5] text-[#1E293B] border-[#1E293B] -translate-y-0.5 shadow-[0_4px_0_#1E293B]'
                            : 'bg-[#16202A]/85 text-[#F1F5F9] border-[#FFFDF5]/50 hover:bg-[#1E2D3B]'
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <span className="font-mono-num text-[10px] font-bold opacity-75">{w.keyNum}</span>
                          {w.id === 'slingshot' && <SlingshotIcon className="w-4 h-4" />}
                          {w.id === 'watergun' && <WaterGunIcon className="w-4 h-4" />}
                          {w.id === 'nerf' && <NerfIcon className="w-4 h-4" />}
                          <span className="font-mono-num text-[10px] font-extrabold text-[#D97706]">L{lvl}</span>
                        </div>
                        <span className="text-[10px] font-bold leading-tight mt-0.5 whitespace-nowrap">{w.label}</span>
                        <span className="text-[9px] font-semibold opacity-80 leading-tight whitespace-nowrap">
                          {w.shortMatch}
                        </span>
                        <span className="font-mono-num text-[10px] font-bold opacity-80 leading-none mt-0.5">
                          {ammoVal}/{maxVal}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud?.phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 bg-[#0F172A]/60 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF5] border-[4px] border-[#1E293B] rounded-2xl p-6 max-w-sm w-full shadow-[0_10px_0_#1E293B] text-[#1E293B] flex flex-col gap-4">
            <h2 className="font-display font-extrabold text-3xl text-center">Paused</h2>
            <div className="grid grid-cols-2 gap-2 text-center bg-[#F1F5F9] p-3 rounded-xl border border-[#CBD5E1]">
              <div>
                <div className="text-[11px] font-semibold text-[#475569]">Cash</div>
                <div className="font-mono-num font-bold text-xl text-[#15803D]">${hud.cash}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[#475569]">Missions</div>
                <div className="font-mono-num font-bold text-xl">
                  {hud.completedMissions.length}/{hud.totalMissions}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#475569] leading-relaxed text-center">
              Follow the floating golden arrow to glowing mission rings across all 16 blocks. Tap the green <strong>{hud.completedMissions.length}/{hud.totalMissions}</strong> button for the Missions Guide, upgrade blasters in <strong>Shop</strong>, and watch out—neighbors turn into zombies every 12 minutes at night!
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 rounded-xl bg-[#1F6F4A] hover:bg-[#195D3E] text-[#FFFDF5] font-display font-extrabold text-lg border-2 border-[#1E293B] shadow-[0_4px_0_#1E293B] cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.respawnHome()}
                className="w-full py-2 rounded-xl bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#1E293B] font-bold text-sm border-2 border-[#1E293B] cursor-pointer"
              >
                Warp Back Home
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.fullRestart()}
                className="w-full py-2 rounded-xl text-[#B91C1C] hover:bg-[#FEE2E2] font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset All Progress
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BLASTER & GEAR UPGRADE SHOP MODAL */}
      {hud?.phase === 'playing' && shopOpen && (
        <div
          className="pointer-events-auto fixed inset-0 bg-[#0F172A]/62 flex items-center justify-center p-4 z-30"
          onClick={() => setShopOpen(false)}
        >
          <div
            className="bg-[#FFFDF5] border-[4px] border-[#1E293B] rounded-2xl p-5 max-w-md w-full shadow-[0_10px_0_#1E293B] text-[#1E293B] flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#1F6F4A]" />
                <h2 className="font-display font-extrabold text-2xl leading-none">Upgrade Shop</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num font-extrabold text-lg text-[#15803D]">${hud.cash}</span>
                <button
                  type="button"
                  onClick={() => setShopOpen(false)}
                  aria-label="Close shop"
                  className="w-8 h-8 rounded-lg bg-[#E2E8F0] hover:bg-[#CBD5E1] border-2 border-[#1E293B] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {WEAPONS.map((w) => {
                const lvl =
                  w.id === 'slingshot'
                    ? hud.upgrades.slingshotLvl
                    : w.id === 'watergun'
                      ? hud.upgrades.watergunLvl
                      : hud.upgrades.nerfLvl;
                const maxed = lvl >= 3;
                const cost = lvl === 1 ? 35 : 70;
                const canAfford = !maxed && hud.cash >= cost;
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-3 bg-[#F8FAFC] border-2 border-[#CBD5E1] rounded-xl p-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-lg border-2 border-[#1E293B] flex items-center justify-center shrink-0 text-[#FFFDF5]"
                        style={{ backgroundColor: w.color }}
                      >
                        {w.id === 'slingshot' && <SlingshotIcon className="w-5 h-5" />}
                        {w.id === 'watergun' && <WaterGunIcon className="w-5 h-5" />}
                        {w.id === 'nerf' && <NerfIcon className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-extrabold text-sm leading-tight">
                            {w.label}
                          </span>
                          <span className="font-mono-num text-[11px] font-bold text-[#475569]">
                            Lv.{lvl}/3
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-[#334155] leading-snug">
                          {w.matchDesc}
                        </div>
                        <div className="text-[10px] text-[#64748B] leading-tight">
                          {w.lvlHint}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => engineRef.current?.buyUpgrade(w.id)}
                      className={`shrink-0 px-3 py-2 rounded-lg font-mono-num font-extrabold text-xs border-2 whitespace-nowrap ${
                        maxed
                          ? 'bg-[#DCFCE7] border-[#16A34A] text-[#15803D] cursor-default'
                          : canAfford
                            ? 'bg-[#FBBF24] hover:bg-[#FCD34D] border-[#1E293B] text-[#1E293B] shadow-[0_3px_0_#1E293B] cursor-pointer active:translate-y-0.5'
                            : 'bg-[#E2E8F0] border-[#94A3B8] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'MAX' : `$${cost}`}
                    </button>
                  </div>
                );
              })}

              {/* Turbo Pedals */}
              <div className="flex items-center justify-between gap-3 bg-[#F8FAFC] border-2 border-[#CBD5E1] rounded-xl p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-lg border-2 border-[#1E293B] bg-[#1F6F4A] flex items-center justify-center shrink-0 text-[#FDE047]">
                    <Zap className="w-5 h-5 fill-[#FDE047]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-extrabold text-sm leading-tight">
                      Turbo Pedals
                    </div>
                    <div className="text-[11px] font-semibold text-[#334155] leading-snug">
                      Faster bikes, scooters, skateboards &amp; sprint
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.upgrades.turboPedals || hud.cash < 50}
                  onClick={() => engineRef.current?.buyUpgrade('turbo')}
                  className={`shrink-0 px-3 py-2 rounded-lg font-mono-num font-extrabold text-xs border-2 whitespace-nowrap ${
                    hud.upgrades.turboPedals
                      ? 'bg-[#DCFCE7] border-[#16A34A] text-[#15803D] cursor-default'
                      : hud.cash >= 50
                        ? 'bg-[#FBBF24] hover:bg-[#FCD34D] border-[#1E293B] text-[#1E293B] shadow-[0_3px_0_#1E293B] cursor-pointer active:translate-y-0.5'
                        : 'bg-[#E2E8F0] border-[#94A3B8] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  {hud.upgrades.turboPedals ? 'OWNED' : '$50'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShopOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#1F6F4A] hover:bg-[#195D3E] text-[#FFFDF5] font-display font-extrabold text-base border-2 border-[#1E293B] shadow-[0_4px_0_#1E293B] cursor-pointer"
            >
              Back to Adams Block
            </button>
          </div>
        </div>
      )}

      {/* MISSIONS GUIDE MODAL */}
      {hud?.phase === 'playing' && missionsOpen && (
        <div
          className="pointer-events-auto fixed inset-0 bg-[#0F172A]/62 flex items-center justify-center p-4 z-30"
          onClick={() => setMissionsOpen(false)}
        >
          <div
            className="bg-[#FFFDF5] border-[4px] border-[#1E293B] rounded-2xl p-5 max-w-lg w-full shadow-[0_10px_0_#1E293B] text-[#1E293B] flex flex-col gap-3 max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-[#15803D]" />
                <h2 className="font-display font-extrabold text-2xl leading-none">Missions Guide</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num font-extrabold text-sm text-[#15803D]">
                  {hud.completedMissions.length}/{hud.totalMissions} Done
                </span>
                <button
                  type="button"
                  onClick={() => setMissionsOpen(false)}
                  aria-label="Close missions guide"
                  className="w-8 h-8 rounded-lg bg-[#E2E8F0] hover:bg-[#CBD5E1] border-2 border-[#1E293B] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="text-xs font-semibold text-[#475569] bg-[#F1F5F9] border border-[#CBD5E1] rounded-xl px-3 py-2 shrink-0 leading-snug">
              Tap <strong>Track</strong> on any mission and follow the <strong>golden 3D arrow</strong> around you to its glowing start ring. Day &amp; night switch every 12 minutes.
            </div>

            <div className="flex flex-col gap-2 overflow-y-auto pr-1">
              {hud.missionList.map((m) => {
                const isTracked = hud.trackedMissionId === m.id;
                const weaponHint =
                  m.recommendedWeapon === 'slingshot'
                    ? 'Best: Slingshot'
                    : m.recommendedWeapon === 'watergun'
                      ? 'Best: Water Gun'
                      : m.recommendedWeapon === 'nerf'
                        ? 'Best: Nerf'
                        : null;
                const rideHint =
                  m.recommendedVehicle === 'bike'
                    ? 'Ride: BMX Bike'
                    : m.recommendedVehicle === 'scooter'
                      ? 'Ride: Scooter'
                      : m.recommendedVehicle === 'skateboard'
                        ? 'Ride: Skateboard'
                        : null;
                return (
                  <div
                    key={m.id}
                    className={`flex items-start justify-between gap-3 rounded-xl p-3 border-2 ${
                      m.active
                        ? 'bg-[#FEFCE8] border-[#F59E0B]'
                        : m.completed
                          ? 'bg-[#F0FDF4] border-[#86EFAC]'
                          : isTracked
                            ? 'bg-[#EFF6FF] border-[#3B82F6]'
                            : 'bg-[#F8FAFC] border-[#CBD5E1]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="font-display font-extrabold text-sm leading-tight text-[#1E293B]">
                          {m.title}
                        </span>
                        <span className="font-mono-num text-[11px] font-extrabold text-[#15803D]">
                          ${m.rewardCash}
                        </span>
                        {m.active && (
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#B45309]">
                            Active
                          </span>
                        )}
                        {m.completed && !m.active && (
                          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#15803D]">
                            Done
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-[#475569] mt-0.5">
                        {m.blockName} · {m.shortGoal}
                      </div>
                      <div className="text-[11px] text-[#334155] mt-1 leading-snug">
                        {m.howTo}
                      </div>
                      {(weaponHint || rideHint) && (
                        <div className="text-[10px] font-bold text-[#0369A1] mt-1">
                          {[weaponHint, rideHint].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    {!m.completed && !m.active && (
                      <button
                        type="button"
                        onClick={() => {
                          engineRef.current?.trackMission(m.id);
                          setMissionsOpen(false);
                        }}
                        className={`shrink-0 px-2.5 py-1.5 rounded-lg font-display font-extrabold text-xs border-2 flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          isTracked
                            ? 'bg-[#3B82F6] border-[#1E3A8A] text-[#FFFDF5]'
                            : 'bg-[#FBBF24] hover:bg-[#FCD34D] border-[#1E293B] text-[#1E293B] shadow-[0_3px_0_#1E293B] active:translate-y-0.5'
                        }`}
                      >
                        <Navigation className="w-3 h-3" />
                        <span>{isTracked ? 'Tracked' : 'Track'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setMissionsOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#1F6F4A] hover:bg-[#195D3E] text-[#FFFDF5] font-display font-extrabold text-base border-2 border-[#1E293B] shadow-[0_4px_0_#1E293B] cursor-pointer shrink-0"
            >
              Back to Adams Block
            </button>
          </div>
        </div>
      )}

      {/* CHARACTER CUSTOMIZATION PANEL (Side-docked so your live 3D kid spins cleanly beside it!) */}
      {hud?.phase === 'playing' && styleOpen && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-end p-3 sm:p-5 z-30">
          <div className="pointer-events-auto bg-[#FFFDF5] border-[4px] border-[#1E293B] rounded-2xl p-4 w-full max-w-[300px] sm:max-w-[330px] max-h-[88vh] overflow-y-auto shadow-[0_10px_0_#1E293B] text-[#1E293B] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shirt className="w-5 h-5 text-[#0284C7]" />
                <h2 className="font-display font-extrabold text-xl leading-none">Character Style</h2>
              </div>
              <button
                type="button"
                onClick={() => setStyleOpen(false)}
                aria-label="Close style panel"
                className="w-8 h-8 rounded-lg bg-[#E2E8F0] hover:bg-[#CBD5E1] border-2 border-[#1E293B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Hats */}
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#475569]">Hat</div>
              <div className="flex flex-wrap gap-1.5">
                {HAT_STYLES.map((h) => {
                  const active = hud.appearance.hatStyle === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => engineRef.current?.updateAppearance({ hatStyle: h.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border-2 cursor-pointer ${
                        active ? 'bg-[#1E293B] text-[#FFFDF5] border-[#1E293B]' : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      {h.label}
                    </button>
                  );
                })}
              </div>
              {hud.appearance.hatStyle !== 'none' && (
                <div className="flex gap-1.5 pt-0.5">
                  {HAT_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      aria-label={`Hat color ${col}`}
                      onClick={() => engineRef.current?.updateAppearance({ hatColor: col })}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        hud.appearance.hatColor === col ? 'border-[#1E293B] scale-110' : 'border-[#CBD5E1]'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Sunglasses */}
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#475569]">Sunglasses</div>
              <div className="flex flex-wrap gap-1.5">
                {GLASSES_STYLES.map((gl) => {
                  const active = hud.appearance.glassesStyle === gl.id;
                  return (
                    <button
                      key={gl.id}
                      type="button"
                      onClick={() => engineRef.current?.updateAppearance({ glassesStyle: gl.id })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border-2 cursor-pointer ${
                        active ? 'bg-[#1E293B] text-[#FFFDF5] border-[#1E293B]' : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      {gl.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tops: Jersey / Polo / Tee */}
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#475569]">Shirt</div>
              <div className="flex flex-wrap gap-1.5">
                {TOP_STYLES.map((t) => {
                  const active = hud.appearance.topStyle === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => engineRef.current?.updateAppearance({ topStyle: t.id })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border-2 cursor-pointer ${
                        active ? 'bg-[#1E293B] text-[#FFFDF5] border-[#1E293B]' : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1.5 pt-0.5">
                {TOP_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-label={`Shirt color ${col}`}
                    onClick={() => engineRef.current?.updateAppearance({ topColor: col })}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      hud.appearance.topColor === col ? 'border-[#1E293B] scale-110' : 'border-[#CBD5E1]'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            {/* Bottoms: Jeans / Shorts */}
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#475569]">Bottoms</div>
              <div className="flex flex-wrap gap-1.5">
                {BOTTOM_STYLES.map((bt) => {
                  const active = hud.appearance.bottomStyle === bt.id;
                  return (
                    <button
                      key={bt.id}
                      type="button"
                      onClick={() => engineRef.current?.updateAppearance({ bottomStyle: bt.id })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border-2 cursor-pointer ${
                        active ? 'bg-[#1E293B] text-[#FFFDF5] border-[#1E293B]' : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      {bt.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1.5 pt-0.5">
                {BOTTOM_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-label={`Bottoms color ${col}`}
                    onClick={() => engineRef.current?.updateAppearance({ bottomColor: col })}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      hud.appearance.bottomColor === col ? 'border-[#1E293B] scale-110' : 'border-[#CBD5E1]'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            {/* Sneakers */}
            <div className="flex flex-col gap-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#475569]">Sneakers</div>
              <div className="grid grid-cols-3 gap-1.5">
                {SNEAKERS.map((sn) => {
                  const active = hud.appearance.sneakerColor === sn.color;
                  return (
                    <button
                      key={sn.label}
                      type="button"
                      onClick={() =>
                        engineRef.current?.updateAppearance({
                          sneakerColor: sn.color,
                          sneakerSoleColor: sn.sole,
                        })
                      }
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold border-2 cursor-pointer ${
                        active ? 'bg-[#1E293B] text-[#FFFDF5] border-[#1E293B]' : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border"
                        style={{ backgroundColor: sn.color, borderColor: sn.sole }}
                      />
                      <span className="truncate">{sn.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStyleOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#1F6F4A] hover:bg-[#195D3E] text-[#FFFDF5] font-display font-extrabold text-base border-2 border-[#1E293B] shadow-[0_4px_0_#1E293B] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* SOAKED! (Kid-Friendly Busted/Wasted Screen) */}
      {hud?.phase === 'soaked' && (
        <div className="pointer-events-auto fixed inset-0 bg-[#0C4A6E]/70 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF5] border-[4px] border-[#1E293B] rounded-2xl p-6 max-w-sm w-full shadow-[0_10px_0_#1E293B] text-center flex flex-col gap-4">
            <h2 className="font-display font-extrabold text-4xl text-[#0284C7]">SOAKED!</h2>
            <p className="text-sm text-[#334155]">
              Got splashed by {hud.soakedBy ?? 'rival kids'}! Time to grab a dry towel back on Adams Block.
            </p>
            <div className="font-mono-num text-sm font-bold text-[#15803D]">
              You keep all your cash (${hud.cash}) and completed missions!
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.respawnHome()}
              className="w-full py-3 rounded-xl bg-[#FBBF24] hover:bg-[#FCD34D] text-[#1E293B] font-display font-extrabold text-lg border-2 border-[#1E293B] shadow-[0_4px_0_#1E293B] cursor-pointer"
            >
              Respawn on Adams Block
            </button>
          </div>
        </div>
      )}

      {/* VICTORY MODAL (All Missions Cleared!) */}
      {hud?.phase === 'victory' && (
        <div className="pointer-events-auto fixed inset-0 bg-[#0F172A]/68 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF5] border-[4px] border-[#1E293B] rounded-2xl p-6 max-w-md w-full shadow-[0_10px_0_#1E293B] text-center flex flex-col gap-4">
            <div className="text-xs font-mono-num font-bold text-[#B45309]">
              ALL {hud.totalMissions} MISSIONS COMPLETE
            </div>
            <h2 className="font-display font-extrabold text-3xl text-[#1E293B]">
              King of Adams Block!
            </h2>
            <div className="grid grid-cols-2 gap-3 bg-[#F1F5F9] p-3.5 rounded-xl border border-[#CBD5E1]">
              <div>
                <div className="text-xs text-[#475569] font-semibold">Total Cash</div>
                <div className="font-mono-num font-extrabold text-2xl text-[#15803D]">${hud.cash}</div>
              </div>
              <div>
                <div className="text-xs text-[#475569] font-semibold">Score</div>
                <div className="font-mono-num font-extrabold text-2xl text-[#1E293B]">{hud.score}</div>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.keepExploring()}
                className="w-full py-3 rounded-xl bg-[#1F6F4A] hover:bg-[#195D3E] text-[#FFFDF5] font-display font-extrabold text-lg border-2 border-[#1E293B] shadow-[0_4px_0_#1E293B] cursor-pointer"
              >
                Keep Exploring
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.fullRestart()}
                className="w-full py-2 rounded-xl bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#1E293B] font-bold text-sm border-2 border-[#1E293B] cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
