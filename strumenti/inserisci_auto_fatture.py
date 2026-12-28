"""Inserisce sorgenti/auto-fatture.js nelle tre contabilità, dopo il ponte con e-Fattura. Si può ripetere: sostituisce la versione già presente."""
import re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
js = (R / "sorgenti/auto-fatture.js").read_text(encoding="utf-8").rstrip()
assert "</script" not in js
VECCHIO, NUOVO = "window.ponteEfattura = { apri };", "window.ponteEfattura = { apri, conf, sessione, rest, tutte, ST_E_OK, ST_R_OK };"
for n in ("ordinaria", "semplificata", "forfettaria"):
    f = R / f"moduli/{n}.html"
    with open(f, encoding="utf-8", newline="") as h: t = h.read()
    t = t.replace(VECCHIO, NUOVO)
    assert t.count(NUOVO) == 1, n
    t = re.sub(r"<script>/\*AUTO-FATTURE\*/.*?</script>\n", "", t, flags=re.S)
    i = t.rindex("</body>")
    t = t[:i] + "<script>" + js + "</script>\n" + t[i:]
    with open(f, "w", encoding="utf-8", newline="") as h: h.write(t)
    print(n, "aggiornata")
