/*AUTO-FATTURE*/
/* Portale Studio Sandalia – registrazione automatica delle fatture lette da Sandalia e-Fattura.
 * Comune a ordinaria, semplificata e forfettaria: si inserisce nei moduli con «python3 strumenti/inserisci_auto_fatture.py».
 * Si attiva azienda per azienda. Registra solo i documenti senza dubbi; gli altri restano nella coda con il motivo.
 * Non scrive nulla su e-Fattura. © 2026 Squintu Massimiliano */
(function () {
  "use strict";
  const P = window.ponteEfattura; if (!P || !P.rest) return;
  const FORF = typeof clienteCorrente === "function" && typeof aziendaCorrente !== "function";
  const sogg = () => { try { return FORF ? clienteCorrente() : aziendaCorrente(); } catch (e) { return null; } };
  const conf = s => Object.assign({ attiva: false, livello: "conosciuti", dal: "" }, s && s.autoFatture);
  const cifre = s => String(s || "").replace(/\D/g, ""), maiu = s => String(s || "").toUpperCase().replace(/\s/g, "");
  const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const primoMese = () => { const o = oggi(); return Number(o.slice(0, 4)) === Number(S.anno) ? o.slice(0, 8) + "01" : `${S.anno}-01-01`; };
  const n2 = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const OGNI = 15 * 60000;
  /* identificativo ricavato dal documento: due postazioni che registrano la stessa fattura scrivono la stessa scheda, non due */
  function impronta(t) {
    const h = seme => { let a = 0xdeadbeef ^ seme, b = 0x41c6ce57 ^ seme; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
      a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
    return h(0) + h(7);
  }

  /* ---------- memoria delle decisioni: ciò che è già stato registrato o scartato non torna da solo, nemmeno se poi viene eliminato ---------- */
  const LS_E = "sandalia-auto-fatture-esiti";
  async function esitiDi(sid) {
    if (S.db) { const q = await S.db.collection("autofatture").where("soggId", "==", sid).get(); return new Map(q.docs.map(d => [d.id, d.data()])); }
    try { return new Map(Object.entries((JSON.parse(localStorage.getItem(LS_E)) || {})[sid] || {})); } catch (e) { return new Map(); }
  }
  async function segna(sid, ef, esito) {
    const id = "ef-" + impronta(sid + "|" + ef), o = { soggId: sid, ef, esito, il: new Date().toISOString() };
    if (S.db) return S.db.collection("autofatture").doc(id).set(o);
    try { const t = JSON.parse(localStorage.getItem(LS_E)) || {}; (t[sid] = t[sid] || {})[id] = o; localStorage.setItem(LS_E, JSON.stringify(t)); } catch (e) { const t = { [sid]: { [id]: o } }; try { localStorage.setItem(LS_E, JSON.stringify(t)); } catch (x) {} }
  }

  /* ---------- lettura delle descrizioni: conto proposto solo quando ogni riga della fattura dice la stessa cosa ---------- */
  const REGOLE = [
    [/energia elettrica|\bkwh\b|oneri di sistema/i, "57.09.13.01"], [/\bsmc\b|gas naturale|fornitura gas/i, "57.09.19"], [/servizio idrico|acqua potabile|acquedotto|fognatura/i, "57.09.17"],
    [/\bsim\b|telefonia mobile|traffico mobile/i, "57.09.03"], [/telefon|\bfibra\b|\badsl\b|connettivit|linea dati/i, "57.09.01.01"],
    [/elaborazione (paghe|cedolin)|cedolin|tenuta (della )?contabilit|consulenza del lavoro|(consulenz|assistenz).*(fiscal|contabil|tributar)/i, "61.01.01.03"],
    [/notaril|rogito/i, "61.01.07"], [/cancelleria|toner|\brism[ae]\b|carta a4/i, "55.07.17"], [/servizio di pulizi|pulizia (local|uffic)/i, "57.09.21"],
    [/smaltiment.*rifiut|rifiut.*smaltiment/i, "63.05.19"], [/licenza d'uso|canone.*(software|gestionale|applicativ)|\bhosting\b/i, "65.07.01"], [/commissioni (pos|incasso)|canone pos/i, "75.01.07"]
  ];
  const ACCESSORIE = /imposta di bollo|\bbollo\b|spese di (incasso|spedizione|trasporto)|arrotondament|sconto/i;
  const RE_BENE = /notebook|\bcomputer\b|\bserver\b|\bmonitor\b|smartphone|iphone|macchinari|escavator|furgon|autocarr|scrivani|\barred[io]|climatizzator|condizionator|caldaia|registratore telematico|compressor|saldatric|attrezzatur|impianto (fotovolt|elettric|idraul)/i;
  const RE_NON_BENE = /noleg|canone|manutenz|riparaz|assistenz|consum|affitt|ricamb|leasing/i;
  /* costi dei veicoli e di rappresentanza: la quota di IVA detraibile dipende dal bene, il modulo la applica per intero */
  const ivaLimitata = c => /^59\.03\.(01|05|15|17|19|21|25)\./.test(c) || /^63\.01\.15\./.test(c) || /^65\.03\.0[135]\./.test(c) || c === "05.07.15" || /^63\.03\.01\./.test(c) || c === "63.01.21";
  function righeDoc(vista) {
    if (!vista || !vista.xml) return [];
    const d = new DOMParser().parseFromString(vista.xml, "application/xml"), b = d.getElementsByTagNameNS("*", "FatturaElettronicaBody")[vista.body || 0]; if (!b) return [];
    const t = (e, n) => { const x = e.getElementsByTagNameNS("*", n)[0]; return x ? x.textContent.trim() : ""; };
    return [...b.getElementsByTagNameNS("*", "DettaglioLinee")].map(l => ({ d: t(l, "Descrizione"), tot: parseFloat(t(l, "PrezzoTotale")) || 0, pu: parseFloat(t(l, "PrezzoUnitario")) || 0 }));
  }
  function contoDaRighe(L) {
    const v = L.filter(l => l.tot && !ACCESSORIE.test(l.d)); if (!v.length) return "";
    const c = v.map(l => (REGOLE.find(r => r[0].test(l.d)) || [])[1] || ""); return c[0] && c.every(x => x === c[0]) ? c[0] : "";
  }
  const contoCosto = reg => { const x = (reg.righe || []).find(r => (PDC.get(r.conto) || {}).t === "E" && ![K.ivaIndet, K.bolloCosto, K.bolloRimb].includes(r.conto)) || (reg.righe || []).find(r => /^0[35]\./.test(r.conto)); return x ? x.conto : ""; };

  /* ---------- una proposta di ordinaria o semplificata si può registrare da sola? restituisce il motivo che la ferma, oppure "" ---------- */
  function dubbio(p, meta, liv) {
    const reg = p.reg;
    if (reg.fonte !== "xml" || !["FE", "NE", "FR", "NR"].includes(reg.causale)) return "Documento da confermare";
    if (p.nonRilevante) return "Documento da non registrare";
    if (Number(String(reg.dataReg).slice(0, 4)) !== Number(S.anno)) return "Data di registrazione fuori dall'esercizio aperto";
    const ricevuta = reg.causale[0] === "F" ? reg.causale === "FR" : reg.causale === "NR", L = righeDoc(p.vista);
    if (ricevuta) {
      if (String(reg.dataDoc).slice(5, 7) === "12") {
        const a = String(reg.dataDoc).slice(0, 4), ric = String((meta && meta.ricezione) || "").slice(0, 4) || oggi().slice(0, 4);
        if (ric > a && String(reg.dataReg).slice(0, 4) === a) return "Fattura di dicembre arrivata nell'anno nuovo: verifica la data di ricezione, l'IVA ricevuta a gennaio non si detrae nell'anno precedente";
      }
      if (reg.contoDa !== "memorizzato") {
        const c = liv === "chiare" ? contoDaRighe(L) : "";
        if (!c || !contoOk(c)) return "Fornitore senza conto confermato: registralo tu la prima volta, poi l'automatismo lo ricorda";
        applicaContoProposta(p, c, "descrizione"); p.note.push("Conto scelto dalla descrizione delle righe");
      }
      const c = contoCosto(reg);
      if (!c) return "Conto di costo da scegliere";
      if (ivaLimitata(c) && (reg.iva || []).some(v => v.reg === "A" && v.iva && v.detr === v.iva)) return "IVA a detraibilità limitata (veicoli o rappresentanza): controlla la quota detraibile";
      if (!/^(0[35]|55\.0[13])\./.test(c) && L.some(l => (l.pu || l.tot) > 516.46 && RE_BENE.test(l.d) && !RE_NON_BENE.test(l.d))) return "Possibile bene strumentale oltre 516,46 €: verifica se va tra i cespiti";
    }
    if (p.anomalie.length) return p.anomalie[0];
    return erroriReg(reg)[0] || "";
  }
  /* la chiave è controllata nell'archivio: se il controllo non riesce la fattura resta in coda */
  async function giaRegistrata(reg) {
    if (tutteRegs().some(r => r.chiave === reg.chiave)) return true;
    if (S.db) { const q = await S.db.collection("registrazioni").where("aziendaId", "==", S.aziendaId).where("chiave", "==", reg.chiave).limit(1).get(); return !q.empty; }
    return lsLoad().registrazioni.some(r => r.aziendaId === S.aziendaId && r.chiave === reg.chiave);
  }
  function dubbioForf(v) {
    if (!v.vista || !v.vista.xml) return "";
    const d = new DOMParser().parseFromString(v.vista.xml, "application/xml"), b = d.getElementsByTagNameNS("*", "FatturaElettronicaBody")[v.vista.body || 0]; if (!b) return "";
    const t = (e, n) => { const x = e.getElementsByTagNameNS("*", n)[0]; return x ? x.textContent.trim() : ""; }, R = [...b.getElementsByTagNameNS("*", "DatiRiepilogo")];
    if (/ricevuta/.test(v.tipo) && R.some(r => /^N6/.test(t(r, "Natura")))) return "Reverse charge: anche il forfettario deve versare l'IVA, verifica l'imposta prima di registrare";
    const tot = parseFloat(t(b, "ImportoTotaleDocumento")) || 0, som = R.reduce((a, r) => a + (parseFloat(t(r, "ImponibileImporto")) || 0) + (parseFloat(t(r, "Imposta")) || 0), 0), bollo = parseFloat(t(b, "ImportoBollo")) || 0;
    return tot && Math.abs(tot - som) > 0.05 && Math.abs(tot - som - bollo) > 0.05 ? "Il totale del documento non coincide con la somma dei riepiloghi" : "";
  }
  /* ---------- controllo ---------- */
  let inCorso = false, ultimo = {}, testo = "", salvate = 0; const saltate = new Set();
  /* forfettaria: ha già la registrazione immediata delle fatture senza anomalie; qui si aggiungono il controllo certo dei doppioni e l'identificativo ricavato dal documento */
  if (FORF) { const orig = registra; registra = async v => {
    if (!inCorso) return orig(v); const c = clienteCorrente(), k = chiaveDi(v);
    const m = dubbioForf(v); if (m) throw new Error(m);
    if (S.db) { const q = await S.db.collection("registrazioni").where("clienteId", "==", c.id).where("chiave", "==", k).limit(1).get(); if (!q.empty) return "duplicato"; }
    v.id = "af-" + impronta(c.id + "|" + k); const e = await orig(v); if (e !== "duplicato") salvate++; return e; }; }
  const numN = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^0+(?=.)/, "");
  /* confronto largo con ciò che è già in contabilità, anche se importato da Profis o Blustring con un numero scritto in altro modo */
  function presenti() {
    const s = new Set();
    if (FORF) for (const r of S.regs) s.add(`${/ricevuta/.test(r.tipo) ? "R" : "E"}|${numN(r.numero)}|${r.data}`);
    else for (const r of tutteRegs()) if (/^[FN][ER]$/.test(r.causale || "")) s.add(`${r.causale[1]}|${numN(r.numDoc)}|${r.dataDoc}|${cifre(r.anagPiva).slice(-11)}`);
    return s;
  }
  const chiavePres = r => FORF ? `${r.direzione}|${numN(r.numero)}|${r.data}` : `${r.direzione}|${numN(r.numero)}|${r.data}|${cifre(r.controparte_piva).slice(-11)}`;
  const inCoda = r => FORF ? S.coda.find(v => (/ricevuta/.test(v.tipo) ? "R" : "E") === r.direzione && numN(v.numero) === numN(r.numero) && v.data === r.data)
    : S.coda.find(p => /^[FN][ER]$/.test(p.reg.causale) && p.reg.causale[1] === r.direzione && numN(p.reg.numDoc) === numN(r.numero) && p.reg.dataDoc === r.data && (!cifre(r.controparte_piva) || cifre(p.reg.anagPiva) === cifre(r.controparte_piva)));

  function blocca(si) { for (const id of ["sel-az", "sel-cliente", "sel-anno"]) { const e = document.getElementById(id); if (e) e.disabled = si; } }
  async function controlla(aMano) {
    const s = sogg(); if (inCorso || !s || S.mode === "attesa" || S.busy) return;
    const cf = conf(s); if (!cf.attiva) return disegna();
    const sid = s.id, anno = Number(S.anno), fermo = () => !sogg() || sogg().id !== sid || Number(S.anno) !== anno;
    const c = P.conf(); if (!c) { testo = "Collega e-Fattura una volta con «Importa da e-Fattura»."; return disegna(); }
    inCorso = true; testo = "Controllo delle fatture in e-Fattura…"; disegna(); blocca(true);
    try {
      if (!(await P.sessione(c))) { testo = "Per il controllo automatico accedi a e-Fattura."; if (aMano) P.apri(); return; }
      const pi = cifre(s.piva), fi = maiu(s.cf), az = (await P.rest(c, "aziende?select=id,partita_iva,codice_fiscale")).find(a => (pi && cifre(a.partita_iva) === pi) || (fi && (maiu(a.codice_fiscale) === fi || cifre(a.partita_iva) === fi)));
      if (!az) { testo = "Questa partita IVA non risulta in e-Fattura."; return; }
      let da = cf.dal || primoMese(); if (da < `${anno}-01-01`) da = `${anno}-01-01`;
      const L = await P.tutte(c, `fatture?select=id,direzione,numero,data,controparte_piva,ricezione:dati->>dataRicezione&azienda_id=eq.${encodeURIComponent(az.id)}&data=gte.${da}&data=lte.${anno}-12-31&stato=in.(${[...P.ST_E_OK, ...P.ST_R_OK].join(",")})&order=data.asc,numero.asc`);
      const es = await esitiDi(sid), visti = new Set([...es.values()].map(x => x.ef)); if (fermo()) return;
      const gia = presenti(), nuove = L.filter(r => !visti.has(r.id) && !saltate.has(r.id) && !gia.has(chiavePres(r)) && !inCoda(r)).slice(0, 300);
      let reg = 0, coda = 0, letti = 0, altre = 0;
      for (let i = 0; i < nuove.length && !fermo(); i += 20) {
        const g = nuove.slice(i, i + 20), xml = new Map((await P.rest(c, `fatture?select=id,nome_file,xml&id=in.(${g.map(r => encodeURIComponent(r.id)).join(",")})`)).map(x => [x.id, x]));
        for (const r of g) {
          if (fermo()) break; const x = xml.get(r.id); if (!x || !/FatturaElettronica/.test(x.xml || "")) { altre++; saltate.add(r.id); continue; }
          testo = `Registrazione ${++letti} di ${nuove.length}…`; disegna();
          let nome = String(x.nome_file || `${r.direzione}_${r.id}`).replace(/\.p7m$/i, "").replace(/[\\/:*?"<>|]/g, "_"); if (!/\.xml$/i.test(nome)) nome += ".xml";
          salvate = 0; const f = new File([x.xml], nome, { type: "application/xml" }), prima = new Set(S.coda), auto = FORF && document.getElementById("opt-auto"), era = auto && auto.checked;
          if (auto) auto.checked = true;
          try { await (FORF ? gestisciFile([f]) : gestisciDocumenti([f])); } finally { if (auto) auto.checked = era; }
          const agg = S.coda.filter(p => !prima.has(p)); agg.forEach(p => { p.efId = r.id; p.efSogg = sid; });
          if (FORF) { agg.forEach(v => { if (!v.anomalie.length && /ricevuta/.test(v.tipo) && v.contoDa !== "regola") v.anomalie.push("Fornitore senza conto confermato: registralo tu la prima volta, poi l'automatismo lo ricorda"); }); if (agg.length) coda++; else if (salvate) { reg++; await segna(sid, r.id, "registrata"); } else { altre++; saltate.add(r.id); } continue; }
          let tenute = 0;
          for (const p of agg) {
            let m = dubbio(p, r, cf.livello);
            if (!m) try {
              if (fermo()) { m = "Azienda cambiata durante il controllo"; }
              else if (await giaRegistrata(p.reg)) { S.coda = S.coda.filter(q => q !== p); continue; }
              else {
                p.reg.id = "af-" + impronta(sid + "|" + p.reg.chiave); p.reg.automatica = true;
                if (p.nuovaAnag && !p.reg.anagId) { const n = p.nuovaAnag, ex = trovaAnag(n.tipo, { piva: n.piva, cf: n.cf, nome: n.denominazione });
                  const a = ex || { id: "af-" + impronta([sid, n.tipo, n.piva || n.cf || n.denominazione].join("|")), aziendaId: sid, ...n, conto: "", creato: new Date().toISOString() };
                  if (!ex) { await store.put("anagrafiche", a); if (!S.anag.some(q => q.id === a.id)) S.anag.push(a); }
                  p.reg.anagId = a.id; for (const q of p.reg.righe) if (q.anagNuova) { q.anagId = a.id; delete q.anagNuova; } }
                if (fermo()) throw new Error("Azienda cambiata durante il controllo");
                await registraProposta(p); S.coda = S.coda.filter(q => q !== p); salvate++; continue;
              }
            } catch (e) { m = e.message || "Registrazione non riuscita"; }
            p.anomalie = [...new Set([m, ...p.anomalie])]; tenute++;
          }
          if (tenute) coda++; else if (salvate) { reg++; await segna(sid, r.id, "registrata"); } else { altre++; saltate.add(r.id); }
        }
      }
      if (fermo()) return; ultimo[sid] = Date.now(); renderCoda();
      const ora = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
      testo = nuove.length ? `Controllo delle ${ora}: ${n2(reg, "fattura registrata", "fatture registrate")}, ${n2(coda, "da confermare", "da confermare")} qui sotto${altre ? `, ${n2(altre, "non registrata", "non registrate")} perché già presenti o da inserire a mano (vedi le attività)` : ""}.` : `Controllo delle ${ora}: nessuna fattura nuova.`;
      if (nuove.length) log("Registrazione automatica", testo, coda ? "work" : "ok");
    } catch (e) { ultimo[sid] = Date.now(); testo = e && e.login ? "Per il controllo automatico accedi a e-Fattura." : `Controllo non riuscito: ${(e && e.message) || "riprova"}`; }
    finally { inCorso = false; blocca(false); disegna(); }
  }

  /* una fattura presa da e-Fattura che l'operatore scarta o registra a mano non viene riproposta */
  const COMANDI = "#btn-scarta-tutte,#bq-scarta,[data-act=scarta],[data-act=reg],#bq-registra,#btn-conferma-tutte,#btn-reg-tutte,#fe-registra";
  const sospese = new Map();
  document.addEventListener("click", e => {
    if (inCorso || !e.target.closest || !e.target.closest(COMANDI)) return;
    const sc = !!e.target.closest("#btn-scarta-tutte,#bq-scarta,[data-act=scarta]"), sid = (sogg() || {}).id;
    for (const p of S.coda) if (p.efId && p.efSogg === sid) sospese.set(p, sc ? "scartata" : "registrata");
    let giri = 0; const t = setInterval(() => {
      if ((sogg() || {}).id !== sid || ++giri > 60) { clearInterval(t); sospese.clear(); return; }
      for (const [p, esito] of [...sospese]) if (!S.coda.includes(p)) { sospese.delete(p); if (!S.coda.some(q => q.efId === p.efId)) Promise.resolve(segna(sid, p.efId, esito)).catch(() => {}); }
    }, 500);
  }, true);

  /* ---------- comandi nella scheda di acquisizione ---------- */
  const css = document.createElement("style");
  css.textContent = `#af-box{margin-top:12px;padding:12px 14px;border:1px solid var(--line);border-radius:var(--r-sm,8px);background:var(--surface-2,transparent);display:grid;gap:10px}
#af-box .af-si{display:flex;gap:10px;align-items:center;font-weight:600;min-height:32px}#af-box .af-si input{width:20px;height:20px;flex:none;margin:0}
#af-box .af-o{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:end}#af-box label.af-l{display:grid;gap:4px;font-size:12.5px;color:var(--muted);flex:1 1 170px;min-width:0}
#af-box .af-l input,#af-box .af-l select{font:14px var(--f-body,inherit);padding:8px 10px;border:1px solid var(--line-strong,#ccc);border-radius:var(--r-sm,8px);background:var(--surface);color:var(--ink);width:100%}#af-box p{margin:0;font-size:13px;color:var(--muted)}#af-box [hidden]{display:none}`;
  document.head.appendChild(css);
  const bar = document.querySelector(".pef-bar"); if (!bar) return;
  const box = document.createElement("div"); box.id = "af-box";
  box.innerHTML = `<label class="af-si"><input type="checkbox" id="af-si"><span>Registra da sola le fatture di e-Fattura</span></label>
<div class="af-o" id="af-opz" hidden><label class="af-l">Fatture datate dal<input type="date" id="af-dal"></label>${FORF ? "" : `<label class="af-l">Fornitori<select id="af-liv"><option value="conosciuti">Solo con conto già usato</option><option value="chiare">Anche nuovi, se la descrizione è chiara</option></select></label>`}<button class="btn" type="button" id="af-ora">Controlla ora</button></div><p id="af-msg" role="status"></p>`;
  bar.insertAdjacentElement("afterend", box);
  const $a = id => box.querySelector("#" + id);
  function disegna() {
    const s = sogg(), c = conf(s); $a("af-si").checked = c.attiva; $a("af-si").disabled = !s || inCorso; $a("af-opz").hidden = !c.attiva;
    if (document.activeElement !== $a("af-dal")) $a("af-dal").value = c.dal || primoMese(); if ($a("af-liv")) $a("af-liv").value = c.livello; $a("af-ora").disabled = inCorso;
    $a("af-msg").textContent = !s ? "" : c.attiva ? testo || "Controllo ogni 15 minuti finché questa contabilità è aperta." : "Quando è attiva, le fatture senza dubbi vanno in prima nota e le altre restano da confermare.";
  }
  async function salva(patch) {
    const s = sogg(); if (!s) return; const n = Object.assign(conf(s), patch);
    try { if (FORF) { await store.putCliente(Object.assign({}, s, { autoFatture: n })); s.autoFatture = n; } else await salvaAzienda({ autoFatture: n }); testo = ""; } catch (e) { testo = "Impostazione non salvata: riprova."; }
    disegna();
  }
  $a("af-si").onchange = async e => { await salva({ attiva: e.target.checked, dal: conf(sogg()).dal || primoMese() }); if (conf(sogg()).attiva) controlla(true); };
  $a("af-dal").onchange = async e => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) await salva({ dal: e.target.value }); };
  if ($a("af-liv")) $a("af-liv").onchange = e => salva({ livello: e.target.value });
  $a("af-ora").onclick = () => controlla(true);

  /* all'apertura di un'azienda si aspetta che le registrazioni siano caricate, poi si ricontrolla ogni 15 minuti */
  let vista = "", da = 0;
  setInterval(() => {
    const s = sogg(), k = s && S.mode !== "attesa" ? `${s.id}|${S.anno}` : ""; if (k !== vista) { vista = k; saltate.clear(); da = Date.now(); testo = ""; ultimo = {}; disegna(); return; }
    if (!k || inCorso || document.hidden || Date.now() - da < 5000 || !conf(s).attiva || Date.now() - (ultimo[s.id] || 0) < OGNI) return;
    const a = document.activeElement; if (S.coda.some(p => p.open) || document.querySelector("dialog[open]") || (a && a.matches("input:not([type=checkbox]),select,textarea"))) return;   // non si interrompe chi sta scrivendo
    ultimo[s.id] = Date.now(); controlla(false);
  }, 1000);
  disegna(); window.autoFatture = { controlla, dubbio, conf };
})();
