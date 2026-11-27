import React, { useEffect, useRef, useState, useCallback } from 'react';
import { RotateCcw, Trash2, Compass } from 'lucide-react';
import { VocabItem } from '../data/vocabularyData';

// ============================================================================
// Dynamic CDN Loader for Three.js r128 + OrbitControls (Zero package.json edits)
// ============================================================================
declare global {
  interface Window {
    THREE?: any;
    topojson?: any;
  }
}

const THREE_CDN_URLS = [
  'https://unpkg.com/three@0.128.0/build/three.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
];

const ORBIT_CONTROLS_CDN_URLS = [
  'https://unpkg.com/three@0.128.0/examples/js/controls/OrbitControls.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'
];

// Real-world coastline data (Natural Earth via world-atlas) + TopoJSON decoder
const TOPOJSON_CLIENT_CDN_URLS = [
  'https://unpkg.com/topojson-client@3.1.0/dist/topojson-client.min.js',
  'https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js'
];

// 110m = coarse, engraved-atlas look and tiny download. Swap to land-50m.json for more detail.
const WORLD_LAND_URLS = [
  'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json',
  'https://unpkg.com/world-atlas@2.0.2/land-110m.json'
];

let threeLoadPromise: Promise<any> | null = null;

function loadScriptWithTimeout(url: string, timeoutMs = 10000): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-three-cdn="${url}"]`) as HTMLScriptElement | null;
    if (existing && existing.getAttribute('data-loaded') === 'true') {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-three-cdn', url);

    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        script.remove();
        reject(new Error(`Timeout loading ${url}`));
      }
    }, timeoutMs);

    script.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        script.setAttribute('data-loaded', 'true');
        resolve();
      }
    };

    script.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        script.remove();
        reject(new Error(`Failed loading ${url}`));
      }
    };

    document.head.appendChild(script);
  });
}

async function loadFromCandidates(urls: string[]): Promise<void> {
  let lastError: unknown = null;
  for (const url of urls) {
    try {
      await loadScriptWithTimeout(url);
      return;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('All CDN candidates failed');
}

function probeWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { supported: false, isSoftwareGl: false };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

function loadThreeR128(): Promise<any> {
  if (window.THREE && typeof window.THREE.WebGLRenderer === 'function' && typeof window.THREE.OrbitControls === 'function') {
    return Promise.resolve(window.THREE);
  }
  if (threeLoadPromise) return threeLoadPromise;

  threeLoadPromise = (async () => {
    if (!window.THREE || typeof window.THREE.WebGLRenderer !== 'function') {
      await loadFromCandidates(THREE_CDN_URLS);
    }
    if (!window.THREE || typeof window.THREE.WebGLRenderer !== 'function') {
      throw new Error('Three.js failed to attach to window.THREE');
    }
    if (typeof window.THREE.OrbitControls !== 'function') {
      await loadFromCandidates(ORBIT_CONTROLS_CDN_URLS);
    }
    if (typeof window.THREE.OrbitControls !== 'function') {
      throw new Error('OrbitControls failed to attach to window.THREE');
    }
    return window.THREE;
  })().catch((err) => {
    threeLoadPromise = null;
    throw err;
  });

  return threeLoadPromise;
}

// ============================================================================
// Real World Land Loader (world-atlas TopoJSON -> flat polygon list)
// ============================================================================
// polygons -> rings -> [lon, lat]
type LandPolygons = number[][][][];
// null = ocean only (while loading), 'fallback' = stylized blobs if the CDN fails
type LandInput = LandPolygons | 'fallback' | null;

let landLoadPromise: Promise<LandPolygons> | null = null;

async function fetchJsonWithTimeout(url: string, timeoutMs = 12000): Promise<any> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

function extractPolygons(geo: any, out: LandPolygons = []): LandPolygons {
  if (!geo) return out;
  switch (geo.type) {
    case 'FeatureCollection':
      for (const f of geo.features || []) extractPolygons(f, out);
      break;
    case 'Feature':
      extractPolygons(geo.geometry, out);
      break;
    case 'GeometryCollection':
      for (const g of geo.geometries || []) extractPolygons(g, out);
      break;
    case 'Polygon':
      out.push(geo.coordinates);
      break;
    case 'MultiPolygon':
      for (const p of geo.coordinates || []) out.push(p);
      break;
    default:
      break;
  }
  return out;
}

function loadWorldLand(): Promise<LandPolygons> {
  if (landLoadPromise) return landLoadPromise;

  landLoadPromise = (async () => {
    if (!window.topojson || typeof window.topojson.feature !== 'function') {
      await loadFromCandidates(TOPOJSON_CLIENT_CDN_URLS);
    }
    if (!window.topojson || typeof window.topojson.feature !== 'function') {
      throw new Error('topojson-client failed to attach to window.topojson');
    }

    let topo: any = null;
    let lastError: unknown = null;
    for (const url of WORLD_LAND_URLS) {
      try {
        topo = await fetchJsonWithTimeout(url);
        break;
      } catch (err) {
        lastError = err;
      }
    }
    if (!topo) throw lastError || new Error('Could not load world land data');

    const geo = window.topojson.feature(topo, topo.objects.land);
    const polys = extractPolygons(geo);
    if (polys.length === 0) throw new Error('World land data was empty');
    return polys;
  })().catch((err) => {
    landLoadPromise = null;
    throw err;
  });

  return landLoadPromise;
}

// ============================================================================
// Constants & Palette (MASTER English Vintage Newspaper Aesthetic)
// ============================================================================
const PALETTE = {
  parchment: '#F4EFE6',
  parchmentDeep: '#E6DCC8',
  ink: '#1C1917',
  crimson: '#B32624',
  crimsonDeep: '#841B19',
  brass: '#A67C37',
  brassLight: '#C8A35F'
} as const;

const GLOBE_RADIUS = 1.68;
const MAX_PINS = 15;

// Globe auto-spin: ~7 degrees per second (one full turn in ~51 s)
const AUTO_ROTATE_RAD_PER_SEC = (7 * Math.PI) / 180;

interface OrbitRingSpec {
  id: string;
  radius: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  color: string;
  opacity: number;
  dashSize: number;
  gapSize: number;
}

const ORBIT_RING_SPECS: OrbitRingSpec[] = [
  {
    id: 'orbit-1',
    radius: 2.16,
    rotX: 0.42,
    rotY: 0.18,
    rotZ: 0.28,
    color: PALETTE.brass,
    opacity: 0.78,
    dashSize: 0.12,
    gapSize: 0.065
  },
  {
    id: 'orbit-2',
    radius: 2.42,
    rotX: -0.56,
    rotY: -0.35,
    rotZ: -0.38,
    color: PALETTE.ink,
    opacity: 0.48,
    dashSize: 0.09,
    gapSize: 0.075
  },
  {
    id: 'orbit-3',
    radius: 2.66,
    rotX: 0.92,
    rotY: 0.58,
    rotZ: -0.22,
    color: PALETTE.brass,
    opacity: 0.52,
    dashSize: 0.075,
    gapSize: 0.085
  }
];

interface GlobePin {
  id: string; // word.id
  pinNumber: number;
  word: VocabItem;
  kind: 'surface' | 'orbit';
  pos: [number, number, number];
  normal: [number, number, number];
  createdAt: number;
  phase: number;
}

export interface VocabGlobe3DProps {
  filteredWords: VocabItem[];
  filterKey: string;
  masteredSet: Set<string>;
  selectedWordId: string | null;
  onSelectWord: (word: VocabItem | null) => void;
  seedFiveTrigger: number;
  onPinCountChange?: (count: number) => void;
  onFallbackToGrid: (reason: string) => void;
}

// ============================================================================
// Procedural Vintage Cartographic Texture Generator (Zero External Files)
// Painted in a 1024x512 logical space, rendered at 2x for crisp coastlines.
// Call repaint(land) once real coastline data arrives.
// ============================================================================
const TEXTURE_LOGICAL_W = 1024;
const TEXTURE_LOGICAL_H = 512;
const TEXTURE_SCALE = 2;

function createVintageGlobeTexture(THREE: any, maxAnisotropy: number) {
  const width = TEXTURE_LOGICAL_W;
  const height = TEXTURE_LOGICAL_H;
  const canvas = document.createElement('canvas');
  canvas.width = width * TEXTURE_SCALE;
  canvas.height = height * TEXTURE_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Equirectangular projection: lon -180..180 -> x, lat 90..-90 -> y
  const traceLand = (polys: LandPolygons) => {
    ctx.beginPath();
    for (const poly of polys) {
      for (const ring of poly) {
        for (let i = 0; i < ring.length; i++) {
          const x = ((ring[i][0] + 180) / 360) * width;
          const y = ((90 - ring[i][1]) / 180) * height;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
    }
  };

  const drawRealLand = (polys: LandPolygons) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Antique "water-lining": faint brass ripples hugging every coast
    traceLand(polys);
    ctx.strokeStyle = 'rgba(166, 124, 55, 0.07)';
    for (const w of [8, 5.5, 3]) {
      ctx.lineWidth = w;
      ctx.stroke();
    }

    // Warm parchment-deep land wash
    ctx.fillStyle = 'rgba(218, 203, 174, 0.92)';
    ctx.fill('evenodd');

    // Fine engraved hatching clipped to the landmasses
    ctx.save();
    ctx.clip('evenodd');
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.07)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let x = 0; x <= width + height; x += 3.4) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x - height, height);
    }
    ctx.stroke();
    ctx.restore();

    // Ink coastline
    traceLand(polys);
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.55)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  };

  // Used only if the coastline CDN is unreachable
  const drawFallbackBlobs = () => {
    const blobs = [
      { cx: 0.22, cy: 0.34, rx: 0.11, ry: 0.12 },
      { cx: 0.29, cy: 0.62, rx: 0.06, ry: 0.14 },
      { cx: 0.52, cy: 0.30, rx: 0.09, ry: 0.09 },
      { cx: 0.55, cy: 0.56, rx: 0.075, ry: 0.14 },
      { cx: 0.72, cy: 0.35, rx: 0.14, ry: 0.13 },
      { cx: 0.81, cy: 0.68, rx: 0.065, ry: 0.07 }
    ];
    ctx.save();
    for (const b of blobs) {
      ctx.fillStyle = 'rgba(218, 203, 174, 0.58)';
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.18)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const steps = 36;
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const wobble = 1 + 0.14 * Math.sin(a * 3 + b.cx * 10) + 0.09 * Math.cos(a * 5 + b.cy * 12);
        const px = (b.cx + Math.cos(a) * b.rx * wobble) * width;
        const py = (b.cy + Math.sin(a) * b.ry * wobble) * height;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawCompass = (cx: number, cy: number, size: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(166, 124, 55, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const len = k % 2 === 0 ? size * 1.15 : size * 0.7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
  };

  const paint = (land: LandInput) => {
    ctx.setTransform(TEXTURE_SCALE, 0, 0, TEXTURE_SCALE, 0, 0);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Base warm newsprint parchment gradient (subtle polar warmth)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#E9DFC9');
    bgGrad.addColorStop(0.18, '#F4EFE6');
    bgGrad.addColorStop(0.5, '#F6F1E8');
    bgGrad.addColorStop(0.82, '#F4EFE6');
    bgGrad.addColorStop(1, '#E7DCC4');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle deterministic paper grain & vintage parchment mottling
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 65; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const r = 24 + rand() * 88;
      const radGrad = ctx.createRadialGradient(x, y, 0, x, y, r);
      radGrad.addColorStop(0, 'rgba(166, 124, 55, 0.055)');
      radGrad.addColorStop(1, 'rgba(166, 124, 55, 0)');
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Landmasses: real coastlines, or stylized fallback if the CDN failed
    if (land === 'fallback') {
      drawFallbackBlobs();
    } else if (land && land.length > 0) {
      drawRealLand(land);
    }

    // Fine antique newsprint stipple
    ctx.fillStyle = 'rgba(28, 25, 23, 0.04)';
    for (let i = 0; i < 4200; i++) {
      ctx.fillRect(rand() * width, rand() * height, 1.2, 1.2);
    }

    // Fine cartographic graticule lines etched into parchment (every 15 degrees)
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.11)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 24; i++) {
      const x = (i / 24) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let j = 1; j < 12; j++) {
      const y = (j / 12) * height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Brass Equator & Tropics ruled lines with degree tick marks
    const equatorY = height * 0.5;
    ctx.strokeStyle = 'rgba(166, 124, 55, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, equatorY);
    ctx.lineTo(width, equatorY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(28, 25, 23, 0.35)';
    ctx.lineWidth = 1;
    for (let t = 0; t < 72; t++) {
      const tx = (t / 72) * width;
      const tickH = t % 6 === 0 ? 7 : 3.5;
      ctx.beginPath();
      ctx.moveTo(tx, equatorY - tickH);
      ctx.lineTo(tx, equatorY + tickH);
      ctx.stroke();
    }

    // Dashed Tropics of Cancer & Capricorn
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(179, 38, 36, 0.28)';
    ctx.lineWidth = 1.2;
    const tropicOffset = (23.5 / 180) * height;
    for (const ty of [equatorY - tropicOffset, equatorY + tropicOffset]) {
      ctx.beginPath();
      ctx.moveTo(0, ty);
      ctx.lineTo(width, ty);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle compass rose engravings (all three sit in open ocean on the real map)
    drawCompass(width * 0.40, height * 0.56, 20); // South Atlantic
    drawCompass(width * 0.88, height * 0.46, 18); // West Pacific
    drawCompass(width * 0.12, height * 0.50, 16); // Central Pacific
  };

  paint(null);

  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = Math.min(maxAnisotropy || 4, 8);
  texture.needsUpdate = true;

  return {
    texture,
    repaint: (land: LandInput) => {
      paint(land);
      texture.needsUpdate = true;
    }
  };
}

// ============================================================================
// Wireframe Latitude/Longitude Helper
// (15 degree steps in both directions so it lines up with the texture graticule)
// ============================================================================
function createLatLonWireframe(THREE: any, radius: number) {
  const positions: number[] = [];
  const segs = 72;

  // Parallels every 15 degrees
  for (let latDeg = -75; latDeg <= 75; latDeg += 15) {
    if (latDeg === 0) continue; // Equator gets its own brass ring
    const phi = ((90 - latDeg) * Math.PI) / 180;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let i = 0; i < segs; i++) {
      const t1 = (i / segs) * Math.PI * 2;
      const t2 = ((i + 1) / segs) * Math.PI * 2;
      positions.push(
        radius * sinPhi * Math.cos(t1),
        radius * cosPhi,
        radius * sinPhi * Math.sin(t1),
        radius * sinPhi * Math.cos(t2),
        radius * cosPhi,
        radius * sinPhi * Math.sin(t2)
      );
    }
  }

  // Meridians every 15 degrees
  for (let lonDeg = 0; lonDeg < 360; lonDeg += 15) {
    const theta = (lonDeg * Math.PI) / 180;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    for (let j = 0; j < segs / 2; j++) {
      const p1 = (j / (segs / 2)) * Math.PI;
      const p2 = ((j + 1) / (segs / 2)) * Math.PI;
      positions.push(
        radius * Math.sin(p1) * cosT,
        radius * Math.cos(p1),
        radius * Math.sin(p1) * sinT,
        radius * Math.sin(p2) * cosT,
        radius * Math.cos(p2),
        radius * Math.sin(p2) * sinT
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: new THREE.Color(PALETTE.ink),
    transparent: true,
    opacity: 0.2
  });
  return new THREE.LineSegments(geo, mat);
}

function createDashedCircleLine(THREE: any, spec: OrbitRingSpec) {
  const segments = 128;
  const pts: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(Math.cos(a) * spec.radius, 0, Math.sin(a) * spec.radius);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const mat = new THREE.LineDashedMaterial({
    color: new THREE.Color(spec.color),
    dashSize: spec.dashSize,
    gapSize: spec.gapSize,
    transparent: true,
    opacity: spec.opacity
  });
  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();
  return line;
}

// ============================================================================
// Component
// ============================================================================
export const VocabGlobe3D: React.FC<VocabGlobe3DProps> = ({
  filteredWords,
  filterKey,
  masteredSet,
  selectedWordId,
  onSelectWord,
  seedFiveTrigger,
  onPinCountChange,
  onFallbackToGrid
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const leaderElsRef = useRef<Record<string, SVGLineElement | null>>({});

  const [isLoadingEngine, setIsLoadingEngine] = useState(true);
  const [pins, setPins] = useState<GlobePin[]>([]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Mutable refs for WebGL loop & callbacks so state changes never reset WebGL
  const filteredWordsRef = useRef<VocabItem[]>(filteredWords);
  const pinsRef = useRef<GlobePin[]>(pins);
  const selectedWordIdRef = useRef<string | null>(selectedWordId);
  const masteredSetRef = useRef<Set<string>>(masteredSet);
  const onSelectWordRef = useRef(onSelectWord);
  const onFallbackRef = useRef(onFallbackToGrid);
  const pinCounterRef = useRef<number>(0);

  // Scene refs for imperative pin sync / camera reset / seeding
  const sceneCtxRef = useRef<{
    THREE: any;
    scene: any;
    camera: any;
    controls: any;
    pinsGroup: any;
    pinMeshes: Map<string, any>;
    sharedPinAssets: {
      waxGeo: any;
      rimGeo: any;
      studGeo: any;
      haloGeo: any;
      hitGeo: any;
      waxMat: any;
      waxSelectedMat: any;
      waxMasteredMat: any;
      rimMat: any;
      studMat: any;
      haloMat: any;
      hitMat: any;
    };
    orbitGroups: { group: any; spec: OrbitRingSpec }[];
    resetCamera: () => void;
    syncPinMeshes: (nextPins: GlobePin[]) => void;
  } | null>(null);

  filteredWordsRef.current = filteredWords;
  pinsRef.current = pins;
  selectedWordIdRef.current = selectedWordId;
  masteredSetRef.current = masteredSet;
  onSelectWordRef.current = onSelectWord;
  onFallbackRef.current = onFallbackToGrid;

  useEffect(() => {
    onPinCountChange?.(pins.length);
  }, [pins.length, onPinCountChange]);

  // Brief auto-clearing status notice (e.g. when filtered pool is exhausted)
  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  // Helper: add pins with FIFO cap of MAX_PINS (15)
  const commitPins = useCallback((updater: (prev: GlobePin[]) => GlobePin[]) => {
    setPins((prev) => {
      const next = updater(prev);
      const capped = next.length > MAX_PINS ? next.slice(next.length - MAX_PINS) : next;
      pinsRef.current = capped;
      sceneCtxRef.current?.syncPinMeshes(capped);
      return capped;
    });
  }, []);

  // Synchronize pins when filters/tab/search/shuffle change
  const prevFilterKeyRef = useRef<string>(filterKey);
  useEffect(() => {
    const prevKey = prevFilterKeyRef.current;
    if (prevKey === filterKey) return;
    prevFilterKeyRef.current = filterKey;

    const allowedIds = new Set(filteredWords.map((w) => w.id));
    const currentPins = pinsRef.current;

    const prevShuffle = prevKey.split('|shuffle:')[1] || '';
    const nextShuffle = filterKey.split('|shuffle:')[1] || '';
    const shuffleChanged = prevShuffle !== nextShuffle;

    if (currentPins.length > 0) {
      const nextPins = shuffleChanged
        ? []
        : currentPins.filter((p) => allowedIds.has(p.id));
      if (nextPins.length !== currentPins.length || shuffleChanged) {
        pinsRef.current = nextPins;
        setPins(nextPins);
        sceneCtxRef.current?.syncPinMeshes(nextPins);
      }

      if (selectedWordIdRef.current && !nextPins.some((p) => p.id === selectedWordIdRef.current)) {
        onSelectWordRef.current(nextPins[nextPins.length - 1]?.word || null);
      }
    } else if (selectedWordIdRef.current && !allowedIds.has(selectedWordIdRef.current)) {
      onSelectWordRef.current(null);
    }
  }, [filterKey, filteredWords]);

  // Helper: pick N unused words from currently filtered vocabulary array
  const pickUnusedWords = useCallback((count: number, currentPins: GlobePin[]): VocabItem[] => {
    const usedIds = new Set(currentPins.map((p) => p.id));
    const available = filteredWordsRef.current.filter((w) => !usedIds.has(w.id));
    if (available.length === 0) return [];
    const pool = [...available];
    const picked: VocabItem[] = [];
    const take = Math.min(count, pool.length);
    for (let i = 0; i < take; i++) {
      const randIdx = Math.floor(Math.random() * pool.length);
      picked.push(pool[randIdx]);
      pool.splice(randIdx, 1);
    }
    return picked;
  }, []);

  // Triggered by parent "[ Gieo ngẫu nhiên 5 từ ]" button
  const lastSeedTriggerRef = useRef<number>(seedFiveTrigger);
  useEffect(() => {
    if (seedFiveTrigger === lastSeedTriggerRef.current) return;
    lastSeedTriggerRef.current = seedFiveTrigger;

    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const picked = pickUnusedWords(5, pinsRef.current);
    if (picked.length === 0) {
      setStatusNotice(
        filteredWordsRef.current.length === 0
          ? 'Không có từ vựng nào trong bộ lọc hiện tại.'
          : 'Tất cả từ trong bộ lọc hiện tại đã được ghim trên bản đồ.'
      );
      return;
    }

    const { THREE, camera } = ctx;
    // Build orthonormal basis facing the current camera so seeded pins are pleasantly visible & distributed
    const camDir = camera.position.clone().normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(worldUp, camDir);
    if (right.lengthSq() < 0.001) right.set(1, 0, 0);
    else right.normalize();
    const up = new THREE.Vector3().crossVectors(camDir, right).normalize();

    const now = performance.now();
    const newPins: GlobePin[] = [];
    const existingPositions = pinsRef.current.map(
      (p) => new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2])
    );

    picked.forEach((word, idx) => {
      // Place 4 words across visible globe hemisphere + 1 word on a dashed orbital ring for rich depth
      const useOrbit = idx === 4 && ctx.orbitGroups.length > 0;
      let posVec: any;
      let normVec: any;
      let kind: 'surface' | 'orbit' = 'surface';

      if (useOrbit) {
        const chosenOrbit = ctx.orbitGroups[Math.floor(Math.random() * ctx.orbitGroups.length)];
        const angle = Math.random() * Math.PI * 2;
        const localPt = new THREE.Vector3(
          Math.cos(angle) * chosenOrbit.spec.radius,
          0,
          Math.sin(angle) * chosenOrbit.spec.radius
        );
        chosenOrbit.group.updateMatrixWorld(true);
        posVec = localPt.applyMatrix4(chosenOrbit.group.matrixWorld);
        // Flip to camera-facing side if behind the globe
        if (posVec.dot(camDir) < 0) {
          posVec.negate();
        }
        normVec = posVec.clone().normalize();
        kind = 'orbit';
      } else {
        // Stratified spherical candidates favoring non-overlapping spread
        let bestVec = new THREE.Vector3();
        let bestMinDist = -1;
        for (let attempt = 0; attempt < 18; attempt++) {
          const sectorAngle =
            ((idx + 0.5) / Math.max(1, Math.min(picked.length, 4))) * Math.PI * 2 +
            (Math.random() - 0.5) * 0.9;
          const polarFromCam = 0.28 + Math.random() * 0.82; // ~16° to ~63° from front center
          const sinP = Math.sin(polarFromCam);
          const cosP = Math.cos(polarFromCam);
          const candidate = new THREE.Vector3()
            .addScaledVector(camDir, cosP)
            .addScaledVector(right, sinP * Math.cos(sectorAngle))
            .addScaledVector(up, sinP * Math.sin(sectorAngle))
            .normalize()
            .multiplyScalar(GLOBE_RADIUS);

          let minDist = Infinity;
          for (const ep of existingPositions) {
            const d = candidate.distanceTo(ep);
            if (d < minDist) minDist = d;
          }
          if (minDist > bestMinDist) {
            bestMinDist = minDist;
            bestVec = candidate;
          }
        }
        posVec = bestVec;
        normVec = bestVec.clone().normalize();
      }

      existingPositions.push(posVec);
      pinCounterRef.current += 1;
      newPins.push({
        id: word.id,
        pinNumber: pinCounterRef.current,
        word,
        kind,
        pos: [posVec.x, posVec.y, posVec.z],
        normal: [normVec.x, normVec.y, normVec.z],
        createdAt: now + idx * 70,
        phase: Math.random() * Math.PI * 2
      });
    });

    commitPins((prev) => [...prev, ...newPins]);
    onSelectWordRef.current(newPins[0].word);
  }, [seedFiveTrigger, pickUnusedWords, commitPins]);

  const handleClearPins = useCallback(() => {
    pinsRef.current = [];
    setPins([]);
    sceneCtxRef.current?.syncPinMeshes([]);
    onSelectWordRef.current(null);
  }, []);

  const handleResetView = useCallback(() => {
    sceneCtxRef.current?.resetCamera();
  }, []);

  // ==========================================================================
  // Main WebGL Lifecycle Effect (Initialized Once on Mount, Full Cleanup)
  // ==========================================================================
  useEffect(() => {
    let disposed = false;
    let frameId = 0;
    let isTimerId = false;
    let resizeObserver: ResizeObserver | null = null;
    let cleanupDomListeners: (() => void) | null = null;
    let renderer: any = null;
    let controls: any = null;
    let scene: any = null;

    const webglProbe = probeWebGL();
    if (!webglProbe.supported) {
      onFallbackRef.current('Trình duyệt hiện không hỗ trợ WebGL.');
      return;
    }

    const isSoftwareGl = webglProbe.isSoftwareGl;

    const initScene = async () => {
      let THREE: any;
      try {
        THREE = await loadThreeR128();
      } catch (err) {
        if (!disposed) {
          onFallbackRef.current(
            err instanceof Error ? err.message : 'Không thể tải thư viện 3D từ CDN.'
          );
        }
        return;
      }

      if (disposed || !canvasMountRef.current) return;

      const mountEl = canvasMountRef.current;
      const initW = Math.max(300, mountEl.clientWidth || 640);
      const initH = Math.max(420, mountEl.clientHeight || 560);

      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          alpha: true,
          powerPreference: 'high-performance'
        });
      } catch {
        if (!disposed) {
          onFallbackRef.current('Không thể khởi tạo WebGLRenderer.');
        }
        return;
      }

      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(initW, initH);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.style.cursor = 'grab';
      mountEl.innerHTML = '';
      mountEl.appendChild(renderer.domElement);

      scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 100);
      const INITIAL_CAM_POS = new THREE.Vector3(0.55, 1.35, 6.25);
      camera.position.copy(INITIAL_CAM_POS);

      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.065;
      controls.enablePan = false;
      controls.enableZoom = true;
      controls.rotateSpeed = 0.72;
      controls.zoomSpeed = 0.85;
      controls.minDistance = 3.2;
      controls.maxDistance = 9.5;
      controls.target.set(0, 0, 0);
      controls.update();

      // Always-on spin. OrbitControls r128 pauses it while the user drags and resumes right after.
      // The per-update angle is frame-based in r128, so the speed is rescaled every tick from real elapsed time.
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0;

      // Warm Editorial Studio Lighting Rig.
      // The directional lights live in a rig that follows the camera orientation, so the globe keeps the
      // same soft studio lighting while it spins (instead of one side going dark as the view orbits).
      const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xcab897, 0.88);
      scene.add(hemiLight);

      const lightRig = new THREE.Group();
      scene.add(lightRig);

      const keyLight = new THREE.DirectionalLight(0xfff6e5, 0.78);
      keyLight.position.set(5.5, 6.5, 6.0);
      lightRig.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xe9dcc2, 0.36);
      fillLight.position.set(-5.0, -2.5, 4.0);
      lightRig.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xc8a35f, 0.34);
      rimLight.position.set(-3.0, 4.5, -6.0);
      lightRig.add(rimLight);

      lightRig.quaternion.copy(camera.quaternion);

      // Composite Globe Assembly Group
      const globeAssembly = new THREE.Group();
      scene.add(globeAssembly);

      // 1. Primary Parchment Sphere with Procedural Cartographic Texture
      const maxAniso = renderer.capabilities?.getMaxAnisotropy?.() || 4;
      const globeTextureBundle = createVintageGlobeTexture(THREE, maxAniso);
      const globeTexture = globeTextureBundle ? globeTextureBundle.texture : null;
      const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: globeTexture ? 0xffffff : new THREE.Color(PALETTE.parchment),
        map: globeTexture || null,
        roughness: 0.88,
        metalness: 0.04
      });
      const globeMesh = new THREE.Mesh(sphereGeo, sphereMat);
      globeMesh.userData = { hitKind: 'surface' };
      globeAssembly.add(globeMesh);

      // Real coastlines arrive asynchronously; the globe is already usable (ocean + graticule) meanwhile.
      if (globeTextureBundle) {
        loadWorldLand()
          .then((polys) => {
            if (!disposed) globeTextureBundle.repaint(polys);
          })
          .catch(() => {
            if (!disposed) globeTextureBundle.repaint('fallback');
          });
      }

      // 2. Subtle Latitude / Longitude Wireframe Lines
      const graticule = createLatLonWireframe(THREE, GLOBE_RADIUS * 1.003);
      globeAssembly.add(graticule);

      // 3. Antique Brass Equator & Prime Meridian Accent Rings
      const brassRingMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.brass),
        roughness: 0.36,
        metalness: 0.68
      });
      const equatorGeo = new THREE.TorusGeometry(GLOBE_RADIUS * 1.005, 0.008, 10, 128);
      const equatorRing = new THREE.Mesh(equatorGeo, brassRingMat);
      equatorRing.rotation.x = Math.PI / 2;
      globeAssembly.add(equatorRing);

      const meridianGeo = new THREE.TorusGeometry(GLOBE_RADIUS * 1.005, 0.006, 10, 128);
      const primeMeridianRing = new THREE.Mesh(meridianGeo, brassRingMat);
      globeAssembly.add(primeMeridianRing);

      // 4. Sculpted Brass Polar Axis Finials (North & South)
      const capGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.045, 24);
      const finialStemGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.16, 16);
      const finialOrbGeo = new THREE.SphereGeometry(0.042, 16, 12);
      for (const sign of [1, -1]) {
        const cap = new THREE.Mesh(capGeo, brassRingMat);
        cap.position.y = sign * (GLOBE_RADIUS - 0.005);
        globeAssembly.add(cap);

        const stem = new THREE.Mesh(finialStemGeo, brassRingMat);
        stem.position.y = sign * (GLOBE_RADIUS + 0.08);
        globeAssembly.add(stem);

        const orb = new THREE.Mesh(finialOrbGeo, brassRingMat);
        orb.position.y = sign * (GLOBE_RADIUS + 0.17);
        globeAssembly.add(orb);
      }

      // 5. Outer Vintage Brass Meridian Arc (Decorative Framing Ring)
      const outerCradleGeo = new THREE.TorusGeometry(GLOBE_RADIUS + 0.2, 0.014, 12, 128);
      const outerCradleMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.brass),
        roughness: 0.4,
        metalness: 0.62,
        transparent: true,
        opacity: 0.55
      });
      const outerCradle = new THREE.Mesh(outerCradleGeo, outerCradleMat);
      outerCradle.rotation.y = Math.PI * 0.25;
      globeAssembly.add(outerCradle);

      // 6. Three Tilted Dashed Orbital Rings + Clickable Invisible Hit Toruses
      const orbitHitMeshes: any[] = [];
      const orbitGroups: { group: any; spec: OrbitRingSpec }[] = [];
      const invisibleHitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false
      });

      for (const spec of ORBIT_RING_SPECS) {
        const orbitGroup = new THREE.Group();
        orbitGroup.rotation.set(spec.rotX, spec.rotY, spec.rotZ);

        const dashedLine = createDashedCircleLine(THREE, spec);
        orbitGroup.add(dashedLine);

        // Invisible click-catcher torus aligned with the dashed ring (flat in XZ plane)
        const hitTorusGeo = new THREE.TorusGeometry(spec.radius, 0.095, 8, 96);
        const hitTorus = new THREE.Mesh(hitTorusGeo, invisibleHitMat);
        hitTorus.rotation.x = Math.PI / 2;
        hitTorus.userData = {
          hitKind: 'orbit',
          orbitGroup,
          orbitRadius: spec.radius
        };
        orbitGroup.add(hitTorus);
        orbitHitMeshes.push(hitTorus);

        // Small decorative brass astrolabe beads on each orbit
        const beadGeo = new THREE.SphereGeometry(0.028, 12, 10);
        for (const beadAngle of [0, Math.PI]) {
          const bead = new THREE.Mesh(beadGeo, brassRingMat);
          bead.position.set(
            Math.cos(beadAngle) * spec.radius,
            0,
            Math.sin(beadAngle) * spec.radius
          );
          orbitGroup.add(bead);
        }

        scene.add(orbitGroup);
        orbitGroups.push({ group: orbitGroup, spec });
      }

      // 7. Shared Wax-Seal Pin Assets & Pin Container Group
      const pinsGroup = new THREE.Group();
      scene.add(pinsGroup);

      const sharedPinAssets = {
        waxGeo: new THREE.CylinderGeometry(0.058, 0.068, 0.024, 24),
        rimGeo: new THREE.TorusGeometry(0.046, 0.01, 10, 24),
        studGeo: new THREE.SphereGeometry(0.022, 14, 10),
        haloGeo: new THREE.RingGeometry(0.082, 0.112, 28),
        hitGeo: new THREE.SphereGeometry(0.14, 10, 10),
        waxMat: new THREE.MeshStandardMaterial({
          color: new THREE.Color(PALETTE.crimson),
          roughness: 0.42,
          metalness: 0.12
        }),
        waxSelectedMat: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#D62B28'),
          emissive: new THREE.Color('#5A1210'),
          roughness: 0.34,
          metalness: 0.18
        }),
        waxMasteredMat: new THREE.MeshStandardMaterial({
          color: new THREE.Color(PALETTE.ink),
          roughness: 0.45,
          metalness: 0.2
        }),
        rimMat: new THREE.MeshStandardMaterial({
          color: new THREE.Color(PALETTE.crimsonDeep),
          roughness: 0.5,
          metalness: 0.1
        }),
        studMat: new THREE.MeshStandardMaterial({
          color: new THREE.Color(PALETTE.brassLight),
          roughness: 0.28,
          metalness: 0.78
        }),
        haloMat: new THREE.MeshBasicMaterial({
          color: new THREE.Color(PALETTE.brass),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88
        }),
        hitMat: new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false
        })
      };

      const pinMeshes = new Map<string, any>();
      const upAxis = new THREE.Vector3(0, 1, 0);

      const createPinMeshGroup = (pin: GlobePin) => {
        const group = new THREE.Group();
        const basePos = new THREE.Vector3(pin.pos[0], pin.pos[1], pin.pos[2]);
        const normal = new THREE.Vector3(pin.normal[0], pin.normal[1], pin.normal[2]).normalize();

        group.position.copy(basePos);
        group.quaternion.setFromUnitVectors(upAxis, normal);

        // Wax seal disc
        const wax = new THREE.Mesh(sharedPinAssets.waxGeo, sharedPinAssets.waxMat);
        wax.position.y = 0.012;
        wax.name = 'wax';
        group.add(wax);

        // Wax seal raised rim
        const rim = new THREE.Mesh(sharedPinAssets.rimGeo, sharedPinAssets.rimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.024;
        group.add(rim);

        // Antique brass stud in center
        const stud = new THREE.Mesh(sharedPinAssets.studGeo, sharedPinAssets.studMat);
        stud.position.y = 0.028;
        group.add(stud);

        // Selection ring halo (shown when selected)
        const halo = new THREE.Mesh(sharedPinAssets.haloGeo, sharedPinAssets.haloMat);
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.008;
        halo.name = 'halo';
        halo.visible = false;
        group.add(halo);

        // Invisible hit sphere for easy clicking
        const hit = new THREE.Mesh(sharedPinAssets.hitGeo, sharedPinAssets.hitMat);
        hit.position.y = 0.025;
        hit.userData = { hitKind: 'pin', pinId: pin.id };
        hit.name = 'hit';
        group.add(hit);

        group.userData = {
          pinId: pin.id,
          basePos,
          normal,
          createdAt: pin.createdAt,
          phase: pin.phase
        };
        group.scale.setScalar(0.01);
        return group;
      };

      const syncPinMeshes = (nextPins: GlobePin[]) => {
        const nextIds = new Set(nextPins.map((p) => p.id));
        // Remove stale pins (FIFO evicted or cleared by filter change)
        for (const [id, meshGroup] of pinMeshes.entries()) {
          if (!nextIds.has(id)) {
            pinsGroup.remove(meshGroup);
            pinMeshes.delete(id);
          }
        }
        // Add newly created pins
        for (const pin of nextPins) {
          if (!pinMeshes.has(pin.id)) {
            const group = createPinMeshGroup(pin);
            pinsGroup.add(group);
            pinMeshes.set(pin.id, group);
          }
        }
      };

      const resetCamera = () => {
        camera.position.copy(INITIAL_CAM_POS);
        controls.target.set(0, 0, 0);
        controls.update();
      };

      sceneCtxRef.current = {
        THREE,
        scene,
        camera,
        controls,
        pinsGroup,
        pinMeshes,
        sharedPinAssets,
        orbitGroups,
        resetCamera,
        syncPinMeshes
      };

      // Sync any pins already present
      syncPinMeshes(pinsRef.current);

      // ======================================================================
      // Pointer Interaction: Distinguish Orbit Drag vs Click Raycast
      // ======================================================================
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      let pointerDownX = 0;
      let pointerDownY = 0;
      let pointerDownTime = 0;
      let isPointerDown = false;
      let lastHoverCheck = 0;

      const computeNdc = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        isPointerDown = true;
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
        pointerDownTime = performance.now();
        renderer.domElement.style.cursor = 'grabbing';
      };

      const onPointerMove = (e: PointerEvent) => {
        if (isPointerDown) return;
        const now = performance.now();
        if (now - lastHoverCheck < 55) return;
        lastHoverCheck = now;

        computeNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);

        const pinHitTargets: any[] = [];
        pinMeshes.forEach((g) => {
          const hit = g.getObjectByName('hit');
          if (hit) pinHitTargets.push(hit);
        });

        if (raycaster.intersectObjects(pinHitTargets, false).length > 0) {
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
        const surfaceHits = raycaster.intersectObjects([globeMesh, ...orbitHitMeshes], false);
        renderer.domElement.style.cursor = surfaceHits.length > 0 ? 'crosshair' : 'grab';
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isPointerDown) return;
        isPointerDown = false;
        renderer.domElement.style.cursor = 'grab';

        const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
        const dt = performance.now() - pointerDownTime;
        // Ignore drags so orbiting never drops unintended pins
        if (dist > 6 || dt > 450) return;

        computeNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);

        // 1. Check if user clicked an existing 3D crimson wax-seal pin
        const pinHitTargets: any[] = [];
        pinMeshes.forEach((g) => {
          const hit = g.getObjectByName('hit');
          if (hit) pinHitTargets.push(hit);
        });
        const pinIntersects = raycaster.intersectObjects(pinHitTargets, false);
        if (pinIntersects.length > 0) {
          const clickedPinId = pinIntersects[0].object.userData?.pinId;
          const matchedPin = pinsRef.current.find((p) => p.id === clickedPinId);
          if (matchedPin) {
            onSelectWordRef.current(matchedPin.word);
            return;
          }
        }

        // 2. Otherwise raycast globe surface and dashed orbital rings
        const hitCandidates = [globeMesh, ...orbitHitMeshes];
        const intersects = raycaster.intersectObjects(hitCandidates, false);
        if (intersects.length === 0) return;

        const firstHit = intersects[0];
        const hitObj = firstHit.object;
        const hitKind: 'surface' | 'orbit' = hitObj.userData?.hitKind === 'orbit' ? 'orbit' : 'surface';

        // Pick 1 unused word from currently filtered vocabulary array
        const picked = pickUnusedWords(1, pinsRef.current);
        if (picked.length === 0) {
          setStatusNotice(
            filteredWordsRef.current.length === 0
              ? 'Không có từ vựng nào phù hợp với bộ lọc hiện tại.'
              : 'Đã ghim hết toàn bộ từ trong bộ lọc hiện tại.'
          );
          return;
        }
        const word = picked[0];

        let pinPos: any;
        let pinNormal: any;

        if (hitKind === 'orbit' && hitObj.userData?.orbitGroup) {
          // Snap exact 3D coordinate cleanly onto the dashed orbital ring circumference
          const orbitGroup = hitObj.userData.orbitGroup;
          const orbitRadius = hitObj.userData.orbitRadius;
          orbitGroup.updateMatrixWorld(true);
          const localHit = orbitGroup.worldToLocal(firstHit.point.clone());
          localHit.y = 0;
          if (localHit.lengthSq() < 0.0001) {
            localHit.set(orbitRadius, 0, 0);
          } else {
            localHit.normalize().multiplyScalar(orbitRadius);
          }
          pinPos = orbitGroup.localToWorld(localHit);
          pinNormal = pinPos.clone().normalize();
        } else {
          // Snap cleanly onto exact sphere radius
          pinNormal = firstHit.point.clone().normalize();
          pinPos = pinNormal.clone().multiplyScalar(GLOBE_RADIUS);
        }

        pinCounterRef.current += 1;
        const newPin: GlobePin = {
          id: word.id,
          pinNumber: pinCounterRef.current,
          word,
          kind: hitKind,
          pos: [pinPos.x, pinPos.y, pinPos.z],
          normal: [pinNormal.x, pinNormal.y, pinNormal.z],
          createdAt: performance.now(),
          phase: Math.random() * Math.PI * 2
        };

        commitPins((prev) => [...prev, newPin]);
        onSelectWordRef.current(word);
      };

      const onPointerCancel = () => {
        isPointerDown = false;
        renderer.domElement.style.cursor = 'grab';
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);

      cleanupDomListeners = () => {
        renderer?.domElement?.removeEventListener('pointerdown', onPointerDown);
        renderer?.domElement?.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
      };

      // Responsive ResizeObserver
      let viewportW = initW;
      let viewportH = initH;
      resizeObserver = new ResizeObserver((entries) => {
        if (disposed || !renderer) return;
        for (const entry of entries) {
          const w = Math.max(260, Math.floor(entry.contentRect.width));
          const h = Math.max(380, Math.floor(entry.contentRect.height));
          if (w !== viewportW || h !== viewportH) {
            viewportW = w;
            viewportH = h;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          }
        }
      });
      resizeObserver.observe(mountEl);

      // ======================================================================
      // Pre-allocated Scratch Vectors for Zero-GC Render & Projection Loop
      // ======================================================================
      const _tmpPos = new THREE.Vector3();
      const _tmpAnchor = new THREE.Vector3();
      const _tmpNormal = new THREE.Vector3();
      const _tmpCamToPin = new THREE.Vector3();
      const _tmpRayDir = new THREE.Vector3();
      const _tmpOriginToCam = new THREE.Vector3();

      interface ProjectedCandidate {
        pin: GlobePin;
        anchorX: number;
        anchorY: number;
        ndcZ: number;
        opacity: number;
        isSelected: boolean;
        width: number;
        height: number;
      }

      interface Rect2D {
        left: number;
        right: number;
        top: number;
        bottom: number;
      }

      const overlapsAny = (r: Rect2D, placed: Rect2D[], pad = 6): boolean => {
        for (let i = 0; i < placed.length; i++) {
          const p = placed[i];
          if (
            r.left < p.right + pad &&
            r.right > p.left - pad &&
            r.top < p.bottom + pad &&
            r.bottom > p.top - pad
          ) {
            return true;
          }
        }
        return false;
      };

      // Candidate offset pattern for 2D label collision avoidance
      const OFFSET_OFFSETS: [number, number][] = [
        [0, -28],
        [0, 26],
        [46, -24],
        [-46, -24],
        [52, 20],
        [-52, 20],
        [0, -56],
        [0, 54],
        [88, -14],
        [-88, -14],
        [72, -48],
        [-72, -48],
        [72, 46],
        [-72, 46]
      ];

      const updateLabelsAndPins = (nowMs: number) => {
        const elapsedSec = nowMs * 0.001;
        const currentPins = pinsRef.current;
        const selectedId = selectedWordIdRef.current;
        const mSet = masteredSetRef.current;

        const visibleCandidates: ProjectedCandidate[] = [];
        const occludeRadiusSq = (GLOBE_RADIUS * 0.96) * (GLOBE_RADIUS * 0.96);

        for (let i = 0; i < currentPins.length; i++) {
          const pin = currentPins[i];
          const isSelected = pin.id === selectedId;
          const isMastered = mSet.has(pin.id);

          // Animate 3D wax-seal pin (smooth pop-in + gentle floating along normal)
          const age = Math.max(0, (nowMs - pin.createdAt) / 420);
          const t = Math.min(1, age);
          // easeOutBack pop-in curve
          const c1 = 1.70158;
          const c3 = c1 + 1;
          const popScale = t >= 1 ? 1 : 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
          const floatOffset = Math.sin(elapsedSec * 2.1 + pin.phase) * 0.014;

          _tmpNormal.set(pin.normal[0], pin.normal[1], pin.normal[2]).normalize();
          _tmpPos
            .set(pin.pos[0], pin.pos[1], pin.pos[2])
            .addScaledVector(_tmpNormal, floatOffset);

          const meshGroup = pinMeshes.get(pin.id);
          if (meshGroup) {
            meshGroup.position.copy(_tmpPos);
            meshGroup.scale.setScalar(Math.max(0.01, popScale * (isSelected ? 1.24 : 1.0)));

            const waxMesh = meshGroup.getObjectByName('wax');
            if (waxMesh) {
              waxMesh.material = isSelected
                ? sharedPinAssets.waxSelectedMat
                : isMastered
                ? sharedPinAssets.waxMasteredMat
                : sharedPinAssets.waxMat;
            }
            const haloMesh = meshGroup.getObjectByName('halo');
            if (haloMesh) {
              haloMesh.visible = isSelected;
              if (isSelected) {
                const s = 1 + 0.08 * Math.sin(elapsedSec * 3.0);
                haloMesh.scale.set(s, s, 1);
              }
            }
          }

          // Back-face occlusion check
          let visibilityAlpha = 1.0;
          if (pin.kind === 'surface') {
            _tmpCamToPin.copy(camera.position).sub(_tmpPos).normalize();
            const facingDot = _tmpNormal.dot(_tmpCamToPin);
            if (facingDot <= 0.01) {
              visibilityAlpha = 0;
            } else if (facingDot < 0.24) {
              visibilityAlpha = (facingDot - 0.01) / 0.23;
            }
          } else {
            // Orbital pin: ray-segment vs globe sphere intersection check
            _tmpRayDir.copy(_tmpPos).sub(camera.position);
            const segLen = _tmpRayDir.length();
            if (segLen > 0.001) {
              _tmpRayDir.divideScalar(segLen);
              _tmpOriginToCam.copy(camera.position);
              const b = _tmpOriginToCam.dot(_tmpRayDir);
              const c = _tmpOriginToCam.lengthSq() - occludeRadiusSq;
              const disc = b * b - c;
              if (disc > 0) {
                const hitDist = -b - Math.sqrt(disc);
                if (hitDist > 0 && hitDist < segLen - 0.05) {
                  visibilityAlpha = 0;
                }
              }
            }
          }

          // Project anchor slightly above the wax-seal pin to 2D viewport
          _tmpAnchor.copy(_tmpPos).addScaledVector(_tmpNormal, 0.11);
          _tmpAnchor.project(camera);

          const inFrustum = _tmpAnchor.z >= -1 && _tmpAnchor.z <= 1;
          const anchorX = (_tmpAnchor.x * 0.5 + 0.5) * viewportW;
          const anchorY = (-_tmpAnchor.y * 0.5 + 0.5) * viewportH;

          const labelEl = labelElsRef.current[pin.id];
          const leaderEl = leaderElsRef.current[pin.id];

          const fadeIn = Math.min(1, Math.max(0, (nowMs - pin.createdAt) / 360));
          const finalAlpha = visibilityAlpha * fadeIn;

          if (!inFrustum || finalAlpha <= 0.04) {
            if (labelEl) {
              labelEl.style.opacity = '0';
              labelEl.style.pointerEvents = 'none';
            }
            if (leaderEl) {
              leaderEl.style.opacity = '0';
            }
            continue;
          }

          visibleCandidates.push({
            pin,
            anchorX,
            anchorY,
            ndcZ: _tmpAnchor.z,
            opacity: finalAlpha,
            isSelected,
            width: labelEl?.offsetWidth || 116,
            height: labelEl?.offsetHeight || 30
          });
        }

        // Priority sort: selected label first, then closest to camera (smallest ndcZ)
        visibleCandidates.sort((a, b) => {
          if (a.isSelected !== b.isSelected) return a.isSelected ? -1 : 1;
          return a.ndcZ - b.ndcZ;
        });

        // 2D Collision Avoidance
        const placedRects: Rect2D[] = [];
        const margin = 8;

        for (let i = 0; i < visibleCandidates.length; i++) {
          const cand = visibleCandidates[i];
          const halfW = cand.width * 0.5;
          const halfH = cand.height * 0.5;

          let chosenX = cand.anchorX;
          let chosenY = cand.anchorY - 28;
          let placed = false;

          for (let k = 0; k < OFFSET_OFFSETS.length; k++) {
            const [ox, oy] = OFFSET_OFFSETS[k];
            const cx = Math.min(
              viewportW - halfW - margin,
              Math.max(halfW + margin, cand.anchorX + ox)
            );
            const cy = Math.min(
              viewportH - halfH - 44,
              Math.max(halfH + 40, cand.anchorY + oy)
            );
            const rect: Rect2D = {
              left: cx - halfW,
              right: cx + halfW,
              top: cy - halfH,
              bottom: cy + halfH
            };
            if (!overlapsAny(rect, placedRects, 6)) {
              chosenX = cx;
              chosenY = cy;
              placedRects.push(rect);
              placed = true;
              break;
            }
          }

          if (!placed) {
            // Fallback clamped placement
            chosenX = Math.min(
              viewportW - halfW - margin,
              Math.max(halfW + margin, cand.anchorX)
            );
            chosenY = Math.min(
              viewportH - halfH - 44,
              Math.max(halfH + 40, cand.anchorY - 28)
            );
            placedRects.push({
              left: chosenX - halfW,
              right: chosenX + halfW,
              top: chosenY - halfH,
              bottom: chosenY + halfH
            });
          }

          const labelEl = labelElsRef.current[cand.pin.id];
          if (labelEl) {
            const tx = Math.round(chosenX - halfW);
            const ty = Math.round(chosenY - halfH);
            labelEl.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
            labelEl.style.opacity = cand.opacity.toFixed(3);
            labelEl.style.pointerEvents = cand.opacity > 0.2 ? 'auto' : 'none';
            labelEl.style.zIndex = cand.isSelected ? '30' : String(20 - Math.min(18, i));
          }

          const leaderEl = leaderElsRef.current[cand.pin.id];
          if (leaderEl) {
            leaderEl.setAttribute('x1', cand.anchorX.toFixed(1));
            leaderEl.setAttribute('y1', cand.anchorY.toFixed(1));
            leaderEl.setAttribute('x2', chosenX.toFixed(1));
            leaderEl.setAttribute('y2', chosenY.toFixed(1));
            leaderEl.style.opacity = (cand.opacity * 0.7).toFixed(3);
          }
        }
      };

      // Software WebGL safe pacing (afterDraw via fenceSync when available)
      const afterDraw = (cb: () => void) => {
        const gl = renderer?.getContext?.();
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              try {
                gl.deleteSync(sync);
              } catch {}
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              isTimerId = true;
              frameId = window.setTimeout(poll, 8);
            } else {
              try {
                gl.deleteSync(sync);
              } catch {}
              isTimerId = true;
              frameId = window.setTimeout(cb, 80);
            }
          };
          isTimerId = true;
          frameId = window.setTimeout(poll, 8);
        } else {
          isTimerId = true;
          frameId = window.setTimeout(cb, 80);
        }
      };

      const cancelScheduledFrame = () => {
        if (!frameId) return;
        if (isTimerId) {
          window.clearTimeout(frameId);
        } else {
          window.cancelAnimationFrame(frameId);
        }
        frameId = 0;
      };

      let lastTickMs = performance.now();

      const tick = () => {
        if (disposed || document.hidden) {
          frameId = 0;
          return;
        }

        const nowMs = performance.now();
        // Clamp so a long pause (hidden tab, slow software GL frame) never causes a sudden jump
        const dtSec = Math.min(0.25, Math.max(0, (nowMs - lastTickMs) / 1000));
        lastTickMs = nowMs;

        // r128 applies (2π / 3600 * autoRotateSpeed) radians per update() call, so convert
        // the desired angular velocity into that per-call value using the real frame time.
        controls.autoRotateSpeed = (AUTO_ROTATE_RAD_PER_SEC * dtSec * 3600) / (Math.PI * 2);
        controls.update();

        // Keep the studio lights fixed relative to the viewer while the globe turns
        lightRig.quaternion.copy(camera.quaternion);

        updateLabelsAndPins(nowMs);
        renderer.render(scene, camera);
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          isTimerId = false;
          frameId = window.requestAnimationFrame(tick);
        }
      };

      const handleVisibilityChange = () => {
        if (disposed) return;
        if (document.hidden) {
          cancelScheduledFrame();
        } else if (!frameId) {
          lastTickMs = performance.now();
          tick();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      const prevCleanupDom = cleanupDomListeners;
      cleanupDomListeners = () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        prevCleanupDom?.();
      };

      if (!disposed) {
        setIsLoadingEngine(false);
        if (!document.hidden) {
          lastTickMs = performance.now();
          tick();
        }
      }
    };

    initScene();

    return () => {
      disposed = true;
      if (isTimerId) {
        window.clearTimeout(frameId);
      } else {
        window.cancelAnimationFrame(frameId);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (cleanupDomListeners) {
        cleanupDomListeners();
      }
      if (controls) {
        try {
          controls.dispose();
        } catch {}
      }
      if (scene) {
        scene.traverse((obj: any) => {
          if (obj.geometry && typeof obj.geometry.dispose === 'function') {
            obj.geometry.dispose();
          }
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (m.map && typeof m.map.dispose === 'function') {
                m.map.dispose();
              }
              if (typeof m.dispose === 'function') {
                m.dispose();
              }
            }
          }
        });
      }
      if (renderer) {
        try {
          renderer.dispose();
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
        } catch {}
      }
      sceneCtxRef.current = null;
    };
  }, [commitPins, pickUnusedWords]);

  return (
    <div
      ref={wrapperRef}
      className="relative w-full h-[500px] sm:h-[560px] lg:h-[620px] rounded-[6px] border-2 border-[#1C1917] bg-[#F4EFE6] shadow-[4px_4px_0px_#1C1917] overflow-hidden select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 45%, #FBF8F1 0%, #F4EFE6 56%, #E7DCC7 100%)'
      }}
    >
      {/* Subtle vintage corner engraving ticks */}
      <div className="pointer-events-none absolute inset-2.5 border border-[#A67C37]/40 rounded-[3px] z-10" />

      {/* Top-Left Minimal Vintage Badge */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-2 pointer-events-none">
        <div className="px-2.5 py-1 bg-[#1C1917] text-[#F4EFE6] border border-[#A67C37] font-mono text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 shadow-[2px_2px_0px_#A67C37]">
          <Compass className="w-3.5 h-3.5 text-[#A67C37]" />
          <span>ATLAS TỪ VỰNG 3D</span>
        </div>
        <div className="px-2 py-1 bg-[#F4EFE6] text-[#1C1917] border border-[#1C1917] font-mono text-[10px] font-bold shadow-[2px_2px_0px_rgba(28,25,23,0.18)]">
          <span className="text-[#B32624]">{pins.length}</span> / {MAX_PINS} GHIM
        </div>
      </div>

      {/* Transient Notice Banner (e.g. pool exhausted) */}
      {statusNotice && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 bg-[#1C1917] text-[#F4EFE6] border border-[#A67C37] rounded-[4px] font-dm text-xs font-bold shadow-[2px_2px_0px_#B32624]">
          {statusNotice}
        </div>
      )}

      {/* Loading Overlay while Three.js r128 loads from CDN */}
      {isLoadingEngine && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#F4EFE6] text-[#1C1917]">
          <div className="w-10 h-10 rounded-full border-2 border-[#A67C37] border-t-[#B32624] animate-spin" />
          <p className="font-oswald uppercase tracking-widest text-xs font-bold text-[#1C1917]">
            Đang dựng Quả Địa Cầu Học Thuật 3D...
          </p>
        </div>
      )}

      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* SVG Leader Lines connecting nudged 2D labels to exact 3D pin anchors */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
        aria-hidden="true"
      >
        {pins.map((pin) => {
          const isSelected = pin.id === selectedWordId;
          return (
            <line
              key={pin.id}
              ref={(el) => {
                leaderElsRef.current[pin.id] = el;
              }}
              stroke={isSelected ? PALETTE.crimson : PALETTE.brass}
              strokeWidth={isSelected ? 1.5 : 1}
              strokeDasharray={isSelected ? undefined : '3 2'}
              style={{ opacity: 0 }}
            />
          );
        })}
      </svg>

      {/* Projected 2D Floating Vintage Word Labels (Positioned via RAF, Zero React Re-renders) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
        {pins.map((pin) => {
          const isSelected = pin.id === selectedWordId;
          const isMastered = masteredSet.has(pin.id);
          return (
            <button
              key={pin.id}
              ref={(el) => {
                labelElsRef.current[pin.id] = el;
              }}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectWord(pin.word);
              }}
              style={{
                opacity: 0,
                pointerEvents: 'none',
                willChange: 'transform, opacity'
              }}
              className={`absolute top-0 left-0 px-2.5 py-1 rounded-[3px] border text-left transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                isSelected
                  ? 'bg-[#B32624] text-[#F4EFE6] border-[#1C1917] shadow-[2px_2px_0px_#1C1917]'
                  : isMastered
                  ? 'bg-[#1C1917] text-[#F4EFE6] border-[#A67C37] hover:bg-[#2F2A26] shadow-[2px_2px_0px_rgba(166,124,55,0.5)]'
                  : 'bg-[#F4EFE6] text-[#1C1917] border-[#1C1917] hover:border-[#B32624] hover:bg-[#EFE4CF] shadow-[2px_2px_0px_#1C1917]'
              }`}
              title={`${pin.word.word} — ${pin.word.meaning}`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isSelected
                    ? 'bg-[#F4EFE6]'
                    : isMastered
                    ? 'bg-[#A67C37]'
                    : 'bg-[#B32624]'
                }`}
              />
              <span className="font-dm font-extrabold text-xs tracking-tight leading-none">
                {pin.word.word}
              </span>
              {pin.word.level && (
                <span
                  className={`font-mono text-[9px] font-bold px-1 py-0.5 rounded-[2px] leading-none ${
                    isSelected
                      ? 'bg-[#1C1917]/30 text-[#F4EFE6]'
                      : isMastered
                      ? 'bg-[#A67C37]/30 text-[#E6DCC8]'
                      : 'bg-[#E6DCC8] text-[#1C1917]'
                  }`}
                >
                  {pin.word.level}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Compact Control Strip */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 max-w-[94%] flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-[4px] bg-[#F4EFE6] border border-[#1C1917] shadow-[2px_2px_0px_#1C1917] text-[11px] font-dm text-[#1C1917]">
        {pins.length === 0 && (
          <span className="font-medium text-[#51483D] pr-1">
            Chạm địa cầu để ghim
          </span>
        )}

        <div className={`flex items-center gap-1.5 ${pins.length === 0 ? 'border-l border-[#A67C37]/50 pl-2' : ''}`}>
          <button
            type="button"
            onClick={handleResetView}
            className="px-2 py-0.5 rounded-[3px] bg-[#E6DCC8] hover:bg-[#D9C9AA] border border-[#1C1917]/50 text-[#1C1917] font-bold text-[10px] font-oswald uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
            title="Đặt lại góc nhìn"
          >
            <RotateCcw className="w-3 h-3 text-[#B32624]" />
            <span>Góc nhìn</span>
          </button>

          {pins.length > 0 && (
            <button
              type="button"
              onClick={handleClearPins}
              className="px-2 py-0.5 rounded-[3px] bg-[#E6DCC8] hover:bg-[#B32624] hover:text-[#F4EFE6] border border-[#1C1917]/50 text-[#1C1917] font-bold text-[10px] font-oswald uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
              title="Xóa tất cả ghim"
            >
              <Trash2 className="w-3 h-3" />
              <span>Xóa ghim</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
