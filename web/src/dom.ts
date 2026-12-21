export function element(id: string) {
  const e = document.getElementById(id);
  if (!e) throw Error('Missing element ' + id);
  return e;
}
export function get<K extends keyof HTMLElementTagNameMap>(id: string, tag: K) {
  const e = document.querySelector<HTMLElementTagNameMap[K]>(tag + '#' + CSS.escape(id));
  if (!e) throw Error('Missing ' + tag + ' ' + id);
  return e;
}
export function vector(id: string) {
  const svg = document.querySelector<SVGSVGElement>('svg#' + CSS.escape(id));
  if (!svg) throw Error('Missing SVG ' + id);
  return svg;
}
export function node<K extends keyof HTMLElementTagNameMap>(type: K, value?: string) {
  const e = document.createElement(type);
  if (value) e.textContent = value;
  return e;
}
