export type Vec2 = { x: number; y: number };

export type PathSample = {
  x: number;
  y: number;
  s: number;
  tx: number;
  ty: number;
};

export type RoadLayout = {
  width: number;
  viewportHeight: number;
  rtl: boolean;
  mobile: boolean;
  start: Vec2;
  heroBottom: number;
  sectionYs: number[];
  pageBottom: number;
  contentLeft?: number;
  contentRight?: number;
};

export const ROAD_RESAMPLE_STEP = 3;
export const SPRING_STIFFNESS = 0.024;
export const SPRING_DAMPING = 0.8;
export const SCROLL_REST_FRACTION = 0.58;
export const RAIL_INNER = 0.93;
export const RAIL_OUTER = 0.965;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function detectRtl(
  dir = typeof document === "undefined" ? "ltr" : document.documentElement.dir,
  computedDirection?: string,
): boolean {
  if (dir === "rtl") return true;
  if (computedDirection === "rtl") return true;
  return false;
}

export function mirrorX(x: number, width: number): number {
  return width - x;
}

export function mirrorPoint(point: Vec2, width: number): Vec2 {
  return { x: mirrorX(point.x, width), y: point.y };
}

export function railX(
  width: number,
  rtl: boolean,
  t: number,
  bounds?: { contentLeft?: number; contentRight?: number; halfRoad?: number },
): number {
  const frac = RAIL_INNER + (RAIL_OUTER - RAIL_INNER) * clamp(t, 0, 1);
  let x = rtl ? mirrorX(width * frac, width) : width * frac;
  const halfRoad = bounds?.halfRoad ?? 8;
  const pad = halfRoad + 6;
  if (rtl && bounds?.contentLeft != null) {
    x = Math.min(x, bounds.contentLeft - pad);
  }
  if (!rtl && bounds?.contentRight != null) {
    x = Math.max(x, bounds.contentRight + pad);
  }
  return clamp(x, pad, width - pad);
}

export function catmullRom1d(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

export function catmullRomPoint(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  return {
    x: catmullRom1d(p0.x, p1.x, p2.x, p3.x, t),
    y: catmullRom1d(p0.y, p1.y, p2.y, p3.y, t),
  };
}

export function interpolateCatmullRom(points: Vec2[], segmentsPerSpan = 20): Vec2[] {
  if (points.length === 0) return [];
  if (points.length === 1) return [{ ...points[0] }];

  const out: Vec2[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let step = 0; step < segmentsPerSpan; step++) {
      out.push(catmullRomPoint(p0, p1, p2, p3, step / segmentsPerSpan));
    }
  }
  const last = points[points.length - 1];
  out.push({ x: last.x, y: last.y });
  return out;
}

export function resampleByArcLength(points: Vec2[], step = ROAD_RESAMPLE_STEP): PathSample[] {
  if (points.length === 0) return [];

  const samples: PathSample[] = [
    { x: points[0].x, y: points[0].y, s: 0, tx: 0, ty: 1 },
  ];
  let traveled = 0;
  let leftover = 0;
  let prev = points[0];

  for (let i = 1; i < points.length; i++) {
    const next = points[i];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) continue;

    let along = step - leftover;
    while (along <= dist) {
      traveled += step;
      samples.push({
        x: prev.x + (dx * along) / dist,
        y: prev.y + (dy * along) / dist,
        s: traveled,
        tx: dx / dist,
        ty: dy / dist,
      });
      along += step;
    }
    leftover = dist - (along - step);
    prev = next;
  }

  const last = points[points.length - 1];
  const tail = samples[samples.length - 1];
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > 0.4) {
    const extra = Math.hypot(last.x - tail.x, last.y - tail.y);
    samples.push({
      x: last.x,
      y: last.y,
      s: tail.s + extra,
      tx: tail.tx,
      ty: tail.ty,
    });
  }

  for (let i = 0; i < samples.length; i++) {
    const prevSample = samples[Math.max(0, i - 1)];
    const nextSample = samples[Math.min(samples.length - 1, i + 1)];
    const dx = nextSample.x - prevSample.x;
    const dy = nextSample.y - prevSample.y;
    const len = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / len;
    samples[i].ty = dy / len;
  }

  return samples;
}

export function buildSmoothPath(points: Vec2[], step = ROAD_RESAMPLE_STEP): PathSample[] {
  return resampleByArcLength(interpolateCatmullRom(points), step);
}

export function sampleAtArcLength(samples: PathSample[], arcLength: number): PathSample {
  if (samples.length === 0) {
    return { x: 0, y: 0, s: 0, tx: 0, ty: 1 };
  }
  const total = samples[samples.length - 1].s;
  const s = clamp(arcLength, 0, total);
  if (samples.length === 1 || s <= 0) return samples[0];

  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s < s) lo = mid + 1;
    else hi = mid;
  }
  const next = samples[lo];
  const prev = samples[Math.max(0, lo - 1)];
  const span = next.s - prev.s || 1;
  const t = clamp((s - prev.s) / span, 0, 1);
  const tx = prev.tx + (next.tx - prev.tx) * t;
  const ty = prev.ty + (next.ty - prev.ty) * t;
  const len = Math.hypot(tx, ty) || 1;
  return {
    x: prev.x + (next.x - prev.x) * t,
    y: prev.y + (next.y - prev.y) * t,
    s,
    tx: tx / len,
    ty: ty / len,
  };
}

export function springStep(
  current: number,
  velocity: number,
  target: number,
  reducedMotion = false,
  stiffness = SPRING_STIFFNESS,
  damping = SPRING_DAMPING,
): { current: number; velocity: number } {
  if (reducedMotion) return { current: target, velocity: 0 };
  const nextVelocity = (velocity + (target - current) * stiffness) * damping;
  return { current: current + nextVelocity, velocity: nextVelocity };
}

export function nudgeSpringStep(
  offset: number,
  velocity: number,
  stiffness = 0.18,
  damping = 0.94,
): { offset: number; velocity: number } {
  const nextVelocity = (velocity - offset * stiffness) * damping;
  return { offset: offset + nextVelocity, velocity: nextVelocity };
}

export function shortestAngleDelta(from: number, to: number): number {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function lerpAngle(from: number, to: number, t: number): number {
  return from + shortestAngleDelta(from, to) * t;
}

export function headingFromTangent(tx: number, ty: number, reverse: boolean): number {
  const heading = Math.atan2(ty, tx);
  return reverse ? heading + Math.PI : heading;
}

export function scrollTargetViewportY(
  scrollY: number,
  viewportHeight: number,
  documentHeight: number,
  restFraction = SCROLL_REST_FRACTION,
): number {
  const maxScroll = Math.max(0, documentHeight - viewportHeight);
  const rampDistance = Math.max(1, viewportHeight * (1 - restFraction));
  const ramp = clamp((scrollY - (maxScroll - rampDistance)) / rampDistance, 0, 1);
  return viewportHeight * (restFraction + (1 - restFraction) * ramp);
}

export function initialMinTravel(mobile: boolean): number {
  return mobile ? 180 : 380;
}

export function targetArcLength(
  samples: PathSample[],
  scrollY: number,
  viewportHeight: number,
  documentHeight: number,
  minTravel: number,
): number {
  if (samples.length === 0) return 0;
  const targetDocY = scrollY + scrollTargetViewportY(scrollY, viewportHeight, documentHeight);
  let index = 0;
  while (
    index < samples.length - 1 &&
    (samples[index + 1].y < targetDocY || samples[index + 1].s < minTravel)
  ) {
    index += 1;
  }
  return samples[index].s;
}

export function buildRoadWaypoints(layout: RoadLayout): Vec2[] {
  const { width, rtl, mobile, start, heroBottom, sectionYs, pageBottom } = layout;
  const bounds = {
    contentLeft: layout.contentLeft,
    contentRight: layout.contentRight,
    halfRoad: mobile ? 11 : 13,
  };
  const rail = (t: number) => railX(width, rtl, t, bounds);
  const outward = rtl ? -1 : 1;
  const flourish = mobile ? 180 : 380;
  const exitY = start.y + (mobile ? 10 : 14);
  const railJoinX = rail(0.7);
  const outwardStep = (distance: number) => {
    const next = start.x + outward * distance;
    if (rtl) return Math.max(railJoinX, Math.min(start.x - 8, next));
    return Math.min(railJoinX, Math.max(start.x + 8, next));
  };
  const points: Vec2[] = [{ x: start.x, y: start.y }];

  // Leave strictly outward from the pin so Catmull-Rom cannot bow back over the headline.
  points.push({
    x: outwardStep(mobile ? 16 : 28),
    y: start.y,
  });
  points.push({
    x: outwardStep(mobile ? 26 : 52),
    y: start.y + 2,
  });
  points.push({
    x: railJoinX,
    y: exitY,
  });
  points.push({
    x: rail(0.92),
    y: exitY + flourish * 0.22,
  });
  points.push({
    x: rail(0.28),
    y: exitY + flourish * 0.48,
  });
  points.push({
    x: rail(0.86),
    y: exitY + flourish * 0.74,
  });
  points.push({
    x: rail(0.42),
    y: Math.max(heroBottom + 18, exitY + flourish),
  });

  let y = points[points.length - 1].y;
  const boundaries = [...sectionYs]
    .filter((sectionY) => sectionY > y + 36)
    .sort((a, b) => a - b);

  let flip = 0;
  for (const boundary of boundaries) {
    const mid = y + (boundary - y) * 0.55;
    points.push({ x: rail(flip % 2 === 0 ? 0.78 : 0.22), y: mid });
    points.push({ x: rail(0.08), y: boundary - 14 });
    points.push({ x: rail(0.7), y: boundary + 12 });
    points.push({ x: rail(0.3), y: boundary + 32 });
    y = boundary + 32;
    flip += 1;
  }

  const endY = Math.max(y + 48, pageBottom - 24);
  const stride = mobile ? 110 : 150;
  while (y + stride < endY) {
    y += stride;
    points.push({ x: rail(flip % 2 === 0 ? 0.82 : 0.2), y });
    flip += 1;
  }
  points.push({ x: rail(0.5), y: endY });
  return points;
}

export function visibleSampleRange(
  samples: PathSample[],
  scrollY: number,
  viewportHeight: number,
  carArcLength: number,
  padTop = 80,
  padBottom = 100,
): { start: number; end: number } {
  if (samples.length === 0) return { start: 0, end: 0 };
  const minY = scrollY - padTop;
  const maxY = scrollY + viewportHeight + padBottom;
  let start = 0;
  while (start < samples.length - 1 && samples[start].y < minY) start += 1;
  start = Math.max(0, start - 1);

  let end = start;
  while (end < samples.length - 1 && samples[end].s < carArcLength && samples[end].y < maxY) {
    end += 1;
  }
  while (end > start && samples[end].s > carArcLength) end -= 1;
  return { start, end: Math.max(start, end) };
}
