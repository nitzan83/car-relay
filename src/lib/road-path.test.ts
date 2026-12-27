import { describe, expect, it } from "vitest";
import {
  buildRoadWaypoints,
  buildSmoothPath,
  catmullRomPoint,
  detectRtl,
  headingFromTangent,
  initialMinTravel,
  interpolateCatmullRom,
  lerpAngle,
  mirrorPoint,
  mirrorX,
  nudgeSpringStep,
  railX,
  resampleByArcLength,
  sampleAtArcLength,
  scrollTargetViewportY,
  shortestAngleDelta,
  springStep,
  targetArcLength,
  type Vec2,
} from "./road-path";

describe("Catmull-Rom spline", () => {
  it("passes through the span endpoints", () => {
    const p0 = { x: 0, y: 0 };
    const p1 = { x: 10, y: 4 };
    const p2 = { x: 20, y: 0 };
    const p3 = { x: 30, y: 8 };
    expect(catmullRomPoint(p0, p1, p2, p3, 0)).toEqual(p1);
    expect(catmullRomPoint(p0, p1, p2, p3, 1)).toEqual(p2);
  });

  it("densifies a polyline while keeping the first and last points", () => {
    const points: Vec2[] = [
      { x: 0, y: 0 },
      { x: 30, y: 40 },
      { x: 10, y: 90 },
    ];
    const dense = interpolateCatmullRom(points, 8);
    expect(dense[0]).toEqual(points[0]);
    expect(dense.at(-1)).toEqual(points[2]);
    expect(dense.length).toBeGreaterThan(points.length);
  });
});

describe("arc-length resampling", () => {
  it("emits samples about every 3px along a straight line", () => {
    const samples = resampleByArcLength(
      [
        { x: 0, y: 0 },
        { x: 0, y: 30 },
      ],
      3,
    );
    expect(samples[0].s).toBe(0);
    expect(samples.at(-1)?.s).toBeGreaterThanOrEqual(29);
    for (let i = 1; i < samples.length - 1; i++) {
      expect(samples[i].s - samples[i - 1].s).toBeCloseTo(3, 5);
      expect(samples[i].x).toBeCloseTo(0, 5);
    }
  });

  it("keeps tangents aligned with travel on a smoothed path", () => {
    const samples = buildSmoothPath([
      { x: 0, y: 0 },
      { x: 40, y: 20 },
      { x: 10, y: 80 },
    ]);
    const mid = sampleAtArcLength(samples, samples[Math.floor(samples.length / 2)].s);
    expect(Math.hypot(mid.tx, mid.ty)).toBeCloseTo(1, 5);
    expect(samples.at(-1)?.s).toBeGreaterThan(80);
  });
});

describe("RTL coordinate mirroring", () => {
  it("mirrors x across the viewport", () => {
    expect(mirrorX(40, 400)).toBe(360);
    expect(mirrorPoint({ x: 40, y: 12 }, 400)).toEqual({ x: 360, y: 12 });
  });

  it("places the LTR rail on the right and the RTL rail on the left", () => {
    const width = 1000;
    const ltrInner = railX(width, false, 0);
    const ltrOuter = railX(width, false, 1);
    const rtlInner = railX(width, true, 0);
    const rtlOuter = railX(width, true, 1);
    expect(ltrInner).toBeCloseTo(930, 5);
    expect(ltrOuter).toBeCloseTo(965, 5);
    expect(rtlInner).toBeCloseTo(70, 5);
    expect(rtlOuter).toBeCloseTo(35, 5);
  });

  it("mirrors a built waypoint path when dir is rtl", () => {
    const layout = {
      width: 800,
      viewportHeight: 700,
      mobile: false,
      start: { x: 220, y: 140 },
      heroBottom: 240,
      sectionYs: [320, 520, 760],
      pageBottom: 1200,
    };
    const ltr = buildRoadWaypoints({ ...layout, rtl: false });
    const rtl = buildRoadWaypoints({
      ...layout,
      rtl: true,
      start: { x: mirrorX(layout.start.x, layout.width), y: layout.start.y },
    });
    expect(rtl).toHaveLength(ltr.length);
    for (let i = 1; i < ltr.length; i++) {
      expect(rtl[i].x).toBeCloseTo(mirrorX(ltr[i].x, layout.width), 5);
      expect(rtl[i].y).toBeCloseTo(ltr[i].y, 5);
    }
    expect(ltr.at(-1)!.x).toBeGreaterThan(layout.width * 0.9);
    expect(rtl.at(-1)!.x).toBeLessThan(layout.width * 0.1);
  });

  it("leaves the start pin strictly outward before joining the margin rail", () => {
    const layout = {
      width: 1280,
      viewportHeight: 800,
      mobile: false,
      start: { x: 640, y: 160 },
      heroBottom: 240,
      sectionYs: [320, 520],
      pageBottom: 1400,
    };
    const ltr = buildRoadWaypoints({ ...layout, rtl: false });
    const rtl = buildRoadWaypoints({
      ...layout,
      rtl: true,
      start: { x: 640, y: 160 },
    });
    expect(ltr[1].x).toBeGreaterThan(ltr[0].x);
    expect(ltr[2].x).toBeGreaterThan(ltr[1].x);
    expect(ltr[1].y).toBe(ltr[0].y);
    expect(rtl[1].x).toBeLessThan(rtl[0].x);
    expect(rtl[2].x).toBeLessThan(rtl[1].x);
    expect(rtl[1].y).toBe(rtl[0].y);

    const ltrPath = buildSmoothPath(ltr);
    const rtlPath = buildSmoothPath(rtl);
    const ltrLead = ltrPath.filter((sample) => sample.s <= 40);
    const rtlLead = rtlPath.filter((sample) => sample.s <= 40);
    expect(Math.min(...ltrLead.map((sample) => sample.x))).toBeGreaterThanOrEqual(ltr[0].x - 0.6);
    expect(Math.max(...rtlLead.map((sample) => sample.x))).toBeLessThanOrEqual(rtl[0].x + 0.6);
  });

  it("keeps the rail outside the content column when bounds are provided", () => {
    const width = 390;
    const contentRight = 348;
    const x = railX(width, false, 0.2, { contentRight, halfRoad: 8 });
    expect(x).toBeGreaterThan(contentRight + 8);
    const rtlX = railX(width, true, 0.2, { contentLeft: 42, halfRoad: 8 });
    expect(rtlX).toBeLessThan(42 - 8);
  });

  it("detects rtl from dir or computed direction", () => {
    expect(detectRtl("rtl")).toBe(true);
    expect(detectRtl("ltr", "rtl")).toBe(true);
    expect(detectRtl("ltr", "ltr")).toBe(false);
  });
});

describe("spring step logic", () => {
  it("chases the target with the Knitropic-style damped spring", () => {
    let current = 0;
    let velocity = 0;
    const target = 100;
    for (let i = 0; i < 80; i++) {
      const next = springStep(current, velocity, target);
      current = next.current;
      velocity = next.velocity;
    }
    expect(current).toBeGreaterThan(98);
    expect(Math.abs(velocity)).toBeLessThan(0.4);
  });

  it("matches one explicit spring iteration", () => {
    const next = springStep(10, 2, 50);
    const expectedVelocity = (2 + (50 - 10) * 0.024) * 0.8;
    expect(next.velocity).toBeCloseTo(expectedVelocity, 8);
    expect(next.current).toBeCloseTo(10 + expectedVelocity, 8);
  });

  it("snaps with zero velocity when reduced motion is on", () => {
    expect(springStep(12, 9, 80, true)).toEqual({ current: 80, velocity: 0 });
  });

  it("returns a mouse nudge offset toward rest", () => {
    let offset = 12;
    let velocity = 0;
    for (let i = 0; i < 120; i++) {
      const next = nudgeSpringStep(offset, velocity);
      offset = next.offset;
      velocity = next.velocity;
    }
    expect(Math.abs(offset)).toBeLessThan(0.4);
  });
});

describe("scroll targeting and heading", () => {
  it("holds the read line near 58% until the page bottom ramp", () => {
    expect(scrollTargetViewportY(0, 800, 2400)).toBeCloseTo(800 * 0.58, 5);
    expect(scrollTargetViewportY(1600, 800, 2400)).toBeCloseTo(800, 5);
  });

  it("keeps a minimum initial travel so the hero curve is visible at rest", () => {
    const samples = buildSmoothPath([
      { x: 20, y: 40 },
      { x: 80, y: 90 },
      { x: 40, y: 180 },
      { x: 90, y: 900 },
    ]);
    const target = targetArcLength(samples, 0, 800, 1600, initialMinTravel(true));
    expect(target).toBeGreaterThanOrEqual(180);
  });

  it("interpolates heading along the shortest arc", () => {
    expect(shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 5);
    expect(lerpAngle(0, Math.PI / 2, 0.5)).toBeCloseTo(Math.PI / 4, 5);
    expect(headingFromTangent(0, 1, false)).toBeCloseTo(Math.PI / 2, 5);
    expect(headingFromTangent(0, 1, true)).toBeCloseTo(Math.PI / 2 + Math.PI, 5);
  });
});
