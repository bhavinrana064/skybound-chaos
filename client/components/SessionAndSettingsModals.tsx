import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Maximize2, Minimize2, Play, RotateCcw, Settings, Trophy, Users } from 'lucide-react';
import { LEVEL_CATALOG_BY_ID } from '../../shared/catalog.ts';
import { formatCheckpointCounter } from '../../shared/status.ts';
import {
  DEFAULT_KEY_BINDINGS,
  type CampaignSummary,
  type GraphicsQuality,
  type KeyBindings,
  type LevelResultsSummary,
  type PlayerSettings,
  type RoomStatePayload,
  type UserProfile,
} from '../../shared/types.ts';
import { validateCampaignCode } from '../../shared/validation.ts';
import { getFullscreenButtonLabel } from '../utils/fullscreen.ts';
import { CoinIcon } from './BrandLogo.tsx';
import { formatTime } from './TitleAndHud.tsx';
import { ModalShell } from './WorldAndLobbyModals.tsx';

function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'Space') return 'Space';
  return code;
}

const KEY_LABELS: ReadonlyArray<[keyof KeyBindings, string]> = [
  ['forward', 'Move Forward'],
  ['backward', 'Move Backward'],
  ['left', 'Move Left'],
  ['right', 'Move Right'],
  ['jump', 'Jump'],
  ['interact', 'Grab / Use / Hold Throw'],
  ['rotate', 'Rotate Carried Log'],
  ['run', 'Run / Sprint'],
  ['respawn', 'Hold to Respawn'],
  ['ping', 'Place 3D Ping'],
];

/* ---------------- Pause Modal ---------------- */

export function PauseModal({
  levelCode,
  levelName,
  room,
  isHost,
  isFullscreen,
  onToggleFullscreen,
  onResume,
  onRestartLevel,
  onOpenSettings,
  onReturnToMenu,
}: {
  levelCode: string;
  levelName: string;
  room: RoomStatePayload | null;
  isHost: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onResume: () => void;
  onRestartLevel: () => void;
  onOpenSettings: () => void;
  onReturnToMenu: (openLobby: boolean) => void;
}) {
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [copied, setCopied] = useState(false);
  const fullscreenLabel = getFullscreenButtonLabel(isFullscreen);

  const copyCampaign = async () => {
    if (!room?.campaignCode) return;
    try {
      await navigator.clipboard.writeText(room.campaignCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  return (
    <ModalShell
      title="Paused"
      subtitle={`${levelCode} · ${levelName}${room && !room.isSolo ? ' · Online simulation stays live for teammates' : ''}`}
      maxWidthClass="max-w-md"
      onClose={onResume}
    >
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="btn-primary-brass min-h-[46px] w-full rounded-xl text-base font-extrabold"
        >
          Resume
        </button>
        <button
          type="button"
          disabled={Boolean(room && !isHost)}
          onClick={onRestartLevel}
          className="btn-secondary-slate flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4" />
          Restart Level
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="btn-secondary-slate flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold"
        >
          <Settings className="h-4 w-4" />
          Settings
        </button>
        <button
          type="button"
          data-testid="pause-fullscreen-btn"
          onClick={onToggleFullscreen}
          aria-pressed={isFullscreen}
          className="btn-secondary-slate flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          {fullscreenLabel}
        </button>

        {room && (
          <div className="my-1 flex items-center justify-between rounded-xl border border-[#2c384e] bg-[#0f141e] px-3.5 py-2.5 text-xs">
            <div>
              <div className="text-[#9fb0c7]">Campaign code (saved at checkpoints)</div>
              <div className="font-mono-code font-bold tracking-wider text-[#f7be57]">{room.campaignCode}</div>
            </div>
            <button
              type="button"
              onClick={() => void copyCampaign()}
              className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[#d8a44e]/45 px-2.5 font-bold text-[#f4ede0]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#34d399]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}

        {!confirmLeave ? (
          <button
            type="button"
            onClick={() => setConfirmLeave(true)}
            className="mt-1 min-h-[42px] w-full rounded-xl border-2 border-[#e85d4a]/60 bg-[#241418] text-sm font-bold text-[#fecaca] hover:bg-[#341a20]"
          >
            Save &amp; Exit to Menu
          </button>
        ) : (
          <div className="mt-1 rounded-xl border-2 border-[#e85d4a] bg-[#241418] p-3 text-xs text-[#fecaca]">
            <p className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
              <span>Progress is saved automatically at each checkpoint. Any unsaved movement since your last checkpoint will reset.</span>
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmLeave(false)}
                className="btn-secondary-slate min-h-[38px] flex-1 rounded-lg text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onReturnToMenu(false)}
                className="min-h-[38px] flex-1 rounded-lg bg-[#e85d4a] text-xs font-extrabold text-[#141a24]"
              >
                Exit Now
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

/* ---------------- Results Modal ---------------- */

export function ResultsModal({
  results,
  onNextLevel,
  onReplay,
  onReturnToMenu,
}: {
  results: LevelResultsSummary;
  onNextLevel: (levelId: string) => void;
  onReplay: () => void;
  onReturnToMenu: () => void;
}) {
  return (
    <ModalShell
      title="Victory Bell Rung!"
      subtitle={`${results.levelName} complete`}
      maxWidthClass="max-w-lg"
      onClose={onReturnToMenu}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between rounded-xl border-2 border-[#f0ab3c]/60 bg-[#1a2216] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f0ab3c] text-[#141a24]">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-bold tracking-wider text-[#d8c49a] uppercase">Coins Earned</div>
              <div className="font-display flex items-center gap-1.5 text-2xl font-extrabold text-[#fde68a] tabular-nums">
                <CoinIcon className="h-5 w-5" />
                +{results.coinsEarned}
              </div>
            </div>
          </div>
          {results.isPersonalBest && (
            <span className="rounded bg-[#14332a] px-2.5 py-1 text-xs font-extrabold text-[#6ee7b7] whitespace-nowrap">
              Personal Best
            </span>
          )}
        </div>

        {results.afkSkippedReward && (
          <p className="rounded-lg border border-[#d8a44e]/45 bg-[#221d12] px-3 py-2 text-xs text-[#fde68a]">
            Completion reward was skipped because this player recorded minimal movement during the run.
          </p>
        )}

        <dl className="grid grid-cols-2 gap-2.5 text-sm">
          <div className="rounded-xl bg-[#0f141e] p-3">
            <dt className="text-xs text-[#9fb0c7]">Clear Time</dt>
            <dd className="font-mono-code mt-0.5 text-lg font-extrabold text-[#fbf5e8] tabular-nums">
              {formatTime(results.completionTime)}
            </dd>
          </div>
          <div className="rounded-xl bg-[#0f141e] p-3">
            <dt className="text-xs text-[#9fb0c7]">Best Time</dt>
            <dd className="font-mono-code mt-0.5 text-lg font-extrabold text-[#6ee7b7] tabular-nums">
              {results.bestTimeSeconds !== null ? formatTime(results.bestTimeSeconds) : formatTime(results.completionTime)}
            </dd>
          </div>
          <div className="rounded-xl bg-[#0f141e] p-3">
            <dt className="text-xs text-[#9fb0c7]">Checkpoints</dt>
            <dd className="mt-0.5 text-lg font-extrabold text-[#fbf5e8] tabular-nums">
              {results.checkpointsReached} / {results.totalCheckpoints}
            </dd>
          </div>
          <div className="rounded-xl bg-[#0f141e] p-3">
            <dt className="text-xs text-[#9fb0c7]">Falls · Hidden Cache</dt>
            <dd className="mt-0.5 text-lg font-extrabold text-[#fbf5e8] tabular-nums">
              {results.falls} · {results.optionalCachesFound}/{results.totalOptionalCaches}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-2">
          {results.nextLevelId && results.nextLevelPlayable ? (
            <button
              type="button"
              onClick={() => onNextLevel(results.nextLevelId!)}
              className="btn-primary-brass min-h-[46px] w-full rounded-xl text-base font-extrabold"
            >
              Next Level
            </button>
          ) : (
            <div className="rounded-xl border border-[#334155] bg-[#101622] px-4 py-3 text-center text-xs font-semibold text-[#c4cedb]">
              {results.nextLevelId === 'w2-l1'
                ? 'World 1 complete! World 2 is now unlocked in your catalog and currently in development.'
                : 'Remaining levels in upcoming worlds are currently in development.'}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReplay}
              className="btn-secondary-slate min-h-[42px] rounded-xl text-sm font-bold"
            >
              Replay
            </button>
            <button
              type="button"
              onClick={onReturnToMenu}
              className="btn-secondary-slate min-h-[42px] rounded-xl text-sm font-bold"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------------- Settings Modal ---------------- */

type SettingsTab = 'controls' | 'graphics' | 'audio' | 'accessibility';

export function SettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: PlayerSettings;
  onChange: (patch: Partial<PlayerSettings>) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<SettingsTab>('controls');
  const [rebinding, setRebinding] = useState<keyof KeyBindings | null>(null);

  useEffect(() => {
    if (!rebinding) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRebinding(null);
        return;
      }
      if (/^[A-Za-z0-9]{1,20}$/.test(e.code)) {
        onChange({ keyBindings: { ...settings.keyBindings, [rebinding]: e.code } });
      }
      setRebinding(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [rebinding, settings.keyBindings, onChange]);

  return (
    <ModalShell
      title="Settings"
      subtitle="Changes apply immediately and save to your profile on the server."
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div role="tablist" aria-label="Settings categories" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {(
          [
            ['controls', 'Controls'],
            ['graphics', 'Graphics'],
            ['audio', 'Audio'],
            ['accessibility', 'Assist & UI'],
          ] as ReadonlyArray<[SettingsTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-[40px] rounded-lg border-2 text-xs font-extrabold whitespace-nowrap ${
              tab === id
                ? 'border-[#f0ab3c] bg-[#243046] text-[#f7be57]'
                : 'border-[#273245] bg-[#0f141e] text-[#c4cedb]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {tab === 'controls' && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#e9e2d4]">
                <span>Mouse Sensitivity ({settings.mouseSensitivity.toFixed(1)}×)</span>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  value={settings.mouseSensitivity}
                  onChange={(e) => onChange({ mouseSensitivity: Number(e.target.value) })}
                  className="accent-[#f0ab3c]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#e9e2d4]">
                <span>Camera Distance ({settings.cameraDistance.toFixed(1)} m)</span>
                <input
                  type="range"
                  min={5.5}
                  max={13.5}
                  step={0.5}
                  value={settings.cameraDistance}
                  onChange={(e) => onChange({ cameraDistance: Number(e.target.value) })}
                  className="accent-[#f0ab3c]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5 text-sm font-semibold text-[#f4ede0]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.invertY}
                  onChange={(e) => onChange({ invertY: e.target.checked })}
                  className="h-4 w-4 accent-[#f0ab3c]"
                />
                <span>Invert Camera Y</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.cameraShake}
                  onChange={(e) => onChange({ cameraShake: e.target.checked })}
                  className="h-4 w-4 accent-[#f0ab3c]"
                />
                <span>Camera Shake</span>
              </label>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-[#d8c49a] uppercase">Key Bindings</span>
                <button
                  type="button"
                  onClick={() => onChange({ keyBindings: { ...DEFAULT_KEY_BINDINGS } })}
                  className="text-xs font-bold text-[#f7be57] underline-offset-4 hover:underline"
                >
                  Reset Defaults
                </button>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {KEY_LABELS.map(([action, label]) => (
                  <div
                    key={action}
                    className="flex items-center justify-between rounded-lg bg-[#0f141e] px-3 py-2 text-xs font-semibold text-[#f4ede0]"
                  >
                    <span>{label}</span>
                    <button
                      type="button"
                      onClick={() => setRebinding(action)}
                      className={`font-mono-code min-h-[30px] min-w-[76px] rounded border px-2 text-xs font-bold ${
                        rebinding === action
                          ? 'border-[#f0ab3c] bg-[#f0ab3c] text-[#141a24]'
                          : 'border-[#334155] bg-[#172030] text-[#fbf5e8]'
                      }`}
                    >
                      {rebinding === action
                        ? 'Press key…'
                        : formatKeyCode(settings.keyBindings[action] ?? DEFAULT_KEY_BINDINGS[action] ?? 'KeyF')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'graphics' && (
          <div className="flex flex-col gap-4">
            <div>
              <span className="block text-xs font-bold tracking-wider text-[#d8c49a] uppercase">Quality Preset</span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={settings.graphicsQuality === q}
                    onClick={() => onChange({ graphicsQuality: q })}
                    className={`min-h-[42px] rounded-lg border-2 text-sm font-bold capitalize ${
                      settings.graphicsQuality === q
                        ? 'border-[#f0ab3c] bg-[#243046] text-[#f7be57]'
                        : 'border-[#273245] bg-[#0f141e] text-[#c4cedb]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#f4ede0]">
              <input
                type="checkbox"
                checked={settings.shadows}
                onChange={(e) => onChange({ shadows: e.target.checked })}
                className="h-4 w-4 accent-[#f0ab3c]"
              />
              <span>Dynamic Shadows (disabled automatically on software WebGL)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#f4ede0]">
              <input
                type="checkbox"
                checked={settings.particles}
                onChange={(e) => onChange({ particles: e.target.checked })}
                className="h-4 w-4 accent-[#f0ab3c]"
              />
              <span>Dust &amp; Atmospheric Particles</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#f4ede0]">
              <input
                type="checkbox"
                checked={settings.bloom}
                onChange={(e) => onChange({ bloom: e.target.checked })}
                className="h-4 w-4 accent-[#f0ab3c]"
              />
              <span>Subtle Emissive Bloom (requires Medium/High on GPU WebGL)</span>
            </label>
            <p className="text-xs leading-relaxed text-[#9fb0c7]">
              Presets adjust pixel scale (Low 1×, Medium 1.5×, High 2×) and shadow resolution (Medium 1024px, High 2048px). PBR normal maps and per-world lighting remain active at all presets; bloom and dynamic shadows automatically step down on Low or software WebGL for smooth responsiveness.
            </p>
          </div>
        )}

        {tab === 'audio' && (
          <div className="flex flex-col gap-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#f4ede0]">
              <input
                type="checkbox"
                checked={settings.muted}
                onChange={(e) => onChange({ muted: e.target.checked })}
                className="h-4 w-4 accent-[#f0ab3c]"
              />
              <span>Mute All Audio</span>
            </label>
            {(
              [
                ['masterVolume', 'Master Volume'],
                ['musicVolume', 'Music Volume'],
                ['sfxVolume', 'Sound Effects'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="flex flex-col gap-1 text-xs font-semibold text-[#e9e2d4]">
                <span>
                  {label} ({Math.round(settings[field] * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings[field]}
                  onChange={(e) => onChange({ [field]: Number(e.target.value) })}
                  className="accent-[#f0ab3c]"
                />
              </label>
            ))}
          </div>
        )}

        {tab === 'accessibility' && (
          <div className="flex flex-col gap-3.5 text-sm font-semibold text-[#f4ede0]">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={settings.assistMode}
                onChange={(e) => onChange({ assistMode: e.target.checked })}
                className="h-4 w-4 accent-[#f0ab3c]"
              />
              <span>Assist Mode (slower rotating sweepers &amp; gentler wind for new rooms)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={settings.showTutorials}
                onChange={(e) => onChange({ showTutorials: e.target.checked })}
                className="h-4 w-4 accent-[#f0ab3c]"
              />
              <span>Show Contextual Tutorial Tips</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(e) => onChange({ highContrast: e.target.checked })}
                className="h-4 w-4 accent-[#f0ab3c]"
              />
              <span>High-Contrast Panels &amp; Borders</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={settings.reducedMotion}
                onChange={(e) => onChange({ reducedMotion: e.target.checked })}
                className="h-4 w-4 accent-[#f0ab3c]"
              />
              <span>Reduced Motion (calmer camera &amp; ambient animation)</span>
            </label>
            <div>
              <span className="block text-xs font-bold tracking-wider text-[#d8c49a] uppercase">UI Text Size</span>
              <div className="mt-1.5 flex gap-2">
                {(['normal', 'large'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    aria-pressed={settings.textSize === sz}
                    onClick={() => onChange({ textSize: sz })}
                    className={`min-h-[38px] rounded-lg border-2 px-4 text-xs font-bold capitalize ${
                      settings.textSize === sz
                        ? 'border-[#f0ab3c] bg-[#243046] text-[#f7be57]'
                        : 'border-[#273245] bg-[#0f141e] text-[#c4cedb]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
            <p className="rounded-lg bg-[#0f141e] px-3 py-2 text-xs font-normal text-[#c4cedb]">
              All puzzle triggers pair distinct shapes and letter codes (A ●, B ▲, C ◆, D ■) with color so no puzzle relies on color alone.
            </p>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

/* ---------------- Account Modal ---------------- */

export function AccountModal({
  profile,
  busy,
  error,
  onLogin,
  onRegister,
  onLinkGuest,
  onLogout,
  onClose,
}: {
  profile: UserProfile | null;
  busy: boolean;
  error: string | null;
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (username: string, password: string, displayName: string) => Promise<void>;
  onLinkGuest: (username: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'link' | 'login' | 'register'>(profile?.isGuest ? 'link' : 'login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(profile?.displayName ?? 'Explorer');
  const [localErr, setLocalErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr(null);
    if (username.trim().length < 3) {
      setLocalErr('Username must be at least 3 characters.');
      return;
    }
    if (password.length < 8) {
      setLocalErr('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'link') {
      await onLinkGuest(username.trim(), password);
    } else if (mode === 'login') {
      await onLogin(username.trim(), password);
    } else {
      await onRegister(username.trim(), password, displayName.trim() || username.trim());
    }
    setPassword('');
  };

  return (
    <ModalShell
      title="Player Account"
      subtitle="Accounts keep your coins, unlocked outfits, best times, settings, and saved campaigns."
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {profile && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2c384e] bg-[#0f141e] px-4 py-3">
            <div>
              <div className="text-sm font-extrabold text-[#fbf5e8]">
                {profile.displayName}{' '}
                <span className="text-xs font-semibold text-[#d8c49a]">
                  ({profile.isGuest ? 'Guest Profile' : `@${profile.username}`})
                </span>
              </div>
              <div className="mt-0.5 text-xs text-[#9fb0c7] tabular-nums">
                {profile.coins} coins · {(profile.ownedCharacters ?? []).length} characters · {profile.ownedOutfits.length} outfits · {Object.keys(profile.records).length} levels cleared
              </div>
            </div>
            {!profile.isGuest && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onLogout()}
                className="btn-secondary-slate min-h-[38px] shrink-0 rounded-lg px-3 text-xs font-bold whitespace-nowrap"
              >
                Sign Out
              </button>
            )}
          </div>
        )}

        {profile?.isGuest && (
          <div className="rounded-xl border border-[#d8a44e]/55 bg-[#221c10] px-3.5 py-2.5 text-xs leading-relaxed text-[#fde68a]">
            <strong>Guest session notice:</strong> Your active session token stays in browser memory only (not saved in browser storage) and will reset when you reload this tab. Save this guest profile with a username and password below to sign back in later.
          </div>
        )}

        {(profile?.isGuest || !profile) && (
          <>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['link', 'Save Guest'],
                  ['login', 'Sign In'],
                  ['register', 'New Account'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setMode(id);
                    setLocalErr(null);
                  }}
                  className={`min-h-[38px] rounded-lg border-2 text-xs font-extrabold whitespace-nowrap ${
                    mode === id
                      ? 'border-[#f0ab3c] bg-[#243046] text-[#f7be57]'
                      : 'border-[#273245] bg-[#0f141e] text-[#c4cedb]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(error || localErr) && (
              <div role="alert" className="rounded-lg border border-[#e85d4a] bg-[#2a1618] px-3 py-2 text-xs font-semibold text-[#fecaca]">
                {localErr ?? error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              {mode === 'register' && (
                <div>
                  <label htmlFor="acc-display" className="block text-xs font-bold text-[#d8c49a]">
                    Display Name
                  </label>
                  <input
                    id="acc-display"
                    type="text"
                    maxLength={20}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border-2 border-[#334155] bg-[#0e131d] px-3 text-sm text-[#fbf5e8]"
                  />
                </div>
              )}
              <div>
                <label htmlFor="acc-user" className="block text-xs font-bold text-[#d8c49a]">
                  Username
                </label>
                <input
                  id="acc-user"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border-2 border-[#334155] bg-[#0e131d] px-3 text-sm text-[#fbf5e8]"
                  placeholder="3–24 letters, numbers, _, ., -"
                />
              </div>
              <div>
                <label htmlFor="acc-pass" className="block text-xs font-bold text-[#d8c49a]">
                  Password
                </label>
                <input
                  id="acc-pass"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border-2 border-[#334155] bg-[#0e131d] px-3 text-sm text-[#fbf5e8]"
                  placeholder="At least 8 characters"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="btn-primary-brass mt-1 min-h-[44px] w-full rounded-xl text-sm font-extrabold disabled:opacity-55"
              >
                {busy
                  ? 'Please wait…'
                  : mode === 'link'
                    ? 'Upgrade Guest to Account'
                    : mode === 'login'
                      ? 'Sign In'
                      : 'Create Account'}
              </button>
            </form>
          </>
        )}

        <p className="text-[11px] leading-relaxed text-[#9fb0c7]">
          Accounts and saves are stored in this server&apos;s SQLite database with salted scrypt password hashes and hashed session tokens.
        </p>
      </div>
    </ModalShell>
  );
}

/* ---------------- Continue Modal ---------------- */

export function ContinueModal({
  campaigns,
  error,
  onResume,
  onClose,
}: {
  campaigns: CampaignSummary[];
  error: string | null;
  onResume: (code: string, mode: 'solo' | 'private') => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState('');
  const [localErr, setLocalErr] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr(null);
    const valid = validateCampaignCode(code);
    if (!valid) {
      setLocalErr('Enter a valid 8-character campaign code.');
      return;
    }
    onResume(valid, 'solo');
  };

  return (
    <ModalShell
      title="Continue Campaign"
      subtitle="Resume a saved solo or co-op campaign from its last checkpoint."
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {(error || localErr) && (
          <div role="alert" className="rounded-lg border border-[#e85d4a] bg-[#2a1618] px-3 py-2 text-xs font-semibold text-[#fecaca]">
            {localErr ?? error}
          </div>
        )}

        {campaigns.length === 0 ? (
          <p className="rounded-xl bg-[#0f141e] p-5 text-center text-xs text-[#9fb0c7]">
            No saved campaigns yet on this profile. Start a solo or online run and reach a checkpoint to save automatically, or paste a friend&apos;s 8-character campaign code below.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {campaigns.map((c) => {
              const entry = LEVEL_CATALOG_BY_ID[c.levelId];
              return (
                <li
                  key={c.code}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2c384e] bg-[#0f141e] px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-sm font-extrabold text-[#f7be57]">{c.code}</span>
                      <span className="text-xs font-semibold text-[#c4cedb]">{c.isSolo ? 'Solo' : 'Co-op'}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#e9e2d4]">
                      {entry ? `${entry.code} · ${entry.name}` : c.levelId} ·{' '}
                      {formatCheckpointCounter(c.checkpointIndex, entry?.plannedCheckpoints ?? 10)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onResume(c.code, 'solo')}
                      className="btn-primary-brass inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-extrabold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Solo
                    </button>
                    <button
                      type="button"
                      onClick={() => onResume(c.code, 'private')}
                      className="btn-teal inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-extrabold"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Co-op
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <form onSubmit={handleSubmit} className="border-t border-[#2c384e] pt-4">
          <label htmlFor="continue-code-input" className="block text-xs font-bold text-[#d8c49a]">
            Resume by 8-character campaign code
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="continue-code-input"
              type="text"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="SKYBND24"
              className="font-mono-code min-h-[42px] min-w-0 flex-1 rounded-lg border-2 border-[#334155] bg-[#0e131d] px-3 text-sm font-bold tracking-wider text-[#fbf5e8] uppercase"
            />
            <button type="submit" className="btn-secondary-slate min-h-[42px] rounded-lg px-4 text-sm font-bold">
              Load
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
}

/* ---------------- Credits Modal ---------------- */

export function CreditsModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell
      title="About & Credits"
      subtitle="Skybound Chaos — Honest Milestone Status & Asset Attribution"
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="flex flex-col gap-4 text-xs leading-relaxed text-[#d4dce8]">
        <div>
          <h3 className="font-display text-sm font-extrabold text-[#f7be57]">Current Milestone Status</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            <li><strong>Foundation &amp; Multiplayer:</strong> Complete — dedicated Express + WebSocket authoritative server (60 Hz tick, 20 Hz snapshots), 1–4 player private invite rooms, host migration, reconnect &amp; campaign resume.</li>
            <li><strong>Persistence &amp; Economy:</strong> Complete — local server SQLite database with versioned migrations, hashed passwords &amp; sessions, atomic server-validated coin rewards &amp; cosmetic purchases.</li>
            <li><strong>Progression &amp; Content:</strong> 5-world, 50-level catalog with distinct palettes, difficulties, target durations, and hub-and-spoke dual-lock gate plans, plus 10 equal-physics cosmetic characters (6 free starters + 4 coin-unlockable), 59 cosmetic items across 7 mix-and-match slots (zero loot boxes), and 10 medals. Currently <strong>1 of 50 levels is playable</strong>: <em>1-1 Pier Entrance</em> in World 1: Harbor &amp; Cargo Docks (11 checkpoints, ~6 min target). The remaining 49 levels (1-2 to 1-10 and Worlds 2–5) are locked and marked <em>In Development</em>.</li>
          </ul>
        </div>
        <div>
          <h3 className="font-display text-sm font-extrabold text-[#f7be57]">Original Procedural Assets &amp; Libraries</h3>
          <p className="mt-1">
            All 3D character rigs, outfits, floating workshop props, canvas textures, sky shader, icons, and Web Audio synthesizer sounds are generated procedurally in-repository with no external paid assets. Built with Three.js (MIT), React (MIT), Tailwind CSS (MIT), Express (MIT), ws (MIT), and Lucide icons (ISC). See <code>assets/ASSETS_LICENSE.md</code> for full details.
          </p>
        </div>
      </div>
    </ModalShell>
  );
}
