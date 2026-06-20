import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { FloorScene } from './twin/FloorScene';
import { TwinControls } from './TwinControls';
import {
  buildHardwareCommands,
  propagateHazard,
  resetTwinState,
  startScenario,
} from '../simulation/crisisEngine';
import { tickPresence } from '../simulation/presenceEngine';
import type { CameraMode, TwinSimulationState } from '../simulation/types';
import { clearAllCrises, triggerCrisis, updateUnitStatus, addLog } from '../services/firebaseService';
import type { CrisisEvent } from '../services/firebaseService';

interface HardwareTwinProps {
  activeCrisis?: CrisisEvent;
  onClose?: () => void;
}

export function HardwareTwin({ activeCrisis }: HardwareTwinProps) {
  const [state, setState] = useState<TwinSimulationState>(resetTwinState);
  const [cameraMode, setCameraMode] = useState<CameraMode>('command');
  const lastTick = useRef<number>(0);
  const animRef = useRef<number>(0);

  const isRunning = !!state.scenario;

  const simulationLoop = useCallback(
    (timestamp: number) => {
      if (!lastTick.current) lastTick.current = timestamp;
      const delta = (timestamp - lastTick.current) / 1000;
      lastTick.current = timestamp;

      setState((prev) => {
        if (!prev.scenario) return prev;

        const elapsedSeconds = prev.elapsedSeconds + delta;
        const hazardField = propagateHazard(
          prev.hazardField,
          prev.scenario.originRoom,
          elapsedSeconds
        );

        const guests = tickPresence(prev.scenario.guests, delta);
        const scenario = { ...prev.scenario, guests };
        const hardwareCommands = buildHardwareCommands(guests, hazardField);

        return {
          ...prev,
          scenario,
          hazardField,
          hardwareCommands,
          elapsedSeconds,
        };
      });

      animRef.current = requestAnimationFrame(simulationLoop);
    },
    []
  );

  useEffect(() => {
    if (isRunning) {
      lastTick.current = 0;
      animRef.current = requestAnimationFrame(simulationLoop);
    }
    return () => cancelAnimationFrame(animRef.current);
  }, [isRunning, simulationLoop]);

  const handleStartCrisis = async () => {
    const next = startScenario(resetTwinState());
    setState(next);
    setCameraMode('command');

    if (next.scenario) {
      try {
        await clearAllCrises();
        await triggerCrisis({
          crisisType: next.scenario.crisisType === 'debris' ? 'fire' : next.scenario.crisisType,
          floor: 4,
          roomNumber: next.scenario.originRoom,
          severity: next.scenario.severity,
          description: 'Digital Twin hardware simulation — sensor triggered.',
        });
        await updateUnitStatus('ALPHA-01', { status: 'active', sectorId: 'Floor 4' });
        await addLog({
          event: `TWIN SIM: ${next.scenario.crisisType.toUpperCase()} at Room ${next.scenario.originRoom}`,
          source: `Floor 4 Sensor Array`,
          status: 'warning',
          category: 'hardware',
        });
      } catch (err) {
        console.error('Firebase sync failed (twin continues locally):', err);
      }
    }
  };

  const handleReset = async () => {
    cancelAnimationFrame(animRef.current);
    setState(resetTwinState());
    setCameraMode('command');
    try {
      await clearAllCrises();
    } catch {
      /* local reset still works */
    }
  };

  return (
    <div className="flex flex-1 flex-col xl:flex-row w-full h-[calc(100vh-8rem)] min-h-[500px] bg-[#0f172a] overflow-hidden rounded-[2rem] border border-slate-700">
      <div className="flex-[3] relative min-h-[400px]">
        <Canvas shadows dpr={[1, 2]} className="w-full h-full">
          <FloorScene state={state} cameraMode={cameraMode} />
        </Canvas>

        <div className="absolute top-4 left-4 flex items-center gap-2 px-4 py-2 bg-slate-900/90 text-white rounded-full border border-slate-700">
          <div
            className={`w-2 h-2 rounded-full ${isRunning ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`}
          />
          <span className="text-[10px] font-black uppercase tracking-[0.2em]">
            {isRunning ? 'Crisis Active' : 'Nominal — Floor 4'}
          </span>
        </div>

        {activeCrisis && (
          <div className="absolute top-4 right-4 px-4 py-2 bg-red-900/80 text-red-100 rounded-xl border border-red-700 text-[10px] font-bold uppercase tracking-widest">
            Firebase: {activeCrisis.crisisType} @ {activeCrisis.roomNumber}
          </div>
        )}

        <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-2 pointer-events-none">
          {['Sensors → Edge ESP32', 'BLE Phone Anchor', 'LED Pathway', 'Speaker Zones', 'Firebase Sync'].map(
            (label) => (
              <span
                key={label}
                className="px-3 py-1 bg-slate-900/80 text-slate-300 rounded-full text-[8px] font-black uppercase tracking-widest border border-slate-700"
              >
                {label}
              </span>
            )
          )}
        </div>
      </div>

      <TwinControls
        state={state}
        cameraMode={cameraMode}
        isRunning={isRunning}
        onStartCrisis={handleStartCrisis}
        onReset={handleReset}
        onSetCameraMode={setCameraMode}
        onFollowGuest={(id) => {
          setState((s) => ({ ...s, followGuestId: id }));
          setCameraMode('follow');
        }}
      />
    </div>
  );
}
