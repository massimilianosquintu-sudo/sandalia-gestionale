# Sandalia Gestionale

Portale dello Studio Sandalia (contabilità, bilancio XBRL, dichiarazioni, F24) nella versione web.
I dati non sono in questo repository: si trovano nel progetto Supabase dello Studio e sono accessibili
solo agli utenti iscritti tra i membri. Il sito non contiene chiavi: indirizzo del progetto e accesso
si inseriscono dal portale e restano nel browser di ciascun dispositivo.

## Moduli dello Studio

Scadenziario, Protocollo, Deleghe e invii, Controlli AdE, Verifiche e ATECO, Libro giornale, Magazzino,
Deposito CCIAA, CU e 770, Crediti e perdite: i sorgenti sono in `sorgenti/studio/` (una pagina per modulo più
`comune.css`, `comune.js` e i dati in `dati/`). Le pagine in `moduli/studio/` si rigenerano con

    python3 strumenti/costruisci_studio.py

I dati dei moduli stanno nelle raccolte `<modulo>_<raccolta>` dell'archivio condiviso oppure, in locale,
nell'archivio IndexedDB `sandalia-studio` del browser; l'esportazione dell'archivio del Portale li comprende.
I dati ATECO 2025 (sezioni, divisioni, gruppi, classi con note, indice delle voci) vengono dalla classificazione ISTAT.

## Registrazione automatica da e-Fattura

Nelle tre contabilità, sotto «Importa da e-Fattura», si attiva azienda per azienda la registrazione automatica: ogni 15 minuti, finché
la contabilità è aperta, le fatture nuove di e-Fattura senza dubbi vanno in prima nota e le altre restano da confermare con il motivo.
Il sorgente è `sorgenti/auto-fatture.js`; si inserisce nei moduli con

    python3 strumenti/inserisci_auto_fatture.py

Le fatture già registrate o scartate sono annotate nella raccolta `<modulo>_autofatture` dell'archivio e non vengono riproposte.

## Revisione legale

`moduli/revisione.html` è il fascicolo del revisore (incarico, indipendenza, bilancio, materialità, rischi, programma di lavoro, campioni,
conferme, verifiche periodiche, continuità, errori, relazione). È una pagina unica senza costruzione: si modifica direttamente. I fascicoli
stanno nella raccolta `rev_fascicoli` dell'archivio condiviso o, in locale, nell'archivio IndexedDB `sandalia-studio`, e sono compresi
nell'esportazione dell'archivio.

## Business plan

`moduli/business-plan.html` redige il business plan di ogni attività (ricavi, costi, personale, investimenti, fonti, fisco, prospetti,
indici, scenari, documento in PDF, Word ed Excel). È una pagina unica senza costruzione: si modifica direttamente. I piani stanno nella
raccolta `bp_piani` dell'archivio condiviso o, in locale, nell'archivio IndexedDB `sandalia-studio`, e sono compresi nell'esportazione
dell'archivio. Per le imprese già operative la situazione iniziale si preleva dalla Contabilità Ordinaria con `PORTALE.giornale`, che
restituisce anche le voci CEE dei conti (`vd`, `va`). Per creare i file scarica le librerie da cdn.jsdelivr.net: serve la connessione.
