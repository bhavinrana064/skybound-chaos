import { useState } from 'react';
import {
  HelpCircle,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Pause,
  Smile,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CHARACTER_TYPES, LEVEL_CATALOG, PLAYABLE_LEVEL_IDS, WORLDS } from '../../shared/catalog.ts';
import { formatCoins } from '../../shared/cosmetics.ts';
import {
  formatCheckpointCounter,
  formatOnlineStatus,
  formatSessionStatus,
  type StatusTone,
} from '../../shared/status.ts';
import {
  EMOTE_OPTIONS,
  QUICK_CHAT_OPTIONS,
  type CampaignSummary,
  type EmoteType,
  type QuickChatId,
  type RoomStatePayload,
  type UserProfile,
} from '../../shared/types.ts';
import type { HudTelemetry } from '../game/Engine.ts';
import type { ConnectionState } from '../net/socket.ts';
import { getFullscreenButtonLabel } from '../utils/fullscreen.ts';
import { BrandLogo, CoinIcon } from './BrandLogo.tsx';

export type ActiveScreen =
  | 'title'
  | 'customize'
  | 'outfits'
  | 'worlds'
  | 'lobby'
  | 'continue'
  | 'settings'
  | 'account'
  | 'credits'
  | 'playing'
  | 'paused'
  | 'results';

export interface ChatFeedItem {
  id: string;
  displayName: string;
  color: string;
  label: string;
}

export interface BannerNotice {
  id: number;
  kind: 'info' | 'reward' | 'hint' | 'error';
  text: string;
}

const CHAR_GLYPH = new Map(CHARACTER_TYPES.map((c) => [c.id, c.glyph]));

const CHAR_NAME = new Map(CHARACTER_TYPES.map((c) => [c.id, c.name]));

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function toneTextClass(tone: StatusTone): string {
  if (tone === 'ok') return 'text-[#86efac]';
  if (tone === 'warn') return 'text-[#fde68a]';
  if (tone === 'danger') return 'text-[#fca5a5]';
  return 'text-[#cbd5e1]';
}

interface TitleOverlayProps {
  profile: UserProfile | null;
  campaigns: CampaignSummary[];
  connState: ConnectionState;
  rttMs: number | null;
  bootError: string | null;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onRetryBoot: () => void;
  onReconnectNow: () => void;
  onPlaySolo: () => void;
  onNavigate: (screen: ActiveScreen) => void;
}

export function TitleOverlay({
  profile,
  campaigns,
  connState,
  rttMs,
  bootError,
  isFullscreen,
  onToggleFullscreen,
  onRetryBoot,
  onReconnectNow,
  onPlaySolo,
  onNavigate,
}: TitleOverlayProps) {
  const latestCampaign = campaigns[0] ?? null;
  const onlineStatus = formatOnlineStatus(connState, rttMs);
  const fullscreenLabel = getFullscreenButtonLabel(isFullscreen);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
      {/* Left-third readability scrim leaving the 3D hero and dock bright on the right */}
      <div className="title-scrim absolute inset-0" aria-hidden="true" />
      <div className="title-bottom-scrim absolute inset-x-0 bottom-0 h-20" aria-hidden="true" />

      {/* Top-right quiet profile & connection strip */}
      <header className="relative z-10 flex items-start justify-end px-5 pt-4 sm:px-8 sm:pt-6">
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate('outfits')}
            className="panel-foundry flex min-h-[40px] items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold text-[#fbf5e8] transition hover:border-[#f0ab3c]"
            aria-label={`Coin balance: ${formatCoins(profile?.coins ?? 0)} coins. Open wardrobe.`}
          >
            <CoinIcon className="h-5 w-5 shrink-0" />
            <span className="tabular-nums">{formatCoins(profile?.coins ?? 0)}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="panel-foundry flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold text-[#f4ede0] transition hover:border-[#f0ab3c]"
          >
            <span className="max-w-[130px] truncate">{profile?.displayName ?? 'Loading…'}</span>
            {profile?.isGuest && (
              <span className="text-xs font-medium text-[#d8c49a]">Guest</span>
            )}
          </button>
          <button
            type="button"
            data-testid="title-fullscreen-btn"
            onClick={onToggleFullscreen}
            aria-label={fullscreenLabel}
            aria-pressed={isFullscreen}
            className="panel-foundry flex min-h-[40px] items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold text-[#f4ede0] whitespace-nowrap transition hover:border-[#f0ab3c]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4 shrink-0" /> : <Maximize2 className="h-4 w-4 shrink-0" />}
            <span>{fullscreenLabel}</span>
          </button>
          <div className="hidden items-center gap-2 rounded-lg bg-[#161c28]/88 px-3 py-2 text-xs font-semibold tabular-nums sm:flex">
            <span className={toneTextClass(onlineStatus.tone)} aria-label={`Server connection: ${onlineStatus.label}`}>
              {onlineStatus.label}
            </span>
            {connState === 'disconnected' && (
              <button
                type="button"
                onClick={onReconnectNow}
                className="rounded border border-[#d8a44e]/60 bg-[#232e42] px-2 py-0.5 text-[11px] font-bold text-[#fbf5e8] hover:border-[#f0ab3c]"
              >
                Reconnect
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main left-third title lockup & action stack */}
      <main className="relative z-10 my-auto flex flex-col items-start px-5 py-4 sm:px-10 md:px-14">
        <BrandLogo className="w-[260px] max-w-[82vw] sm:w-[360px] md:w-[410px]" />
        <p className="text-shadow-ink mt-2 max-w-xl text-sm font-semibold tracking-wide text-[#f6efe2] sm:text-base">
          Cooperative 3D physics-puzzle platformer · 1–4 players
        </p>

        {bootError && (
          <div
            role="alert"
            className="panel-foundry pointer-events-auto mt-4 flex w-full max-w-[300px] items-center justify-between gap-3 rounded-lg border-[#e85d4a] px-3.5 py-2.5 text-xs text-[#ffd7d1]"
          >
            <span>{bootError}</span>
            <button
              type="button"
              onClick={onRetryBoot}
              className="shrink-0 rounded bg-[#e85d4a] px-2.5 py-1 font-bold text-[#141a24]"
            >
              Retry
            </button>
          </div>
        )}

        <nav aria-label="Main menu" className="pointer-events-auto mt-6 flex w-full max-w-[270px] flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlaySolo}
            className="btn-primary-brass font-display flex min-h-[50px] w-full items-center justify-center rounded-xl px-6 text-xl font-extrabold tracking-tight whitespace-nowrap transition"
          >
            Play Solo
          </button>
          <button
            type="button"
            onClick={() => onNavigate('lobby')}
            className="btn-teal font-display flex min-h-[44px] w-full items-center justify-center rounded-xl px-5 text-base font-bold whitespace-nowrap transition"
          >
            Online Co-op
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('continue')}
              className="btn-secondary-slate flex min-h-[42px] items-center justify-center rounded-xl px-3 text-sm font-bold whitespace-nowrap transition"
            >
              {latestCampaign ? 'Continue' : 'Resume'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('worlds')}
              className="btn-secondary-slate flex min-h-[42px] items-center justify-center rounded-xl px-3 text-sm font-bold whitespace-nowrap transition"
            >
              Worlds
            </button>
          </div>
        </nav>

        {/* Quiet inline utility links */}
        <nav
          aria-label="Secondary menu"
          className="pointer-events-auto mt-4 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm font-semibold text-[#f4ede0] sm:gap-x-1 sm:gap-y-1"
        >
          {(
            [
              ['customize', 'Character'],
              ['outfits', 'Wardrobe'],
              ['settings', 'Settings'],
              ['account', 'Account'],
              ['credits', 'Credits'],
            ] as ReadonlyArray<[ActiveScreen, string]>
          ).map(([target, label], idx) => (
            <span key={target} className="inline-flex items-center">
              {idx > 0 && (
                <span className="mx-1.5 hidden text-[#d8a44e]/75 select-none sm:inline" aria-hidden="true">
                  ·
                </span>
              )}
              <button
                type="button"
                onClick={() => onNavigate(target)}
                className="text-shadow-ink min-h-[40px] rounded px-1.5 py-1 whitespace-nowrap underline-offset-4 transition hover:text-[#f7be57] hover:underline"
              >
                {label}
              </button>
            </span>
          ))}
        </nav>
      </main>

      {/* Single flat bottom control-hint line */}
      <footer className="relative z-10 flex items-center justify-between px-5 pb-3.5 sm:px-8">
        <p className="text-shadow-ink text-xs font-medium text-[#e9e2d4] sm:text-sm">
          <span className="hidden sm:inline">
            WASD Move · Space Jump · E Grab / Use (Hold Throw) · F Rotate Log · H Hint · Shift Run · Mouse Look · Hold R Respawn
          </span>
          <span className="sm:hidden">
            Keyboard &amp; gamepad · {PLAYABLE_LEVEL_IDS.length} / {LEVEL_CATALOG.length} playable
          </span>
        </p>
        <span className="text-shadow-ink hidden text-xs font-medium text-[#d8c49a] md:inline whitespace-nowrap">
          {WORLDS[0].name} · {PLAYABLE_LEVEL_IDS.length} of {LEVEL_CATALOG.length} levels playable
        </span>
      </footer>
    </div>
  );
}

interface HudOverlayProps {
  levelCode: string;
  levelName: string;
  hud: HudTelemetry | null;
  profile: UserProfile | null;
  room: RoomStatePayload | null;
  connState: ConnectionState;
  rttMs: number | null;
  authenticated: boolean;
  muted: boolean;
  isFullscreen: boolean;
  notice: BannerNotice | null;
  rewardNotice: BannerNotice | null;
  chatFeed: ChatFeedItem[];
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onRequestHint: () => void;
  onReconnectNow: () => void;
  onTogglePause: () => void;
  onDismissTutorial: (id: string) => void;
  onQuickChat: (id: QuickChatId) => void;
  onPingForward: () => void;
  onEmote: (emote: EmoteType) => void;
}

export function HudOverlay({
  levelCode,
  levelName,
  hud,
  profile,
  room,
  connState,
  rttMs,
  authenticated,
  muted,
  isFullscreen,
  notice,
  rewardNotice,
  chatFeed,
  onToggleMute,
  onToggleFullscreen,
  onRequestHint,
  onReconnectNow,
  onTogglePause,
  onDismissTutorial,
  onQuickChat,
  onPingForward,
  onEmote,
}: HudOverlayProps) {
  const [emotesOpen, setEmotesOpen] = useState(false);
  const [mobileCommsOpen, setMobileCommsOpen] = useState(false);
  const fullscreenLabel = getFullscreenButtonLabel(isFullscreen);
  const totalCp = hud?.totalCheckpoints ?? 10;
  const activeCp = hud?.checkpointIndex ?? 0;
  const cpLabel = formatCheckpointCounter(activeCp, totalCp);
  const cpPct = totalCp > 0 ? Math.min(100, Math.round((activeCp / totalCp) * 100)) : 0;
  const isSolo = !room || room.isSolo;
  const sessionStatus = formatSessionStatus({ isSolo, connState, rttMs, authenticated });
  const showSquad = !isSolo || (hud?.players.length ?? 0) > 1;
  const respawnPct = Math.round((hud?.respawnProgress ?? 0) * 100);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none">
      {/* Projected 3D world labels (remote player nameplates, prompts, pings) */}
      <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
        {hud?.labels.map((lbl) => (
          <div
            key={lbl.id}
            className="absolute top-0 left-0 will-change-transform"
            style={{ transform: `translate3d(${Math.round(lbl.x)}px, ${Math.round(lbl.y)}px, 0) translate(-50%, -100%)` }}
          >
            {lbl.kind === 'prompt' && (
              <div className="rounded-md border border-[#f5b83d] bg-[#141a24]/95 px-2.5 py-1 text-xs font-extrabold text-[#fbf5e8] whitespace-nowrap shadow-md">
                {lbl.text}
              </div>
            )}
            {lbl.kind === 'player' && (
              <div className="flex items-center gap-1.5 rounded-lg border-2 border-[#f4ede0]/55 bg-[#101622]/94 px-2 py-0.5 text-xs font-extrabold text-[#fbf5e8] whitespace-nowrap shadow-md">
                <span
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm text-[10px] font-black text-[#141a24]"
                  style={{ backgroundColor: lbl.color }}
                >
                  {lbl.glyph ?? '●'}
                </span>
                <span>{lbl.text}</span>
                {lbl.subtext && <span className="text-[10px] font-semibold text-[#d8c49a]">{lbl.subtext}</span>}
              </div>
            )}
            {lbl.kind === 'ping' && (
              <div className="rounded-md border border-[#38bdf8] bg-[#102030]/95 px-2 py-0.5 text-center text-xs font-bold text-[#e0f2fe] whitespace-nowrap">
                <div>{lbl.text}</div>
                {lbl.subtext && <div className="text-[10px] font-medium text-[#93c5fd]">{lbl.subtext}</div>}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Top row: Level/Objective (left) + Coins/Status/Utility buttons (right) */}
      <div className="relative flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="panel-foundry max-w-[260px] rounded-xl px-3.5 py-2.5 sm:max-w-[360px]">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display truncate text-sm font-extrabold text-[#f7be57] sm:text-base">
              {levelCode} · {levelName}
            </h1>
            <span className="font-mono-code shrink-0 text-xs font-semibold text-[#d7dfea] tabular-nums">
              {formatTime(hud?.elapsedSeconds ?? 0)}
            </span>
          </div>
          <p className="mt-1 text-xs leading-snug font-medium text-[#f4ede0] sm:text-sm">
            {hud?.objective ?? 'Explore the dock ahead and follow the glowing conduits.'}
          </p>
          <div className="mt-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="text-[#f7be57] tabular-nums" data-testid="checkpoint-counter">
                {cpLabel}
              </span>
              <span className="text-[11px] font-semibold text-[#86efac] whitespace-nowrap">
                {activeCp > 0 ? `Active: CP ${activeCp}` : 'Start Dock'}
              </span>
              <span className="text-[11px] font-semibold text-[#c4cedb] tabular-nums">Falls {hud?.falls ?? 0}</span>
            </div>
            <div
              role="progressbar"
              aria-label={cpLabel}
              aria-valuenow={activeCp}
              aria-valuemin={0}
              aria-valuemax={totalCp}
              className="h-1.5 w-full overflow-hidden rounded bg-[#0c1018]"
            >
              <div className="h-full bg-[#34d399] transition-all duration-300" style={{ width: `${cpPct}%` }} />
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className="panel-foundry flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-extrabold text-[#fbf5e8] tabular-nums"
              aria-label={`Coins: ${formatCoins(profile?.coins ?? 0)}`}
            >
              <CoinIcon className="h-4 w-4 shrink-0" />
              <span>{formatCoins(profile?.coins ?? 0)}</span>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="panel-foundry flex h-10 w-10 items-center justify-center rounded-lg text-[#f4ede0] transition hover:border-[#f0ab3c]"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title={muted ? 'Unmute (M)' : 'Mute (M)'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRequestHint();
              }}
              className="panel-foundry flex h-10 w-10 items-center justify-center rounded-lg text-[#f4ede0] transition hover:border-[#f0ab3c]"
              aria-label="Show puzzle hint"
              title="Hint (H)"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-fullscreen-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className="panel-foundry flex h-10 w-10 items-center justify-center rounded-lg text-[#f4ede0] transition hover:border-[#f0ab3c]"
              aria-label={fullscreenLabel}
              aria-pressed={isFullscreen}
              title={fullscreenLabel}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="panel-foundry flex h-10 w-10 items-center justify-center rounded-lg text-[#f4ede0] transition hover:border-[#f0ab3c]"
              aria-label="Pause game"
              title="Pause (Esc)"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
          <div
            data-testid="session-status"
            className="flex items-center gap-2 rounded-md bg-[#141a24]/90 px-2.5 py-1 text-[11px] font-semibold tabular-nums"
          >
            {!isSolo && room && (
              <>
                <span className="text-[#f4ede0]">Room {room.roomCode}</span>
                <span className="text-[#64748b]" aria-hidden="true">·</span>
              </>
            )}
            <span className={toneTextClass(sessionStatus.tone)}>{sessionStatus.combinedLabel}</span>
            {!isSolo && connState === 'disconnected' && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReconnectNow();
                }}
                className="rounded border border-[#d8a44e]/60 bg-[#232e42] px-1.5 py-0.5 text-[10px] font-bold text-[#fbf5e8] hover:border-[#f0ab3c]"
              >
                Reconnect
              </button>
            )}
          </div>
          {hud?.hintSuggested && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRequestHint();
              }}
              className="rounded-md border border-[#38bdf8]/75 bg-[#102438]/92 px-2.5 py-1 text-[11px] font-bold text-[#bae6fd] hover:border-[#7dd3fc]"
            >
              Hint ready (H)
            </button>
          )}
        </div>
      </div>

      {/* Top-center transient stacked toasts: rewards never get overwritten by info captions */}
      {(rewardNotice || notice) && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-20 flex flex-col items-center gap-1.5 px-4 sm:top-5">
          {rewardNotice && (
            <div
              role="status"
              aria-live="polite"
              className="max-w-md rounded-xl border-2 border-[#f5b83d] bg-[#1c2318]/96 px-4 py-2 text-center text-xs font-extrabold text-[#fde68a] shadow-xl sm:text-sm"
            >
              {rewardNotice.text}
            </div>
          )}
          {notice && (
            <div
              role="status"
              aria-live="polite"
              className={`max-w-md rounded-xl border-2 px-4 py-2 text-center text-xs font-bold shadow-xl sm:text-sm ${
                notice.kind === 'error'
                  ? 'border-[#e85d4a] bg-[#2a1618] text-[#fecaca]'
                  : notice.kind === 'hint'
                    ? 'border-[#38bdf8] bg-[#122233] text-[#e0f2fe]'
                    : 'border-[#d8a44e]/70 bg-[#161c28]/95 text-[#fbf5e8]'
              }`}
            >
              {notice.text}
            </div>
          )}
        </div>
      )}

      {/* Bottom-center: transient hold-R respawn bar & carry drop prompt (raised above comms bar) */}
      <div className="absolute inset-x-0 bottom-18 flex flex-col items-center gap-2 px-4">
        {respawnPct > 2 && (
          <div className="panel-foundry w-52 rounded-lg px-3 py-2 text-center">
            <div className="text-xs font-bold text-[#f7be57]">Respawning at checkpoint…</div>
            <div
              role="progressbar"
              aria-valuenow={respawnPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-1.5 h-2 w-full overflow-hidden rounded bg-[#0c1018]"
            >
              <div className="h-full bg-[#f0ab3c]" style={{ width: `${respawnPct}%` }} />
            </div>
          </div>
        )}

        {hud?.activePrompt &&
          (hud.carryingKind !== 'none' || hud.activePrompt.includes('Rope') || hud.activePrompt.includes('Climb')) && (
          <div className="rounded-lg border border-[#f5b83d] bg-[#141a24]/95 px-3 py-1.5 text-xs font-extrabold text-[#fbf5e8]">
            {hud.activePrompt}
          </div>
        )}
      </div>

      {/* Bottom-left: Squad roster, quick-chat feed & dismissible tutorial tip (kept clear of bottom-right comms) */}
      <div className="absolute right-16 bottom-4 left-3 flex max-w-sm flex-col items-start gap-2 sm:right-auto sm:left-5 md:bottom-18 xl:bottom-4">
        {hud?.tutorial && (
          <div className="panel-foundry pointer-events-auto flex w-full items-start gap-3 rounded-xl px-4 py-2.5 text-left">
            <div className="min-w-0 flex-1">
              <div className="font-display text-xs font-extrabold tracking-wide text-[#f7be57] uppercase">
                {hud.tutorial.title}
              </div>
              <p className="mt-0.5 text-xs leading-snug text-[#f4ede0]">{hud.tutorial.body}</p>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onDismissTutorial(hud.tutorial!.id);
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#d4dce8] hover:bg-white/10"
              aria-label="Dismiss tip"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {chatFeed.length > 0 && (
          <div className="flex flex-col gap-1" aria-live="polite">
            {chatFeed.map((item) => (
              <div
                key={item.id}
                className="rounded-md bg-[#141a24]/92 px-2.5 py-1 text-xs font-semibold text-[#fbf5e8]"
              >
                <span style={{ color: item.color }} className="mr-1.5 font-extrabold">
                  {item.displayName}:
                </span>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        )}

        {showSquad && hud && (
          <div className="panel-foundry hidden rounded-lg px-2.5 py-2 sm:block" aria-label="Squad roster">
            <div className="mb-1 text-[10px] font-bold tracking-wider text-[#d8c49a] uppercase">Squad</div>
            <ul className="flex flex-col gap-1">
              {hud.players.map((p) => (
                <li key={p.id} className="flex items-center gap-1.5 text-xs font-semibold">
                  <span style={{ color: p.color }}>{CHAR_GLYPH.get(p.characterType) ?? '●'}</span>
                  <span className={p.connected ? 'text-[#f4ede0]' : 'text-[#8c97a8] line-through'}>
                    {p.displayName}
                  </span>
                  <span className="text-[10px] font-medium text-[#9fb0c7]">{CHAR_NAME.get(p.characterType) ?? p.characterType}</span>
                  {room?.hostId === p.id && <span className="text-[10px] text-[#f7be57]">Host</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Bottom-right: Quick-chat, Ping & Emotes */}
      <div className="pointer-events-auto absolute right-3 bottom-4 flex flex-col items-end gap-2 sm:right-5">
        {emotesOpen && (
          <div className="panel-foundry flex items-center gap-1 rounded-lg p-1.5">
            {EMOTE_OPTIONS.map((em) => (
              <button
                key={em.id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onEmote(em.id);
                  setEmotesOpen(false);
                }}
                className="min-h-[34px] rounded bg-[#212b3d] px-2.5 py-1 text-xs font-bold text-[#f4ede0] whitespace-nowrap hover:bg-[#f0ab3c] hover:text-[#141a24]"
              >
                {em.label}
              </button>
            ))}
          </div>
        )}

        {/* Desktop quick comms bar */}
        <div className="hidden items-center gap-1.5 md:flex">
          <div className="panel-foundry flex items-center gap-1 rounded-lg p-1">
            {QUICK_CHAT_OPTIONS.map((q) => (
              <button
                key={q.id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onQuickChat(q.id);
                }}
                aria-label={`Quick chat: ${q.label} (key ${q.key})`}
                className="min-h-[34px] rounded px-2 py-1 text-xs font-semibold text-[#e9e2d4] whitespace-nowrap hover:bg-white/10"
              >
                <span className="mr-1 font-mono-code text-[10px] text-[#f7be57]" aria-hidden="true">{q.key}</span>
                {q.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPingForward();
            }}
            className="panel-foundry flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-[#f4ede0] whitespace-nowrap hover:border-[#f0ab3c]"
            title="Ping ahead (Q)"
          >
            <MapPin className="h-3.5 w-3.5 text-[#38bdf8]" />
            Ping
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-expanded={emotesOpen}
            onClick={(e) => {
              e.currentTarget.blur();
              setEmotesOpen((v) => !v);
            }}
            className="panel-foundry flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-[#f4ede0] whitespace-nowrap hover:border-[#f0ab3c]"
          >
            <Smile className="h-3.5 w-3.5 text-[#f7be57]" />
            Emote
          </button>
        </div>

        {/* Compact mobile comms drawer trigger */}
        <div className="flex items-center gap-1.5 md:hidden">
          {mobileCommsOpen && (
            <div className="panel-foundry flex flex-wrap justify-end gap-1 rounded-lg p-1.5 max-w-[230px]">
              {QUICK_CHAT_OPTIONS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    onQuickChat(q.id);
                    setMobileCommsOpen(false);
                  }}
                  className="rounded bg-[#212b3d] px-2 py-1 text-xs font-semibold text-[#f4ede0] whitespace-nowrap"
                >
                  {q.label}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            aria-expanded={mobileCommsOpen}
            aria-label="Toggle quick chat"
            onClick={() => setMobileCommsOpen((v) => !v)}
            className="panel-foundry flex h-10 w-10 items-center justify-center rounded-lg text-[#f4ede0]"
          >
            <MessageSquare className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
