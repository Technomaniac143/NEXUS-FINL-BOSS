import type { HardwareCommand } from '../../simulation/types';
import type { Segment } from '../../simulation/types';

interface CorridorSegmentMeshProps {
  segment: Segment;
  command?: HardwareCommand;
  blocked?: boolean;
}

export function CorridorSegmentMesh({ segment, command, blocked }: CorridorSegmentMeshProps) {
  const active = command?.active ?? false;
  const color = blocked ? '#ef4444' : command?.ledColor ?? '#1e293b';
  const intensity = blocked ? 1 : (command?.intensity ?? 0.1);

  return (
    <group position={[segment.position.x, 0.05, segment.position.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[segment.size.w, segment.size.d]} />
        <meshStandardMaterial
          color={active ? color : '#334155'}
          emissive={active ? color : '#0f172a'}
          emissiveIntensity={active ? intensity * 1.5 : 0.05}
          transparent
          opacity={active ? 0.95 : 0.4}
        />
      </mesh>
      {blocked && (
        <mesh position={[0, 0.4, 0]}>
          <boxGeometry args={[segment.size.w * 0.8, 0.5, segment.size.d * 0.6]} />
          <meshStandardMaterial color="#78716c" roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}
