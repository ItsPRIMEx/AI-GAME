import React from 'react';
import { Backpack, Flashlight, Heart, Pause, ShieldAlert, Zap } from 'lucide-react';
import { HudSnapshot, InventoryItem } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  inventory: InventoryItem[];
  showFps: boolean;
  onPause: () => void;
  onOpenInventory: () => void;
}

function formatTime(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function shortestAngleDiff(a: number, b: number): number {
  let d = ((b - a + 540) % 360) - 180;
  return d;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  inventory,
  showFps,
  onPause,
  onOpenInventory,
}) => {
  const medkits = inventory.find((i) => i.id === 'medkit')?.quantity ?? 0;

  const cardinalPoints: Array<{ label: string; deg: number }> = [
    { label: 'N', deg: 0 },
    { label: 'NE', deg: 45 },
    { label: 'E', deg: 90 },
    { label: 'SE', deg: 135 },
    { label: 'S', deg: 180 },
    { label: 'SW', deg: 225 },
    { label: 'W', deg: 270 },
    { label: 'NW', deg: 315 },
  ];

  const objOffsetDeg =
    hud.objectiveAngleDeg !== null
      ? shortestAngleDiff(hud.compassHeadingDeg, hud.objectiveAngleDeg)
      : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5">
      {/* Top Row: Objective (Left), Compass (Center), Quick Actions (Right) */}
      <div className="flex items-start justify-between gap-4">
        {/* Active Mission Objective */}
        <div className="hud-surface max-w-xs rounded-lg px-4 py-3">
          {hud.currentObjective && (
            <div>
              <div className="flex items-center gap-2 text-xs text-amber-400">
                <span>Act {hud.currentObjective.act}</span>
                <span aria-hidden="true">·</span>
                <span>{hud.currentObjective.completed ? 'Complete' : 'Active Objective'}</span>
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-100">
                {hud.currentObjective.title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {hud.currentObjective.description}
              </p>
              {hud.objectiveDistance !== null && (
                <div className="font-mono-tabular mt-2 text-xs text-sky-300">
                  {hud.currentObjective.targetLabel} · {hud.objectiveDistance}m
                </div>
              )}
            </div>
          )}
        </div>

        {/* Minimal Compass Bar */}
        <div className="hud-surface relative hidden h-10 w-80 overflow-hidden rounded-lg sm:flex items-center justify-center">
          <div className="absolute top-0 h-1.5 w-0.5 bg-amber-400" />
          <div className="relative h-full w-full">
            {cardinalPoints.map((pt) => {
              const diff = shortestAngleDiff(hud.compassHeadingDeg, pt.deg);
              if (Math.abs(diff) > 85) return null;
              const leftPct = 50 + (diff / 85) * 46;
              return (
                <span
                  key={pt.label}
                  style={{ left: `${leftPct}%` }}
                  className={`font-mono-tabular absolute top-2.5 -translate-x-1/2 text-xs ${
                    pt.label === 'N' ? 'font-semibold text-amber-400' : 'text-slate-300'
                  }`}
                >
                  {pt.label}
                </span>
              );
            })}
            {objOffsetDeg !== null && Math.abs(objOffsetDeg) <= 85 && (
              <div
                style={{ left: `${50 + (objOffsetDeg / 85) * 46}%` }}
                className="absolute bottom-1 -translate-x-1/2 text-[10px] font-semibold text-sky-400"
              >
                ◆
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Compact Controls & Optional FPS */}
        <div className="pointer-events-auto flex items-center gap-2">
          {showFps && (
            <div className="hud-surface font-mono-tabular rounded-lg px-3 py-2 text-xs text-emerald-300">
              {hud.fps} FPS
            </div>
          )}
          <button
            type="button"
            onClick={onOpenInventory}
            className="hud-surface flex h-10 items-center gap-2 rounded-lg px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800/90 whitespace-nowrap shrink-0"
          >
            <Backpack className="h-3.5 w-3.5 text-amber-400" />
            <span>Pack (Tab)</span>
          </button>
          <button
            type="button"
            onClick={onPause}
            className="hud-surface flex h-10 items-center gap-2 rounded-lg px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800/90 whitespace-nowrap shrink-0"
          >
            <Pause className="h-3.5 w-3.5 text-slate-300" />
            <span>Menu (Esc)</span>
          </button>
        </div>
      </div>

      {/* Subtle Center Crosshair & Contextual Toast / Interact Prompt */}
      <div className="flex flex-col items-center justify-center gap-3">
        {hud.toastMessage && (
          <div className="hud-surface-elevated rounded-lg px-4 py-2 text-xs font-medium text-sky-200">
            {hud.toastMessage}
          </div>
        )}
      </div>

      {/* Bottom Row: Vitals (Left), Interact Prompt (Center), Equipment (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Vitals & Environment Readout */}
        <div className="hud-surface w-64 rounded-lg px-4 py-3">
          <div className="space-y-2">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Heart className="h-3.5 w-3.5 text-rose-400" />
                  Health
                </span>
                <span className="font-mono-tabular">{hud.health}/{hud.maxHealth}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-rose-500 transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, hud.health / hud.maxHealth)})` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Stamina</span>
                <span className="font-mono-tabular">{hud.stamina}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, hud.stamina / hud.maxStamina)})` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-sky-400" />
                  Arc Charge
                </span>
                <span className="font-mono-tabular">{hud.energy}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-sky-400 transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, hud.energy / hud.maxEnergy)})` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-xs text-slate-400">
            <span className="font-mono-tabular">{formatTime(hud.timeOfDayHours)}</span>
            <span className="capitalize">{hud.weather}</span>
            <span>{hud.isCrouching ? 'Crouch' : hud.isSprinting ? 'Sprint' : 'Normal'}</span>
          </div>
        </div>

        {/* Center Interact Prompt + Camera Hint */}
        <div className="flex flex-col items-center gap-2">
          {hud.interactionPrompt && (
            <div className="hud-surface-elevated flex items-center gap-3 rounded-lg px-4 py-2.5">
              <span className="font-mono-tabular rounded border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
                E
              </span>
              <div>
                <div className="text-sm font-medium text-slate-100">
                  {hud.interactionPrompt.label}
                </div>
                {hud.interactionPrompt.sublabel && (
                  <div className="text-xs text-slate-400">{hud.interactionPrompt.sublabel}</div>
                )}
              </div>
            </div>
          )}

          <div className="hud-surface rounded-md px-3 py-1.5 text-[11px] text-slate-300">
            WASD Move · Shift Sprint · Space Jump · C Crouch ·{' '}
            {hud.pointerLocked ? 'Mouse Look · LMB Arc Pulse' : 'Click Viewport Look · RMB Drag Orbit · LMB/F Pulse'}
          </div>
        </div>

        {/* Equipment & Score */}
        <div className="hud-surface flex items-center gap-3 rounded-lg px-4 py-3">
          <div
            className={`rounded-md border px-2.5 py-1.5 text-xs ${
              hud.activeTool === 'lance'
                ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                : 'border-white/10 text-slate-300'
            }`}
          >
            <div className="font-mono-tabular text-[10px] text-slate-400">[1] LMB / F</div>
            <div className="mt-0.5 flex items-center gap-1 font-medium">
              <ShieldAlert className="h-3.5 w-3.5 text-sky-400" />
              Arc Pulse
            </div>
          </div>

          <div
            className={`rounded-md border px-2.5 py-1.5 text-xs ${
              hud.flashlightOn
                ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                : 'border-white/10 text-slate-300'
            }`}
          >
            <div className="font-mono-tabular text-[10px] text-slate-400">[2] / L</div>
            <div className="mt-0.5 flex items-center gap-1 font-medium">
              <Flashlight className="h-3.5 w-3.5 text-amber-400" />
              Light {hud.flashlightOn ? 'On' : 'Off'}
            </div>
          </div>

          <div className="rounded-md border border-white/10 px-2.5 py-1.5 text-xs text-slate-200">
            <div className="font-mono-tabular text-[10px] text-slate-400">[Q] Medkit</div>
            <div className="font-mono-tabular mt-0.5 font-semibold text-rose-300">
              {medkits} Left
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
