// Small DOM helpers: element builder, icons, toast, bottom sheet, form fields, toggle groups.
// User text is always set via textContent/attributes, never as HTML.

const PATHS = {
  feed: '<path d="M9 3h6M10 3v3h4V3M8 8a4 4 0 0 1 8 0v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z"/>',
  solid: '<path d="M4 11h16a8 8 0 0 1-16 0zM9 4c0 2 2 2 2 4M14 4c0 2 2 2 2 4"/>',
  sleep: '<path d="M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z"/>',
  diaper: '<path d="M12 3s6 6 6 11a6 6 0 0 1-12 0c0-5 6-11 6-11z"/>',
  measure: '<path d="M3 17 17 3l4 4L7 21zM8 12l2 2M11 9l2 2M14 6l2 2"/>',
  med: '<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="m9 9 6 6"/>',
  tooth: '<path d="M7 4c-2 0-3 2-3 4 0 3 1 4 2 7 .6 2 1 5 2 5s1-3 2-4 1-1 2 0 1 4 2 4 1.4-3 2-5c1-3 2-4 2-7 0-2-1-4-3-4-2 0-2.500 1-5 1S9 4 7 4z"/>',
  temp: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
};

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

export function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;
  return t.content.firstChild;
}

let toastEl;
let toastTimer;
function dismissToast() {
  clearTimeout(toastTimer);
  toastEl?.remove();
  toastEl = null;
}
export function toast(message, actionLabel, onAction) {
  dismissToast();
  toastEl = h('div', { class: 'toast', role: 'status' }, h('span', {}, message),
    actionLabel && h('button', { type: 'button', onclick: () => { onAction(); dismissToast(); } }, actionLabel));
  document.body.append(toastEl);
  toastTimer = setTimeout(dismissToast, 6000);
}

// Bottom sheet. build(close) returns the nodes after the title. Returns close().
export function openSheet(title, build) {
  const opener = document.activeElement;
  const app = document.getElementById('app');
  const scrim = h('div', { class: 'scrim' });
  const heading = h('h2', { id: 'sheet-title' }, title);
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title' });
  function close() {
    document.removeEventListener('keydown', onKey);
    scrim.remove();
    sheet.remove();
    app.inert = false;
    opener?.focus?.();
  }
  function onKey(ev) {
    if (ev.key === 'Escape') return close();
    if (ev.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('input, button:not([hidden]), [tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent);
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { last.focus(); ev.preventDefault(); }
    else if (!ev.shiftKey && document.activeElement === last) { first.focus(); ev.preventDefault(); }
  }
  scrim.addEventListener('click', close);
  sheet.append(h('div', { class: 'sheet-grab' }), heading, ...build(close).filter(Boolean));
  app.inert = true;
  document.body.append(scrim, sheet);
  document.addEventListener('keydown', onKey);
  sheet.querySelector('input')?.focus();
  return close;
}

// Labelled input with unit and inline error. nodes go into the sheet; input/setError for the caller.
export function field({ label, name, unit, value = '', inputmode, type = 'text', placeholder }) {
  const id = `f-${name}`;
  const err = h('p', { class: 'field-error', id: `${id}-err`, hidden: true });
  const input = h('input', { id, name, type, inputmode, value, placeholder, autocomplete: 'off', 'aria-describedby': err.id });
  const setError = (msg) => {
    err.hidden = !msg;
    err.textContent = msg ?? '';
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  };
  input.addEventListener('input', () => setError(null));
  return { input, setError, nodes: [h('label', { class: 'field-label', for: id }, label), h('div', { class: 'field' }, input, unit && h('span', { class: 'field-unit' }, unit)), err] };
}

// Buttons where exactly one is pressed. options: [[value, label]].
export function toggleGroup(cls, btnClass, options, current, onChange) {
  const el = h('div', { class: cls, role: 'group' });
  const buttons = options.map(([v, l]) => h('button', {
    type: 'button', class: btnClass, 'aria-pressed': String(v === current),
    onclick: () => { current = v; sync(); onChange(v); },
  }, l));
  const sync = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === current)));
  el.append(...buttons);
  return el;
}
