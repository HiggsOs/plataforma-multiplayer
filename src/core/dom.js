// Mini constructor de DOM: h('div', {className, onclick}, ...hijos)
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}

export const btn = (label, onclick, props = {}) => h('button', { onclick, ...props }, label);
export const panel = (...kids) => h('div', { className: 'panel' }, ...kids);

export function toast(msg, ms = 2200) {
  const el = h('div', { className: 'toast' }, msg);
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}

export async function copyText(text, msg = '🔗 Enlace copiado') {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { prompt('Copia este enlace:', text); }
}

export function download(name, text) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function pickFile(accept = '.json') {
  return new Promise(res => h('input', { type: 'file', accept, onchange: e => res(e.target.files[0]) }).click());
}
