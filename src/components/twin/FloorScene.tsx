import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Grid, Line } from '@react-three/drei';
import * as THREE from 'three';
import { getFloorLayout, hallwayZ, planToWorld, FLOOR_PLAN_WIDTH, FLOOR_PLAN_DEPTH } from '../../simulation/floorLayout';
import { buildSegmentGraph, getMainCorridorSegments } from '../../simulation/segmentGraph';
import type { CameraMode, TwinSimulationState } from '../../simulation/types';
import { RoomMesh } from './RoomMesh';
import { CorridorSegmentMesh } from './CorridorSegment';
import { GuestAvatar } from './GuestAvatar';
import { FireSystem } from './FireSystem';
import { SmokeSystem, FloorSmokeFog } from './SmokeSystem';
import { SpeakerNodes } from './SpeakerNode';
import { SensorBeacon } from './SensorBeacon';

interface FloorSceneProps {
  state: TwinSimulationState;
  cameraMode: CameraMode;
}

function FollowCamera({ target, enabled }: { target: { x: number; y: number; z: number } | null; enabled: boolean }) {
  const { camera } = useThree();
  const vec = useRef(new THREE.Vector3());

  useFrame(() => {
    if (!enabled || !target) return;
    vec.current.set(target.x + 2, target.y + 4, target.z + 5);
    camera.position.lerp(vec.current, 0.05);
    camera.lookAt(target.x, target.y + 0.5, target.z);
  });

  return null;
}

function RoutePathLine({ positions, color }: { positions: { x: number; y: number; z: number }[]; color: string }) {
  const points = useMemo(
    () => positions.map((p) => [p.x, 0.15, p.z] as [number, number, number]),
    [positions]
  );

  if (points.length < 2) return null;

  return <Line points={points} color={color} lineWidth={2} transparent opacity={0.7} />;
}

export function FloorScene({ state, cameraMode }: FloorSceneProps) {
  const layout = getFloorLayout();
  const corridorSegments = getMainCorridorSegments();
  const allSegments = buildSegmentGraph();
  const scenario = state.scenario;
  const originRoom = scenario?.originRoom ?? null;

  const fireIntensity = originRoom
    ? state.hazardField[`ROOM_${originRoom}`]?.fire ?? 0
    : 0;

  const avgSmoke = useMemo(() => {
    const vals = Object.values(state.hazardField).map((h) => h.smoke);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  }, [state.hazardField]);

  const followTarget = useMemo(() => {
    if (!state.followGuestId || !scenario) return null;
    const g = scenario.guests.find((x) => x.id === state.followGuestId);
    return g ? g.position : null;
  }, [state.followGuestId, scenario]);

  const activeSpeaker = useMemo(() => {
    const cmds = Object.values(state.hardwareCommands);
    const active = cmds.find((c) => c.speakerClip);
    if (!active) return undefined;
    const seg = allSegments.find((s) => s.id === active.segmentId);
    return seg?.speakerId;
  }, [state.hardwareCommands, allSegments]);

  const hallPos = planToWorld(550, 350);

  return (
    <>
      <color attach="background" args={['#0f172a']} />
      <FloorSmokeFog avgSmoke={avgSmoke} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 12, 5]} intensity={1.2} castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-4, 6, -2]} intensity={0.4} color="#3b82f6" />

      <PerspectiveCamera makeDefault position={[0, 14, 12]} fov={45} />
      <OrbitControls
        enabled={cameraMode !== 'follow'}
        enablePan
        maxPolarAngle={Math.PI / 2.2}
        minDistance={4}
        maxDistance={30}
        target={[0, 0, 0]}
      />
      <FollowCamera target={followTarget} enabled={cameraMode === 'follow'} />

      {/* Floor slab */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[FLOOR_PLAN_WIDTH + 1, FLOOR_PLAN_DEPTH + 1]} />
        <meshStandardMaterial color="#1e293b" roughness={0.8} />
      </mesh>

      <Grid
        args={[FLOOR_PLAN_WIDTH, FLOOR_PLAN_DEPTH]}
        cellSize={0.5}
        cellThickness={0.5}
        cellColor="#334155"
        sectionSize={2}
        sectionThickness={1}
        sectionColor="#475569"
        fadeDistance={20}
        position={[0, 0.01, 0]}
      />

      {/* Main hallway floor strip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[hallPos.x, 0.02, hallPos.z]}>
        <planeGeometry args={[FLOOR_PLAN_WIDTH, 0.7]} />
        <meshStandardMaterial color="#334155" emissive="#1e293b" emissiveIntensity={0.2} />
      </mesh>

      {/* Vertical connector corridor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[planToWorld(425, 250).x, 0.02, 0]}>
        <planeGeometry args={[0.7, FLOOR_PLAN_DEPTH * 0.85]} />
        <meshStandardMaterial color="#334155" />
      </mesh>

      {/* Rooms */}
      {layout.map((room) => {
        const hazard = state.hazardField[`ROOM_${room.id}`];
        return (
          <RoomMesh
            key={room.id}
            room={room}
            isOrigin={room.id === originRoom}
            smokeLevel={hazard?.smoke ?? 0}
            fireLevel={hazard?.fire ?? 0}
          />
        );
      })}

      {/* Corridor LED segments */}
      {corridorSegments.map((seg) => (
        <CorridorSegmentMesh
          key={seg.id}
          segment={seg}
          command={state.hardwareCommands[seg.id]}
          blocked={state.hazardField[seg.id]?.blocked ?? false}
        />
      ))}

      {/* Per-room corridor LED nodes */}
      {allSegments
        .filter((s) => s.id.startsWith('CORR_') && s.id !== 'CORR_MAIN' && !s.id.startsWith('CORR_MAIN'))
        .map((seg) => (
          <CorridorSegmentMesh
            key={seg.id}
            segment={seg}
            command={state.hardwareCommands[seg.id]}
          />
        ))}

      <FireSystem originRoom={originRoom} intensity={fireIntensity} />
      <SmokeSystem hazardField={state.hazardField} originRoom={originRoom} />

      {/* Guest routes */}
      {scenario?.guests.map((guest) => (
        <RoutePathLine key={`route-${guest.id}`} positions={guest.routePositions} color={guest.ledColor} />
      ))}

      {/* Guests */}
      {scenario?.guests.map((guest) => (
        <GuestAvatar
          key={guest.id}
          guest={guest}
          isFollowed={state.followGuestId === guest.id}
        />
      ))}

      <SpeakerNodes activeSpeakerId={activeSpeaker} />

      {/* Origin smoke sensor */}
      {originRoom && (() => {
        const room = layout.find((r) => r.id === originRoom)!;
        const p = planToWorld(room.x + room.w / 2, room.y + room.h / 2);
        const hazard = state.hazardField[`ROOM_${originRoom}`];
        return (
          <SensorBeacon
            id={`SMOKE-${originRoom}`}
            position={{ x: p.x, y: p.y, z: p.z }}
            type="smoke"
            active={!!scenario}
            value={hazard?.smoke}
          />
        );
      })()}

      {/* BLE beacons at room doors */}
      {scenario?.guests.map((guest) => {
        const room = layout.find((r) => r.id === guest.roomNumber);
        if (!room) return null;
        const p = planToWorld(room.x + room.w / 2, room.y + room.h);
        return (
          <SensorBeacon
            key={`ble-${guest.id}`}
            id={`BLE-${guest.roomNumber}`}
            position={{ x: p.x, y: 0, z: p.z }}
            type="ble"
            active={guest.phoneLinked}
          />
        );
      })}

      {/* Exit markers */}
      <group position={[planToWorld(35, 350).x, 0.5, hallwayZ()]}>
        <mesh>
          <boxGeometry args={[0.4, 1, 0.15]} />
          <meshStandardMaterial color="#064e3b" emissive="#10b981" emissiveIntensity={0.5} />
        </mesh>
      </group>
      <group position={[planToWorld(1065, 350).x, 0.5, hallwayZ()]}>
        <mesh>
          <boxGeometry args={[0.4, 1, 0.15]} />
          <meshStandardMaterial color="#064e3b" emissive="#10b981" emissiveIntensity={0.5} />
        </mesh>
      </group>
    </>
  );
}
