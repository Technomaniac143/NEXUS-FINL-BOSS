import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { Text } from '@react-three/drei';
import type { Vec3 } from '../../simulation/types';

interface SensorBeaconProps {
  id: string;
  position: Vec3;
  type: 'smoke' | 'pir' | 'ble';
  active: boolean;
  value?: number;
}

export function SensorBeacon({ id, position, type, active, value }: SensorBeaconProps) {
  const ref = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    if (ref.current && active) {
      ref.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 4) * 0.15);
    }
  });

  const color =
    type === 'smoke' ? '#ef4444' : type === 'pir' ? '#22c55e' : '#3b82f6';

  return (
    <group position={[position.x, 1.8, position.z]}>
      <mesh ref={ref}>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshStandardMaterial
          color={active ? color : '#475569'}
          emissive={active ? color : '#1e293b'}
          emissiveIntensity={active ? 1.5 : 0.1}
        />
      </mesh>
      {active && value !== undefined && (
        <Text position={[0, 0.2, 0]} fontSize={0.07} color={color} anchorX="center">
          {(value * 100).toFixed(0)}%
        </Text>
      )}
    </group>
  );
}
