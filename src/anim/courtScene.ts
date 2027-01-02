/**
 * Three.js WebGL 3D Basketball Half-Court, Pro Hoop + Reactive Net,
 * Articulated Comeback-OS IK Player Figures (Aljim & Brother), Tactical Floor
 * Guides, and Smooth Multi-Angle Director Camera.
 */

import * as THREE from 'three';
import { BALL_RADIUS, BACKBOARD_Z, RIM_RADIUS, RIM_Y, type BallState } from './ballPhysics.ts';
import type { Solved, V3 } from './courtRig.ts';

export interface FloorFootprint {
  x: number;
  z: number;
  yawDeg: number;
  label?: string;
}

export interface DrillFloorGuides {
  /** Starting court spot [x, z] highlighted with a crisp ring. */
  startSpot?: [number, number];
  /** Additional spots (e.g., Range Ladder rungs or 5-spot markers). */
  extraSpots?: [number, number][];
  /** Ordered court [x, z] points showing the drive / pop / drift path on the floor. */
  path?: [number, number][];
  /** Paired two-foot landing / gather markers on the floor. */
  twoFootStops?: FloorFootprint[];
  /** Optional solo lane cone obstacle [x, z]. */
  cone?: [number, number];
}

export type CameraPreset = 'auto' | 'broadcast' | 'footwork' | 'rim' | 'overhead';

export interface CameraPose {
  pos: V3;
  target: V3;
  fov?: number;
}

/* ---------------- Procedural Textures ---------------- */

function createBasketballTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich composite leather base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#ea6a24');
  grad.addColorStop(0.5, '#d95314');
  grad.addColorStop(1, '#c2430c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle pebble dots for authentic texture
  ctx.fillStyle = 'rgba(40, 12, 0, 0.14)';
  for (let y = 2; y < h; y += 5) {
    const offset = (y % 10 === 0 ? 2 : 0);
    for (let x = offset; x < w; x += 5) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Official black basketball channel seams
  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 6;

  // Equator seam
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.5);
  ctx.stroke();

  // Meridian seams
  ctx.beginPath();
  ctx.moveTo(w * 0.25, 0);
  ctx.lineTo(w * 0.25, h);
  ctx.moveTo(w * 0.75, 0);
  ctx.lineTo(w * 0.75, h);
  ctx.stroke();

  // Curved side panel ribs (makes 3D backspin super readable!)
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const x = (i / 64) * w;
    const y = h * 0.5 + Math.sin((i / 64) * Math.PI * 2) * (h * 0.28);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createCourtSurfaceTexture(isLight: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isLight ? '#d8dde5' : '#1b1f27';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural plank / concrete court grain
  const plankCount = 16;
  const plankW = size / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const shade = ((i * 7) % 5) - 2;
    ctx.fillStyle = isLight
      ? `rgba(20, 26, 36, ${0.025 + Math.abs(shade) * 0.008})`
      : `rgba(255, 255, 255, ${0.015 + Math.abs(shade) * 0.006})`;
    ctx.fillRect(i * plankW, 0, plankW - 1, size);
  }

  ctx.strokeStyle = isLight ? 'rgba(20, 26, 36, 0.05)' : 'rgba(255, 255, 255, 0.025)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= plankCount; i++) {
    ctx.beginPath();
    ctx.moveTo(i * plankW, 0);
    ctx.lineTo(i * plankW, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  tex.needsUpdate = true;
  return tex;
}

/* ---------------- FIBA Half-Court Geometry ---------------- */

function lineStripQuad(
  points: [number, number][],
  width: number,
  y: number,
  material: THREE.Material,
): THREE.Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  const half = width * 0.5;
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const nx = -dz * half;
    const nz = dx * half;
    positions.push(x - nx, y, z - nz, x + nx, y, z + nz);
    if (i < points.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function addRectOutline(
  group: THREE.Group,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  lineW: number,
  y: number,
  mat: THREE.Material,
) {
  const w = Math.abs(x1 - x0);
  const h = Math.abs(z1 - z0);
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  const hBar = new THREE.PlaneGeometry(w + lineW, lineW);
  hBar.rotateX(-Math.PI / 2);
  const vBar = new THREE.PlaneGeometry(lineW, h + lineW);
  vBar.rotateX(-Math.PI / 2);

  const top = new THREE.Mesh(hBar, mat);
  top.position.set(cx, y, z0);
  const bot = new THREE.Mesh(hBar, mat);
  bot.position.set(cx, y, z1);
  const left = new THREE.Mesh(vBar, mat);
  left.position.set(x0, y, cz);
  const right = new THREE.Mesh(vBar, mat);
  right.position.set(x1, y, cz);

  group.add(top, bot, left, right);
}

function buildFibaHalfCourt(isLight: boolean): {
  group: THREE.Group;
  floorMat: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshStandardMaterial;
  lineMat: THREE.MeshBasicMaterial;
  apronMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const lineW = 0.055; // FIBA 5cm lines (slightly boosted to 5.5cm for crisp mobile readability)
  const lineY = 0.005;

  // Out-of-bounds apron
  const apronMat = new THREE.MeshStandardMaterial({
    color: isLight ? 0xc5ccd6 : 0x111318,
    roughness: 0.92,
    metalness: 0.05,
  });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(24, 22), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, -0.004, 5.2);
  apron.receiveShadow = true;
  group.add(apron);

  // Main FIBA playing floor: 15.0 m wide (x: -7.5..7.5) x 14.0 m long (z: -1.575..12.425)
  const floorTex = createCourtSurfaceTexture(isLight);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.62,
    metalness: 0.06,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.0, 14.0), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 5.425);
  floor.receiveShadow = true;
  group.add(floor);

  // FIBA Painted Key: 4.90 m wide (x: -2.45..2.45), 5.80 m deep (z: -1.575..4.225)
  const paintMat = new THREE.MeshStandardMaterial({
    color: isLight ? 0xc4ccd9 : 0x242a37,
    roughness: 0.65,
    metalness: 0.05,
  });
  const paint = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 5.8), paintMat);
  paint.rotation.x = -Math.PI / 2;
  paint.position.set(0, 0.002, 1.325);
  paint.receiveShadow = true;
  group.add(paint);

  const lineMat = new THREE.MeshBasicMaterial({
    color: isLight ? 0x181c24 : 0xf0f4f8,
  });

  // Outer boundary (baseline, sidelines, half-court line)
  addRectOutline(group, -7.5, 7.5, -1.575, 12.425, lineW, lineY, lineMat);

  // Key boundary + Free-throw line
  addRectOutline(group, -2.45, 2.45, -1.575, 4.225, lineW, lineY, lineMat);

  // Free-throw circle (radius 1.80 m centered at (0, 4.225))
  const ftSolidPts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI; // z >= 4.225 (top half solid)
    ftSolidPts.push([Math.cos(a) * 1.8, 4.225 + Math.sin(a) * 1.8]);
  }
  group.add(lineStripQuad(ftSolidPts, lineW, lineY, lineMat));

  // Bottom half dashed inside paint (6 dashes)
  for (let d = 0; d < 6; d++) {
    const a0 = Math.PI + ((d + 0.18) / 6) * Math.PI;
    const a1 = Math.PI + ((d + 0.78) / 6) * Math.PI;
    const pts: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (a1 - a0) * (i / 8);
      pts.push([Math.cos(a) * 1.8, 4.225 + Math.sin(a) * 1.8]);
    }
    group.add(lineStripQuad(pts, lineW * 0.9, lineY, lineMat));
  }

  // Lane rebound hash marks (FIBA: 1.75m, 2.60m, 3.00m (block), 3.85m, 4.70m from baseline)
  const hashDistances = [1.75, 2.6, 3.0, 3.85, 4.7];
  for (const distFromBase of hashDistances) {
    const z = -1.575 + distFromBase;
    const thick = Math.abs(distFromBase - 2.8) < 0.3 ? 0.08 : 0.055;
    for (const side of [-1, 1]) {
      const hGeo = new THREE.PlaneGeometry(0.14, thick);
      hGeo.rotateX(-Math.PI / 2);
      const hash = new THREE.Mesh(hGeo, lineMat);
      hash.position.set(side * (2.45 + 0.07), lineY, z);
      group.add(hash);
    }
  }
  // Neutral zone block fill between 2.60m and 3.00m
  for (const side of [-1, 1]) {
    const blkGeo = new THREE.PlaneGeometry(0.16, 0.4);
    blkGeo.rotateX(-Math.PI / 2);
    const blk = new THREE.Mesh(blkGeo, lineMat);
    blk.position.set(side * (2.45 + 0.08), lineY, -1.575 + 2.8);
    group.add(blk);
  }

  // FIBA Restricted Area (No-Charge Semi-Circle, radius 1.25 m centered at rim (0, 0))
  const raPts: [number, number][] = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI;
    raPts.push([Math.cos(a) * 1.25, Math.sin(a) * 1.25]);
  }
  group.add(lineStripQuad(raPts, lineW, lineY, lineMat));
  // Short straight extensions back toward backboard plane
  for (const side of [-1, 1]) {
    group.add(
      lineStripQuad(
        [
          [side * 1.25, -0.375],
          [side * 1.25, 0],
        ],
        lineW,
        lineY,
        lineMat,
      ),
    );
  }

  // FIBA 3-Point Arc (R = 6.75 m, corner straight lines at x = ±6.60 m from z = -1.575 to z = 1.415)
  const cornerJoinZ = Math.sqrt(6.75 * 6.75 - 6.6 * 6.6); // 1.4151 m
  const joinAngle = Math.atan2(cornerJoinZ, 6.6); // radians above X-axis
  const arcPts: [number, number][] = [[-6.6, -1.575], [-6.6, cornerJoinZ]];
  const arcSegs = 64;
  for (let i = 0; i <= arcSegs; i++) {
    const a = Math.PI - joinAngle - (i / arcSegs) * (Math.PI - 2 * joinAngle);
    arcPts.push([Math.cos(a) * 6.75, Math.sin(a) * 6.75]);
  }
  arcPts.push([6.6, cornerJoinZ], [6.6, -1.575]);
  group.add(lineStripQuad(arcPts, lineW * 1.05, lineY, lineMat));

  // Center circle arc at half-court line (z = 12.425, R = 1.80)
  const hcPts: [number, number][] = [];
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI + (i / 32) * Math.PI;
    hcPts.push([Math.cos(a) * 1.8, 12.425 + Math.sin(a) * 1.8]);
  }
  group.add(lineStripQuad(hcPts, lineW, lineY, lineMat));

  return { group, floorMat, paintMat, lineMat, apronMat };
}

/* ---------------- Pro Hoop, Glass Backboard & Reactive Woven Net ---------------- */

interface HoopRig {
  group: THREE.Group;
  rimGroup: THREE.Group;
  bankFlash: THREE.Mesh;
  updateNet: (swishPulse: number, swishDir: [number, number], time: number) => void;
  updateBankFlash: (pulse: number, pos: [number, number] | null) => void;
}

function buildHoopAssembly(): HoopRig {
  const group = new THREE.Group();

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x1e222b,
    roughness: 0.45,
    metalness: 0.55,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    roughness: 0.85,
    metalness: 0.05,
  });

  // Main padded stanchion behind baseline
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.15, 0.95), padMat);
  baseBox.position.set(0, 0.575, -2.55);
  baseBox.castShadow = true;
  group.add(baseBox);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.55, 0.24), poleMat);
  post.position.set(0, 1.775, -2.25);
  post.castShadow = true;
  group.add(post);

  // Overhead horizontal boom arm to backboard mount
  const boomLen = 1.82;
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, boomLen), poleMat);
  boom.position.set(0, 3.36, -2.25 + boomLen * 0.5);
  boom.castShadow = true;
  group.add(boom);

  // Diagonal support strut
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 1.55), poleMat);
  strut.position.set(0, 2.75, -1.72);
  strut.rotation.x = 0.68;
  group.add(strut);

  // Tempered glass backboard (1.80 m x 1.05 m, y: 2.90..3.95, front face at BACKBOARD_Z = -0.375)
  const boardDepth = 0.035;
  const boardCenterZ = BACKBOARD_Z - boardDepth * 0.5;
  const boardCenterY = 3.425;

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f2ff,
    transparent: true,
    opacity: 0.26,
    roughness: 0.08,
    metalness: 0.1,
    transmission: 0.2,
    depthWrite: false,
  });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.80, 1.05, boardDepth), glassMat);
  glass.position.set(0, boardCenterY, boardCenterZ);
  group.add(glass);

  // Brushed aluminum perimeter frame + white inner line + shooter's square
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ee,
    roughness: 0.3,
    metalness: 0.65,
  });
  const sqMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const frameThick = 0.04;
  const addBoardBar = (w: number, h: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.042), mat);
    m.position.set(x, y, z);
    group.add(m);
  };
  // Outer aluminum border
  addBoardBar(1.84, frameThick, 0, 3.95, boardCenterZ, frameMat);
  addBoardBar(1.84, frameThick, 0, 2.90, boardCenterZ, padMat); // Bottom safety pad
  addBoardBar(frameThick, 1.09, -0.90, boardCenterY, boardCenterZ, frameMat);
  addBoardBar(frameThick, 1.09, 0.90, boardCenterY, boardCenterZ, frameMat);

  // Official FIBA shooter's square (0.59 m wide x 0.45 m tall, bottom at y = 3.05 m)
  const sqZ = BACKBOARD_Z + 0.003;
  const sqLine = 0.032;
  const addSqLine = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sqMat);
    m.position.set(x, y, sqZ);
    group.add(m);
  };
  addSqLine(0.59, sqLine, 0, 3.50);
  addSqLine(0.59, sqLine, 0, 3.05);
  addSqLine(sqLine, 0.45, -0.295, 3.275);
  addSqLine(sqLine, 0.45, 0.295, 3.275);

  // Bank-shot kiss flash marker on glass
  const bankFlash = new THREE.Mesh(
    new THREE.RingGeometry(0.05, 0.14, 24),
    new THREE.MeshBasicMaterial({
      color: 0xff8a3d,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    }),
  );
  bankFlash.position.set(0.2, 3.32, BACKBOARD_Z + 0.008);
  group.add(bankFlash);

  // Breakaway Rim + Neck Bracket
  const rimGroup = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf04e18,
    roughness: 0.35,
    metalness: 0.6,
  });
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.16), rimMat);
  neck.position.set(0, RIM_Y - 0.02, -0.295);
  rimGroup.add(neck);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM_RADIUS, 0.015, 14, 36), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, RIM_Y, 0);
  rim.castShadow = true;
  rimGroup.add(rim);
  group.add(rimGroup);

  // Physics-Reactive Woven 3D Basketball Net (LineSegments updated smoothly each frame)
  const netStrands = 12;
  const ringDefs = [
    { y: RIM_Y - 0.015, r: RIM_RADIUS - 0.008 },
    { y: RIM_Y - 0.14, r: 0.185 },
    { y: RIM_Y - 0.28, r: 0.150 },
    { y: RIM_Y - 0.43, r: 0.132 },
  ];
  const segCount = (ringDefs.length - 1) * netStrands * 2 + netStrands;
  const netPositions = new Float32Array(segCount * 2 * 3);
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute('position', new THREE.BufferAttribute(netPositions, 3));
  const netMat = new THREE.LineBasicMaterial({
    color: 0xeef2f7,
    transparent: true,
    opacity: 0.88,
  });
  const netLines = new THREE.LineSegments(netGeo, netMat);
  group.add(netLines);

  const updateNet = (swishPulse: number, swishDir: [number, number], time: number) => {
    const rings: V3[][] = ringDefs.map((rd, rowIdx) => {
      const pts: V3[] = [];
      const rowWeight = rowIdx / (ringDefs.length - 1);
      // Outward flare + directional whip-kick when ball swishes through!
      const flare = swishPulse * 0.095 * Math.sin(rowWeight * Math.PI);
      const kickX = swishDir[0] * swishPulse * 0.14 * rowWeight;
      const kickZ = swishDir[1] * swishPulse * 0.14 * rowWeight;
      const liftY = swishPulse * 0.065 * rowWeight * rowWeight;
      const idleSway = Math.sin(time * 1.9 + rowIdx * 0.8) * 0.004 * rowWeight;

      for (let i = 0; i < netStrands; i++) {
        const angle = ((i + (rowIdx % 2) * 0.5) / netStrands) * Math.PI * 2;
        const rr = rd.r + flare;
        pts.push([
          Math.cos(angle) * rr + kickX + idleSway,
          rd.y + liftY,
          Math.sin(angle) * rr + kickZ,
        ]);
      }
      return pts;
    });

    let ptr = 0;
    const writeSeg = (a: V3, b: V3) => {
      netPositions[ptr++] = a[0];
      netPositions[ptr++] = a[1];
      netPositions[ptr++] = a[2];
      netPositions[ptr++] = b[0];
      netPositions[ptr++] = b[1];
      netPositions[ptr++] = b[2];
    };

    for (let r = 0; r < rings.length - 1; r++) {
      const upper = rings[r];
      const lower = rings[r + 1];
      for (let i = 0; i < netStrands; i++) {
        const nextI = (i + 1) % netStrands;
        writeSeg(upper[i], lower[i]);
        writeSeg(upper[i], lower[r % 2 === 0 ? (i - 1 + netStrands) % netStrands : nextI]);
      }
    }
    // Bottom ring loop
    const bottom = rings[rings.length - 1];
    for (let i = 0; i < netStrands; i++) {
      writeSeg(bottom[i], bottom[(i + 1) % netStrands]);
    }
    netGeo.attributes.position.needsUpdate = true;

    // Subtle rim flex on swish
    rimGroup.position.y = -swishPulse * 0.008;
  };

  const updateBankFlash = (pulse: number, pos: [number, number] | null) => {
    const mat = bankFlash.material as THREE.MeshBasicMaterial;
    if (pulse > 0.02 && pos) {
      bankFlash.position.set(pos[0], pos[1], BACKBOARD_Z + 0.009);
      const s = 0.7 + (1 - pulse) * 0.7;
      bankFlash.scale.set(s, s, 1);
      mat.opacity = pulse * 0.9;
    } else {
      mat.opacity = 0;
    }
  };

  updateNet(0, [0, -1], 0);
  return { group, rimGroup, bankFlash, updateNet, updateBankFlash };
}

/* ---------------- Articulated 3D IK Player Figure ---------------- */

interface PlayerMesh {
  group: THREE.Group;
  shadow: THREE.Mesh;
  update: (s: Solved) => void;
  setVisible: (v: boolean) => void;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpMat4 = new THREE.Matrix4();
const tmpRight = new THREE.Vector3();
const tmpUp = new THREE.Vector3();
const tmpBack = new THREE.Vector3();

function orientLimb(mesh: THREE.Mesh, a: V3, b: V3, radiusTop: number, radiusBot = radiusTop) {
  tmpA.set(a[0], a[1], a[2]);
  tmpB.set(b[0], b[1], b[2]);
  tmpDir.subVectors(tmpB, tmpA);
  const length = tmpDir.length();
  if (length < 1e-4) return;
  tmpMid.addVectors(tmpA, tmpB).multiplyScalar(0.5);
  mesh.position.copy(tmpMid);
  tmpDir.divideScalar(length);
  tmpQuat.setFromUnitVectors(UP_VEC, tmpDir);
  mesh.quaternion.copy(tmpQuat);
  // Note: tapered geometry uses average radius scaling while preserving exact bone length
  const r = (radiusTop + radiusBot) * 0.5;
  mesh.scale.set(r, length, r);
}

function buildPlayerFigure(role: 'aljim' | 'brother'): PlayerMesh {
  const group = new THREE.Group();

  const isAljim = role === 'aljim';
  const skinMat = new THREE.MeshStandardMaterial({
    color: isAljim ? 0xd9b391 : 0xa5b7cc,
    roughness: 0.52,
    metalness: 0.04,
  });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: isAljim ? 0xf4f6fa : 0x2f5da8,
    roughness: 0.58,
    metalness: 0.04,
  });
  const jerseyTrimMat = new THREE.MeshStandardMaterial({
    color: isAljim ? 0xf25c19 : 0x93c5fd,
    roughness: 0.45,
    metalness: 0.06,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: isAljim ? 0x1e222b : 0x1c3052,
    roughness: 0.68,
    metalness: 0.04,
  });
  // Highlight left shooting arm compression sleeve for left-handed Aljim, cool sleeve for right-handed Brother
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: isAljim ? 0xf25c19 : 0x60a5fa,
    roughness: 0.44,
    metalness: 0.06,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isAljim ? 0x1a1d24 : 0x1e293b,
    roughness: 0.8,
    metalness: 0.04,
  });
  const shoeUpperMat = new THREE.MeshStandardMaterial({
    color: isAljim ? 0xf25c19 : 0x60a5fa,
    roughness: 0.42,
    metalness: 0.1,
  });
  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.5,
    metalness: 0.05,
  });

  // Tapered limb geometry: +Y is the distal end (toward elbow/wrist/knee/ankle) -> anatomically tapered!
  const limbTaperGeo = new THREE.CylinderGeometry(0.82, 1.08, 1, 14);
  const limbEvenGeo = new THREE.CylinderGeometry(0.95, 0.95, 1, 14);
  const jointGeo = new THREE.SphereGeometry(1, 14, 12);

  const makeLimb = (mat: THREE.Material, tapered = true) => {
    const m = new THREE.Mesh(tapered ? limbTaperGeo : limbEvenGeo, mat);
    m.castShadow = true;
    group.add(m);
    return m;
  };
  const makeJoint = (r: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(jointGeo, mat);
    m.scale.setScalar(r);
    m.castShadow = true;
    group.add(m);
    return m;
  };

  // Sculpted athletic jersey torso with front chest stripe so facing direction is unmistakable
  const torsoGroup = new THREE.Group();
  const chestMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.128, 0.50, 18), jerseyMat);
  chestMesh.scale.set(1.06, 1, 0.78); // Wider across shoulders, natural front-to-back chest depth!
  chestMesh.castShadow = true;
  torsoGroup.add(chestMesh);

  // Subtle front jersey band (on -Z face since +Z is backward in right-handed basis (R, U, -F)!)
  const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.025), jerseyTrimMat);
  chestBand.position.set(0, 0.08, -0.122);
  torsoGroup.add(chestBand);
  group.add(torsoGroup);

  // Athletic basketball shorts + hip block
  const shortsGroup = new THREE.Group();
  const hipBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.152, 0.21, 16), shortsMat);
  hipBlock.scale.set(1.04, 1, 0.84);
  hipBlock.castShadow = true;
  shortsGroup.add(hipBlock);
  group.add(shortsGroup);

  const shoulderBar = makeLimb(jerseyMat, false);
  const neckMesh = makeLimb(skinMat, false);

  // Sculpted head with athletic hair cap + subtle front headband & nose cue
  const headGroup = new THREE.Group();
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.108, 18, 14), skinMat);
  headSphere.scale.set(0.92, 1.06, 0.98);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Hair cap on top/back (-Z is back inside headGroup since lookAt aims +Z forward!)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.111, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat,
  );
  hairCap.scale.set(0.93, 1.05, 1.0);
  hairCap.position.set(0, 0.01, -0.012);
  headGroup.add(hairCap);

  // Athletic headband + subtle nose bridge pointing forward (+Z) so eyes-up / head fakes read instantly
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.101, 0.012, 8, 22), jerseyTrimMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.set(0, 0.036, 0);
  headGroup.add(headband);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.038, 8), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.005, 0.112);
  headGroup.add(nose);
  group.add(headGroup);

  // Arms: Aljim's LEFT shooting arm wears the orange shooter's sleeve; upper arm & forearm taper cleanly!
  const lUpper = makeLimb(isAljim ? sleeveMat : skinMat, true);
  const lFore = makeLimb(isAljim ? sleeveMat : skinMat, true);
  const rUpper = makeLimb(!isAljim ? sleeveMat : skinMat, true);
  const rFore = makeLimb(!isAljim ? sleeveMat : skinMat, true);

  // Legs: shorts sleeves over upper thighs, athletic skin calves tapering down to ankles
  const lThigh = makeLimb(shortsMat, true);
  const rThigh = makeLimb(shortsMat, true);
  const lShin = makeLimb(skinMat, true);
  const rShin = makeLimb(skinMat, true);

  const lsCap = makeJoint(0.056, jerseyMat);
  const rsCap = makeJoint(0.056, jerseyMat);
  const leCap = makeJoint(0.042, isAljim ? sleeveMat : skinMat);
  const reCap = makeJoint(0.042, !isAljim ? sleeveMat : skinMat);
  const lkCap = makeJoint(0.052, skinMat);
  const rkCap = makeJoint(0.052, skinMat);

  // Sculpted palms oriented along forearm so wrist flick / gooseneck & guide hand read clearly
  const makeHand = () => {
    const h = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.028), skinMat);
    palm.castShadow = true;
    h.add(palm);
    group.add(h);
    return h;
  };
  const lHand = makeHand();
  const rHand = makeHand();

  // Realistic basketball sneakers (white midsole + colored upper)
  const makeShoe = () => {
    const s = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.026, 0.255), shoeSoleMat);
    sole.position.set(0, -0.025, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.058, 0.225), shoeUpperMat);
    upper.position.set(0, 0.012, -0.008);
    upper.castShadow = true;
    s.add(sole, upper);
    group.add(s);
    return s;
  };
  const lShoe = makeShoe();
  const rShoe = makeShoe();

  // Ground contact shadow disc under pelvis
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 24),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  group.add(shadow);

  const orientFoot = (shoe: THREE.Group, heel: V3, toe: V3) => {
    tmpA.set(heel[0], heel[1], heel[2]);
    tmpB.set(toe[0], toe[1], toe[2]);
    tmpMid.addVectors(tmpA, tmpB).multiplyScalar(0.5);
    tmpMid.y = Math.max(0.038, tmpMid.y);
    shoe.position.copy(tmpMid);
    shoe.lookAt(tmpB.x, tmpMid.y, tmpB.z);
  };

  const orientHand = (hand: THREE.Group, elbow: V3, wrist: V3) => {
    hand.position.set(wrist[0], wrist[1], wrist[2]);
    tmpDir.set(wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]);
    if (tmpDir.lengthSq() > 1e-5) {
      tmpDir.normalize();
      tmpQuat.setFromUnitVectors(UP_VEC, tmpDir);
      hand.quaternion.copy(tmpQuat);
    }
  };

  const update = (s: Solved) => {
    // Torso center & VALID right-handed basis (R, U, -F) since R x U = -F!
    tmpMid.set(
      (s.pelvis[0] + s.chest[0]) * 0.5,
      (s.pelvis[1] + s.chest[1]) * 0.5,
      (s.pelvis[2] + s.chest[2]) * 0.5,
    );
    torsoGroup.position.copy(tmpMid);
    tmpRight.set(s.torso.R[0], s.torso.R[1], s.torso.R[2]).normalize();
    tmpUp.set(s.torso.U[0], s.torso.U[1], s.torso.U[2]).normalize();
    tmpBack.set(-s.torso.F[0], -s.torso.F[1], -s.torso.F[2]).normalize();
    tmpMat4.makeBasis(tmpRight, tmpUp, tmpBack);
    torsoGroup.quaternion.setFromRotationMatrix(tmpMat4);

    // Pelvis shorts block with valid right-handed basis
    shortsGroup.position.set(s.pelvis[0], s.pelvis[1] - 0.04, s.pelvis[2]);
    tmpRight.set(s.pelvisFrame.R[0], s.pelvisFrame.R[1], s.pelvisFrame.R[2]).normalize();
    tmpUp.set(s.pelvisFrame.U[0], s.pelvisFrame.U[1], s.pelvisFrame.U[2]).normalize();
    tmpBack.set(-s.pelvisFrame.F[0], -s.pelvisFrame.F[1], -s.pelvisFrame.F[2]).normalize();
    tmpMat4.makeBasis(tmpRight, tmpUp, tmpBack);
    shortsGroup.quaternion.setFromRotationMatrix(tmpMat4);

    orientLimb(shoulderBar, s.ls, s.rs, 0.052);
    orientLimb(neckMesh, s.chest, s.neck, 0.044);

    // Head facing headFwd (+Z of headGroup points toward headFwd via lookAt)
    headGroup.position.set(s.head[0], s.head[1], s.head[2]);
    headGroup.lookAt(
      s.head[0] + s.headFwd[0],
      s.head[1] + s.headFwd[1],
      s.head[2] + s.headFwd[2],
    );

    // Anatomically tapered limbs
    orientLimb(lUpper, s.ls, s.le, 0.046);
    orientLimb(lFore, s.le, s.lh, 0.036);
    orientLimb(rUpper, s.rs, s.re, 0.046);
    orientLimb(rFore, s.re, s.rh, 0.036);

    orientLimb(lThigh, s.lhip, s.lk, 0.068);
    orientLimb(rThigh, s.rhip, s.rk, 0.068);
    orientLimb(lShin, s.lk, s.la, 0.047);
    orientLimb(rShin, s.rk, s.ra, 0.047);

    lsCap.position.set(s.ls[0], s.ls[1], s.ls[2]);
    rsCap.position.set(s.rs[0], s.rs[1], s.rs[2]);
    leCap.position.set(s.le[0], s.le[1], s.le[2]);
    reCap.position.set(s.re[0], s.re[1], s.re[2]);
    lkCap.position.set(s.lk[0], s.lk[1], s.lk[2]);
    rkCap.position.set(s.rk[0], s.rk[1], s.rk[2]);

    orientHand(lHand, s.le, s.lh);
    orientHand(rHand, s.re, s.rh);

    orientFoot(lShoe, s.lheel, s.ltoe);
    orientFoot(rShoe, s.rheel, s.rtoe);

    // Shadow reacts softly to vertical jump height
    const lift = Math.max(0, s.pelvis[1] - 0.90);
    shadow.position.set(s.pelvis[0], 0.004, s.pelvis[2]);
    const sc = 1 + lift * 0.45;
    shadow.scale.set(sc, sc, 1);
    (shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 0.34 - lift * 0.35);
  };

  const setVisible = (v: boolean) => {
    group.visible = v;
  };

  return { group, shadow, update, setVisible };
}

/* ---------------- Tactical Floor Guides (Start Spot, Drive Path, 2-Foot Stops, Cone) ---------------- */

function buildFloorOverlay(guides: DrillFloorGuides | undefined, isLight: boolean): THREE.Group {
  const group = new THREE.Group();
  if (!guides) return group;

  const accentHex = isLight ? 0xc2410c : 0xf97316;
  const footHex = isLight ? 0x15803d : 0x4ade80;

  // Start spot ring
  if (guides.startSpot) {
    const [sx, sz] = guides.startSpot;
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 32),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(sx, 0.009, sz);
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 24),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
      }),
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(sx, 0.008, sz);
    group.add(outer, fill);
  }

  // Extra spots (e.g., Range Ladder rungs or 5-spot markers)
  if (guides.extraSpots) {
    for (const [ex, ez] of guides.extraSpots) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.29, 24),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(ex, 0.008, ez);
      group.add(ring);
    }
  }

  // Drive / Relocation floor arrow path
  if (guides.path && guides.path.length >= 2) {
    const pathMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    group.add(lineStripQuad(guides.path, 0.085, 0.008, pathMat));

    // Arrowhead at path end
    const pPrev = guides.path[guides.path.length - 2];
    const pEnd = guides.path[guides.path.length - 1];
    const angle = Math.atan2(pEnd[0] - pPrev[0], pEnd[1] - pPrev[1]);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 3), pathMat);
    cone.rotation.x = Math.PI / 2;
    cone.rotation.z = -angle;
    cone.scale.set(1, 1, 0.05);
    cone.position.set(pEnd[0], 0.01, pEnd[1]);
    group.add(cone);
  }

  // Paired Two-Foot Landing Pads (highlights Aljim's 2-foot stop rule!)
  if (guides.twoFootStops) {
    const padMat = new THREE.MeshBasicMaterial({
      color: footHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: footHex,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    for (const stop of guides.twoFootStops) {
      const holder = new THREE.Group();
      holder.position.set(stop.x, 0.01, stop.z);
      holder.rotation.y = (stop.yawDeg * Math.PI) / 180;

      // Left & Right shoe-shaped landing pads
      for (const side of [-0.22, 0.22]) {
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.28), padMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(side, 0, 0);
        holder.add(pad);
      }
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.42, 24), ringMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = -0.001;
      holder.add(halo);
      group.add(holder);
    }
  }

  // Training Cone (Solo mode lane obstacle for Pro Hop / Bump drills)
  if (guides.cone) {
    const [cx, cz] = guides.cone;
    const coneGroup = new THREE.Group();
    coneGroup.position.set(cx, 0, cz);
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.45,
      metalness: 0.05,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.34), orangeMat);
    base.position.y = 0.018;
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.56, 16), orangeMat);
    body.position.y = 0.30;
    body.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.095, 0.11, 16),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    stripe.position.y = 0.35;
    coneGroup.add(base, body, stripe);
    group.add(coneGroup);
  }

  return group;
}

/* ---------------- Main CourtStage Controller ---------------- */

export class CourtStage {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private court: ReturnType<typeof buildFibaHalfCourt>;
  private hoop: HoopRig;
  private aljim: PlayerMesh;
  private brother: PlayerMesh;
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private bounceRing: THREE.Mesh;
  private overlayGroup: THREE.Group | null = null;
  private currentIsLight: boolean;
  private camPos = new THREE.Vector3(6.5, 4.4, 8.8);
  private camTarget = new THREE.Vector3(0, 1.4, 2.2);
  private camFov = 44;
  private camInitialized = false;

  // Manual drag-to-orbit spherical coordinates around `orbitTarget`
  private orbitActive = false;
  private orbitAzimuth = 0.65;
  private orbitPolar = 1.05;
  private orbitRadius = 10.5;
  private orbitTarget = new THREE.Vector3(0, 1.35, 2.4);

  constructor(canvas: HTMLCanvasElement, isLight: boolean) {
    this.currentIsLight = isLight;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(isLight ? 0xdbe0e8 : 0x0f1117);
    this.scene.fog = new THREE.Fog(isLight ? 0xdbe0e8 : 0x0f1117, 22, 42);

    this.camera = new THREE.PerspectiveCamera(44, 16 / 10, 0.1, 80);

    // Arena Lighting (crisp directional key light + cool rim bounce + warm hemisphere)
    const hemi = new THREE.HemisphereLight(0xf4f8ff, isLight ? 0x9aa4b2 : 0x1b202b, isLight ? 1.15 : 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, isLight ? 1.35 : 1.55);
    keyLight.position.set(6.5, 13, 8.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    fillLight.position.set(-7, 6, -5);
    this.scene.add(fillLight);

    // Build FIBA half-court & hoop
    this.court = buildFibaHalfCourt(isLight);
    this.scene.add(this.court.group);

    this.hoop = buildHoopAssembly();
    this.scene.add(this.hoop.group);

    // Build articulated IK figures
    this.aljim = buildPlayerFigure('aljim');
    this.brother = buildPlayerFigure('brother');
    this.brother.setVisible(false);
    this.scene.add(this.aljim.group, this.brother.group);

    // Build procedural pebbled basketball + ground shadow + floor bounce ripple
    const ballTex = createBasketballTexture();
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 24, 18),
      new THREE.MeshStandardMaterial({
        map: ballTex,
        roughness: 0.52,
        metalness: 0.04,
      }),
    );
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(BALL_RADIUS * 1.15, 20),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.006;
    this.scene.add(this.ballShadow);

    this.bounceRing = new THREE.Mesh(
      new THREE.RingGeometry(0.10, 0.17, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.bounceRing.rotation.x = -Math.PI / 2;
    this.bounceRing.position.y = 0.011;
    this.scene.add(this.bounceRing);
  }

  setTheme(isLight: boolean) {
    if (this.currentIsLight === isLight) return;
    this.currentIsLight = isLight;
    const bgHex = isLight ? 0xdbe0e8 : 0x0f1117;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, 22, 42);
    this.court.apronMat.color.setHex(isLight ? 0xc5ccd6 : 0x111318);
    this.court.paintMat.color.setHex(isLight ? 0xc4ccd9 : 0x242a37);
    this.court.lineMat.color.setHex(isLight ? 0x181c24 : 0xf0f4f8);
    const oldMap = this.court.floorMat.map;
    this.court.floorMat.map = createCourtSurfaceTexture(isLight);
    this.court.floorMat.needsUpdate = true;
    oldMap?.dispose();
  }

  setFloorGuides(guides: DrillFloorGuides | undefined) {
    if (this.overlayGroup) {
      this.scene.remove(this.overlayGroup);
      this.overlayGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      this.overlayGroup = null;
    }
    if (guides) {
      this.overlayGroup = buildFloorOverlay(guides, this.currentIsLight);
      this.scene.add(this.overlayGroup);
    }
  }

  resize(width: number, height: number) {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  beginManualOrbit() {
    if (!this.orbitActive) {
      this.orbitTarget.copy(this.camTarget);
      const offset = new THREE.Vector3().subVectors(this.camPos, this.orbitTarget);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      this.orbitRadius = Math.max(3.0, Math.min(20, spherical.radius));
      this.orbitAzimuth = spherical.theta;
      this.orbitPolar = Math.max(0.18, Math.min(Math.PI * 0.48, spherical.phi));
      this.orbitActive = true;
    }
  }

  orbitBy(deltaX: number, deltaY: number) {
    this.beginManualOrbit();
    this.orbitAzimuth -= deltaX * 0.0085;
    this.orbitPolar = Math.max(0.16, Math.min(Math.PI * 0.48, this.orbitPolar - deltaY * 0.0075));
  }

  zoomBy(deltaScale: number) {
    this.beginManualOrbit();
    this.orbitRadius = Math.max(3.0, Math.min(20, this.orbitRadius * deltaScale));
  }

  resetCamera(immediate = false) {
    this.orbitActive = false;
    if (immediate) this.camInitialized = false;
  }

  renderFrame(
    player: Solved,
    partner: Solved | null,
    ball: BallState,
    desiredCam: CameraPose,
    hardCut: boolean,
    dtSec: number,
    wallTimeSec: number,
  ) {
    this.aljim.update(player);
    if (partner) {
      this.brother.setVisible(true);
      this.brother.update(partner);
    } else {
      this.brother.setVisible(false);
    }

    // Update basketball (hidden during bodyweight-only prep steps like 2-foot snap-downs)
    this.ballMesh.visible = ball.visible;
    this.ballShadow.visible = ball.visible;
    this.ballMesh.position.set(ball.p[0], ball.p[1], ball.p[2]);
    this.ballMesh.rotation.set(ball.rot[0], ball.rot[1], ball.rot[2]);
    this.ballMesh.scale.set(ball.scale[0], ball.scale[1], ball.scale[2]);

    // Basketball contact shadow
    const h = Math.max(0, ball.p[1] - BALL_RADIUS);
    this.ballShadow.position.set(ball.p[0], 0.006, ball.p[2]);
    const shScale = 1 + h * 0.25;
    this.ballShadow.scale.set(shScale, shScale, 1);
    (this.ballShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.42 - h * 0.11);

    // Dribble bounce ripple ring on the court
    const ringMat = this.bounceRing.material as THREE.MeshBasicMaterial;
    if (ball.bouncePulse > 0.02 && ball.bouncePos) {
      this.bounceRing.position.set(ball.bouncePos[0], 0.011, ball.bouncePos[1]);
      const sc = 0.8 + (1 - ball.bouncePulse) * 2.1;
      this.bounceRing.scale.set(sc, sc, 1);
      ringMat.opacity = ball.bouncePulse * 0.72;
    } else {
      ringMat.opacity = 0;
    }

    // Reactive net swish & backboard bank flash
    this.hoop.updateNet(ball.swishPulse, ball.swishDir, wallTimeSec);
    this.hoop.updateBankFlash(ball.bankPulse, ball.bankPos);

    // Camera placement: manual orbit OR smooth director choreography
    if (this.orbitActive) {
      const sph = new THREE.Spherical(this.orbitRadius, this.orbitPolar, this.orbitAzimuth);
      this.camPos.setFromSpherical(sph).add(this.orbitTarget);
      this.camTarget.copy(this.orbitTarget);
      this.camFov += (44 - this.camFov) * Math.min(1, dtSec * 8);
    } else {
      const targetFov = desiredCam.fov ?? 44;
      if (!this.camInitialized || hardCut) {
        this.camPos.set(desiredCam.pos[0], desiredCam.pos[1], desiredCam.pos[2]);
        this.camTarget.set(desiredCam.target[0], desiredCam.target[1], desiredCam.target[2]);
        this.camFov = targetFov;
        this.camInitialized = true;
      } else {
        const k = 1 - Math.exp(-Math.min(0.1, dtSec) * 6.5);
        this.camPos.lerp(
          tmpA.set(desiredCam.pos[0], desiredCam.pos[1], desiredCam.pos[2]),
          k,
        );
        this.camTarget.lerp(
          tmpB.set(desiredCam.target[0], desiredCam.target[1], desiredCam.target[2]),
          k,
        );
        this.camFov += (targetFov - this.camFov) * k;
      }
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          if ('map' in mat && mat.map instanceof THREE.Texture) mat.map.dispose();
          mat.dispose();
        }
      }
    });
    this.renderer.dispose();
  }
}
