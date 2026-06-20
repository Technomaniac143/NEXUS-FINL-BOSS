import type { RoomNode, Vec3 } from './types';

const SCALE = 0.01;
const FLOOR_Y = 0;
const HALLWAY_Y_2D = 350;

export const FLOOR_PLAN_WIDTH = 11;
export const FLOOR_PLAN_DEPTH = 6.8;

export function getFloorLayout(): RoomNode[] {
  const nodes: RoomNode[] = [];
  const w = 110;
  const h = 110;
  const gapX = 15;
  const gapY = 15;
  const startXLeft = 80;
  const startYTop = 90;
  const startYBottom = 380;
  const startXRight = 480;

  const pushBlock = (ids: string[], baseX: number, baseY: number, cols: number) => {
    ids.forEach((id, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      nodes.push({
        id,
        x: baseX + col * (w + gapX),
        y: baseY + row * (h + gapY),
        w,
        h,
      });
    });
  };

  pushBlock(['400', '401', '402'], startXLeft, startYTop, 3);
  pushBlock(['408', '409', '410'], startXLeft, startYTop + h + gapY, 3);
  pushBlock(['404', '405', '406', '407'], startXRight, startYTop, 4);
  pushBlock(['412', '413', '414', '415'], startXRight, startYTop + h + gapY, 4);
  pushBlock(['424', '425', '426'], startXLeft, startYBottom, 3);
  pushBlock(['432', '433', '434'], startXLeft, startYBottom + h + gapY, 3);
  pushBlock(['428', '429', '430', '431'], startXRight, startYBottom, 4);
  pushBlock(['436', '437', '438', '439'], startXRight, startYBottom + h + gapY, 4);

  return nodes;
}

export function planToWorld(x2d: number, y2d: number): Vec3 {
  const cx = FLOOR_PLAN_WIDTH / 2;
  const cz = FLOOR_PLAN_DEPTH / 2;
  return {
    x: x2d * SCALE - cx,
    y: FLOOR_Y,
    z: y2d * SCALE - cz,
  };
}

export function roomCenter(room: RoomNode): Vec3 {
  return planToWorld(room.x + room.w / 2, room.y + room.h / 2);
}

export function roomDoorPosition(room: RoomNode): Vec3 {
  const isTopRow = room.y < HALLWAY_Y_2D;
  const doorX = room.x + room.w / 2;
  const doorY = isTopRow ? room.y + room.h : room.y;
  return planToWorld(doorX, doorY);
}

export function hallwayZ(): number {
  return planToWorld(550, HALLWAY_Y_2D).z;
}

export function exitPosition(side: 'west' | 'east'): Vec3 {
  return side === 'west'
    ? planToWorld(35, HALLWAY_Y_2D)
    : planToWorld(1065, HALLWAY_Y_2D);
}

export function buildEscapePath(roomId: string, blockedEast: boolean): Vec3[] {
  const layout = getFloorLayout();
  const room = layout.find((r) => r.id === roomId);
  if (!room) return [];

  const center = roomCenter(room);
  const door = roomDoorPosition(room);
  const hallZ = hallwayZ();
  const centerX = center.x;
  const goWest = centerX < 0 || blockedEast;
  const exit = exitPosition(goWest ? 'west' : 'east');

  const hallwayPoint: Vec3 = { x: door.x + (centerX < 0 ? 0.4 : -0.4), y: 0, z: hallZ };

  return [center, door, hallwayPoint, { x: exit.x, y: 0, z: hallZ }, exit];
}
