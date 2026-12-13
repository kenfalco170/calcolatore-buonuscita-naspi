# Changelog — Calcolatore Convenienza Buonuscita & NASpI

Tutte le modifiche rilevanti dell'applicazione sono documentate in questo file.

## [v0.9.2 Beta] — 13/12/2026

### Modificato
- **Indirizzo email di contatto**: aggiornato in `info@calcolobuonuscita.it` nel riquadro **Contatti e Suggerimenti** (link `mailto:` e pulsante **Copia email**).
- **Cache Service Worker**: aggiornato `CACHE_NAME` a `buonuscita-pwa-v11`.

## [v0.9.1 Beta] — 13/12/2026

### Modificato
- **Sfondo continuo azzurro/blu sfumato**: esteso il gradiente azzurro/blu del banner superiore a tutta la pagina principale e alla pagina Opzioni (lasciando inalterato lo sfondo viola/lilla della vista "LATO AZIENDA" e tutti i riquadri interni), con contrasto del footer ottimizzato sullo sfondo scuro.
- **Riordino riquadri nella pagina Opzioni**: spostato il riquadro **Changelog** in ultima posizione in fondo alla pagina, dopo **Contatti e Suggerimenti** e **Supporta il progetto (Donazioni)**.
- **Cache Service Worker**: aggiornato `CACHE_NAME` a `buonuscita-pwa-v9`.

## [v0.9.0 Beta] — 13/12/2026

### Modificato
- **Pagina "Opzioni" dedicata a schermo intero**: convertito il precedente popup modale in una vista dedicata (`#optionsView`) con pulsante `← Torna al calcolatore` in alto e rientro automatico sulla vista precedente (Lato Lavoratore o Lato Azienda) senza perdere i dati inseriti nei campi di calcolo.
- **Organizzazione in tre riquadri distinti**:
  - **Changelog**: riquadro dedicato con cronologia ordinata delle versioni (dalla più recente alla meno recente).
  - **Contatti e Suggerimenti**: riquadro per segnalazioni e feedback con email cliccabile `info@calcolopensione.it` (`mailto:`) e pulsante **Copia email**.
  - **Supporta il progetto**: riquadro posizionato in basso con i pulsanti affiancati `☕ Pagami un caffè` (`paypal.me/urpagech/1EUR`) e `❤️ Dona quello che vuoi` (`paypal.me/urpagech`).
- **Cache Service Worker**: aggiornato `CACHE_NAME` a `buonuscita-pwa-v8`.

## [v0.8.1 Beta] — 12/12/2026

### Aggiunto
- **Copyright nel footer con anno dinamico**: aggiornato il footer su due righe centrate con `© <anno corrente> CalcoloBuonuscita.it • Versione 0.8.1 Beta` (aggiornato automaticamente tramite JavaScript) e la nota sul carattere simulativo dei calcoli.
- **Tag di monitoraggio Google (`GTM-NJCC78FT`)**: integrato lo snippet Google subito dopo l'apertura del tag `<head>` in `index.html`.
- **Cache Service Worker**: aggiornato `CACHE_NAME` a `buonuscita-pwa-v7`.

## [v0.8.0 Beta] — 12/12/2026

### Aggiunto
- **Etichettatura versione `0.8.0 Beta` e nota simulativa**: aggiunta la nota informativa sul carattere puramente simulativo e indicativo dei calcoli sia nel footer (visibile in entrambe le viste) sia all'interno del pannello **Opzioni**.
- **Pulsante "Opzioni" nell'header e pannello modale con sezione "Changelog"**: aggiunto il pulsante cliccabile **Opzioni** con icona ingranaggio nell'header di entrambe le viste (Vista Lavoratore e Vista Azienda), che apre una finestra modale coerente con il design dell'app contenente la nota Beta e la cronologia ordinata degli aggiornamenti (**Changelog**).

### Modificato
- **Ingrandimento del pulsante "CAMBIO PROSPETTIVA"**: aumentati padding, dimensione del testo e ombra morbida viola/rosa del pulsante centrale **CAMBIO PROSPETTIVA** (sia in Vista Lavoratore sia in Vista Azienda) per migliorarne visibilità e usabilità su desktop e smartphone.
- **Cache Service Worker**: aggiornato `CACHE_NAME` a `buonuscita-pwa-v5`.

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
