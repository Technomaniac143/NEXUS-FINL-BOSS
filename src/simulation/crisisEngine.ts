import { getFloorLayout, buildEscapePath, roomCenter } from './floorLayout';
import { pathToSegmentIds } from './segmentGraph';
import type {
  CrisisProfile,
  CrisisScenario,
  CrisisType,
  HazardState,
  HardwareCommand,
  SimGuest,
  TwinSimulationState,
} from './types';
import { GUEST_COLORS, GUEST_NAMES } from './types';

const CRISIS_TYPES: CrisisType[] = ['fire', 'smoke', 'debris'];
const PROFILES: CrisisProfile['variant'][] = [
  'clear_path',
  'smoke_corridor',
  'blocked_east',
  'origin_adjacent',
  'panic',
  'phone_lost',
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickRandomN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

function profileForGuest(roomId: string, originRoom: string, index: number): CrisisProfile {
  const variant = PROFILES[index % PROFILES.length];
  const layout = getFloorLayout();
  const guestRoom = layout.find((r) => r.id === roomId);
  const origin = layout.find((r) => r.id === originRoom);
  if (guestRoom && origin) {
    const dist =
      Math.abs(guestRoom.x - origin.x) + Math.abs(guestRoom.y - origin.y);
    if (dist < 200) return { variant: 'origin_adjacent' };
  }
  if (variant === 'panic') return { variant: 'panic', holdPosition: true };
  if (variant === 'phone_lost') return { variant: 'phone_lost' };
  if (variant === 'blocked_east') return { variant: 'blocked_east' };
  return { variant };
}

export function generateCrisisScenario(): CrisisScenario {
  const layout = getFloorLayout();
  const roomIds = layout.map((r) => r.id);
  const originRoom = pickRandom(roomIds);
  const guestRooms = pickRandomN(
    roomIds.filter((id) => id !== originRoom),
    5
  );
  const crisisType = pickRandom(CRISIS_TYPES);
  const blockedEast = crisisType === 'debris' || Math.random() > 0.6;

  const guests: SimGuest[] = guestRooms.map((roomNumber, i) => {
    const routePositions = buildEscapePath(roomNumber, blockedEast);
    const center = roomCenter(layout.find((r) => r.id === roomNumber)!);
    const profile = profileForGuest(roomNumber, originRoom, i);
    const assignedExit = routePositions[routePositions.length - 1].x < 0 ? 'west' : 'east';

    return {
      id: `guest-${i}`,
      displayName: GUEST_NAMES[i],
      roomNumber,
      floor: 4,
      position: { ...center, y: 0.9 },
      status: 'alerted',
      assignedExit,
      ledColor: GUEST_COLORS[i],
      routeSegmentIds: pathToSegmentIds(routePositions, roomNumber),
      routePositions,
      routeIndex: 0,
      phoneLinked: profile.variant !== 'phone_lost',
      presenceSource: profile.variant === 'phone_lost' ? 'pir' : 'fused',
      presenceConfidence: profile.variant === 'phone_lost' ? 0.55 : 0.92,
      crisisProfile: profile,
      currentSegmentId: `ROOM_${roomNumber}`,
    };
  });

  return {
    originRoom,
    crisisType,
    severity: 'critical',
    guests,
    startedAt: Date.now(),
  };
}

export function initHazardField(originRoom: string, crisisType: CrisisType): Record<string, HazardState> {
  const field: Record<string, HazardState> = {};
  const layout = getFloorLayout();

  layout.forEach((room) => {
    field[`ROOM_${room.id}`] = {
      fire: 0,
      smoke: 0,
      debris: false,
      structuralDamage: 0,
      blocked: false,
    };
    field[`CORR_${room.id}`] = { fire: 0, smoke: 0, debris: false, structuralDamage: 0, blocked: false };
  });

  field['CORR_MAIN_W1'] = { fire: 0, smoke: 0, debris: false, structuralDamage: 0, blocked: false };
  field['CORR_MAIN'] = { fire: 0, smoke: 0, debris: false, structuralDamage: 0, blocked: false };
  field['CORR_MAIN_E1'] = { fire: 0, smoke: 0, debris: false, structuralDamage: 0, blocked: false };

  const origin = `ROOM_${originRoom}`;
  field[origin] = {
    fire: crisisType === 'fire' ? 1 : 0.3,
    smoke: crisisType === 'smoke' ? 0.9 : 0.5,
    debris: crisisType === 'debris',
    structuralDamage: crisisType === 'debris' ? 0.8 : 0,
    blocked: false,
  };

  if (crisisType === 'debris') {
    field['CORR_MAIN_E1'] = {
      fire: 0,
      smoke: 0.4,
      debris: true,
      structuralDamage: 0.9,
      blocked: true,
    };
  }

  return field;
}

export function propagateHazard(
  field: Record<string, HazardState>,
  originRoom: string,
  elapsedSeconds: number
): Record<string, HazardState> {
  const next = { ...field };
  const spreadRate = Math.min(elapsedSeconds / 30, 1);

  Object.keys(next).forEach((segId) => {
    if (segId === `ROOM_${originRoom}`) {
      next[segId] = {
        ...next[segId],
        fire: Math.min(1, next[segId].fire + 0.02),
        smoke: Math.min(1, next[segId].smoke + 0.03),
      };
    } else if (segId.startsWith('ROOM_')) {
      const roomId = segId.replace('ROOM_', '');
      const layout = getFloorLayout();
      const origin = layout.find((r) => r.id === originRoom);
      const room = layout.find((r) => r.id === roomId);
      if (origin && room) {
        const dist = Math.abs(room.x - origin.x) + Math.abs(room.y - origin.y);
        const smokeBleed = Math.max(0, (1 - dist / 600) * spreadRate * 0.7);
        next[segId] = { ...next[segId], smoke: Math.max(next[segId].smoke, smokeBleed) };
      }
    } else if (segId.startsWith('CORR_')) {
      next[segId] = {
        ...next[segId],
        smoke: Math.min(1, next[segId].smoke + spreadRate * 0.015),
      };
    }
  });

  return next;
}

export function buildHardwareCommands(
  guests: SimGuest[],
  hazardField: Record<string, HazardState>
): Record<string, HardwareCommand> {
  const commands: Record<string, HardwareCommand> = {};

  guests.forEach((guest) => {
    if (guest.status === 'evacuated') return;
    const activeSeg = guest.routeSegmentIds[guest.routeIndex];
    const nextSeg = guest.routeSegmentIds[guest.routeIndex + 1];

    [activeSeg, nextSeg].filter(Boolean).forEach((segId, idx) => {
      const hazard = hazardField[segId];
      if (hazard?.blocked) {
        commands[segId] = {
          segmentId: segId,
          ledColor: '#ef4444',
          intensity: 1,
          active: true,
          speakerClip: 'blocked',
        };
      } else {
        commands[segId] = {
          segmentId: segId,
          ledColor: guest.ledColor,
          intensity: idx === 0 ? 1 : 0.35,
          active: true,
          speakerClip: idx === 0 ? 'proceed' : undefined,
        };
      }
    });
  });

  return commands;
}

export function createInitialTwinState(): TwinSimulationState {
  return {
    scenario: null,
    hazardField: {},
    hardwareCommands: {},
    elapsedSeconds: 0,
    blockedEast: false,
    followGuestId: null,
  };
}

export function startScenario(state: TwinSimulationState): TwinSimulationState {
  const scenario = generateCrisisScenario();
  const blockedEast =
    scenario.crisisType === 'debris' ||
    scenario.guests.some((g) => g.crisisProfile.variant === 'blocked_east');
  const hazardField = initHazardField(scenario.originRoom, scenario.crisisType);

  scenario.guests = scenario.guests.map((g) => ({
    ...g,
    status: 'evacuating' as const,
    routePositions: buildEscapePath(g.roomNumber, blockedEast),
  }));

  return {
    ...state,
    scenario,
    hazardField,
    hardwareCommands: buildHardwareCommands(scenario.guests, hazardField),
    elapsedSeconds: 0,
    blockedEast,
    followGuestId: scenario.guests[0]?.id ?? null,
  };
}

export function resetTwinState(): TwinSimulationState {
  return createInitialTwinState();
}
