#!/usr/bin/env python3
"""Costruisce i moduli dello Studio (moduli/studio/*.html) dai sorgenti in sorgenti/studio.

Ogni sorgente è il corpo della pagina: intestazione con <!--@app id--> e <!--@titolo ...-->,
facoltativo <!--@dati nome1,nome2--> (file sorgenti/studio/dati/<nome>.js), poi il markup e,
dopo il segnaposto <!--@script-->, lo script del modulo. Il costruttore aggiunge il ponte con il
portale, lo stile comune, la libreria comune (window.SL) e il modulo di stampa del portale.

Uso: python3 strumenti/costruisci_studio.py
"""
import pathlib, re, sys

RADICE = pathlib.Path(__file__).resolve().parent.parent
SRC = RADICE / 'sorgenti' / 'studio'
OUT = RADICE / 'moduli' / 'studio'

PONTE = ('<script>/* Portale Sandalia – ponte con il portale: archivio condiviso, download e agente passano dalla pagina principale */\n'
         '(function(){var P=null;try{if(window.parent&&window.parent!==window&&window.parent.PORTALE)P=window.parent}catch(e){}window.PORTALE_HOST=P;if(!P)return;'
         'try{if(P.claude&&P.claude.use){window.claude={use:function(n){return P.suiteUse(n,"%s")}}}}catch(e){}'
         'document.addEventListener("keydown",function(e){if(e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-9]$/.test(e.key)){e.preventDefault();try{P.SUITE.openByIndex(+e.key-1)}catch(_){}}});})();</script>')
GUARDIA = ('<script>/* le sezioni si aprono sempre nella stessa pagina */(function(){document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a)return;'
           'var h=a.getAttribute("href")||"";if(a.hasAttribute("download")||/^(blob:|data:|https?:)/i.test(h))return;if(h===""||h.charAt(0)==="#"||/^javascript:/i.test(h))e.preventDefault();},true);'
           'document.addEventListener("submit",function(e){e.preventDefault();},true);})();</script>')
CFG_STAMPA = ('<script>window.STAMPA_CFG={nessunPulsante:true,app:function(){return document.title},anno:function(){return window.SL_ANNO?String(window.SL_ANNO()):""},'
              'soggetto:function(){return window.SL_SOGGETTO?window.SL_SOGGETTO():""},'
              'sezione:function(){var b=document.querySelector(".tabs [aria-selected=true]");return b?b.childNodes[0].textContent.trim():document.title},'
              'pannello:function(){return document.querySelector("[data-pane]:not([hidden])")||document.querySelector("main")},'
              'salta:".no-print, .tools, .dlg, .tabs",liste:""};</script>')


def blocco_stampa():
    s = (RADICE / 'index.html').read_text(encoding='utf-8')
    a = s.find('<script>\n/* ======================= STAMPA E PDF DELLA SEZIONE APERTA')
    b = s.find('</script>', a)
    if a < 0 or b < 0:
        sys.exit('blocco di stampa non trovato in index.html')
    return s[a:b + len('</script>')]


def costruisci(src, comune_css, comune_js, stampa):
    t = src.read_text(encoding='utf-8')
    app = re.search(r'<!--@app (\w+)-->', t).group(1)
    titolo = re.search(r'<!--@titolo (.+?)-->', t).group(1).strip()
    dati = re.search(r'<!--@dati ([\w,\-]+)-->', t)
    corpo, _, script = t.partition('<!--@script-->')
    if not script.strip():
        sys.exit(f'{src.name}: manca <!--@script-->')
    dati_js = ''
    if dati:
        for n in dati.group(1).split(','):
            dati_js += '<script>' + (SRC / 'dati' / f'{n}.js').read_text(encoding='utf-8') + '</script>\n'
    corpo = re.sub(r'<!--@\w+ [^>]*-->\n?', '', corpo)
    html = (f'<!doctype html><html lang="it" data-app="{app}"><head>\n{PONTE % app}\n'
            '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
            f'<title>{titolo}</title>\n'
            '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
            '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=IBM+Plex+Mono:wght@400;500;600&display=swap">\n'
            f'<style>\n{comune_css}\n</style>\n</head><body>\n{corpo.strip()}\n{GUARDIA}\n{CFG_STAMPA}\n{dati_js}'
            f'<script>\n{comune_js}\n</script>\n{script.strip()}\n{stampa}\n</body></html>\n')
    return app, html


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    css = (SRC / 'comune.css').read_text(encoding='utf-8')
    js = (SRC / 'comune.js').read_text(encoding='utf-8')
    stampa = blocco_stampa()
    for src in sorted(SRC.glob('*.html')):
        app, html = costruisci(src, css, js, stampa)
        dest = OUT / src.name
        dest.write_text(html, encoding='utf-8')
        print(f'{dest.relative_to(RADICE)}  [{app}]  {len(html.encode()) // 1024} KB')


if __name__ == '__main__':
    main()
