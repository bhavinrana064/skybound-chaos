import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from '../../assets/audio.ts';
import { animateCharacterRig, buildCharacterRig, type CharacterRig } from '../../assets/characters.ts';
import {
  SKY_FOG_COLOR,
  buildCheckpointMesh,
  buildCloudField,
  buildCoinCacheMesh,
  buildConduitMesh,
  buildConveyorMesh,
  buildCrateMesh,
  buildCrateResetPadMesh,
  buildFinishArchMesh,
  buildGateMesh,
  buildLandmarkMesh,
  buildLeverMesh,
  buildMovingPlatformMesh,
  buildPlatformMesh,
  buildPressurePlateMesh,
  buildSeesawMesh,
  buildSkyDome,
  buildSweeperMesh,
  buildWindFanMesh,
  createSharedMaterials,
  type CheckpointVisual,
  type CloudFieldHandle,
  type CoinCacheVisual,
  type ConveyorVisual,
  type CrateVisual,
  type FinishArchVisual,
  type GateVisual,
  type LandmarkVisual,
  type LeverVisual,
  type PlateVisual,
  type SeesawVisual,
  type SharedMaterials,
  type SweeperVisual,
  type WindFanVisual,
} from '../../assets/props.ts';
import {
  buildBreakableWallMesh,
  buildClimbNetMesh,
  buildSwingRopeMesh,
  buildWaterSurgeMesh,
  formatPropLabel,
  tryBuildSpecializedCrateMesh,
  tryBuildSpecializedLeverMesh,
  tryBuildSpecializedMovingPlatformMesh,
  tryBuildSpecializedPlateMesh,
  tryBuildSpecializedPlatformMesh,
  type BreakableWallVisual,
  type SwingRopeVisual,
  type WaterSurgeVisual,
} from '../../assets/mechanicsProps.ts';
import {
  buildLogMesh,
  buildLogResetPadMesh,
  buildLogSlotMesh,
  buildMirrorPuzzleRig,
  buildPendulumMesh,
  buildRotatingPlatformMesh,
  buildSafePathMural,
  buildSafeTileMesh,
  buildSceneryProp,
  buildSequencePuzzleRig,
  updateMirrorBeam,
  type LogMeshHandle,
  type LogSlotMeshHandle,
  type MirrorPuzzleHandle,
  type PendulumMeshHandle,
  type SafeTileHandle,
  type SequencePuzzleHandle,
} from '../../assets/puzzleProps.ts';
import { createProceduralTextures, type ProceduralTextureSet } from '../../assets/textures.ts';
import {
  buildAmbientMotes,
  buildOceanSurface,
  updateSkyDomeTheme,
  type AmbientMotesHandle,
  type OceanHandle,
} from '../../assets/worldProps.ts';
import { CHARACTER_TYPES } from '../../shared/catalog.ts';
import { loadoutFromLegacyOutfit, serializeLoadoutKey } from '../../shared/cosmetics.ts';
import { getLevelDef } from '../../shared/levels/skyFoundry.ts';
import { addPlayerToWorld, createWorldState, stepWorld } from '../../shared/physics.ts';
import {
  computeThrowVelocity,
  dirIndexToYaw,
  getSafeTileId,
  getSafeTileWorldPos,
  getSwingRopeBobPos,
  getThrowOrigin,
  isCrateThrowable,
  notchToRoman,
  sampleThrowArc,
} from '../../shared/puzzles.ts';
import { getWorldTheme } from '../../shared/worldThemes.ts';
import {
  PLAYER_PHYSICS,
  PUZZLE_SYMBOL_META,
  SIM_DT,
  type CharacterType,
  type CosmeticLoadout,
  type LevelDef,
  type PlayerInput,
  type PlayerSettings,
  type SimEvent,
  type SimWorldState,
  type WorldSnapshot,
} from '../../shared/types.ts';
import { isFullscreenActive } from '../utils/fullscreen.ts';

export type EngineCameraMode = 'title' | 'showcase' | 'playing' | 'paused';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  kind: 'player' | 'prompt' | 'ping';
  text: string;
  subtext?: string;
  color: string;
  glyph?: string;
}

export interface HudTelemetry {
  objective: string;
  checkpointIndex: number;
  reachedCheckpoints: number[];
  totalCheckpoints: number;
  respawnProgress: number;
  elapsedSeconds: number;
  falls: number;
  tutorial: { id: string; title: string; body: string } | null;
  activePrompt: string | null;
  carryingKind: 'none' | 'crate' | 'log';
  carryingLogNotch: 1 | 2 | 3 | null;
  hintSuggested: boolean;
  players: Array<{ id: string; displayName: string; characterType: CharacterType; color: string; connected: boolean }>;
  labels: ProjectedLabel[];
}

export interface EngineCallbacks {
  onSendInput: (input: PlayerInput) => void;
  onPingWorld: (x: number, y: number, z: number) => void;
  onQuickChatKey: (index: number) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRequestHint: () => void;
  onHudUpdate: (hud: HudTelemetry) => void;
  onCaption: (text: string) => void;
  onContextLost: (lost: boolean) => void;
}

export interface HeroAppearance {
  id: string;
  displayName: string;
  characterType: CharacterType;
  color: string;
  outfitId: string;
  loadout?: CosmeticLoadout;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const CHAR_GLYPH = new Map(CHARACTER_TYPES.map((c) => [c.id, c.glyph]));
const CHAR_NAME = new Map(CHARACTER_TYPES.map((c) => [c.id, c.name]));
const NOTCH_HEX: Record<1 | 2 | 3, string> = { 1: '#f59e0b', 2: '#14b8a6', 3: '#ec4899' };
const MAX_PARTICLES = 150;

// Pre-allocated scratch math helpers (zero GC inside render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _raycaster = new THREE.Raycaster();
const _colorScratch = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function isTypingInField(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly cb: EngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isSoftwareGl: boolean;
  private readonly textures: ProceduralTextureSet;
  private readonly mats: SharedMaterials;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly skyDome: THREE.Mesh;
  private readonly clouds: CloudFieldHandle;
  private readonly ocean: OceanHandle;
  private readonly ambientMotes: AmbientMotesHandle;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private currentShadowSize = 1024;
  private readonly levelGroup: THREE.Group;
  private readonly actorsGroup: THREE.Group;
  private readonly pingGroup: THREE.Group;
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly particles: Particle[];
  private particleCursor = 0;
  private readonly throwArcMesh: THREE.InstancedMesh;
  private readonly envTexture: THREE.Texture;
  public readonly sound: SoundEngine;

  // Scene dynamic handles
  private level: LevelDef | null = null;
  private crateVis: Map<string, CrateVisual> = new Map();
  private logVis: Map<string, LogMeshHandle> = new Map();
  private logSlotVis: Map<string, LogSlotMeshHandle> = new Map();
  private sequenceVis: Map<string, SequencePuzzleHandle> = new Map();
  private mirrorVis: Map<string, MirrorPuzzleHandle> = new Map();
  private safeTileVis: Map<string, SafeTileHandle & { baseX: number; baseZ: number; lastLit: boolean }> = new Map();
  private pendulumVis: Map<string, PendulumMeshHandle> = new Map();
  private rotatingVis: Map<string, THREE.Group> = new Map();
  private breakableWallVis: Map<string, BreakableWallVisual> = new Map();
  private swingRopeVis: Map<string, SwingRopeVisual> = new Map();
  private waterSurgeVis: Map<string, WaterSurgeVisual> = new Map();
  private plateVis: Map<string, PlateVisual> = new Map();
  private leverVis: Map<string, LeverVisual> = new Map();
  private gateVis: Map<string, GateVisual> = new Map();
  private movingVis: Map<string, THREE.Group> = new Map();
  private conveyorVis: ConveyorVisual[] = [];
  private fanVis: WindFanVisual[] = [];
  private seesawVis: Map<string, SeesawVisual> = new Map();
  private sweeperVis: Map<string, SweeperVisual> = new Map();
  private checkpointVis: CheckpointVisual[] = [];
  private cacheVis: Map<string, CoinCacheVisual> = new Map();
  private finishVis: FinishArchVisual | null = null;
  private conduits: Array<{ mat: THREE.MeshStandardMaterial; signalId: string }> = [];
  private landmarks: LandmarkVisual[] = [];
  private cameraObstacles: THREE.Object3D[] = [];
  private pingMeshes: Map<string, THREE.Group> = new Map();

  // Actors
  private rigs: Map<string, CharacterRig> = new Map();
  private showcaseRig: CharacterRig | null = null;
  private hero: HeroAppearance;

  // State & networking
  private mode: EngineCameraMode = 'title';
  private settings: PlayerSettings;
  private localWorld: SimWorldState | null = null;
  private latestSnapshot: WorldSnapshot | null = null;
  private simAccumulator = 0;
  private inputSeq = 0;
  private inputSendAccum = 0;
  private hudAccum = 0;
  private attrAccum = 0;
  private elapsed = 0;
  private lastFrameMs = 0;
  private rafId = 0;
  private timerId = 0;
  private disposed = false;
  private dismissedTutorials: Set<string> = new Set();
  private hitstopTimer = 0;
  private trauma = 0;
  private secondsSinceProgress = 0;

  // Camera (starts directly on the sunlit title framing)
  private camYaw = 0;
  private camPitch = 0.34;
  private camPos = new THREE.Vector3(-1.6, 4.3, 9.6);
  private camLook = new THREE.Vector3(0.4, 1.5, -2.5);
  private showcaseYaw = Math.PI + 0.3;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input
  private heldKeys: Set<string> = new Set();
  private jumpQueued = false;
  private interactQueued = false;
  private rotateQueued = false;
  private interactDownAt: number | null = null;
  private throwQueued = false;
  private throwPowerQueued = 0.65;
  private gamepadJumpPrev = false;
  private gamepadInteractPrev = false;

  // Resize observer
  private readonly resizeObserver: ResizeObserver;
  private viewWidth = 1280;
  private viewHeight = 720;

  constructor(container: HTMLElement, settings: PlayerSettings, hero: HeroAppearance, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = settings;
    this.hero = { ...hero };
    this.cb = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.sound = new SoundEngine();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyGraphicsSettings(settings);

    const rect = container.getBoundingClientRect();
    this.viewWidth = Math.max(300, Math.round(rect.width || window.innerWidth));
    this.viewHeight = Math.max(200, Math.round(rect.height || window.innerHeight));
    this.renderer.setSize(this.viewWidth, this.viewHeight, false);
    this.renderer.domElement.className = 'block w-full h-full outline-none';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY_FOG_COLOR);
    this.scene.fog = new THREE.Fog(SKY_FOG_COLOR, 105, 310);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(envScene, 0.04).texture;
    envScene.dispose();
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.22;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(56, this.viewWidth / this.viewHeight, 0.2, 480);
    this.camera.position.copy(this.camPos);

    // Three-point warm/cool outdoor studio rig
    this.hemiLight = new THREE.HemisphereLight('#a8d4f4', '#546670', 0.6);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff0d2', 1.5);
    this.keyLight.position.set(24, 38, 18);
    this.keyLight.castShadow = !this.isSoftwareGl && settings.shadows && settings.graphicsQuality !== 'low';
    this.currentShadowSize = settings.graphicsQuality === 'high' ? 2048 : 1024;
    this.keyLight.shadow.mapSize.set(this.currentShadowSize, this.currentShadowSize);
    const d = 42;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 150;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight('#7ec4ef', 0.24);
    this.rimLight.position.set(-22, 16, -26);
    this.scene.add(this.rimLight);

    const maxAniso = this.isSoftwareGl ? 1 : this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.mats = createSharedMaterials(this.textures);

    this.skyDome = buildSkyDome();
    this.scene.add(this.skyDome);
    this.clouds = buildCloudField();
    this.scene.add(this.clouds.mesh);
    this.ocean = buildOceanSurface(this.textures, this.isSoftwareGl);
    this.scene.add(this.ocean.group);
    this.ambientMotes = buildAmbientMotes(72);
    this.scene.add(this.ambientMotes.mesh);
    this.syncBloomPipeline();

    this.levelGroup = new THREE.Group();
    this.actorsGroup = new THREE.Group();
    this.pingGroup = new THREE.Group();
    this.scene.add(this.levelGroup, this.actorsGroup, this.pingGroup);

    // Pre-allocated zero-GC particle pool
    const pGeo = new THREE.OctahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particles = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color('#ffffff'),
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _colorScratch.set('#ffffff'));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this.throwArcMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85, depthWrite: false }),
      12,
    );
    for (let i = 0; i < 12; i++) {
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(1);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      this.throwArcMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.throwArcMesh.instanceMatrix.needsUpdate = true;
    this.throwArcMesh.frustumCulled = false;
    this.throwArcMesh.visible = false;
    this.scene.add(this.throwArcMesh);

    this.loadLevel('w1-l1', true);
    this.rebuildShowcaseRig();
    // Restore title framing right after loadLevel resets camPos to spawn
    const isPortrait = this.camera.aspect < 0.85;
    this.camPos.set(isPortrait ? 1.2 : -1.6, isPortrait ? 4.4 : 4.3, isPortrait ? 12.6 : 9.6);
    this.camLook.set(isPortrait ? 1.4 : 0.4, 1.4, isPortrait ? -1.5 : -2.5);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastFrameMs = performance.now();
    // Draw frame 1 on the next animation frame (never call afterDraw before the first render)
    this.rafId = requestAnimationFrame(() => this.tick());
  }

  private applyGraphicsSettings(s: PlayerSettings): void {
    const cap = s.graphicsQuality === 'low' ? 1 : s.graphicsQuality === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && s.shadows && s.graphicsQuality !== 'low';
    if (this.keyLight) {
      this.keyLight.castShadow = this.renderer.shadowMap.enabled;
      const wantSize = s.graphicsQuality === 'high' ? 2048 : 1024;
      if (this.currentShadowSize !== wantSize) {
        this.currentShadowSize = wantSize;
        this.keyLight.shadow.mapSize.set(wantSize, wantSize);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
    }
    this.syncBloomPipeline();
  }

  private syncBloomPipeline(): void {
    if (!this.scene || !this.camera) return;
    const wantBloom = !this.isSoftwareGl && this.settings.bloom && this.settings.graphicsQuality !== 'low';
    if (!wantBloom) {
      if (this.composer) {
        this.composer.dispose();
        this.composer = null;
        this.bloomPass = null;
      }
      return;
    }
    const theme = getWorldTheme(this.level?.worldId ?? 'w1');
    if (!this.composer) {
      try {
        const composer = new EffectComposer(this.renderer);
        composer.addPass(new RenderPass(this.scene, this.camera));
        const bloom = new UnrealBloomPass(
          new THREE.Vector2(this.viewWidth, this.viewHeight),
          theme.bloomStrength,
          theme.bloomRadius,
          theme.bloomThreshold,
        );
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        composer.setSize(this.viewWidth, this.viewHeight);
        composer.setPixelRatio(this.renderer.getPixelRatio());
        this.composer = composer;
        this.bloomPass = bloom;
      } catch (err) {
        console.warn('Bloom pipeline unavailable; falling back to direct render:', err);
        this.composer = null;
        this.bloomPass = null;
      }
    } else if (this.bloomPass) {
      this.bloomPass.strength = theme.bloomStrength;
      this.bloomPass.radius = theme.bloomRadius;
      this.bloomPass.threshold = theme.bloomThreshold;
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(this.viewWidth, this.viewHeight);
    }
  }

  private applyWorldTheme(worldId: string): void {
    const t = getWorldTheme(worldId);
    this.scene.background = new THREE.Color(t.fogColor);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(t.fogColor);
      this.scene.fog.near = t.fogNear;
      this.scene.fog.far = t.fogFar;
    }
    updateSkyDomeTheme(this.skyDome, t);
    this.hemiLight.color.set(t.hemiSky);
    this.hemiLight.groundColor.set(t.hemiGround);
    this.hemiLight.intensity = t.hemiIntensity;
    this.keyLight.color.set(t.keyColor);
    this.keyLight.intensity = t.keyIntensity;
    this.rimLight.color.set(t.rimColor);
    this.rimLight.intensity = t.rimIntensity;
    this.renderer.toneMappingExposure = t.exposure;
    this.scene.environmentIntensity = t.envIntensity;
    this.ocean.applyTheme(t);
    this.clouds.setHighOnly(t.water.enabled);
    this.ambientMotes.setColor(t.ambientParticleColor);
    if (this.bloomPass) {
      this.bloomPass.strength = t.bloomStrength;
      this.bloomPass.radius = t.bloomRadius;
      this.bloomPass.threshold = t.bloomThreshold;
    }
  }

  public updateSettings(next: PlayerSettings): void {
    this.settings = next;
    this.applyGraphicsSettings(next);
    this.sound.setVolumes(next.masterVolume, next.musicVolume, next.sfxVolume, next.muted);
  }

  public updateHeroAppearance(hero: HeroAppearance): void {
    const prevId = this.hero.id;
    const idChanged = prevId !== hero.id;
    const prevLoadoutKey = serializeLoadoutKey(
      this.hero.loadout ?? loadoutFromLegacyOutfit(this.hero.outfitId),
    );
    const nextLoadoutKey = serializeLoadoutKey(
      hero.loadout ?? loadoutFromLegacyOutfit(hero.outfitId),
    );
    const changed =
      this.hero.characterType !== hero.characterType ||
      this.hero.color !== hero.color ||
      this.hero.outfitId !== hero.outfitId ||
      prevLoadoutKey !== nextLoadoutKey;
    this.hero = { ...hero, loadout: hero.loadout ? { ...hero.loadout } : undefined };

    if (idChanged && this.localWorld?.players[prevId] && !this.localWorld.players[hero.id]) {
      const moved = this.localWorld.players[prevId];
      moved.id = hero.id;
      this.localWorld.players[hero.id] = moved;
      delete this.localWorld.players[prevId];
      const prevRig = this.rigs.get(prevId);
      if (prevRig) {
        this.rigs.set(hero.id, prevRig);
        this.rigs.delete(prevId);
      }
      for (const c of Object.values(this.localWorld.crates)) {
        if (c.carriedBy === prevId) c.carriedBy = hero.id;
      }
      for (const l of Object.values(this.localWorld.logs)) {
        if (l.carriedBy === prevId) l.carriedBy = hero.id;
      }
      for (const r of Object.values(this.localWorld.swingRopes)) {
        if (r.riderId === prevId) r.riderId = hero.id;
      }
    }

    if (changed) {
      this.rebuildShowcaseRig();
      const existing = this.rigs.get(hero.id);
      if (existing) {
        this.actorsGroup.remove(existing.root);
        existing.dispose();
        this.rigs.delete(hero.id);
      }
    }
    if (this.localWorld?.players[hero.id]) {
      const lp = this.localWorld.players[hero.id];
      lp.displayName = hero.displayName;
      lp.characterType = hero.characterType;
      lp.color = hero.color;
      lp.outfitId = hero.outfitId;
      lp.loadout = hero.loadout ? { ...hero.loadout } : undefined;
    }
  }

  private rebuildShowcaseRig(): void {
    if (this.showcaseRig) {
      this.actorsGroup.remove(this.showcaseRig.root);
      this.showcaseRig.dispose();
      this.showcaseRig = null;
    }
    this.showcaseRig = buildCharacterRig(
      this.hero.characterType,
      this.hero.color,
      this.hero.outfitId,
      this.textures.contactShadow,
      this.hero.loadout,
    );
    this.showcaseRig.root.position.set(1.9, 0.0, 1.4);
    this.showcaseRig.root.rotation.y = this.showcaseYaw;
    this.actorsGroup.add(this.showcaseRig.root);
  }

  public setMode(mode: EngineCameraMode): void {
    const prevMode = this.mode;
    this.mode = mode;
    if (mode !== 'playing') {
      this.clearHeldInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    if (mode === 'showcase' && prevMode !== 'showcase') {
      this.showcaseYaw = Math.PI + 0.3;
    }
    if (mode === 'playing' && prevMode !== 'paused') {
      this.camYaw = this.level?.spawnYaw ?? 0;
      this.camPitch = 0.34;
    }
    this.sound.setMusicPaused(mode === 'paused');
    if (this.showcaseRig) {
      this.showcaseRig.root.visible = mode === 'title' || mode === 'showcase';
    }
  }

  public rotateShowcase(deltaRad: number): void {
    this.showcaseYaw += deltaRad;
  }

  public dismissTutorial(id: string): void {
    this.dismissedTutorials.add(id);
  }

  public clearHintSuggestion(): void {
    this.secondsSinceProgress = 0;
  }

  public loadLevel(levelId: string, resetLocalWorld = true): void {
    const def = getLevelDef(levelId);
    if (!def) return;
    if (this.level?.id === levelId && !resetLocalWorld) return;
    this.level = def;
    this.latestSnapshot = null;
    this.secondsSinceProgress = 0;

    // Collect shared materials & textures so per-level disposal frees only level-owned GPU resources
    const sharedMats = new Set<THREE.Material>();
    for (const v of Object.values(this.mats as unknown as Record<string, unknown>)) {
      if (v instanceof THREE.Material) sharedMats.add(v);
    }
    const sharedTex = new Set<THREE.Texture>();
    const collectTex = (obj: unknown) => {
      if (!obj || typeof obj !== 'object') return;
      for (const v of Object.values(obj as Record<string, unknown>)) {
        if (v instanceof THREE.Texture) sharedTex.add(v);
        else if (v && typeof v === 'object') collectTex(v);
      }
    };
    collectTex(this.textures);

    while (this.levelGroup.children.length > 0) {
      const child = this.levelGroup.children.pop()!;
      child.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of matList) {
          if (!m || sharedMats.has(m)) continue;
          const std = m as THREE.MeshStandardMaterial;
          if (std.map && !sharedTex.has(std.map)) std.map.dispose();
          if (std.normalMap && !sharedTex.has(std.normalMap)) std.normalMap.dispose();
          if (std.roughnessMap && !sharedTex.has(std.roughnessMap)) std.roughnessMap.dispose();
          if (std.bumpMap && !sharedTex.has(std.bumpMap)) std.bumpMap.dispose();
          m.dispose();
        }
      });
    }
    this.crateVis.clear();
    this.logVis.clear();
    this.logSlotVis.clear();
    this.sequenceVis.clear();
    this.mirrorVis.clear();
    this.safeTileVis.clear();
    this.pendulumVis.clear();
    this.rotatingVis.clear();
    this.breakableWallVis.clear();
    this.swingRopeVis.clear();
    this.waterSurgeVis.clear();
    this.plateVis.clear();
    this.leverVis.clear();
    this.gateVis.clear();
    this.movingVis.clear();
    this.conveyorVis = [];
    this.fanVis = [];
    this.seesawVis.clear();
    this.sweeperVis.clear();
    this.checkpointVis = [];
    this.cacheVis.clear();
    this.conduits = [];
    this.landmarks = [];
    this.cameraObstacles = [];

    for (const p of def.platforms) {
      const m = tryBuildSpecializedPlatformMesh(p, this.textures, this.mats) ?? buildPlatformMesh(p, this.textures, this.mats);
      this.levelGroup.add(m);
      if (p.size.y >= 2.0) this.cameraObstacles.push(m);
    }
    for (const c of def.crates) {
      const v = tryBuildSpecializedCrateMesh(c, this.textures, this.mats) ?? buildCrateMesh(c, this.textures, this.mats);
      v.root.position.set(c.spawn.x, c.spawn.y, c.spawn.z);
      this.levelGroup.add(v.root);
      this.crateVis.set(c.id, v);
    }
    for (const rp of def.crateResetPads) {
      this.levelGroup.add(buildCrateResetPadMesh(rp, this.mats));
    }
    for (const pl of def.plates) {
      const v = tryBuildSpecializedPlateMesh(pl, this.textures, this.mats) ?? buildPressurePlateMesh(pl, this.textures, this.mats);
      this.levelGroup.add(v.root);
      this.plateVis.set(pl.id, v);
    }
    for (const lv of def.levers) {
      const v = tryBuildSpecializedLeverMesh(lv, this.textures, this.mats) ?? buildLeverMesh(lv, this.textures, this.mats);
      this.levelGroup.add(v.root);
      this.leverVis.set(lv.id, v);
    }
    for (const g of def.gates) {
      const v = buildGateMesh(g, this.textures, this.mats);
      this.levelGroup.add(v.root);
      if (v.frameRoot) {
        this.levelGroup.add(v.frameRoot);
        this.cameraObstacles.push(v.frameRoot);
      }
      this.gateVis.set(g.id, v);
    }
    for (const mp of def.movingPlatforms) {
      const v = tryBuildSpecializedMovingPlatformMesh(mp, this.textures, this.mats) ?? buildMovingPlatformMesh(mp, this.mats);
      const start = mp.waypoints[0];
      v.position.set(start.x, start.y, start.z);
      this.levelGroup.add(v);
      this.movingVis.set(mp.id, v);
    }
    for (const cv of def.conveyors) {
      const v = buildConveyorMesh(cv, this.textures, this.mats);
      this.levelGroup.add(v.root);
      this.conveyorVis.push(v);
    }
    for (const fn of def.windFans) {
      const v = buildWindFanMesh(fn, this.mats);
      this.levelGroup.add(v.root);
      this.fanVis.push(v);
    }
    for (const ss of def.seesaws) {
      const v = buildSeesawMesh(ss, this.mats);
      this.levelGroup.add(v.root);
      this.seesawVis.set(ss.id, v);
    }
    for (const sw of def.sweepers) {
      const v = buildSweeperMesh(sw, this.mats);
      this.levelGroup.add(v.root);
      this.sweeperVis.set(sw.id, v);
    }
    for (const cp of def.checkpoints) {
      const v = buildCheckpointMesh(cp, this.mats);
      this.levelGroup.add(v.root);
      this.checkpointVis.push(v);
    }
    for (const cc of def.coinCaches) {
      const v = buildCoinCacheMesh(cc, this.mats);
      this.levelGroup.add(v.root);
      this.cacheVis.set(cc.id, v);
    }
    this.finishVis = buildFinishArchMesh(def.finish.pos, this.mats);
    this.levelGroup.add(this.finishVis.root);

    for (const cd of def.conduits) {
      const built = buildConduitMesh(cd);
      this.levelGroup.add(built.group);
      this.conduits.push({ mat: built.mat, signalId: built.signalId });
    }
    for (const lm of def.landmarks) {
      const built = buildLandmarkMesh(lm, this.mats, this.textures);
      this.levelGroup.add(built.root);
      this.landmarks.push(built);
    }
    for (const log of def.logs ?? []) {
      const h = buildLogMesh(log, this.textures);
      h.group.position.set(log.spawn.x, log.spawn.y, log.spawn.z);
      h.group.rotation.y = ((log.initialYawQuarter ?? 0) % 4) * (Math.PI / 2);
      this.levelGroup.add(h.group);
      this.logVis.set(log.id, h);
    }
    for (const slot of def.logSlots ?? []) {
      const h = buildLogSlotMesh(slot);
      this.levelGroup.add(h.group);
      this.logSlotVis.set(slot.id, h);
    }
    for (const lrp of def.logResetPads ?? []) {
      this.levelGroup.add(buildLogResetPadMesh(lrp));
    }
    for (const seq of def.sequencePuzzles ?? []) {
      const h = buildSequencePuzzleRig(seq, this.textures);
      this.levelGroup.add(h.group);
      this.sequenceVis.set(seq.id, h);
    }
    for (const mir of def.mirrorPuzzles ?? []) {
      const h = buildMirrorPuzzleRig(mir);
      this.levelGroup.add(h.group);
      this.mirrorVis.set(mir.id, h);
    }
    for (const sp of def.safePaths ?? []) {
      this.levelGroup.add(buildSafePathMural(sp, this.textures));
      for (let r = 0; r < sp.rows; r++) {
        for (let c = 0; c < sp.cols; c++) {
          const id = getSafeTileId(sp.id, r, c);
          const pos = getSafeTileWorldPos(sp, r, c);
          const sym = sp.rowSymbols[r][c];
          const isSafe = sym === sp.safePattern[r];
          const h = buildSafeTileMesh(sp.tileSize, sym, pos, isSafe, this.textures);
          this.levelGroup.add(h.mesh);
          this.safeTileVis.set(id, { ...h, baseX: pos.x, baseZ: pos.z, lastLit: false });
        }
      }
    }
    for (const pend of def.pendulums ?? []) {
      const h = buildPendulumMesh(pend, this.textures);
      this.levelGroup.add(h.frame, h.pivot);
      this.pendulumVis.set(pend.id, h);
    }
    for (const rot of def.rotatingPlatforms ?? []) {
      const g = buildRotatingPlatformMesh(rot, this.textures);
      this.levelGroup.add(g);
      this.rotatingVis.set(rot.id, g);
    }
    for (const sc of def.scenery ?? []) {
      this.levelGroup.add(buildSceneryProp(sc, this.textures, this.mats));
    }
    for (const bw of def.breakableWalls ?? []) {
      const v = buildBreakableWallMesh(bw, this.mats);
      this.levelGroup.add(v.root);
      this.breakableWallVis.set(bw.id, v);
    }
    for (const cn of def.climbNets ?? []) {
      this.levelGroup.add(buildClimbNetMesh(cn, this.mats));
    }
    for (const sr of def.swingRopes ?? []) {
      const v = buildSwingRopeMesh(sr, this.mats);
      this.levelGroup.add(v.root);
      this.swingRopeVis.set(sr.id, v);
    }
    for (const ws of def.waterSurges ?? []) {
      const v = buildWaterSurgeMesh(ws);
      this.levelGroup.add(v.mesh);
      this.waterSurgeVis.set(ws.id, v);
    }

    this.applyWorldTheme(def.worldId);

    if (resetLocalWorld) {
      this.localWorld = createWorldState(def, { assistMode: this.settings.assistMode });
      addPlayerToWorld(this.localWorld, def, this.hero);
      this.clearRigs();
      this.camYaw = def.spawnYaw;
      this.camPos.set(def.spawn.x, def.spawn.y + 4.4, def.spawn.z + this.settings.cameraDistance);
      this.camLook.set(def.spawn.x, def.spawn.y + 1.2, def.spawn.z - 4);
    }
  }

  public startLocalSessionImmediate(levelId: string, hero: HeroAppearance, assistMode: boolean): void {
    this.hero = { ...hero, loadout: hero.loadout ? { ...hero.loadout } : undefined };
    const def = getLevelDef(levelId);
    if (!def) return;
    if (this.level?.id !== levelId) {
      this.dismissedTutorials.clear();
      this.loadLevel(levelId, false);
    }
    this.latestSnapshot = null;
    this.secondsSinceProgress = 0;
    this.clearRigs();
    this.localWorld = createWorldState(def, { assistMode });
    addPlayerToWorld(this.localWorld, def, hero);
    this.camYaw = def.spawnYaw;
    this.camPitch = 0.34;
    this.camPos.set(def.spawn.x, def.spawn.y + 4.5, def.spawn.z + this.settings.cameraDistance);
    this.camLook.set(def.spawn.x, def.spawn.y + 1.2, def.spawn.z - 3);
    this.setMode('playing');
    document.body.dataset.playerPos = `${def.spawn.x.toFixed(1)},${def.spawn.y.toFixed(1)},${def.spawn.z.toFixed(1)}`;
    document.body.dataset.checkpoint = '0';
    document.body.dataset.levelId = def.id;
    document.body.dataset.carrying = '';
    this.emitHudTelemetry();
  }

  private clearRigs(): void {
    for (const rig of this.rigs.values()) {
      this.actorsGroup.remove(rig.root);
      rig.dispose();
    }
    this.rigs.clear();
  }

  public applyServerSnapshot(snap: WorldSnapshot): void {
    if (this.level?.id !== snap.levelId) {
      this.loadLevel(snap.levelId, true);
    }
    this.latestSnapshot = snap;
    const lw = this.localWorld;
    const def = this.level;
    if (!lw || !def) return;

    lw.currentCheckpointIndex = snap.currentCheckpointIndex;
    lw.reachedCheckpoints = [...snap.reachedCheckpoints];
    lw.collectedCaches = [...snap.collectedCaches];
    lw.signals = { ...snap.signals };
    lw.completed = snap.completed;
    lw.completionTime = snap.completionTime;
    lw.elapsedSeconds = snap.elapsedSeconds;
    lw.pings = snap.pings.map((p) => ({ ...p }));

    // Sync authoritative world mechanisms & crates
    for (const mp of snap.movingPlatforms) {
      const m = lw.movingPlatforms[mp.id];
      if (m) {
        m.x = mp.x;
        m.y = mp.y;
        m.z = mp.z;
        m.active = mp.active;
      }
    }
    for (const s of snap.seesaws) {
      if (lw.seesaws[s.id]) lw.seesaws[s.id].angle = s.angle;
    }
    for (const pl of snap.plates) {
      const lpState = lw.plates[pl.id];
      if (lpState) {
        lpState.pressed = pl.pressed;
        if (pl.crateCount !== undefined) lpState.crateCount = pl.crateCount;
      }
    }
    for (const lv of snap.levers) {
      if (lw.levers[lv.id]) {
        lw.levers[lv.id].active = lv.active;
        lw.levers[lv.id].remainingSeconds = lv.remainingSeconds;
      }
    }
    for (const g of snap.gates) {
      if (lw.gates[g.id]) {
        lw.gates[g.id].open = g.open;
        lw.gates[g.id].progress = g.progress;
        lw.gates[g.id].activeCount = g.activeCount;
        lw.gates[g.id].requiredCount = g.requiredCount;
      }
    }
    for (const sw of snap.sweepers) {
      if (lw.sweepers[sw.id]) lw.sweepers[sw.id].angle = sw.angle;
    }
    for (const c of snap.crates) {
      const lc = lw.crates[c.id];
      if (lc) {
        lc.x = c.x;
        lc.y = c.y;
        lc.z = c.z;
        lc.vx = c.vx;
        lc.vy = c.vy;
        lc.vz = c.vz;
        lc.carriedBy = c.carriedBy;
        lc.respawnTimer = 0;
      }
    }
    for (const l of snap.logs ?? []) {
      const ll = lw.logs[l.id];
      if (ll) {
        ll.x = l.x;
        ll.y = l.y;
        ll.z = l.z;
        ll.yawQuarter = l.yawQuarter;
        ll.carriedBy = l.carriedBy;
        ll.seatedSlotId = l.seatedSlotId;
        ll.mismatchTimer = l.mismatchTimer;
        ll.respawnTimer = 0;
      }
    }
    for (const sq of snap.sequences ?? []) {
      const ls = lw.sequences[sq.id];
      if (ls) {
        ls.progress = sq.progress;
        ls.solved = sq.solved;
        ls.flashSymbol = sq.flashSymbol;
        ls.replayActive = sq.replayActive;
        ls.replayStep = sq.replayStep ?? ls.replayStep;
        ls.errorTimer = sq.errorTimer;
      }
    }
    for (const mr of snap.mirrors ?? []) {
      const lm = lw.mirrors[mr.id];
      if (lm) {
        lm.mirrorDirs = { ...mr.mirrorDirs };
        lm.solved = mr.solved;
        lm.beamPoints = mr.beamPoints.map((pt) => ({ ...pt }));
      }
    }
    for (const st of snap.safeTiles ?? []) {
      const lt = lw.safeTiles[st.id];
      if (lt) lt.status = st.status;
    }
    for (const pd of snap.pendulums ?? []) {
      if (lw.pendulums[pd.id]) lw.pendulums[pd.id].angle = pd.angle;
    }
    for (const rp of snap.rotatingPlatforms ?? []) {
      const lr = lw.rotatingPlatforms[rp.id];
      if (lr) {
        lr.angle = rp.angle;
        lr.active = rp.active;
      }
    }
    for (const bw of snap.breakableWalls ?? []) {
      const lb = lw.breakableWalls[bw.id];
      if (lb) {
        if (!lb.broken && bw.broken) this.breakableWallVis.get(bw.id)?.shatter();
        else if (lb.broken && !bw.broken) this.breakableWallVis.get(bw.id)?.reset();
        lb.broken = bw.broken;
      }
    }
    for (const sr of snap.swingRopes ?? []) {
      const ls = lw.swingRopes[sr.id];
      if (ls) {
        ls.angle = sr.angle;
        ls.riderId = sr.riderId;
        const srDef = (def.swingRopes ?? []).find((r) => r.id === sr.id);
        if (srDef) {
          const bob = getSwingRopeBobPos(srDef, sr.angle);
          ls.bobX = bob.x;
          ls.bobY = bob.y;
          ls.bobZ = bob.z;
        }
      }
    }
    for (const ws of snap.waterSurges ?? []) {
      const lws = lw.waterSurges[ws.id];
      if (lws) {
        lws.currentY = ws.currentY;
        lws.phase = ws.phase;
      }
    }

    // Reconcile players (soft blend for local player, snap on large correction)
    const seen = new Set<string>();
    for (const sp of snap.players) {
      seen.add(sp.id);
      let lp = lw.players[sp.id];
      if (!lp) {
        lp = addPlayerToWorld(lw, def, sp);
      }
      lp.displayName = sp.displayName;
      lp.characterType = sp.characterType;
      lp.color = sp.color;
      lp.outfitId = sp.outfitId;
      lp.loadout = sp.loadout ? { ...sp.loadout } : undefined;
      lp.connected = sp.connected;
      lp.falls = sp.falls;
      lp.emote = sp.emote;
      lp.reachedFinish = sp.reachedFinish;
      lp.carryingCrateId = sp.carryingCrateId;
      lp.carryingLogId = sp.carryingLogId ?? null;
      lp.ropeId = sp.ropeId ?? null;

      if (sp.id === this.hero.id) {
        const err = Math.hypot(sp.x - lp.x, sp.y - lp.y, sp.z - lp.z);
        if (err > 1.85) {
          lp.x = sp.x;
          lp.y = sp.y;
          lp.z = sp.z;
          lp.vx = sp.vx;
          lp.vy = sp.vy;
          lp.vz = sp.vz;
        } else if (err > 0.08) {
          lp.x += (sp.x - lp.x) * 0.28;
          lp.y += (sp.y - lp.y) * 0.32;
          lp.z += (sp.z - lp.z) * 0.28;
        }
        lp.respawnHoldTimer = Math.max(lp.respawnHoldTimer, sp.respawnHoldTimer);
      } else {
        lp.x = sp.x;
        lp.y = sp.y;
        lp.z = sp.z;
        lp.vx = sp.vx;
        lp.vy = sp.vy;
        lp.vz = sp.vz;
        lp.yaw = sp.yaw;
        lp.grounded = sp.grounded;
        lp.animState = sp.animState;
      }
    }
    for (const id of Object.keys(lw.players)) {
      if (!seen.has(id) && id !== this.hero.id) {
        delete lw.players[id];
      }
    }
  }

  public applyServerEvents(events: SimEvent[]): void {
    for (const ev of events) {
      this.handleVisualAudioEvent(ev, true);
    }
  }

  private handleVisualAudioEvent(ev: SimEvent, fromServer: boolean): void {
    // Avoid double-playing local player's predicted jump/land sound
    if (
      fromServer &&
      (ev.type === 'jump' || ev.type === 'land' || ev.type === 'throw' || ev.type === 'mantle' || ev.type === 'rope_release') &&
      ev.playerId === this.hero.id
    ) {
      return;
    }
    switch (ev.type) {
      case 'jump':
        if (ev.playerId === this.hero.id) this.sound.jump();
        this.spawnBurst(ev.x, ev.y + 0.1, ev.z, 5, '#f4ecdf', 2.4);
        break;
      case 'land':
        if (ev.playerId === this.hero.id) this.sound.land(ev.impactSpeed);
        this.spawnBurst(ev.x, ev.y + 0.08, ev.z, Math.min(10, Math.round(ev.impactSpeed * 0.5)), '#e7dcc8', 2.8);
        break;
      case 'grab':
        if (ev.playerId === this.hero.id) this.sound.grab();
        break;
      case 'drop':
        if (ev.playerId === this.hero.id) this.sound.drop();
        break;
      case 'throw':
        if (ev.playerId === this.hero.id) this.sound.jump();
        this.spawnBurst(ev.x, ev.y, ev.z, 7, '#fde047', 3.4);
        break;
      case 'wall_broken':
        this.breakableWallVis.get(ev.wallId)?.shatter();
        this.sound.sweeperHit();
        this.addTrauma(0.38);
        this.secondsSinceProgress = 0;
        this.spawnBurst(ev.x, ev.y, ev.z, 26, '#d6c7a9', 6.5);
        this.cb.onCaption('Barricade shattered!');
        break;
      case 'wall_reset':
        for (const wid of ev.wallIds) this.breakableWallVis.get(wid)?.reset();
        this.sound.crateReset();
        this.cb.onCaption('Barricade restored');
        break;
      case 'rope_grab':
        if (ev.playerId === this.hero.id) this.sound.grab();
        break;
      case 'rope_release':
        if (ev.playerId === this.hero.id) this.sound.jump();
        break;
      case 'mantle':
        if (ev.playerId === this.hero.id) this.sound.land(5);
        break;
      case 'crate_reset':
        this.sound.crateReset();
        this.spawnBurst(ev.x, ev.y + 0.5, ev.z, 12, '#38bdf8', 4.0);
        this.cb.onCaption('Crate reset to pad');
        break;
      case 'lever_toggle':
        this.sound.lever(ev.active);
        this.cb.onCaption(`${ev.label} ${ev.active ? 'activated' : 'released'}`);
        break;
      case 'plate_change':
        this.sound.plate(ev.pressed);
        break;
      case 'gate_change':
        this.sound.gate(ev.open);
        this.addTrauma(0.22);
        if (ev.open) this.secondsSinceProgress = 0;
        this.cb.onCaption(`${ev.kind === 'bridge' ? 'Bridge' : 'Gate'} ${ev.open ? 'opened' : 'closed'}`);
        break;
      case 'log_grab':
        if (ev.playerId === this.hero.id) this.sound.grab();
        break;
      case 'log_drop':
        if (ev.playerId === this.hero.id) this.sound.drop();
        break;
      case 'log_rotate':
        if (ev.playerId === this.hero.id) this.sound.logRotate();
        break;
      case 'log_placed':
        this.sound.logPlaced();
        this.secondsSinceProgress = 0;
        this.spawnBurst(ev.x, ev.y + 0.35, ev.z, 18, NOTCH_HEX[ev.notchMark], 4.8);
        this.cb.onCaption(`Log ${notchToRoman(ev.notchMark)} locked into bridge slot`);
        break;
      case 'log_mismatch':
        this.sound.logMismatch();
        this.spawnBurst(ev.x, ev.y + 0.4, ev.z, 10, '#ef4444', 3.4);
        this.cb.onCaption(
          ev.reason === 'rotation'
            ? 'Rotate the log with F to align with the cradle'
            : 'Match the painted log bands to the Roman numeral slot',
        );
        break;
      case 'log_reset':
        this.sound.crateReset();
        this.spawnBurst(ev.x, ev.y + 0.5, ev.z, 14, '#f59e0b', 4.2);
        this.cb.onCaption('Unseated logs returned to yard');
        break;
      case 'log_bridge_complete':
        this.sound.bridgeComplete();
        this.secondsSinceProgress = 0;
        this.addTrauma(0.2);
        this.spawnBurst(ev.x, ev.y + 0.6, ev.z, 28, '#34d399', 6.2);
        this.cb.onCaption('Wooden-log bridge complete!');
        break;
      case 'sequence_step':
        this.sound.runeStep(ev.progress);
        this.spawnBurst(ev.x, ev.y + 1.0, ev.z, 12, '#fde047', 4.0);
        this.cb.onCaption(`Rune ${ev.progress}/${ev.total} lit`);
        break;
      case 'sequence_reset':
        this.sound.runeReset();
        this.spawnBurst(ev.x, ev.y + 1.0, ev.z, 10, '#ef4444', 3.5);
        this.cb.onCaption('Wrong rune order — sequence reset');
        break;
      case 'sequence_solved':
        this.sound.puzzleSolved();
        this.secondsSinceProgress = 0;
        this.spawnBurst(ev.x, ev.y + 1.2, ev.z, 24, '#34d399', 5.8);
        this.cb.onCaption('Rune lock solved!');
        break;
      case 'sequence_replay':
        this.sound.ping();
        this.cb.onCaption('Watch the memory rune sequence…');
        break;
      case 'mirror_rotate':
        this.sound.mirrorTurn();
        break;
      case 'mirror_solved':
        this.sound.puzzleSolved();
        this.secondsSinceProgress = 0;
        this.spawnBurst(ev.x, ev.y + 0.8, ev.z, 26, '#6ee7b7', 6.0);
        this.cb.onCaption('Crystal receiver powered!');
        break;
      case 'safe_tile_ok':
        this.sound.runeStep(2);
        this.spawnBurst(ev.x, ev.y + 0.15, ev.z, 6, '#34d399', 2.4);
        break;
      case 'safe_tile_drop':
        this.sound.tileDrop();
        this.spawnBurst(ev.x, ev.y, ev.z, 10, '#f59e0b', 3.0);
        break;
      case 'pendulum_hit':
        this.sound.sweeperHit();
        if (ev.playerId === this.hero.id) {
          this.addTrauma(0.42);
          this.hitstopTimer = this.settings.reducedMotion ? 0 : 0.04;
        }
        this.spawnBurst(ev.x, ev.y, ev.z, 14, '#fbbf24', 5.2);
        break;
      case 'sweeper_hit':
        this.sound.sweeperHit();
        if (ev.playerId === this.hero.id) {
          this.addTrauma(0.45);
          this.hitstopTimer = this.settings.reducedMotion ? 0 : 0.045;
        }
        this.spawnBurst(ev.x, ev.y, ev.z, 14, '#fbbf24', 5.2);
        break;
      case 'checkpoint':
        this.sound.checkpoint();
        this.secondsSinceProgress = 0;
        this.spawnBurst(ev.x, ev.y + 0.6, ev.z, 22, '#34d399', 5.6);
        this.cb.onCaption(`Checkpoint ${ev.index}/${this.level?.checkpoints.length ?? 10} reached`);
        break;
      case 'coin_cache':
        this.sound.coinCache();
        this.secondsSinceProgress = 0;
        this.spawnBurst(ev.x, ev.y + 0.8, ev.z, 24, '#facc15', 6.0);
        this.cb.onCaption(`Found ${ev.label} (+${ev.coins} coins)`);
        break;
      case 'level_complete':
        this.sound.levelComplete();
        this.secondsSinceProgress = 0;
        this.addTrauma(0.28);
        if (this.level) {
          this.spawnBurst(this.level.finish.pos.x, this.level.finish.pos.y + 2, this.level.finish.pos.z, 34, '#fde047', 7.0);
        }
        this.cb.onCaption('Victory Bell rung! Level complete');
        break;
      case 'fall_respawn':
        if (ev.playerId === this.hero.id) {
          this.sound.fall();
          this.cb.onCaption('Returned to latest checkpoint');
        }
        break;
      case 'manual_respawn':
        if (ev.playerId === this.hero.id) this.cb.onCaption('Respawned at checkpoint');
        break;
    }
  }

  private addTrauma(amount: number): void {
    if (!this.settings.cameraShake || this.settings.reducedMotion) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private spawnBurst(x: number, y: number, z: number, count: number, hex: string, speed: number): void {
    if (!this.settings.particles || this.settings.graphicsQuality === 'low') return;
    const total = Math.max(1, Math.min(36, count));
    for (let i = 0; i < total; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const elev = 0.25 + Math.random() * 0.85;
      const sp = speed * (0.45 + Math.random() * 0.65);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * sp;
      p.vy = elev * sp;
      p.vz = Math.sin(a) * sp;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.4;
      p.scale = 0.7 + Math.random() * 0.8;
      p.color.set(hex);
    }
  }

  private clearHeldInputs(): void {
    this.heldKeys.clear();
    this.jumpQueued = false;
    this.interactQueued = false;
    this.rotateQueued = false;
    this.interactDownAt = null;
    this.throwQueued = false;
    this.draggingLook = false;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.sound.unlock();
    if (isTypingInField()) return;

    if (e.code === 'Escape') {
      if (isFullscreenActive(document)) {
        // Let the browser perform its standard Escape-exits-fullscreen behavior.
        return;
      }
      if (this.mode === 'playing' || this.mode === 'paused') {
        e.preventDefault();
        this.cb.onTogglePause();
      }
      return;
    }

    if (e.code === 'KeyP' && this.mode === 'playing') {
      e.preventDefault();
      this.cb.onTogglePause();
      return;
    }

    if (this.mode !== 'playing') return;

    const kb = this.settings.keyBindings;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.code === kb.jump) this.jumpQueued = true;
      if (e.code === kb.interact) {
        const lp = this.localWorld?.players[this.hero.id];
        const cDef = lp?.carryingCrateId ? this.level?.crates.find((c) => c.id === lp.carryingCrateId) : undefined;
        if (cDef && isCrateThrowable(cDef)) {
          this.interactDownAt = performance.now();
        } else {
          this.interactQueued = true;
        }
      }
      if (e.code === (kb.rotate ?? 'KeyF')) this.rotateQueued = true;
      if (e.code === kb.ping) this.triggerPingForward();
      if (e.code === 'KeyM') this.cb.onToggleMute();
      if (e.code === 'KeyH') this.cb.onRequestHint();
      if (e.code === 'Digit1') this.cb.onQuickChatKey(0);
      if (e.code === 'Digit2') this.cb.onQuickChatKey(1);
      if (e.code === 'Digit3') this.cb.onQuickChatKey(2);
      if (e.code === 'Digit4') this.cb.onQuickChatKey(3);
      if (e.code === 'Digit5') this.cb.onQuickChatKey(4);
    }
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
    if (e.code === this.settings.keyBindings.interact && this.interactDownAt !== null) {
      const heldMs = performance.now() - this.interactDownAt;
      this.interactDownAt = null;
      if (heldMs < 180) {
        this.interactQueued = true;
      } else {
        this.throwQueued = true;
        this.throwPowerQueued = THREE.MathUtils.clamp((heldMs - 180) / 550, 0.25, 1.0);
      }
    }
  };

  private onBlur = (): void => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) this.clearHeldInputs();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (this.mode === 'showcase' || this.mode === 'playing') {
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
    if (this.mode === 'playing' && e.button === 0 && !this.isSoftwareGl) {
      try {
        void this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Drag-look fallback remains active
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (!locked && !this.draggingLook) return;
    const dx = locked ? e.movementX : e.clientX - this.lastPointerX;
    const dy = locked ? e.movementY : e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.mode === 'showcase') {
      this.showcaseYaw += dx * 0.009;
      return;
    }
    if (this.mode !== 'playing') return;
    const sens = 0.0032 * this.settings.mouseSensitivity;
    this.camYaw -= dx * sens;
    const ySign = this.settings.invertY ? -1 : 1;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens * ySign, 0.08, 1.05);
  };

  private onPointerUp = (): void => {
    this.draggingLook = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.mode !== 'playing') return;
    const nextDist = THREE.MathUtils.clamp(this.settings.cameraDistance + Math.sign(e.deltaY) * 0.65, 5.2, 14.0);
    this.settings = { ...this.settings, cameraDistance: nextDist };
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.cb.onContextLost(true);
  };

  private onContextRestored = (): void => {
    this.cb.onContextLost(false);
  };

  private onWindowResize = (): void => {
    this.handleResize();
  };

  private onFullscreenChange = (): void => {
    this.handleResize();
    requestAnimationFrame(() => {
      if (!this.disposed) this.handleResize();
    });
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this.onFullscreenChange);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || window.innerWidth));
    const h = Math.max(180, Math.round(rect.height || window.innerHeight));
    if (w === this.viewWidth && h === this.viewHeight) return;
    this.viewWidth = w;
    this.viewHeight = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
  }

  public triggerPingForward(): void {
    const lp = this.localWorld?.players[this.hero.id];
    if (!lp) return;
    const fx = -Math.sin(this.camYaw);
    const fz = -Math.cos(this.camYaw);
    this.cb.onPingWorld(lp.x + fx * 3.6, lp.y + 0.2, lp.z + fz * 3.6);
    this.sound.ping();
  }

  private sampleInput(dt: number): PlayerInput {
    const kb = this.settings.keyBindings;
    let moveX = 0;
    let moveZ = 0;
    if (this.heldKeys.has(kb.right) || this.heldKeys.has('ArrowRight')) moveX += 1;
    if (this.heldKeys.has(kb.left) || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has(kb.forward) || this.heldKeys.has('ArrowUp')) moveZ += 1;
    if (this.heldKeys.has(kb.backward) || this.heldKeys.has('ArrowDown')) moveZ -= 1;

    let jumpHeld = this.heldKeys.has(kb.jump);
    let runHeld = this.heldKeys.has(kb.run) || this.heldKeys.has('ShiftRight');
    let respawnHeld = this.heldKeys.has(kb.respawn);
    let jumpPressed = this.jumpQueued;
    let interactPressed = this.interactQueued;
    const rotatePressed = this.rotateQueued;
    const throwPressed = this.throwQueued;
    const throwPower = this.throwPowerQueued;
    this.jumpQueued = false;
    this.interactQueued = false;
    this.rotateQueued = false;
    this.throwQueued = false;

    // Optional standard gamepad polling
    const pads = navigator.getGamepads?.();
    const gp = pads ? Array.from(pads).find((p) => p && p.connected) : null;
    if (gp) {
      if (Math.abs(gp.axes[0] ?? 0) > 0.18) moveX = gp.axes[0];
      if (Math.abs(gp.axes[1] ?? 0) > 0.18) moveZ = -gp.axes[1];
      if (Math.abs(gp.axes[2] ?? 0) > 0.18) this.camYaw -= gp.axes[2] * 2.2 * this.settings.mouseSensitivity * dt;
      if (Math.abs(gp.axes[3] ?? 0) > 0.18) {
        const ySign = this.settings.invertY ? -1 : 1;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + gp.axes[3] * 1.4 * ySign * dt, 0.08, 1.05);
      }
      const gpJump = Boolean(gp.buttons[0]?.pressed);
      const gpInteract = Boolean(gp.buttons[2]?.pressed);
      if (gpJump && !this.gamepadJumpPrev) jumpPressed = true;
      if (gpInteract && !this.gamepadInteractPrev) interactPressed = true;
      this.gamepadJumpPrev = gpJump;
      this.gamepadInteractPrev = gpInteract;
      jumpHeld = jumpHeld || gpJump;
      runHeld = runHeld || Boolean(gp.buttons[4]?.pressed || gp.buttons[10]?.pressed);
      respawnHeld = respawnHeld || Boolean(gp.buttons[3]?.pressed);
    }

    this.inputSeq += 1;
    return {
      seq: this.inputSeq,
      moveX: THREE.MathUtils.clamp(moveX, -1, 1),
      moveZ: THREE.MathUtils.clamp(moveZ, -1, 1),
      camYaw: this.camYaw,
      jumpPressed,
      jumpHeld,
      runHeld,
      interactPressed,
      rotatePressed,
      ...(throwPressed ? { throwPressed: true, throwPower } : {}),
      respawnHeld,
    };
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) {
          this.rafId = requestAnimationFrame(() => this.tick());
        }
      });
    } else {
      this.rafId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const started = performance.now();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED && performance.now() - started < 1200) {
          this.timerId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          this.timerId = window.setTimeout(cb, 80);
        }
      };
      this.timerId = window.setTimeout(poll, 8);
    } else {
      this.timerId = window.setTimeout(cb, 90);
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    } else if (this.mode === 'playing' && this.localWorld && this.level) {
      // On software WebGL (slower frames), step up to 5 fixed ticks using raw elapsed (clamped 0.1s) so movement feels consistent
      const simDelta = this.isSoftwareGl ? Math.min(Math.max(rawDt, 0.001), 0.12) : dt;
      this.simAccumulator += simDelta;
      let steps = 0;
      while (this.simAccumulator >= SIM_DT && steps < 6) {
        const input = this.sampleInput(SIM_DT);
        const evs = stepWorld(this.localWorld, this.level, { [this.hero.id]: input }, SIM_DT);
        for (const ev of evs) {
          if (
            !this.latestSnapshot ||
            ev.type === 'jump' ||
            ev.type === 'land' ||
            ev.type === 'throw' ||
            ev.type === 'mantle' ||
            ev.type === 'rope_release'
          ) {
            this.handleVisualAudioEvent(ev, false);
          }
        }
        this.inputSendAccum += SIM_DT;
        if (input.jumpPressed || input.interactPressed || input.rotatePressed || input.throwPressed || this.inputSendAccum >= 1 / 30) {
          this.inputSendAccum = 0;
          this.cb.onSendInput(input);
        }
        this.simAccumulator -= SIM_DT;
        steps += 1;
      }
      if (steps >= 6) this.simAccumulator = 0;
    }

    this.updateSceneVisuals(dt);
    this.updateCamera(dt);
    this.updateParticles(dt);

    const wallStep = Math.min(Math.max(rawDt, 0.001), 0.25);
    if (this.mode === 'playing') {
      this.secondsSinceProgress += wallStep;
    }
    if (this.mode === 'playing' || this.mode === 'paused') {
      this.hudAccum += wallStep;
      if (this.hudAccum >= 0.09) {
        this.hudAccum = 0;
        this.emitHudTelemetry();
      }
      this.attrAccum += wallStep;
      if (this.attrAccum >= 0.22 && this.localWorld) {
        this.attrAccum = 0;
        const lp = this.localWorld.players[this.hero.id];
        if (lp) {
          document.body.dataset.playerPos = `${lp.x.toFixed(1)},${lp.y.toFixed(1)},${lp.z.toFixed(1)}`;
          document.body.dataset.checkpoint = String(this.localWorld.currentCheckpointIndex);
          document.body.dataset.levelId = this.level?.id ?? '';
          document.body.dataset.carrying = lp.carryingCrateId ?? '';
        }
      }
    }

    try {
      if (this.composer && !this.isSoftwareGl && this.settings.bloom && this.settings.graphicsQuality !== 'low') {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    } catch (err) {
      console.error('WebGL render error:', err);
      if (this.composer) {
        this.composer.dispose();
        this.composer = null;
        this.bloomPass = null;
        try {
          this.renderer.render(this.scene, this.camera);
        } catch (fallbackErr) {
          console.error('Direct WebGL fallback render error:', fallbackErr);
        }
      }
    }
    this.scheduleNextFrame();
  }

  private updateSceneVisuals(dt: number): void {
    const world = this.localWorld;
    const def = this.level;
    this.clouds.update(this.settings.reducedMotion ? dt * 0.2 : dt);
    this.ocean.update(
      this.settings.reducedMotion ? dt * 0.25 : dt,
      this.elapsed,
      this.camera.position.x,
      this.camera.position.z,
    );
    this.ambientMotes.update(
      this.elapsed,
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      !this.isSoftwareGl && this.settings.particles && this.settings.graphicsQuality !== 'low' && !this.settings.reducedMotion,
    );

    // Ambient landmark motion (explicit spinAxis prevents windmills from rotating like horizontal fans)
    const spinMult = this.settings.reducedMotion ? 0.15 : 1;
    for (const lm of this.landmarks) {
      lm.spinners.forEach((sp, i) => {
        const ud = (sp.userData ?? {}) as Record<string, unknown>;
        if (typeof ud.bobPhase === 'number') {
          const amp = typeof ud.bobAmp === 'number' ? ud.bobAmp : 0.12;
          sp.position.y = Math.sin(this.elapsed * 1.45 + ud.bobPhase) * amp * spinMult;
        } else if (typeof ud.hoistBaseY === 'number') {
          const spd = typeof ud.hoistSpeed === 'number' ? ud.hoistSpeed : 0.9;
          const phase = typeof ud.hoistPhase === 'number' ? ud.hoistPhase : 0;
          const amp = typeof ud.hoistAmp === 'number' ? ud.hoistAmp : 2.0;
          const ny = ud.hoistBaseY + Math.sin(this.elapsed * spd + phase) * amp * spinMult;
          sp.position.y = ny;
          const cable = ud.cable as THREE.Mesh | undefined;
          if (cable) {
            const topY = typeof ud.cableTopLocalY === 'number' ? ud.cableTopLocalY : 13.5;
            const len = Math.max(0.4, topY - ny);
            cable.scale.y = len / 6.2;
            cable.position.y = ny + len / 2;
          }
        } else {
          const axis = typeof ud.spinAxis === 'string' ? ud.spinAxis : 'z';
          const spd = (typeof ud.spinSpeed === 'number' ? ud.spinSpeed : i % 2 === 0 ? 0.48 : -0.68) * spinMult;
          if (axis === 'y') sp.rotation.y += dt * spd;
          else if (axis === 'x') sp.rotation.x += dt * spd;
          else sp.rotation.z += dt * spd;
        }
      });
    }

    if (this.finishVis) {
      this.finishVis.halo.rotation.z += dt * 0.85 * spinMult;
      this.finishVis.bell.rotation.z = Math.sin(this.elapsed * 2.2) * 0.12 * spinMult;
    }

    for (const cv of this.conveyorVis) {
      cv.beltTex.offset.y = (cv.beltTex.offset.y + cv.speed * dt) % 1;
    }

    if (!world || !def) return;

    // Conduits
    for (const cd of this.conduits) {
      const active = (world.signals[cd.signalId] ?? 0) > 0;
      const meta = Object.values(PUZZLE_SYMBOL_META).find(
        (m) => m.color.toLowerCase() === `#${cd.mat.emissive.getHexString()}`,
      );
      cd.mat.emissiveIntensity = active ? 2.35 : 0.14;
      if (meta) cd.mat.color.set(active ? meta.color : '#475569');
    }

    // Plates
    for (const [id, vis] of this.plateVis) {
      const st = world.plates[id];
      const pressed = st?.pressed ?? false;
      vis.pad.position.y = THREE.MathUtils.damp(vis.pad.position.y, pressed ? 0.11 : 0.21, 18, dt);
      vis.symbolMat.map = pressed ? this.textures.symbolActive[vis.def.symbol] : this.textures.symbolIdle[vis.def.symbol];
      vis.rimMat.emissiveIntensity = pressed ? 2.35 : 0.35;
    }

    // Levers
    for (const [id, vis] of this.leverVis) {
      const st = world.levers[id];
      const active = st?.active ?? false;
      if (vis.def.visual === 'capstan') {
        vis.armPivot.rotation.y = THREE.MathUtils.damp(vis.armPivot.rotation.y, active ? Math.PI * 1.5 : 0, 10, dt);
      } else if (vis.def.visual === 'valve' || vis.def.visual === 'winch') {
        vis.armPivot.rotation.z = THREE.MathUtils.damp(vis.armPivot.rotation.z, active ? -Math.PI * 1.5 : 0, 10, dt);
      } else {
        vis.armPivot.rotation.z = THREE.MathUtils.damp(vis.armPivot.rotation.z, active ? -0.58 : 0.58, 14, dt);
      }
      vis.lampMat.emissiveIntensity = active ? 2.5 : 0.2;
      vis.lampMat.color.set(active ? '#fde68a' : '#64748b');
      if (vis.def.latchSeconds > 0) {
        const frac = active ? Math.max(0, Math.min(1, (st?.remainingSeconds ?? 0) / vis.def.latchSeconds)) : 0;
        vis.timerBar.visible = frac > 0.01;
        vis.timerBar.scale.x = Math.max(0.01, frac);
      }
    }

    // Gates / bridges
    for (const [id, vis] of this.gateVis) {
      const st = world.gates[id];
      const prog = st?.progress ?? 0;
      vis.glowMat.emissiveIntensity = st?.open ? 2.35 : 0.3;
      if (vis.def.kind === 'bridge') {
        vis.root.visible = prog > 0.02;
        if (vis.def.retractAxis === 'x') vis.root.scale.set(Math.max(0.02, prog), 1, 1);
        else vis.root.scale.set(1, 1, Math.max(0.02, prog));
      } else {
        vis.root.visible = prog < 0.98;
        vis.root.position.set(
          vis.def.pos.x + (vis.def.openOffset?.x ?? 0) * prog,
          vis.def.pos.y + (vis.def.openOffset?.y ?? vis.def.size.y + 0.5) * prog,
          vis.def.pos.z + (vis.def.openOffset?.z ?? 0) * prog,
        );
      }
      if (vis.updateLocks && vis.def.lockConditions) {
        const flags = vis.def.lockConditions.map((lc) => {
          if (lc.sourceType === 'plate') return Boolean(world.plates[lc.sourceId]?.pressed);
          if (lc.sourceType === 'lever') return Boolean(world.levers[lc.sourceId]?.active);
          if (lc.sourceType === 'sequence') return Boolean(world.sequences[lc.sourceId]?.solved);
          if (lc.sourceType === 'wall') return Boolean(world.breakableWalls?.[lc.sourceId]?.broken);
          return Object.values(world.logs).some((l) => l.seatedSlotId === lc.sourceId);
        });
        vis.updateLocks(flags, Boolean(st?.open || st?.latchedOpen));
      }
    }

    // Moving platforms (including vertical crane-hoist cable scaling)
    for (const [id, mesh] of this.movingVis) {
      const st = world.movingPlatforms[id];
      if (!st) continue;
      mesh.position.x = THREE.MathUtils.damp(mesh.position.x, st.x, 14, dt);
      mesh.position.y = THREE.MathUtils.damp(mesh.position.y, st.y, 14, dt);
      mesh.position.z = THREE.MathUtils.damp(mesh.position.z, st.z, 14, dt);
      const ud = (mesh.userData ?? {}) as {
        cables?: THREE.Mesh[];
        cableBaseLocalY?: number;
        cableTopWorldY?: number;
      };
      if (ud.cables && typeof ud.cableBaseLocalY === 'number' && typeof ud.cableTopWorldY === 'number') {
        const len = Math.max(0.5, ud.cableTopWorldY - (mesh.position.y + ud.cableBaseLocalY));
        for (const cable of ud.cables) {
          cable.scale.y = len;
          cable.position.y = ud.cableBaseLocalY + len / 2;
        }
      }
    }

    // Wind fans
    for (const fn of this.fanVis) {
      const active = !fn.def.requiredSignal || (world.signals[fn.def.requiredSignal] ?? 0) > 0;
      if (active) fn.rotor.rotation.y += dt * 13 * spinMult;
      fn.stream.visible = active;
      if (active) {
        (fn.stream.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(this.elapsed * 5) * 0.05;
      }
    }

    // Seesaws (angle sign matched to physics.ts surfaceY = pivot + along * sin(angle))
    for (const [id, vis] of this.seesawVis) {
      const st = world.seesaws[id];
      if (!st) continue;
      if (vis.def.axis === 'z') {
        vis.beamPivot.rotation.x = THREE.MathUtils.damp(vis.beamPivot.rotation.x, -st.angle, 14, dt);
      } else {
        vis.beamPivot.rotation.z = THREE.MathUtils.damp(vis.beamPivot.rotation.z, st.angle, 14, dt);
      }
    }

    // Sweepers (angle sign matched to physics.ts (cos a, sin a))
    for (const [id, vis] of this.sweeperVis) {
      const st = world.sweepers[id];
      if (st) vis.armPivot.rotation.y = -st.angle;
    }

    // Checkpoints
    for (const cp of this.checkpointVis) {
      const isActive = world.currentCheckpointIndex === cp.index;
      const reached = world.reachedCheckpoints.includes(cp.index);
      cp.setState(isActive ? 'active' : reached ? 'reached' : 'idle');
      cp.flag.position.y = THREE.MathUtils.damp(cp.flag.position.y, isActive || reached ? 2.75 : 1.55, 8, dt);
      cp.flag.rotation.y = Math.sin(this.elapsed * 3.8 + cp.index) * 0.16 * spinMult;
      if (isActive && cp.halo) {
        cp.halo.rotation.z += dt * 1.4 * spinMult;
      }
    }

    // Coin caches
    for (const [id, vis] of this.cacheVis) {
      const taken = world.collectedCaches.includes(id);
      vis.spinner.visible = !taken;
      if (!taken) {
        vis.spinner.rotation.y += dt * 1.9;
        vis.spinner.position.y = 1.05 + Math.sin(this.elapsed * 2.8) * 0.14 * spinMult;
      }
    }

    // Crates
    const lp = world.players[this.hero.id];
    for (const [id, vis] of this.crateVis) {
      const c = world.crates[id];
      if (!c) continue;
      vis.root.visible = c.respawnTimer <= 0;
      vis.root.position.x = THREE.MathUtils.damp(vis.root.position.x, c.x, 18, dt);
      vis.root.position.y = THREE.MathUtils.damp(vis.root.position.y, c.y, 18, dt);
      vis.root.position.z = THREE.MathUtils.damp(vis.root.position.z, c.z, 18, dt);
      vis.contactShadow.visible = c.carriedBy === null;
      const inReach =
        this.mode === 'playing' &&
        lp &&
        !lp.carryingCrateId &&
        !lp.carryingLogId &&
        c.carriedBy === null &&
        Math.hypot(lp.x - c.x, lp.y + 0.6 - c.y, lp.z - c.z) <= PLAYER_PHYSICS.grabReach;
      vis.highlightRing.visible = Boolean(inReach);
    }

    // Carved wooden logs & bridge cradle slots
    const seatedSlots = new Set<string>();
    for (const [id, vis] of this.logVis) {
      const log = world.logs[id];
      if (!log) continue;
      if (log.seatedSlotId) seatedSlots.add(log.seatedSlotId);
      vis.group.visible = log.respawnTimer <= 0;
      const rate = log.seatedSlotId ? 24 : 18;
      vis.group.position.x = THREE.MathUtils.damp(vis.group.position.x, log.x, rate, dt);
      vis.group.position.y = THREE.MathUtils.damp(vis.group.position.y, log.y, rate, dt);
      vis.group.position.z = THREE.MathUtils.damp(vis.group.position.z, log.z, rate, dt);
      const targetYaw = (log.yawQuarter % 4) * (Math.PI / 2);
      let yawDiff = ((targetYaw - vis.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      vis.group.rotation.y += yawDiff * (1 - Math.exp(-18 * dt));
      const inReach =
        this.mode === 'playing' &&
        lp &&
        !lp.carryingCrateId &&
        !lp.carryingLogId &&
        !log.seatedSlotId &&
        log.carriedBy === null &&
        Math.hypot(lp.x - log.x, lp.z - log.z) <= PLAYER_PHYSICS.grabReach + 1.1;
      vis.baseGlow.visible = log.carriedBy === null && log.seatedSlotId === null;
      const baseHex = log.mismatchTimer > 0 ? '#ef4444' : NOTCH_HEX[log.notchMark];
      const intensity = log.mismatchTimer > 0 ? 1.45 : log.seatedSlotId ? 0.85 : inReach ? 1.0 : 0.35;
      for (const rm of vis.ringMats) {
        rm.color.set(baseHex);
        rm.emissive.set(baseHex);
        rm.emissiveIntensity = intensity;
      }
    }
    for (const [id, vis] of this.logSlotVis) {
      vis.setSeated(seatedSlots.has(id));
    }

    // Rune sequence & memory puzzles
    for (const seq of def.sequencePuzzles ?? []) {
      const vis = this.sequenceVis.get(seq.id);
      const st = world.sequences[seq.id];
      if (vis && st) {
        vis.updateVisual(
          seq,
          st.progress,
          st.solved,
          st.flashSymbol,
          st.errorTimer,
          st.replayActive,
          st.replayStep,
        );
      }
    }

    // Sun-lens mirror relay puzzles
    for (const mir of def.mirrorPuzzles ?? []) {
      const vis = this.mirrorVis.get(mir.id);
      const st = world.mirrors[mir.id];
      if (!vis || !st) continue;
      for (const [mId, head] of Object.entries(vis.mirrorHeads)) {
        const targetYaw = dirIndexToYaw(st.mirrorDirs[mId] ?? 0);
        let diff = ((targetYaw - head.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        head.rotation.y += diff * (1 - Math.exp(-16 * dt));
      }
      updateMirrorBeam(vis, st.beamPoints, st.solved);
    }

    // Safe-tile crossing
    for (const [id, vis] of this.safeTileVis) {
      const st = world.safeTiles[id];
      if (!st) continue;
      if (st.status === 'dropped') {
        vis.mesh.position.y = THREE.MathUtils.damp(vis.mesh.position.y, vis.baseY - 4.8, 10, dt);
        vis.mesh.visible = vis.mesh.position.y > vis.baseY - 4.0;
      } else if (st.status === 'shaking') {
        vis.mesh.visible = true;
        vis.mesh.position.set(
          vis.baseX + Math.cos(this.elapsed * 60) * 0.055,
          vis.baseY + Math.sin(this.elapsed * 52) * 0.05,
          vis.baseZ,
        );
        vis.rimMat.color.set('#f59e0b');
      } else {
        vis.mesh.visible = true;
        vis.mesh.position.set(vis.baseX, vis.baseY, vis.baseZ);
        vis.rimMat.color.set(st.status === 'lit' ? '#34d399' : '#64748b');
      }
      const wantLit = st.status === 'lit';
      if (wantLit !== vis.lastLit) {
        vis.lastLit = wantLit;
        vis.topMat.map = wantLit ? this.textures.symbolActive[vis.symbol] : this.textures.symbolIdle[vis.symbol];
        vis.topMat.needsUpdate = true;
      }
    }

    // Swinging pendulums (right-hand rule matched to getPendulumBobPos)
    for (const pend of def.pendulums ?? []) {
      const vis = this.pendulumVis.get(pend.id);
      const st = world.pendulums[pend.id];
      if (!vis || !st) continue;
      if (pend.axis === 'x') vis.pivot.rotation.z = st.angle;
      else vis.pivot.rotation.x = -st.angle;
    }

    // Rotating gear platforms
    for (const [id, mesh] of this.rotatingVis) {
      const st = world.rotatingPlatforms[id];
      if (st) mesh.rotation.y = st.angle;
    }

    // Breakable walls (tumble debris & stay synced)
    for (const [id, vis] of this.breakableWallVis) {
      const st = world.breakableWalls[id];
      if (st?.broken && !vis.broken) vis.shatter();
      else if (st && !st.broken && vis.broken) vis.reset();
      vis.update(dt);
    }

    // Swinging harbor ropes
    for (const srDef of def.swingRopes ?? []) {
      const vis = this.swingRopeVis.get(srDef.id);
      const st = world.swingRopes[srDef.id];
      if (!vis || !st) continue;
      if (srDef.axis === 'x') vis.pivot.rotation.z = st.angle;
      else vis.pivot.rotation.x = -st.angle;
    }

    // Storm-drain water surges
    for (const [id, vis] of this.waterSurgeVis) {
      const st = world.waterSurges[id];
      if (st) vis.update(st.currentY, st.phase, this.elapsed);
    }

    // Pooled 12-dot throw arc trajectory preview while holding E with a throwable prop
    const heldCrateDef =
      this.mode === 'playing' && this.interactDownAt !== null && lp?.carryingCrateId
        ? def.crates.find((c) => c.id === lp.carryingCrateId)
        : undefined;
    if (lp && heldCrateDef && isCrateThrowable(heldCrateDef) && this.interactDownAt !== null) {
      const heldMs = performance.now() - this.interactDownAt;
      if (heldMs >= 90) {
        const power = THREE.MathUtils.clamp((heldMs - 180) / 550, 0.25, 1.0);
        const origin = getThrowOrigin(lp.x, lp.y, lp.z, lp.yaw);
        const vel = computeThrowVelocity(lp.yaw, power, lp.vx, lp.vz);
        const pts = sampleThrowArc(origin, vel, PLAYER_PHYSICS.gravity * (def.gravityMultiplier ?? 1), 12, 0.068);
        for (let i = 0; i < pts.length; i++) {
          _dummy.position.set(pts[i].x, pts[i].y, pts[i].z);
          _dummy.scale.setScalar(1.0 - (i / pts.length) * 0.55);
          _dummy.rotation.set(0, 0, 0);
          _dummy.updateMatrix();
          this.throwArcMesh.setMatrixAt(i, _dummy.matrix);
        }
        this.throwArcMesh.instanceMatrix.needsUpdate = true;
        this.throwArcMesh.visible = true;
      } else {
        this.throwArcMesh.visible = false;
      }
    } else {
      this.throwArcMesh.visible = false;
    }

    // Showcase hero (title & customizer)
    if (this.showcaseRig) {
      const show = this.mode === 'title' || this.mode === 'showcase';
      this.showcaseRig.root.visible = show;
      if (show) {
        this.showcaseRig.root.position.set(this.mode === 'showcase' ? -0.4 : 2.2, 0.0, this.mode === 'showcase' ? 2.4 : 1.8);
        const targetYaw = this.mode === 'showcase' ? this.showcaseYaw : Math.PI * 0.86 + Math.sin(this.elapsed * 0.45) * 0.18;
        this.showcaseRig.root.rotation.y = THREE.MathUtils.damp(this.showcaseRig.root.rotation.y, targetYaw, 10, dt);
        animateCharacterRig(this.showcaseRig, 'idle', null, true, 0, dt, this.elapsed, this.settings.reducedMotion);
      }
    }

    // Gameplay player rigs
    const showPlayers = this.mode === 'playing' || this.mode === 'paused';
    const activeIds = new Set<string>();
    if (showPlayers) {
      for (const p of Object.values(world.players)) {
        if (!p.connected) continue;
        activeIds.add(p.id);
        let rig = this.rigs.get(p.id);
        const wantLoadoutKey = serializeLoadoutKey(p.loadout ?? loadoutFromLegacyOutfit(p.outfitId));
        if (
          !rig ||
          rig.characterType !== p.characterType ||
          rig.color !== p.color ||
          rig.outfitId !== p.outfitId ||
          rig.loadoutKey !== wantLoadoutKey
        ) {
          if (rig) {
            this.actorsGroup.remove(rig.root);
            rig.dispose();
          }
          rig = buildCharacterRig(
            p.characterType,
            p.color,
            p.outfitId,
            this.textures.contactShadow,
            p.loadout,
          );
          rig.root.position.set(p.x, p.y, p.z);
          this.actorsGroup.add(rig.root);
          this.rigs.set(p.id, rig);
        }
        const lerpRate = p.id === this.hero.id ? 26 : 14;
        rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, p.x, lerpRate, dt);
        rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, p.y, lerpRate, dt);
        rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, p.z, lerpRate, dt);
        // Smooth shortest-arc yaw
        let diff = ((p.yaw - rig.root.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        rig.root.rotation.y += diff * (1 - Math.exp(-16 * dt));

        // Ground contact shadow opacity fades gently while jumping high
        const hSpeed = Math.hypot(p.vx, p.vz);
        rig.contactShadow.scale.setScalar(p.grounded ? 1.0 : 0.72);
        (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = p.grounded ? 0.48 : 0.18;

        animateCharacterRig(rig, p.animState, p.emote, p.grounded, hSpeed, dt, this.elapsed, this.settings.reducedMotion);
      }
    }
    for (const [id, rig] of this.rigs.entries()) {
      if (!activeIds.has(id)) {
        this.actorsGroup.remove(rig.root);
        rig.dispose();
        this.rigs.delete(id);
      }
    }

    // World pings
    const pingIds = new Set<string>();
    for (const pg of world.pings) {
      pingIds.add(pg.id);
      let mesh = this.pingMeshes.get(pg.id);
      if (!mesh) {
        mesh = new THREE.Group();
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.18, 6.5, 10),
          new THREE.MeshBasicMaterial({ color: pg.color, transparent: true, opacity: 0.48, depthWrite: false }),
        );
        beam.position.y = 3.25;
        mesh.add(beam);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.55, 0.82, 20),
          new THREE.MeshBasicMaterial({ color: pg.color, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        mesh.add(ring);
        this.pingGroup.add(mesh);
        this.pingMeshes.set(pg.id, mesh);
      }
      mesh.position.set(pg.x, pg.y, pg.z);
    }
    for (const [id, mesh] of this.pingMeshes.entries()) {
      if (!pingIds.has(id)) {
        this.pingGroup.remove(mesh);
        this.pingMeshes.delete(id);
      }
    }
  }

  private syncAtmosphere(): void {
    this.skyDome.position.copy(this.camera.position);
    this.clouds.mesh.position.z = this.camera.position.z;
  }

  private updateCamera(dt: number): void {
    const t = this.elapsed;
    const motion = this.settings.reducedMotion ? 0.15 : 1;

    if (this.mode === 'title') {
      // Anchor hero & sunlit dock landmarks on the right-center; adapt on portrait screens
      const isPortrait = this.camera.aspect < 0.85;
      _vecA.set(
        (isPortrait ? 1.2 : -1.6) + Math.sin(t * 0.18) * (isPortrait ? 0.5 : 1.4) * motion,
        (isPortrait ? 4.4 : 4.3) + Math.cos(t * 0.22) * 0.35 * motion,
        isPortrait ? 12.6 : 9.6,
      );
      _vecB.set(isPortrait ? 1.4 : 0.4, 1.4, isPortrait ? -1.5 : -2.5);
      this.camPos.lerp(_vecA, 1 - Math.exp(-3.5 * dt));
      this.camLook.lerp(_vecB, 1 - Math.exp(-3.5 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.syncAtmosphere();
      return;
    }

    if (this.mode === 'showcase') {
      // Studio close-up framing hero cleanly on the left half opposite the right-hand customize drawer
      _vecA.set(0.75, 1.65, 6.2);
      _vecB.set(0.75, 0.92, 2.4);
      this.camPos.lerp(_vecA, 1 - Math.exp(-7 * dt));
      this.camLook.lerp(_vecB, 1 - Math.exp(-7 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.syncAtmosphere();
      return;
    }

    const lp = this.localWorld?.players[this.hero.id];
    const rig = lp ? this.rigs.get(lp.id) : null;
    if (!lp) {
      this.syncAtmosphere();
      return;
    }
    const anchorX = rig ? rig.root.position.x : lp.x;
    const anchorY = (rig ? rig.root.position.y : lp.y) + 1.15;
    const anchorZ = rig ? rig.root.position.z : lp.z;

    const dist = this.settings.cameraDistance;
    const horiz = Math.cos(this.camPitch) * dist;
    const vert = Math.sin(this.camPitch) * dist;
    const desiredX = anchorX + Math.sin(this.camYaw) * horiz;
    const desiredY = anchorY + vert;
    const desiredZ = anchorZ + Math.cos(this.camYaw) * horiz;

    // Wall pull-in raycast against tall platform pillars/walls
    _vecA.set(anchorX, anchorY, anchorZ);
    _vecB.set(desiredX, desiredY, desiredZ);
    _vecC.copy(_vecB).sub(_vecA);
    const fullDist = _vecC.length();
    if (fullDist > 0.1 && this.cameraObstacles.length > 0) {
      _vecC.divideScalar(fullDist);
      _raycaster.set(_vecA, _vecC);
      _raycaster.far = fullDist;
      const hits = _raycaster.intersectObjects(this.cameraObstacles, true);
      if (hits.length > 0 && hits[0].distance < fullDist) {
        const clamped = Math.max(2.1, hits[0].distance - 0.35);
        _vecB.copy(_vecA).addScaledVector(_vecC, clamped);
      }
    }

    const k = 1 - Math.exp(-12 * dt);
    this.camPos.lerp(_vecB, k);
    this.camLook.lerp(_vecA, 1 - Math.exp(-16 * dt));

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma * 0.24;
      this.camera.position.x += (Math.random() * 2 - 1) * shake;
      this.camera.position.y += (Math.random() * 2 - 1) * shake;
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    }

    // Keep directional light shadow frustum centered near local player
    if (this.keyLight.castShadow) {
      this.keyLight.position.set(anchorX + 24, anchorY + 38, anchorZ + 18);
      this.keyLight.target.position.set(anchorX, anchorY, anchorZ);
    }
    this.syncAtmosphere();
  }

  private updateParticles(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const frac = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.scale * frac);
      _dummy.rotation.set(p.life * 5, p.life * 4, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private projectPoint(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    _vecA.set(x, y, z).project(this.camera);
    const visible = _vecA.z >= -1 && _vecA.z <= 1 && _vecA.x >= -1.05 && _vecA.x <= 1.05 && _vecA.y >= -1.05 && _vecA.y <= 1.05;
    return {
      x: (_vecA.x * 0.5 + 0.5) * this.viewWidth,
      y: (-_vecA.y * 0.5 + 0.5) * this.viewHeight,
      visible,
    };
  }

  private emitHudTelemetry(): void {
    const world = this.localWorld;
    const def = this.level;
    if (!world || !def) return;
    const lp = world.players[this.hero.id];
    const labels: ProjectedLabel[] = [];
    let activePrompt: string | null = null;

    if (lp && this.mode === 'playing') {
      const interactKey = this.settings.keyBindings.interact.replace('Key', '');
      const rotateKey = (this.settings.keyBindings.rotate ?? 'KeyF').replace('Key', '');
      if (lp.ropeId) {
        activePrompt = '[Space] Leap from Rope';
      } else if (lp.carryingCrateId) {
        const cDef = def.crates.find((c) => c.id === lp.carryingCrateId);
        const lbl = cDef ? formatPropLabel(cDef) : 'Crate';
        activePrompt =
          cDef && isCrateThrowable(cDef)
            ? `[${interactKey}] Tap Drop · Hold Throw (${lbl})`
            : `[${interactKey}] Drop ${lbl}`;
      } else if (lp.carryingLogId) {
        const carriedLog = world.logs[lp.carryingLogId];
        const roman = carriedLog ? notchToRoman(carriedLog.notchMark) : '';
        activePrompt = `[${interactKey}] Drop / Place Log (${roman}) · [${rotateKey}] Rotate`;
      } else {
        for (const lv of def.levers) {
          if (Math.hypot(lp.x - lv.pos.x, lp.y - lv.pos.y, lp.z - lv.pos.z) <= PLAYER_PHYSICS.interactReach) {
            const p = this.projectPoint(lv.pos.x, lv.pos.y + 1.9, lv.pos.z);
            const verb = lv.visual === 'valve' || lv.visual === 'winch' || lv.visual === 'capstan' ? 'Turn' : 'Pull';
            activePrompt = `[${interactKey}] ${verb} ${lv.label}`;
            labels.push({ id: `pr_${lv.id}`, ...p, kind: 'prompt', text: activePrompt, color: '#f59e0b' });
            break;
          }
        }
        if (!activePrompt) {
          for (const mir of def.mirrorPuzzles ?? []) {
            for (const node of mir.mirrors) {
              if (Math.hypot(lp.x - node.pos.x, lp.y - node.pos.y, lp.z - node.pos.z) <= PLAYER_PHYSICS.interactReach) {
                const p = this.projectPoint(node.pos.x, node.pos.y + 2.0, node.pos.z);
                activePrompt = `[${interactKey}] Turn ${node.label}`;
                labels.push({ id: `pr_${node.id}`, ...p, kind: 'prompt', text: activePrompt, color: '#fde047' });
                break;
              }
            }
            if (activePrompt) break;
          }
        }
        if (!activePrompt) {
          for (const seq of def.sequencePuzzles ?? []) {
            if (world.sequences[seq.id]?.solved) continue;
            if (
              seq.replayPadPos &&
              Math.hypot(lp.x - seq.replayPadPos.x, lp.y - seq.replayPadPos.y, lp.z - seq.replayPadPos.z) <=
                PLAYER_PHYSICS.interactReach
            ) {
              const p = this.projectPoint(seq.replayPadPos.x, seq.replayPadPos.y + 1.5, seq.replayPadPos.z);
              activePrompt = `[${interactKey}] Replay Rune Order`;
              labels.push({ id: `pr_rep_${seq.id}`, ...p, kind: 'prompt', text: activePrompt, color: '#38bdf8' });
              break;
            }
            for (const ped of seq.pedestals) {
              if (Math.hypot(lp.x - ped.pos.x, lp.y - ped.pos.y, lp.z - ped.pos.z) <= PLAYER_PHYSICS.interactReach) {
                const p = this.projectPoint(ped.pos.x, ped.pos.y + 1.65, ped.pos.z);
                activePrompt = `[${interactKey}] ${ped.label} (${PUZZLE_SYMBOL_META[ped.symbol].code})`;
                labels.push({ id: `pr_${ped.id}`, ...p, kind: 'prompt', text: activePrompt, color: '#fde047' });
                break;
              }
            }
            if (activePrompt) break;
          }
        }
        if (!activePrompt) {
          for (const lrp of def.logResetPads ?? []) {
            if (Math.hypot(lp.x - lrp.pos.x, lp.y - lrp.pos.y, lp.z - lrp.pos.z) <= PLAYER_PHYSICS.interactReach) {
              const p = this.projectPoint(lrp.pos.x, lrp.pos.y + 1.5, lrp.pos.z);
              activePrompt = `[${interactKey}] Reset ${lrp.label}`;
              labels.push({ id: `pr_${lrp.id}`, ...p, kind: 'prompt', text: activePrompt, color: '#f59e0b' });
              break;
            }
          }
        }
        if (!activePrompt) {
          for (const rp of def.crateResetPads) {
            if (Math.hypot(lp.x - rp.pos.x, lp.y - rp.pos.y, lp.z - rp.pos.z) <= PLAYER_PHYSICS.interactReach) {
              const p = this.projectPoint(rp.pos.x, rp.pos.y + 1.5, rp.pos.z);
              activePrompt = `[${interactKey}] Reset ${rp.label}`;
              labels.push({ id: `pr_${rp.id}`, ...p, kind: 'prompt', text: activePrompt, color: '#38bdf8' });
              break;
            }
          }
        }
        if (!activePrompt) {
          for (const log of Object.values(world.logs)) {
            if (log.carriedBy !== null || log.seatedSlotId !== null || log.respawnTimer > 0) continue;
            if (Math.hypot(lp.x - log.x, lp.z - log.z) <= PLAYER_PHYSICS.grabReach + 1.1 && Math.abs(lp.y - log.y) <= 2.2) {
              const logDef = (def.logs ?? []).find((d) => d.id === log.id);
              const p = this.projectPoint(log.x, log.y + 1.1, log.z);
              activePrompt = `[${interactKey}] Grab ${logDef?.label ?? `Log ${notchToRoman(log.notchMark)}`}`;
              labels.push({ id: `pr_${log.id}`, ...p, kind: 'prompt', text: activePrompt, color: NOTCH_HEX[log.notchMark] });
              break;
            }
          }
        }
        if (!activePrompt) {
          for (const c of Object.values(world.crates)) {
            if (c.carriedBy !== null || c.respawnTimer > 0) continue;
            if (Math.hypot(lp.x - c.x, lp.y + 0.6 - c.y, lp.z - c.z) <= PLAYER_PHYSICS.grabReach) {
              const cDef = def.crates.find((d) => d.id === c.id);
              const lbl = cDef ? formatPropLabel(cDef) : 'Crate';
              const p = this.projectPoint(c.x, c.y + 1.15, c.z);
              activePrompt = `[${interactKey}] Grab ${lbl}`;
              labels.push({ id: `pr_${c.id}`, ...p, kind: 'prompt', text: activePrompt, color: '#fde047' });
              break;
            }
          }
        }
        if (!activePrompt) {
          for (const srDef of def.swingRopes ?? []) {
            const sr = world.swingRopes[srDef.id];
            if (!sr || sr.riderId) continue;
            const bob = getSwingRopeBobPos(srDef, sr.angle);
            if (Math.hypot(lp.x - bob.x, lp.y + 0.8 - bob.y, lp.z - bob.z) <= 2.35) {
              activePrompt = `[${interactKey}] Grab Rope`;
              break;
            }
          }
        }
        if (!activePrompt && lp.climbingNetId) {
          activePrompt = '[W / Space] Climb';
        }
      }

      // Remote player nameplates
      for (const pl of Object.values(world.players)) {
        if (!pl.connected || pl.id === this.hero.id) continue;
        const p = this.projectPoint(pl.x, pl.y + 1.9, pl.z);
        const species = CHAR_NAME.get(pl.characterType) ?? pl.characterType;
        labels.push({
          id: `nm_${pl.id}`,
          ...p,
          kind: 'player',
          text: pl.displayName,
          subtext: pl.emote ? `${species} · ${pl.emote}` : species,
          color: pl.color,
          glyph: CHAR_GLYPH.get(pl.characterType) ?? '●',
        });
      }

      // World pings
      for (const pg of world.pings) {
        const p = this.projectPoint(pg.x, pg.y + 2.2, pg.z);
        labels.push({
          id: `pg_${pg.id}`,
          ...p,
          kind: 'ping',
          text: pg.label,
          subtext: pg.displayName,
          color: pg.color,
        });
      }
    }

    let objective = def.initialObjective;
    if (world.currentCheckpointIndex > 0) {
      const cp = def.checkpoints.find((c) => c.index === world.currentCheckpointIndex);
      if (cp) objective = cp.objectiveAfter;
    }
    if (world.completed) objective = 'Level complete!';

    let tutorial: HudTelemetry['tutorial'] = null;
    if (this.settings.showTutorials && lp && this.mode === 'playing') {
      for (const tut of def.tutorials) {
        if (this.dismissedTutorials.has(tut.id)) continue;
        if (Math.hypot(lp.x - tut.pos.x, lp.z - tut.pos.z) <= tut.radius) {
          tutorial = { id: tut.id, title: tut.title, body: tut.body };
          break;
        }
      }
    }

    const carriedLog = lp?.carryingLogId ? world.logs[lp.carryingLogId] : null;
    this.cb.onHudUpdate({
      objective,
      checkpointIndex: world.currentCheckpointIndex,
      reachedCheckpoints: [...world.reachedCheckpoints],
      totalCheckpoints: def.checkpoints.length,
      respawnProgress: lp ? Math.min(1, lp.respawnHoldTimer / PLAYER_PHYSICS.respawnHoldSeconds) : 0,
      elapsedSeconds: world.elapsedSeconds,
      falls: lp?.falls ?? 0,
      tutorial,
      activePrompt,
      carryingKind: lp?.carryingLogId ? 'log' : lp?.carryingCrateId ? 'crate' : 'none',
      carryingLogNotch: carriedLog ? carriedLog.notchMark : null,
      hintSuggested:
        this.mode === 'playing' &&
        !world.completed &&
        def.hints.length > 0 &&
        this.secondsSinceProgress >= this.settings.hintDelaySeconds,
      players: Object.values(world.players).map((p) => ({
        id: p.id,
        displayName: p.displayName,
        characterType: p.characterType,
        color: p.color,
        connected: p.connected,
      })),
      labels: labels.filter((l) => l.visible),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.timerId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this.onFullscreenChange);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearRigs();
    this.showcaseRig?.dispose();
    this.ocean.dispose();
    this.ambientMotes.dispose();
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.throwArcMesh.geometry.dispose();
    (this.throwArcMesh.material as THREE.Material).dispose();
    this.textures.dispose();
    this.mats.dispose();
    this.envTexture.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
