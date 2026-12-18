import React, { useState } from 'react';
import {
  Backpack,
  Compass,
  Play,
  RotateCcw,
  Save,
  Settings,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import {
  CharacterCustomization,
  DialogueChoice,
  DialogueState,
  DisplayMode,
  GamePhase,
  GraphicsSettings,
  InventoryItem,
  QualityPreset,
  TimePreset,
  WeatherMode,
} from '../game/types';

interface TitleMenuProps {
  hasSave: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenCustomize: () => void;
  onOpenSettings: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  hasSave,
  onNewGame,
  onContinue,
  onOpenCustomize,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-start bg-gradient-to-r from-black/75 via-black/40 to-transparent px-10 md:px-20">
      <div className="max-w-lg">
        <div className="text-xs font-medium tracking-widest text-amber-400">
          Alpine Valley Expedition
        </div>
        <h1 className="font-display mt-2 text-4xl font-bold tracking-wide text-slate-50 md:text-5xl">
          Ashenvale: Outpost Seven
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-300">
          Following a geomagnetic surge, Outpost Seven’s hydro-turbine and relay network have fallen
          dark. Explore the valley, coordinate with stranded researchers, outmaneuver rogue
          sentinel drones, and restore the northern ridge signal.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:max-w-xs">
          <button
            type="button"
            onClick={onNewGame}
            className="flex h-11 items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
          >
            <Play className="h-4 w-4" />
            <span>Start New Expedition</span>
          </button>

          {hasSave && (
            <button
              type="button"
              onClick={onContinue}
              className="hud-surface-elevated flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <Compass className="h-4 w-4 text-sky-400" />
              <span>Continue Checkpoint</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCustomize}
            className="hud-surface flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800/90 whitespace-nowrap"
          >
            <User className="h-4 w-4 text-amber-400" />
            <span>Customize Ranger</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="hud-surface flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800/90 whitespace-nowrap"
          >
            <Settings className="h-4 w-4 text-slate-300" />
            <span>PC Graphics & Controls</span>
          </button>
        </div>

        <div className="mt-8 border-t border-white/10 pt-4 text-xs text-slate-400">
          Keyboard & Mouse · WASD Move · Shift Sprint · Space Jump · C Crouch · E Interact · LMB / F Arc Pulse
        </div>
      </div>
    </div>
  );
};

interface PauseMenuProps {
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  hasSave: boolean;
  onOpenCustomize: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  onResume,
  onSave,
  onLoad,
  hasSave,
  onOpenCustomize,
  onOpenSettings,
  onReturnTitle,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
    <div className="hud-surface-elevated w-full max-w-sm rounded-xl p-6">
      <h2 className="font-display text-2xl font-bold text-slate-100">Expedition Paused</h2>
      <p className="mt-1 text-xs text-slate-400">Outpost Seven Field Command</p>

      <div className="mt-6 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="h-10 rounded-lg bg-amber-500 px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
        >
          Resume Game
        </button>
        <button
          type="button"
          onClick={onSave}
          className="hud-surface flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-slate-100 hover:bg-slate-800"
        >
          <Save className="h-4 w-4 text-emerald-400" />
          <span>Save Checkpoint</span>
        </button>
        {hasSave && (
          <button
            type="button"
            onClick={onLoad}
            className="hud-surface h-10 rounded-lg px-4 text-sm font-medium text-slate-100 hover:bg-slate-800"
          >
            Load Last Checkpoint
          </button>
        )}
        <button
          type="button"
          onClick={onOpenCustomize}
          className="hud-surface h-10 rounded-lg px-4 text-sm font-medium text-slate-100 hover:bg-slate-800"
        >
          Customize Ranger
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="hud-surface flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-slate-100 hover:bg-slate-800"
        >
          <SlidersHorizontal className="h-4 w-4 text-sky-400" />
          <span>Graphics, Audio & Weather</span>
        </button>
        <button
          type="button"
          onClick={onReturnTitle}
          className="mt-2 h-10 rounded-lg border border-white/10 px-4 text-sm font-medium text-slate-300 hover:bg-white/5"
        >
          Return to Title Screen
        </button>
      </div>
    </div>
  </div>
);

interface DialogueOverlayProps {
  dialogue: DialogueState;
  onSelectChoice: (choice: DialogueChoice) => void;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({ dialogue, onSelectChoice }) => (
  <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center p-6">
    <div className="hud-surface-elevated w-full max-w-3xl rounded-xl p-6">
      <div className="flex items-center gap-2 text-xs text-amber-400">
        <span className="font-semibold text-slate-100">{dialogue.npcName}</span>
        <span aria-hidden="true">·</span>
        <span>{dialogue.npcRole}</span>
      </div>
      <p className="mt-3 text-base leading-relaxed text-slate-100">{dialogue.node.text}</p>
      <div className="mt-5 flex flex-wrap gap-2.5">
        {dialogue.node.choices.map((ch, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectChoice(ch)}
            className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-sm font-medium text-amber-200 transition-colors hover:bg-amber-500/25"
          >
            {ch.label}
          </button>
        ))}
      </div>
    </div>
  </div>
);

interface InventoryModalProps {
  items: InventoryItem[];
  score: number;
  cellsCollected: number;
  dronesDisabled: number;
  onUseMedkit: () => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  items,
  score,
  cellsCollected,
  dronesDisabled,
  onUseMedkit,
  onClose,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
    <div className="hud-surface-elevated w-full max-w-2xl rounded-xl p-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <Backpack className="h-5 w-5 text-amber-400" />
          <h2 className="font-display text-xl font-bold text-slate-100">Field Pack & Expedition Log</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <div className="hud-surface rounded-lg p-3">
          <div className="text-xs text-slate-400">Power Cells</div>
          <div className="font-mono-tabular mt-1 text-lg font-semibold text-sky-300">{cellsCollected} / 3</div>
        </div>
        <div className="hud-surface rounded-lg p-3">
          <div className="text-xs text-slate-400">Drones Disabled</div>
          <div className="font-mono-tabular mt-1 text-lg font-semibold text-amber-300">{dronesDisabled} / 3</div>
        </div>
        <div className="hud-surface rounded-lg p-3">
          <div className="text-xs text-slate-400">Expedition Score</div>
          <div className="font-mono-tabular mt-1 text-lg font-semibold text-emerald-300">{score}</div>
        </div>
      </div>

      <div className="mt-5 space-y-2.5 max-h-72 overflow-y-auto pr-1">
        {items.map((item) => (
          <div
            key={item.id}
            className="hud-surface flex items-center justify-between rounded-lg px-4 py-3"
          >
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                <span>{item.name}</span>
                <span className="font-mono-tabular text-xs text-amber-400">×{item.quantity}</span>
              </div>
              <div className="mt-0.5 text-xs text-slate-400">{item.description}</div>
            </div>
            {item.id === 'medkit' && item.quantity > 0 && (
              <button
                type="button"
                onClick={onUseMedkit}
                className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/30"
              >
                Use Now
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  </div>
);

interface SettingsModalProps {
  settings: GraphicsSettings;
  weather: WeatherMode;
  timePreset: TimePreset;
  onChangeSettings: (next: GraphicsSettings) => void;
  onChangeWeather: (w: WeatherMode) => void;
  onChangeTime: (t: TimePreset) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  weather,
  timePreset,
  onChangeSettings,
  onChangeWeather,
  onChangeTime,
  onClose,
}) => {
  const [tab, setTab] = useState<'graphics' | 'controls' | 'world'>('graphics');

  const update = <K extends keyof GraphicsSettings>(k: K, v: GraphicsSettings[K]) => {
    onChangeSettings({ ...settings, [k]: v });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="hud-surface-elevated w-full max-w-xl rounded-xl p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-xl font-bold text-slate-100">PC Settings & Environment</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex gap-1 rounded-lg bg-black/40 p-1">
          {(['graphics', 'controls', 'world'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                tab === t ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {t === 'world' ? 'Time & Weather' : t === 'controls' ? 'Audio & Controls' : 'PC Graphics'}
            </button>
          ))}
        </div>

        {tab === 'graphics' && (
          <div className="mt-5 space-y-4 text-sm">
            <div>
              <label className="text-xs text-slate-300">Quality Preset</label>
              <div className="mt-1.5 grid grid-cols-4 gap-2">
                {(['low', 'medium', 'high', 'ultra'] as QualityPreset[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => update('quality', q)}
                    className={`rounded-lg border py-2 text-xs font-semibold uppercase ${
                      settings.quality === q
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300">Display Mode</label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['windowed', 'borderless', 'fullscreen'] as DisplayMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => update('displayMode', m)}
                    className={`rounded-lg border py-2 text-xs font-medium capitalize ${
                      settings.displayMode === m
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Resolution Scale</span>
                <span className="font-mono-tabular">{Math.round(settings.resolutionScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.0}
                step={0.05}
                value={settings.resolutionScale}
                onChange={(e) => update('resolutionScale', Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Field of View (FOV)</span>
                <span className="font-mono-tabular">{settings.fov}°</span>
              </div>
              <input
                type="range"
                min={60}
                max={95}
                step={1}
                value={settings.fov}
                onChange={(e) => update('fov', Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-400"
              />
            </div>

            <label className="flex items-center justify-between text-xs text-slate-200">
              <span>Show FPS Counter</span>
              <input
                type="checkbox"
                checked={settings.showFps}
                onChange={(e) => update('showFps', e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
          </div>
        )}

        {tab === 'controls' && (
          <div className="mt-5 space-y-4 text-sm">
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Mouse Sensitivity</span>
                <span className="font-mono-tabular">{settings.mouseSensitivity.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.0}
                step={0.1}
                value={settings.mouseSensitivity}
                onChange={(e) => update('mouseSensitivity', Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-400"
              />
            </div>

            <label className="flex items-center justify-between text-xs text-slate-200">
              <span>Invert Camera Y-Axis</span>
              <input
                type="checkbox"
                checked={settings.invertY}
                onChange={(e) => update('invertY', e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
            </label>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Master Volume</span>
                <span className="font-mono-tabular">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => update('masterVolume', Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Ambient Music</span>
                <span className="font-mono-tabular">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update('musicVolume', Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Effects & Spatial Audio</span>
                <span className="font-mono-tabular">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update('sfxVolume', Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-400"
              />
            </div>
          </div>
        )}

        {tab === 'world' && (
          <div className="mt-5 space-y-5 text-sm">
            <div>
              <label className="text-xs text-slate-300">Weather Condition</label>
              <div className="mt-1.5 grid grid-cols-4 gap-2">
                {(['clear', 'mist', 'rain', 'snow'] as WeatherMode[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onChangeWeather(w)}
                    className={`rounded-lg border py-2 text-xs font-medium capitalize ${
                      weather === w
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300">Time of Day</label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['cycle', 'dawn', 'noon', 'golden', 'dusk', 'night'] as TimePreset[]).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => onChangeTime(tp)}
                    className={`rounded-lg border py-2 text-xs font-medium capitalize ${
                      timePreset === tp
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {tp === 'cycle' ? 'Live Cycle' : tp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface CustomizeModalProps {
  customization: CharacterCustomization;
  onChange: (c: CharacterCustomization) => void;
  onClose: () => void;
}

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  customization,
  onChange,
  onClose,
}) => {
  const coats = [
    { name: 'Alpine Olive', color: '#3b4f3a' },
    { name: 'Charcoal Slate', color: '#2b323c' },
    { name: 'Rust Expedition', color: '#8f4428' },
    { name: 'Cobalt Ranger', color: '#28476b' },
  ];
  const hairs = ['#231a15', '#523826', '#9e7442', '#b8bec7'];
  const skins = ['#e3bea4', '#cfa082', '#a87859', '#6e4934'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="hud-surface-elevated w-full max-w-md rounded-xl p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-xl font-bold text-slate-100">Customize Ranger</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <div className="text-xs text-slate-300">Expedition Coat ({customization.coatName})</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {coats.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => onChange({ ...customization, coatColor: c.color, coatName: c.name })}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    customization.coatColor === c.color
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-white/10 text-slate-300'
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-sm" style={{ backgroundColor: c.color }} />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-300">Hair & Skin Tone</div>
            <div className="mt-2 flex items-center gap-3">
              {hairs.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => onChange({ ...customization, hairColor: h })}
                  className={`h-7 w-7 rounded-full border-2 ${
                    customization.hairColor === h ? 'border-amber-400' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: h }}
                  aria-label="Select hair color"
                />
              ))}
              <span className="mx-1 h-5 w-px bg-white/15" />
              {skins.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChange({ ...customization, skinTone: s })}
                  className={`h-7 w-7 rounded-full border-2 ${
                    customization.skinTone === s ? 'border-sky-400' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: s }}
                  aria-label="Select skin tone"
                />
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-300">Backpack Configuration</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['expedition', 'recon'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChange({ ...customization, packStyle: p })}
                  className={`rounded-lg border py-2 text-xs font-medium capitalize ${
                    customization.packStyle === p
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-white/10 text-slate-300'
                  }`}
                >
                  {p === 'expedition' ? 'Heavy + Bedroll' : 'Light Recon Pack'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface EndScreenProps {
  phase: Extract<GamePhase, 'gameover' | 'victory'>;
  score: number;
  hasSave: boolean;
  onContinueSave: () => void;
  onRestart: () => void;
  onContinueFreeRoam: () => void;
}

export const EndScreen: React.FC<EndScreenProps> = ({
  phase,
  score,
  hasSave,
  onContinueSave,
  onRestart,
  onContinueFreeRoam,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
    <div className="hud-surface-elevated w-full max-w-md rounded-xl p-7 text-center">
      <h2 className="font-display text-3xl font-bold text-slate-50">
        {phase === 'victory' ? 'Outpost Seven Restored' : 'Suit Critical — Downed'}
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-300">
        {phase === 'victory'
          ? 'The Hydro-Turbine, Northern Monolith, and Watchtower Relay are synchronized. Telemetry across the Ashenvale pass is fully operational.'
          : 'Sentinel plasma fire overwhelmed your suit shielding. Recover from your last field checkpoint or begin a fresh expedition.'}
      </p>
      <div className="hud-surface mt-5 rounded-lg py-3">
        <div className="text-xs text-slate-400">Final Expedition Score</div>
        <div className="font-mono-tabular mt-1 text-2xl font-bold text-amber-400">{score}</div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5">
        {phase === 'victory' && (
          <button
            type="button"
            onClick={onContinueFreeRoam}
            className="h-10 rounded-lg bg-sky-500 px-4 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            Continue Exploring Valley
          </button>
        )}
        {phase === 'gameover' && hasSave && (
          <button
            type="button"
            onClick={onContinueSave}
            className="h-10 rounded-lg bg-amber-500 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            Load Last Checkpoint
          </button>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="hud-surface flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-slate-100 hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Restart Expedition</span>
        </button>
      </div>
    </div>
  </div>
);
