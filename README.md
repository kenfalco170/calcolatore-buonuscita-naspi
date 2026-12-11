# Calcolatore Convenienza Buonuscita & NASpI

Web app statica e **PWA (Progressive Web App)** installabile su **PC, Android e iOS**, **100% lato client** (solo HTML, CSS e JavaScript puro) per valutare la convenienza di una proposta di buonuscita / incentivo all'esodo rispetto alla permanenza in azienda, con calcolo della NASpI, della soglia minima di pareggio e del risparmio per il datore di lavoro fino alla pensione (di vecchiaia o anticipata ordinaria).

- **100% Anonimo**: nessun backend, nessun database, nessun cookie o tracciamento. Tutti i calcoli avvengono nel browser dell'utente.
- **Installabile e Offline (PWA)**: include `manifest.webmanifest`, Service Worker (`sw.js`) e icone PNG/SVG per PC (Chrome/Edge), Android e iPhone/iPad (Safari → Condividi → Aggiungi alla schermata Home).

## File da pubblicare su GitHub Pages

Carica nella root del repository:
- `index.html`
- `style.css`
- `app.js`
- `manifest.webmanifest`
- `sw.js`
- la cartella `icons/` (`icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`)
- `README.md`

## Avvio locale

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```
e apri `http://localhost:8080/`.
