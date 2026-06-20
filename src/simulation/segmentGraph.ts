import { getFloorLayout, hallwayZ, planToWorld, roomCenter, roomDoorPosition } from './floorLayout';
import type { Segment, Vec3 } from './types';

const HALLWAY_Y_2D = 350;

function corridorSegment(id: string, x1: number, x2: number, z: number, neighbors: string[]): Segment {
  const midX = (x1 + x2) / 2;
  return {
    id,
    type: 'corridor',
    position: planToWorld(midX, z * 100 > 10 ? z * 100 : HALLWAY_Y_2D),
    size: { w: Math.abs(x2 - x1) * 0.01, d: 0.7 },
    neighbors,
    speakerId: midX < 500 ? 'SPK-A' : midX > 700 ? 'SPK-C' : 'SPK-B',
    ledIndex: Math.floor(midX / 50),
  };
}

export function buildSegmentGraph(): Segment[] {
  const segments: Segment[] = [];
  const layout = getFloorLayout();
  const hallZ2d = HALLWAY_Y_2D;

  layout.forEach((room) => {
    const center = roomCenter(room);
    const door = roomDoorPosition(room);
    const roomSegId = `ROOM_${room.id}`;
    const doorSegId = `DOOR_${room.id}`;
    const corrSegId = `CORR_${room.id}`;

    segments.push({
      id: roomSegId,
      type: 'room',
      roomId: room.id,
      position: center,
      size: { w: room.w * 0.01, d: room.h * 0.01 },
      neighbors: [doorSegId],
    });

    segments.push({
      id: doorSegId,
      type: 'door',
      roomId: room.id,
      position: door,
      size: { w: 0.3, d: 0.15 },
      neighbors: [roomSegId, corrSegId],
    });

    segments.push({
      id: corrSegId,
      type: 'corridor',
      roomId: room.id,
      position: { x: door.x, y: 0, z: hallwayZ() },
      size: { w: 0.5, d: 0.5 },
      neighbors: [doorSegId, 'CORR_MAIN'],
      speakerId: door.x < 0 ? 'SPK-A' : 'SPK-C',
    });
  });

  segments.push(
    corridorSegment('CORR_MAIN_W1', 80, 390, hallZ2d, ['CORR_MAIN', 'EXIT_W']),
    {
      id: 'CORR_MAIN',
      type: 'junction',
      position: planToWorld(425, hallZ2d),
      size: { w: 0.7, d: 0.7 },
      neighbors: ['CORR_MAIN_W1', 'CORR_MAIN_E1'],
      speakerId: 'SPK-B',
      ledIndex: 20,
    },
    corridorSegment('CORR_MAIN_E1', 460, 1065, hallZ2d, ['CORR_MAIN', 'EXIT_E']),
    {
      id: 'EXIT_W',
      type: 'exit',
      position: planToWorld(35, hallZ2d),
      size: { w: 0.5, d: 0.5 },
      neighbors: ['CORR_MAIN_W1'],
      speakerId: 'SPK-A',
    },
    {
      id: 'EXIT_E',
      type: 'exit',
      position: planToWorld(1065, hallZ2d),
      size: { w: 0.5, d: 0.5 },
      neighbors: ['CORR_MAIN_E1'],
      speakerId: 'SPK-C',
    }
  );

  return segments;
}

export function getSegmentById(id: string): Segment | undefined {
  return buildSegmentGraph().find((s) => s.id === id);
}

export function pathToSegmentIds(positions: Vec3[], roomId: string): string[] {
  const ids: string[] = [`ROOM_${roomId}`, `DOOR_${roomId}`, `CORR_${roomId}`];
  const last = positions[positions.length - 1];
  if (last.x < -2) {
    ids.push('CORR_MAIN_W1', 'EXIT_W');
  } else {
    ids.push('CORR_MAIN_E1', 'EXIT_E');
  }
  return ids;
}

export function getMainCorridorSegments(): Segment[] {
  return buildSegmentGraph().filter(
    (s) => s.id.startsWith('CORR_MAIN') || s.id === 'EXIT_W' || s.id === 'EXIT_E'
  );
}
