import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AtmosphereSystem } from './atmosphere';
import { SpatialAudioEngine } from './audio';
import { HumanoidRig, animateHumanoid, createHumanoidRig } from './character';
import {
  CollectibleItem,
  DebrisParticle,
  PulseWaveVfx,
  SupplyCrate,
  createCollectibles,
  createStarterInventory,
  createSupplyCrates,
  getActiveObjective,
  spawnCrateDebris,
  spawnPulseWave,
} from './gameplay';
import {
  DroneProjectile,
  NpcActor,
  SentinelDrone,
  createNpcs,
  createSentinelDrones,
  updateNpcs,
  updateSentinelDrones,
} from './npcs';
import { CollisionWorld, WATER_LEVEL, getSurfaceAt, groundHeightAt, riverCenterZ } from './terrain';
import { ProceduralTextures, createProceduralTextures } from './textures';
import {
  ActiveTool,
  CharacterCustomization,
  DialogueChoice,
  DialogueNode,
  DialogueState,
  GamePhase,
  GraphicsSettings,
  HudSnapshot,
  InteractionPrompt,
  InventoryItem,
  SaveSlotData,
  TimePreset,
  WeatherMode,
} from './types';
import { WorldRefs, buildWorld } from './world';

const SAVE_KEY = 'ashenvale_outpost_save_v1';

// Pre-allocated math helpers (zero GC inside animation loop)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onDialogueChange: (dialogue: DialogueState | null) => void;
  onInventoryChange: (items: InventoryItem[]) => void;
  onContextLost: (lost: boolean) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private isSoftwareGl: boolean;

  private textures: ProceduralTextures;
  private collision: CollisionWorld;
  private atmosphere: AtmosphereSystem;
  private world: WorldRefs;
  private audio: SpatialAudioEngine;

  private playerRig: HumanoidRig;
  private npcs: NpcActor[];
  private drones: SentinelDrone[];
  private projectiles: DroneProjectile[] = [];
  private collectibles: CollectibleItem[];
  private crates: SupplyCrate[];
  private debris: DebrisParticle[] = [];
  private pulseWaves: PulseWaveVfx[] = [];

  // Runtime state
  private phase: GamePhase = 'title';
  private settings: GraphicsSettings;
  private customization: CharacterCustomization;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudAccumulator = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  // Player physics & combat
  private playerPos = new THREE.Vector3(6.5, 0, 12.5);
  private playerVelY = 0;
  private playerYaw = Math.PI;
  private cameraYaw = Math.PI;
  private cameraPitch = 0.28;
  private cameraDist = 5.4;
  private isGrounded = true;
  private isCrouching = false;
  private isSprinting = false;
  private currentSpeed = 0;
  private strideAccum = 0;
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private maxStamina = 100;
  private energy = 100;
  private maxEnergy = 100;
  private activeTool: ActiveTool = 'lance';
  private flashlightOn = false;
  private attackTimer = 0;
  private attackCooldown = 0;

  // Campaign & World state
  private missionStage = 0;
  private cellsCollected = 0;
  private dronesDisabled = 0;
  private turbineOnline = false;
  private shrineAligned = false;
  private relayOnline = false;
  private score = 0;
  private inventory: InventoryItem[] = createStarterInventory();
  private timeOfDayHours = 9.5;
  private timePreset: TimePreset = 'cycle';
  private weather: WeatherMode = 'clear';
  private toastMessage: string | null = null;
  private toastTimer = 0;

  // Dialogue & Interaction
  private currentDialogue: DialogueState | null = null;
  private activeDialogueTree: Record<string, DialogueNode> | null = null;
  private activeInteract: InteractionPrompt | null = null;

  // Input state
  private keys: Record<string, boolean> = {};
  private pointerLocked = false;
  private isDraggingOrbit = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  constructor(
    container: HTMLElement,
    settings: GraphicsSettings,
    customization: CharacterCustomization,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.customization = { ...customization };
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(settings.fov, width / height, 0.15, 320);

    // Zero-dependency PMREM studio environment for metallic & water reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Post-processing composer (skipped on software WebGL)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.45, 0.92);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // Build modular systems
    this.textures = createProceduralTextures(this.renderer);
    this.collision = new CollisionWorld();
    this.atmosphere = new AtmosphereSystem(this.scene, this.isSoftwareGl);
    this.world = buildWorld(this.scene, this.textures, this.collision, this.atmosphere, this.isSoftwareGl);
    this.audio = new SpatialAudioEngine();

    // Player Character
    this.playerPos.y = groundHeightAt(this.playerPos.x, this.playerPos.z);
    this.playerRig = createHumanoidRig(
      {
        coatColor: customization.coatColor,
        hairColor: customization.hairColor,
        skinTone: customization.skinTone,
        packStyle: customization.packStyle,
        prop: 'lance',
      },
      this.textures,
      true,
    );
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    // Living NPCs, Sentinel Drones, Collectibles, Supply Crates
    this.npcs = createNpcs(this.scene, this.textures, this.collision);
    this.drones = createSentinelDrones(this.scene, this.textures);
    this.collectibles = createCollectibles(this.scene, this.textures);
    this.crates = createSupplyCrates(this.scene, this.textures);

    this.applySettings(settings);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.callbacks.onInventoryChange([...this.inventory]);
    this.emitHud();
    this.startLoop();
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onWebglContextLost);
    dom.addEventListener('webglcontextrestored', this.onWebglContextRestored);
  }

  private onWebglContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onWebglContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onResize = () => {
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onMouseDown = (e: MouseEvent) => {
    this.audio.init();
    if (this.phase !== 'playing') return;

    if (e.button === 0) {
      if (!this.pointerLocked) {
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // Safe fallback to drag-look if pointer lock is blocked
        }
      }
      this.triggerArcPulse();
    } else if (e.button === 2) {
      this.isDraggingOrbit = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) {
      this.isDraggingOrbit = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    const sens = 0.0024 * this.settings.mouseSensitivity;
    const ySign = this.settings.invertY ? -1 : 1;

    if (this.pointerLocked) {
      this.cameraYaw -= e.movementX * sens;
      this.cameraPitch = THREE.MathUtils.clamp(
        this.cameraPitch + e.movementY * sens * ySign,
        -0.2,
        1.1,
      );
    } else if (this.isDraggingOrbit) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.cameraYaw -= dx * sens * 1.4;
      this.cameraPitch = THREE.MathUtils.clamp(
        this.cameraPitch + dy * sens * 1.4 * ySign,
        -0.2,
        1.1,
      );
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.004, 3.2, 9.5);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    this.audio.init();

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused' || this.phase === 'inventory') {
        this.setPhase('playing');
      } else if (this.phase === 'dialogue') {
        this.closeDialogue();
      }
      return;
    }

    if (e.code === 'Tab' || e.code === 'KeyI') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.setPhase('inventory');
      } else if (this.phase === 'inventory') {
        e.preventDefault();
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'KeyC') {
      this.isCrouching = !this.isCrouching;
    } else if (e.code === 'KeyE') {
      this.handleInteract();
    } else if (e.code === 'KeyF') {
      this.triggerArcPulse();
    } else if (e.code === 'KeyL' || e.code === 'Digit2') {
      this.activeTool = 'flashlight';
      this.flashlightOn = !this.flashlightOn;
    } else if (e.code === 'Digit1') {
      this.activeTool = 'lance';
    } else if (e.code === 'KeyQ') {
      this.useMedkit();
    } else if (e.code === 'Space' && this.isGrounded && this.stamina >= 12) {
      this.playerVelY = 7.4;
      this.isGrounded = false;
      this.isCrouching = false;
      this.stamina = Math.max(0, this.stamina - 12);
      this.audio.playJump(false);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  public setPhase(next: GamePhase) {
    this.phase = next;
    if (next !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.callbacks.onPhaseChange(next);
  }

  public startNewGame() {
    this.audio.init();
    this.playerPos.set(6.5, groundHeightAt(6.5, 12.5), 12.5);
    this.playerVelY = 0;
    this.playerYaw = Math.PI;
    this.cameraYaw = Math.PI;
    this.health = 100;
    this.stamina = 100;
    this.energy = 100;
    this.score = 0;
    this.missionStage = 0;
    this.cellsCollected = 0;
    this.dronesDisabled = 0;
    this.turbineOnline = false;
    this.shrineAligned = false;
    this.relayOnline = false;
    this.inventory = createStarterInventory();

    for (const c of this.collectibles) {
      c.collected = false;
      c.mesh.visible = true;
    }
    for (const cr of this.crates) {
      cr.opened = false;
      cr.mesh.visible = true;
    }
    for (const d of this.drones) {
      d.disabled = false;
      d.alertLevel = 0;
      d.scanCone.visible = true;
      d.group.rotation.z = 0;
      d.pos.copy(d.waypoints[0]);
      d.group.position.copy(d.pos);
    }
    this.updateTowerVisuals();
    this.callbacks.onInventoryChange([...this.inventory]);
    this.showToast('Expedition started. Speak with Commander Vance near the Watchtower.');
    this.setPhase('playing');
  }

  public applySettings(next: GraphicsSettings) {
    this.settings = { ...next };
    const basePr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(basePr * next.resolutionScale);
    this.camera.fov = next.fov;
    this.camera.updateProjectionMatrix();
    this.atmosphere.applyQuality(next.quality, this.isSoftwareGl);
    this.world.setFoliageQuality(next.quality);
    if (this.bloomPass) {
      this.bloomPass.enabled = next.quality === 'high' || next.quality === 'ultra';
    }
    this.audio.setVolumes(next.masterVolume, next.musicVolume, next.sfxVolume);
  }

  public applyCustomization(c: CharacterCustomization) {
    this.customization = { ...c };
    this.playerRig.coatMat.color.set(c.coatColor);
    this.playerRig.hairMat.color.set(c.hairColor);
    this.playerRig.skinMat.color.set(c.skinTone);
    this.playerRig.bedroll.visible = c.packStyle !== 'recon';
  }

  public setWeather(w: WeatherMode) {
    this.weather = w;
  }

  public setTimePreset(preset: TimePreset) {
    this.timePreset = preset;
    if (preset === 'dawn') this.timeOfDayHours = 6.3;
    else if (preset === 'noon') this.timeOfDayHours = 12.5;
    else if (preset === 'golden') this.timeOfDayHours = 17.4;
    else if (preset === 'dusk') this.timeOfDayHours = 19.1;
    else if (preset === 'night') this.timeOfDayHours = 23.0;
  }

  public hasSaveData(): boolean {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  public saveGame(silent = false): boolean {
    try {
      const data: SaveSlotData = {
        version: 1,
        savedAt: new Date().toLocaleString(),
        playerPos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
        playerYaw: this.playerYaw,
        health: this.health,
        energy: this.energy,
        score: this.score,
        missionStage: this.missionStage,
        cellsCollected: this.cellsCollected,
        dronesDisabled: this.dronesDisabled,
        turbineOnline: this.turbineOnline,
        shrineAligned: this.shrineAligned,
        relayOnline: this.relayOnline,
        collectedIds: this.collectibles.filter((c) => c.collected).map((c) => c.id),
        openedCrateIds: this.crates.filter((c) => c.opened).map((c) => c.id),
        disabledDroneIds: this.drones.filter((d) => d.disabled).map((d) => d.id),
        inventory: this.inventory,
        timeOfDayHours: this.timeOfDayHours,
        weather: this.weather,
        customization: this.customization,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      if (!silent) this.showToast('Checkpoint saved to local drive.');
      return true;
    } catch {
      return false;
    }
  }

  public loadGame(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw) as SaveSlotData;
      this.audio.init();
      this.playerPos.set(data.playerPos[0], data.playerPos[1], data.playerPos[2]);
      this.playerYaw = data.playerYaw;
      this.cameraYaw = data.playerYaw;
      this.health = Math.max(25, data.health);
      this.energy = data.energy;
      this.score = data.score;
      this.missionStage = data.missionStage;
      this.cellsCollected = data.cellsCollected;
      this.dronesDisabled = data.dronesDisabled;
      this.turbineOnline = data.turbineOnline;
      this.shrineAligned = data.shrineAligned;
      this.relayOnline = data.relayOnline;
      this.timeOfDayHours = data.timeOfDayHours;
      this.weather = data.weather;
      this.inventory = data.inventory;
      this.applyCustomization(data.customization);

      for (const c of this.collectibles) {
        c.collected = data.collectedIds.includes(c.id);
        c.mesh.visible = !c.collected;
      }
      for (const cr of this.crates) {
        cr.opened = data.openedCrateIds.includes(cr.id);
        cr.mesh.visible = !cr.opened;
      }
      for (const d of this.drones) {
        d.disabled = data.disabledDroneIds.includes(d.id);
        d.scanCone.visible = !d.disabled;
      }
      this.updateTowerVisuals();
      this.callbacks.onInventoryChange([...this.inventory]);
      this.showToast(`Loaded checkpoint (${data.savedAt}).`);
      this.setPhase('playing');
      return true;
    } catch {
      return false;
    }
  }

  public useMedkit() {
    const kit = this.inventory.find((i) => i.id === 'medkit');
    if (!kit || kit.quantity <= 0) {
      this.showToast('No Field Medkits remaining.');
      return;
    }
    if (this.health >= this.maxHealth) {
      this.showToast('Health is already full.');
      return;
    }
    kit.quantity -= 1;
    this.health = Math.min(this.maxHealth, this.health + 45);
    this.audio.playPickup();
    this.callbacks.onInventoryChange([...this.inventory]);
    this.showToast('Field Medkit applied (+45 Health).');
  }

  public selectDialogueChoice(choice: DialogueChoice) {
    this.audio.playDialogueCue();
    if (choice.action === 'accept_act1') {
      if (this.missionStage < 1) this.missionStage = 1;
      this.saveGame(true);
      this.showToast('Objective Updated: Salvage 3 Hydro Power Cells.');
      this.closeDialogue();
      return;
    }
    if (choice.action === 'complete_turbine') {
      this.turbineOnline = true;
      this.missionStage = Math.max(this.missionStage, 2);
      this.score += 350;
      this.audio.playPickup();
      this.saveGame(true);
      this.showToast('Hydro-Turbine Online! Report to Commander Vance or head to Eastern Ruins.');
      this.closeDialogue();
      return;
    }
    if (choice.action === 'accept_act2') {
      this.missionStage = Math.max(this.missionStage, 2);
      this.saveGame(true);
      this.closeDialogue();
      return;
    }
    if (choice.action === 'heal') {
      this.health = this.maxHealth;
      this.energy = this.maxEnergy;
      this.audio.playPickup();
      this.showToast('Suit health & battery fully restored.');
      this.closeDialogue();
      return;
    }
    if (choice.action === 'close') {
      this.closeDialogue();
      return;
    }
    if (choice.nextNodeId && this.activeDialogueTree && this.currentDialogue) {
      const nextNode = this.activeDialogueTree[choice.nextNodeId];
      if (nextNode) {
        this.currentDialogue = { ...this.currentDialogue, node: nextNode };
        this.callbacks.onDialogueChange(this.currentDialogue);
        return;
      }
    }
    this.closeDialogue();
  }

  public closeDialogue() {
    this.currentDialogue = null;
    this.activeDialogueTree = null;
    this.callbacks.onDialogueChange(null);
    this.setPhase('playing');
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 4.2;
  }

  private addInventoryItem(item: Omit<InventoryItem, 'quantity'>, qty = 1) {
    const existing = this.inventory.find((i) => i.id === item.id);
    if (existing) existing.quantity += qty;
    else this.inventory.push({ ...item, quantity: qty });
    this.callbacks.onInventoryChange([...this.inventory]);
  }

  private triggerArcPulse() {
    if (this.attackCooldown > 0 || this.energy < 18) return;
    this.activeTool = 'lance';
    this.attackTimer = 0.32;
    this.attackCooldown = 0.48;
    this.energy = Math.max(0, this.energy - 18);
    this.audio.playArcPulse();
    spawnPulseWave(this.playerPos, this.scene, this.pulseWaves);

    // Hit nearby Sentinel Drones
    for (const d of this.drones) {
      if (d.disabled) continue;
      const dist = Math.hypot(d.pos.x - this.playerPos.x, d.pos.z - this.playerPos.z);
      if (dist < 5.6) {
        d.hitFlash = 1.0;
        if (d.userDataHits === undefined) d.userDataHits = 0;
        d.userDataHits += 1;
        if (d.userDataHits >= 2) {
          d.disabled = true;
          this.dronesDisabled += 1;
          this.score += 200;
          spawnCrateDebris(d.pos, this.scene, this.debris, 0x38bdf8);
          this.showToast('Sentinel Drone disabled (+200 Score).');
        } else {
          this.showToast('Sentinel Core destabilized — strike once more!');
        }
      }
    }

    // Shatter nearby Supply Crates
    for (const cr of this.crates) {
      if (cr.opened) continue;
      if (cr.pos.distanceTo(this.playerPos) < 3.4) {
        this.openCrate(cr);
      }
    }
  }

  private openCrate(cr: SupplyCrate) {
    cr.opened = true;
    cr.mesh.visible = false;
    this.audio.playCrateBreak();
    spawnCrateDebris(cr.pos, this.scene, this.debris);
    this.addInventoryItem(
      {
        id: 'medkit',
        name: 'Alpine Field Medkit',
        category: 'consumable',
        description: 'Restores +45 Health immediately. Press [Q] in the field.',
      },
      1,
    );
    this.energy = Math.min(this.maxEnergy, this.energy + 35);
    this.score += 75;
    this.showToast('Supply Crate opened: +1 Field Medkit & +35 Energy!');
  }

  private handleInteract() {
    if (!this.activeInteract) return;
    const target = this.activeInteract;

    if (target.type === 'npc') {
      const npc = this.npcs.find((n) => n.id === target.id);
      if (!npc) return;
      const hasTransponder = this.inventory.some((i) => i.id === 'transponder_core');
      const tree = npc.getDialogue({
        missionStage: this.missionStage,
        cellsCollected: this.cellsCollected,
        turbineOnline: this.turbineOnline,
        dronesDisabled: this.dronesDisabled,
        shrineAligned: this.shrineAligned,
        relayOnline: this.relayOnline,
      });
      this.activeDialogueTree = tree;
      this.currentDialogue = {
        npcId: npc.id,
        npcName: npc.name,
        npcRole: npc.role,
        node: tree.root,
      };
      this.audio.playDialogueCue();
      this.callbacks.onDialogueChange(this.currentDialogue);
      this.setPhase('dialogue');
      void hasTransponder;
      return;
    }

    if (target.type === 'item') {
      const item = this.collectibles.find((c) => c.id === target.id);
      if (!item || item.collected) return;
      item.collected = true;
      item.mesh.visible = false;
      this.audio.playPickup();
      this.addInventoryItem(
        {
          id: item.id,
          name: item.name,
          category: item.category,
          description: item.description,
        },
        1,
      );
      if (item.id.startsWith('cell_')) {
        this.cellsCollected += 1;
        this.score += 150;
        this.showToast(`Recovered ${item.name} (${this.cellsCollected}/3).`);
      } else if (item.id === 'transponder_core') {
        this.score += 300;
        this.showToast('Transponder Core acquired! Ascend to the Northern Monolith Shrine.');
      } else {
        this.score += 200;
        this.showToast(`Found Relic: ${item.name}.`);
      }
      this.saveGame(true);
      return;
    }

    if (target.type === 'crate') {
      const cr = this.crates.find((c) => c.id === target.id);
      if (cr && !cr.opened) this.openCrate(cr);
      return;
    }

    if (target.type === 'shrine') {
      const hasTransponder = this.inventory.some((i) => i.id === 'transponder_core');
      if (!hasTransponder) {
        this.showToast('Requires Relay Transponder Core from the Eastern Bastion ruins.');
        return;
      }
      this.shrineAligned = true;
      this.score += 400;
      this.world.shrineMat.color.setHex(0x34d399);
      this.world.shrineMat.emissive.setHex(0x10b981);
      this.world.shrineLight.color.setHex(0x34d399);
      this.audio.playPickup();
      this.saveGame(true);
      this.showToast('Monolith Shrine harmonized! Return to the Watchtower Relay Console.');
      return;
    }

    if (target.type === 'terminal') {
      if (!this.turbineOnline || !this.shrineAligned) {
        this.showToast('Relay offline: Requires Hydro-Turbine power and Shrine alignment.');
        return;
      }
      this.relayOnline = true;
      this.score += 600;
      this.updateTowerVisuals();
      this.audio.playPickup();
      this.saveGame(true);
      this.setPhase('victory');
    }
  }

  private updateTowerVisuals() {
    if (this.relayOnline) {
      this.world.towerBeaconMat.color.setHex(0x38bdf8);
      this.world.towerBeaconMat.emissive.setHex(0x0ea5e9);
      this.world.towerBeaconLight.color.setHex(0x38bdf8);
    } else {
      this.world.towerBeaconMat.color.setHex(0xff3b3b);
      this.world.towerBeaconMat.emissive.setHex(0xff2222);
      this.world.towerBeaconLight.color.setHex(0xff3333);
    }
  }

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        this.frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.elapsedTime;

      this.fpsFrames += 1;
      this.fpsAccum += rawDt;
      if (this.fpsAccum >= 0.4) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsFrames = 0;
        this.fpsAccum = 0;
      }

      this.stepSimulation(dt, elapsed);

      if (this.isSoftwareGl || !this.composer) {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stepSimulation(dt: number, elapsed: number) {
    // Advance Day/Night cycle when on continuous cycle
    if (this.timePreset === 'cycle' && (this.phase === 'playing' || this.phase === 'title')) {
      this.timeOfDayHours = (this.timeOfDayHours + dt * 0.14) % 24;
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    // World animations (water, radar, waterwheel, shrine, smoke, birds)
    this.world.waterUniforms.uTime.value = elapsed;
    this.world.radarDish.rotation.y += dt * (this.relayOnline ? 1.8 : 0.25);
    this.world.waterWheel.rotation.z -= dt * (this.turbineOnline ? 2.4 : 0.35);
    this.world.shrineCrystal.rotation.y += dt * (this.shrineAligned ? 2.2 : 0.65);
    this.world.shrineCrystal.position.y = 2.6 + Math.sin(elapsed * 2.1) * 0.22;
    this.world.shrineRing.rotation.x += dt * (this.shrineAligned ? 1.8 : 0.4);
    this.world.shrineRing.rotation.y += dt * 0.7;

    for (const puff of this.world.smokeParticles) {
      puff.userData.phase = (puff.userData.phase + dt * 0.22) % 1;
      const p = puff.userData.phase;
      puff.position.y = 7.4 + p * 6.2;
      puff.position.x = 2.8 + Math.sin(elapsed + p * 4) * 0.45 + p * 0.9;
      const s = 0.7 + p * 1.8;
      puff.scale.setScalar(s);
    }

    for (const bird of this.world.birdFlock) {
      const u = bird.userData;
      const a = elapsed * u.speed + u.phase;
      bird.position.set(
        Math.cos(a) * u.radius,
        u.altitude + Math.sin(elapsed * 1.2 + u.phase) * 1.4,
        Math.sin(a) * u.radius,
      );
      bird.rotation.y = -a;
      const flap = Math.sin(elapsed * 9 + u.phase * 3) * 0.35;
      u.wingL.rotation.z = flap;
      u.wingR.rotation.z = -flap;
    }

    // Floating collectibles spin
    for (const item of this.collectibles) {
      if (item.collected) continue;
      item.mesh.rotation.y += dt * 1.5;
      item.mesh.position.y = item.pos.y + Math.sin(elapsed * 2.5 + item.pos.x) * 0.14;
    }

    // Debris & Pulse Waves
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.vel.y -= 16 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += dt * 6;
      d.mesh.rotation.z += dt * 5;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
      }
    }
    for (let i = this.pulseWaves.length - 1; i >= 0; i--) {
      const w = this.pulseWaves[i];
      w.life -= dt;
      const t = 1 - w.life / w.maxLife;
      const s = 1 + t * 9.5;
      w.mesh.scale.set(s, 1, s);
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (w.life <= 0) {
        this.scene.remove(w.mesh);
        w.mesh.geometry.dispose();
        (w.mesh.material as THREE.Material).dispose();
        this.pulseWaves.splice(i, 1);
      }
    }

    // Scenic camera orbit on Title Screen
    if (this.phase === 'title') {
      const angle = elapsed * 0.11;
      this.camera.position.set(Math.cos(angle) * 34, 15.5, Math.sin(angle) * 34);
      this.camera.lookAt(0, 3.5, -6);
      this.atmosphere.update(dt, this.timeOfDayHours, this.weather, this.playerPos, this.scene);
      updateNpcs(this.npcs, this.playerPos, null, dt, elapsed);
      this.audio.updateAmbience(20, 2, this.weather, false);
      return;
    }

    // Gameplay simulation when playing
    if (this.phase === 'playing') {
      this.stepPlayer(dt, elapsed);
      updateSentinelDrones(
        this.drones,
        this.projectiles,
        this.scene,
        this.playerPos,
        this.isCrouching,
        dt,
        elapsed,
        (dmg) => {
          this.health = Math.max(0, this.health - dmg);
          this.audio.playHit();
          if (this.health <= 0) {
            this.setPhase('gameover');
          }
        },
        (dPos) => {
          const pan = THREE.MathUtils.clamp((dPos.x - this.playerPos.x) / 14, -1, 1);
          this.audio.playDroneFire(pan);
        },
      );
    }

    updateNpcs(
      this.npcs,
      this.playerPos,
      this.phase === 'dialogue' && this.currentDialogue ? this.currentDialogue.npcId : null,
      dt,
      elapsed,
    );

    this.atmosphere.update(dt, this.timeOfDayHours, this.weather, this.playerPos, this.scene);

    // Update Third-Person Camera smoothly
    const shoulderOffset = this.isCrouching ? 1.1 : 1.48;
    _camTarget.set(this.playerPos.x, this.playerPos.y + shoulderOffset, this.playerPos.z);

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const vertDist = Math.sin(this.cameraPitch) * this.cameraDist;
    _camDesired.set(
      _camTarget.x - Math.sin(this.cameraYaw) * horizDist,
      _camTarget.y + vertDist,
      _camTarget.z - Math.cos(this.cameraYaw) * horizDist,
    );

    // Prevent camera from dipping below terrain
    const camGround = groundHeightAt(_camDesired.x, _camDesired.z) + 0.55;
    if (_camDesired.y < camGround) _camDesired.y = camGround;

    const camDamp = 1 - Math.exp(-14 * dt);
    this.camera.position.lerp(_camDesired, camDamp);
    this.camera.lookAt(_camTarget);

    // Dynamic FOV sprint sensation
    const targetFov = this.settings.fov + (this.isSprinting && this.currentSpeed > 4 ? 6 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Spatial audio ambience
    const riverDist = Math.abs(this.playerPos.z - riverCenterZ(this.playerPos.x));
    this.audio.updateAmbience(riverDist, this.playerPos.y, this.weather, this.phase === 'playing');

    // Emit HUD snapshot ~15 times per second so React never bottlenecks WebGL
    this.hudAccumulator += dt;
    if (this.hudAccumulator >= 0.065) {
      this.hudAccumulator = 0;
      this.emitHud();
    }
  }

  private stepPlayer(dt: number, elapsed: number) {
    // Keyboard camera yaw fallback (Q/E or Left/Right Arrow)
    if (this.keys['ArrowLeft']) this.cameraYaw += dt * 2.1;
    if (this.keys['ArrowRight']) this.cameraYaw -= dt * 2.1;

    const forwardInput =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const strafeInput =
      (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0);

    const hasMove = forwardInput !== 0 || strafeInput !== 0;
    const wantsSprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    this.isSprinting = hasMove && wantsSprint && !this.isCrouching && this.stamina > 5;

    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 16 * dt);
    }

    // Flashlight energy & recharge
    if (this.flashlightOn && this.energy > 0) {
      this.energy = Math.max(0, this.energy - 2.4 * dt);
      if (this.energy <= 0) this.flashlightOn = false;
    } else {
      this.energy = Math.min(this.maxEnergy, this.energy + 7.5 * dt);
    }
    if (this.playerRig.flashlightSpot) {
      this.playerRig.flashlightSpot.intensity = this.flashlightOn ? 9.5 : 0;
    }

    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    const surface = getSurfaceAt(this.playerPos.x, this.playerPos.z);
    const waterSlow = surface === 'water' ? 0.7 : 1.0;
    const maxSpeed = (this.isCrouching ? 2.8 : this.isSprinting ? 8.1 : 5.0) * waterSlow;

    if (hasMove) {
      _forward.set(Math.sin(this.cameraYaw), 0, Math.cos(this.cameraYaw));
      _right.set(-Math.cos(this.cameraYaw), 0, Math.sin(this.cameraYaw));
      _moveDir
        .set(0, 0, 0)
        .addScaledVector(_forward, forwardInput)
        .addScaledVector(_right, strafeInput)
        .normalize();

      this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, maxSpeed, 1 - Math.exp(-12 * dt));
      this.playerPos.x += _moveDir.x * this.currentSpeed * dt;
      this.playerPos.z += _moveDir.z * this.currentSpeed * dt;

      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-13 * dt));
    } else {
      this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, 0, 1 - Math.exp(-12 * dt));
    }

    // Resolve sliding collisions against trees, boulders, and buildings
    this.collision.resolvePlayer(this.playerPos, 0.45);

    // Gravity & Ground clamping
    const groundY = groundHeightAt(this.playerPos.x, this.playerPos.z);
    const floorY = Math.max(groundY, WATER_LEVEL - 0.35);

    if (!this.isGrounded || this.playerPos.y > floorY + 0.05) {
      this.playerVelY -= 19.5 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= floorY) {
        this.playerPos.y = floorY;
        if (this.playerVelY < -4) this.audio.playJump(true);
        this.playerVelY = 0;
        this.isGrounded = true;
      }
    } else {
      this.playerPos.y = floorY;
      this.isGrounded = true;
    }

    // Stride-synced Footstep Audio
    if (this.isGrounded && this.currentSpeed > 0.8) {
      this.strideAccum += this.currentSpeed * dt;
      const stepDist = this.isSprinting ? 2.4 : 1.95;
      if (this.strideAccum >= stepDist) {
        this.strideAccum = 0;
        this.audio.playFootstep(surface, this.isSprinting);
      }
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    animateHumanoid(this.playerRig, {
      time: elapsed,
      dt,
      speed: this.currentSpeed,
      isGrounded: this.isGrounded,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      attackTimer: this.attackTimer,
      waveTimer: 0,
    });

    // Detect closest interactable target
    this.activeInteract = this.findNearestInteract();
  }

  private findNearestInteract(): InteractionPrompt | null {
    // 1. Collectibles
    for (const c of this.collectibles) {
      if (!c.collected && c.pos.distanceTo(this.playerPos) < 2.6) {
        return {
          id: c.id,
          label: `Pick up ${c.name}`,
          sublabel: 'Collectible Item',
          type: 'item',
        };
      }
    }
    // 2. NPCs
    for (const npc of this.npcs) {
      if (npc.rig.root.position.distanceTo(this.playerPos) < 3.2) {
        return {
          id: npc.id,
          label: `Speak with ${npc.name}`,
          sublabel: npc.role,
          type: 'npc',
        };
      }
    }
    // 3. Monolith Shrine at (-6, -48)
    const shrinePos = new THREE.Vector3(-6, groundHeightAt(-6, -48), -48);
    if (!this.shrineAligned && shrinePos.distanceTo(this.playerPos) < 4.5) {
      return {
        id: 'monolith_shrine',
        label: 'Align Northern Monolith Shrine',
        sublabel: 'Requires Transponder Core',
        type: 'shrine',
      };
    }
    // 4. Watchtower Relay Console at (18, -11.2)
    const relayPos = new THREE.Vector3(18, groundHeightAt(18, -11.2), -11.2);
    if (!this.relayOnline && relayPos.distanceTo(this.playerPos) < 3.2) {
      return {
        id: 'watchtower_relay',
        label: 'Activate Watchtower Comms Relay',
        sublabel: 'Outpost Seven Main Array',
        type: 'terminal',
      };
    }
    // 5. Supply Crates
    for (const cr of this.crates) {
      if (!cr.opened && cr.pos.distanceTo(this.playerPos) < 2.6) {
        return {
          id: cr.id,
          label: 'Open Supply Crate',
          sublabel: 'Contains Field Supplies',
          type: 'crate',
        };
      }
    }
    return null;
  }

  private emitHud() {
    const hasTransponder = this.inventory.some((i) => i.id === 'transponder_core');
    const obj = getActiveObjective({
      missionStage: this.missionStage,
      cellsCollected: this.cellsCollected,
      turbineOnline: this.turbineOnline,
      hasTransponder,
      shrineAligned: this.shrineAligned,
      relayOnline: this.relayOnline,
    });

    // Compass heading in degrees (0 = North = -Z)
    const headingRad = Math.atan2(-Math.sin(this.cameraYaw), -Math.cos(this.cameraYaw));
    const compassHeadingDeg = ((THREE.MathUtils.radToDeg(headingRad) % 360) + 360) % 360;

    let objectiveAngleDeg: number | null = null;
    let objectiveDistance: number | null = null;
    if (!obj.completed) {
      const dx = obj.targetPosition[0] - this.playerPos.x;
      const dz = obj.targetPosition[2] - this.playerPos.z;
      objectiveDistance = Math.round(Math.hypot(dx, dz));
      const worldAngle = THREE.MathUtils.radToDeg(Math.atan2(dx, -dz));
      objectiveAngleDeg = ((worldAngle % 360) + 360) % 360;
    }

    this.callbacks.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      activeTool: this.activeTool,
      flashlightOn: this.flashlightOn,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      compassHeadingDeg,
      objectiveAngleDeg,
      objectiveDistance,
      currentObjective: obj,
      interactionPrompt: this.activeInteract,
      timeOfDayHours: this.timeOfDayHours,
      weather: this.weather,
      fps: this.currentFps,
      pointerLocked: this.pointerLocked,
      score: this.score,
      dronesDisabled: this.dronesDisabled,
      cellsCollected: this.cellsCollected,
      turbineOnline: this.turbineOnline,
      relayOnline: this.relayOnline,
      playerPos: [
        Number(this.playerPos.x.toFixed(1)),
        Number(this.playerPos.y.toFixed(1)),
        Number(this.playerPos.z.toFixed(1)),
      ],
      toastMessage: this.toastMessage,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onWebglContextLost);
    dom.removeEventListener('webglcontextrestored', this.onWebglContextRestored);

    this.audio.dispose();
    this.playerRig.dispose();
    this.npcs.forEach((n) => n.rig.dispose());
    this.world.dispose();
    this.atmosphere.dispose();
    this.textures.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

// Type augmentation for hit tracking on drone
declare module './npcs' {
  interface SentinelDrone {
    userDataHits?: number;
  }
}
