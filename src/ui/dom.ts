export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function $(sel: string, root: ParentNode = document): HTMLElement {
  const el = root.querySelector(sel);
  if (!el) throw new Error(`missing element ${sel}`);
  return el as HTMLElement;
}

/** Delegate a click to the closest element matching `sel` inside `root`. */
export function onClick(root: HTMLElement, sel: string, fn: (el: HTMLElement, e: MouseEvent) => void) {
  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest(sel) as HTMLElement | null;
    if (el && root.contains(el)) fn(el, e);
  });
}

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let t: number | undefined;
  return (...a: A) => {
    clearTimeout(t);
    t = window.setTimeout(() => fn(...a), ms);
  };
}
