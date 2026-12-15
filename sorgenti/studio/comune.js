/* ======================= Moduli dello Studio – libreria comune =======================
   Archivio (cloud del portale o IndexedDB del browser), clienti dell'anagrafica unica, dialoghi,
   stampe, file Word/CSV/PDF e collegamento con il Modello F24. Esposta come window.SL. */
(function () {
'use strict';
const APP = document.documentElement.dataset.app || 'studio';
const P = window.PORTALE_HOST || null;
const PT = () => (P && P.PORTALE) || null;

/* ---------------- utilità ---------------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
const fmt = (n, d = 2) => { n = Number(n) || 0; const neg = n < 0, p = Math.pow(10, d), c = Math.round(Math.abs(n) * p); const i = String(Math.floor(c / p)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (neg && c ? '-' : '') + i + (d ? ',' + String(c % p).padStart(d, '0') : ''); };
const eur = n => '€ ' + fmt(n);
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const t = String(v ?? '').trim().replace(/\s|€|%/g, ''); if (!t) return 0; const n = Number(/,\d{1,4}$/.test(t) || (t.includes(',') && !t.includes('.')) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')); return isFinite(n) ? n : 0; };
const up = s => String(s || '').trim().toUpperCase();
const cifre = s => String(s || '').replace(/\D/g, '');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const pad = (n, l = 2) => String(n).padStart(l, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const oggi = () => iso(new Date());
const dt = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d, 12); };
const itDate = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
const addDays = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const fineMese = (y, m) => iso(new Date(y, m, 0, 12)); /* m = 1..12 */
const addMonths = (s, n) => { const d = dt(s), g = d.getDate(); const x = new Date(d.getFullYear(), d.getMonth() + n, 1, 12); const ult = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(g, ult)); return iso(x); };
const giorni = (a, b) => Math.round((dt(b) - dt(a)) / 86400000);
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
function pasqua(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return `${y}-${pad(mo)}-${pad(da)}`; }
const FEST = {};
function festivi(y) { if (!FEST[y]) { const s = new Set(['01-01', '01-06', '04-25', '05-01', '06-02', '08-15', '11-01', '12-08', '12-25', '12-26'].map(x => `${y}-${x}`)); s.add(addDays(pasqua(y), 1)); FEST[y] = s; } return FEST[y]; }
const lavorativo = s => { const d = dt(s).getDay(); return d !== 0 && d !== 6 && !festivi(+s.slice(0, 4)).has(s); };
const proroga = s => { let x = s; for (let i = 0; i < 10 && !lavorativo(x); i++) x = addDays(x, 1); return x; };
const quando = s => { const n = giorni(oggi(), s); return n > 1 ? `tra ${n} giorni` : n === 1 ? 'domani' : n === 0 ? 'oggi' : n === -1 ? 'ieri' : `scaduta da ${-n} giorni`; };
const giornoSett = s => dt(s).toLocaleDateString('it-IT', { weekday: 'short' });

/* ---------------- codice fiscale e partita IVA ---------------- */
const OMO = 'LMNPQRSTUV', DISP = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23];
const RE_CF = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/;
function ctrlCf(cf) { let s = 0; for (let i = 0; i < 15; i++) { const ch = cf[i]; const v = /\d/.test(ch) ? +ch : ch.charCodeAt(0) - 65; s += i % 2 === 0 ? DISP[v] : v; } return String.fromCharCode(65 + (s % 26)); }
function pivaOk(p) { if (!/^\d{11}$/.test(p)) return false; let s = 0; for (let i = 0; i < 11; i++) { let n = +p[i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } s += n; } return s % 10 === 0; }
function cfOk(v) { v = up(v).replace(/\s/g, ''); if (/^\d{11}$/.test(v)) return pivaOk(v); return RE_CF.test(v) && ctrlCf(v) === v[15]; }

/* ---------------- archivio ---------------- */
let NS = null, CLOUD = false;
const NSA = {};
async function nsDi(app) {
  if (app === APP) return NS;
  if (!CLOUD || !P || !P.suiteUse) return null;
  if (!(app in NSA)) { try { NSA[app] = await P.suiteUse('db', app); } catch (e) { NSA[app] = null; } }
  return NSA[app];
}
const pulito = d => JSON.parse(JSON.stringify(d === undefined ? {} : d));
let IDBP = null;
function idb() {
  if (!IDBP) IDBP = new Promise((ok, ko) => {
    const r = indexedDB.open('sandalia-studio', 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore('docs', { keyPath: 'k' }); s.createIndex('c', 'c'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error || new Error('archivio del browser non disponibile'));
  });
  return IDBP;
}
async function tx(mode, fn) { const db = await idb(); return new Promise((ok, ko) => { const t = db.transaction('docs', mode), s = t.objectStore('docs'); let out; Promise.resolve(fn(s, v => { out = v; })).catch(ko); t.oncomplete = () => ok(out); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error || new Error('scrittura annullata: spazio esaurito?')); }); }
const req = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
let BC = null; try { BC = new BroadcastChannel('sandalia-studio'); } catch (e) {}
const ascoltiLoc = new Set();
function notificaLoc(c) { for (const a of ascoltiLoc) if (a.c === c) a.f(); try { BC && BC.postMessage({ c }); } catch (e) {} }
if (BC) BC.onmessage = e => { for (const a of ascoltiLoc) if (a.c === (e.data && e.data.c)) a.f(); };

function coll(nome, app = APP) {
  const C = `${app}/${nome}`;
  return {
    nome, app,
    async lista() {
      const ns = await nsDi(app);
      if (ns) { const s = await ns.collection(nome).get(); return s.docs.map(d => ({ ...d.data(), id: d.id })); }
      if (CLOUD && app !== APP) return [];
      return tx('readonly', async (s, out) => out((await req(s.index('c').getAll(C))).map(r => ({ ...r.d, id: r.id }))));
    },
    async get(id) {
      const ns = await nsDi(app);
      if (ns) { const d = await ns.collection(nome).doc(id).get(); return d.exists ? { ...d.data(), id } : null; }
      return tx('readonly', async (s, out) => { const r = await req(s.get(`${C}/${id}`)); out(r ? { ...r.d, id } : null); });
    },
    async salva(o) {
      if (!o.id) o.id = uid();
      const { id, ...body } = o, d = pulito(body);
      d.aggiornato = new Date().toISOString();
      const ns = await nsDi(app);
      if (ns) { await ns.collection(nome).doc(id).set(d); }
      else { await tx('readwrite', s => { s.put({ k: `${C}/${id}`, c: C, id, d }); }); notificaLoc(C); }
      o.aggiornato = d.aggiornato; return o;
    },
    async elimina(id) {
      const ns = await nsDi(app);
      if (ns) await ns.collection(nome).doc(id).delete();
      else { await tx('readwrite', s => { s.delete(`${C}/${id}`); }); notificaLoc(C); }
    },
    ascolta(cb) {
      let vivo = true, un = null;
      (async () => {
        const ns = await nsDi(app);
        if (!vivo) return;
        if (ns) { un = ns.collection(nome).onSnapshot(s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), e => { console.warn('ascolto', nome, e); toast('Archivio non raggiungibile: ricarica la pagina.'); }); return; }
        const a = { c: C, f: async () => { if (vivo) try { cb(await this.lista()); } catch (e) { console.warn(e); } } };
        ascoltiLoc.add(a); un = () => ascoltiLoc.delete(a); a.f();
      })();
      return () => { vivo = false; if (typeof un === 'function') un(); };
    }
  };
}

/* ---------------- clienti (anagrafica unica del portale) ---------------- */
const TIPI = { PF: 'Persona fisica', SP: 'Società di persone', SC: 'Società di capitali', ENC: 'Ente non commerciale' };
const nomeCli = c => c ? (c.tipo === 'PF' && (c.cognome || c.nome) ? [c.cognome, c.nome].filter(Boolean).join(' ') : (c.denominazione || [c.cognome, c.nome].filter(Boolean).join(' '))) || '(senza nome)' : '';
const Clienti = {
  tutti: () => { try { return (PT() ? PT().clienti() : []).slice().sort((a, b) => nomeCli(a).localeCompare(nomeCli(b), 'it')); } catch (e) { return []; } },
  byId: id => Clienti.tutti().find(c => c.id === id) || null,
  attivo: () => { try { return PT() ? PT().attivo() : null; } catch (e) { return null; } },
  nome: nomeCli,
  perChiave: k => { k = up(k).replace(/[^A-Z0-9]/g, ''); return k ? Clienti.tutti().find(c => up(c.cf) === k || cifre(c.piva) === k) || null : null; }
};
const cbCli = new Set(); let firmaCli = '';
setInterval(() => { const f = Clienti.tutti().map(c => c.id + ':' + (c.aggiornato || '')).join('|'); if (f !== firmaCli) { firmaCli = f; cbCli.forEach(fn => { try { fn(); } catch (e) { console.warn(e); } }); } }, 2500);
Clienti.onChange = fn => { cbCli.add(fn); return () => cbCli.delete(fn); };

function selCliente(el, o = {}) {
  const key = `studio-${APP}-cli-${el.id || 'x'}`;
  const sel = document.createElement('select'); sel.setAttribute('aria-label', o.etichetta || 'Cliente');
  el.classList.add('clisel'); el.innerHTML = o.etichetta ? `<label class="small muted" style="font-weight:600">${esc(o.etichetta)}</label>` : ''; el.appendChild(sel);
  let val = null; try { val = sessionStorage.getItem(key); } catch (e) {}
  const filtro = o.filtro || (() => true);
  function disegna() {
    const L = Clienti.tutti().filter(filtro), prima = sel.value || val;
    const gr = {}; L.forEach(c => (gr[c.tipo] = gr[c.tipo] || []).push(c));
    sel.innerHTML = (o.tutti ? `<option value="">${esc(o.tutti)}</option>` : (L.length ? '' : '<option value="">Nessun cliente in anagrafica</option>')) +
      Object.keys(TIPI).filter(t => gr[t]).map(t => `<optgroup label="${TIPI[t]}">${gr[t].map(c => `<option value="${esc(c.id)}">${esc(nomeCli(c))}${c.cf ? ' · ' + esc(c.cf) : ''}</option>`).join('')}</optgroup>`).join('');
    const att = Clienti.attivo();
    const scegli = [prima, o.tutti ? '' : null, !o.tutti && att, !o.tutti && L[0] && L[0].id].find(v => v !== null && v !== undefined && v !== false && [...sel.options].some(x => x.value === v));
    sel.value = scegli ?? (sel.options[0] ? sel.options[0].value : '');
  }
  disegna();
  sel.addEventListener('change', () => { try { sessionStorage.setItem(key, sel.value); } catch (e) {} o.onChange && o.onChange(sel.value); });
  Clienti.onChange(() => { const v = sel.value; disegna(); if (sel.value !== v) o.onChange && o.onChange(sel.value); });
  return { get value() { return sel.value; }, set value(v) { sel.value = v; try { sessionStorage.setItem(key, v); } catch (e) {} }, cliente: () => Clienti.byId(sel.value), refresh: disegna, el: sel };
}

/* ---------------- interfaccia ---------------- */
let tT = null;
function toast(m) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(tT); tT = setTimeout(() => t.hidden = true, 4200); }
function tabs(bar, onShow) {
  const sel = (t, differito) => {
    $$('[data-tab]', bar).forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    $$('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== t);
    try { sessionStorage.setItem(`studio-${APP}-tab`, t); } catch (e) {}
    if (onShow) { if (differito) Promise.resolve().then(() => onShow(t)); else onShow(t); }
  };
  bar.setAttribute('role', 'tablist');
  $$('[data-tab]', bar).forEach(b => { b.setAttribute('role', 'tab'); b.type = 'button'; });
  bar.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) sel(b.dataset.tab); });
  let t0 = null; try { t0 = sessionStorage.getItem(`studio-${APP}-tab`); } catch (e) {}
  sel(t0 && $(`[data-tab="${t0}"]`, bar) ? t0 : $('[data-tab]', bar).dataset.tab, true);
  return { mostra: sel, attiva: () => ($('[aria-selected="true"]', bar) || {}).dataset?.tab };
}
function dialogo({ titolo, html, pulsanti = [], size = '', onApri } = {}) {
  const ov = document.createElement('div'); ov.className = 'dlg';
  ov.innerHTML = `<div class="dlg-box ${size}" role="dialog" aria-modal="true" aria-label="${esc(titolo)}"><div class="dlg-hd"><h2>${esc(titolo)}</h2><button type="button" class="btn sm ghost" data-x>Chiudi</button></div><div class="dlg-bd">${html}</div>${pulsanti.length ? `<div class="dlg-ft"><span class="msg" data-msg role="status"></span>${pulsanti.map(p => `<button type="button" class="btn ${p.cls || ''}" data-p="${esc(p.id)}">${esc(p.t)}</button>`).join('')}</div>` : ''}</div>`;
  document.body.appendChild(ov);
  const h = {}, chiudi = () => { ov.remove(); document.removeEventListener('keydown', k); h.__chiusa && h.__chiusa(); };
  const k = e => { if (e.key === 'Escape') chiudi(); };
  document.addEventListener('keydown', k);
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) { chiudi(); return; } const b = e.target.closest('[data-p]'); if (b && h[b.dataset.p]) h[b.dataset.p](b); });
  const api = { el: ov, chiudi, on: (id, fn) => { h[id] = fn; return api; }, onChiusa: fn => { h.__chiusa = fn; return api; }, msg: (t, cls) => { const m = $('[data-msg]', ov); if (m) { m.textContent = t; m.className = 'msg ' + (cls || ''); } }, $: s => $(s, ov), $$: s => $$(s, ov) };
  setTimeout(() => { const f = $('input:not([type=hidden]):not([disabled]),select,textarea', $('.dlg-bd', ov)); if (f) f.focus(); onApri && onApri(api); }, 30);
  return api;
}
function conferma(testo, { si = 'Conferma', no = 'Annulla', pericolo = false } = {}) {
  return new Promise(ok => { const d = dialogo({ titolo: 'Conferma', size: 'sm', html: `<p style="margin:0">${testo}</p>`, pulsanti: [{ id: 'no', t: no }, { id: 'si', t: si, cls: pericolo ? 'danger' : 'pri' }] }); d.on('si', () => { d.chiudi(); ok(true); }).on('no', () => { d.chiudi(); ok(false); }).onChiusa(() => ok(false)); });
}
function chiedi(titolo, etichetta, { valore = '', area = false, ok = 'Conferma' } = {}) {
  return new Promise(res => { const d = dialogo({ titolo, size: 'sm', html: `<label class="fld">${esc(etichetta)}${area ? `<textarea id="sl-chiedi">${esc(valore)}</textarea>` : `<input id="sl-chiedi" value="${esc(valore)}">`}</label>`, pulsanti: [{ id: 'no', t: 'Annulla' }, { id: 'si', t: ok, cls: 'pri' }] });
    let fatto = false; d.on('si', () => { const v = d.$('#sl-chiedi').value.trim(); if (!v) { d.msg('Campo obbligatorio.', 'err'); return; } fatto = true; d.chiudi(); res(v); }).on('no', () => { fatto = true; d.chiudi(); res(null); }).onChiusa(() => { if (!fatto) res(null); }); });
}
/* moduli con campi data-k: lettura e scrittura */
function leggi(box) {
  const o = {};
  $$('[data-k]', box).forEach(x => { const k = x.dataset.k; if (x.type === 'checkbox') o[k] = x.checked; else if (x.dataset.num !== undefined) o[k] = x.value.trim() === '' ? '' : r2(num(x.value)); else if (x.dataset.up !== undefined) o[k] = up(x.value); else o[k] = x.value.trim(); });
  return o;
}
function scrivi(box, o) {
  $$('[data-k]', box).forEach(x => { const v = o[x.dataset.k]; if (x.type === 'checkbox') x.checked = !!v; else if (x.dataset.num !== undefined) x.value = v === '' || v == null ? '' : fmt(v); else x.value = v ?? ''; });
}
const opz = (L, v) => L.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(k) === String(v ?? '') ? ' selected' : ''}>${esc(t)}</option>`; }).join('');

/* ---------------- file ---------------- */
async function scarica(nome, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
  try { if (P && P.SUITE_DL) { await P.SUITE_DL.save({ filename: nome, data: blob, mimeType: mime || blob.type }); toast('File pronto: ' + nome); return; } } catch (e) { if (e && e.code === 'declined') return; }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const csvCella = v => { if (typeof v === 'number') return fmt(v).replace(/\./g, ''); const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function csv(nome, intest, righe) { const t = '﻿' + [intest, ...righe].map(r => r.map(csvCella).join(';')).join('\r\n'); return scarica(nome, t, 'text/csv;charset=utf-8'); }
const leggiFile = (f, come = 'text') => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(r.error); if (come === 'url') r.readAsDataURL(f); else if (come === 'buf') r.readAsArrayBuffer(f); else r.readAsText(f); });
function scegliFile(accept, multi) { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.multiple = !!multi; i.onchange = () => ok([...i.files]); i.click(); }); }
function csvLeggi(t) {
  t = t.replace(/^﻿/, ''); const sep = (t.split('\n')[0].match(/;/g) || []).length >= (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const out = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; } else if (ch === '"') q = true; else if (ch === sep) { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; } else cell += ch; }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter(r => r.some(c => String(c).trim()));
}

/* ---------------- studio, stampe e documenti ---------------- */
function studio() {
  let s = {}; try { s = (PT() && PT().studio && PT().studio()) || {}; } catch (e) {}
  return { nome: s.denominazione || s.intDenominazione || 'Sandalia Srls', cf: s.cf || s.intCf || '', indirizzo: s.indirizzo || '', ...s };
}
const CSS_DOC = `@page{size:A4;margin:16mm 15mm 18mm}
body{font:10.5pt/1.45 "Helvetica Neue",Helvetica,Arial,sans-serif;color:#16212b;margin:0}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.4pt solid #0E2131;padding-bottom:6pt;margin-bottom:14pt}
.hd b{font-size:12.5pt;color:#0E2131}.hd span{display:block;color:#586777;font-size:8.5pt}
h1{font-size:16pt;margin:0 0 4pt;color:#0E2131}h2{font-size:11.5pt;margin:14pt 0 6pt;color:#0E2131;border-bottom:.6pt solid #c9d3dc;padding-bottom:2pt}
h3{font-size:10pt;margin:10pt 0 4pt}
p{margin:0 0 7pt;text-align:justify}
table{width:100%;border-collapse:collapse;font-size:9pt;margin:4pt 0 10pt}
th{background:#0E2131;color:#fff;text-align:left;padding:4pt 5pt;font-size:8pt;text-transform:uppercase;letter-spacing:.03em}
td{padding:3.6pt 5pt;border-bottom:.5pt solid #dde4eb;vertical-align:top}
td.n,th.n{text-align:right;white-space:nowrap}
tr.tot td{font-weight:700;background:#e9eef3;border-top:1pt solid #0E2131}
.box{border:.8pt solid #9fb0bf;padding:8pt 10pt;margin:6pt 0 10pt}
.kv{display:grid;grid-template-columns:42% 58%;gap:2pt 10pt;font-size:9.5pt}.kv div:nth-child(odd){color:#586777}
.firma{margin-top:28pt;display:flex;justify-content:space-between;gap:30pt}.firma div{flex:1;text-align:center}.firma i{display:block;border-top:.6pt solid #16212b;margin-top:34pt;padding-top:3pt;font-style:normal;font-size:9pt}
.small{font-size:8.5pt;color:#586777}.c{text-align:center}.r{text-align:right}
.pb{break-before:page}`;
function intestazione(sotto) { const s = studio(); return `<div class="hd"><div><b>${esc(s.nome)}</b><span>${esc([s.indirizzo, s.cf && 'C.F. ' + s.cf].filter(Boolean).join(' · '))}</span></div><div style="text-align:right"><span>${esc(sotto || '')}</span><span>Stampato il ${itDate(oggi())}</span></div></div>`; }
function documento(titolo, corpo, { orizzontale = false, senzaIntestazione = false } = {}) {
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${esc(titolo)}</title><style>${CSS_DOC}${orizzontale ? '@page{size:A4 landscape}' : ''}</style></head><body>${senzaIntestazione ? '' : intestazione(titolo)}${corpo}</body></html>`;
  let f = $('#sl-print'); if (f) f.remove();
  f = document.createElement('iframe'); f.id = 'sl-print'; f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
  f.srcdoc = html;
  f.onload = () => { const t0 = performance.now(); let ko = false; try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { ko = true; } if (ko || performance.now() - t0 < 40) toast('Se la finestra di stampa non si apre, usa «Word» e stampa dal file.'); };
}
function word(nome, titolo, corpo) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(titolo)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>@page WordSection1{size:21cm 29.7cm;margin:2cm 2cm 2cm 2cm}div.WordSection1{page:WordSection1}
body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.4;color:#000}h1{font-size:15pt}h2{font-size:12pt;margin-top:14pt}p{margin:0 0 8pt;text-align:justify}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #8a99a8;padding:3pt 5pt;font-size:10pt;vertical-align:top}th{background:#e6ebf0;text-align:left}td.n,th.n{text-align:right}
.firma{margin-top:30pt}.small{font-size:9pt;color:#444}.c{text-align:center}.r{text-align:right}.hd{display:none}</style></head><body><div class="WordSection1">${corpo}</div></body></html>`;
  return scarica(nome, '﻿' + html, 'application/msword');
}
let PDFP = null;
function jspdf() {
  const script = u => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => ko(new Error('libreria PDF non raggiungibile: controlla la connessione')); document.head.appendChild(s); });
  if (!PDFP) PDFP = (async () => { await script('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'); await script('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'); return window.jspdf.jsPDF; })().catch(e => { PDFP = null; throw e; });
  return PDFP;
}
async function salvaPdf(doc, nome) { const b = doc.output('blob'); await scarica(nome, b, 'application/pdf'); }

/* ---------------- ponte verso il portale ---------------- */
function apriF24(p) { if (!PT()) { toast('Apri il modulo dal portale per passare i dati al Modello F24.'); return; } PT().apriF24(p).then(r => r && r.msg && toast(r.msg)).catch(e => toast('Modello F24 non disponibile: ' + (e.message || e))); }
function apriModulo(id) { try { P.SUITE && P.SUITE.apri ? P.SUITE.apri(id) : P.location.hash = id; } catch (e) {} }
function apriCliente(id) { try { if (PT() && PT().apriCliente) return PT().apriCliente(id); } catch (e) {} toast('Apri la scheda dal menu Clienti del portale.'); }
function apriDelegaF24(cf, id) { if (!PT() || !PT().apriDelegaF24) { toast('Apri il modulo dal portale per aprire la delega nel Modello F24.'); return; } PT().apriDelegaF24(cf, id).then(r => r && r.msg && toast(r.msg)).catch(e => toast('Modello F24 non disponibile: ' + (e.message || e))); }
function f24Archivio() { try { return JSON.parse(localStorage.getItem('f24-archivio-v1') || '{}') || {}; } catch (e) { return {}; } }

/* ---------------- avvio ---------------- */
let pronto = null;
async function avvia() {
  if (!pronto) pronto = (async () => {
    if (window.claude && window.claude.use) { try { NS = await window.claude.use('db'); } catch (e) { NS = null; } }
    CLOUD = !!NS;
    if (!P) { const b = document.createElement('div'); b.className = 'banner warn'; b.innerHTML = '<p>Questo modulo fa parte del portale Sandalia Gestionale: aprilo dal portale per usare l’anagrafica dei clienti e l’archivio condiviso. Qui i dati restano nel browser.</p>'; const m = $('main'); if (m) m.prepend(b); }
    window.STUDIO_PRONTO = true;
    return CLOUD;
  })();
  return pronto;
}

window.SL = {
  APP, P, $, $$, esc, r2, fmt, eur, num, up, cifre, uid, pad, oggi, iso, dt, itDate, addDays, addMonths, fineMese, giorni, MESI, cap, pasqua, festivi, lavorativo, proroga, quando, giornoSett,
  ctrlCf, pivaOk, cfOk, RE_CF, OMO,
  coll, avvia, cloud: () => CLOUD, Clienti, TIPI, nomeCli, selCliente,
  toast, tabs, dialogo, conferma, chiedi, leggi, scrivi, opz,
  scarica, csv, csvLeggi, leggiFile, scegliFile,
  studio, documento, word, intestazione, jspdf, salvaPdf,
  apriF24, apriDelegaF24, apriModulo, apriCliente, f24Archivio, portale: PT
};
})();
