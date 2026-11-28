import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PspDirection } from './portfolioLogic';

export interface BuiltPspModel {
  group: THREE.Group;
  screenCanvas: HTMLCanvasElement;
  screenCtx: CanvasRenderingContext2D;
  screenTex: THREE.CanvasTexture;
  dpadButtons: Record<
    PspDirection,
    {
      mesh: THREE.Mesh;
      mat: THREE.MeshPhysicalMaterial;
      basePos: [number, number, number];
    }
  >;
  hitMeshes: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Custom Sony PSP-1000 silhouette matching the raised center screen hood,
 * recessed upper L/R shoulder steps, circular grip ears, and bottom button chin.
 */
function createPspChassisShape(expand = 0): THREE.Shape {
  const s = new THREE.Shape();
  const e = expand;

  // Start at top-center screen hood, moving clockwise
  s.moveTo(-1.12 - e * 0.2, 0.98 + e);
  s.lineTo(1.12 + e * 0.2, 0.98 + e);
  // Right shoulder step down toward R trigger & grip ear
  s.quadraticCurveTo(1.36 + e, 0.98 + e, 1.48 + e, 0.87 + e);
  s.lineTo(1.66 + e, 0.85 + e);
  // Right semi-circular grip arc
  s.absarc(1.56, -0.01, 0.89 + e, 1.44, -1.44, true);
  // Bottom-right transition to button bar chin
  s.lineTo(1.42 + e, -0.89 - e);
  s.quadraticCurveTo(1.24 + e, -0.96 - e, 1.05 + e, -0.96 - e);
  s.lineTo(-1.05 - e, -0.96 - e);
  s.quadraticCurveTo(-1.24 - e, -0.96 - e, -1.42 - e, -0.89 - e);
  // Left semi-circular grip arc
  s.absarc(-1.56, -0.01, 0.89 + e, -1.7, 1.7, true);
  // Left shoulder step up to center hood
  s.lineTo(-1.48 - e, 0.87 + e);
  s.quadraticCurveTo(-1.36 - e, 0.98 + e, -1.12 - e * 0.2, 0.98 + e);

  return s;
}

/**
 * Sculpted trapezoidal inward-pointing wedge matching the iconic PSP D-pad arrow key.
 */
function createDpadWedgeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.088, 0.085);
  shape.lineTo(0.088, 0.085);
  shape.quadraticCurveTo(0.095, 0.04, 0.062, -0.045);
  shape.lineTo(0.036, -0.085);
  shape.lineTo(-0.036, -0.085);
  shape.lineTo(-0.062, -0.045);
  shape.quadraticCurveTo(-0.095, 0.04, -0.088, 0.085);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

/**
 * High-contrast dark studio environment with crisp white softbox strips so piano-black
 * lacquer catches sharp specular rim reflections without looking washed-out grey.
 */
export function createPspStudioEnvironment(): THREE.Scene {
  const envScene = new RoomEnvironment();
  // Darken default room brightness so black acrylic stays obsidian-black
  envScene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      const m = mesh.material as THREE.MeshStandardMaterial;
      if (m.color) m.color.multiplyScalar(0.28);
      if (m.emissive) m.emissive.multiplyScalar(0.28);
    }
  });

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const brightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const coolRimMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide });
  const darkFloorMat = new THREE.MeshBasicMaterial({ color: 0x020305, side: THREE.DoubleSide });

  const addPanel = (
    mat: THREE.Material,
    px: number,
    py: number,
    pz: number,
    sx: number,
    sy: number,
  ) => {
    const m = new THREE.Mesh(panelGeo, mat);
    m.position.set(px, py, pz);
    m.scale.set(sx, sy, 1);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };

  // Sharp overhead and rim softboxes matching reference reflections
  addPanel(brightMat, -2, 8.5, 5.5, 11, 2.8);
  addPanel(coolRimMat, 6.5, 5, 6.5, 4.5, 5.5);
  addPanel(coolRimMat, -7, 3.5, 5.5, 4.5, 5.5);
  addPanel(darkFloorMat, 0, -8, 3, 16, 10);
  addPanel(brightMat, 0, 4, -8.5, 10, 3);

  return envScene;
}

function createAnalogKnurlTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, s, s);
  for (let y = 4; y < s; y += 8) {
    for (let x = 4; x < s; x += 8) {
      ctx.fillStyle = '#cfcfcf';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createDpadArrowCapTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  // Crisp PlayStation directional triangle outline pointing outward
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(s / 2, 32);
  ctx.lineTo(s / 2 + 24, 78);
  ctx.lineTo(s / 2 - 24, 78);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createActionSymbolTexture(
  symbol: 'triangle' | 'circle' | 'cross' | 'square',
): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const cx = s / 2;
  const cy = s / 2;

  if (symbol === 'triangle') {
    ctx.strokeStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 24);
    ctx.lineTo(cx + 24, cy + 20);
    ctx.lineTo(cx - 24, cy + 20);
    ctx.closePath();
    ctx.stroke();
  } else if (symbol === 'circle') {
    ctx.strokeStyle = '#fca5a5';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.stroke();
  } else if (symbol === 'cross') {
    ctx.strokeStyle = '#93c5fd';
    ctx.beginPath();
    ctx.moveTo(cx - 19, cy - 19);
    ctx.lineTo(cx + 19, cy + 19);
    ctx.moveTo(cx + 19, cy - 19);
    ctx.lineTo(cx - 19, cy + 19);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#f9a8d4';
    ctx.strokeRect(cx - 19, cy - 19, 38, 38);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPillLabelTexture(label: string, widthPx = 160): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = widthPx;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, c.width / 2, c.height / 2 + 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFaceplateDecalTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 460;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Subtle recessed circular wells outline around D-pad and Action buttons
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.2)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(174, 210, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - 174, 210, 78, 0, Math.PI * 2);
  ctx.stroke();

  // Upper micro pill accents next to the screen corners (matching PSP-1000 faceplate vents/screws)
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(218, 108, 22, 10, 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(w - 240, 108, 22, 10, 5);
  ctx.stroke();

  // Bottom translucent control strip curved divider line
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(234, h - 68);
  ctx.lineTo(w - 234, h - 68);
  ctx.stroke();

  // Top-right SONY serif wordmark
  ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
  ctx.font = '700 22px "Times New Roman", Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('SONY', w - 132, 86);

  // Top-left PS PlayStation mark
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.font = '800 italic 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PS', 116, 86);

  // Iconic hollow geometric P S P wordmark centered on lower chin
  const pspY = h - 38;
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.lineWidth = 2.4;
  const cx = w / 2;
  // Left P
  ctx.beginPath();
  ctx.moveTo(cx - 56, pspY + 9);
  ctx.lineTo(cx - 56, pspY - 9);
  ctx.lineTo(cx - 32, pspY - 9);
  ctx.lineTo(cx - 32, pspY);
  ctx.lineTo(cx - 50, pspY);
  ctx.stroke();
  // Middle S
  ctx.beginPath();
  ctx.moveTo(cx + 12, pspY - 9);
  ctx.lineTo(cx - 12, pspY - 9);
  ctx.lineTo(cx - 12, pspY);
  ctx.lineTo(cx + 12, pspY);
  ctx.lineTo(cx + 12, pspY + 9);
  ctx.lineTo(cx - 12, pspY + 9);
  ctx.stroke();
  // Right P
  ctx.beginPath();
  ctx.moveTo(cx + 32, pspY + 9);
  ctx.lineTo(cx + 32, pspY - 9);
  ctx.lineTo(cx + 56, pspY - 9);
  ctx.lineTo(cx + 56, pspY);
  ctx.lineTo(cx + 38, pspY);
  ctx.stroke();

  // Micro speaker pinholes left & right of bottom bar
  ctx.fillStyle = 'rgba(180, 190, 205, 0.48)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(198 + i * 7, h - 42, 1.5, 0, Math.PI * 2);
    ctx.arc(808 + i * 7, h - 42, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right-edge POWER / HOLD labels
  ctx.textAlign = 'right';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.fillText('POWER', w - 98, 344);
  ctx.fillText('HOLD', w - 98, 376);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBackBadgeTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.92)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 108, 0, Math.PI * 2);
  ctx.stroke();

  const grad = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, 92);
  grad.addColorStop(0, 'rgba(239, 68, 68, 0.44)');
  grad.addColorStop(0.7, 'rgba(185, 28, 28, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 94, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 italic 42px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PSP', size / 2, size / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildSonyPspModel(renderer: THREE.WebGLRenderer): BuiltPspModel {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 1. Primary deep piano-black acrylic chassis body
  const bodyShape = createPspChassisShape(0);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.085,
    bevelSize: 0.065,
    bevelSegments: 5,
    curveSegments: 28,
  });
  bodyGeo.translate(0, 0, -0.17);
  const pianoBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x040507,
    metalness: 0.06,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    envMapIntensity: 1.75,
  });
  const chassisMesh = new THREE.Mesh(bodyGeo, pianoBlackMat);
  group.add(chassisMesh);
  disposables.push(bodyGeo, pianoBlackMat);

  // 2. Brushed stainless-steel mid-frame perimeter trim ring + lower rail accent
  const trimShape = createPspChassisShape(0.036);
  const trimGeo = new THREE.ExtrudeGeometry(trimShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 28,
  });
  trimGeo.translate(0, 0, -0.042);
  const chromeTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.16,
    clearcoat: 0.85,
    envMapIntensity: 1.8,
  });
  const trimMesh = new THREE.Mesh(trimGeo, chromeTrimMat);
  group.add(trimMesh);
  disposables.push(trimGeo, chromeTrimMat);

  // 3. Sculpted frosted clear-acrylic L & R shoulder triggers tucked inside shoulder steps
  const triggerGeo = new THREE.BoxGeometry(0.68, 0.12, 0.25);
  const triggerMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.15,
    roughness: 0.16,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.6,
  });
  const leftTrigger = new THREE.Mesh(triggerGeo, triggerMat);
  leftTrigger.position.set(-1.55, 0.9, -0.02);
  leftTrigger.rotation.z = 0.13;
  const rightTrigger = new THREE.Mesh(triggerGeo, triggerMat);
  rightTrigger.position.set(1.55, 0.9, -0.02);
  rightTrigger.rotation.z = -0.13;
  group.add(leftTrigger, rightTrigger);
  disposables.push(triggerGeo, triggerMat);

  // 4. Recessed screen frame + wide 16:9 backlit LCD display + glossy acrylic lens
  const bezelGeo = new THREE.PlaneGeometry(2.48, 1.44);
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x020305,
    metalness: 0.05,
    roughness: 0.25,
  });
  const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
  bezelMesh.position.set(0, 0.06, 0.256);
  group.add(bezelMesh);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 640;
  screenCanvas.height = 360;
  const screenCtx = screenCanvas.getContext('2d')!;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const lcdGeo = new THREE.PlaneGeometry(2.36, 1.33);
  const lcdMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const lcdMesh = new THREE.Mesh(lcdGeo, lcdMat);
  lcdMesh.position.set(0, 0.06, 0.26);
  group.add(lcdMesh);

  const screenGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.04,
    roughness: 0.03,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const screenGlassMesh = new THREE.Mesh(lcdGeo, screenGlassMat);
  screenGlassMesh.position.set(0, 0.06, 0.264);
  group.add(screenGlassMesh);
  disposables.push(bezelGeo, bezelMat, lcdGeo, lcdMat, screenTex, screenGlassMat);

  // 5. Front faceplate crisp silkscreen decals
  const decalGeo = new THREE.PlaneGeometry(4.42, 1.98);
  const decalTex = createFaceplateDecalTexture();
  const decalMat = new THREE.MeshBasicMaterial({
    map: decalTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const decalMesh = new THREE.Mesh(decalGeo, decalMat);
  decalMesh.position.set(0, 0, 0.259);
  group.add(decalMesh);
  disposables.push(decalGeo, decalTex, decalMat);

  // 6. Sculpted smoked-acrylic bottom pill buttons with printed labels centered cleanly on each cap
  const pillBtnMat = new THREE.MeshPhysicalMaterial({
    color: 0x161920,
    metalness: 0.3,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.7,
  });
  disposables.push(pillBtnMat);

  const bottomButtonsSpec: { x: number; w: number; label: string }[] = [
    { x: -1.03, w: 0.18, label: 'HOME' },
    { x: -0.62, w: 0.34, label: '- VOL +' },
    { x: 0.39, w: 0.1, label: '▭' },
    { x: 0.56, w: 0.1, label: '♪' },
    { x: 0.85, w: 0.18, label: 'SELECT' },
    { x: 1.12, w: 0.18, label: 'START' },
  ];

  for (const b of bottomButtonsSpec) {
    const capGeo = new THREE.CapsuleGeometry(0.032, Math.max(0.03, b.w - 0.06), 4, 8);
    capGeo.rotateZ(Math.PI / 2);
    const pm = new THREE.Mesh(capGeo, pillBtnMat);
    pm.position.set(b.x, -0.825, 0.26);
    pm.scale.set(1, 0.72, 0.65);
    group.add(pm);

    const lblGeo = new THREE.PlaneGeometry(b.w + 0.02, 0.068);
    const lblTex = createPillLabelTexture(b.label, Math.round(b.w * 640));
    const lblMat = new THREE.MeshBasicMaterial({
      map: lblTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const lblMesh = new THREE.Mesh(lblGeo, lblMat);
    lblMesh.position.set(b.x, -0.825, 0.283);
    group.add(lblMesh);
    disposables.push(capGeo, lblGeo, lblTex, lblMat);
  }

  // 7. Interactive 4-Way D-Pad (Left side: sculpted inward-pointing trapezoidal wedges)
  const dpadGroup = new THREE.Group();
  dpadGroup.position.set(-1.66, 0.11, 0.262);
  group.add(dpadGroup);

  const dpadDishGeo = new THREE.RingGeometry(0.11, 0.32, 32);
  const dpadDishMat = new THREE.MeshStandardMaterial({
    color: 0x07080c,
    metalness: 0.2,
    roughness: 0.45,
  });
  const dpadDish = new THREE.Mesh(dpadDishGeo, dpadDishMat);
  dpadGroup.add(dpadDish);
  disposables.push(dpadDishGeo, dpadDishMat);

  const dpadWedgeGeo = createDpadWedgeGeometry();
  const dpadArrowGeo = new THREE.PlaneGeometry(0.11, 0.11);
  const dpadArrowTex = createDpadArrowCapTexture();
  const dpadArrowMat = new THREE.MeshBasicMaterial({
    map: dpadArrowTex,
    transparent: true,
    opacity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const dpadProxyGeo = new THREE.BoxGeometry(0.28, 0.28, 0.22);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(dpadWedgeGeo, dpadArrowGeo, dpadArrowTex, dpadArrowMat, dpadProxyGeo, proxyMat);

  const dpadButtons: Record<
    PspDirection,
    { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; basePos: [number, number, number] }
  > = {} as never;
  const hitMeshes: THREE.Object3D[] = [];

  const dpadSpec: { dir: PspDirection; x: number; y: number; rotZ: number }[] = [
    { dir: 'up', x: 0, y: 0.19, rotZ: 0 },
    { dir: 'down', x: 0, y: -0.19, rotZ: Math.PI },
    { dir: 'left', x: -0.19, y: 0, rotZ: Math.PI / 2 },
    { dir: 'right', x: 0.19, y: 0, rotZ: -Math.PI / 2 },
  ];

  for (const item of dpadSpec) {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x101319,
      emissive: 0x000000,
      metalness: 0.25,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
    });
    const mesh = new THREE.Mesh(dpadWedgeGeo, mat);
    mesh.position.set(item.x, item.y, 0.028);
    mesh.rotation.z = item.rotZ;

    const arrowCap = new THREE.Mesh(dpadArrowGeo, dpadArrowMat);
    arrowCap.position.set(0, 0.01, 0.036);
    mesh.add(arrowCap);

    dpadGroup.add(mesh);
    disposables.push(mat);

    const proxy = new THREE.Mesh(dpadProxyGeo, proxyMat);
    proxy.position.set(item.x, item.y, 0.05);
    proxy.layers.set(1);
    proxy.userData.pspDirection = item.dir;
    dpadGroup.add(proxy);
    hitMeshes.push(proxy);

    dpadButtons[item.dir] = {
      mesh,
      mat,
      basePos: [item.x, item.y, 0.028],
    };
  }

  // 8. Analog Thumbstick with stippled knurl bump texture
  const stickGeo = new THREE.CylinderGeometry(0.165, 0.175, 0.045, 28);
  stickGeo.rotateX(Math.PI / 2);
  const knurlTex = createAnalogKnurlTexture();
  const stickMat = new THREE.MeshStandardMaterial({
    color: 0x12141a,
    metalness: 0.15,
    roughness: 0.82,
    bumpMap: knurlTex,
    bumpScale: 0.012,
  });
  const stickMesh = new THREE.Mesh(stickGeo, stickMat);
  stickMesh.position.set(-1.58, -0.45, 0.268);
  group.add(stickMesh);
  disposables.push(stickGeo, knurlTex, stickMat);

  // 9. PlayStation Action Buttons (Triangle, Circle, Cross, Square) inside right well
  const actionSpec: {
    sym: 'triangle' | 'circle' | 'cross' | 'square';
    x: number;
    y: number;
  }[] = [
    { sym: 'triangle', x: 1.66, y: 0.315 },
    { sym: 'circle', x: 1.87, y: 0.11 },
    { sym: 'cross', x: 1.66, y: -0.095 },
    { sym: 'square', x: 1.45, y: 0.11 },
  ];
  const actionBtnGeo = new THREE.CylinderGeometry(0.092, 0.098, 0.058, 24);
  actionBtnGeo.rotateX(Math.PI / 2);
  const actionTopGeo = new THREE.CircleGeometry(0.086, 24);
  disposables.push(actionBtnGeo, actionTopGeo);

  for (const a of actionSpec) {
    const btn = new THREE.Mesh(actionBtnGeo, pianoBlackMat);
    btn.position.set(a.x, a.y, 0.268);
    group.add(btn);

    const symTex = createActionSymbolTexture(a.sym);
    const symMat = new THREE.MeshBasicMaterial({
      map: symTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const topCap = new THREE.Mesh(actionTopGeo, symMat);
    topCap.position.set(a.x, a.y, 0.3);
    group.add(topCap);
    disposables.push(symTex, symMat);
  }

  // 10. Power green LED + left orange MS/WLAN status micro LEDs
  const ledGeo = new THREE.SphereGeometry(0.02, 12, 12);
  const powerLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const powerLed = new THREE.Mesh(ledGeo, powerLedMat);
  powerLed.position.set(2.12, -0.43, 0.252);
  group.add(powerLed);

  const wlanLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const wlanLed = new THREE.Mesh(ledGeo, wlanLedMat);
  wlanLed.position.set(-2.08, -0.44, 0.25);
  group.add(wlanLed);

  const dimLedMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
  const holdLed = new THREE.Mesh(ledGeo, dimLedMat);
  holdLed.position.set(2.12, -0.57, 0.25);
  group.add(holdLed);
  disposables.push(ledGeo, powerLedMat, wlanLedMat, dimLedMat);

  // 11. Back UMD Metallic Ring + Crimson/Silver PSP Emblem
  const umdRingGeo = new THREE.TorusGeometry(0.62, 0.026, 12, 48);
  const umdRing = new THREE.Mesh(umdRingGeo, chromeTrimMat);
  umdRing.position.set(0, 0, -0.258);
  group.add(umdRing);

  const backBadgeGeo = new THREE.PlaneGeometry(1.16, 1.16);
  const backBadgeTex = createBackBadgeTexture();
  const backBadgeMat = new THREE.MeshBasicMaterial({
    map: backBadgeTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const backBadge = new THREE.Mesh(backBadgeGeo, backBadgeMat);
  backBadge.rotation.y = Math.PI;
  backBadge.position.set(0, 0, -0.262);
  group.add(backBadge);
  disposables.push(umdRingGeo, backBadgeGeo, backBadgeTex, backBadgeMat);

  return {
    group,
    screenCanvas,
    screenCtx,
    screenTex,
    dpadButtons,
    hitMeshes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
