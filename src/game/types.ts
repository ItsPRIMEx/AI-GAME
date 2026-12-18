export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';
export type DisplayMode = 'windowed' | 'borderless' | 'fullscreen';
export type WeatherMode = 'clear' | 'mist' | 'rain' | 'snow';
export type TimePreset = 'dawn' | 'noon' | 'golden' | 'dusk' | 'night' | 'cycle';
export type GamePhase = 'title' | 'playing' | 'paused' | 'dialogue' | 'inventory' | 'gameover' | 'victory';
export type ActiveTool = 'lance' | 'flashlight';

export interface GraphicsSettings {
  quality: QualityPreset;
  resolutionScale: number; // 0.5 to 1.0
  fov: number; // 60 to 95
  mouseSensitivity: number; // 0.3 to 2.0
  invertY: boolean;
  displayMode: DisplayMode;
  showFps: boolean;
  masterVolume: number; // 0 to 1
  musicVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
}

export interface CharacterCustomization {
  coatColor: string;
  coatName: string;
  hairColor: string;
  skinTone: string;
  packStyle: 'expedition' | 'recon';
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'quest' | 'consumable' | 'relic';
  description: string;
  quantity: number;
}

export interface MissionObjective {
  id: string;
  act: number;
  title: string;
  description: string;
  targetLabel: string;
  targetPosition: [number, number, number];
  completed: boolean;
}

export interface DialogueChoice {
  label: string;
  nextNodeId?: string;
  action?: 'accept_act1' | 'complete_turbine' | 'accept_act2' | 'activate_shrine' | 'activate_tower' | 'heal' | 'close';
}

export interface DialogueNode {
  id: string;
  speaker: string;
  role: string;
  text: string;
  choices: DialogueChoice[];
}

export interface DialogueState {
  npcId: string;
  npcName: string;
  npcRole: string;
  node: DialogueNode;
}

export interface InteractionPrompt {
  id: string;
  label: string;
  sublabel?: string;
  type: 'npc' | 'item' | 'crate' | 'terminal' | 'shrine';
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  energy: number;
  maxEnergy: number;
  activeTool: ActiveTool;
  flashlightOn: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  compassHeadingDeg: number;
  objectiveAngleDeg: number | null;
  objectiveDistance: number | null;
  currentObjective: MissionObjective | null;
  interactionPrompt: InteractionPrompt | null;
  timeOfDayHours: number;
  weather: WeatherMode;
  fps: number;
  pointerLocked: boolean;
  score: number;
  dronesDisabled: number;
  cellsCollected: number;
  turbineOnline: boolean;
  relayOnline: boolean;
  playerPos: [number, number, number];
  toastMessage: string | null;
}

export interface SaveSlotData {
  version: number;
  savedAt: string;
  playerPos: [number, number, number];
  playerYaw: number;
  health: number;
  energy: number;
  score: number;
  missionStage: number;
  cellsCollected: number;
  dronesDisabled: number;
  turbineOnline: boolean;
  shrineAligned: boolean;
  relayOnline: boolean;
  collectedIds: string[];
  openedCrateIds: string[];
  disabledDroneIds: string[];
  inventory: InventoryItem[];
  timeOfDayHours: number;
  weather: WeatherMode;
  customization: CharacterCustomization;
}
