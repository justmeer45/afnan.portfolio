import * as React from 'react';
import { useEffect, useRef } from 'react';
import { clamp, fract, parseColor, RGBA } from '../utils/portfolioLogic';

const MAX_DPR = 2;
const REF_WIDTH = 1200;
const MAX_TEX = 4096;

const HANDLES = 3;
const CELL_ASPECT = 0.6;
const DRIFT_X = 0.08;
const DRIFT_Y = 0.04;
const DRIFT_RATE = 1.3;
const DRIFT_RATE_Y = 1.3 * 1.3;
const SWEEP_RATE = 0.5;
const SWEEP_BAND = 0.28;
const RESNAP = 0.2;
const DAMP_REF = 20;
const SPEED_REF = 50;
const LABEL_MAX = 0.6;
const DOT_DIAMETER = 4 / 440;
const DOT_PITCH = 12 / 440;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;

uniform sampler2D uMap;
uniform vec2 uRes;
uniform vec2 uAtlas;
uniform vec2 uPtr;
uniform float uReach;
uniform vec3 uText;
uniform vec3 uShade;
uniform vec4 uAccent;
uniform vec2 uV0;
uniform vec2 uV1;
uniform vec2 uV2;
uniform float uHalf;
uniform float uAlignX;
uniform float uMultiline;

varying vec2 vUv;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

vec2 blurRG(vec2 uv, float e) {
    vec4 sum = vec4(0.0);
    for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float th = radians(fi / 6.0 * 360.0);
        vec2 dir = vec2(cos(th), sin(th));
        vec2 off = dir * (hash(vec2(fi, uv.x + uv.y)) + e);
        sum += texture2D(uMap, uv + off * e);
    }
    return (sum / 6.0).rg;
}

vec2 segment(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    vec2 ap = p - a;
    float t = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
    return vec2(length(ap - ab * t), t);
}

float stroke(float d, float lw, float px) {
    return 1.0 - smoothstep(lw, lw + px, d);
}

float dashedLine(vec2 p, vec2 a, vec2 b, float lw, float px) {
    vec2 s = segment(p, a, b);
    float dash = step(0.5, fract(s.y * length(b - a) * 100.0));
    return stroke(s.x, lw, px) * dash;
}

float boxEdge(vec2 p, vec2 c, float h, float lw, float px) {
    vec2 q = abs(p - c) - vec2(h);
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    return stroke(abs(d), lw, px);
}

void main() {
    float aspect = uRes.x / uRes.y;

    vec2 atlasOrigin = vec2((uRes.x - uAtlas.x) * uAlignX, (uRes.y - uAtlas.y) * 0.5);
    vec2 E = (vUv * uRes - atlasOrigin) / uAtlas;
    float inside = step(0.0, E.x) * step(E.x, 1.0) * step(0.0, E.y) * step(E.y, 1.0);
    vec2 safeUv = clamp(E, 0.0, 1.0);

    float b = clamp(1.0 - E.y * 3.5, 0.0, 1.0) * (uMultiline > 0.5 ? 0.003 : 0.008);
    vec2 soft = blurRG(safeUv, b);
    vec2 sharp = blurRG(safeUv, b * 0.1);

    float d = length((vUv - uPtr) / vec2(1.0, aspect));
    float k = 1.0 - pow(smoothstep(0.0, max(uReach, 1e-4), d), 3.0);

    float mask = mix(soft.r, sharp.g, k) * inside;
    float shadeMix = uMultiline > 0.5 ? smoothstep(0.0, 1.0, E.y * 0.55 + 0.45) : smoothstep(0.0, 1.0, E.y);
    vec3 fill = mix(uShade, uText, shadeMix);

    vec2 P = vec2(vUv.x * aspect, vUv.y);
    float px = 1.0 / uRes.y;
    float lw = px * 0.95;
    float lines = max(
        max(dashedLine(P, uV0, uV1, lw, px), dashedLine(P, uV1, uV2, lw, px)),
        dashedLine(P, uV2, uV0, lw, px)
    );
    float boxes = max(
        max(boxEdge(P, uV0, uHalf, lw, px), boxEdge(P, uV1, uHalf, lw, px)),
        boxEdge(P, uV2, uHalf, lw, px)
    );
    float A = max(lines, boxes) * uAccent.a * (1.0 - vUv.y * 0.45);

    vec4 card = vec4(fill * mask, mask);
    vec4 comp = vec4(uAccent.rgb * A, A) + card * (1.0 - A);

    float vertFade = uMultiline > 0.5 ? pow(clamp(E.y * 0.75 + 0.45, 0.0, 1.0), 0.35) : pow(clamp(E.y, 0.0, 1.0), 0.7);
    gl_FragColor = comp * vertFade;
}`;

function compile(gl: WebGLRenderingContext, vs: string, fs: string) {
  const make = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  return p;
}

type Atlas = { canvas: HTMLCanvasElement; cssW: number; cssH: number };

type FontSpec = {
  family: string;
  weight: string;
  style: string;
  size: number;
  lineHeightRatio: number;
  letterSpacing: string;
  textAlign: 'left' | 'center' | 'right';
};

function fontString(f: FontSpec, px: number) {
  return `${f.style} ${f.weight} ${px}px ${f.family}`;
}

function buildAtlas(
  text: string,
  f: FontSpec,
  drawFontPx: number,
  dpr: number,
): Atlas | null {
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return null;

  const setFont = (ctx: CanvasRenderingContext2D, px: number) => {
    ctx.font = fontString(f, px);
    try {
      if ('letterSpacing' in ctx) {
        (ctx as unknown as { letterSpacing: string }).letterSpacing = f.letterSpacing;
      }
    } catch {
      /* engine without canvas letter-spacing */
    }
  };

  const lines = (text || ' ').split('\n');

  const measure = (px: number) => {
    setFont(probe, px);
    let maxW = 1;
    let firstAsc = px * 0.8;
    let lastDesc = px * 0.22;
    const lineH = px * f.lineHeightRatio;

    for (let i = 0; i < lines.length; i++) {
      const m = probe.measureText(lines[i] || ' ');
      maxW = Math.max(maxW, m.width);
      if (i === 0) firstAsc = m.actualBoundingBoxAscent || px * 0.8;
      if (i === lines.length - 1) lastDesc = m.actualBoundingBoxDescent || px * 0.22;
    }
    const totalH = firstAsc + Math.max(0, lines.length - 1) * lineH + lastDesc;
    return { w: maxW, asc: firstAsc, desc: lastDesc, lineH, totalH };
  };

  let fpx = Math.max(8, drawFontPx * dpr);
  let m = measure(fpx);
  let pad = fpx * 0.14;
  const over = Math.max(
    (m.w + pad * 2) / MAX_TEX,
    (m.totalH + pad * 2) / MAX_TEX,
  );
  if (over > 1) {
    fpx = Math.max(8, fpx / over);
    m = measure(fpx);
    pad = fpx * 0.14;
  }

  const w = Math.max(1, Math.ceil(m.w + pad * 2));
  const h = Math.max(1, Math.ceil(m.totalH + pad * 2));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);
  setFont(ctx, fpx);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = f.textAlign;
  ctx.globalCompositeOperation = 'lighter';

  const drawX =
    f.textAlign === 'center' ? w / 2 : f.textAlign === 'right' ? w - pad : pad;

  const block = m.asc + m.desc;
  ctx.fillStyle = '#ff0000';
  ctx.strokeStyle = '#00ff00';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, block * DOT_DIAMETER);
  ctx.setLineDash([0, Math.max(2, block * DOT_PITCH)]);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const y = pad + m.asc + i * m.lineH;
    ctx.fillText(line, drawX, y);
    ctx.strokeText(line, drawX, y);
  }

  const cssPerPx = drawFontPx / fpx;
  return { canvas, cssW: w * cssPerPx, cssH: h * cssPerPx };
}

type HandleGroup = { size: number; spread: number; labels: boolean };

const HANDLE_DEFAULTS: HandleGroup = { size: 109, spread: 27, labels: true };

export interface VectorWordmarkProps {
  text?: string;
  font?: React.CSSProperties;
  background?: string;
  textColor?: string;
  shade?: string;
  accent?: string;
  reach?: number;
  speed?: number;
  damping?: number;
  handles?: Partial<HandleGroup>;
  minFontSize?: number;
  refWidth?: number;
  style?: React.CSSProperties;
}

export default function VectorWordmark(props: VectorWordmarkProps) {
  const {
    text = 'AFNAN',
    font = {
      fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
      fontWeight: 800,
      fontSize: '250px',
      lineHeight: '1em',
      letterSpacing: '0.02em',
      textAlign: 'center',
    } as React.CSSProperties,
    background = 'transparent',
    textColor = '#FFFFFF',
    shade = '#94A3B8',
    accent = 'rgba(255, 255, 255, 0.72)',
    reach = 290,
    speed = 50,
    damping = 60,
    handles,
    minFontSize = 8,
    refWidth = REF_WIDTH,
    style,
  } = props;

  const hg: HandleGroup = { ...HANDLE_DEFAULTS, ...(handles ?? {}) };

  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);

  const rawSize = font?.fontSize;
  const rawLineHeight = font?.lineHeight;
  const parsedLineHeight =
    typeof rawLineHeight === 'number'
      ? rawLineHeight
      : typeof rawLineHeight === 'string' && rawLineHeight.endsWith('em')
        ? parseFloat(rawLineHeight) || 1.1
        : 1.12;

  const fontSpec: FontSpec = {
    family:
      (font?.fontFamily as string) ||
      '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
    weight: String(font?.fontWeight ?? 800),
    style: font?.fontStyle === 'italic' ? 'italic' : 'normal',
    size: Math.max(8, parseFloat(String(rawSize ?? 250)) || 250),
    lineHeightRatio: clamp(parsedLineHeight, 0.85, 1.6),
    letterSpacing: String(font?.letterSpacing ?? '0.02em'),
    textAlign: (font?.textAlign as FontSpec['textAlign']) || 'center',
  };

  const accentRGBA: RGBA = parseColor(accent, [1, 1, 1, 0.6]);
  const labelColor = `rgb(${Math.round(accentRGBA[0] * 255)}, ${Math.round(
    accentRGBA[1] * 255,
  )}, ${Math.round(accentRGBA[2] * 255)})`;

  const live = useRef({
    text,
    fontSpec,
    textColor,
    shade,
    background,
    accentRGBA,
    reach,
    speed,
    damping,
    hg,
    minFontSize,
    refWidth,
  });
  live.current.text = text;
  live.current.fontSpec = fontSpec;
  live.current.textColor = textColor;
  live.current.shade = shade;
  live.current.background = background;
  live.current.accentRGBA = accentRGBA;
  live.current.reach = reach;
  live.current.speed = speed;
  live.current.damping = damping;
  live.current.hg = hg;
  live.current.minFontSize = minFontSize;
  live.current.refWidth = refWidth;

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const attrs: WebGLContextAttributes = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    };
    const gl = (canvas.getContext('webgl2', attrs) ||
      canvas.getContext('webgl', attrs)) as WebGLRenderingContext | null;
    if (!gl) return;
    const isGL2 =
      typeof WebGL2RenderingContext !== 'undefined' &&
      gl instanceof WebGL2RenderingContext;

    const prog = compile(gl, VERT, FRAG);
    const U = {
      map: gl.getUniformLocation(prog, 'uMap'),
      res: gl.getUniformLocation(prog, 'uRes'),
      atlas: gl.getUniformLocation(prog, 'uAtlas'),
      ptr: gl.getUniformLocation(prog, 'uPtr'),
      reach: gl.getUniformLocation(prog, 'uReach'),
      text: gl.getUniformLocation(prog, 'uText'),
      shade: gl.getUniformLocation(prog, 'uShade'),
      accent: gl.getUniformLocation(prog, 'uAccent'),
      v0: gl.getUniformLocation(prog, 'uV0'),
      v1: gl.getUniformLocation(prog, 'uV1'),
      v2: gl.getUniformLocation(prog, 'uV2'),
      half: gl.getUniformLocation(prog, 'uHalf'),
      alignX: gl.getUniformLocation(prog, 'uAlignX'),
      multiline: gl.getUniformLocation(prog, 'uMultiline'),
    };

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    let alive = true;
    let boxW = Math.max(1, host.offsetWidth);
    let boxH = Math.max(1, host.offsetHeight);
    let boxDirty = true;
    let dpr = 1;
    let bufW = 0;
    let bufH = 0;
    let atlasRatioW = 1;
    let atlasRatioH = 1;
    let atlasKey = '';

    let inViewport = true;

    function drawFontPx() {
      const L = live.current;
      return Math.max(
        L.minFontSize,
        L.fontSpec.size * (boxW / Math.max(1, L.refWidth)),
      );
    }

    function resize() {
      boxW = Math.max(1, host!.offsetWidth);
      boxH = Math.max(1, host!.offsetHeight);
      dpr = isSoftwareGl ? 1 : Math.min(MAX_DPR, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(boxW * dpr));
      const h = Math.max(1, Math.round(boxH * dpr));
      if (w === bufW && h === bufH) return;
      bufW = w;
      bufH = h;
      canvas!.width = w;
      canvas!.height = h;
    }

    function rebuildAtlas() {
      const L = live.current;
      const f = L.fontSpec;
      const px = Math.max(8, drawFontPx());
      const atlas = buildAtlas(L.text || ' ', f, px, dpr);
      if (!atlas) return;
      atlasRatioW = Math.max(1e-4, atlas.cssW / px);
      atlasRatioH = Math.max(1e-4, atlas.cssH / px);

      if (typeof document !== 'undefined' && document.fonts) {
        try {
          const probe = fontString(f, 64);
          if (!document.fonts.check(probe)) {
            const again = () => {
              if (alive) atlasKey = '';
            };
            document.fonts.load(probe, L.text).then(again, again);
          }
        } catch {
          /* ignore */
        }
      }

      gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, true);
      gl!.texImage2D(
        gl!.TEXTURE_2D,
        0,
        gl!.RGBA,
        gl!.RGBA,
        gl!.UNSIGNED_BYTE,
        atlas.canvas,
      );
      gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false);
      const cw = atlas.canvas.width;
      const ch = atlas.canvas.height;
      const pot = (cw & (cw - 1)) === 0 && (ch & (ch - 1)) === 0;
      if (isGL2 || pot) {
        gl!.generateMipmap(gl!.TEXTURE_2D);
        gl!.texParameteri(
          gl!.TEXTURE_2D,
          gl!.TEXTURE_MIN_FILTER,
          gl!.LINEAR_MIPMAP_LINEAR,
        );
      } else {
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      }
    }

    const target = { x: 0.42, y: 0.52 };
    const eased = { x: 0.42, y: 0.52 };
    const cells: { x: number; y: number }[] = [];
    const verts: { x: number; y: number }[] = [];
    for (let i = 0; i < HANDLES; i += 1) {
      cells.push({ x: 0.5, y: 0.5 });
      verts.push({ x: 0.5, y: 0.5 });
    }
    let hasPointer = false;
    let sweepClock = 0;
    let driftT = 0;

    function snap(x: number, y: number, cw: number, ch: number) {
      const cx = Math.floor(x / cw);
      const cy = Math.floor(y / ch);
      const found: { x: number; y: number; d: number }[] = [];
      for (let i = -1; i <= 1; i += 1) {
        for (let j = -1; j <= 1; j += 1) {
          const px = (cx + i + 0.5) * cw;
          const py = (cy + j + 0.5) * ch;
          found.push({ x: px, y: py, d: Math.hypot(px - x, py - y) });
        }
      }
      found.sort((a, b) => a.d - b.d);
      for (let i = 0; i < HANDLES; i += 1) {
        cells[i].x = found[i + 1].x;
        cells[i].y = found[i + 1].y;
      }
    }

    const onMove = (e: PointerEvent) => {
      hasPointer = true;
      const r = host!.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      target.x = (e.clientX - r.left) / r.width;
      target.y = 1 - (e.clientY - r.top) / r.height;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let raf = 0;
    let timeoutId = 0;
    let last = 0;
    let running = true;

    function sync() {
      const L = live.current;
      if (boxDirty) {
        boxDirty = false;
        resize();
      }
      const f = L.fontSpec;
      const key = [
        L.text,
        f.family,
        f.weight,
        f.style,
        f.letterSpacing,
        f.textAlign,
        f.lineHeightRatio,
        dpr,
        Math.ceil(Math.max(8, drawFontPx()) / 32),
      ].join('|');
      if (key !== atlasKey) {
        atlasKey = key;
        rebuildAtlas();
      }
    }

    function step(dt: number) {
      const L = live.current;
      const rate = Math.max(0, L.speed) / SPEED_REF;
      const cw = Math.max(0.01, L.hg.spread / 100);
      const ch = cw * CELL_ASPECT;
      const aspect = boxW / boxH;

      if (!hasPointer) {
        const band = (atlasRatioH * Math.max(8, drawFontPx())) / boxH;
        target.x += dt * SWEEP_RATE * rate;
        target.y = (1 - band) / 2 + SWEEP_BAND * band;
        if (target.x > 1.5) {
          target.x = -0.5;
          eased.x = -0.5;
        }
        sweepClock += dt;
        if (sweepClock >= RESNAP) {
          sweepClock = 0;
          snap(target.x * aspect, target.y, cw, ch);
        }
      } else {
        snap(target.x * aspect, target.y, cw, ch);
      }

      const damp = clamp((L.damping / 100) * DAMP_REF * dt, 0, 1);
      eased.x += (target.x - eased.x) * damp;
      eased.y += (target.y - eased.y) * damp;

      driftT += dt * rate;
      for (let i = 0; i < HANDLES; i += 1) {
        const c = cells[i];
        const sx = Math.round(c.x / cw - 0.5);
        const sy = Math.round(c.y / ch - 0.5);
        const h1 = fract(Math.sin(sx * 127.1 + sy * 311.7) * 43758.5453);
        const h2 = fract(Math.sin(sx * 269.5 + sy * 183.3) * 43758.5453);
        verts[i].x =
          c.x + DRIFT_X * cw * Math.sin(driftT * DRIFT_RATE + h1 * Math.PI * 2);
        verts[i].y =
          c.y + DRIFT_Y * ch * Math.sin(driftT * DRIFT_RATE_Y + h2 * Math.PI * 2);
      }
    }

    function writeLabels() {
      const L = live.current;
      const aspect = boxW / boxH;
      const scaleHandle = Math.min(1, boxW / REF_WIDTH);
      const half = (L.hg.size * Math.max(0.55, scaleHandle)) / 2;
      for (let i = 0; i < HANDLES; i += 1) {
        const el = labelRefs.current[i];
        if (!el) continue;
        const bx = verts[i].x / aspect;
        const by = verts[i].y;
        const gx = Math.round(clamp(bx * 100, 0, 100));
        const gy = Math.round(clamp(by * 100, 0, 100));
        el.style.transform = `translate(${bx * boxW - half}px, ${
          (1 - by) * boxH - half - 14
        }px)`;
        el.style.opacity = String(LABEL_MAX);
        el.textContent = `${gx}, ${gy}`;
      }
    }

    function draw() {
      const L = live.current;
      const tc = parseColor(L.textColor, [1, 1, 1, 1]);
      const sc = parseColor(L.shade, [0.58, 0.64, 0.72, 1]);
      const ac = L.accentRGBA;
      const scaleHandle = Math.min(1, boxW / REF_WIDTH);
      const handlePx = L.hg.size * Math.max(0.55, scaleHandle);

      gl!.viewport(0, 0, bufW, bufH);
      gl!.clearColor(0, 0, 0, 0);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.useProgram(prog);
      gl!.uniform1i(U.map, 0);
      gl!.activeTexture(gl!.TEXTURE0);
      gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.uniform2f(U.res, boxW, boxH);
      const px = Math.max(8, drawFontPx());
      gl!.uniform2f(U.atlas, atlasRatioW * px, atlasRatioH * px);
      gl!.uniform2f(U.ptr, eased.x, eased.y);
      gl!.uniform1f(U.reach, Math.max(1, L.reach) / boxW);
      gl!.uniform3f(U.text, tc[0], tc[1], tc[2]);
      gl!.uniform3f(U.shade, sc[0], sc[1], sc[2]);
      gl!.uniform4f(U.accent, ac[0], ac[1], ac[2], ac[3]);
      gl!.uniform2f(U.v0, verts[0].x, verts[0].y);
      gl!.uniform2f(U.v1, verts[1].x, verts[1].y);
      gl!.uniform2f(U.v2, verts[2].x, verts[2].y);
      gl!.uniform1f(U.half, handlePx / 2 / boxH);
      gl!.uniform1f(
        U.alignX,
        L.fontSpec.textAlign === 'left' ? 0.0 : L.fontSpec.textAlign === 'right' ? 1.0 : 0.5,
      );
      gl!.uniform1f(U.multiline, L.text.includes('\n') ? 1.0 : 0.0);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    }

    const scheduleNext = (cb: () => void) => {
      if (isSoftwareGl) {
        const gl2 = gl as WebGL2RenderingContext;
        if (typeof gl2.fenceSync === 'function') {
          const syncObj = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl2.flush();
          const poll = () => {
            if (!alive || !running) return;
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
        raf = requestAnimationFrame(cb);
      }
    };

    const frame = () => {
      if (!alive || !running) return;
      const now = performance.now();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
      last = now;
      sync();
      step(dt);
      writeLabels();
      draw();
      scheduleNext(frame);
    };

    const gate = () => {
      if (running && inViewport && !document.hidden) {
        if (!raf && !timeoutId) {
          last = performance.now();
          frame();
        }
      } else {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = 0;
        }
      }
    };

    const ro = new ResizeObserver(() => {
      boxDirty = true;
    });
    ro.observe(host);

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        inViewport = entry.isIntersecting;
        gate();
      },
      { threshold: 0.01 },
    );
    io.observe(host);

    document.addEventListener('visibilitychange', gate);

    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(
        () => {
          if (alive) atlasKey = '';
        },
        () => {},
      );
    }

    // Initial snap & start
    snap(target.x * (boxW / boxH), target.y, hg.spread / 100, (hg.spread / 100) * CELL_ASPECT);
    gate();

    return () => {
      alive = false;
      running = false;
      if (raf) cancelAnimationFrame(raf);
      if (timeoutId) clearTimeout(timeoutId);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', gate);
    };
  }, []);

  return (
    <div
      ref={hostRef}
      data-testid="vector-wordmark"
      aria-label={text}
      style={{
        position: 'relative',
        overflow: 'hidden',
        background,
        width: '100%',
        height: '100%',
        ...style,
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
      {hg.labels
        ? [0, 1, 2].map((i) => (
            <div
              key={i}
              ref={(el) => {
                labelRefs.current[i] = el;
              }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                opacity: LABEL_MAX,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 11,
                letterSpacing: '0.08em',
                color: labelColor,
              }}
            />
          ))
        : null}
    </div>
  );
}
