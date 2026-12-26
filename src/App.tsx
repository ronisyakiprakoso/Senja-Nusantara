import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Compass,
  Lightbulb,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SkipForward,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { IdeaDeckModal } from './components/IdeaDeckModal';
import { ArchipelagoGame } from './game/ArchipelagoGame';
import type { HudSnapshot, StorySubtitle, TimePreset } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  timePreset: 'senja',
  beaconsLit: 0,
  totalBeacons: 5,
  pearlsCollected: 0,
  totalPearls: 12,
  elapsedSec: 0,
  energy: 100,
  hullHp: 3,
  maxHullHp: 3,
  speedKnots: 0,
  headingDeg: 68,
  nearBeaconName: null,
  activeRegion: 'Pulau Mercusuar',
  muted: false,
  freeExplore: false,
  markers: [],
  toast: null,
  subtitle: null,
  act1Progress: 0,
  chaseProgress: 0,
  tideGapMeters: 38,
  bellLieActive: false,
  parryReady: true,
  parryWindowActive: false,
  parryCount: 0,
  checkpointLabel: 'Checkpoint 1 · Dermaga',
  chapterTitle: 'Matahari yang Dicuri',
  gameoverReason: '',
  controlHint: null,
};

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const TIME_META: Record<TimePreset, { label: string }> = {
  siang: { label: 'Siang' },
  senja: { label: 'Senja' },
  malam: { label: 'Malam' },
  kelam: { label: 'Kelam' },
};

function TitleWordmark() {
  return (
    <svg
      viewBox="0 0 560 132"
      className="h-auto w-[min(86vw,510px)] select-none"
      role="img"
      aria-label="Senja Nusantara"
    >
      <g transform="translate(280, 26)">
        <path
          d="M-64 6 H-18 M18 6 H64"
          stroke="#f3cf85"
          strokeWidth="1.5"
          strokeOpacity="0.85"
          strokeLinecap="round"
        />
        <circle cx="0" cy="6" r="10" fill="none" stroke="#f3cf85" strokeWidth="1.8" />
        <path d="M0 -11 L3 -3 L0 1 L-3 -3 Z" fill="#f3cf85" />
        <circle cx="0" cy="6" r="3.2" fill="#f8e5b2" />
      </g>

      <text
        x="280"
        y="86"
        textAnchor="middle"
        fill="#fcf6e9"
        stroke="#1c2a33"
        strokeWidth="3.5"
        strokeOpacity="0.45"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'Cinzel', Georgia, serif",
          fontSize: '50px',
          fontWeight: 700,
          letterSpacing: '0.14em',
        }}
      >
        SENJA
      </text>
      <text
        x="280"
        y="118"
        textAnchor="middle"
        fill="#f3cf85"
        stroke="#1c2a33"
        strokeWidth="2.8"
        strokeOpacity="0.55"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'Cinzel', Georgia, serif",
          fontSize: '21px',
          fontWeight: 600,
          letterSpacing: '0.42em',
        }}
      >
        NUSANTARA
      </text>
    </svg>
  );
}

function BeaconIcon({ lit }: { lit?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none">
      <path d="M12 2L14.8 7.5L12 10L9.2 7.5L12 2Z" fill={lit ? '#ffda78' : '#8b9aa3'} />
      <path
        d="M7 13H17L19 20H5L7 13Z"
        stroke={lit ? '#f6cf70' : '#b7c2c8'}
        strokeWidth="1.6"
        fill={lit ? 'rgba(255,210,104,0.22)' : 'none'}
      />
      <path d="M9.5 13V10H14.5V13" stroke={lit ? '#f6cf70' : '#b7c2c8'} strokeWidth="1.6" />
    </svg>
  );
}

function PearlIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none">
      <circle cx="12" cy="12" r="5.5" fill="#6ef0e3" stroke="#e9fffc" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="9" stroke="#e8a84a" strokeWidth="1.2" strokeDasharray="3 3" />
    </svg>
  );
}

function SubtitleBanner({ subtitle }: { subtitle: StorySubtitle }) {
  const accent =
    subtitle.isLieHint
      ? '#ff6e4d'
      : subtitle.speaker === 'arka'
      ? '#7cefe4'
      : subtitle.speaker === 'sekar'
      ? '#ff9d6e'
      : subtitle.speaker === 'lonceng'
      ? '#f3cf85'
      : subtitle.speaker === 'warga'
      ? '#8ae6dc'
      : subtitle.speaker === 'kakek'
      ? '#ffd88a'
      : '#e2a88c';

  return (
    <div
      className="mx-auto max-w-xl rounded-xl border px-5 py-3 text-center shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
      style={{
        backgroundColor: 'rgba(11, 20, 29, 0.88)',
        borderColor: subtitle.isLieHint ? 'rgba(255,105,70,0.72)' : 'rgba(243,207,133,0.36)',
      }}
    >
      <div
        className="mb-1 flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em]"
        style={{ color: accent }}
      >
        {subtitle.speaker === 'lonceng' && <Bell className="h-3 w-3" />}
        <span>{subtitle.speakerLabel}</span>
      </div>
      <p className="text-sm font-medium leading-relaxed text-[#f8f1e2] sm:text-[15px]">
        {subtitle.text}
      </p>
    </div>
  );
}

function CompassBar({ hud }: { hud: HudSnapshot }) {
  const cardinals: { label: string; deg: number }[] = [
    { label: 'U', deg: 0 },
    { label: 'T', deg: 90 },
    { label: 'S', deg: 180 },
    { label: 'B', deg: 270 },
  ];
  const halfFov = 78;
  const degDiff = (targetDeg: number, refDeg: number) =>
    ((targetDeg - refDeg + 540) % 360) - 180;

  return (
    <div
      className="relative h-9 w-[min(78vw,380px)] overflow-hidden rounded-full border border-[#f6efe2]/20"
      style={{ backgroundColor: 'rgba(13, 28, 38, 0.76)' }}
    >
      <div className="absolute top-0 left-1/2 h-2 w-0.5 -translate-x-1/2 bg-[#f3cf85]" />
      {cardinals.map((c) => {
        const diff = degDiff(c.deg, hud.headingDeg);
        if (Math.abs(diff) > halfFov) return null;
        const pct = 50 + (diff / halfFov) * 46;
        return (
          <span
            key={c.label}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[11px] font-semibold tracking-wider text-[#f6efe2]/65"
            style={{ left: `${pct}%` }}
          >
            {c.label}
          </span>
        );
      })}
      {hud.markers.map((m) => {
        const relDeg = (m.relAngle * 180) / Math.PI;
        const clamped = Math.max(-halfFov, Math.min(halfFov, relDeg));
        const pct = 50 + (clamped / halfFov) * 46;
        if (m.type === 'safe') {
          return (
            <div
              key={m.id}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${pct}%` }}
            >
              <div className="flex h-5 w-5 items-center justify-center rounded-full border border-[#ffe290] bg-[#3b2914]">
                <Compass className="h-3 w-3 text-[#ffe290]" />
              </div>
            </div>
          );
        }
        if (m.type === 'beacon') {
          if (m.lit) return null;
          return (
            <div
              key={m.id}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${pct}%` }}
              title={m.label}
            >
              <div className="flex h-5 w-5 items-center justify-center rounded-full border border-[#f3cf85]/80 bg-[#1a2e38]">
                <span className="h-2 w-2 rotate-45 bg-[#ffcf6e]" />
              </div>
            </div>
          );
        }
        return (
          <div
            key={m.id}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${pct}%` }}
          >
            <span className="block h-2 w-2 rounded-full bg-[#6ef0e3]" />
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<ArchipelagoGame | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showIdeas, setShowIdeas] = useState(false);

  const touchStateRef = useRef({ steer: 0, throttle: 0, boost: false });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const game = new ArchipelagoGame(el, (snap) => {
      setHud(snap);
    });
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const updateTouch = (patch: Partial<typeof touchStateRef.current>) => {
    touchStateRef.current = { ...touchStateRef.current, ...patch };
    const t = touchStateRef.current;
    gameRef.current?.setTouchInput(t.steer, t.throttle, t.boost);
  };

  const timeIcon =
    hud.timePreset === 'siang' ? (
      <Sun className="h-4 w-4 text-[#ffd982]" />
    ) : hud.timePreset === 'senja' ? (
      <Sunset className="h-4 w-4 text-[#ff9f66]" />
    ) : (
      <Moon className="h-4 w-4 text-[#9bc9ff]" />
    );

  const dangerHigh = hud.tideGapMeters < 22;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#16303d]">
      {/* Isolated full-viewport WebGL canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* TITLE SCREEN */}
      {hud.phase === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-8 sm:py-10">
          <div className="mt-2 flex flex-col items-center">
            <TitleWordmark />
            <p className="mt-2 text-center text-xs font-medium tracking-[0.22em] text-[#fcf3df]/90 uppercase drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
              Matahari yang Dicuri · Menit 0–5
            </p>
          </div>

          <div className="pointer-events-auto flex flex-col items-center gap-4">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => gameRef.current?.startStory()}
                className="flex cursor-pointer items-center gap-2.5 rounded-full border border-[#fce09c]/65 bg-[#e09d3e] px-8 py-3 text-sm font-bold uppercase tracking-[0.18em] text-[#13222c] shadow-[0_10px_28px_rgba(0,0,0,0.42)] transition-colors hover:bg-[#f0b457] active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                Mulai Kisah
              </button>

              <button
                type="button"
                onClick={() => gameRef.current?.enterFreeExplore()}
                className="flex cursor-pointer items-center gap-2 rounded-full border border-[#f6efe2]/35 px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f6efe2] shadow-[0_8px_22px_rgba(0,0,0,0.28)] transition-colors hover:border-[#6ef0e3]/70 hover:text-[#a8f7ee]"
                style={{ backgroundColor: 'rgba(14, 30, 41, 0.78)' }}
              >
                <Compass className="h-4 w-4 text-[#6ef0e3]" />
                Jelajah Bebas
              </button>

              <button
                type="button"
                onClick={() => setShowIdeas(true)}
                className="flex cursor-pointer items-center gap-2 rounded-full border border-[#f6efe2]/30 px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f6efe2] shadow-[0_8px_22px_rgba(0,0,0,0.28)] transition-colors hover:border-[#e8a84a]/75 hover:text-[#f8d78e]"
                style={{ backgroundColor: 'rgba(14, 30, 41, 0.78)' }}
              >
                <Lightbulb className="h-4 w-4 text-[#f3cf85]" />
                Ide Lain
              </button>
            </div>

            <div
              className="rounded-full px-4 py-1.5 text-[11px] font-medium tracking-wider text-[#f3ebd8]/90"
              style={{ backgroundColor: 'rgba(12, 26, 36, 0.56)' }}
            >
              WASD Kemudi · Shift Angin Cepat · E Lonceng (Ungkap & Tangkis) · Space Lompat · Esc Jeda
            </div>
          </div>
        </div>
      )}

      {/* OPENING CINEMATIC OVERLAY (letterbox + live subtitles + skip) */}
      {hud.phase === 'intro' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
          {/* Top cinematic bar */}
          <div
            className="flex h-14 items-center justify-between px-5 sm:h-16 sm:px-8"
            style={{ backgroundColor: 'rgba(6, 10, 16, 0.88)' }}
          >
            <span className="font-display text-xs tracking-[0.26em] text-[#f3cf85]/85 uppercase">
              Matahari Berhenti · Batara Kelam
            </span>
            <button
              type="button"
              onClick={() => gameRef.current?.skipIntroToChase()}
              className="pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f6efe2]/30 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#f3ebd8] transition-colors hover:border-[#f3cf85] hover:text-[#f3cf85]"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Lewati
            </button>
          </div>

          {/* Bottom cinematic bar & live dialogue */}
          <div
            className="flex min-h-24 flex-col items-center justify-center px-4 py-4 sm:min-h-28"
            style={{ backgroundColor: 'rgba(6, 10, 16, 0.90)' }}
          >
            {hud.subtitle && <SubtitleBanner subtitle={hud.subtitle} />}
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING / ACT 1 / CHASE HUD */}
      {(hud.phase === 'playing' || hud.phase === 'act1_follow' || hud.phase === 'chase') && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-5">
          {/* Top Row */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left Status Cluster */}
            <div className="flex flex-col gap-1.5">
              {hud.phase === 'chase' ? (
                <div
                  className="flex items-center gap-2 rounded-full border border-[#ff7c57]/45 px-3.5 py-1.5"
                  style={{ backgroundColor: 'rgba(24, 15, 22, 0.82)' }}
                >
                  {Array.from({ length: hud.maxHullHp }).map((_, i) => (
                    <Shield
                      key={i}
                      className={`h-4 w-4 ${
                        i < hud.hullHp
                          ? 'fill-[#f3cf85]/30 text-[#f3cf85]'
                          : 'text-[#6a5b62]'
                      }`}
                    />
                  ))}
                  <span className="ml-1 tabular-nums text-[11px] font-bold uppercase tracking-wider text-[#ffc9b3]">
                    -{hud.tideGapMeters}m
                  </span>
                </div>
              ) : hud.phase === 'act1_follow' ? (
                <div
                  className="flex items-center gap-2 rounded-full border border-[#f3cf85]/45 px-3.5 py-1.5"
                  style={{ backgroundColor: 'rgba(13, 28, 38, 0.8)' }}
                >
                  <BeaconIcon lit />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#f8e2a6]">
                    Dermaga Kakek
                  </span>
                </div>
              ) : (
                <div
                  className="flex items-center gap-3.5 rounded-full border border-[#f6efe2]/20 px-4 py-1.5"
                  style={{ backgroundColor: 'rgba(13, 28, 38, 0.76)' }}
                >
                  <div className="flex items-center gap-1.5" title="Suar Kuno Menyala">
                    <BeaconIcon lit={hud.beaconsLit > 0} />
                    <span className="tabular-nums text-sm font-bold text-[#f8e6b4]">
                      {hud.beaconsLit}
                    </span>
                    <span className="tabular-nums text-xs text-[#b8b1a2]">/{hud.totalBeacons}</span>
                  </div>
                  <span className="h-3.5 w-px bg-[#f6efe2]/20" />
                  <div className="flex items-center gap-1.5" title="Mutiara Surya">
                    <PearlIcon />
                    <span className="tabular-nums text-sm font-bold text-[#a9f7ef]">
                      {hud.pearlsCollected}
                    </span>
                    <span className="tabular-nums text-xs text-[#b8b1a2]">/{hud.totalPearls}</span>
                  </div>
                </div>
              )}

              <span className="pl-2 text-[11px] font-semibold tracking-wider text-[#f8f1e2]/92 drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
                {hud.activeRegion}
              </span>
            </div>

            {/* Top-Center: Act 1 / Chase Progress Bar OR Compass */}
            <div className="hidden sm:flex sm:flex-col sm:items-center sm:gap-1.5">
              {hud.phase === 'chase' ? (
                <div
                  className="flex w-[320px] flex-col gap-1 rounded-full border px-4 py-1.5"
                  style={{
                    backgroundColor: 'rgba(16, 18, 28, 0.82)',
                    borderColor: dangerHigh ? 'rgba(255,94,62,0.75)' : 'rgba(243,207,133,0.32)',
                  }}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                    <span className={dangerHigh ? 'text-[#ff7854]' : 'text-[#d99d8e]'}>
                      Air Pasang Hitam
                    </span>
                    <span className="text-[#f8d88e]">Teluk Aman</span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#f6efe2]/15">
                    <div
                      className="h-full rounded-full transition-all duration-100"
                      style={{
                        width: `${Math.max(4, Math.round(hud.chaseProgress * 100))}%`,
                        backgroundColor: dangerHigh ? '#ff6442' : '#f0b84f',
                      }}
                    />
                  </div>
                </div>
              ) : hud.phase === 'act1_follow' ? (
                <div
                  className="flex w-[280px] flex-col gap-1 rounded-full border border-[#f3cf85]/35 px-4 py-1.5"
                  style={{ backgroundColor: 'rgba(13, 28, 38, 0.8)' }}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-[#d6e0e4]">Matahari Berhenti</span>
                    <span className="text-[#f8d88e]">Dermaga</span>
                  </div>
                  <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#f6efe2]/15">
                    <div
                      className="h-full rounded-full bg-[#f3cf85] transition-all duration-100"
                      style={{ width: `${Math.max(5, Math.round(hud.act1Progress * 100))}%` }}
                    />
                  </div>
                </div>
              ) : (
                <CompassBar hud={hud} />
              )}
            </div>

            {/* Top-Right Utility Buttons */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {hud.phase === 'act1_follow' && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.skipIntroToChase()}
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#f6efe2]/25 px-3 text-[11px] font-semibold text-[#f3ebd8] transition-colors hover:border-[#f3cf85]/75 hover:text-[#f3cf85]"
                  style={{ backgroundColor: 'rgba(13, 28, 38, 0.76)' }}
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Lewati</span>
                </button>
              )}
              {hud.phase === 'playing' && (
                <button
                  type="button"
                  onClick={() => gameRef.current?.cycleTimePreset()}
                  title={`Waktu: ${TIME_META[hud.timePreset].label} (T)`}
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#f6efe2]/20 px-3 text-[11px] font-semibold text-[#f3ebd8] transition-colors hover:border-[#e8a84a]/65"
                  style={{ backgroundColor: 'rgba(13, 28, 38, 0.76)' }}
                >
                  {timeIcon}
                  <span className="hidden md:inline">{TIME_META[hud.timePreset].label}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => gameRef.current?.toggleMute()}
                aria-label="Suara"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#f6efe2]/20 text-[#f3ebd8] transition-colors hover:border-[#e8a84a]/65"
                style={{ backgroundColor: 'rgba(13, 28, 38, 0.76)' }}
              >
                {hud.muted ? (
                  <VolumeX className="h-4 w-4 text-[#d67a63]" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => gameRef.current?.togglePause()}
                aria-label="Jeda"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#f6efe2]/20 text-[#f3ebd8] transition-colors hover:border-[#e8a84a]/65"
                style={{ backgroundColor: 'rgba(13, 28, 38, 0.76)' }}
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mobile Compass */}
          <div className="absolute top-16 left-1/2 -translate-x-1/2 sm:hidden">
            <CompassBar hud={hud} />
          </div>

          {/* Brief Toast */}
          {hud.toast && !hud.subtitle && (
            <div className="mx-auto mb-auto mt-3 flex flex-col items-center">
              <div
                className="rounded-xl border border-[#e8a84a]/45 px-5 py-2 text-center shadow-lg"
                style={{ backgroundColor: 'rgba(14, 29, 39, 0.84)' }}
              >
                <div className="font-display text-sm font-semibold tracking-wider text-[#f8d88e]">
                  {hud.toast.title}
                </div>
                <div className="text-[11px] text-[#e5dcc9]/90">{hud.toast.subtitle}</div>
              </div>
            </div>
          )}

          {/* Bottom Cluster: Live Subtitle Banner + Control Hint + Wind Energy Gauge */}
          <div className="flex flex-col items-center gap-2">
            {hud.subtitle && <SubtitleBanner subtitle={hud.subtitle} />}

            {hud.controlHint && (hud.phase === 'act1_follow' || hud.phase === 'chase') && (
              <div
                className="flex items-center gap-1.5 rounded-full border px-4 py-1 text-[11px] font-bold tracking-wider"
                style={{
                  backgroundColor: hud.parryWindowActive
                    ? 'rgba(72, 26, 18, 0.92)'
                    : 'rgba(13, 28, 38, 0.78)',
                  borderColor: hud.parryWindowActive
                    ? 'rgba(255, 130, 82, 0.85)'
                    : 'rgba(243, 207, 133, 0.35)',
                  color: hud.parryWindowActive ? '#ffe099' : '#f3ebd8',
                }}
              >
                <Bell className="h-3.5 w-3.5 text-[#f3cf85]" />
                <span>{hud.controlHint}</span>
              </div>
            )}

            {hud.nearBeaconName && hud.phase === 'playing' && (
              <div
                className="rounded-full border border-[#f3cf85]/60 px-4 py-1 text-xs font-semibold tracking-wider text-[#fde5a2]"
                style={{ backgroundColor: 'rgba(20, 35, 44, 0.84)' }}
              >
                Tekan E · Nyalakan {hud.nearBeaconName}
              </div>
            )}

            <div
              className="flex items-center gap-3 rounded-full border border-[#f6efe2]/20 px-4 py-1.5"
              style={{ backgroundColor: 'rgba(13, 28, 38, 0.72)' }}
            >
              <Wind className="h-3.5 w-3.5 text-[#7ef0e4]" />
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#f6efe2]/15">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${hud.energy}%`,
                    backgroundColor: hud.energy > 25 ? '#6ee8dc' : '#e57b5b',
                  }}
                />
              </div>
              <span className="tabular-nums text-[11px] font-semibold text-[#e6dfd0]">
                {hud.speedKnots} kn
              </span>
            </div>
          </div>

          {/* Mobile Touch Controls */}
          <div className="pointer-events-auto fixed bottom-16 left-4 flex items-center gap-2 md:hidden">
            <button
              type="button"
              onPointerDown={() => updateTouch({ steer: 1, throttle: 1 })}
              onPointerUp={() => updateTouch({ steer: 0, throttle: 0 })}
              onPointerLeave={() => updateTouch({ steer: 0, throttle: 0 })}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#f6efe2]/25 text-lg font-bold text-[#f6efe2]"
              style={{ backgroundColor: 'rgba(13, 28, 38, 0.68)' }}
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => updateTouch({ throttle: 1, steer: 0 })}
              onPointerUp={() => updateTouch({ throttle: 0 })}
              onPointerLeave={() => updateTouch({ throttle: 0 })}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#f6efe2]/25 text-lg font-bold text-[#f6efe2]"
              style={{ backgroundColor: 'rgba(13, 28, 38, 0.68)' }}
            >
              ▲
            </button>
            <button
              type="button"
              onPointerDown={() => updateTouch({ steer: -1, throttle: 1 })}
              onPointerUp={() => updateTouch({ steer: 0, throttle: 0 })}
              onPointerLeave={() => updateTouch({ steer: 0, throttle: 0 })}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#f6efe2]/25 text-lg font-bold text-[#f6efe2]"
              style={{ backgroundColor: 'rgba(13, 28, 38, 0.68)' }}
            >
              ▶
            </button>
          </div>
          <div className="pointer-events-auto fixed bottom-16 right-4 flex items-center gap-2 md:hidden">
            <button
              type="button"
              onPointerDown={() => updateTouch({ boost: true, throttle: 1 })}
              onPointerUp={() => updateTouch({ boost: false, throttle: 0 })}
              onPointerLeave={() => updateTouch({ boost: false, throttle: 0 })}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#6ee8dc]/50 text-[#86f7ec]"
              style={{ backgroundColor: 'rgba(13, 28, 38, 0.68)' }}
              aria-label="Angin Cepat"
            >
              <Wind className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => gameRef.current?.triggerHornAction()}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#f3cf85]/60 text-[#fde298]"
              style={{ backgroundColor: 'rgba(13, 28, 38, 0.68)' }}
              aria-label="Lonceng"
            >
              <Bell className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* BABAK 1 EPILOGUE: DESA TANPA BAYANGAN */}
      {hud.phase === 'chapter_clear' && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-5 sm:p-8">
          <div className="mx-auto mt-4 text-center">
            <span className="rounded-full border border-[#f3cf85]/50 bg-[#14232d]/85 px-4 py-1 font-display text-xs tracking-[0.22em] text-[#f8d88e] uppercase">
              Menit 0–5 Selesai · Suar 1/5 Menyala
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-wider text-[#fcf4e3] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] sm:text-3xl">
              Air Pasang Hitam
            </h2>
            {hud.parryCount > 0 && (
              <p className="mt-1 text-xs font-medium tracking-wider text-[#8ae6dc]">
                {hud.parryCount}× Tangkisan Lonceng Berhasil
              </p>
            )}
          </div>

          <div className="pointer-events-auto mx-auto flex w-full max-w-xl flex-col items-center gap-4">
            {hud.subtitle && <SubtitleBanner subtitle={hud.subtitle} />}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => gameRef.current?.enterFreeExplore()}
                className="flex cursor-pointer items-center gap-2 rounded-full bg-[#e09d3e] px-7 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-[#13222c] shadow-lg hover:bg-[#f0b457]"
              >
                <Compass className="h-4 w-4" />
                Lanjut Jelajah Kepulauan
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.startStory()}
                className="flex cursor-pointer items-center gap-2 rounded-full border border-[#f6efe2]/30 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#f3ebd8] hover:border-[#f3cf85]"
                style={{ backgroundColor: 'rgba(13, 28, 38, 0.85)' }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ulangi Pembuka
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL (Black Tide Escape failed) */}
      {hud.phase === 'gameover' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(12, 8, 14, 0.72)' }}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#ff6b4a]/55 p-6 text-center shadow-2xl"
            style={{ backgroundColor: 'rgba(20, 18, 28, 0.96)' }}
          >
            <h2 className="font-display text-2xl font-bold tracking-wider text-[#ff987d]">
              Tertelan Ombak
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#e2d6d0]">
              {hud.gameoverReason}
            </p>
            <p className="mt-1 text-[11px] font-semibold tracking-wider text-[#f3cf85]/90">
              {hud.checkpointLabel}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => gameRef.current?.retryChase()}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#e09d3e] py-2.5 text-sm font-bold uppercase tracking-wider text-[#13222c] hover:bg-[#f0b457]"
              >
                <RotateCcw className="h-4 w-4" />
                Ulangi dari Checkpoint
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.returnToTitle()}
                className="cursor-pointer py-1.5 text-xs text-[#bfb0b0] hover:text-white"
              >
                Kembali ke Layar Judul
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'paused' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(9, 20, 28, 0.62)' }}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#e8a84a]/40 p-6 text-center shadow-2xl"
            style={{ backgroundColor: 'rgba(16, 31, 41, 0.94)' }}
          >
            <h2 className="font-display text-2xl font-bold tracking-wider text-[#f8e6b4]">
              Pelayaran Dijeda
            </h2>
            <p className="mt-1 text-xs text-[#c7beab]">{hud.activeRegion}</p>

            <div className="my-5 grid grid-cols-3 gap-2 rounded-xl border border-[#f6efe2]/10 bg-[#0d1c26]/65 p-3">
              <div>
                <div className="tabular-nums text-lg font-bold text-[#f8d88e]">
                  {hud.beaconsLit}/{hud.totalBeacons}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#b7ae9c]">Suar</div>
              </div>
              <div>
                <div className="tabular-nums text-lg font-bold text-[#7ef0e4]">
                  {hud.pearlsCollected}/{hud.totalPearls}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#b7ae9c]">Mutiara</div>
              </div>
              <div>
                <div className="tabular-nums text-lg font-bold text-[#f6efe2]">
                  {formatClock(hud.elapsedSec)}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#b7ae9c]">Waktu</div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => gameRef.current?.resumeGame()}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#e09d3e] py-2.5 text-sm font-bold uppercase tracking-wider text-[#13222c] hover:bg-[#f0b457]"
              >
                <Play className="h-4 w-4 fill-current" />
                Lanjutkan
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.startStory()}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#f6efe2]/20 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#f3ebd8] hover:border-[#e8a84a]/60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ulangi Prolog & Pelarian
              </button>
              <button
                type="button"
                onClick={() => setShowIdeas(true)}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#f6efe2]/15 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#f3cf85] hover:border-[#e8a84a]/60"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                Lihat Ide Open World
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.returnToTitle()}
                className="cursor-pointer py-1.5 text-xs text-[#b7ae9c] hover:text-[#f6efe2]"
              >
                Kembali ke Layar Judul
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OPEN WORLD VICTORY MODAL */}
      {hud.phase === 'victory' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 22, 30, 0.66)' }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#f3cf85]/60 p-7 text-center shadow-2xl"
            style={{ backgroundColor: 'rgba(18, 34, 44, 0.95)' }}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#f3cf85]/60 bg-[#e09d3e]/20">
              <BeaconIcon lit />
            </div>
            <h2 className="font-display text-2xl font-bold tracking-wider text-[#fce39c]">
              Samudra Bersinar
            </h2>
            <p className="mt-1.5 text-sm text-[#ddd3c0]">
              Seluruh lima Suar Kuno telah menyala di penjuru kepulauan.
            </p>

            <div className="my-6 grid grid-cols-3 gap-2 rounded-xl border border-[#f6efe2]/10 bg-[#0d1c26]/65 p-4">
              <div>
                <div className="tabular-nums text-xl font-bold text-[#f8d88e]">
                  {hud.beaconsLit}/{hud.totalBeacons}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#b7ae9c]">Suar</div>
              </div>
              <div>
                <div className="tabular-nums text-xl font-bold text-[#7ef0e4]">
                  {hud.pearlsCollected}/{hud.totalPearls}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#b7ae9c]">Mutiara</div>
              </div>
              <div>
                <div className="tabular-nums text-xl font-bold text-[#f6efe2]">
                  {formatClock(hud.elapsedSec)}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#b7ae9c]">Waktu</div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => gameRef.current?.resumeGame()}
                className="flex-1 cursor-pointer rounded-xl border border-[#f3cf85]/50 py-2.5 text-xs font-bold uppercase tracking-wider text-[#fce39c] hover:bg-[#e09d3e]/15"
              >
                Jelajah Bebas
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.startStory()}
                className="flex-1 cursor-pointer rounded-xl bg-[#e09d3e] py-2.5 text-xs font-bold uppercase tracking-wider text-[#13222c] hover:bg-[#f0b457]"
              >
                Main Lagi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IDEAS MODAL */}
      {showIdeas && (
        <IdeaDeckModal
          onClose={() => setShowIdeas(false)}
          onPlayNow={() => {
            setShowIdeas(false);
            gameRef.current?.startStory();
          }}
        />
      )}
    </div>
  );
}
