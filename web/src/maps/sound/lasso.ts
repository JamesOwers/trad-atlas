import type { Position } from './selection';

type Project = (v: number) => number;
export function freehand(svg: SVGSVGElement, done: (path?: Position[]) => void) {
  let pointer: number | undefined;
  let draft: Position[] = [];
  let polygon: SVGPolygonElement;
  let X: Project, Y: Project;
  function paint(path: Position[]) {
    polygon.setAttribute('points', path.map((p) => X(p.x) + ',' + Y(p.y)).join(' '));
  }
  function sample(e: PointerEvent) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    const last = draft.at(-1);
    if (last && Math.hypot(p.x - X(last.x), p.y - Y(last.y)) < 2) return;
    // Both map axes are affine, including the camera's pan and zoom.
    draft.push({ x: (p.x - X(0)) / (X(1) - X(0)), y: (p.y - Y(0)) / (Y(1) - Y(0)) });
    paint(draft);
  }
  function reset() {
    if (pointer !== undefined && svg.hasPointerCapture(pointer)) svg.releasePointerCapture(pointer);
    pointer = undefined;
    draft = [];
  }
  svg.addEventListener(
    'pointerdown',
    (e) => {
      if (!svg.classList.contains('drawing')) return;
      e.stopImmediatePropagation();
      if (pointer !== undefined || e.button !== 0) return;
      pointer = e.pointerId;
      svg.setPointerCapture(pointer);
      sample(e);
    },
    true,
  );
  svg.addEventListener('pointermove', (e) => {
    if (pointer === e.pointerId) sample(e);
  });
  svg.addEventListener('pointerup', (e) => {
    if (pointer !== e.pointerId) return;
    sample(e);
    const path = draft;
    reset();
    done(path.length >= 3 ? path : undefined);
  });
  svg.addEventListener('lostpointercapture', (e) => {
    if (pointer === e.pointerId) {
      reset();
      done();
    }
  });
  return {
    reset,
    render(shape: SVGPolygonElement, x: Project, y: Project, path: Position[]) {
      polygon = shape;
      X = x;
      Y = y;
      paint(draft.length ? draft : path);
    },
  };
}
