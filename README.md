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
