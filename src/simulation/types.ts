export type CrisisType = 'fire' | 'smoke' | 'debris' | 'intrusion';
export type GuestStatus = 'checked_in' | 'alerted' | 'evacuating' | 'held' | 'evacuated' | 'missing';
export type PresenceSource = 'ble' | 'pir' | 'fused' | 'unknown';
export type CameraMode = 'command' | 'follow' | 'sensor';
export type ExitSide = 'west' | 'east';

export interface RoomNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Segment {
  id: string;
  type: 'room' | 'door' | 'corridor' | 'junction' | 'stair' | 'exit';
  roomId?: string;
  position: Vec3;
  size: { w: number; d: number };
  neighbors: string[];
  speakerId?: string;
  ledIndex?: number;
}

export interface HazardState {
  fire: number;
  smoke: number;
  debris: boolean;
  structuralDamage: number;
  blocked: boolean;
}

export interface CrisisProfile {
  variant: 'clear_path' | 'smoke_corridor' | 'blocked_east' | 'origin_adjacent' | 'panic' | 'phone_lost';
  holdPosition?: boolean;
}

export interface SimGuest {
  id: string;
  displayName: string;
  roomNumber: string;
  floor: number;
  position: Vec3;
  status: GuestStatus;
  assignedExit: ExitSide;
  ledColor: string;
  routeSegmentIds: string[];
  routePositions: Vec3[];
  routeIndex: number;
  phoneLinked: boolean;
  presenceSource: PresenceSource;
  presenceConfidence: number;
  crisisProfile: CrisisProfile;
  currentSegmentId: string;
}

export interface CrisisScenario {
  originRoom: string;
  crisisType: CrisisType;
  severity: 'high' | 'critical';
  guests: SimGuest[];
  startedAt: number;
}

export interface HardwareCommand {
  segmentId: string;
  ledColor: string;
  intensity: number;
  active: boolean;
  speakerClip?: string;
}

export interface TwinSimulationState {
  scenario: CrisisScenario | null;
  hazardField: Record<string, HazardState>;
  hardwareCommands: Record<string, HardwareCommand>;
  elapsedSeconds: number;
  blockedEast: boolean;
  followGuestId: string | null;
}

export const GUEST_COLORS = ['#3b82f6', '#06b6d4', '#f8fafc', '#f59e0b', '#22c55e'] as const;
export const GUEST_NAMES = ['Alex', 'Blake', 'Casey', 'Dana', 'Evan'] as const;
