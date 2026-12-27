"use client";

import { useEffect, useRef } from "react";
import {
  buildRoadWaypoints,
  buildSmoothPath,
  clamp,
  detectRtl,
  headingFromTangent,
  initialMinTravel,
  lerpAngle,
  nudgeSpringStep,
  sampleAtArcLength,
  springStep,
  targetArcLength,
  visibleSampleRange,
  type PathSample,
  type Vec2,
} from "@/lib/road-path";

type DustPuff = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
};

const IDLE_MS = 300;
const NUDGE_RADIUS = 40;
const MOBILE_BREAKPOINT = 900;

function isMobileViewport(width: number) {
  return width < MOBILE_BREAKPOINT;
}

function readRtl() {
  return detectRtl(
    document.documentElement.dir,
    getComputedStyle(document.documentElement).direction,
  );
}

function docPoint(rect: DOMRect, scrollY: number): Vec2 {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2 + scrollY,
  };
}

function collectLayout() {
  const startEl = document.querySelector<HTMLElement>('[data-road-anchor="start"]');
  if (!startEl) return null;

  const scrollY = window.scrollY;
  const width = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const startRect = startEl.getBoundingClientRect();
  const hero = document.querySelector<HTMLElement>('[data-road-section="hero"]');
  const heroBottom = hero
    ? hero.getBoundingClientRect().bottom + scrollY
    : startRect.bottom + scrollY + 48;
  const lane = document.querySelector<HTMLElement>(".home-road-lane");
  const laneRect = lane?.getBoundingClientRect();

  const sectionYs = [...document.querySelectorAll<HTMLElement>("[data-road-section]")]
    .map((el) => el.getBoundingClientRect().top + scrollY)
    .filter((y) => Number.isFinite(y));

  return {
    width,
    viewportHeight,
    rtl: readRtl(),
    mobile: isMobileViewport(width),
    start: docPoint(startRect, scrollY),
    heroBottom,
    sectionYs,
    pageBottom: Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
    ),
    contentLeft: laneRect?.left,
    contentRight: laneRect?.right,
  };
}

function drawRoad(
  ctx: CanvasRenderingContext2D,
  samples: PathSample[],
  start: number,
  end: number,
  scrollY: number,
  roadWidth: number,
  waveAmp: number,
  time: number,
) {
  if (end - start < 1) return;

  const pointAt = (index: number) => {
    const sample = samples[index];
    let x = sample.x;
    let y = sample.y - scrollY;
    if (waveAmp > 0.15) {
      const fade = Math.min(1, (index - start) / 18, (end - index) / 12);
      x += -sample.ty * Math.sin(sample.s * 0.021 + time) * waveAmp * fade;
      y += sample.tx * Math.cos(sample.s * 0.016 + time) * waveAmp * 0.35 * fade;
    }
    return { x, y, s: sample.s, tx: sample.tx, ty: sample.ty };
  };

  const strokeSlice = (width: number, color: string, offsetY = 0) => {
    ctx.beginPath();
    const first = pointAt(start);
    ctx.moveTo(first.x, first.y + offsetY);
    for (let i = start + 1; i <= end; i++) {
      const point = pointAt(i);
      ctx.lineTo(point.x, point.y + offsetY);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  strokeSlice(roadWidth * 1.85, "rgba(22, 48, 43, 0.10)", 5);
  strokeSlice(roadWidth * 1.45, "rgba(22, 48, 43, 0.13)", 3.2);
  strokeSlice(roadWidth * 1.15, "rgba(22, 48, 43, 0.16)", 1.8);
  strokeSlice(roadWidth + 4.5, "#E5DFD3");
  strokeSlice(roadWidth, "#243B35");
  strokeSlice(roadWidth * 0.62, "#16302B");

  ctx.save();
  ctx.setLineDash([11, 9]);
  ctx.lineDashOffset = -samples[start].s;
  ctx.strokeStyle = "#D96B27";
  ctx.lineWidth = Math.max(1.4, roadWidth * 0.13);
  ctx.lineCap = "butt";
  ctx.beginPath();
  const dashStart = pointAt(start);
  ctx.moveTo(dashStart.x, dashStart.y);
  for (let i = start + 1; i <= end; i++) {
    const point = pointAt(i);
    ctx.lineTo(point.x, point.y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(242, 184, 128, 0.85)";
  ctx.lineWidth = Math.max(0.7, roadWidth * 0.06);
  ctx.stroke();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  length: number,
  width: number,
  headlightBoost: number,
) {
  const hw = length / 2;
  const hh = width / 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);

  ctx.fillStyle = "rgba(22, 48, 43, 0.20)";
  ctx.beginPath();
  ctx.ellipse(1.4, 2.2, hw * 0.9, hh * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  const beam = ctx.createLinearGradient(hw * 0.55, 0, hw + 20 + headlightBoost * 10, 0);
  beam.addColorStop(0, `rgba(242, 184, 128, ${0.3 + headlightBoost * 0.45})`);
  beam.addColorStop(1, "rgba(242, 184, 128, 0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(hw * 0.62, -hh * 0.28);
  ctx.lineTo(hw + 16 + headlightBoost * 12, -hh * 0.95);
  ctx.lineTo(hw + 16 + headlightBoost * 12, hh * 0.95);
  ctx.lineTo(hw * 0.62, hh * 0.28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1B1F1D";
  const wheelL = length * 0.18;
  const wheelW = width * 0.2;
  for (const [wx, wy] of [
    [-hw * 0.52, -hh * 0.78],
    [hw * 0.38, -hh * 0.78],
    [-hw * 0.52, hh * 0.78],
    [hw * 0.38, hh * 0.78],
  ] as const) {
    roundRect(ctx, wx - wheelL / 2, wy - wheelW / 2, wheelL, wheelW, 1.5);
    ctx.fill();
  }

  ctx.fillStyle = "#D96B27";
  roundRect(ctx, -hw * 0.92, -hh * 0.62, length * 0.92, width * 0.62, 3.4);
  ctx.fill();

  ctx.fillStyle = "#F3E6D0";
  roundRect(ctx, -hw * 0.34, -hh * 0.42, length * 0.42, width * 0.42, 2.2);
  ctx.fill();

  ctx.strokeStyle = "#16302B";
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.26, -hh * 0.28);
  ctx.lineTo(hw * 0.04, -hh * 0.28);
  ctx.moveTo(-hw * 0.26, 0);
  ctx.lineTo(hw * 0.04, 0);
  ctx.moveTo(-hw * 0.26, hh * 0.28);
  ctx.lineTo(hw * 0.04, hh * 0.28);
  ctx.stroke();

  ctx.fillStyle = "#16302B";
  ctx.beginPath();
  ctx.moveTo(hw * 0.12, -hh * 0.4);
  ctx.lineTo(hw * 0.4, -hh * 0.3);
  ctx.lineTo(hw * 0.4, hh * 0.3);
  ctx.lineTo(hw * 0.12, hh * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(247, 245, 240, 0.28)";
  ctx.fillRect(hw * 0.18, -hh * 0.18, length * 0.12, width * 0.1);

  ctx.fillStyle = "#16302B";
  ctx.beginPath();
  ctx.arc(-hw * 0.78, 0, hh * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#E5DFD3";
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.fillStyle = "#243B35";
  ctx.beginPath();
  ctx.arc(-hw * 0.78, 0, hh * 0.11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = headlightBoost > 0.2 ? "#FFF4D2" : "#F2B880";
  roundRect(ctx, hw * 0.72, -hh * 0.5, length * 0.08, width * 0.14, 1);
  ctx.fill();
  roundRect(ctx, hw * 0.72, hh * 0.36, length * 0.08, width * 0.14, 1);
  ctx.fill();

  ctx.restore();
}

export function RoadCarAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const surface = canvas;
    const context = surface.getContext("2d");
    if (!context) return;
    const ctx = context;

    let samples: PathSample[] = [];
    let raf = 0;
    let disposed = false;
    let current = 0;
    let velocity = 0;
    let heading = Math.PI / 2;
    let lastScrollY = window.scrollY;
    let scrollVel = 0;
    let lastActive = performance.now();
    let offsetX = 0;
    let offsetY = 0;
    let offsetVelX = 0;
    let offsetVelY = 0;
    let pointer: { x: number; y: number } | null = null;
    let headlightBoost = 0;
    let beepLife = 0;
    let reversing = false;
    const dust: DustPuff[] = [];
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      surface.width = Math.round(window.innerWidth * dpr);
      surface.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function rebuildPath() {
      const layout = collectLayout();
      if (!layout) {
        samples = [];
        return;
      }
      samples = buildSmoothPath(buildRoadWaypoints(layout));
    }

    function wake() {
      lastActive = performance.now();
      if (!raf && !disposed) raf = window.requestAnimationFrame(tick);
    }

    function carViewport() {
      const pose = sampleAtArcLength(samples, current);
      return {
        x: pose.x + offsetX,
        y: pose.y - window.scrollY + offsetY,
        pose,
      };
    }

    function spawnDust(pose: PathSample, reverse: boolean) {
      const dir = reverse ? 1 : -1;
      const rearX = pose.x + pose.tx * dir * 12 + offsetX;
      const rearY = pose.y - window.scrollY + pose.ty * dir * 12 + offsetY;
      for (const side of [-1, 1]) {
        dust.push({
          x: rearX + -pose.ty * side * 6,
          y: rearY + pose.tx * side * 6,
          vx: pose.tx * dir * 0.4 + (Math.random() - 0.5) * 0.5,
          vy: pose.ty * dir * 0.4 + (Math.random() - 0.5) * 0.4,
          life: 1,
          maxLife: 1,
          radius: 2.2 + Math.random() * 2.4,
        });
      }
      if (dust.length > 28) dust.splice(0, dust.length - 28);
    }

    function tick(now: number) {
      raf = 0;
      if (disposed) return;

      const reduced = motionQuery.matches;
      const mobile = isMobileViewport(window.innerWidth);
      const scrollY = window.scrollY;
      const deltaScroll = scrollY - lastScrollY;
      lastScrollY = scrollY;
      scrollVel += (deltaScroll - scrollVel) * 0.2;

      if (samples.length < 2) rebuildPath();
      if (samples.length < 2) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        return;
      }

      const target = targetArcLength(
        samples,
        scrollY,
        window.innerHeight,
        Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
        initialMinTravel(mobile),
      );
      const sprung = springStep(current, velocity, target, reduced);
      current = sprung.current;
      velocity = sprung.velocity;
      if (Math.abs(velocity) > 0.35) reversing = velocity < 0;

      if (!reduced && pointer) {
        const car = carViewport();
        const dx = car.x - pointer.x;
        const dy = car.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < NUDGE_RADIUS && dist > 0.2) {
          const push = (1 - dist / NUDGE_RADIUS) * 1.8;
          offsetVelX += (dx / dist) * push;
          offsetVelY += (dy / dist) * push;
          headlightBoost = 1;
          beepLife = 1;
          lastActive = now;
        }
      }

      if (reduced) {
        offsetX = 0;
        offsetY = 0;
        offsetVelX = 0;
        offsetVelY = 0;
      } else {
        const nx = nudgeSpringStep(offsetX, offsetVelX);
        const ny = nudgeSpringStep(offsetY, offsetVelY);
        offsetX = nx.offset;
        offsetY = ny.offset;
        offsetVelX = nx.velocity;
        offsetVelY = ny.velocity;
      }

      const pose = sampleAtArcLength(samples, current);
      const desiredHeading = headingFromTangent(pose.tx, pose.ty, reversing);
      heading = reduced ? desiredHeading : lerpAngle(heading, desiredHeading, 0.18);

      const movingFast = Math.abs(scrollVel) > 2.4 || Math.abs(velocity) > 7;
      if (!reduced && movingFast && now - lastActive < 80) {
        spawnDust(pose, reversing);
      }

      for (let i = dust.length - 1; i >= 0; i--) {
        const puff = dust[i];
        puff.x += puff.vx;
        puff.y += puff.vy - deltaScroll;
        puff.life -= 0.035;
        puff.radius += 0.08;
        if (puff.life <= 0) dust.splice(i, 1);
      }

      headlightBoost = Math.max(0, headlightBoost - 0.035);
      beepLife = Math.max(0, beepLife - 0.03);

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      const range = visibleSampleRange(samples, scrollY, window.innerHeight, current);
      const waveAmp = reduced ? 0 : clamp(Math.abs(scrollVel) * 0.12, 0, 6.5);
      drawRoad(
        ctx,
        samples,
        range.start,
        range.end,
        scrollY,
        mobile ? 11 : 15,
        waveAmp,
        now / 110,
      );

      for (const puff of dust) {
        ctx.fillStyle = `rgba(229, 223, 211, ${0.18 + puff.life * 0.28})`;
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      const carX = pose.x + offsetX;
      const carY = pose.y - scrollY + offsetY;
      if (beepLife > 0) {
        ctx.strokeStyle = `rgba(217, 107, 39, ${beepLife * 0.7})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(carX, carY, 16 + (1 - beepLife) * 18, 0, Math.PI * 2);
        ctx.stroke();
      }

      drawCar(
        ctx,
        carX,
        carY,
        heading,
        mobile ? 36 : 50,
        mobile ? 20 : 27,
        headlightBoost,
      );

      const springBusy =
        Math.abs(target - current) > 0.4 ||
        Math.abs(velocity) > 0.15 ||
        Math.abs(offsetX) + Math.abs(offsetY) > 0.2 ||
        Math.abs(offsetVelX) + Math.abs(offsetVelY) > 0.08 ||
        Math.abs(shortestHeadingDelta(heading, desiredHeading)) > 0.02;
      const pointerNear =
        pointer != null &&
        Math.hypot(carX - pointer.x, carY - pointer.y) < NUDGE_RADIUS + 8;
      const busy =
        Math.abs(deltaScroll) > 0.2 ||
        springBusy ||
        pointerNear ||
        dust.length > 0 ||
        headlightBoost > 0 ||
        beepLife > 0;

      if (busy) lastActive = now;
      if (now - lastActive < IDLE_MS) {
        raf = window.requestAnimationFrame(tick);
      }
    }

    function shortestHeadingDelta(from: number, to: number) {
      let delta = to - from;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      return delta;
    }

    function onScroll() {
      wake();
    }

    function onResize() {
      resizeCanvas();
      rebuildPath();
      wake();
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      pointer = { x: event.clientX, y: event.clientY };
      if (samples.length < 2) return;
      const car = carViewport();
      if (Math.hypot(car.x - pointer.x, car.y - pointer.y) < NUDGE_RADIUS + 12) {
        wake();
      }
    }

    function onPointerLeave() {
      pointer = null;
    }

    resizeCanvas();
    rebuildPath();
    current = targetArcLength(
      samples,
      window.scrollY,
      window.innerHeight,
      Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
      initialMinTravel(isMobileViewport(window.innerWidth)),
    );
    wake();

    const resizeObserver = new ResizeObserver(() => {
      rebuildPath();
      wake();
    });
    resizeObserver.observe(document.body);

    const mutationObserver = new MutationObserver(() => {
      rebuildPath();
      wake();
    });
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["dir", "lang"],
    });
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);
    motionQuery.addEventListener("change", wake);
    document.fonts?.ready.then(() => {
      if (!disposed) {
        rebuildPath();
        wake();
      }
    });

    return () => {
      disposed = true;
      if (raf) window.cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      motionQuery.removeEventListener("change", wake);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 h-full w-full"
    />
  );
}
