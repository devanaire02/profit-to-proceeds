// One drawer at a time. A click outside closes it, unless something inside was typed into.
let el = null, dirty = false, anchorEl = null;

function onDown(e) {
  if (!el) return;
  if (el.contains(e.target) || (anchorEl && anchorEl.contains(e.target))) return;
  if (dirty) return;
  close();
}
function onKey(e) { if (el && e.key === 'Escape' && !dirty) close(); }

export const drawer = {
  open(html, { anchor = null, title = '' } = {}) {
    close();
    el = document.createElement('aside');
    el.className = 'drawer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title || 'Details');
    el.innerHTML = `<button class="x" type="button" aria-label="Close">Close</button>${html}`;
    el.querySelector('.x').addEventListener('click', () => close());
    el.addEventListener('input', () => { dirty = true; });
    document.body.appendChild(el);
    anchorEl = anchor; dirty = false;
    requestAnimationFrame(() => el && el.classList.add('in'));
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return el;
  },
  close() { close(); },
  get isOpen() { return !!el; },
  get el() { return el; }
};

function close() {
  if (!el) return;
  el.remove(); el = null; dirty = false; anchorEl = null;
  document.removeEventListener('pointerdown', onDown, true);
  document.removeEventListener('keydown', onKey);
}
