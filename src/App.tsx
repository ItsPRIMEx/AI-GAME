import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  CustomizeModal,
  DialogueOverlay,
  EndScreen,
  InventoryModal,
  PauseMenu,
  SettingsModal,
  TitleMenu,
} from './components/Menus';
import { GameEngine } from './game/engine';
import {
  CharacterCustomization,
  DialogueChoice,
  DialogueState,
  GamePhase,
  GraphicsSettings,
  HudSnapshot,
  InventoryItem,
  TimePreset,
  WeatherMode,
} from './game/types';

const SETTINGS_KEY = 'ashenvale_pc_settings_v1';

const DEFAULT_SETTINGS: GraphicsSettings = {
  quality: 'high',
  resolutionScale: 1.0,
  fov: 72,
  mouseSensitivity: 1.0,
  invertY: false,
  displayMode: 'windowed',
  showFps: true,
  masterVolume: 0.75,
  musicVolume: 0.55,
  sfxVolume: 0.85,
};

const DEFAULT_CUSTOMIZATION: CharacterCustomization = {
  coatColor: '#3b4f3a',
  coatName: 'Alpine Olive',
  hairColor: '#231a15',
  skinTone: '#e3bea4',
  packStyle: 'expedition',
};

function loadInitialSettings(): GraphicsSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // ignore storage failures
  }
  return DEFAULT_SETTINGS;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [settings, setSettings] = useState<GraphicsSettings>(loadInitialSettings);
  const [customization, setCustomization] = useState<CharacterCustomization>(DEFAULT_CUSTOMIZATION);
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [timePreset, setTimePreset] = useState<TimePreset>('cycle');
  const [showSettings, setShowSettings] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [dialogue, setDialogue] = useState<DialogueState | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [hasSave, setHasSave] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>({
    health: 100,
    maxHealth: 100,
    stamina: 100,
    maxStamina: 100,
    energy: 100,
    maxEnergy: 100,
    activeTool: 'lance',
    flashlightOn: false,
    isCrouching: false,
    isSprinting: false,
    compassHeadingDeg: 0,
    objectiveAngleDeg: null,
    objectiveDistance: null,
    currentObjective: null,
    interactionPrompt: null,
    timeOfDayHours: 9.5,
    weather: 'clear',
    fps: 60,
    pointerLocked: false,
    score: 0,
    dronesDisabled: 0,
    cellsCollected: 0,
    turbineOnline: false,
    relayOnline: false,
    playerPos: [0, 0, 0],
    toastMessage: null,
  });

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, settings, customization, {
      onHudUpdate: setHud,
      onPhaseChange: (nextPhase) => {
        setPhase(nextPhase);
        setHasSave(engine.hasSaveData());
      },
      onDialogueChange: setDialogue,
      onInventoryChange: setInventory,
      onContextLost: setContextLost,
    });

    engineRef.current = engine;
    setHasSave(engine.hasSaveData());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSettingsChange = (next: GraphicsSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    engineRef.current?.applySettings(next);

    // Trigger Fullscreen / Electron window mode when changed
    if (next.displayMode !== settings.displayMode) {
      const electronApi = (window as unknown as {
        ashenvaleDesktop?: { setDisplayMode: (mode: string) => void };
      }).ashenvaleDesktop;
      if (electronApi) {
        electronApi.setDisplayMode(next.displayMode);
      } else if (next.displayMode === 'fullscreen' && !document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (next.displayMode !== 'fullscreen' && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  };

  const handleCustomizeChange = (next: CharacterCustomization) => {
    setCustomization(next);
    engineRef.current?.applyCustomization(next);
  };

  const handleWeatherChange = (w: WeatherMode) => {
    setWeather(w);
    engineRef.current?.setWeather(w);
  };

  const handleTimeChange = (tp: TimePreset) => {
    setTimePreset(tp);
    engineRef.current?.setTimePreset(tp);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090c10]">
      {/* Dedicated WebGL Mount Container (never re-rendered by HUD state) */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c10]/95 p-6 text-center">
          <div className="hud-surface-elevated max-w-md rounded-xl p-6">
            <h2 className="font-display text-xl font-bold text-slate-100">Graphics Context Interrupted</h2>
            <p className="mt-2 text-sm text-slate-300">
              Your GPU driver temporarily reset the WebGL viewport. Restoring scene resources automatically.
            </p>
          </div>
        </div>
      )}

      {phase === 'title' && !showSettings && !showCustomize && (
        <TitleMenu
          hasSave={hasSave}
          onNewGame={() => engineRef.current?.startNewGame()}
          onContinue={() => engineRef.current?.loadGame()}
          onOpenCustomize={() => setShowCustomize(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {phase === 'playing' && (
        <GameHud
          hud={hud}
          inventory={inventory}
          showFps={settings.showFps}
          onPause={() => engineRef.current?.setPhase('paused')}
          onOpenInventory={() => engineRef.current?.setPhase('inventory')}
        />
      )}

      {phase === 'dialogue' && dialogue && (
        <DialogueOverlay
          dialogue={dialogue}
          onSelectChoice={(ch: DialogueChoice) => engineRef.current?.selectDialogueChoice(ch)}
        />
      )}

      {phase === 'inventory' && (
        <InventoryModal
          items={inventory}
          score={hud.score}
          cellsCollected={hud.cellsCollected}
          dronesDisabled={hud.dronesDisabled}
          onUseMedkit={() => engineRef.current?.useMedkit()}
          onClose={() => engineRef.current?.setPhase('playing')}
        />
      )}

      {phase === 'paused' && !showSettings && !showCustomize && (
        <PauseMenu
          hasSave={hasSave}
          onResume={() => engineRef.current?.setPhase('playing')}
          onSave={() => {
            engineRef.current?.saveGame(false);
            setHasSave(true);
          }}
          onLoad={() => engineRef.current?.loadGame()}
          onOpenCustomize={() => setShowCustomize(true)}
          onOpenSettings={() => setShowSettings(true)}
          onReturnTitle={() => engineRef.current?.setPhase('title')}
        />
      )}

      {(phase === 'gameover' || phase === 'victory') && (
        <EndScreen
          phase={phase}
          score={hud.score}
          hasSave={hasSave}
          onContinueSave={() => engineRef.current?.loadGame()}
          onRestart={() => engineRef.current?.startNewGame()}
          onContinueFreeRoam={() => engineRef.current?.setPhase('playing')}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          weather={weather}
          timePreset={timePreset}
          onChangeSettings={handleSettingsChange}
          onChangeWeather={handleWeatherChange}
          onChangeTime={handleTimeChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showCustomize && (
        <CustomizeModal
          customization={customization}
          onChange={handleCustomizeChange}
          onClose={() => setShowCustomize(false)}
        />
      )}
    </div>
  );
}
