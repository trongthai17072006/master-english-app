import React, { useEffect, useRef, useState } from 'react';

interface CoverCatParticlesProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
}

interface FragmentTile {
  // Source image coordinates (natural pixels)
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  // Home coordinates on display canvas (CSS pixels)
  homeX: number;
  homeY: number;
  dw: number;
  dh: number;
  // Backdrop fill color behind this tile's home slot while displaced
  bgFill: string;
  // Reveal start scatter (3D)
  startX: number;
  startY: number;
  startZ: number;
  startRotZ: number;
  startRotX: number;
  startRotY: number;
  delayFrac: number;
  // Current animated state (3D)
  x: number;
  y: number;
  z: number;
  rotZ: number;
  rotX: number;
  rotY: number;
  // Spring velocities for hover physics
  vx: number;
  vy: number;
  vz: number;
  vRotZ: number;
  vRotX: number;
  vRotY: number;
  // Per-tile depth preference for hover repulsion
  zSign: number;
  rotDir: number;
}

interface CatRegionMetrics {
  left: number;
  top: number;
  right: number;
  bottom: number;
  centerX: number;
  centerY: number;
}

const REVEAL_DURATION_MS = 2400;

// Normalized region containing the cat mascot on the right side of the cover artwork,
// strictly excluding "MASTER ENGLISH", "BETTER ME. EVERYDAY.", and the red "Bắt đầu học" button.
const CAT_ZONE = {
  x0: 0.448,
  y0: 0.175,
  x1: 0.978,
  y1: 0.976
};

function isPointInsideCatSilhouette(nx: number, ny: number): boolean {
  // Outside overall cat bounding box
  if (nx < CAT_ZONE.x0 || nx > CAT_ZONE.x1 || ny < CAT_ZONE.y0 || ny > CAT_ZONE.y1) {
    return false;
  }
  // Exclude upper-left mug & blank area left of whiskers (keep red coffee mug intact)
  if (nx < 0.525 && ny < 0.595) {
    return false;
  }
  // Exclude lower-left laptop keyboard & papers beneath the cat's paws
  if (nx < 0.57 && ny > 0.795) {
    return false;
  }
  if (nx < 0.495 && ny > 0.755) {
    return false;
  }
  return true;
}

function easeOutCubic(t: number): number {
  const inv = 1 - Math.max(0, Math.min(1, t));
  return 1 - inv * inv * inv;
}

function rgbToHex(r: number, g: number, b: number): string {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

export const CoverCatParticles: React.FC<CoverCatParticlesProps> = ({
  src,
  fallbackSrc,
  alt,
  className = 'w-full h-auto object-contain block select-none'
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [resolvedSrc, setResolvedSrc] = useState<string>(src);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [useStaticFallback, setUseStaticFallback] = useState<boolean>(false);
  const [isCanvasReady, setIsCanvasReady] = useState<boolean>(false);
  const [isHoveringCat, setIsHoveringCat] = useState<boolean>(false);

  // Sync external src changes
  useEffect(() => {
    setResolvedSrc(src);
    setUseStaticFallback(false);
    setIsCanvasReady(false);
  }, [src]);

  // Listen for prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    setPrefersReducedMotion(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || useStaticFallback) {
      setIsCanvasReady(false);
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setUseStaticFallback(true);
      return;
    }

    let isDisposed = false;
    let rafId: number | null = null;
    let img: HTMLImageElement | null = null;

    let displayWidth = 0;
    let displayHeight = 0;
    let dpr = 1;
    let tiles: FragmentTile[] = [];
    let catBounds: CatRegionMetrics = {
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      centerX: 0,
      centerY: 0
    };

    // Cached offscreen pixel sample for background detection
    let sampledPixels: Uint8ClampedArray | null = null;
    let sampleW = 0;
    let sampleH = 0;
    let bgParchmentRgb: [number, number, number] = [244, 235, 218];
    let bgDeskRgb: [number, number, number] = [197, 179, 155];
    let deskHorizonFrac = 0.678;

    // Animation phase & timing
    let phase: 'revealing' | 'interactive' | 'idle' = 'revealing';
    let revealStartTime = 0;
    let lastFrameTime = 0;
    let hasDrawnFirstFrame = false;

    // Pointer state (desktop hover physics strictly within cat bounds)
    const pointer = {
      active: false,
      x: -9999,
      y: -9999
    };

    const isDesktopFinePointer = () => {
      if (typeof window === 'undefined') return false;
      const fine =
        !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      return fine && displayWidth >= 640;
    };

    const sampleImageBackdrop = (loadedImg: HTMLImageElement) => {
      try {
        sampleW = 240;
        sampleH = Math.max(80, Math.round((loadedImg.naturalHeight / loadedImg.naturalWidth) * sampleW));
        const off = document.createElement('canvas');
        off.width = sampleW;
        off.height = sampleH;
        const offCtx = off.getContext('2d', { willReadFrequently: true });
        if (!offCtx) return;
        offCtx.drawImage(loadedImg, 0, 0, sampleW, sampleH);
        const data = offCtx.getImageData(0, 0, sampleW, sampleH).data;
        sampledPixels = data;

        const readPixel = (fx: number, fy: number): [number, number, number] => {
          const px = Math.max(0, Math.min(sampleW - 1, Math.floor(fx * sampleW)));
          const py = Math.max(0, Math.min(sampleH - 1, Math.floor(fy * sampleH)));
          const idx = (py * sampleW + px) * 4;
          return [data[idx], data[idx + 1], data[idx + 2]];
        };

        // Sample clean parchment above cat ears and clean desk tan at far-left strip
        bgParchmentRgb = readPixel(0.5, 0.16);
        bgDeskRgb = readPixel(0.04, 0.78);

        // Detect exact desk horizon row along x = 3.5%
        const colX = Math.floor(0.035 * sampleW);
        let bestY = Math.floor(0.678 * sampleH);
        let bestDiff = 0;
        const startRow = Math.floor(0.58 * sampleH);
        const endRow = Math.floor(0.76 * sampleH);
        for (let y = startRow; y < endRow; y++) {
          const iTop = ((y - 1) * sampleW + colX) * 4;
          const iBot = ((y + 1) * sampleW + colX) * 4;
          const diff =
            Math.abs(data[iTop] - data[iBot]) +
            Math.abs(data[iTop + 1] - data[iBot + 1]) +
            Math.abs(data[iTop + 2] - data[iBot + 2]);
          if (diff > bestDiff) {
            bestDiff = diff;
            bestY = y;
          }
        }
        if (bestDiff > 24) {
          deskHorizonFrac = bestY / sampleH;
        }
      } catch {
        sampledPixels = null;
      }
    };

    const isTileForeground = (nx0: number, ny0: number, nx1: number, ny1: number): boolean => {
      const cx = (nx0 + nx1) * 0.5;
      const cy = (ny0 + ny1) * 0.5;
      if (!isPointInsideCatSilhouette(cx, cy)) return false;

      if (!sampledPixels || sampleW === 0 || sampleH === 0) {
        return true;
      }

      const xStart = Math.max(0, Math.floor(nx0 * sampleW));
      const xEnd = Math.min(sampleW - 1, Math.ceil(nx1 * sampleW));
      const yStart = Math.max(0, Math.floor(ny0 * sampleH));
      const yEnd = Math.min(sampleH - 1, Math.ceil(ny1 * sampleH));

      let nonBgCount = 0;
      let totalCount = 0;

      for (let py = yStart; py <= yEnd; py++) {
        const refBg = py / sampleH < deskHorizonFrac ? bgParchmentRgb : bgDeskRgb;
        for (let px = xStart; px <= xEnd; px++) {
          const idx = (py * sampleW + px) * 4;
          const dr = Math.abs(sampledPixels[idx] - refBg[0]);
          const dg = Math.abs(sampledPixels[idx + 1] - refBg[1]);
          const db = Math.abs(sampledPixels[idx + 2] - refBg[2]);
          // Distance from parchment/desk backdrop indicates ink, fur, eyes, red zig-zag, or chair
          if (dr + dg + db > 52) {
            nonBgCount++;
          }
          totalCount++;
        }
      }

      return totalCount > 0 && nonBgCount / totalCount >= 0.08;
    };

    const assignRandomScatter = (tileList: FragmentTile[], w: number, h: number) => {
      const spreadX = w * 0.42;
      const spreadY = h * 0.48;
      const maxDist = Math.hypot(
        (catBounds.right - catBounds.left) * 0.6,
        (catBounds.bottom - catBounds.top) * 0.6
      );

      for (let i = 0; i < tileList.length; i++) {
        const t = tileList[i];
        const dx = t.homeX - catBounds.centerX;
        const dy = t.homeY - catBounds.centerY;
        const distNorm = Math.min(1, Math.hypot(dx, dy) / Math.max(1, maxDist));
        const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.35;
        const radialBoost = 0.35 + Math.random() * 0.85;

        t.startX = t.homeX + Math.cos(angle) * spreadX * radialBoost + (Math.random() - 0.5) * w * 0.14;
        t.startY = t.homeY + Math.sin(angle) * spreadY * radialBoost + (Math.random() - 0.5) * h * 0.16;
        // True 3D Z depth: mix of deep background (-460) and foreground pop (+260)
        t.startZ = (Math.random() - 0.58) * 680;
        t.startRotZ = (Math.random() - 0.5) * Math.PI * 1.1;
        t.startRotX = (Math.random() - 0.5) * 1.25;
        t.startRotY = (Math.random() - 0.5) * 1.25;
        // Smooth organic stagger (0..0.22 of total duration)
        t.delayFrac = Math.min(0.22, distNorm * 0.12 + Math.random() * 0.1);

        t.x = t.startX;
        t.y = t.startY;
        t.z = t.startZ;
        t.rotZ = t.startRotZ;
        t.rotX = t.startRotX;
        t.rotY = t.startRotY;
        t.vx = 0;
        t.vy = 0;
        t.vz = 0;
        t.vRotZ = 0;
        t.vRotX = 0;
        t.vRotY = 0;
      }
    };

    const buildTiles = (loadedImg: HTMLImageElement, preserveSettled: boolean) => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10) return;

      const aspect = loadedImg.naturalHeight / loadedImg.naturalWidth;
      displayWidth = rect.width;
      displayHeight = Math.round(rect.width * aspect);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.max(1, Math.round(displayWidth * dpr));
      canvas.height = Math.max(1, Math.round(displayHeight * dpr));

      const isMobile = displayWidth < 768;
      // Target ~350–500 active foreground tiles on desktop, ~120–180 on mobile
      const cols = isMobile ? 16 : 26;
      const rows = isMobile ? 15 : 25;

      const zoneW = CAT_ZONE.x1 - CAT_ZONE.x0;
      const zoneH = CAT_ZONE.y1 - CAT_ZONE.y0;
      const stepNx = zoneW / cols;
      const stepNy = zoneH / rows;

      const parchmentFill = rgbToHex(bgParchmentRgb[0], bgParchmentRgb[1], bgParchmentRgb[2]);
      const deskFill = rgbToHex(bgDeskRgb[0], bgDeskRgb[1], bgDeskRgb[2]);

      const nextTiles: FragmentTile[] = [];
      let minX = displayWidth;
      let minY = displayHeight;
      let maxX = 0;
      let maxY = 0;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const nx0 = CAT_ZONE.x0 + c * stepNx;
          const ny0 = CAT_ZONE.y0 + r * stepNy;
          const nx1 = nx0 + stepNx;
          const ny1 = ny0 + stepNy;

          if (!isTileForeground(nx0, ny0, nx1, ny1)) continue;

          const dw = stepNx * displayWidth;
          const dh = stepNy * displayHeight;
          const homeX = nx0 * displayWidth + dw * 0.5;
          const homeY = ny0 * displayHeight + dh * 0.5;

          const centerNy = (ny0 + ny1) * 0.5;
          const bgFill = centerNy < deskHorizonFrac ? parchmentFill : deskFill;

          minX = Math.min(minX, homeX - dw * 0.5);
          minY = Math.min(minY, homeY - dh * 0.5);
          maxX = Math.max(maxX, homeX + dw * 0.5);
          maxY = Math.max(maxY, homeY + dh * 0.5);

          nextTiles.push({
            sx: nx0 * loadedImg.naturalWidth,
            sy: ny0 * loadedImg.naturalHeight,
            sw: stepNx * loadedImg.naturalWidth,
            sh: stepNy * loadedImg.naturalHeight,
            homeX,
            homeY,
            dw,
            dh,
            bgFill,
            startX: homeX,
            startY: homeY,
            startZ: 0,
            startRotZ: 0,
            startRotX: 0,
            startRotY: 0,
            delayFrac: 0,
            x: homeX,
            y: homeY,
            z: 0,
            rotZ: 0,
            rotX: 0,
            rotY: 0,
            vx: 0,
            vy: 0,
            vz: 0,
            vRotZ: 0,
            vRotX: 0,
            vRotY: 0,
            zSign: Math.random() > 0.3 ? 1 : -0.65,
            rotDir: Math.random() > 0.5 ? 1 : -1
          });
        }
      }

      if (nextTiles.length > 0) {
        catBounds = {
          left: Math.max(0, minX - 8),
          top: Math.max(0, minY - 8),
          right: Math.min(displayWidth, maxX + 8),
          bottom: Math.min(displayHeight, maxY + 8),
          centerX: (minX + maxX) * 0.5,
          centerY: (minY + maxY) * 0.5
        };
      } else {
        catBounds = {
          left: CAT_ZONE.x0 * displayWidth,
          top: CAT_ZONE.y0 * displayHeight,
          right: CAT_ZONE.x1 * displayWidth,
          bottom: CAT_ZONE.y1 * displayHeight,
          centerX: ((CAT_ZONE.x0 + CAT_ZONE.x1) * 0.5) * displayWidth,
          centerY: ((CAT_ZONE.y0 + CAT_ZONE.y1) * 0.5) * displayHeight
        };
      }

      tiles = nextTiles;
      if (!preserveSettled) {
        assignRandomScatter(tiles, displayWidth, displayHeight);
      }
    };

    const drawFrame = (now: number) => {
      if (isDisposed || !img || displayWidth <= 0 || displayHeight <= 0) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - (lastFrameTime || now)) / 1000));
      lastFrameTime = now;

      let stillMoving = false;

      if (phase === 'revealing') {
        const elapsed = now - revealStartTime;
        const rawProgress = Math.min(1, elapsed / REVEAL_DURATION_MS);

        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          const localP = Math.max(0, Math.min(1, (rawProgress - t.delayFrac) / (1 - t.delayFrac)));
          const eased = easeOutCubic(localP);
          const inv = 1 - eased;

          t.x = t.homeX + (t.startX - t.homeX) * inv;
          t.y = t.homeY + (t.startY - t.homeY) * inv;
          t.z = t.startZ * inv;
          t.rotZ = t.startRotZ * inv;
          t.rotX = t.startRotX * inv;
          t.rotY = t.startRotY * inv;
        }

        if (rawProgress >= 1) {
          for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            t.x = t.homeX;
            t.y = t.homeY;
            t.z = 0;
            t.rotZ = 0;
            t.rotX = 0;
            t.rotY = 0;
          }
          phase = pointer.active ? 'interactive' : 'idle';
          stillMoving = phase === 'interactive';
        } else {
          stillMoving = true;
        }
      } else if (phase === 'interactive') {
        const repelRadius = Math.max(85, Math.min(145, displayWidth * 0.115));
        const maxPushXY = Math.max(38, Math.min(72, displayWidth * 0.056));
        const maxPushZ = 185;
        const stiffness = 145;
        const damping = 13.5;

        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          let targetX = t.homeX;
          let targetY = t.homeY;
          let targetZ = 0;
          let targetRotZ = 0;
          let targetRotX = 0;
          let targetRotY = 0;

          if (pointer.active) {
            const dx = t.homeX - pointer.x;
            const dy = t.homeY - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < repelRadius) {
              const norm = 1 - dist / repelRadius;
              const strength = norm * norm;
              const invDist = dist > 0.001 ? 1 / dist : 1;
              const nx = dist > 0.001 ? dx * invDist : Math.cos(i);
              const ny = dist > 0.001 ? dy * invDist : Math.sin(i);

              targetX = t.homeX + nx * maxPushXY * strength;
              targetY = t.homeY + ny * maxPushXY * strength;
              targetZ = maxPushZ * strength * t.zSign;
              targetRotZ = strength * 0.42 * t.rotDir;
              targetRotX = -ny * strength * 0.65;
              targetRotY = nx * strength * 0.65;
            }
          }

          // Smooth spring integration
          t.vx += (targetX - t.x) * stiffness * dt;
          t.vy += (targetY - t.y) * stiffness * dt;
          t.vz += (targetZ - t.z) * stiffness * dt;
          t.vRotZ += (targetRotZ - t.rotZ) * stiffness * dt;
          t.vRotX += (targetRotX - t.rotX) * stiffness * dt;
          t.vRotY += (targetRotY - t.rotY) * stiffness * dt;

          const dampFactor = Math.exp(-damping * dt);
          t.vx *= dampFactor;
          t.vy *= dampFactor;
          t.vz *= dampFactor;
          t.vRotZ *= dampFactor;
          t.vRotX *= dampFactor;
          t.vRotY *= dampFactor;

          t.x += t.vx * dt;
          t.y += t.vy * dt;
          t.z += t.vz * dt;
          t.rotZ += t.vRotZ * dt;
          t.rotX += t.vRotX * dt;
          t.rotY += t.vRotY * dt;

          const disp =
            Math.abs(t.x - t.homeX) +
            Math.abs(t.y - t.homeY) +
            Math.abs(t.z) * 0.25 +
            Math.abs(t.rotZ) * 18;
          const speed = Math.abs(t.vx) + Math.abs(t.vy) + Math.abs(t.vz) * 0.25;

          if (disp > 0.12 || speed > 0.35) {
            stillMoving = true;
          } else if (!pointer.active) {
            t.x = t.homeX;
            t.y = t.homeY;
            t.z = 0;
            t.rotZ = 0;
            t.rotX = 0;
            t.rotY = 0;
            t.vx = 0;
            t.vy = 0;
            t.vz = 0;
            t.vRotZ = 0;
            t.vRotX = 0;
            t.vRotY = 0;
          }
        }

        if (!pointer.active && !stillMoving) {
          phase = 'idle';
        }
      }

      // Render pass
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, displayWidth, displayHeight);

      // 1. Always render crisp intact cover artwork (text, button, mug, papers, borders stay 100% untouched)
      ctx.drawImage(img, 0, 0, displayWidth, displayHeight);

      // 2. When revealing or hovering/springing, mask out the cat tiles' home slots cleanly and draw 3D fragments
      if (phase !== 'idle') {
        const focalLength = Math.max(displayWidth, displayHeight) * 0.95;

        // Paint clean backdrop over displaced cat tile footprints so no duplicate static cat shows underneath
        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          const isDisplaced =
            phase === 'revealing' ||
            Math.abs(t.x - t.homeX) > 0.18 ||
            Math.abs(t.y - t.homeY) > 0.18 ||
            Math.abs(t.z) > 0.5;
          if (!isDisplaced) continue;

          ctx.fillStyle = t.bgFill;
          ctx.fillRect(t.homeX - t.dw * 0.5 - 0.6, t.homeY - t.dh * 0.5 - 0.6, t.dw + 1.2, t.dh + 1.2);
        }

        // Depth-sort tiles back-to-front (painter's algorithm)
        const sortedIndices = tiles.map((_, idx) => idx);
        sortedIndices.sort((a, b) => tiles[a].z - tiles[b].z);

        for (let k = 0; k < sortedIndices.length; k++) {
          const t = tiles[sortedIndices[k]];
          const isDisplaced =
            phase === 'revealing' ||
            Math.abs(t.x - t.homeX) > 0.18 ||
            Math.abs(t.y - t.homeY) > 0.18 ||
            Math.abs(t.z) > 0.5;

          if (!isDisplaced) {
            continue;
          }

          // 3D perspective projection around cat center
          const denom = Math.max(120, focalLength - t.z);
          const perspective = focalLength / denom;
          const projX = catBounds.centerX + (t.x - catBounds.centerX) * perspective;
          const projY = catBounds.centerY + (t.y - catBounds.centerY) * perspective;

          // Subtle 3D tilt compression along X/Y axes
          const tiltScaleX = Math.max(0.28, Math.cos(t.rotY));
          const tiltScaleY = Math.max(0.28, Math.cos(t.rotX));

          // Fade-in softly from far/near scatter during early reveal
          const distFromOrigin = Math.hypot(t.x - t.homeX, t.y - t.homeY) + Math.abs(t.z) * 0.4;
          const alpha = Math.max(0.18, Math.min(1, 1 - Math.max(0, distFromOrigin - 180) / 540));

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(projX, projY);
          if (Math.abs(t.rotZ) > 0.001) {
            ctx.rotate(t.rotZ);
          }
          ctx.scale(perspective * tiltScaleX, perspective * tiltScaleY);

          // Subtle vintage ink elevation shadow while floating in 3D space
          const lift = Math.min(1, Math.abs(t.z) / 140);
          if (lift > 0.05) {
            ctx.shadowColor = `rgba(24, 22, 20, ${(0.24 * lift).toFixed(3)})`;
            ctx.shadowBlur = 7 * lift;
            ctx.shadowOffsetX = 2.5 * lift;
            ctx.shadowOffsetY = 3.5 * lift;
          }

          // Slice exact source fragment onto canvas
          ctx.drawImage(
            img,
            t.sx,
            t.sy,
            t.sw,
            t.sh,
            -t.dw * 0.5 - 0.35,
            -t.dh * 0.5 - 0.35,
            t.dw + 0.7,
            t.dh + 0.7
          );
          ctx.restore();
        }
      }

      ctx.restore();

      if (!hasDrawnFirstFrame) {
        hasDrawnFirstFrame = true;
        setIsCanvasReady(true);
      }

      if (stillMoving || (phase === 'interactive' && pointer.active)) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = null;
      }
    };

    const ensureLoopRunning = () => {
      if (isDisposed || rafId !== null) return;
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const startReveal = () => {
      if (isDisposed || !img || tiles.length === 0) return;
      // Cancel any queued frame so replay never overlaps animations
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      pointer.active = false;
      assignRandomScatter(tiles, displayWidth, displayHeight);
      phase = 'revealing';
      revealStartTime = performance.now();
      lastFrameTime = revealStartTime;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const isInsideCatBounds = (x: number, y: number): boolean => {
      if (displayWidth <= 0 || displayHeight <= 0) return false;
      return isPointInsideCatSilhouette(x / displayWidth, y / displayHeight);
    };

    const handlePointerMove = (e: MouseEvent) => {
      if (!isDesktopFinePointer()) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (isInsideCatBounds(x, y)) {
        pointer.active = true;
        pointer.x = x;
        pointer.y = y;
        setIsHoveringCat(true);
        if (phase === 'idle') {
          phase = 'interactive';
        }
        ensureLoopRunning();
      } else if (pointer.active) {
        pointer.active = false;
        setIsHoveringCat(false);
        if (phase === 'interactive') {
          ensureLoopRunning();
        }
      } else {
        setIsHoveringCat(false);
      }
    };

    const handlePointerLeave = () => {
      if (pointer.active) {
        pointer.active = false;
        setIsHoveringCat(false);
        if (phase === 'interactive') {
          ensureLoopRunning();
        }
      } else {
        setIsHoveringCat(false);
      }
    };

    const handleCanvasClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (isInsideCatBounds(x, y)) {
        startReveal();
      }
    };

    canvas.addEventListener('mousemove', handlePointerMove);
    canvas.addEventListener('mouseleave', handlePointerLeave);
    canvas.addEventListener('click', handleCanvasClick);

    const handleResize = () => {
      if (isDisposed || !img) return;
      const prevWidth = displayWidth;
      const rect = container.getBoundingClientRect();
      if (Math.abs(rect.width - prevWidth) < 2) return;

      const wasSettled = phase === 'idle';
      buildTiles(img, wasSettled);
      if (wasSettled) {
        // Redraw crisp settled frame at new size
        lastFrameTime = performance.now();
        drawFrame(lastFrameTime);
      } else {
        ensureLoopRunning();
      }
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    } else {
      window.addEventListener('resize', handleResize);
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!isDisposed && phase !== 'idle') {
        ensureLoopRunning();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Load exact existing mascot cover asset
    const imageEl = new Image();
    imageEl.decoding = 'async';
    imageEl.onload = () => {
      if (isDisposed) return;
      img = imageEl;
      sampleImageBackdrop(imageEl);
      buildTiles(imageEl, false);
      startReveal();
    };
    imageEl.onerror = () => {
      if (isDisposed) return;
      if (fallbackSrc && resolvedSrc !== fallbackSrc) {
        setResolvedSrc(fallbackSrc);
      } else {
        setUseStaticFallback(true);
      }
    };
    imageEl.src = resolvedSrc;

    return () => {
      isDisposed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener('mousemove', handlePointerMove);
      canvas.removeEventListener('mouseleave', handlePointerLeave);
      canvas.removeEventListener('click', handleCanvasClick);
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener('resize', handleResize);
      }
    };
  }, [resolvedSrc, fallbackSrc, prefersReducedMotion, useStaticFallback]);

  const showInteractiveCanvas = !prefersReducedMotion && !useStaticFallback;

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Static original mascot artwork: preserves exact layout height & instant fallback */}
      <img
        src={resolvedSrc}
        onError={() => {
          if (fallbackSrc && resolvedSrc !== fallbackSrc) {
            setResolvedSrc(fallbackSrc);
          } else {
            setUseStaticFallback(true);
          }
        }}
        alt={alt}
        className={`${className} ${
          showInteractiveCanvas && isCanvasReady ? 'invisible pointer-events-none' : ''
        }`}
      />

      {/* Lightweight HTML5 2D Canvas with 3D perspective fragment projection */}
      {showInteractiveCanvas && (
        <canvas
          ref={canvasRef}
          aria-label={alt}
          title={isHoveringCat ? 'Nhấp vào chú mèo để phát lại hiệu ứng 3D' : undefined}
          className={`absolute inset-0 w-full h-full block select-none transition-opacity duration-150 ${
            isCanvasReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
          } ${isHoveringCat ? 'cursor-pointer' : 'cursor-default'}`}
        />
      )}
    </div>
  );
};
