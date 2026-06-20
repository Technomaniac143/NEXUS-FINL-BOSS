import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import type { InstancedMesh } from 'three';
import * as THREE from 'three';
import { getFloorLayout, planToWorld } from '../../simulation/floorLayout';
import type { HazardState } from '../../simulation/types';

interface SmokeSystemProps {
  hazardField: Record<string, HazardState>;
  originRoom: string | null;
}

export function SmokeSystem({ hazardField, originRoom }: SmokeSystemProps) {
  const instRef = useRef<InstancedMesh>(null);
  const layout = getFloorLayout();
  const origin = layout.find((r) => r.id === originRoom);

  const smokePlumes = useMemo(() => {
    const plumes: { pos: THREE.Vector3; level: number }[] = [];
    layout.forEach((room) => {
      const key = `ROOM_${room.id}`;
      const hazard = hazardField[key];
      if (hazard && hazard.smoke > 0.15) {
        const p = planToWorld(room.x + room.w / 2, room.y + room.h / 2);
        plumes.push({
          pos: new THREE.Vector3(p.x, 1.2, p.z),
          level: hazard.smoke,
        });
      }
    });
    return plumes;
  }, [hazardField, layout]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    if (!instRef.current) return;
    smokePlumes.forEach((plume, i) => {
      const scale = 0.4 + plume.level * 0.8 + Math.sin(clock.elapsedTime + i) * 0.05;
      dummy.position.copy(plume.pos);
      dummy.position.y += Math.sin(clock.elapsedTime * 0.5 + i) * 0.1;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      instRef.current!.setMatrixAt(i, dummy.matrix);
    });
    instRef.current.instanceMatrix.needsUpdate = true;
  });

  if (smokePlumes.length === 0) return null;

  return (
    <instancedMesh ref={instRef} args={[undefined, undefined, smokePlumes.length]}>
      <sphereGeometry args={[0.5, 8, 8]} />
      <meshStandardMaterial
        color="#64748b"
        transparent
        opacity={0.25}
        emissive="#475569"
        emissiveIntensity={0.2}
      />
    </instancedMesh>
  );
}

interface FloorSmokeFogProps {
  avgSmoke: number;
}

export function FloorSmokeFog({ avgSmoke }: FloorSmokeFogProps) {
  if (avgSmoke < 0.2) return null;
  return (
    <fog attach="fog" args={['#94a3b8', 8, 25 - avgSmoke * 8]} />
  );
}
