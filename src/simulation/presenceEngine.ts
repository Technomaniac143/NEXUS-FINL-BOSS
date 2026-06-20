import type { SimGuest, Vec3 } from './types';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

export function advanceGuestAlongRoute(guest: SimGuest, deltaSeconds: number): SimGuest {
  if (guest.status === 'evacuated' || guest.status === 'held') return guest;
  if (guest.crisisProfile.holdPosition) {
    return { ...guest, status: 'held' };
  }

  const positions = guest.routePositions;
  if (positions.length < 2) return guest;

  const speed = guest.crisisProfile.variant === 'smoke_corridor' ? 0.8 : 1.4;
  const totalSegments = positions.length - 1;
  const progressPerSecond = speed / totalSegments;
  const newProgress = Math.min(
    guest.routeIndex + progressPerSecond * deltaSeconds,
    totalSegments
  );

  const segIndex = Math.floor(newProgress);
  const segT = newProgress - segIndex;

  if (segIndex >= totalSegments) {
    const exit = positions[positions.length - 1];
    return {
      ...guest,
      position: { ...exit, y: 0.9 },
      status: 'evacuated',
      routeIndex: totalSegments,
      currentSegmentId: guest.assignedExit === 'west' ? 'EXIT_W' : 'EXIT_E',
      presenceConfidence: 0.98,
    };
  }

  const from = positions[segIndex];
  const to = positions[segIndex + 1];
  const position = lerpVec3(
    { ...from, y: 0.9 },
    { ...to, y: 0.9 },
    segT
  );

  const segmentId = guest.routeSegmentIds[Math.min(segIndex + 1, guest.routeSegmentIds.length - 1)];

  return {
    ...guest,
    position,
    routeIndex: newProgress,
    currentSegmentId: segmentId,
    status: 'evacuating',
    presenceSource: guest.phoneLinked ? 'fused' : 'pir',
    presenceConfidence: guest.phoneLinked
      ? 0.88 + Math.sin(Date.now() / 500) * 0.05
      : 0.5 + Math.sin(Date.now() / 700) * 0.1,
  };
}

export function tickPresence(guests: SimGuest[], deltaSeconds: number): SimGuest[] {
  return guests.map((g) => advanceGuestAlongRoute(g, deltaSeconds));
}

export function simulateBleRssi(confidence: number): number {
  return -40 - (1 - confidence) * 50;
}
