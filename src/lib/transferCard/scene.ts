import { FS, VS } from './shaders';

/** The canvas's drawing buffer: the 680 x 760 card at 2x */
export const BUF_W = 1360;
export const BUF_H = 1520;

export type Uniforms = {
  uA: [number, number];
  uB: [number, number];
  uH: number;
  uS: number;
  uT: number;
  uG: number;
  uK: number;
  uKa: number;
};

export type Scene = { draw: (u: Uniforms) => void; dispose: () => void };

/** One WebGL2 program drawing a full-screen triangle; draw() sets the uniforms and draws */
export function createScene(canvas: HTMLCanvasElement): Scene | null {
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(s));
    return s;
  };
  const vs = sh(gl.VERTEX_SHADER, VS);
  const fs = sh(gl.FRAGMENT_SHADER, FS);
  const pr = gl.createProgram();
  if (!pr) return null;
  gl.attachShader(pr, vs);
  gl.attachShader(pr, fs);
  gl.linkProgram(pr);
  gl.useProgram(pr);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const al = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(al);
  gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
  const loc = (k: keyof Uniforms) => gl.getUniformLocation(pr, k);
  const U = {
    uA: loc('uA'),
    uB: loc('uB'),
    uH: loc('uH'),
    uS: loc('uS'),
    uT: loc('uT'),
    uG: loc('uG'),
    uK: loc('uK'),
    uKa: loc('uKa'),
  };
  gl.viewport(0, 0, BUF_W, BUF_H);

  return {
    draw(u) {
      gl.uniform2f(U.uA, u.uA[0], u.uA[1]);
      gl.uniform2f(U.uB, u.uB[0], u.uB[1]);
      gl.uniform1f(U.uH, u.uH);
      gl.uniform1f(U.uS, u.uS);
      gl.uniform1f(U.uT, u.uT);
      gl.uniform1f(U.uG, u.uG);
      gl.uniform1f(U.uK, u.uK);
      gl.uniform1f(U.uKa, u.uKa);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteBuffer(buf);
      gl.deleteProgram(pr);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
