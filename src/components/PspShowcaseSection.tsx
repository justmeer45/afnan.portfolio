import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  clamp,
  computePspScrollChoreography,
  PspDirection,
  SKETCH_WORKS,
  stepSketchIndex,
} from '../utils/portfolioLogic';
import { buildSonyPspModel, createPspStudioEnvironment } from '../utils/pspModel';
import HalftoneFlowerBackdrop from './HalftoneFlowerBackdrop';
import HalftoneStarsBackdrop from './HalftoneStarsBackdrop';
import AsciiGlitchRipple from './ui/ascii-glitch-ripple';
import LineWipeText from './ui/line-wipe-text';

interface PspShowcaseSectionProps {
  inverted: boolean;
}

function renderScreenFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  index: number,
  total: number,
  img: HTMLImageElement | null,
) {
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, w, h);

  if (img && img.complete && img.naturalWidth > 0) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const screenRatio = w / h;
    let drawW = w;
    let drawH = h;
    let dx = 0;
    let dy = 0;
    if (imgRatio > screenRatio) {
      drawH = h;
      drawW = h * imgRatio;
      dx = (w - drawW) / 2;
    } else {
      drawW = w;
      drawH = w / imgRatio;
      dy = (h - drawH) / 2;
    }
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }

  const topGrad = ctx.createLinearGradient(0, 0, 0, 56);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.62)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, 56);

  const botGrad = ctx.createLinearGradient(0, h - 64, 0, h);
  botGrad.addColorStop(0, 'rgba(0,0,0,0)');
  botGrad.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, h - 64, w, 64);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  const numStr = String(index + 1).padStart(2, '0');
  const totStr = String(total).padStart(2, '0');
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#4ade80';
  ctx.fillText(numStr, 18, 30);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillText(` / ${totStr}`, 42, 30);

  const work = SKETCH_WORKS[index];
  if (work) {
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fillText(work.title.toUpperCase(), 18, h - 30);
    ctx.font = '400 12px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillText(work.medium, 18, h - 13);
  }
}

export default function PspShowcaseSection({ inverted }: PspShowcaseSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const backdropWrapRef = useRef<HTMLDivElement>(null);
  const aboutMeRef = useRef<HTMLDivElement>(null);
  const controlsHudRef = useRef<HTMLDivElement>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [rippleTrigger, setRippleTrigger] = useState(0);
  const [isCenterActive, setIsCenterActive] = useState(false);

  const activeIndexRef = useRef(0);
  const isCenterActiveRef = useRef(false);
  const hasTriggeredEntranceRippleRef = useRef(false);
  const dpadPulseRef = useRef<Record<PspDirection, number>>({
    up: 0,
    down: 0,
    left: 0,
    right: 0,
  });

  const handleDirectionInput = useCallback((direction: PspDirection) => {
    dpadPulseRef.current[direction] = 1.0;
    setActiveIndex((prev) => {
      const next = stepSketchIndex(prev, direction, SKETCH_WORKS.length);
      activeIndexRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isCenterActiveRef.current) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleDirectionInput('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleDirectionInput('right');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleDirectionInput('up');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleDirectionInput('down');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDirectionInput]);

  useEffect(() => {
    const container = canvasHostRef.current;
    const sectionEl = sectionRef.current;
    if (!container || !sectionEl) return;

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
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);

    const FOV_DEG = 32;
    const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV_DEG / 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.1, 60);

    let exitDistanceX = 7.2;

    const updateMetrics = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      const maxPspWorldWidth = 4.75;
      const maxPspWorldHeight = 2.25;
      const targetPxW = Math.min(w * 0.72, 640);
      const targetPxH = h * 0.46;
      const distByW = (maxPspWorldWidth * (w / targetPxW)) / (2 * TAN_HALF_FOV * camera.aspect);
      const distByH = (maxPspWorldHeight * (h / targetPxH)) / (2 * TAN_HALF_FOV);
      const camZ = Math.max(5.8, distByW, distByH);
      camera.position.set(0, 0, camZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      const halfWorldW = camZ * TAN_HALF_FOV * camera.aspect;
      exitDistanceX = halfWorldW + 3.1;
    };

    updateMetrics();
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const studioEnv = createPspStudioEnvironment();
    const envRT = pmremGenerator.fromScene(studioEnv, 0.03);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x090d16, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.4);
    keyLight.position.set(4, 6, 7);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 1.2);
    fillLight.position.set(-5, 2, 5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf8fafc, 1.9);
    rimLight.position.set(0, -4, -6);
    scene.add(rimLight);

    const psp = buildSonyPspModel(renderer);
    const pspGroup = psp.group;
    const { screenCanvas, screenCtx, screenTex, dpadButtons, hitMeshes } = psp;
    scene.add(pspGroup);

    const loadedImages: (HTMLImageElement | null)[] = SKETCH_WORKS.map(() => null);
    let lastDrawnIndex = -1;
    let needsScreenRedraw = true;

    SKETCH_WORKS.forEach((work, idx) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        loadedImages[idx] = img;
        if (activeIndexRef.current === idx) {
          needsScreenRedraw = true;
        }
      };
      img.src = work.src;
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const ndc = new THREE.Vector2();

    let hoveredDir: PspDirection | null = null;
    let lastHoverRay = 0;

    let targetTiltX = 0;
    let targetTiltY = 0;
    let curTiltX = 0;
    let curTiltY = 0;

    // Slight angled hero pose matching the Sketchfab reference perspective
    let dragRotX = 0.14;
    let dragRotY = -0.14;
    let spinVelX = 0;
    let spinVelY = 0;
    let isDragging = false;
    let prevPtrX = 0;
    let prevPtrY = 0;

    let smoothedScrollPspX = 1;
    let smoothedAboutX = -1;
    let smoothedOpacity = 0;

    const updateNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      return true;
    };

    const pickDpadButton = (e: PointerEvent): PspDirection | null => {
      if (!updateNdc(e)) return null;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.pspDirection as PspDirection) ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!isCenterActiveRef.current) return;
      const hitDir = pickDpadButton(e);
      if (hitDir) {
        handleDirectionInput(hitDir);
        return;
      }
      isDragging = true;
      prevPtrX = e.clientX;
      prevPtrY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      targetTiltY = nx * 0.22;
      targetTiltX = ny * 0.16;

      if (isDragging) {
        const dx = e.clientX - prevPtrX;
        const dy = e.clientY - prevPtrY;
        prevPtrX = e.clientX;
        prevPtrY = e.clientY;
        spinVelY = dx * 0.015;
        spinVelX = dy * 0.015;
        dragRotY += dx * 0.0085;
        dragRotX = clamp(dragRotX + dy * 0.0085, -1.1, 1.1);
        return;
      }

      if (!isCenterActiveRef.current) {
        if (hoveredDir) {
          hoveredDir = null;
          renderer.domElement.style.cursor = 'default';
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverRay < 36) return;
      lastHoverRay = now;

      const hitDir = pickDpadButton(e);
      if (hitDir !== hoveredDir) {
        hoveredDir = hitDir;
        renderer.domElement.style.cursor = hitDir ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = () => {
      if (isDragging) {
        isDragging = false;
        renderer.domElement.style.cursor = hoveredDir ? 'pointer' : 'grab';
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver(updateMetrics);
    ro.observe(container);

    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let alive = true;
    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();
    let wasPausedOffscreen = false;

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

      const rect = sectionEl.getBoundingClientRect();
      const choreo = computePspScrollChoreography(
        rect.top,
        rect.height,
        window.innerHeight,
      );

      if (choreo.isInteractive !== isCenterActiveRef.current) {
        isCenterActiveRef.current = choreo.isInteractive;
        setIsCenterActive(choreo.isInteractive);
        if (choreo.isInteractive && !hasTriggeredEntranceRippleRef.current) {
          hasTriggeredEntranceRippleRef.current = true;
          setRippleTrigger((k) => k + 1);
        }
      }

      smoothedScrollPspX = THREE.MathUtils.damp(smoothedScrollPspX, choreo.pspNormX, 11, dt);
      smoothedAboutX = THREE.MathUtils.damp(smoothedAboutX, choreo.aboutMeNormX, 11, dt);
      smoothedOpacity = THREE.MathUtils.damp(smoothedOpacity, choreo.aboutMeOpacity, 11, dt);

      const pspWorldX = smoothedScrollPspX * exitDistanceX;

      sectionEl.setAttribute('data-psp-phase', choreo.phase);
      sectionEl.setAttribute('data-psp-x', pspWorldX.toFixed(2));

      // Apply DOM transforms for About Me (Left -> Center -> Right) & Backdrop & HUD
      if (aboutMeRef.current) {
        const aboutTx = smoothedAboutX * 280;
        aboutMeRef.current.style.transform = `translate3d(${aboutTx.toFixed(1)}px, 0, 0)`;
        aboutMeRef.current.style.opacity = smoothedOpacity.toFixed(3);
        aboutMeRef.current.style.pointerEvents = choreo.aboutMeOpacity > 0.1 ? 'auto' : 'none';
      }
      if (backdropWrapRef.current) {
        const bOpacity = Math.max(0, Math.min(1, smoothedOpacity * 1.1));
        backdropWrapRef.current.style.opacity = bOpacity.toFixed(3);
      }
      if (controlsHudRef.current) {
        controlsHudRef.current.style.opacity = smoothedOpacity.toFixed(3);
        controlsHudRef.current.style.pointerEvents = choreo.isInteractive ? 'auto' : 'none';
      }

      if (!choreo.isActiveInViewport) {
        if (!wasPausedOffscreen) {
          pspGroup.visible = false;
          renderer.render(scene, camera);
          wasPausedOffscreen = true;
        }
        scheduleNext(tick);
        return;
      }

      if (wasPausedOffscreen) {
        pspGroup.visible = true;
        wasPausedOffscreen = false;
      }

      // Redraw LCD screen texture when sketch changes or decodes
      const curIdx = activeIndexRef.current;
      if (needsScreenRedraw || curIdx !== lastDrawnIndex) {
        lastDrawnIndex = curIdx;
        needsScreenRedraw = false;
        renderScreenFrame(
          screenCtx,
          screenCanvas.width,
          screenCanvas.height,
          curIdx,
          SKETCH_WORKS.length,
          loadedImages[curIdx],
        );
        screenTex.needsUpdate = true;
      }

      // Animate D-pad button depression & hover highlight
      (['up', 'down', 'left', 'right'] as PspDirection[]).forEach((dir) => {
        const btn = dpadButtons[dir];
        dpadPulseRef.current[dir] = THREE.MathUtils.damp(dpadPulseRef.current[dir], 0, 14, dt);
        const press = dpadPulseRef.current[dir];
        btn.mesh.position.z = btn.basePos[2] - press * 0.025;
        const isHov = hoveredDir === dir;
        btn.mat.emissive.setHex(isHov ? 0x3b82f6 : press > 0.1 ? 0x60a5fa : 0x000000);
        btn.mat.emissiveIntensity = isHov ? 0.45 : press * 0.6;
      });

      // Gentle return of spun orientation when idle, keeping drag inertia smooth
      if (!isDragging) {
        dragRotY += spinVelY * dt * 10;
        dragRotX = clamp(dragRotX + spinVelX * dt * 10, -1.1, 1.1);
        spinVelX = THREE.MathUtils.damp(spinVelX, 0, 4.5, dt);
        spinVelY = THREE.MathUtils.damp(spinVelY, 0, 4.5, dt);
      }

      curTiltX = THREE.MathUtils.damp(curTiltX, targetTiltX, 6, dt);
      curTiltY = THREE.MathUtils.damp(curTiltY, targetTiltY, 6, dt);

      const floatY = Math.sin(now * 0.0015) * 0.05;
      const enterExitYaw = -smoothedScrollPspX * 0.42;

      pspGroup.position.set(pspWorldX, floatY, 0);
      pspGroup.rotation.set(
        dragRotX + curTiltX,
        dragRotY + curTiltY + enterExitYaw,
        -smoothedScrollPspX * 0.08 + Math.sin(now * 0.0009) * 0.025,
      );

      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    tick();

    return () => {
      alive = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (timeoutId) clearTimeout(timeoutId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      psp.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [handleDirectionInput]);

  const currentSketch = SKETCH_WORKS[activeIndex];
  const formattedIndex = String(activeIndex + 1).padStart(2, '0');
  const formattedTotal = String(SKETCH_WORKS.length).padStart(2, '0');

  const keyBorder = inverted ? 'border-black/35 text-[#09090b] hover:bg-black/10' : 'border-white/35 text-white hover:bg-white/10';
  const mutedText = inverted ? 'text-black/70' : 'text-white/70';

  return (
    <section
      ref={sectionRef}
      aria-label="About me and interactive PSP sketch showcase"
      data-psp-slide={activeIndex + 1}
      data-psp-interactive={isCenterActive ? 'true' : 'false'}
      className="relative h-[205vh] w-full"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* Corner Halftone Stars + Dot-Matrix Flower Backdrop behind PSP */}
        <HalftoneStarsBackdrop inverted={inverted} variant="showcase" />
        <div
          ref={backdropWrapRef}
          className="pointer-events-none absolute inset-0 z-0"
        >
          <HalftoneFlowerBackdrop inverted={inverted} />
        </div>

        {/* 3D Interactive PSP-1000 Canvas */}
        <div
          ref={canvasHostRef}
          data-testid="psp-3d-canvas"
          aria-label="Interactive 3D PSP console displaying sketches"
          className="absolute inset-0 z-10 h-full w-full"
          style={{ touchAction: 'pan-y' }}
        />

        {/* Top-Left "ABOUT ME" Heading with LineWipeText & Text with AsciiGlitchRipple */}
        <div
          ref={aboutMeRef}
          className="pointer-events-auto absolute left-6 top-20 z-20 max-w-sm sm:left-12 sm:top-24 md:max-w-md"
        >
          <LineWipeText
            as="h2"
            text="ABOUT ME"
            triggerKey={rippleTrigger}
            className="text-4xl font-medium tracking-tight sm:text-5xl md:text-6xl"
          />
          <div className={`mt-2.5 text-sm leading-relaxed sm:text-base ${mutedText}`}>
            <AsciiGlitchRipple
              as="p"
              dur={1100}
              triggerKey={rippleTrigger}
              className="block"
            >
              i love sketching and some of my work — late-night portraits, pen margins, and F1 ink studies. click the PSP buttons or drag to spin.
            </AsciiGlitchRipple>
          </div>
        </div>

        {/* Bottom-Left Slide Index & Bottom-Center/Right Keycap Controls */}
        <div
          ref={controlsHudRef}
          className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex items-end justify-between px-6 sm:px-12"
        >
          {/* Counter matching 01 / 05 [↗] in reference */}
          <div className="pointer-events-auto flex items-center gap-3">
            <div
              className="flex items-baseline gap-1 font-mono tabular-nums"
              style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
            >
              <span className="text-3xl font-bold leading-none sm:text-4xl">
                {formattedIndex}
              </span>
              <span className={`text-xs ${mutedText}`}>/{formattedTotal}</span>
            </div>

            <button
              type="button"
              onClick={() => handleDirectionInput('right')}
              aria-label={`Next sketch (${currentSketch?.title ?? ''})`}
              className={`flex h-7 w-7 cursor-pointer items-center justify-center border text-xs transition-colors ${keyBorder}`}
            >
              ↗
            </button>
          </div>

          {/* Interactive Keycaps mirroring PSP D-pad (shifted left of fixed invert/music buttons) */}
          <div className="pointer-events-auto mr-24 flex items-center gap-1.5 sm:mr-28">
            <button
              type="button"
              onClick={() => handleDirectionInput('left')}
              aria-label="PSP D-pad Left (previous sketch)"
              className={`flex h-7 w-7 cursor-pointer items-center justify-center border font-mono text-xs transition-colors ${keyBorder}`}
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => handleDirectionInput('up')}
              aria-label="PSP D-pad Up (previous sketch)"
              className={`flex h-7 w-7 cursor-pointer items-center justify-center border font-mono text-xs transition-colors ${keyBorder}`}
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => handleDirectionInput('down')}
              aria-label="PSP D-pad Down (next sketch)"
              className={`flex h-7 w-7 cursor-pointer items-center justify-center border font-mono text-xs transition-colors ${keyBorder}`}
            >
              ↓
            </button>
            <button
              type="button"
              onClick={() => handleDirectionInput('right')}
              aria-label="PSP D-pad Right (next sketch)"
              className={`flex h-7 w-7 cursor-pointer items-center justify-center border font-mono text-xs transition-colors ${keyBorder}`}
            >
              →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
