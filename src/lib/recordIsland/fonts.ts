/** The faces the Record Island and disc labels use (labels are drawn on canvas, so fonts load first) */
const FACES = [
  '400 10px Inter',
  '500 10px Inter',
  '600 10px Inter',
  '400 10px "DejaVu Sans Mono"',
  '700 10px "DejaVu Sans Mono"',
];
const WAIT_AT_MOST = 3000;

/** Resolves once the faces are in, or after 3 s, or at once if they fail to load */
export function fontsIn(): Promise<void> {
  return Promise.race([
    Promise.all(FACES.map((face) => document.fonts.load(face))),
    new Promise((done) => setTimeout(done, WAIT_AT_MOST)),
  ]).then(
    () => undefined,
    () => undefined,
  );
}
