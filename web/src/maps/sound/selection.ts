export type Position = { x: number; y: number };
type Act = Position & { id: string };

export function closest<T extends Act>(anchor: T, candidates: T[]) {
  const distance = (a: T) => Math.hypot(a.x - anchor.x, a.y - anchor.y);
  return candidates
    .filter((a) => a.id !== anchor.id)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, 3);
}

// Even-odd fill, including acts exactly on the boundary.
export function contains(path: Position[], { x, y }: Position) {
  let inside = false;
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const a = path[j],
      b = path[i];
    const cross = (x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x);
    if (Math.abs(cross) < 1e-9 && (x - a.x) * (x - b.x) <= 0 && (y - a.y) * (y - b.y) <= 0) return true;
    if (a.y > y !== b.y > y && cross < 0 === b.y > a.y) inside = !inside;
  }
  return inside;
}

function empty() {
  return { path: [] as Position[], similar: new Set<string>(), manual: new Map<string, boolean>() };
}

export function selection<T extends Act>(acts: T[], eligible: (act: T) => boolean) {
  let state = empty();
  const history: ReturnType<typeof empty>[] = [];
  function save() {
    history.push(state);
    if (history.length > 100) history.shift();
    state = { ...state, manual: new Map(state.manual), similar: new Set(state.similar) };
  }
  function ids() {
    return new Set(
      acts
        .filter(
          (a) =>
            state.manual.get(a.id) ?? (eligible(a) && (state.similar.has(a.id) || contains(state.path, a))),
        )
        .map((a) => a.id),
    );
  }
  return {
    ids,
    get path() {
      return state.path;
    },
    get canUndo() {
      return history.length > 0;
    },
    get canClear() {
      return !!(state.path.length || state.manual.size || state.similar.size);
    },
    draw(path: Position[]) {
      save();
      state.path = path;
    },
    toggle(id: string) {
      const add = !ids().has(id);
      save();
      state.manual.set(id, add);
    },
    add(group: T[]) {
      save();
      for (const a of group.filter(eligible)) {
        state.similar.add(a.id);
        if (state.manual.get(a.id) === false) state.manual.delete(a.id);
      }
    },
    load(ids: Set<string>) {
      state = empty();
      history.length = 0;
      for (const id of ids) state.manual.set(id, true);
    },
    clear() {
      save();
      state = empty();
    },
    undo() {
      state = history.pop() ?? state;
    },
  };
}
