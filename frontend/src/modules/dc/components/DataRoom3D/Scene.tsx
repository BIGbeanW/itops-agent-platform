import { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Rack3D, SlotInfo } from './types';

interface SceneProps {
  racks: Rack3D[];
  slotsByRack?: Record<string, SlotInfo[]>;
  onRackClick: (rackId: string) => void;
  selectedRackId?: string | null;
  hoveredRackId?: string | null;
  onHoverChange?: (rackId: string | null) => void;
}

/** Three.js 对象的 userData 扩展属性 */
interface RackUserData {
  rackId?: string;
  isRackDoor?: boolean;
  isStatusLed?: boolean;
  isGlow?: boolean;
  targetRotation?: number;
}

type ThreeObject = THREE.Object3D & { isMesh?: boolean; material?: THREE.Material & { opacity?: number }; userData: RackUserData };

// ── 纹理缓存 ──
const texCache: Record<string, THREE.CanvasTexture> = {};

function floorTex(): THREE.CanvasTexture {
  if (texCache._floor) return texCache._floor;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4a5a6a';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    for (let y = 0; y < 256; y += 3) {
      const n = (Math.random() - 0.5) * 10;
      const v = Math.max(0, Math.min(255, 74 + n));
      ctx.fillStyle = `rgb(${v},${v+8},${v+20})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }
  ctx.strokeStyle = '#3a4a55';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);
  ctx.strokeStyle = 'rgba(100,120,140,0.5)';
  ctx.lineWidth = 1;
  [64, 128, 192].forEach(p => {
    ctx.beginPath(); ctx.moveTo(p, 4); ctx.lineTo(p, 252); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, p); ctx.lineTo(252, p); ctx.stroke();
  });
  texCache._floor = new THREE.CanvasTexture(c);
  return texCache._floor;
}

function labelTex(id: string, warn: boolean): THREE.CanvasTexture {
  const k = `L_${id}_${warn}`;
  if (texCache[k]) return texCache[k];
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  if (warn) { g.addColorStop(0, 'rgba(255,80,50,0.15)'); g.addColorStop(0.5, 'rgba(255,80,50,0.3)'); g.addColorStop(1, 'rgba(255,80,50,0.15)'); }
  else { g.addColorStop(0, 'rgba(0,212,255,0.1)'); g.addColorStop(0.5, 'rgba(0,212,255,0.22)'); g.addColorStop(1, 'rgba(0,212,255,0.1)'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = warn ? 'rgba(255,100,60,0.6)' : 'rgba(0,212,255,0.5)';
  ctx.lineWidth = 2; ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = warn ? '#ff8866' : '#00d4ff';
  ctx.font = 'bold 32px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = warn ? '#ff4422' : '#00aacc'; ctx.shadowBlur = 8;
  ctx.fillText(id, 128, 34);
  texCache[k] = new THREE.CanvasTexture(c);
  return texCache[k];
}

const geo = {
  led: new THREE.SphereGeometry(0.02, 4, 4),
  glow: new THREE.SphereGeometry(0.035, 4, 4),
  foot: new THREE.CylinderGeometry(0.06, 0.08, 0.1, 8),
};

// 提亮机柜颜色
const mats = {
  bodyN: new THREE.MeshStandardMaterial({ color: 0x6a7a8a, metalness: 0.6, roughness: 0.35 }),
  bodyW: new THREE.MeshStandardMaterial({ color: 0x7a5a3a, metalness: 0.6, roughness: 0.35 }),
  top: new THREE.MeshStandardMaterial({ color: 0x7a8a9a, metalness: 0.7, roughness: 0.25 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x8a9aaa, metalness: 0.85, roughness: 0.15 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xaaddff, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.08 }),
  serverN: new THREE.MeshStandardMaterial({ color: 0x5a6a7a, metalness: 0.5, roughness: 0.35 }),
  serverW: new THREE.MeshStandardMaterial({ color: 0x6a5a3a, metalness: 0.5, roughness: 0.35 }),
  ledG: new THREE.MeshBasicMaterial({ color: 0x00ff88 }),
  ledC: new THREE.MeshBasicMaterial({ color: 0x00d4ff }),
  ledR: new THREE.MeshBasicMaterial({ color: 0xff4444 }),
  glowG: new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }),
  glowR: new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }),
  sideC: new THREE.MeshBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }),
  sideO: new THREE.MeshBasicMaterial({ color: 0xff6644, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }),
};

const RW = 2.2, RD = 1.2, RH = 5.5;

function createRack(rack: Rack3D, slots: SlotInfo[]): THREE.Group {
  const g = new THREE.Group();
  g.userData = { rackId: rack.id };
  const warn = rack.alertCount > 0;
  const bm = warn ? mats.bodyW : mats.bodyN;
  const sm = warn ? mats.serverW : mats.serverN;
  const sgm = warn ? mats.sideO : mats.sideC;

  const back = new THREE.Mesh(new THREE.BoxGeometry(RW, RH, 0.06), bm);
  back.position.set(0, RH / 2, -RD / 2);
  back.castShadow = back.receiveShadow = true; g.add(back);

  const left = new THREE.Mesh(new THREE.BoxGeometry(0.06, RH, RD), bm);
  left.position.set(-RW / 2, RH / 2, 0);
  left.castShadow = left.receiveShadow = true; g.add(left);

  const right = new THREE.Mesh(new THREE.BoxGeometry(0.06, RH, RD), bm);
  right.position.set(RW / 2, RH / 2, 0);
  right.castShadow = right.receiveShadow = true; g.add(right);

  const top = new THREE.Mesh(new THREE.BoxGeometry(RW + 0.1, 0.06, RD + 0.1), mats.top);
  top.position.y = RH + 0.03; top.castShadow = true; g.add(top);

  const bottom = new THREE.Mesh(new THREE.BoxGeometry(RW + 0.1, 0.04, RD + 0.1), bm);
  bottom.position.y = 0.02; bottom.castShadow = true; g.add(bottom);

  [[-RW / 2 + 0.2, -RD / 2 + 0.2], [RW / 2 - 0.2, -RD / 2 + 0.2], [-RW / 2 + 0.2, RD / 2 - 0.2], [RW / 2 - 0.2, RD / 2 - 0.2]].forEach(([fx, fz]) => {
    const f = new THREE.Mesh(geo.foot, mats.top);
    f.position.set(fx, 0.05, fz); g.add(f);
  });

  // 单开门：铰链在机柜右前侧，整扇门绕此铰链向左侧外开
  const ft = 0.04;
  const fm = mats.frame;
  const doorWidth = RW - 0.1;

  const doorPivot = new THREE.Group();
  // 铰链放在右前侧（现实服务器机柜单开门多为右铰链）
  doorPivot.position.set(RW / 2 - ft / 2, 0, RD / 2);
  doorPivot.userData = { isRackDoor: true, side: 'right' };

  // 玻璃面中心相对 pivot 向左偏移半门宽
  const glass = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, RH - 0.1, 0.02), mats.glass);
  glass.position.set(-doorWidth / 2, RH / 2, 0); doorPivot.add(glass);

  // 边框：顶/底/左（铰链侧不需外框）
  const tf = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, ft, ft), fm);
  tf.position.set(-doorWidth / 2, RH + ft / 2, 0); doorPivot.add(tf);
  const bf = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, ft, ft), fm);
  bf.position.set(-doorWidth / 2, ft / 2, 0); doorPivot.add(bf);
  const of = new THREE.Mesh(new THREE.BoxGeometry(ft, RH - 0.1, ft), fm);
  // 外侧边框（门的左边缘，远离铰链一侧）
  of.position.set(-doorWidth, RH / 2, 0); doorPivot.add(of);

  // 把手在门的内侧左侧（远离铰链，便于开门）
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.2, 0.06), fm);
  handle.position.set(-doorWidth + 0.2, RH / 2, 0.04); doorPivot.add(handle);

  g.add(doorPivot);

  const units = rack.totalU || 42;
  const uh = RH / units;
  for (const slot of slots) {
    const start = Math.max(1, Math.min(units, slot.startU));
    const end = Math.max(start, Math.min(units, slot.endU));
    const span = end - start + 1;
    const y = uh * (start - 1 + span / 2);
    const server = new THREE.Mesh(new THREE.BoxGeometry(RW - 0.3, uh * span * 0.86, RD - 0.2), sm);
    server.position.set(0, y, 0); server.castShadow = true; g.add(server);
    const led = new THREE.Mesh(geo.led, warn ? mats.ledR : mats.ledC);
    led.position.set(-RW / 2 + 0.2, y, RD / 2 - 0.02); g.add(led);
  }

  const lt = labelTex(rack.name, warn);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.4),
    new THREE.MeshBasicMaterial({ map: lt, transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  label.position.set(0, RH + 0.5, RD / 2 + 0.01); g.add(label);

  const sl = new THREE.Mesh(geo.led, warn ? mats.ledR : mats.ledG);
  sl.position.set(0, RH + 0.03, RD / 2 + 0.01); sl.scale.setScalar(3);
  sl.userData = { isStatusLed: true }; g.add(sl);
  const sg = new THREE.Mesh(geo.glow, warn ? mats.glowR : mats.glowG);
  sg.position.copy(sl.position); sg.scale.setScalar(3);
  sg.userData = { isGlow: true }; g.add(sg);

  const lg = new THREE.Mesh(new THREE.BoxGeometry(0.01, RH * 0.9, 0.01), sgm);
  lg.position.set(-RW / 2 - 0.01, RH / 2, RD / 2 - 0.05); g.add(lg);
  const rg = new THREE.Mesh(new THREE.BoxGeometry(0.01, RH * 0.9, 0.01), sgm);
  rg.position.set(RW / 2 + 0.01, RH / 2, RD / 2 - 0.05); g.add(rg);

  return g;
}

function createEnv(scene: THREE.Scene) {
  const ft = floorTex();
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(80, 80);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ map: ft, color: 0x6a7a8a, metalness: 0.05, roughness: 0.8 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(180, 60, 0x4488aa, 0x335577);
  grid.position.y = 0.02;
  grid.material.opacity = 0.5;
  grid.material.transparent = true;
  scene.add(grid);
}

const FLOOR_OFFSET = 3.5;
const TGT_Y = FLOOR_OFFSET + RH / 2;
const SPACING_X = 3.4;
const SPACING_Z = 5.2;
const ROOM_GAP_X = 8;
const ROOM_GAP_Z = 14;
const roomPadMat = new THREE.MeshStandardMaterial({ color: 0x1a2838, metalness: 0.08, roughness: 0.92 });

function columnsFor(count: number, rows?: number): number {
  if (rows && rows > 0) return Math.max(1, Math.ceil(count / rows));
  if (count <= 1) return 1;
  if (count <= 4) return count;
  if (count <= 9) return 3;
  return 6;
}

function roomLabelTex(name: string): THREE.CanvasTexture {
  const key = `room_${name}`;
  if (texCache[key]) return texCache[key];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(8, 20, 36, 0.72)';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.7)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = '#e8f6ff';
  ctx.font = 'bold 40px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 256, 50);
  texCache[key] = new THREE.CanvasTexture(canvas);
  return texCache[key];
}

interface RoomLayout {
  positions: Map<string, { x: number; z: number }>;
  rooms: Array<{ name: string; cx: number; cz: number; spanX: number; spanZ: number }>;
  bounds: { cx: number; cz: number; spanX: number; spanZ: number };
}

/** 同一机房的机柜排成网格，机房之间留出间隔，整体居中 */
function layoutRacks(racks: Rack3D[]): RoomLayout {
  const groups: Array<{ key: string; name: string; rows?: number; racks: Rack3D[] }> = [];
  for (const rack of racks) {
    const key = rack.roomId || rack.roomName || 'default';
    let group = groups.find((item) => item.key === key);
    if (!group) {
      group = { key, name: rack.roomName || rack.roomLabel || '机房', rows: rack.roomRows, racks: [] };
      groups.push(group);
    }
    group.racks.push(rack);
  }

  const positions = new Map<string, { x: number; z: number }>();
  const rooms: RoomLayout['rooms'] = [];
  if (groups.length === 0) {
    return { positions, rooms, bounds: { cx: 0, cz: 0, spanX: 12, spanZ: 12 } };
  }

  const perRow = groups.length > 3 ? Math.ceil(groups.length / 2) : groups.length;
  let cursorX = 0;
  let cursorZ = 0;
  let rowDepth = 0;
  groups.forEach((group, index) => {
    if (index > 0 && index % perRow === 0) {
      cursorX = 0;
      cursorZ -= rowDepth + ROOM_GAP_Z;
      rowDepth = 0;
    }
    const cols = columnsFor(group.racks.length, group.rows);
    const rows = Math.ceil(group.racks.length / cols);
    const width = Math.max(cols - 1, 0) * SPACING_X;
    const depth = Math.max(rows - 1, 0) * SPACING_Z;
    group.racks.forEach((rack, rackIndex) => {
      const col = rackIndex % cols;
      const row = Math.floor(rackIndex / cols);
      positions.set(rack.id, { x: cursorX + col * SPACING_X, z: cursorZ - row * SPACING_Z });
    });
    rooms.push({
      name: group.name,
      cx: cursorX + width / 2,
      cz: cursorZ - depth / 2,
      spanX: width + SPACING_X,
      spanZ: depth + SPACING_Z,
    });
    rowDepth = Math.max(rowDepth, depth);
    cursorX += width + ROOM_GAP_X;
  });

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const point of positions.values()) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z);
    maxZ = Math.max(maxZ, point.z);
  }
  const shiftX = (minX + maxX) / 2;
  const shiftZ = (minZ + maxZ) / 2;
  for (const [id, point] of positions) {
    positions.set(id, { x: point.x - shiftX, z: point.z - shiftZ });
  }
  for (const room of rooms) {
    room.cx -= shiftX;
    room.cz -= shiftZ;
  }
  return {
    positions,
    rooms,
    bounds: { cx: 0, cz: 0, spanX: (maxX - minX) + SPACING_X, spanZ: (maxZ - minZ) + SPACING_Z },
  };
}

function cameraFor(bounds: RoomLayout['bounds']): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const span = Math.max(bounds.spanX, bounds.spanZ, 12);
  const dist = span * 0.95 + 22;
  // 抬高俯角，避免前排挡住后排
  return {
    pos: new THREE.Vector3(bounds.cx, TGT_Y + dist * 0.95, bounds.cz + dist * 0.72),
    target: new THREE.Vector3(bounds.cx, TGT_Y, bounds.cz),
  };
}

export default function Scene({ racks, slotsByRack, onRackClick, selectedRackId, hoveredRackId, onHoverChange }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const rackMap = useRef<Map<string, THREE.Group>>(new Map());
  const roomGroups = useRef<THREE.Group[]>([]);
  const ray = useRef(new THREE.Raycaster());
  const mouse = useRef(new THREE.Vector2());
  const anim = useRef<{ doors: THREE.Group[]; leds: THREE.Mesh[]; glows: THREE.Mesh[] }>({ doors: [], leds: [], glows: [] });
  const isTweeningView = useRef(false);
  const tweenGen = useRef(0);
  const layoutKey = useRef('');

  // 初始化
  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e2e3e);
    scene.fog = new THREE.Fog(0x1e2e3e, 80, 320);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 500);
    camera.position.set(0, TGT_Y + 18, 48);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false });
    renderer.setClearColor(0x1e2e3e);
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.5;
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, cv);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minDistance = 6;
    controls.maxDistance = 180;
    controls.target.set(0, TGT_Y, 0);
    controlsRef.current = controls;

    // 灯光
    scene.add(new THREE.AmbientLight(0xbbccdd, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.3);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 120;
    sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
    sun.shadow.camera.top = 60; sun.shadow.camera.bottom = -60;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    scene.add(new THREE.DirectionalLight(0x99aacc, 0.5)).position.set(-20, 25, -10);
    scene.add(new THREE.DirectionalLight(0xaabbdd, 0.4)).position.set(20, 20, 10);
    scene.add(new THREE.PointLight(0x00d4ff, 2.5, 50)).position.set(-10, 8, 0);
    scene.add(new THREE.PointLight(0x00d4ff, 2.5, 50)).position.set(10, 8, 0);
    scene.add(new THREE.PointLight(0x4488ff, 1.5, 40)).position.set(0, 10, 0);
    scene.add(new THREE.HemisphereLight(0x99aacc, 0x445566, 0.6));

    createEnv(scene);

    // 交互
    let dragging = false, ds = { x: 0, y: 0 };

    const onDown = (e: PointerEvent) => {
      dragging = false; ds = { x: e.clientX, y: e.clientY };
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerup', onUp);
    };
    const onMove = (e: PointerEvent) => {
      if (Math.abs(e.clientX - ds.x) > 3 || Math.abs(e.clientY - ds.y) > 3) dragging = true;
      const r = cv.getBoundingClientRect();
      mouse.current.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.current.setFromCamera(mouse.current, camera);
      const hits = ray.current.intersectObjects(
        Array.from(rackMap.current.values()).flatMap(g => { const a: THREE.Object3D[] = []; g.traverse(c => { if ((c as ThreeObject).isMesh) a.push(c); }); return a; }),
        false
      );
      let hid: string | null = null;
      if (hits.length > 0) { let c: THREE.Object3D | null = hits[0].object; while (c && !(c as ThreeObject).userData?.rackId) c = c.parent; if (c) hid = (c as ThreeObject).userData.rackId ?? null; }
      onHoverChange?.(hid);
    };
    const onUp = (e: PointerEvent) => {
      cv.removeEventListener('pointermove', onMove);
      cv.removeEventListener('pointerup', onUp);
      if (dragging) return;
      const r = cv.getBoundingClientRect();
      mouse.current.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.current.setFromCamera(mouse.current, camera);
      const hits = ray.current.intersectObjects(
        Array.from(rackMap.current.values()).flatMap(g => { const a: THREE.Object3D[] = []; g.traverse(c => { if ((c as ThreeObject).isMesh) a.push(c); }); return a; }),
        false
      );
      if (hits.length > 0) { let c: THREE.Object3D | null = hits[0].object; while (c && !(c as ThreeObject).userData?.rackId) c = c.parent; if (c) onRackClick((c as ThreeObject).userData.rackId!); }
    };
    cv.addEventListener('pointerdown', onDown);

    const onResize = () => {
      const r = cv.getBoundingClientRect();
      camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
      renderer.setSize(r.width, r.height, false);
    };
    window.addEventListener('resize', onResize);

    let aid: number;
    const loop = () => {
      aid = requestAnimationFrame(loop);
      // 视图 tween 期间不调用 controls.update()，否则 OrbitControls 会用旧 spherical 反算 camera.position 覆盖 tween
      if (!isTweeningView.current) controls.update();
      const t = Date.now() * 0.001;

      anim.current.doors.forEach(d => {
        const tg = (d.userData as RackUserData).targetRotation || 0;
        const df = tg - d.rotation.y;
        if (Math.abs(df) > 0.001) d.rotation.y += df * 0.1;
        else d.rotation.y = tg;
      });
      anim.current.leds.forEach(l => { ((l as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.6 * Math.sin(t * 3); });
      anim.current.glows.forEach(g => {
        g.scale.setScalar(0.7 + 0.5 * Math.sin(t * 3));
        ((g as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.15 + 0.3 * Math.sin(t * 3);
      });
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      window.removeEventListener('resize', onResize);
      cv.removeEventListener('pointerdown', onDown);
      cancelAnimationFrame(aid);
      renderer.dispose();
      scene.clear();
      controls.dispose();
    };
  }, []);

  // 按机房摆放机柜，并在机房切换时把镜头对准当前范围
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    roomGroups.current.forEach((group) => scene.remove(group));
    roomGroups.current = [];
    rackMap.current.forEach((group) => scene.remove(group));
    rackMap.current.clear();
    anim.current = { doors: [], leds: [], glows: [] };

    const layout = layoutRacks(racks);
    for (const room of layout.rooms) {
      const roomGroup = new THREE.Group();
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(room.spanX + 3, room.spanZ + 3),
        roomPadMat,
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(room.cx, 0.04, room.cz);
      roomGroup.add(pad);

      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(7, 1.3),
        new THREE.MeshBasicMaterial({ map: roomLabelTex(room.name), transparent: true, depthWrite: false }),
      );
      label.position.set(room.cx, FLOOR_OFFSET + RH + 1.4, room.cz + room.spanZ / 2 + 1.2);
      roomGroup.add(label);
      scene.add(roomGroup);
      roomGroups.current.push(roomGroup);
    }

    racks.forEach((rack) => {
      const point = layout.positions.get(rack.id);
      if (!point) return;
      const rackGroup = createRack(rack, slotsByRack?.[rack.id] || []);
      rackGroup.position.set(point.x, FLOOR_OFFSET, point.z);
      scene.add(rackGroup);
      rackMap.current.set(rack.id, rackGroup);
      rackGroup.traverse((obj) => {
        if ((obj as ThreeObject).userData?.isRackDoor) anim.current.doors.push(obj as THREE.Group);
        if ((obj as ThreeObject).userData?.isStatusLed) anim.current.leds.push(obj as THREE.Mesh);
        if ((obj as ThreeObject).userData?.isGlow) anim.current.glows.push(obj as THREE.Mesh);
      });
    });

    const key = racks.map((rack) => `${rack.roomId || ''}:${rack.id}:${rack.roomRows || 0}`).join(',');
    if (key === layoutKey.current) return;
    layoutKey.current = key;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const next = cameraFor(layout.bounds);
    const gen = ++tweenGen.current;
    isTweeningView.current = true;
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const started = Date.now();
    const step = () => {
      if (tweenGen.current !== gen) return;
      const t = Math.min((Date.now() - started) / 700, 1);
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      camera.position.lerpVectors(startPos, next.pos, ease);
      controls.target.lerpVectors(startTarget, next.target, ease);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        controls.update();
        isTweeningView.current = false;
      }
    };
    step();
  }, [racks, slotsByRack]);

  // 高亮
  useEffect(() => {
    rackMap.current.forEach((g, id) => {
      const sel = id === selectedRackId, hov = id === hoveredRackId;
      g.scale.setScalar(sel || hov ? 1.03 : 1);
      g.traverse(o => {
        if ((o as ThreeObject).userData?.isRackDoor) {
          // 单开门：铰链在右，门向左侧外开约 110°（绕 Y 逆时针 = 正角度）
          (o as ThreeObject).userData.targetRotation = sel ? Math.PI * (110 / 180) : 0;
        }
      });
    });
  }, [selectedRackId, hoveredRackId]);

  return (
    <canvas ref={canvasRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />
  );
}
