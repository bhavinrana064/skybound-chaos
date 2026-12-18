import { useEffect, useState, type ReactNode } from 'react';
import { Check, Copy, Crown, Lock, Play, Users, X } from 'lucide-react';
import { CHARACTER_TYPES, LEVEL_CATALOG, PLAYABLE_LEVEL_IDS, WORLDS } from '../../shared/catalog.ts';
import type { RoomStatePayload, UserProfile } from '../../shared/types.ts';
import { validateCampaignCode, validateRoomCode } from '../../shared/validation.ts';
import { formatTime } from './TitleAndHud.tsx';

const CHAR_GLYPH = new Map(CHARACTER_TYPES.map((c) => [c.id, c.glyph]));
const CHAR_NAME = new Map(CHARACTER_TYPES.map((c) => [c.id, c.name]));
const PLAYABLE_ENTRIES = LEVEL_CATALOG.filter((l) => l.playable);

export function ModalShell({
  title,
  subtitle,
  maxWidthClass = 'max-w-3xl',
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#090d14]/78 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className={`panel-foundry flex max-h-[88vh] w-full ${maxWidthClass} flex-col rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#d8a44e]/35 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id="modal-heading" className="font-display text-xl font-extrabold text-[#fbf5e8] sm:text-2xl">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#c4cedb] sm:text-sm">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#334155] bg-[#101622] text-[#f4ede0] hover:border-[#f0ab3c]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="foundry-scroll flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">{children}</div>
      </div>
    </div>
  );
}

interface WorldSelectModalProps {
  profile: UserProfile | null;
  currentLevelId?: string;
  onStartSoloLevel: (levelId: string) => void;
  onHostCoopLevel: (levelId: string) => void;
  onClose: () => void;
}

export function WorldSelectModal({
  profile,
  currentLevelId = 'w1-l1',
  onStartSoloLevel,
  onHostCoopLevel,
  onClose,
}: WorldSelectModalProps) {
  const initialWorld = LEVEL_CATALOG.find((l) => l.id === currentLevelId)?.worldId ?? 'w1';
  const [selectedWorldId, setSelectedWorldId] = useState(initialWorld);
  const world = WORLDS.find((w) => w.id === selectedWorldId) ?? WORLDS[0];
  const levels = LEVEL_CATALOG.filter((l) => l.worldId === world.id);
  const unlocked = new Set(profile?.unlockedLevels ?? ['w1-l1']);

  return (
    <ModalShell
      title="Skybound Chaos — Worlds & Levels"
      subtitle={`${PLAYABLE_LEVEL_IDS.length} of ${LEVEL_CATALOG.length} levels playable (World 1: 1-1 through 1-10). Remaining worlds are in development.`}
      maxWidthClass="max-w-5xl"
      onClose={onClose}
    >
      {/* 5 World Tabs */}
      <div role="tablist" aria-label="Worlds" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {WORLDS.map((w) => {
          const active = w.id === selectedWorldId;
          const playableCount = LEVEL_CATALOG.filter((l) => l.worldId === w.id && l.playable).length;
          return (
            <button
              key={w.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedWorldId(w.id)}
              className={`flex min-h-[82px] flex-col items-start justify-between overflow-hidden rounded-xl border-2 px-3 pt-2 pb-2.5 text-left transition ${
                active
                  ? 'border-[#f0ab3c] bg-[#202b40]'
                  : 'border-[#273245] bg-[#0f141e] hover:border-[#64748b]'
              }`}
            >
              <div className="mb-1.5 flex w-full gap-0.5" aria-hidden="true">
                {w.palette.map((hex) => (
                  <span key={hex} className="h-1 flex-1 rounded-xs" style={{ backgroundColor: hex }} />
                ))}
              </div>
              <div className="w-full">
                <span className="block text-[10px] font-bold tracking-wider text-[#d8c49a] uppercase">
                  World {w.index}
                </span>
                <span className="font-display mt-0.5 block text-xs leading-tight font-extrabold text-[#fbf5e8]">
                  {w.name}
                </span>
              </div>
              <span className={`mt-1 text-[11px] font-semibold ${playableCount > 0 ? 'text-[#f7be57]' : 'text-[#8e9fb6]'}`}>
                {playableCount > 0 ? `${playableCount}/10 playable` : 'In Development'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected world summary */}
      <div className="mt-4 rounded-xl border border-[#d8a44e]/30 bg-[#0f141e] px-4 py-3.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h3 className="font-display text-base font-extrabold text-[#f7be57]">
              World {world.index}: {world.name}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[#c4cedb]">{world.description}</p>
            <p className="mt-1.5 text-[11px] text-[#9fb0c7]">
              <span className="font-semibold text-[#e2e8f0]">{world.difficultyRange}</span>
              <span aria-hidden="true"> · </span>
              <span>{world.theme}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 pt-0.5" aria-label={`World ${world.index} palette`}>
            {world.palette.map((hex) => (
              <span
                key={hex}
                className="h-4 w-4 rounded-sm border border-white/20"
                style={{ backgroundColor: hex }}
                title={hex}
              />
            ))}
          </div>
        </div>
      </div>

      {/* 10 Levels */}
      <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {levels.map((lvl) => {
          const record = profile?.records[lvl.id];
          const isUnlocked = unlocked.has(lvl.id);
          const isSelected = lvl.playable && lvl.id === currentLevelId;
          return (
            <li
              key={lvl.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border-2 p-3.5 ${
                lvl.playable
                  ? isSelected
                    ? 'border-[#f0ab3c] bg-[#1a2232]'
                    : record
                      ? 'border-[#10b981]/60 bg-[#12241f]'
                      : 'border-[#d8a44e]/45 bg-[#121927]'
                  : 'border-[#212b3d] bg-[#0e131d]/90 opacity-80'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono-code mr-1.5 text-xs font-bold text-[#f7be57] tabular-nums">
                      {lvl.code}
                    </span>
                    <span className="font-display text-sm font-extrabold text-[#fbf5e8]">{lvl.name}</span>
                  </div>
                  {lvl.playable ? (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-bold whitespace-nowrap ${
                        record ? 'text-[#6ee7b7]' : isSelected ? 'text-[#f7be57]' : 'text-[#cbd5e1]'
                      }`}
                    >
                      {record && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      {isSelected ? (record ? 'Selected · Cleared' : 'Selected') : record ? 'Cleared' : 'Available'}
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#8e9fb6] whitespace-nowrap">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Locked
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs leading-snug text-[#c4cedb]">{lvl.summary}</p>
                <p className="mt-1 text-[11px] text-[#b4c2d4]">
                  <span className="font-semibold text-[#e2d3b0]">Focus:</span> {lvl.puzzleFocus}
                </p>

                <p className="mt-2 text-[11px] text-[#9fb0c7] tabular-nums">
                  <span>{lvl.difficulty}</span>
                  <span aria-hidden="true"> · </span>
                  <span>~{lvl.estimatedMinutes} min</span>
                  <span aria-hidden="true"> · </span>
                  <span>{lvl.plannedCheckpoints} checkpoints</span>
                  {record && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="text-[#6ee7b7]">Best {formatTime(record.bestTimeSeconds)}</span>
                    </>
                  )}
                </p>

                <p className="mt-1 text-[11px] text-[#8395ad]">
                  Hub gate: {lvl.gateConditions.branchA.checkpoints} {lvl.gateConditions.branchA.label} +{' '}
                  {lvl.gateConditions.branchB.checkpoints} {lvl.gateConditions.branchB.label}
                </p>
              </div>

              {lvl.playable ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`${record ? 'Replay' : 'Play'} ${lvl.code} ${lvl.name} Solo`}
                    onClick={() => onStartSoloLevel(lvl.id)}
                    className={`flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-extrabold whitespace-nowrap ${
                      isUnlocked || record ? 'btn-primary-brass' : 'btn-secondary-slate'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    {record ? 'Replay Solo' : 'Play Solo'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Host ${lvl.code} ${lvl.name} Co-op`}
                    onClick={() => onHostCoopLevel(lvl.id)}
                    className="btn-teal flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-extrabold whitespace-nowrap"
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Host Co-op
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled
                  className="min-h-[38px] w-full cursor-not-allowed rounded-lg border border-[#273245] bg-[#131924] text-xs font-bold text-[#7c8aa0]"
                >
                  Locked · In Development
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </ModalShell>
  );
}

function CopyCodeButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be blocked inside embedded iframe
    }
  };
  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#d8a44e]/45 bg-[#101622] px-2.5 text-xs font-bold text-[#f4ede0] whitespace-nowrap hover:border-[#f0ab3c]"
      aria-label={`Copy ${label} ${value}`}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-[#34d399]" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

interface LobbyModalProps {
  profile: UserProfile | null;
  room: RoomStatePayload | null;
  initialLevelId: string;
  initialAssistMode: boolean;
  error: string | null;
  onCreatePrivateRoom: (levelId: string, assistMode: boolean) => void;
  onJoinRoom: (roomCode: string) => void;
  onResumeCampaign: (campaignCode: string, mode: 'solo' | 'private') => void;
  onToggleReady: (ready: boolean) => void;
  onSelectLevel: (levelId: string, assistMode: boolean) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function LobbyModal({
  profile,
  room,
  initialLevelId,
  initialAssistMode,
  error,
  onCreatePrivateRoom,
  onJoinRoom,
  onResumeCampaign,
  onToggleReady,
  onSelectLevel,
  onStartGame,
  onLeaveRoom,
  onClose,
}: LobbyModalProps) {
  const [selectedLevel, setSelectedLevel] = useState(initialLevelId);
  const [assistMode, setAssistMode] = useState(initialAssistMode);
  const [joinCode, setJoinCode] = useState('');
  const [resumeCode, setResumeCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const valid = validateRoomCode(joinCode);
    if (!valid) {
      setLocalError('Enter a valid 6-character private invite code (letters & digits 2–9).');
      return;
    }
    onJoinRoom(valid);
  };

  const handleResumeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const valid = validateCampaignCode(resumeCode);
    if (!valid) {
      setLocalError('Enter a valid 8-character campaign save code.');
      return;
    }
    onResumeCampaign(valid, 'private');
  };

  const isHost = Boolean(room && profile && room.hostId === profile.id);
  const selfMember = room?.players.find((p) => p.id === profile?.id);

  return (
    <ModalShell
      title={room && !room.isSolo ? 'Private Co-op Lobby' : 'Online Co-op'}
      subtitle="Host or join a private room for 1–4 players on the dedicated authoritative server."
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      {(error || localError) && (
        <div role="alert" className="mb-4 rounded-lg border border-[#e85d4a] bg-[#2a1618] px-3.5 py-2.5 text-xs font-semibold text-[#fecaca]">
          {localError ?? error}
        </div>
      )}

      {room && !room.isSolo ? (
        <div className="flex flex-col gap-5">
          {/* Invite & campaign codes */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#f0ab3c]/55 bg-[#0f141e] px-4 py-3">
              <div>
                <div className="text-[11px] font-bold tracking-wider text-[#d8c49a] uppercase">Room Invite Code</div>
                <div className="font-mono-code mt-0.5 text-2xl font-extrabold tracking-widest text-[#f7be57]">
                  {room.roomCode}
                </div>
              </div>
              <CopyCodeButton value={room.roomCode} label="room invite code" />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#334155] bg-[#0f141e] px-4 py-3">
              <div>
                <div className="text-[11px] font-bold tracking-wider text-[#9fb0c7] uppercase">Campaign Save Code</div>
                <div className="font-mono-code mt-0.5 text-xl font-bold tracking-wider text-[#fbf5e8]">
                  {room.campaignCode}
                </div>
              </div>
              <CopyCodeButton value={room.campaignCode} label="campaign save code" />
            </div>
          </div>

          {/* 4 player slots */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-bold tracking-wider text-[#d8c49a] uppercase">
              <span>Squad ({room.players.length} / {room.maxPlayers})</span>
              <span>Private · Invite Only</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Array.from({ length: room.maxPlayers }).map((_, idx) => {
                const p = room.players[idx];
                if (!p) {
                  return (
                    <div
                      key={idx}
                      className="flex min-h-[60px] items-center justify-center rounded-xl border-2 border-dashed border-[#2c384e] bg-[#0d121b] text-xs font-semibold text-[#7c8aa0]"
                    >
                      Open slot — share invite code {room.roomCode}
                    </div>
                  );
                }
                return (
                  <div
                    key={p.id}
                    className="flex min-h-[60px] items-center justify-between gap-3 rounded-xl border-2 border-[#30405a] bg-[#121927] px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/40 text-base font-bold text-[#141a24]"
                        style={{ backgroundColor: p.color }}
                      >
                        {CHAR_GLYPH.get(p.characterType) ?? '●'}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-[#fbf5e8]">{p.displayName}</span>
                          {p.isHost && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-[#f7be57]">
                              <Crown className="h-3 w-3" />
                              Leader
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#9fb0c7]">
                          {CHAR_NAME.get(p.characterType) ?? p.characterType}{!p.connected ? ' · Offline' : ''}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-2 py-1 text-xs font-bold whitespace-nowrap ${
                        p.ready ? 'bg-[#14332a] text-[#6ee7b7]' : 'bg-[#222b3b] text-[#cbd5e1]'
                      }`}
                    >
                      {p.ready ? 'Ready' : 'Waiting'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Level & Assist selector */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#2c384e] bg-[#0f141e] p-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lobby-level-select" className="block text-xs font-bold tracking-wider text-[#d8c49a] uppercase">
                Selected Level
              </label>
              <select
                id="lobby-level-select"
                disabled={!isHost}
                value={room.levelId}
                onChange={(e) => onSelectLevel(e.target.value, room.assistMode)}
                className="mt-1.5 min-h-[40px] w-full rounded-lg border-2 border-[#334155] bg-[#141c2a] px-3 text-sm font-semibold text-[#fbf5e8] disabled:opacity-70"
              >
                {PLAYABLE_ENTRIES.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.code} · {lvl.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col justify-end">
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#f4ede0]">
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={room.assistMode}
                  onChange={(e) => onSelectLevel(room.levelId, e.target.checked)}
                  className="h-4 w-4 accent-[#f0ab3c]"
                />
                <span>Assist Mode (gentler sweepers &amp; wind)</span>
              </label>
              {!isHost && (
                <span className="mt-0.5 text-[11px] text-[#9fb0c7]">Only the party leader can change level settings.</span>
              )}
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="btn-secondary-slate min-h-[44px] rounded-xl px-4 text-sm font-bold whitespace-nowrap"
            >
              Leave Room
            </button>
            <div className="flex items-center gap-2.5">
              {selfMember && (
                <button
                  type="button"
                  onClick={() => onToggleReady(!selfMember.ready)}
                  className="btn-secondary-slate min-h-[44px] rounded-xl px-4 text-sm font-bold whitespace-nowrap"
                >
                  {selfMember.ready ? 'Unready' : 'Mark Ready'}
                </button>
              )}
              {isHost ? (
                <button
                  type="button"
                  onClick={onStartGame}
                  className="btn-primary-brass min-h-[44px] rounded-xl px-6 text-sm font-extrabold whitespace-nowrap"
                >
                  {room.phase === 'playing' ? 'Return to Game' : 'Start Game'}
                </button>
              ) : (
                <span className="text-xs font-semibold text-[#d8c49a]">
                  Waiting for leader to start…
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Host private room */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border-2 border-[#d8a44e]/45 bg-[#0f141e] p-4">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#f7be57]">Create Private Room</h3>
              <p className="mt-1 text-xs text-[#c4cedb]">
                Generates a 6-character invite code and an 8-character saved campaign code. Party leadership transfers automatically if the host disconnects.
              </p>
              <label htmlFor="host-level-select" className="mt-4 block text-xs font-bold tracking-wider text-[#d8c49a] uppercase">
                Starting Level
              </label>
              <select
                id="host-level-select"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="mt-1.5 min-h-[40px] w-full rounded-lg border-2 border-[#334155] bg-[#141c2a] px-3 text-sm font-semibold text-[#fbf5e8]"
              >
                {PLAYABLE_ENTRIES.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.code} · {lvl.name}
                  </option>
                ))}
              </select>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#e9e2d4]">
                <input
                  type="checkbox"
                  checked={assistMode}
                  onChange={(e) => setAssistMode(e.target.checked)}
                  className="h-4 w-4 accent-[#f0ab3c]"
                />
                <span>Enable Assist Mode</span>
              </label>
            </div>
            <button
              type="button"
              onClick={() => onCreatePrivateRoom(selectedLevel, assistMode)}
              className="btn-primary-brass min-h-[44px] w-full rounded-xl text-sm font-extrabold whitespace-nowrap"
            >
              Create Room
            </button>
          </div>

          {/* Join & Resume */}
          <div className="flex flex-col gap-4">
            <form onSubmit={handleJoinSubmit} className="rounded-xl border-2 border-[#2c384e] bg-[#0f141e] p-4">
              <h3 className="font-display text-lg font-extrabold text-[#fbf5e8]">Join by Invite Code</h3>
              <label htmlFor="join-room-code" className="mt-2 block text-xs font-semibold text-[#c4cedb]">
                6-character room code
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="join-room-code"
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABC234"
                  className="font-mono-code min-h-[42px] min-w-0 flex-1 rounded-lg border-2 border-[#334155] bg-[#141c2a] px-3 text-base font-bold tracking-widest text-[#fbf5e8] uppercase"
                />
                <button
                  type="submit"
                  className="btn-teal min-h-[42px] shrink-0 rounded-lg px-4 text-sm font-extrabold whitespace-nowrap"
                >
                  Join
                </button>
              </div>
            </form>

            <form onSubmit={handleResumeSubmit} className="rounded-xl border-2 border-[#2c384e] bg-[#0f141e] p-4">
              <h3 className="font-display text-lg font-extrabold text-[#fbf5e8]">Resume Saved Campaign</h3>
              <label htmlFor="resume-campaign-code" className="mt-2 block text-xs font-semibold text-[#c4cedb]">
                8-character campaign code (loads last checkpoint)
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="resume-campaign-code"
                  type="text"
                  maxLength={8}
                  value={resumeCode}
                  onChange={(e) => setResumeCode(e.target.value.toUpperCase())}
                  placeholder="SKYBND24"
                  className="font-mono-code min-h-[42px] min-w-0 flex-1 rounded-lg border-2 border-[#334155] bg-[#141c2a] px-3 text-base font-bold tracking-wider text-[#fbf5e8] uppercase"
                />
                <button
                  type="submit"
                  className="btn-secondary-slate min-h-[42px] shrink-0 rounded-lg px-4 text-sm font-extrabold whitespace-nowrap"
                >
                  Resume
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
