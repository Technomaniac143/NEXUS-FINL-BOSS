import React from 'react';
import { AlertTriangle, Eye, Navigation, Radio, Users, Zap, RotateCcw, Volume2 } from 'lucide-react';
import { cn } from '../lib/utils';
import type { CameraMode, TwinSimulationState } from '../simulation/types';

interface TwinControlsProps {
  state: TwinSimulationState;
  cameraMode: CameraMode;
  isRunning: boolean;
  onStartCrisis: () => void;
  onReset: () => void;
  onSetCameraMode: (mode: CameraMode) => void;
  onFollowGuest: (guestId: string) => void;
}

export function TwinControls({
  state,
  cameraMode,
  isRunning,
  onStartCrisis,
  onReset,
  onSetCameraMode,
  onFollowGuest,
}: TwinControlsProps) {
  const scenario = state.scenario;
  const evacuated = scenario?.guests.filter((g) => g.status === 'evacuated').length ?? 0;

  return (
    <div className="flex flex-col h-full bg-white border-l border-slate-200 w-full max-w-[420px] shrink-0">
      <div className="p-6 border-b border-slate-100 bg-slate-900 text-white">
        <h1 className="text-xl font-headline font-black italic uppercase tracking-tighter">
          Digital Twin
        </h1>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
          Hardware Mesh • Floor 4
        </p>
      </div>

      <div className="p-6 space-y-6 flex-1 overflow-y-auto custom-scrollbar">
        <div className="bg-slate-50 p-5 rounded-3xl border border-slate-200 space-y-4">
          <h3 className="font-headline font-black text-sm uppercase tracking-tight text-slate-900">
            Crisis Control
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Randomize 5 guests across Floor 4. Sensors trigger hazard spread; LEDs and speakers
            guide each person segment-by-segment.
          </p>
          <div className="flex gap-2">
            <button
              onClick={onStartCrisis}
              disabled={isRunning}
              className={cn(
                'flex-1 py-4 rounded-2xl font-headline font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all',
                isRunning
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-[#c00000] text-white hover:bg-red-700 active:scale-95 shadow-lg shadow-red-500/20'
              )}
            >
              <AlertTriangle className="w-4 h-4" />
              {isRunning ? 'Simulation Active' : 'Initialize Crisis'}
            </button>
            <button
              onClick={onReset}
              className="px-4 py-4 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-all"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {scenario && (
          <>
            <div className="bg-red-50 border border-red-100 p-5 rounded-3xl space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-red-600">
                  Active Threat
                </span>
              </div>
              <h3 className="font-headline font-black text-2xl uppercase italic text-red-900">
                {scenario.crisisType}
              </h3>
              <div className="flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-widest text-red-700">
                <span className="bg-red-200/50 px-2 py-1 rounded">Room {scenario.originRoom}</span>
                <span className="bg-red-200/50 px-2 py-1 rounded">{scenario.severity}</span>
                <span className="bg-red-200/50 px-2 py-1 rounded">T+{Math.floor(state.elapsedSeconds)}s</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { v: evacuated, l: 'Evacuated', c: 'text-emerald-600' },
                { v: scenario.guests.length - evacuated, l: 'In Building', c: 'text-amber-600' },
                { v: scenario.guests.length, l: 'Total Guests', c: 'text-slate-600' },
              ].map((s) => (
                <div key={s.l} className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <p className={cn('text-2xl font-headline font-black italic', s.c)}>{s.v}</p>
                  <p className="text-[8px] font-black uppercase tracking-widest text-slate-400">{s.l}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 px-1">
                Camera Mode
              </span>
              <div className="flex gap-2">
                {([
                  { mode: 'command' as CameraMode, icon: Eye, label: 'Command' },
                  { mode: 'follow' as CameraMode, icon: Navigation, label: 'Follow' },
                  { mode: 'sensor' as CameraMode, icon: Radio, label: 'Sensors' },
                ]).map(({ mode, icon: Icon, label }) => (
                  <button
                    key={mode}
                    onClick={() => onSetCameraMode(mode)}
                    className={cn(
                      'flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest flex flex-col items-center gap-1 border transition-all',
                      cameraMode === mode
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 px-1 flex items-center gap-2">
                <Users className="w-3 h-3" /> Guest Tracking (BLE + PIR)
              </span>
              <div className="space-y-2">
                {scenario.guests.map((guest) => (
                  <button
                    key={guest.id}
                    onClick={() => onFollowGuest(guest.id)}
                    className={cn(
                      'w-full p-4 rounded-2xl border flex items-center gap-3 text-left transition-all',
                      state.followGuestId === guest.id
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-100 hover:border-slate-300'
                    )}
                  >
                    <div
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: guest.ledColor, boxShadow: `0 0 8px ${guest.ledColor}` }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-sm text-slate-900">{guest.displayName}</p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">
                        Room {guest.roomNumber} → {guest.assignedExit.toUpperCase()} • {guest.currentSegmentId}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'text-[8px] font-black uppercase px-2 py-1 rounded-full',
                        guest.status === 'evacuated'
                          ? 'bg-emerald-100 text-emerald-700'
                          : guest.status === 'held'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-blue-100 text-blue-700'
                      )}
                    >
                      {guest.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl space-y-2">
              <div className="flex items-center gap-2 text-emerald-700">
                <Volume2 className="w-4 h-4" />
                <span className="text-[10px] font-black uppercase tracking-widest">Hardware Layer</span>
              </div>
              <p className="text-[10px] font-medium text-emerald-800 leading-relaxed">
                Pathway LEDs pulse per guest color. Speakers at SPK-A/B/C announce segment transitions.
                Phones advertise BLE beacons — building reads presence, guest never opens the app.
              </p>
              <div className="flex items-center gap-2 text-[9px] font-bold text-emerald-600 uppercase">
                <Zap className="w-3 h-3" />
                {Object.keys(state.hardwareCommands).length} active LED segments
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
