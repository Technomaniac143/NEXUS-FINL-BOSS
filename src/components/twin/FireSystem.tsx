import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Points } from 'three';
import * as THREE from 'three';
import { getFloorLayout, planToWorld } from '../../simulation/floorLayout';

interface FireSystemProps {
  originRoom: string | null;
  intensity: number;
}

export function FireSystem({ originRoom, intensity }: FireSystemProps) {
  const pointsRef = useRef<Points>(null);
  const layout = getFloorLayout();
  const origin = layout.find((r) => r.id === originRoom);
  const pos = origin ? planToWorld(origin.x + origin.w / 2, origin.y + origin.h / 2) : null;

  const particles = useMemo(() => {
    const count = 120;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.8;
      positions[i * 3 + 1] = Math.random() * 2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
    }
    return positions;
  }, [originRoom]);

  useFrame(({ clock }) => {
    if (!pointsRef.current || !pos || intensity < 0.1) return;
    const arr = pointsRef.current.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3 + 1] = ((clock.elapsedTime * 1.5 + i * 0.1) % 2.5);
      arr[i * 3] += Math.sin(clock.elapsedTime * 3 + i) * 0.002;
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  if (!pos || intensity < 0.05) return null;

  return (
    <group position={[pos.x, 0, pos.z]}>
      <pointLight
        color="#ff6b35"
        intensity={intensity * 8}
        distance={6}
        decay={2}
      />
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particles, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.12}
          color="#f97316"
          transparent
          opacity={intensity * 0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
      <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.6 + intensity * 0.4, 32]} />
        <meshBasicMaterial
          color="#ef4444"
          transparent
          opacity={intensity * 0.35}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
