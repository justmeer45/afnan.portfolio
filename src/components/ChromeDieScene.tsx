import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  clamp,
  computeDieScrollTransform,
  computeTrackerConfidence,
  getDieFaceSpecs,
} from '../utils/portfolioLogic';

interface ChromeDieSceneProps {
  inverted: boolean;
}

// Pre-allocated scratch math helpers (zero GC inside render loop)
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _mat4 = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);
const _normal = new THREE.Vector3();

function createChromeMicroTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = 195 + Math.floor(Math.sin(y * 0.45) * 16 + (Math.random() - 0.5) * 22);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createChromeStudioEnvironment(): THREE.Scene {
  const envScene = new RoomEnvironment();

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const brightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const silverMat = new THREE.MeshBasicMaterial({ color: 0xdbe4f0, side: THREE.DoubleSide });
  const darkBandMat = new THREE.MeshBasicMaterial({ color: 0x090b10, side: THREE.DoubleSide });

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

  addPanel(brightMat, 0, 9, 4, 14, 8);
  addPanel(brightMat, 7, 5, 7, 7, 8);
  addPanel(silverMat, -8, 4, 6, 8, 8);
  addPanel(darkBandMat, 5, -2, 6, 6, 9);
  addPanel(darkBandMat, -6, -3, 5, 6, 9);
  addPanel(darkBandMat, 0, -9, 3, 14, 7);
  addPanel(brightMat, 0, 3, -9, 12, 7);
  addPanel(darkBandMat, -5, -4, -6, 6, 10);
  addPanel(darkBandMat, 6, -3, -5, 6, 10);

  return envScene;
}

export default function ChromeDieScene({ inverted }: ChromeDieSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const hitAreaRef = useRef<HTMLDivElement>(null);
  const hudFrameRef = useRef<HTMLDivElement>(null);
  const trkLabelRef = useRef<HTMLSpanElement>(null);
  const invertedRef = useRef(inverted);
  invertedRef.current = inverted;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);

    const FOV_DEG = 32;
    const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV_DEG / 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.1, 60);

    let exitDistanceX = 7.8;

    const updateViewportMetrics = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      const targetDiePx = clamp(Math.min(w, h) * 0.24, 118, 215);
      const desiredWorldHeight = (1.76 * h) / targetDiePx;
      const halfWorldH = desiredWorldHeight / 2;
      camera.position.set(0, 0.1, halfWorldH / TAN_HALF_FOV);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      const halfWorldW = halfWorldH * (w / h);
      exitDistanceX = halfWorldW + 2.8;
    };

    updateViewportMetrics();
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const studioEnv = createChromeStudioEnvironment();
    const envRT = pmremGenerator.fromScene(studioEnv, 0.025);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.2);
    keyLight.position.set(4, 6, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    fillLight.position.set(-5, 2, 5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf8fafc, 1.8);
    rimLight.position.set(-3, -4, -5);
    scene.add(rimLight);

    // =========================================================================
    // COMPOSITE MULTI-PART PROCEDURAL 3D CHROME DIE (THREE.Group + InstancedMesh)
    // =========================================================================
    const dieGroup = new THREE.Group();
    scene.add(dieGroup);

    const microTex = createChromeMicroTexture();
    microTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const halfSize = 0.88;
    const bodyGeo = new RoundedBoxGeometry(halfSize * 2, halfSize * 2, halfSize * 2, 6, 0.25);
    const chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      metalness: 1.0,
      roughness: 0.08,
      roughnessMap: microTex,
      bumpMap: microTex,
      bumpScale: 0.002,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.55,
    });
    const dieBody = new THREE.Mesh(bodyGeo, chromeMat);
    dieGroup.add(dieBody);

    const collarGeo = new THREE.TorusGeometry(0.145, 0.022, 12, 28);
    collarGeo.rotateX(Math.PI / 2);
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.34,
      envMapIntensity: 1.4,
    });

    const pipGeo = new THREE.CylinderGeometry(0.132, 0.098, 0.036, 24);
    const pipMat = new THREE.MeshPhysicalMaterial({
      color: 0x181b22,
      metalness: 0.82,
      roughness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.35,
    });

    const faces = getDieFaceSpecs();
    const totalPips = faces.reduce((sum, f) => sum + f.coords.length, 0);
    const collarInstances = new THREE.InstancedMesh(collarGeo, collarMat, totalPips);
    const pipInstances = new THREE.InstancedMesh(pipGeo, pipMat, totalPips);

    let idx = 0;
    for (const face of faces) {
      _normal.set(face.normal[0], face.normal[1], face.normal[2]);
      _quat.setFromUnitVectors(_up, _normal);

      for (const [u, v] of face.coords) {
        _vec3.set(
          face.normal[0] * (halfSize - 0.004) + face.tangent[0] * u + face.bitangent[0] * v,
          face.normal[1] * (halfSize - 0.004) + face.tangent[1] * u + face.bitangent[1] * v,
          face.normal[2] * (halfSize - 0.004) + face.tangent[2] * u + face.bitangent[2] * v,
        );
        _scale.set(1, 1, 1);
        _mat4.compose(_vec3, _quat, _scale);
        pipInstances.setMatrixAt(idx, _mat4);

        _vec3.addScaledVector(_normal, 0.012);
        _mat4.compose(_vec3, _quat, _scale);
        collarInstances.setMatrixAt(idx, _mat4);
        idx += 1;
      }
    }
    collarInstances.instanceMatrix.needsUpdate = true;
    pipInstances.instanceMatrix.needsUpdate = true;
    collarInstances.computeBoundingSphere();
    pipInstances.computeBoundingSphere();
    dieGroup.add(collarInstances);
    dieGroup.add(pipInstances);

    dieGroup.rotation.set(0.42, -0.34, 0.24);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let targetTiltX = 0;
    let targetTiltY = 0;
    let currentTiltX = 0;
    let currentTiltY = 0;
    let spinVelX = 0.24;
    let spinVelY = 0.32;
    let baseRotX = 0.42;
    let baseRotY = -0.34;
    let baseRotZ = 0.24;
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let smoothedScrollY = window.scrollY;
    let wasOffscreen = false;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      targetTiltY = nx * 0.38;
      targetTiltX = ny * 0.28;

      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        prevX = e.clientX;
        prevY = e.clientY;
        spinVelY = dx * 0.035;
        spinVelX = dy * 0.035;
        baseRotY += dx * 0.008;
        baseRotX += dy * 0.008;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const hitEl = hitAreaRef.current;
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    hitEl?.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver(updateViewportMetrics);
    ro.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let alive = true;
    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();
    let trkTick = 0;

    const scheduleNext = (cb: () => void) => {
      if (isSoftwareGl) {
        const gl2 = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl2.fenceSync === 'function') {
          const syncObj = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl2.flush();
          const poll = () => {
            if (!alive) return;
            const state = syncObj && gl2.getSyncParameter(syncObj, gl2.SYNC_STATUS);
            if (state === gl2.UNSIGNALED) {
              timeoutId = window.setTimeout(poll, 5);
            } else {
              if (syncObj) gl2.deleteSync(syncObj);
              timeoutId = window.setTimeout(cb, 70);
            }
          };
          timeoutId = window.setTimeout(poll, 5);
          return;
        }
        timeoutId = window.setTimeout(cb, 80);
      } else {
        rafId = requestAnimationFrame(cb);
      }
    };

    const tick = () => {
      if (!alive) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      // Exponentially damp scrollY so the die rolls fluidly out to the left
      smoothedScrollY = THREE.MathUtils.damp(smoothedScrollY, window.scrollY, 10, dt);
      const scrollTransform = computeDieScrollTransform(
        smoothedScrollY,
        window.innerHeight,
        exitDistanceX,
      );

      // Disable centered hit-area pointer capture once scrolled past initial frame
      if (hitEl) {
        hitEl.style.pointerEvents = scrollTransform.progress > 0.08 ? 'none' : 'auto';
      }

      if (hudFrameRef.current) {
        hudFrameRef.current.style.opacity = scrollTransform.hudOpacity.toFixed(3);
      }

      container.setAttribute('data-die-progress', scrollTransform.progress.toFixed(3));
      container.setAttribute('data-die-x', scrollTransform.offsetX.toFixed(2));

      // Pause expensive 3D draw calls once completely off-screen on the left
      const isOffscreen =
        scrollTransform.progress >= 0.995 &&
        Math.abs(smoothedScrollY - window.scrollY) < 1;

      if (isOffscreen) {
        if (!wasOffscreen) {
          dieGroup.visible = false;
          renderer.render(scene, camera);
          wasOffscreen = true;
        }
        scheduleNext(tick);
        return;
      }

      if (wasOffscreen) {
        dieGroup.visible = true;
        wasOffscreen = false;
      }

      spinVelX = THREE.MathUtils.damp(spinVelX, 0.16, 1.8, dt);
      spinVelY = THREE.MathUtils.damp(spinVelY, 0.28, 1.8, dt);

      if (!isDragging) {
        baseRotX += spinVelX * dt;
        baseRotY += spinVelY * dt;
        baseRotZ = 0.22 + Math.sin(now * 0.0007) * 0.08;
      }

      currentTiltX = THREE.MathUtils.damp(currentTiltX, targetTiltX, 6, dt);
      currentTiltY = THREE.MathUtils.damp(currentTiltY, targetTiltY, 6, dt);

      dieGroup.rotation.set(
        baseRotX + currentTiltX,
        baseRotY + currentTiltY + scrollTransform.rollRotY,
        baseRotZ + scrollTransform.rollRotZ,
      );

      const floatY = Math.sin(now * 0.0014) * 0.06 * (1 - scrollTransform.progress);
      dieGroup.position.set(
        scrollTransform.offsetX,
        floatY + scrollTransform.offsetY,
        0,
      );

      trkTick += dt;
      if (trkTick >= 0.12 && trkLabelRef.current && scrollTransform.hudOpacity > 0.02) {
        trkTick = 0;
        trkLabelRef.current.textContent = `TRK_03 ${computeTrackerConfidence(
          dieGroup.rotation.x,
          dieGroup.rotation.y,
        )}`;
      }

      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    tick();

    return () => {
      alive = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (timeoutId) clearTimeout(timeoutId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      hitEl?.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      bodyGeo.dispose();
      chromeMat.dispose();
      collarGeo.dispose();
      collarMat.dispose();
      pipGeo.dispose();
      pipMat.dispose();
      microTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const bracketColor = inverted ? 'rgba(9,9,11,0.42)' : 'rgba(255,255,255,0.42)';
  const readoutColor = inverted ? 'rgba(9,9,11,0.52)' : 'rgba(255,255,255,0.52)';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
      {/* Full-viewport transparent Three.js layer so die rolls smoothly off left edge */}
      <div
        ref={mountRef}
        data-testid="chrome-die-canvas"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-label="Interactive 3D chrome die"
      />

      {/* Centered hit target for drag-spinning at top of page */}
      <div
        ref={hitAreaRef}
        className="pointer-events-auto relative h-[180px] w-[180px] cursor-grab active:cursor-grabbing sm:h-[250px] sm:w-[250px] md:h-[310px] md:w-[310px]"
      >
        {/* Optical Tracking Reticle Frame matching TRK_03 0.993 */}
        <div
          ref={hudFrameRef}
          className="pointer-events-none absolute inset-[11%]"
        >
          <span
            ref={trkLabelRef}
            style={{
              position: 'absolute',
              top: '-18px',
              left: '0px',
              fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
              fontSize: '10px',
              letterSpacing: '0.08em',
              color: readoutColor,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            TRK_03 0.993
          </span>

          <span
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: 14,
              height: 14,
              borderTop: `1px solid ${bracketColor}`,
              borderLeft: `1px solid ${bracketColor}`,
            }}
          />
          <span
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: 14,
              height: 14,
              borderTop: `1px solid ${bracketColor}`,
              borderRight: `1px solid ${bracketColor}`,
            }}
          />
          <span
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              width: 14,
              height: 14,
              borderBottom: `1px solid ${bracketColor}`,
              borderLeft: `1px solid ${bracketColor}`,
            }}
          />
          <span
            style={{
              position: 'absolute',
              bottom: 0,
              right: 0,
              width: 14,
              height: 14,
              borderBottom: `1px solid ${bracketColor}`,
              borderRight: `1px solid ${bracketColor}`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
