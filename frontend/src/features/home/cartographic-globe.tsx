'use client';

import * as React from 'react';
import { useReducedMotion } from 'motion/react';
import { useTheme, type ResolvedTheme } from '@/lib/theme/theme-context';
import {
  buildFibonacciLandDots,
  buildSubdividedCoastlines,
  dot3,
  getSolarInfo,
  greatCircleLonLat,
  slerpVec,
  toVec,
  vecToLonLat,
  type LonLat,
  type Vec3,
} from './world-coastlines';

export interface GlobeAirport {
  code: string;
  lonLat: LonLat;
}

export interface GlobeCorridor {
  id: string;
  code: string;
  from: string;
  to: string;
  distanceLabel: string;
  durationLabel: string;
}

export interface CartographicGlobeProps {
  airports: readonly GlobeAirport[];
  corridors: readonly GlobeCorridor[];
  activeCorridorId: string | null;
  nowMs: number | null;
  onSelectCorridor?: (id: string) => void;
}

interface PrecomputedCorridor {
  id: string;
  fromVec: Vec3;
  toVec: Vec3;
  midVec: Vec3;
  zoomScale: number;
  pts3D: Vec3[];
}

interface GlobeThemePalette {
  bgStops: readonly [string, string, string];
  gridColor: string;
  reticleColor: string;
  tickColor: string;
  contactShadowColor: string;
  rimCool: string;
  rimWarm: string;
  oceanStops: readonly [string, string, string];
  sphereEdge: string;
  gratColor: string;
  landDayRgb: readonly [number, number, number];
  landNightRgb: readonly [number, number, number];
  landDayAlpha: number;
  landNightAlpha: number;
  coastColor: string;
  arcIdle: string;
  arcDim: string;
  arcActive: string;
  arcGlow: string;
  contrailActiveRgb: readonly [number, number, number];
  contrailIdleRgb: readonly [number, number, number];
  hubIdle: string;
  hubActive: string;
  hubStroke: string;
  pillBg: string;
  pillTextActive: string;
  pillTextIdle: string;
}

const PALETTES: Record<ResolvedTheme, GlobeThemePalette> = {
  light: {
    bgStops: ['#ffffff', '#f1f5f9', '#e2e8f0'],
    gridColor: 'rgba(30, 58, 138, 0.055)',
    reticleColor: 'rgba(30, 58, 138, 0.12)',
    tickColor: 'rgba(30, 58, 138, 0.22)',
    contactShadowColor: 'rgba(15, 23, 42, 0.14)',
    rimCool: 'rgba(30, 58, 138, 0.10)',
    rimWarm: 'rgba(234, 88, 12, 0.08)',
    oceanStops: ['#ffffff', '#e6eef8', '#cad7ea'],
    sphereEdge: 'rgba(30, 58, 138, 0.24)',
    gratColor: 'rgba(30, 58, 138, 0.10)',
    landDayRgb: [30, 58, 138],
    landNightRgb: [71, 85, 105],
    landDayAlpha: 0.78,
    landNightAlpha: 0.34,
    coastColor: 'rgba(30, 58, 138, 0.56)',
    arcIdle: 'rgba(30, 58, 138, 0.36)',
    arcDim: 'rgba(30, 58, 138, 0.14)',
    arcActive: '#ea580c',
    arcGlow: 'rgba(234, 88, 12, 0.24)',
    contrailActiveRgb: [234, 88, 12],
    contrailIdleRgb: [30, 58, 138],
    hubIdle: '#1e3a8a',
    hubActive: '#ea580c',
    hubStroke: '#ffffff',
    pillBg: 'rgba(15, 23, 42, 0.88)',
    pillTextActive: '#ffffff',
    pillTextIdle: '#e2e8f0',
  },
  dark: {
    bgStops: ['#1e293b', '#141d2e', '#0f172a'],
    gridColor: 'rgba(148, 163, 184, 0.065)',
    reticleColor: 'rgba(148, 163, 184, 0.14)',
    tickColor: 'rgba(148, 163, 184, 0.24)',
    contactShadowColor: 'rgba(2, 6, 23, 0.45)',
    rimCool: 'rgba(96, 165, 250, 0.14)',
    rimWarm: 'rgba(251, 146, 60, 0.08)',
    oceanStops: ['#243247', '#162032', '#0c1322'],
    sphereEdge: 'rgba(148, 163, 184, 0.28)',
    gratColor: 'rgba(148, 163, 184, 0.11)',
    landDayRgb: [203, 213, 225],
    landNightRgb: [100, 116, 139],
    landDayAlpha: 0.78,
    landNightAlpha: 0.34,
    coastColor: 'rgba(148, 163, 184, 0.56)',
    arcIdle: 'rgba(96, 165, 250, 0.38)',
    arcDim: 'rgba(96, 165, 250, 0.15)',
    arcActive: '#fb923c',
    arcGlow: 'rgba(251, 146, 60, 0.26)',
    contrailActiveRgb: [251, 146, 60],
    contrailIdleRgb: [96, 165, 250],
    hubIdle: '#60a5fa',
    hubActive: '#fb923c',
    hubStroke: '#0f172a',
    pillBg: 'rgba(15, 23, 42, 0.90)',
    pillTextActive: '#f8fafc',
    pillTextIdle: '#cbd5e1',
  },
};

const DEG = Math.PI / 180;
const DEFAULT_LON = 22;
const DEFAULT_LAT = 34;

const LAND_DOTS = buildFibonacciLandDots(7200);
const COASTLINES_3D = buildSubdividedCoastlines(2.5);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function rotatePoint(v: Vec3, cLonDeg: number, cLatDeg: number): Vec3 {
  const lam = cLonDeg * DEG;
  const phi = cLatDeg * DEG;
  const cosL = Math.cos(-lam);
  const sinL = Math.sin(-lam);
  const x1 = v[0] * cosL - v[1] * sinL;
  const y1 = v[0] * sinL + v[1] * cosL;
  const z1 = v[2];
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const depth = x1 * cosP + z1 * sinP;
  const up = -x1 * sinP + z1 * cosP;
  return [y1, -up, depth];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.beginPath();
  ctx.rect(x, y, w, h);
}

function drawPlaneChevron(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad: number,
  size: number,
  fill: string,
  stroke: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.beginPath();
  ctx.moveTo(size * 1.15, 0);
  ctx.lineTo(-size * 0.85, size * 0.78);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.85, -size * 0.78);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.25;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Interactive 3D rotating Earth globe styled in Itinera's Porcelain (light) and
 * Observatory (dark) editorial atlas palettes, tracking active flight corridors.
 */
export function CartographicGlobe({
  airports,
  corridors,
  activeCorridorId,
  nowMs,
  onSelectCorridor,
}: CartographicGlobeProps) {
  const { resolvedTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const airportMap = React.useMemo(() => {
    const map = new Map<string, GlobeAirport>();
    for (const airport of airports) {
      map.set(airport.code, airport);
    }
    return map;
  }, [airports]);

  const corridorPaths = React.useMemo(() => {
    const map = new Map<string, PrecomputedCorridor>();
    for (const c of corridors) {
      const fromAirport = airportMap.get(c.from);
      const toAirport = airportMap.get(c.to);
      if (!fromAirport || !toAirport) continue;
      const fromVec = toVec(fromAirport.lonLat[0], fromAirport.lonLat[1]);
      const toVecPt = toVec(toAirport.lonLat[0], toAirport.lonLat[1]);
      const midVec = slerpVec(fromVec, toVecPt, 0.5);
      const omega = Math.acos(Math.max(-1, Math.min(1, dot3(fromVec, toVecPt))));
      const zoomScale = omega < 0.7 ? 1.13 : omega < 1.0 ? 1.07 : 1.0;

      const llPts = greatCircleLonLat(fromAirport.lonLat, toAirport.lonLat, 56);
      const pts3D = llPts.map(([lon, lat, t]): Vec3 => {
        const v = toVec(lon, lat);
        const alt = 1 + 0.15 * Math.sin(Math.PI * t);
        return [v[0] * alt, v[1] * alt, v[2] * alt];
      });
      map.set(c.id, { id: c.id, fromVec, toVec: toVecPt, midVec, zoomScale, pts3D });
    }
    return map;
  }, [airportMap, corridors]);

  const stateRef = React.useRef({
    rotLon: DEFAULT_LON,
    rotLat: DEFAULT_LAT,
    zoom: 1,
    velLon: 0,
    velLat: 0,
    animT: 0,
    breathT: 0,
    isDragging: false,
    isVisible: true,
    dragStart: null as null | {
      x: number;
      y: number;
      lon: number;
      lat: number;
      lastX: number;
      lastY: number;
      lastTime: number;
      moved: number;
    },
    activeCorridorId,
    nowMs,
    theme: resolvedTheme as ResolvedTheme,
    shouldReduceMotion: Boolean(shouldReduceMotion),
  });

  React.useEffect(() => {
    stateRef.current.activeCorridorId = activeCorridorId;
    stateRef.current.nowMs = nowMs;
    stateRef.current.theme = resolvedTheme;
    stateRef.current.shouldReduceMotion = Boolean(shouldReduceMotion);
  }, [activeCorridorId, nowMs, resolvedTheme, shouldReduceMotion]);

  React.useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 560;
    let height = 280;
    let rafId = 0;
    let lastFrame = performance.now();

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        width = Math.round(rect.width);
        height = Math.round(rect.height);
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = width * dpr;
      const targetH = height * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (timestampMs: number) => {
      syncSize();
      const s = stateRef.current;
      const pal = PALETTES[s.theme];
      const w = width;
      const h = height;
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.40 * s.zoom;

      const solar = getSolarInfo(s.nowMs ?? timestampMs);
      const [sunX, sunY] = rotatePoint(solar.vec, s.rotLon, s.rotLat);

      // 1. Studio / Observatory Radial Backdrop
      const bgGrad = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, Math.max(w, h) * 0.72);
      bgGrad.addColorStop(0, pal.bgStops[0]);
      bgGrad.addColorStop(0.55, pal.bgStops[1]);
      bgGrad.addColorStop(1, pal.bgStops[2]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural hairline grid in Porcelain light mode
      if (pal.gridColor) {
        ctx.strokeStyle = pal.gridColor;
        ctx.lineWidth = 1;
        for (let gx = (w % 28) / 2; gx < w; gx += 28) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = (h % 28) / 2; gy < h; gy += 28) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
      }

      // 2. Engraved compass reticle rings & cardinal degree ticks
      ctx.save();
      ctx.strokeStyle = pal.reticleColor;
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = pal.tickColor;
      ctx.lineWidth = 1;
      for (let deg = 0; deg < 360; deg += 30) {
        const rad = deg * DEG;
        const rInner = R * 1.155;
        const rOuter = R * (deg % 90 === 0 ? 1.22 : 1.19);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
        ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
        ctx.stroke();
      }
      ctx.restore();

      // Soft studio contact shadow beneath sphere
      const shadow = ctx.createRadialGradient(
        cx,
        cy + R * 1.04,
        4,
        cx,
        cy + R * 1.04,
        R * 0.9,
      );
      shadow.addColorStop(0, pal.contactShadowColor);
      shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      ctx.translate(cx, cy + R * 1.04);
      ctx.scale(1, 0.22);
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3. Atmospheric Fresnel rim glow
      const coolLimb = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.16);
      coolLimb.addColorStop(0, pal.rimCool);
      coolLimb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coolLimb;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.16, 0, Math.PI * 2);
      ctx.fill();

      const warmX = cx + sunX * R * 0.85;
      const warmY = cy + sunY * R * 0.85;
      const warmLimb = ctx.createRadialGradient(warmX, warmY, 0, warmX, warmY, R * 0.75);
      warmLimb.addColorStop(0, pal.rimWarm);
      warmLimb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = warmLimb;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.14, 0, Math.PI * 2);
      ctx.fill();

      // 4. 3D Ocean sphere with solar directional gradient
      const litX = cx + sunX * R * 0.45;
      const litY = cy + sunY * R * 0.45;
      const oceanGrad = ctx.createRadialGradient(litX, litY, R * 0.06, cx, cy, R * 1.05);
      oceanGrad.addColorStop(0, pal.oceanStops[0]);
      oceanGrad.addColorStop(0.58, pal.oceanStops[1]);
      oceanGrad.addColorStop(1, pal.oceanStops[2]);

      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = oceanGrad;
      ctx.fill();
      ctx.strokeStyle = pal.sphereEdge;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 5. Clip interior to globe sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();

      // Front-hemisphere graticules
      ctx.strokeStyle = pal.gratColor;
      ctx.lineWidth = 0.65;
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let pen = false;
        for (let lon = -180; lon <= 180; lon += 5) {
          const [px, py, pz] = rotatePoint(toVec(lon, lat), s.rotLon, s.rotLat);
          if (pz >= 0) {
            const x = cx + px * R;
            const y = cy + py * R;
            if (!pen) {
              ctx.moveTo(x, y);
              pen = true;
            } else {
              ctx.lineTo(x, y);
            }
          } else {
            pen = false;
          }
        }
        ctx.stroke();
      }
      for (let lon = -150; lon <= 180; lon += 30) {
        ctx.beginPath();
        let pen = false;
        for (let lat = -84; lat <= 84; lat += 5) {
          const [px, py, pz] = rotatePoint(toVec(lon, lat), s.rotLon, s.rotLat);
          if (pz >= 0) {
            const x = cx + px * R;
            const y = cy + py * R;
            if (!pen) {
              ctx.moveTo(x, y);
              pen = true;
            } else {
              ctx.lineTo(x, y);
            }
          } else {
            pen = false;
          }
        }
        ctx.stroke();
      }

      // Smooth twilight-feathered Fibonacci land dots
      for (let i = 0; i < LAND_DOTS.length; i++) {
        const v = LAND_DOTS[i];
        const [px, py, pz] = rotatePoint(v, s.rotLon, s.rotLat);
        if (pz <= 0.02) continue;
        const sunDot = dot3(v, solar.vec);
        const dayMix = smoothstep(-0.15, 0.2, sunDot);
        const rimFade = Math.min(1, pz * 2.4);

        const rCol = Math.round(
          pal.landNightRgb[0] + (pal.landDayRgb[0] - pal.landNightRgb[0]) * dayMix,
        );
        const gCol = Math.round(
          pal.landNightRgb[1] + (pal.landDayRgb[1] - pal.landNightRgb[1]) * dayMix,
        );
        const bCol = Math.round(
          pal.landNightRgb[2] + (pal.landDayRgb[2] - pal.landNightRgb[2]) * dayMix,
        );
        const alpha =
          (pal.landNightAlpha + (pal.landDayAlpha - pal.landNightAlpha) * dayMix) *
          rimFade;

        ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx + px * R, cy + py * R, 1.38, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp Natural Earth 110m coastline strokes (front hemisphere)
      ctx.strokeStyle = pal.coastColor;
      ctx.lineWidth = 1.0;
      ctx.lineJoin = 'round';
      for (let i = 0; i < COASTLINES_3D.length; i++) {
        const ring = COASTLINES_3D[i];
        ctx.beginPath();
        let pen = false;
        for (let j = 0; j < ring.length; j++) {
          const [px, py, pz] = rotatePoint(ring[j], s.rotLon, s.rotLat);
          if (pz >= 0) {
            const x = cx + px * R;
            const y = cy + py * R;
            if (!pen) {
              ctx.moveTo(x, y);
              pen = true;
            } else {
              ctx.lineTo(x, y);
            }
          } else {
            pen = false;
          }
        }
        ctx.stroke();
      }
      ctx.restore();

      // 6. Elevated 3D great-circle arcs (unclipped)
      const activeId = s.activeCorridorId;
      for (const c of corridors) {
        const pathData = corridorPaths.get(c.id);
        if (!pathData) continue;
        const isHighlighted = activeId === c.id;
        const isDimmed = activeId !== null && !isHighlighted;
        const pts = pathData.pts3D;

        if (isHighlighted) {
          ctx.strokeStyle = pal.arcGlow;
          ctx.lineWidth = 5.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          let glowPen = false;
          for (let i = 0; i < pts.length; i++) {
            const [px, py, pz] = rotatePoint(pts[i], s.rotLon, s.rotLat);
            if (pz >= -0.08) {
              const x = cx + px * R;
              const y = cy + py * R;
              if (!glowPen) {
                ctx.moveTo(x, y);
                glowPen = true;
              } else {
                ctx.lineTo(x, y);
              }
            } else {
              glowPen = false;
            }
          }
          ctx.stroke();
        }

        ctx.strokeStyle = isHighlighted
          ? pal.arcActive
          : isDimmed
            ? pal.arcDim
            : pal.arcIdle;
        ctx.lineWidth = isHighlighted ? 2.4 : 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        let pen = false;
        for (let i = 0; i < pts.length; i++) {
          const [px, py, pz] = rotatePoint(pts[i], s.rotLon, s.rotLat);
          if (pz >= -0.08) {
            const x = cx + px * R;
            const y = cy + py * R;
            if (!pen) {
              ctx.moveTo(x, y);
              pen = true;
            } else {
              ctx.lineTo(x, y);
            }
          } else {
            pen = false;
          }
        }
        ctx.stroke();
      }

      // 7. Tangent-aligned airplane chevron + fading 8-segment contrail tail
      const pulseId = activeId ?? corridors[0]?.id;
      const pulseData = pulseId ? corridorPaths.get(pulseId) : undefined;
      if (pulseData && !s.shouldReduceMotion) {
        const pts = pulseData.pts3D;
        const headIdx = Math.max(1, Math.floor((s.animT % 1) * (pts.length - 1)));
        const tailRgb = activeId ? pal.contrailActiveRgb : pal.contrailIdleRgb;

        for (let seg = 8; seg >= 1; seg--) {
          const idx0 = headIdx - seg;
          const idx1 = headIdx - seg + 1;
          if (idx0 < 0 || idx1 < 0) continue;
          const [x0, y0, z0] = rotatePoint(pts[idx0], s.rotLon, s.rotLat);
          const [x1, y1, z1] = rotatePoint(pts[idx1], s.rotLon, s.rotLat);
          if (z0 < -0.08 || z1 < -0.08) continue;
          const fade = (9 - seg) / 8;
          ctx.strokeStyle = `rgba(${tailRgb[0]}, ${tailRgb[1]}, ${tailRgb[2]}, ${(0.82 * fade).toFixed(3)})`;
          ctx.lineWidth = 2.4 * fade;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx + x0 * R, cy + y0 * R);
          ctx.lineTo(cx + x1 * R, cy + y1 * R);
          ctx.stroke();
        }

        const [px0, py0, pz0] = rotatePoint(pts[headIdx - 1], s.rotLon, s.rotLat);
        const [px1, py1, pz1] = rotatePoint(pts[headIdx], s.rotLon, s.rotLat);
        if (pz1 >= -0.08 && pz0 >= -0.2) {
          const sx = cx + px1 * R;
          const sy = cy + py1 * R;
          const heading = Math.atan2(py1 - py0, px1 - px0);

          ctx.fillStyle = activeId ? pal.arcGlow : pal.rimCool;
          ctx.beginPath();
          ctx.arc(sx, sy, 8, 0, Math.PI * 2);
          ctx.fill();

          drawPlaneChevron(
            ctx,
            sx,
            sy,
            heading,
            activeId ? 5.2 : 4.4,
            activeId ? pal.arcActive : pal.hubIdle,
            pal.hubStroke,
          );
        }
      }

      // 8. Front-hemisphere airport hubs + pill-backed 12px monospace IATA labels
      const activeCorridor = activeId
        ? corridors.find((c) => c.id === activeId) ?? null
        : null;
      for (const hub of airports) {
        const vec = toVec(hub.lonLat[0], hub.lonLat[1]);
        const [sx, sy, sz] = rotatePoint(vec, s.rotLon, s.rotLat);
        if (sz <= 0.04) continue;

        const isEndpoint =
          activeCorridor !== null &&
          (activeCorridor.from === hub.code || activeCorridor.to === hub.code);
        const isDimmed = activeCorridor !== null && !isEndpoint;
        const px = cx + sx * R;
        const py = cy + sy * R;
        const alpha = isDimmed ? 0.36 : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        if (isEndpoint) {
          ctx.fillStyle = pal.arcGlow;
          ctx.beginPath();
          ctx.arc(px, py, 8.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isEndpoint ? pal.hubActive : pal.hubIdle;
        ctx.strokeStyle = pal.hubStroke;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, isEndpoint ? 4.3 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = `${isEndpoint ? '600' : '500'} 12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
        const tw = ctx.measureText(hub.code).width;
        const lx = px + 6;
        const ly = py - 8;
        ctx.fillStyle = pal.pillBg;
        drawRoundedRect(ctx, lx - 3, ly - 1, tw + 6, 15, 3);
        ctx.fill();

        ctx.fillStyle = isEndpoint ? pal.pillTextActive : pal.pillTextIdle;
        ctx.fillText(hub.code, lx, py + 4);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const s = stateRef.current;
      if (!s.isVisible) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;

      if (!s.shouldReduceMotion) {
        s.animT = (s.animT + dt * 0.32) % 1;
        s.breathT += dt;
      }

      const activePath = s.activeCorridorId
        ? corridorPaths.get(s.activeCorridorId)
        : undefined;
      const targetZoom = activePath ? activePath.zoomScale : 1;
      if (s.shouldReduceMotion) {
        s.zoom = targetZoom;
      } else {
        s.zoom += (targetZoom - s.zoom) * Math.min(1, dt * 4.5);
      }

      if (!s.isDragging) {
        if (activePath) {
          const blendVec = s.shouldReduceMotion
            ? activePath.midVec
            : slerpVec(
                activePath.midVec,
                slerpVec(activePath.fromVec, activePath.toVec, s.animT),
                0.32,
              );
          const [tLon, tLatRaw] = vecToLonLat(blendVec);
          const tLat = Math.max(-48, Math.min(62, tLatRaw));

          if (s.shouldReduceMotion) {
            s.rotLon = tLon;
            s.rotLat = tLat;
          } else {
            const dLon = ((tLon - s.rotLon + 540) % 360) - 180;
            s.rotLon += dLon * Math.min(1, dt * 4.8);
            s.rotLat += (tLat - s.rotLat) * Math.min(1, dt * 4.8);
          }
        } else if (Math.abs(s.velLon) > 0.25 || Math.abs(s.velLat) > 0.25) {
          s.rotLon += s.velLon * dt;
          s.rotLat = Math.max(-75, Math.min(75, s.rotLat + s.velLat * dt));
          const damp = Math.pow(0.04, dt);
          s.velLon *= damp;
          s.velLat *= damp;
        } else if (!s.shouldReduceMotion) {
          s.rotLon = (s.rotLon + dt * 6.5) % 360;
          const idleLat = DEFAULT_LAT + Math.sin(s.breathT * 0.35) * 4;
          s.rotLat += (idleLat - s.rotLat) * Math.min(1, dt * 1.5);
        }
      }

      draw(Date.now());
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!rafId && stateRef.current.isVisible) {
        lastFrame = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncSize();
            draw(Date.now());
          })
        : null;
    resizeObserver?.observe(canvas);

    const visibilityObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries.some((entry) => entry.isIntersecting);
              stateRef.current.isVisible = visible;
              if (visible) {
                startLoop();
              } else {
                stopLoop();
              }
            },
            { threshold: 0.05 },
          )
        : null;
    visibilityObserver?.observe(container);

    syncSize();
    draw(Date.now());
    startLoop();

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      visibilityObserver?.disconnect();
    };
  }, [airports, corridorPaths, corridors]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    s.isDragging = true;
    s.velLon = 0;
    s.velLat = 0;
    s.dragStart = {
      x: e.clientX,
      y: e.clientY,
      lon: s.rotLon,
      lat: s.rotLat,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: performance.now(),
      moved: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.isDragging || !s.dragStart) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - s.dragStart.lastTime) / 1000);
    const stepX = e.clientX - s.dragStart.lastX;
    const stepY = e.clientY - s.dragStart.lastY;
    s.velLon = (-stepX * 0.45) / dt;
    s.velLat = (stepY * 0.45) / dt;
    s.dragStart.lastX = e.clientX;
    s.dragStart.lastY = e.clientY;
    s.dragStart.lastTime = now;
    s.dragStart.moved += Math.hypot(stepX, stepY);

    const dx = e.clientX - s.dragStart.x;
    const dy = e.clientY - s.dragStart.y;
    s.rotLon = s.dragStart.lon - dx * 0.45;
    s.rotLat = Math.max(-75, Math.min(75, s.dragStart.lat + dy * 0.45));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    const drag = s.dragStart;
    s.isDragging = false;
    s.dragStart = null;

    if (drag && drag.moved < 5 && onSelectCorridor) {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const R = Math.min(rect.width, rect.height) * 0.40 * s.zoom;

      let bestId: string | null = null;
      let bestDist = 28;
      for (const c of corridors) {
        const pathData = corridorPaths.get(c.id);
        if (!pathData) continue;
        for (let i = 0; i < pathData.pts3D.length; i += 4) {
          const [px, py, pz] = rotatePoint(pathData.pts3D[i], s.rotLon, s.rotLat);
          if (pz < -0.05) continue;
          const dist = Math.hypot(cx + px * R - clickX, cy + py * R - clickY);
          if (dist < bestDist) {
            bestDist = dist;
            bestId = c.id;
          }
        }
      }
      if (bestId) {
        onSelectCorridor(bestId);
      }
    }
  };

  const activeCorridor = activeCorridorId
    ? corridors.find((c) => c.id === activeCorridorId) ?? null
    : null;

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Interactive 3D world route globe"
      className="relative h-[240px] w-full overflow-hidden bg-surface-subtle sm:h-[280px]"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="block size-full cursor-grab select-none touch-none active:cursor-grabbing"
      />
      <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-3">
        <span className="truncate rounded-full border border-border bg-card/85 px-2.5 py-0.5 font-mono text-xs text-foreground shadow-xs backdrop-blur-xs">
          {activeCorridor
            ? `${activeCorridor.code} · ${activeCorridor.distanceLabel} · ${activeCorridor.durationLabel}`
            : 'Live route view'}
        </span>
      </div>
      <div className="pointer-events-none absolute right-3 bottom-2.5 sm:right-4 sm:bottom-3">
        <span className="rounded-full border border-border/70 bg-card/80 px-2 py-0.5 text-xs text-muted-foreground backdrop-blur-xs">
          {activeCorridor ? 'Tracking route' : 'Drag to spin'}
        </span>
      </div>
    </div>
  );
}
