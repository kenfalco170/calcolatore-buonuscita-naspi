# Changelog — Calcolatore Convenienza Buonuscita & NASpI

Tutte le modifiche rilevanti dell'applicazione sono documentate in questo file.

## [1.1.0] — 12 Dicembre 2026

### Aggiunto
- **Pulsante interattivo "Cambio prospettiva"**: aggiunto a fine pagina nella vista principale (sotto la sezione di inserimento dati e risultati) un vero pulsante `<button>` coerente con lo stile dell'app che, al click, attiva la navigazione/transizione fluida verso la sezione successiva (**"LATO AZIENDA"**), validando e guidando l'utente se mancano ancora campi obbligatori.

### Corretto
- **Occultamento automatico del pulsante "Installa App" post-installazione**: il pulsante viene ora nascosto completamente (`display: none`, senza occupare spazio nell'interfaccia) quando l'app è in esecuzione in modalità PWA installata (`display-mode: standalone`, `fullscreen`, `minimal-ui` o `window.navigator.standalone === true`), alla ricezione dell'evento `appinstalled` o al cambio dinamico della modalità di visualizzazione.
- **Cache Service Worker**: aggiornato `CACHE_NAME` a `buonuscita-pwa-v3` per distribuire immediatamente gli aggiornamenti anche sulle PWA installate.
