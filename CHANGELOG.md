# Changelog — Calcolatore Convenienza Buonuscita & NASpI

Tutte le modifiche rilevanti dell'applicazione sono documentate in questo file.

## [1.2.0] — 12/12/2026

### Modificato
- **Rimozione del riquadro con freccia verso il basso**: eliminato completamente il box/pulsante aggiuntivo con l'icona freccia verso il basso introdotto nella versione precedente.
- **Badge centrale viola/rosa "CAMBIO PROSPETTIVA" interattivo e separazione in due viste**:
  - Trasformato il badge a pillola viola/rosa **"CAMBIO PROSPETTIVA"** in un vero pulsante `<button>` cliccabile, mantenendone intatto lo stile grafico con `cursor: pointer` e feedback visivo al passaggio del mouse e al click.
  - **Vista 1 (Lato Lavoratore)**: mostra solo la parte superiore fino al pulsante **"CAMBIO PROSPETTIVA"** incluso, mantenendo nascosto di default l'intero blocco scuro **"LATO AZIENDA"** e la parte sottostante.
  - **Vista 2 (Lato Azienda)**: al click su **"CAMBIO PROSPETTIVA"**, nasconde la Vista 1, apre la vista dedicata **"LATO AZIENDA"** (lasciandone invariati colori, font, testi e struttura) e scorre automaticamente in cima alla pagina (`window.scrollTo(0, 0)`). Aggiunto il pulsante discreto `← Torna al calcolo lavoratore` (e la possibilità di ricliccare su **"CAMBIO PROSPETTIVA"**) per rientrare alla Vista 1.

### Corretto
- **Fix definitivo occultamento pulsante "Installa App" nell'header**: forzato `display: none !important` su `#installBtn` di default e in tutti i casi di PWA già installata (`display-mode: standalone`, `minimal-ui`, `fullscreen`, `window.navigator.standalone === true`, `document.referrer.includes('android-app://')`, flag `localStorage` `pwa_installed === 'true'` impostato su `appinstalled` o accettazione prompt), rendendolo visibile solo quando il browser emette `beforeinstallprompt` (o su iOS Safari non ancora installato).
- **Cache Service Worker**: aggiornato `CACHE_NAME` a `buonuscita-pwa-v4`.

## [1.1.0] — 12 Dicembre 2026

### Aggiunto
- **Pulsante interattivo "Cambio prospettiva"**: aggiunto a fine pagina nella vista principale (sotto la sezione di inserimento dati e risultati) un vero pulsante `<button>` coerente con lo stile dell'app che, al click, attiva la navigazione/transizione fluida verso la sezione successiva (**"LATO AZIENDA"**), validando e guidando l'utente se mancano ancora campi obbligatori.

### Corretto
- **Occultamento automatico del pulsante "Installa App" post-installazione**: il pulsante viene ora nascosto completamente (`display: none`, senza occupare spazio nell'interfaccia) quando l'app è in esecuzione in modalità PWA installata (`display-mode: standalone`, `fullscreen`, `minimal-ui` o `window.navigator.standalone === true`), alla ricezione dell'evento `appinstalled` o al cambio dinamico della modalità di visualizzazione.
- **Cache Service Worker**: aggiornato `CACHE_NAME` a `buonuscita-pwa-v3` per distribuire immediatamente gli aggiornamenti anche sulle PWA installate.
