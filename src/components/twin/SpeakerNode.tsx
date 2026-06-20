import { Text } from '@react-three/drei';
import type { Vec3 } from '../../simulation/types';

interface SpeakerNodeProps {
  id: string;
  position: Vec3;
  active: boolean;
}

const SPEAKER_POSITIONS: { id: string; pos: Vec3 }[] = [
  { id: 'SPK-A', pos: { x: -3.5, y: 2, z: 0 } },
  { id: 'SPK-B', pos: { x: 0, y: 2, z: 0 } },
  { id: 'SPK-C', pos: { x: 3.5, y: 2, z: 0 } },
];

export function SpeakerNodes({ activeSpeakerId }: { activeSpeakerId?: string }) {
  return (
    <>
      {SPEAKER_POSITIONS.map((spk) => (
        <SpeakerNode
          key={spk.id}
          id={spk.id}
          position={spk.pos}
          active={activeSpeakerId === spk.id}
        />
      ))}
    </>
  );
}

function SpeakerNode({ id, position, active }: SpeakerNodeProps) {
  return (
    <group position={[position.x, position.y, position.z]}>
      <mesh castShadow>
        <boxGeometry args={[0.25, 0.35, 0.2]} />
        <meshStandardMaterial
          color={active ? '#fbbf24' : '#1e293b'}
          emissive={active ? '#f59e0b' : '#000000'}
          emissiveIntensity={active ? 1.2 : 0}
        />
      </mesh>
      <Text position={[0, 0.35, 0]} fontSize={0.1} color="#94a3b8" anchorX="center">
        {id}
      </Text>
    </group>
  );
}
