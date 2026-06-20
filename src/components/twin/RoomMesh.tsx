import { useRef } from 'react';
import { Text } from '@react-three/drei';
import type { Mesh } from 'three';
import type { RoomNode } from '../../simulation/types';
import { planToWorld } from '../../simulation/floorLayout';

interface RoomMeshProps {
  room: RoomNode;
  isOrigin: boolean;
  smokeLevel: number;
  fireLevel: number;
}

export function RoomMesh({ room, isOrigin, smokeLevel, fireLevel }: RoomMeshProps) {
  const meshRef = useRef<Mesh>(null);
  const pos = planToWorld(room.x + room.w / 2, room.y + room.h / 2);
  const w = room.w * 0.01;
  const d = room.h * 0.01;
  const wallH = 2.2;

  const baseColor = isOrigin ? '#fecaca' : smokeLevel > 0.4 ? '#94a3b8' : '#f1f5f9';
  const emissive = isOrigin && fireLevel > 0.3 ? '#ef4444' : '#000000';

  return (
    <group position={[pos.x, 0, pos.z]}>
      <mesh ref={meshRef} position={[0, wallH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, wallH, d]} />
        <meshStandardMaterial
          color={baseColor}
          emissive={emissive}
          emissiveIntensity={isOrigin ? fireLevel * 2 : 0}
          transparent={smokeLevel > 0.3}
          opacity={1 - smokeLevel * 0.35}
        />
      </mesh>
      <Text
        position={[0, wallH + 0.15, 0]}
        fontSize={0.18}
        color={isOrigin ? '#b91c1c' : '#334155'}
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {room.id}
      </Text>
    </group>
  );
}
