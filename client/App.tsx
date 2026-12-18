import { useCallback, useEffect, useRef, useState } from 'react';
import { LEVEL_CATALOG_BY_ID, OUTFIT_BY_ID } from '../shared/catalog.ts';
import { formatCoins } from '../shared/cosmetics.ts';
import { getLevelDef } from '../shared/levels/skyFoundry.ts';
import {
  DEFAULT_LOADOUT,
  DEFAULT_SETTINGS,
  QUICK_CHAT_OPTIONS,
  type CampaignSummary,
  type CharacterType,
  type CoinTransaction,
  type CosmeticLoadout,
  type CosmeticLoadoutPatch,
  type EmoteType,
  type LevelResultsSummary,
  type PlayerInput,
  type PlayerSettings,
  type QuickChatId,
  type RoomStatePayload,
  type ServerWsMessage,
  type UserProfile,
} from '../shared/types.ts';
import { CustomizeDrawer } from './components/CustomizeDrawer.tsx';
import {
  AccountModal,
  ContinueModal,
  CreditsModal,
  PauseModal,
  ResultsModal,
  SettingsModal,
} from './components/SessionAndSettingsModals.tsx';
import {
  HudOverlay,
  TitleOverlay,
  type ActiveScreen,
  type BannerNotice,
  type ChatFeedItem,
} from './components/TitleAndHud.tsx';
import { LobbyModal, WorldSelectModal } from './components/WorldAndLobbyModals.tsx';
import { GameEngine, type HeroAppearance, type HudTelemetry } from './game/Engine.ts';
import { api } from './net/api.ts';
import { GameSocketClient, type ConnectionState } from './net/socket.ts';
import { isFullscreenActive, subscribeFullscreenChange, toggleFullscreen } from './utils/fullscreen.ts';

const FALLBACK_HERO: HeroAppearance = {
  id: 'local',
  displayName: 'Explorer',
  characterType: 'bean',
  color: '#e85d4a',
  outfitId: 'starter_badge',
  loadout: { ...DEFAULT_LOADOUT },
};

function heroFromProfile(profile: UserProfile | null): HeroAppearance {
  if (!profile) return { ...FALLBACK_HERO, loadout: { ...DEFAULT_LOADOUT } };
  return {
    id: profile.id,
    displayName: profile.displayName,
    characterType: profile.characterType,
    color: profile.color,
    outfitId: profile.equippedOutfit,
    loadout: profile.equippedLoadout ? { ...profile.equippedLoadout } : undefined,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const socketRef = useRef<GameSocketClient | null>(null);

  // Session token stays strictly in memory (never written to localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const profileRef = useRef<UserProfile | null>(null);

  const [settings, setSettings] = useState<PlayerSettings>(DEFAULT_SETTINGS);
  const settingsRef = useRef<PlayerSettings>(DEFAULT_SETTINGS);

  const [screen, setScreen] = useState<ActiveScreen>('title');
  const screenRef = useRef<ActiveScreen>('title');
  const [returnScreen, setReturnScreen] = useState<ActiveScreen>('title');

  const [activeLevelId, setActiveLevelId] = useState<string>('w1-l1');
  const activeLevelRef = useRef<string>('w1-l1');
  const [lobbyDefaultLevel, setLobbyDefaultLevel] = useState<string>('w1-l1');

  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const roomRef = useRef<RoomStatePayload | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [transactions, setTransactions] = useState<CoinTransaction[]>([]);
  const [results, setResults] = useState<LevelResultsSummary | null>(null);

  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [rttMs, setRttMs] = useState<number | null>(null);
  const [hud, setHud] = useState<HudTelemetry | null>(null);
  const [chatFeed, setChatFeed] = useState<ChatFeedItem[]>([]);
  const [notice, setNotice] = useState<BannerNotice | null>(null);
  const [rewardNotice, setRewardNotice] = useState<BannerNotice | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive(document));

  const [bootError, setBootError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const noticeSeqRef = useRef(0);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rewardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintIndexRef = useRef(0);
  const lastHintCpRef = useRef(-1);
  const hudRef = useRef<HudTelemetry | null>(null);
  const pendingSoloStartRef = useRef<string | null>(null);
  const activeCampaignCodeRef = useRef<{ code: string; mode: 'solo' | 'private' } | null>(null);
  const hasAutostartedRef = useRef(false);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    screenRef.current = screen;
    const bodyState =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused' || (screen === 'settings' && returnScreen === 'paused')
          ? 'paused'
          : screen === 'results'
            ? 'gameover'
            : 'title';
    document.body.dataset.state = bodyState;
  }, [screen, returnScreen]);
  useEffect(() => {
    activeLevelRef.current = activeLevelId;
  }, [activeLevelId]);
  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  const showNotice = useCallback((kind: BannerNotice['kind'], text: string, ms = 3600) => {
    noticeSeqRef.current += 1;
    const item: BannerNotice = { id: noticeSeqRef.current, kind, text };
    if (kind === 'reward') {
      setRewardNotice(item);
      if (rewardTimerRef.current) clearTimeout(rewardTimerRef.current);
      rewardTimerRef.current = setTimeout(() => setRewardNotice(null), Math.max(ms, 3800));
      return;
    }
    setNotice(item);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), ms);
  }, []);

  useEffect(() => {
    let rafId = 0;
    const sync = (active: boolean) => {
      setIsFullscreen(active);
      engineRef.current?.handleResize();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => engineRef.current?.handleResize());
    };
    const unsubscribe = subscribeFullscreenChange(document, sync);
    sync(isFullscreenActive(document));
    return () => {
      cancelAnimationFrame(rafId);
      unsubscribe();
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const result = await toggleFullscreen(document.documentElement, document);
    if (result.ok) {
      setIsFullscreen(result.active);
      engineRef.current?.handleResize();
      return;
    }
    setIsFullscreen(isFullscreenActive(document));
    showNotice('info', result.message, 4500);
  }, [showNotice]);

  const handleRequestHint = useCallback(() => {
    const def = getLevelDef(activeLevelRef.current);
    if (!def || def.hints.length === 0) return;
    const cpIdx = hudRef.current?.checkpointIndex ?? 0;
    if (cpIdx !== lastHintCpRef.current) {
      lastHintCpRef.current = cpIdx;
      hintIndexRef.current = Math.min(cpIdx, def.hints.length - 1);
    }
    const text = def.hints[hintIndexRef.current % def.hints.length];
    hintIndexRef.current = (hintIndexRef.current + 1) % def.hints.length;
    engineRef.current?.clearHintSuggestion();
    showNotice('hint', `Hint: ${text}`, 6500);
  }, [showNotice]);

  const refreshProfileAndCampaigns = useCallback(async (tok: string) => {
    try {
      const [meRes, campRes] = await Promise.all([api.me(tok), api.campaigns(tok)]);
      setProfile(meRes.profile);
      setSettings(meRes.profile.settings);
      setCampaigns(campRes.campaigns);
      engineRef.current?.updateSettings(meRes.profile.settings);
      engineRef.current?.updateHeroAppearance(heroFromProfile(meRes.profile));
    } catch {
      // Transient refresh error handled silently
    }
  }, []);

  const updateSettings = useCallback((patch: Partial<PlayerSettings>) => {
    setSettings((prev) => {
      const next: PlayerSettings = {
        ...prev,
        ...patch,
        keyBindings: patch.keyBindings ? { ...prev.keyBindings, ...patch.keyBindings } : prev.keyBindings,
      };
      engineRef.current?.updateSettings(next);
      return next;
    });
    const tok = tokenRef.current;
    if (tok) {
      void api.updateSettings(tok, patch).catch(() => {
        // Keep local preference active even if offline briefly
      });
    }
  }, []);

  const beginSoloPlayImmediate = useCallback((levelId: string) => {
    const safeLevel = getLevelDef(levelId) ? levelId : 'w1-l1';
    setModalError(null);
    setResults(null);
    setActiveLevelId(safeLevel);
    activeLevelRef.current = safeLevel;
    hintIndexRef.current = 0;
    lastHintCpRef.current = -1;
    document.body.dataset.state = 'playing';
    setScreen('playing');
    screenRef.current = 'playing';
    activeCampaignCodeRef.current = null;
    pendingSoloStartRef.current = safeLevel;

    engineRef.current?.startLocalSessionImmediate(
      safeLevel,
      heroFromProfile(profileRef.current),
      settingsRef.current.assistMode,
    );

    if (tokenRef.current) {
      socketRef.current?.send({
        type: 'room:create',
        mode: 'solo',
        levelId: safeLevel,
        assistMode: settingsRef.current.assistMode,
      });
      pendingSoloStartRef.current = null;
    }
  }, []);

  const handleServerMessage = useCallback(
    (msg: ServerWsMessage) => {
      switch (msg.type) {
        case 'error':
          setModalError(msg.message);
          showNotice('error', msg.message, 4200);
          break;
        case 'room:state': {
          const nextRoom = msg.room;
          setRoom(nextRoom);
          setModalError(null);
          activeCampaignCodeRef.current = {
            code: nextRoom.campaignCode,
            mode: nextRoom.isSolo ? 'solo' : 'private',
          };
          if (nextRoom.phase === 'playing') {
            setResults(null);
            setActiveLevelId(nextRoom.levelId);
            if (screenRef.current !== 'playing' && screenRef.current !== 'paused' && screenRef.current !== 'settings') {
              document.body.dataset.state = 'playing';
              setScreen('playing');
              engineRef.current?.loadLevel(nextRoom.levelId, false);
              engineRef.current?.setMode('playing');
            }
          } else if (nextRoom.phase === 'lobby') {
            if (!nextRoom.isSolo && screenRef.current !== 'lobby') {
              setScreen('lobby');
              engineRef.current?.setMode('title');
            }
          }
          break;
        }
        case 'room:closed':
          setRoom(null);
          showNotice('info', msg.reason, 5000);
          if (screenRef.current === 'playing' || screenRef.current === 'paused') {
            setScreen('title');
            engineRef.current?.setMode('title');
          }
          break;
        case 'snapshot':
          engineRef.current?.applyServerSnapshot(msg.snapshot);
          break;
        case 'events':
          engineRef.current?.applyServerEvents(msg.events);
          break;
        case 'quick_chat': {
          const item: ChatFeedItem = {
            id: `${msg.playerId}_${msg.timestamp}_${Math.random()}`,
            displayName: msg.displayName,
            color: msg.color,
            label: msg.label,
          };
          setChatFeed((prev) => [...prev.slice(-2), item]);
          engineRef.current?.sound.ping();
          window.setTimeout(() => {
            setChatFeed((prev) => prev.filter((c) => c.id !== item.id));
          }, 4200);
          break;
        }
        case 'reward':
          showNotice('reward', `+${formatCoins(msg.reward.amount)} coins · ${msg.reward.reason}`, 3800);
          setProfile((prev) => (prev ? { ...prev, coins: msg.reward.newBalance } : prev));
          break;
        case 'profile:sync':
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  coins: msg.coins,
                  unlockedLevels: msg.unlockedLevels,
                  achievements: msg.achievements,
                }
              : prev,
          );
          break;
        case 'results':
          setResults(msg.results);
          document.body.dataset.state = 'gameover';
          setScreen('results');
          engineRef.current?.setMode('paused');
          if (tokenRef.current) {
            void refreshProfileAndCampaigns(tokenRef.current);
          }
          break;
      }
    },
    [refreshProfileAndCampaigns, showNotice],
  );

  // Mount isolated Three.js engine & WebSocket client ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const socket = new GameSocketClient({
      onState: (st) => setConnState(st),
      onLatency: (ms) => setRttMs(ms),
      onMessage: (m) => handleServerMessage(m),
      onAuthenticated: () => {
        if (pendingSoloStartRef.current) {
          const lvl = pendingSoloStartRef.current;
          pendingSoloStartRef.current = null;
          socket.send({
            type: 'room:create',
            mode: 'solo',
            levelId: lvl,
            assistMode: settingsRef.current.assistMode,
          });
        } else if (activeCampaignCodeRef.current && (screenRef.current === 'playing' || screenRef.current === 'lobby')) {
          socket.send({
            type: 'room:resume_campaign',
            campaignCode: activeCampaignCodeRef.current.code,
            mode: activeCampaignCodeRef.current.mode,
          });
        }
      },
    });
    socketRef.current = socket;

    let engine: GameEngine | null = null;
    try {
      engine = new GameEngine(container, DEFAULT_SETTINGS, FALLBACK_HERO, {
        onSendInput: (input: PlayerInput) => {
          socket.send({ type: 'input', input });
        },
        onPingWorld: (x, y, z) => {
          socket.send({ type: 'ping_world', x, y, z, label: 'Look here' });
        },
        onQuickChatKey: (idx) => {
          const opt = QUICK_CHAT_OPTIONS[idx];
          if (opt) socket.send({ type: 'quick_chat', id: opt.id });
        },
        onTogglePause: () => {
          if (screenRef.current === 'playing') {
            setScreen('paused');
            engine?.setMode('paused');
          } else if (screenRef.current === 'paused') {
            setScreen('playing');
            engine?.setMode('playing');
          }
        },
        onToggleMute: () => {
          updateSettings({ muted: !settingsRef.current.muted });
        },
        onRequestHint: handleRequestHint,
        onHudUpdate: (nextHud) => {
          hudRef.current = nextHud;
          setHud(nextHud);
        },
        onCaption: (text) => showNotice('info', text, 2600),
        onContextLost: (lost) => setContextLost(lost),
      });
      engineRef.current = engine;
    } catch (err) {
      console.error('[Skybound Chaos] Failed to initialize 3D renderer:', err);
      setContextLost(true);
    }

    const params = new URLSearchParams(window.location.search);
    if (engine && params.get('autostart') === '1' && !hasAutostartedRef.current) {
      hasAutostartedRef.current = true;
      beginSoloPlayImmediate('w1-l1');
    }

    return () => {
      socket.disconnect();
      engine?.dispose();
      socketRef.current = null;
      engineRef.current = null;
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (rewardTimerRef.current) clearTimeout(rewardTimerRef.current);
    };
  }, [beginSoloPlayImmediate, handleRequestHint, handleServerMessage, showNotice, updateSettings]);

  const applyAuthenticatedSession = useCallback((newToken: string, newProfile: UserProfile) => {
    setToken(newToken);
    tokenRef.current = newToken;
    setProfile(newProfile);
    profileRef.current = newProfile;
    setSettings(newProfile.settings);
    settingsRef.current = newProfile.settings;
    setBootError(null);
    setModalError(null);
    engineRef.current?.updateSettings(newProfile.settings);
    engineRef.current?.updateHeroAppearance(heroFromProfile(newProfile));
    socketRef.current?.setTokenAndConnect(newToken);
    void api
      .campaigns(newToken)
      .then((res) => setCampaigns(res.campaigns))
      .catch(() => {});
  }, []);

  const bootGuest = useCallback(async () => {
    setBootError(null);
    try {
      const res = await api.createGuest();
      applyAuthenticatedSession(res.token, res.profile);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Unable to reach game server.');
      setConnState('disconnected');
    }
  }, [applyAuthenticatedSession]);

  const handleReconnectNow = useCallback(() => {
    if (tokenRef.current) {
      socketRef.current?.reconnectNow();
    } else {
      void bootGuest();
    }
  }, [bootGuest]);

  useEffect(() => {
    void bootGuest();
  }, [bootGuest]);

  // Press Enter or Space on title screen (when no button/input focused) to start solo immediately
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screenRef.current !== 'title') return;
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      const active = document.activeElement;
      if (active && active !== document.body && active.tagName !== 'CANVAS') return;
      e.preventDefault();
      beginSoloPlayImmediate('w1-l1');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [beginSoloPlayImmediate]);

  const navigateTo = useCallback(
    (target: ActiveScreen) => {
      setModalError(null);
      if (target === 'customize' || target === 'outfits') {
        if (!profileRef.current) {
          showNotice('info', 'Connecting to server… please try again in a moment.');
          return;
        }
        engineRef.current?.setMode('showcase');
      } else if (target === 'title') {
        if (profileRef.current) {
          engineRef.current?.updateHeroAppearance(heroFromProfile(profileRef.current));
        }
        engineRef.current?.setMode('title');
      } else if (target === 'continue' && tokenRef.current) {
        void api
          .campaigns(tokenRef.current)
          .then((res) => setCampaigns(res.campaigns))
          .catch(() => {});
      }
      setReturnScreen(screenRef.current);
      setScreen(target);
    },
    [showNotice],
  );

  const handlePreviewChange = useCallback(
    (patch: { characterType: CharacterType; color: string; outfitId: string; loadout?: CosmeticLoadout }) => {
      const p = profileRef.current;
      engineRef.current?.updateHeroAppearance({
        id: p?.id ?? 'local',
        displayName: p?.displayName ?? 'Explorer',
        characterType: patch.characterType,
        color: patch.color,
        outfitId: patch.outfitId,
        loadout: patch.loadout ? { ...patch.loadout } : undefined,
      });
    },
    [],
  );

  const handleSaveCharacter = async (displayName: string, characterType: CharacterType, color: string) => {
    const tok = tokenRef.current;
    if (!tok) return;
    setBusy(true);
    setModalError(null);
    try {
      const res = await api.updateProfile(tok, { displayName, characterType, color });
      setProfile(res.profile);
      engineRef.current?.updateHeroAppearance(heroFromProfile(res.profile));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save character.');
    } finally {
      setBusy(false);
    }
  };

  const handlePurchaseCharacter = async (characterId: CharacterType): Promise<boolean> => {
    const tok = tokenRef.current;
    if (!tok) return false;
    setBusy(true);
    setModalError(null);
    try {
      const res = await api.purchaseCharacter(tok, characterId);
      setProfile(res.profile);
      const sel = await api.updateProfile(tok, { characterType: characterId });
      setProfile(sel.profile);
      engineRef.current?.updateHeroAppearance(heroFromProfile(sel.profile));
      engineRef.current?.sound.buyOutfit();
      showNotice('reward', 'Character unlocked and selected!', 4000);
      return true;
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Character unlock failed.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handlePurchaseOutfit = async (outfitId: string): Promise<boolean> => {
    const tok = tokenRef.current;
    if (!tok) return false;
    setBusy(true);
    setModalError(null);
    try {
      const res = await api.purchaseOutfit(tok, outfitId);
      setProfile(res.profile);
      const eq = await api.equipOutfit(tok, outfitId);
      setProfile(eq.profile);
      engineRef.current?.updateHeroAppearance(heroFromProfile(eq.profile));
      engineRef.current?.sound.buyOutfit();
      const def = OUTFIT_BY_ID[outfitId];
      const msg =
        def?.bundleItemIds && def.bundleItemIds.length > 0
          ? `${def.name} unlocked (${def.bundleItemIds.length} pieces) and equipped!`
          : `${def?.name ?? 'Item'} unlocked and equipped!`;
      showNotice('reward', msg, 4000);
      return true;
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Purchase failed.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleEquipOutfit = async (outfitId: string): Promise<boolean> => {
    const tok = tokenRef.current;
    if (!tok) return false;
    setBusy(true);
    setModalError(null);
    try {
      const res = await api.equipOutfit(tok, outfitId);
      setProfile(res.profile);
      engineRef.current?.updateHeroAppearance(heroFromProfile(res.profile));
      return true;
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to equip cosmetic.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleEquipLoadout = async (patch: CosmeticLoadoutPatch): Promise<boolean> => {
    const tok = tokenRef.current;
    if (!tok) return false;
    setBusy(true);
    setModalError(null);
    try {
      const res = await api.equipLoadout(tok, patch);
      setProfile(res.profile);
      engineRef.current?.updateHeroAppearance(heroFromProfile(res.profile));
      return true;
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to update loadout.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshTransactions = async () => {
    const tok = tokenRef.current;
    if (!tok) return;
    try {
      const res = await api.transactions(tok);
      setTransactions(res.transactions);
    } catch {
      // ignore
    }
  };

  const handleReturnToTitleFromGame = () => {
    pendingSoloStartRef.current = null;
    activeCampaignCodeRef.current = null;
    socketRef.current?.send({ type: 'room:leave' });
    setRoom(null);
    setResults(null);
    setScreen('title');
    engineRef.current?.loadLevel('w1-l1', true);
    engineRef.current?.setMode('title');
    if (tokenRef.current) {
      void api
        .campaigns(tokenRef.current)
        .then((res) => setCampaigns(res.campaigns))
        .catch(() => {});
    }
  };

  const levelEntry = LEVEL_CATALOG_BY_ID[activeLevelId];
  const isHost = Boolean(!room || (profile && room.hostId === profile.id));
  const rootClasses = [
    'relative h-full w-full overflow-hidden bg-[#161c28]',
    settings.highContrast ? 'app-high-contrast' : '',
    settings.textSize === 'large' ? 'app-text-large' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClasses}>
      {/* Dedicated empty Three.js WebGL mount container (mounted once, never React-managed children) */}
      <div ref={mountRef} className="absolute inset-0 z-0" />

      {contextLost && (
        <div
          role="alert"
          className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0e131d]/95 p-6 text-center"
        >
          <h2 className="font-display text-2xl font-extrabold text-[#f7be57]">Graphics Context Paused</h2>
          <p className="mt-2 max-w-md text-sm text-[#d4dce8]">
            The browser paused WebGL rendering. Your progress is safe at your last checkpoint.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary-brass mt-5 min-h-[44px] rounded-xl px-6 text-sm font-extrabold"
          >
            Reload Game
          </button>
        </div>
      )}

      {screen === 'title' && (
        <TitleOverlay
          profile={profile}
          campaigns={campaigns}
          connState={connState}
          rttMs={rttMs}
          bootError={bootError}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void handleToggleFullscreen()}
          onRetryBoot={() => void bootGuest()}
          onReconnectNow={handleReconnectNow}
          onPlaySolo={() => beginSoloPlayImmediate('w1-l1')}
          onNavigate={navigateTo}
        />
      )}

      {(screen === 'customize' || screen === 'outfits') && profile && (
        <CustomizeDrawer
          initialTab={screen === 'outfits' ? 'outfits' : 'character'}
          profile={profile}
          transactions={transactions}
          busy={busy}
          error={modalError}
          onPreviewChange={handlePreviewChange}
          onRotateHero={(d) => engineRef.current?.rotateShowcase(d)}
          onSaveCharacter={handleSaveCharacter}
          onPurchaseCharacter={handlePurchaseCharacter}
          onPurchaseOutfit={handlePurchaseOutfit}
          onEquipOutfit={handleEquipOutfit}
          onEquipLoadout={handleEquipLoadout}
          onRefreshTransactions={handleRefreshTransactions}
          onOpenAccount={() => navigateTo('account')}
          onClose={() => navigateTo('title')}
        />
      )}

      {screen === 'worlds' && (
        <WorldSelectModal
          profile={profile}
          currentLevelId={room?.levelId ?? activeLevelId}
          onStartSoloLevel={(lvl) => beginSoloPlayImmediate(lvl)}
          onHostCoopLevel={(lvl) => {
            setLobbyDefaultLevel(lvl);
            setScreen('lobby');
          }}
          onClose={() => navigateTo('title')}
        />
      )}

      {screen === 'lobby' && (
        <LobbyModal
          profile={profile}
          room={room}
          initialLevelId={lobbyDefaultLevel}
          initialAssistMode={settings.assistMode}
          error={modalError}
          onCreatePrivateRoom={(levelId, assistMode) => {
            setModalError(null);
            socketRef.current?.send({ type: 'room:create', mode: 'private', levelId, assistMode });
          }}
          onJoinRoom={(roomCode) => {
            setModalError(null);
            socketRef.current?.send({ type: 'room:join', roomCode });
          }}
          onResumeCampaign={(campaignCode, mode) => {
            setModalError(null);
            socketRef.current?.send({ type: 'room:resume_campaign', campaignCode, mode });
          }}
          onToggleReady={(ready) => socketRef.current?.send({ type: 'room:ready', ready })}
          onSelectLevel={(levelId, assistMode) =>
            socketRef.current?.send({ type: 'room:select_level', levelId, assistMode })
          }
          onStartGame={() => socketRef.current?.send({ type: 'room:start' })}
          onLeaveRoom={() => {
            activeCampaignCodeRef.current = null;
            socketRef.current?.send({ type: 'room:leave' });
            setRoom(null);
          }}
          onClose={() => navigateTo('title')}
        />
      )}

      {screen === 'continue' && (
        <ContinueModal
          campaigns={campaigns}
          error={modalError}
          onResume={(code, mode) => {
            setModalError(null);
            socketRef.current?.send({ type: 'room:resume_campaign', campaignCode: code, mode });
          }}
          onClose={() => navigateTo('title')}
        />
      )}

      {screen === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setScreen(returnScreen === 'paused' ? 'paused' : 'title')}
        />
      )}

      {screen === 'account' && (
        <AccountModal
          profile={profile}
          busy={busy}
          error={modalError}
          onLogin={async (username, password) => {
            setBusy(true);
            setModalError(null);
            try {
              const res = await api.login(username, password);
              applyAuthenticatedSession(res.token, res.profile);
              showNotice('info', `Signed in as ${res.profile.displayName}`);
            } catch (err) {
              setModalError(err instanceof Error ? err.message : 'Sign-in failed.');
            } finally {
              setBusy(false);
            }
          }}
          onRegister={async (username, password, displayName) => {
            setBusy(true);
            setModalError(null);
            try {
              const res = await api.register(username, password, displayName);
              applyAuthenticatedSession(res.token, res.profile);
              showNotice('info', `Welcome, ${res.profile.displayName}!`);
            } catch (err) {
              setModalError(err instanceof Error ? err.message : 'Registration failed.');
            } finally {
              setBusy(false);
            }
          }}
          onLinkGuest={async (username, password) => {
            const tok = tokenRef.current;
            if (!tok) return;
            setBusy(true);
            setModalError(null);
            try {
              const res = await api.linkAccount(tok, username, password);
              setProfile(res.profile);
              showNotice('reward', 'Guest progress saved to your new account!');
            } catch (err) {
              setModalError(err instanceof Error ? err.message : 'Could not link account.');
            } finally {
              setBusy(false);
            }
          }}
          onLogout={async () => {
            const tok = tokenRef.current;
            setBusy(true);
            try {
              if (tok) await api.logout(tok);
            } catch {
              // ignore
            } finally {
              setBusy(false);
            }
            socketRef.current?.send({ type: 'room:leave' });
            setRoom(null);
            setCampaigns([]);
            await bootGuest();
          }}
          onClose={() => navigateTo('title')}
        />
      )}

      {screen === 'credits' && <CreditsModal onClose={() => navigateTo('title')} />}

      {(screen === 'playing' || screen === 'paused') && (
        <HudOverlay
          levelCode={levelEntry?.code ?? '1-1'}
          levelName={levelEntry?.name ?? 'Pier Entrance'}
          hud={hud}
          profile={profile}
          room={room}
          connState={connState}
          rttMs={rttMs}
          authenticated={Boolean(token)}
          muted={settings.muted}
          isFullscreen={isFullscreen}
          notice={screen === 'playing' ? notice : null}
          rewardNotice={rewardNotice}
          chatFeed={chatFeed}
          onToggleMute={() => updateSettings({ muted: !settingsRef.current.muted })}
          onToggleFullscreen={() => void handleToggleFullscreen()}
          onRequestHint={handleRequestHint}
          onReconnectNow={handleReconnectNow}
          onTogglePause={() => {
            if (screenRef.current === 'playing') {
              setScreen('paused');
              engineRef.current?.setMode('paused');
            } else {
              setScreen('playing');
              engineRef.current?.setMode('playing');
            }
          }}
          onDismissTutorial={(id) => engineRef.current?.dismissTutorial(id)}
          onQuickChat={(id: QuickChatId) => socketRef.current?.send({ type: 'quick_chat', id })}
          onPingForward={() => engineRef.current?.triggerPingForward()}
          onEmote={(emote: EmoteType) => socketRef.current?.send({ type: 'emote', emote })}
        />
      )}

      {/* Global reward & informational toasts when outside active gameplay (e.g. Title, Pause, Workshop Locker) */}
      {screen !== 'playing' && ((rewardNotice && screen !== 'paused') || notice) && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex flex-col items-center gap-1.5 px-4">
          {rewardNotice && screen !== 'paused' && (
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

      {screen === 'paused' && (
        <PauseModal
          levelCode={levelEntry?.code ?? '1-1'}
          levelName={levelEntry?.name ?? 'Pier Entrance'}
          room={room}
          isHost={isHost}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void handleToggleFullscreen()}
          onResume={() => {
            setScreen('playing');
            engineRef.current?.setMode('playing');
          }}
          onRestartLevel={() => {
            if (room) {
              socketRef.current?.send({ type: 'room:restart_level' });
            } else {
              engineRef.current?.startLocalSessionImmediate(
                activeLevelRef.current,
                heroFromProfile(profileRef.current),
                settingsRef.current.assistMode,
              );
            }
            setScreen('playing');
            engineRef.current?.setMode('playing');
          }}
          onOpenSettings={() => navigateTo('settings')}
          onReturnToMenu={handleReturnToTitleFromGame}
        />
      )}

      {screen === 'results' && results && (
        <ResultsModal
          results={results}
          onNextLevel={(nextId) => {
            if (room && !room.isSolo && isHost) {
              socketRef.current?.send({ type: 'room:select_level', levelId: nextId, assistMode: room.assistMode });
              socketRef.current?.send({ type: 'room:start' });
            } else {
              beginSoloPlayImmediate(nextId);
            }
          }}
          onReplay={() => {
            if (room) {
              socketRef.current?.send({ type: 'room:restart_level' });
              setResults(null);
              setScreen('playing');
              engineRef.current?.setMode('playing');
            } else {
              beginSoloPlayImmediate(activeLevelRef.current);
            }
          }}
          onReturnToMenu={handleReturnToTitleFromGame}
        />
      )}
    </div>
  );
}
