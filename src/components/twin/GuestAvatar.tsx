import { useRef } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import type { SimGuest } from '../../simulation/types';

interface GuestAvatarProps {
  guest: SimGuest;
  isFollowed: boolean;
}

export function GuestAvatar({ guest, isFollowed }: GuestAvatarProps) {
  const ringRef = useRef<Mesh>(null);
  const haloRef = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = clock.elapsedTime * 0.5;
    }
    if (haloRef.current && guest.phoneLinked) {
      const scale = 0.8 + guest.presenceConfidence * 0.5 + Math.sin(clock.elapsedTime * 2) * 0.05;
      haloRef.current.scale.setScalar(scale);
    }
  });

  const statusColor =
    guest.status === 'evacuated'
      ? '#22c55e'
      : guest.status === 'held'
        ? '#f59e0b'
        : guest.ledColor;

  return (
    <group position={[guest.position.x, guest.position.y, guest.position.z]}>
      {guest.phoneLinked && (
        <mesh ref={haloRef} position={[0, 0.5, 0]}>
          <sphereGeometry args={[0.45, 16, 16]} />
          <meshStandardMaterial
            color={guest.ledColor}
            transparent
            opacity={0.12}
            emissive={guest.ledColor}
            emissiveIntensity={0.3}
          />
        </mesh>
      )}

      <mesh castShadow position={[0, 0.55, 0]}>
        <capsuleGeometry args={[0.18, 0.5, 4, 12]} />
        <meshStandardMaterial
          color={statusColor}
          emissive={statusColor}
          emissiveIntensity={isFollowed ? 0.4 : 0.15}
        />
      </mesh>

      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.28, 0.35, 32]} />
        <meshBasicMaterial
          color={statusColor}
          transparent
          opacity={guest.status === 'evacuated' ? 0.3 : 0.8}
        />
      </mesh>

      <Text
        position={[0, 1.35, 0]}
        fontSize={0.14}
        color="#f8fafc"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="#0f172a"
      >
        {guest.displayName}
      </Text>

      {isFollowed && (
        <mesh position={[0, 1.6, 0]}>
          <coneGeometry args={[0.08, 0.2, 4]} />
          <meshBasicMaterial color="#fbbf24" />
        </mesh>
      )}
    </group>
  );
}
