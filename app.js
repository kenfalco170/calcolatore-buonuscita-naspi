/* =========================================================================
   Calcolatore Convenienza Buonuscita & NASpI
   100% client-side: nessun dato viene salvato (niente cookie / localStorage)
   né inviato a server esterni. Tutto vive solo nella memoria della pagina.
   ========================================================================= */
(function () {
  "use strict";

  /* ---------------------- PARAMETRI NORMATIVI (stime) ---------------------- */
  const P = {
    // NASpI
    NASPI_SOGLIA: 1456,        // soglia retribuzione di riferimento (€/mese)
    NASPI_TETTO: 1584,         // importo massimo mensile lordo (€/mese)
    NASPI_DECALAGE: 0.03,      // riduzione mensile 3%
    NASPI_MESE_DECAL_U55: 6,   // décalage dal 6° mese (under 55)
    NASPI_MESE_DECAL_O55: 8,   // décalage dall'8° mese (55+)
    NASPI_MAX_MESI: 24,
    NASPI_MIN_SETTIMANE: 13,
    NASPI_IRPEF: 0.23,         // ritenuta media stimata sulla NASpI
    SETT_PER_MESE: 52 / 12,    // ≈ 4,33

    // Lavoro dipendente
    INPS_DIP: 0.0919,          // contributi a carico lavoratore
    INPS_EXTRA: 0.01,          // +1% oltre la prima fascia pensionabile
    INPS_SOGLIA_EXTRA: 55448,
    ADDIZIONALI: 0.023,        // addizionale regionale + comunale media stimata

    // IRPEF (scaglioni vigenti)
    SCAGLIONI: [
      { fino: 28000, aliquota: 0.23 },
      { fino: 50000, aliquota: 0.35 },
      { fino: Infinity, aliquota: 0.43 }
    ],
    ALIQ_SEP_MIN: 0.23,

    // Costi azienda
    AZ_CONTRIB: 0.30,          // contributi INPS + INAIL a carico datore (media)
    TFR_DIVISORE: 13.5,        // quota annua TFR = RAL / 13,5
    TICKET_PCT: 0.41,          // ticket licenziamento: 41% massimale NASpI per anno (max 3)
    TICKET_MAX_ANNI: 3,
    ETA_PENSIONE_DEFAULT: 67,

    // Pensione anticipata ordinaria (42a 10m uomini, 41a 10m donne, +3m finestra)
    PENS_ANT_UOMO: 42 + 10 / 12,
    PENS_ANT_DONNA: 41 + 10 / 12,
    PENS_ANT_FINESTRA: 3 / 12
  };

  /* ------------------------------- UTILITY -------------------------------- */
  const $ = (id) => document.getElementById(id);
  const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0, useGrouping: "always" });
  const eur2 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
  const pct = (v, d = 1) => (v * 100).toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";
  const num = (v, d = 1) => v.toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /** Formatta un numero di anni (es. 1.25) in "1 anno e 3 mesi" / "2 anni". */
  function fmtAnniMesi(anniFloat) {
    const totMesi = Math.max(0, Math.round(anniFloat * 12));
    const a = Math.floor(totMesi / 12);
    const m = totMesi % 12;
    const aStr = a === 1 ? "1 anno" : `${a} anni`;
    const mStr = m === 1 ? "1 mese" : `${m} mesi`;
    if (a > 0 && m > 0) return `${aStr} e ${mStr}`;
    if (a > 0) return aStr;
    return mStr;
  }

  /* ------------------------------ CALCOLI --------------------------------- */
  function irpefLorda(imponibile) {
    let tax = 0, prev = 0;
    for (const s of P.SCAGLIONI) {
      if (imponibile <= prev) break;
      tax += (Math.min(imponibile, s.fino) - prev) * s.aliquota;
      prev = s.fino;
    }
    return tax;
  }

  function detrazioneLavoroDipendente(r) {
    let d;
    if (r <= 15000) d = 1955;
    else if (r <= 28000) d = 1910 + 1190 * (28000 - r) / 13000;
    else if (r <= 50000) d = 1910 * (50000 - r) / 22000;
    else d = 0;
    if (r > 25000 && r <= 35000) d += 65;
    return d;
  }

  /** Confronta Pensione di Vecchiaia e Pensione Anticipata Ordinaria e restituisce la prima raggiunta. */
  function calcolaPensione(d) {
    const anniVecchiaia = Math.max(0, d.etaPensione - d.eta);
    const reqAnt = d.sesso === "D" ? P.PENS_ANT_DONNA : P.PENS_ANT_UOMO;
    const reqLabel = d.sesso === "D" ? "41 anni e 10 mesi" : "42 anni e 10 mesi";
    const mancantiRequisito = Math.max(0, reqAnt - d.contributi);
    const anniAnticipata = mancantiRequisito > 0 ? mancantiRequisito + P.PENS_ANT_FINESTRA : 0;

    const usaAnticipata = anniAnticipata < anniVecchiaia;
    const anniEffettivi = usaAnticipata ? anniAnticipata : anniVecchiaia;
    const etaUscita = d.eta + anniEffettivi;
    const tipoPensione = usaAnticipata ? "pensione anticipata ordinaria" : "pensione di vecchiaia";

    return {
      anniVecchiaia, anniAnticipata, mancantiRequisito, usaAnticipata,
      anniEffettivi, etaUscita, tipoPensione, reqAnt, reqLabel
    };
  }

  /** Stima del netto annuo restando in azienda. */
  function nettoAnnuo(ral) {
    const contributi = ral * P.INPS_DIP + Math.max(0, ral - P.INPS_SOGLIA_EXTRA) * P.INPS_EXTRA;
    const imponibile = Math.max(0, ral - contributi);
    const lorda = irpefLorda(imponibile);
    const detr = detrazioneLavoroDipendente(imponibile);

    // Taglio del cuneo fiscale (L. 207/2024): bonus esente fino a 20k, ulteriore detrazione 20k–40k
    let bonusCuneo = 0, ulterioreDetr = 0;
    if (imponibile <= 8500) bonusCuneo = imponibile * 0.071;
    else if (imponibile <= 15000) bonusCuneo = imponibile * 0.053;
    else if (imponibile <= 20000) bonusCuneo = imponibile * 0.048;
    else if (imponibile <= 32000) ulterioreDetr = 1000;
    else if (imponibile <= 40000) ulterioreDetr = 1000 * (40000 - imponibile) / 8000;

    const irpefNetta = Math.max(0, lorda - detr - ulterioreDetr);
    // Trattamento integrativo (ex bonus 100 €) per redditi fino a 15k con imposta capiente
    const trattIntegrativo = imponibile <= 15000 && lorda > detr ? 1200 : 0;
    const addizionali = imponibile * P.ADDIZIONALI;
    const netto = ral - contributi - irpefNetta - addizionali + bonusCuneo + trattIntegrativo;
    return { netto, contributi, imponibile, irpefNetta, addizionali, bonusCuneo, trattIntegrativo };
  }

  /** Aliquota media IRPEF (senza detrazioni) usata come stima della tassazione separata. */
  function aliquotaSeparata(ral) {
    const imp = ral * (1 - P.INPS_DIP);
    if (imp <= 0) return P.ALIQ_SEP_MIN;
    return Math.max(P.ALIQ_SEP_MIN, irpefLorda(imp) / imp);
  }

  function naspi(ral, settimane, eta, orizzonte) {
    const retrMedia = ral / 12;
    let base = retrMedia <= P.NASPI_SOGLIA
      ? retrMedia * 0.75
      : P.NASPI_SOGLIA * 0.75 + (retrMedia - P.NASPI_SOGLIA) * 0.25;
    base = Math.min(base, P.NASPI_TETTO);

    const eligible = settimane >= P.NASPI_MIN_SETTIMANE;
    const durata = eligible ? Math.min(P.NASPI_MAX_MESI, (settimane / 2) / P.SETT_PER_MESE) : 0;
    const meseDecal = eta >= 55 ? P.NASPI_MESE_DECAL_O55 : P.NASPI_MESE_DECAL_U55;
    const mesiNelPeriodo = Math.min(durata, orizzonte);

    const mesi = [];
    let lordoTot = 0, lordoTotDurata = 0;
    for (let m = 1; m <= orizzonte; m++) {
      const frazione = clamp(durata - (m - 1), 0, 1);
      const fattore = m >= meseDecal ? Math.pow(1 - P.NASPI_DECALAGE, m - meseDecal + 1) : 1;
      const lordo = base * fattore * frazione;
      mesi.push({ m, lordo, netto: lordo * (1 - P.NASPI_IRPEF), decal: m >= meseDecal && frazione > 0 });
      lordoTot += lordo;
    }
    for (let m = 1; m <= Math.ceil(durata); m++) {
      const frazione = clamp(durata - (m - 1), 0, 1);
      const fattore = m >= meseDecal ? Math.pow(1 - P.NASPI_DECALAGE, m - meseDecal + 1) : 1;
      lordoTotDurata += base * fattore * frazione;
    }
    return {
      eligible, retrMedia, base, durata, meseDecal, mesiNelPeriodo, mesi,
      lordoTot, nettoTot: lordoTot * (1 - P.NASPI_IRPEF),
      nettoTotDurata: lordoTotDurata * (1 - P.NASPI_IRPEF)
    };
  }

  function calcola(d) {
    const ral = d.stipendio * d.mensilita;
    const stay = nettoAnnuo(ral);
    const stayPeriodo = stay.netto * d.orizzonte / 12;

    const aliq = aliquotaSeparata(ral);
    const n = naspi(ral, d.settimane, d.eta, d.orizzonte);

    const gapNetto = Math.max(0, stayPeriodo - n.nettoTot);
    const soglia = gapNetto / (1 - aliq);

    // Senza proposta: si usa la soglia minima come buonuscita di riferimento
    const hasOffer = d.hasOffer;
    const bonusLordo = hasOffer ? d.buonuscita : soglia;
    const bonusTax = bonusLordo * aliq;
    const bonusNetto = bonusLordo - bonusTax;
    const leavePeriodo = bonusNetto + n.nettoTot;
    const ratio = soglia > 0 ? bonusLordo / soglia : (bonusLordo > 0 ? Infinity : 1);

    let verdetto;
    if (!hasOffer) verdetto = "blue";
    else if (ratio < 0.95) verdetto = "red";
    else if (ratio <= 1.10) verdetto = "yellow";
    else verdetto = "green";

    const pens = calcolaPensione(d);
    const az = costiAzienda(d, ral, bonusLordo, aliq, soglia, pens);

    return { ral, stay, stayPeriodo, aliq, bonusLordo, bonusTax, bonusNetto, n, leavePeriodo, soglia, ratio, verdetto, hasOffer, pens, az, delta: leavePeriodo - stayPeriodo };
  }

  /** Prospettiva datore di lavoro: resta fino alla pensione vs incentivo all'esodo (TFR pregresso evidenziato ma non quantificato). */
  function costiAzienda(d, ral, bonusLordo, aliqBonus, soglia, pens) {
    const anni = pens.anniEffettivi;
    const stip = d.stipendio * 12 * anni;
    const tred = d.stipendio * anni;
    const quatt = d.mensilita === 14 ? d.stipendio * anni : 0;
    const contr = ral * anni * P.AZ_CONTRIB;
    const quotaTfr = ral / P.TFR_DIVISORE;
    const tfrInc = quotaTfr * anni;
    const tot1 = stip + tred + quatt + contr + tfrInc;

    const anniTicket = Math.min(P.TICKET_MAX_ANNI, d.anzianita);
    const ticket = P.TICKET_PCT * P.NASPI_TETTO * anniTicket;
    const tot2 = bonusLordo + ticket;

    const risparmio = tot1 - tot2;
    const negoMax = Math.max(0, tot1 - ticket);
    return {
      anni, stip, tred, quatt, contr, tfrInc, tot1,
      bonusLordo, bonusTax: bonusLordo * aliqBonus, bonusNet: bonusLordo * (1 - aliqBonus), aliqBonus,
      anniTicket, ticket, tot2,
      risparmio, negoMin: soglia, negoMax
    };
  }

  /* ------------------------------ INPUT / UI ------------------------------ */
  const form = $("calcForm");
  const fields = {
    stipendio: $("stipendio"),
    eta: $("eta"),
    anzianita: $("anzianita"),
    settimane: $("settimane"),
    buonuscita: $("buonuscita"),
    contributi: $("contributi"),
    contributiMesi: $("contributiMesi"),
    etaPensione: $("etaPensione")
  };
  let weeksTouched = false;
  let contribTouched = false;
  let submittedOnce = false;

  /** Legge anni + mesi di contributi; se nel campo anni viene scritto p.es. "40,10" o "40.10" con mesi=0, interpreta ".10" come 10 mesi. */
  function parseContributi() {
    const rawA = fields.contributi.value.trim().replace(",", ".");
    const rawM = fields.contributiMesi ? fields.contributiMesi.value.trim() : "";
    if (rawA === "") return { tot: NaN, anni: NaN, mesi: 0 };
    const numA = Number(rawA);
    const numM = rawM === "" ? 0 : Number(rawM);
    if (Number.isNaN(numA) || Number.isNaN(numM)) return { tot: NaN, anni: NaN, mesi: NaN };

    let anni = Math.trunc(numA);
    let mesi = numM;
    if (rawA.includes(".") && numM === 0) {
      const decStr = rawA.split(".")[1] || "";
      const decInt = parseInt(decStr, 10);
      // Se scrive ".10" o ".11" o ".01".."09", o 1..9 come mesi (diverso da .5 = 6 mesi solo se non c'è zero iniziale)
      if (decStr.length === 2 && decInt >= 1 && decInt <= 11) {
        mesi = decInt;
      } else if (decStr === "5") {
        mesi = 6;
      } else if (decInt >= 1 && decInt <= 11) {
        mesi = decInt;
      } else {
        mesi = Math.round((numA - anni) * 12);
      }
    }
    return { tot: anni + mesi / 12, anni, mesi };
  }

  function readInputs() {
    const v = (el) => (el.value.trim() === "" ? NaN : Number(el.value));
    const bonus = v(fields.buonuscita);
    const etaP = v(fields.etaPensione);
    const c = parseContributi();
    return {
      stipendio: v(fields.stipendio),
      mensilita: Number(form.querySelector('input[name="mensilita"]:checked').value),
      eta: v(fields.eta),
      anzianita: v(fields.anzianita),
      settimane: v(fields.settimane),
      buonuscita: bonus,
      hasOffer: !Number.isNaN(bonus),
      sesso: form.querySelector('input[name="sesso"]:checked').value,
      contributi: c.tot,
      contributiMesi: c.mesi,
      etaPensione: Number.isNaN(etaP) ? P.ETA_PENSIONE_DEFAULT : etaP,
      orizzonte: Number(form.querySelector('input[name="orizzonte"]:checked').value)
    };
  }

  function validate(d) {
    const errs = [];
    const bad = new Set();
    if (!(d.stipendio > 0)) { errs.push("Inserisci uno stipendio mensile lordo valido."); bad.add("stipendio"); }
    if (!(d.eta >= 16 && d.eta <= 70)) { errs.push("Inserisci un'età compresa tra 16 e 70 anni."); bad.add("eta"); }
    if (!(d.anzianita >= 0 && d.anzianita <= 50)) { errs.push("Inserisci l'anzianità aziendale (0–50 anni)."); bad.add("anzianita"); }
    if (!(d.settimane >= 0 && d.settimane <= 208)) { errs.push("Le settimane degli ultimi 4 anni vanno da 0 a 208."); bad.add("settimane"); }
    if (d.hasOffer && !(d.buonuscita >= 0)) { errs.push("La buonuscita non può essere negativa (lascia vuoto se non hai una proposta)."); bad.add("buonuscita"); }
    if (!(d.contributi >= 0 && d.contributi <= 55)) { errs.push("Inserisci i contributi maturati ad oggi (0–55 anni)."); bad.add("contributi"); }
    if (!(d.contributiMesi >= 0 && d.contributiMesi <= 11)) { errs.push("I mesi di contributi devono essere tra 0 e 11."); bad.add("contributiMesi"); }
    if (!(d.etaPensione >= 55 && d.etaPensione <= 72)) { errs.push("L'età di pensionamento deve essere tra 55 e 72 anni."); bad.add("etaPensione"); }
    return { ok: errs.length === 0, errs, bad };
  }

  function showErrors(res) {
    Object.entries(fields).forEach(([k, el]) => el.classList.toggle("invalid", res.bad.has(k)));
    const box = $("formError");
    if (res.ok) { box.hidden = true; box.textContent = ""; }
    else { box.hidden = false; box.innerHTML = res.errs.map((e) => "• " + e).join("<br>"); }
  }

  function setText(id, t) { $(id).textContent = t; }

  function render(d, r) {
    $("emptyState").hidden = true;
    $("resultsBox").hidden = false;
    setText("hLabel", d.orizzonte);

    // Verdetto
    const v = $("verdict");
    v.classList.remove("is-red", "is-yellow", "is-green", "is-blue");
    v.classList.add("is-" + r.verdetto);
    const diffSoglia = r.bonusLordo - r.soglia;
    if (r.verdetto === "blue") {
      setText("verdictTitle", r.soglia > 0 ? `Chiedi almeno ${eur.format(r.soglia)} lordi` : "Qualsiasi buonuscita è un guadagno");
      setText("verdictDesc", r.soglia > 0
        ? `Nessuna proposta inserita. Per non perderci rispetto a restare ${d.orizzonte} mesi, l'azienda dovrebbe offrirti un incentivo all'esodo lordo di almeno ${eur.format(r.soglia)} (≈ ${num(r.soglia / d.stipendio)} mensilità lorde). Sotto il confronto trovi anche quanto risparmierebbe l'azienda.`
        : `Nessuna proposta inserita: nel periodo scelto la NASpI netta copre già lo stipendio netto perso.`);
    } else if (r.verdetto === "red") {
      setText("verdictTitle", "Offerta bassa · Da negoziare");
      setText("verdictDesc", `Accettando incasseresti ${eur.format(Math.abs(r.delta))} netti in meno rispetto a restare. Per pareggiare servirebbero almeno ${eur.format(r.soglia)} lordi (+${eur.format(Math.max(0, -diffSoglia))} rispetto all'offerta).`);
    } else if (r.verdetto === "yellow") {
      setText("verdictTitle", "Offerta in linea · Pareggio");
      setText("verdictDesc", `L'offerta è vicina alla soglia di pareggio (${pct(r.ratio, 0)} della soglia). Economicamente le due strade si equivalgono: valuta prospettive di ricollocamento, TFR e serenità personale.`);
    } else {
      setText("verdictTitle", "Offerta vantaggiosa");
      setText("verdictDesc", `Accettando incasseresti circa ${eur.format(r.delta)} netti in più rispetto a restare in azienda per ${d.orizzonte} mesi${isFinite(r.ratio) ? ` (offerta pari al ${pct(r.ratio, 0)} della soglia)` : ""}.`);
    }

    // Barre confronto
    const p = r.pens;
    const max = Math.max(r.stayPeriodo, r.leavePeriodo, 1);
    $("barStay").style.width = (r.stayPeriodo / max * 100) + "%";
    $("barBonus").style.width = (r.bonusNetto / max * 100) + "%";
    $("barNaspi").style.width = (r.n.nettoTot / max * 100) + "%";
    $("barBonus").title = "Buonuscita netta: " + eur.format(r.bonusNetto);
    $("barNaspi").title = "NASpI netta: " + eur.format(r.n.nettoTot);
    setText("valStay", eur.format(r.stayPeriodo));
    setText("valLeave", eur.format(r.leavePeriodo));
    $("leaveLabel").innerHTML = r.hasOffer
      ? "Quanto incassi se <strong>accetti</strong> (buonuscita netta + NASpI netta)"
      : "Quanto incasseresti se accetti la <strong>buonuscita minima consigliata</strong> (netta + NASpI netta)";

    // Box informativo pensione nel form
    const pInfo = $("pensInfo");
    pInfo.hidden = false;
    if (p.anniEffettivi <= 0) {
      pInfo.innerHTML = `Hai già maturato il requisito per la <strong>${p.tipoPensione}</strong>.`;
    } else if (p.usaAnticipata) {
      pInfo.innerHTML = `Prima uscita: <strong>Pensione Anticipata Ordinaria</strong> (${p.reqLabel}) tra <strong>${fmtAnniMesi(p.anniEffettivi)}</strong> (a ${fmtAnniMesi(p.etaUscita)}, incl. 3 mesi finestra) · prima della vecchiaia (${d.etaPensione} anni, tra ${fmtAnniMesi(p.anniVecchiaia)}).`;
    } else {
      pInfo.innerHTML = `Prima uscita: <strong>Pensione di Vecchiaia</strong> tra <strong>${fmtAnniMesi(p.anniEffettivi)}</strong> (${d.etaPensione} anni) · per l'anticipata ordinaria (${p.reqLabel}) mancherebbero ${fmtAnniMesi(p.anniAnticipata)}.`;
    }

    const dBox = $("deltaBox");
    const even = !r.hasOffer;
    dBox.classList.toggle("even", even);
    dBox.classList.toggle("pos", !even && r.delta >= 0);
    dBox.classList.toggle("neg", !even && r.delta < 0);
    setText("deltaVal", even
      ? "Pareggio con la soglia minima"
      : (r.delta >= 0 ? "+" : "−") + eur.format(Math.abs(r.delta)) + (r.delta >= 0 ? " in più se accetti" : " in meno se accetti"));

    // Soglia
    $("sogliaVal").parentElement.parentElement.classList.toggle("focus", !r.hasOffer);
    setText("sogliaKicker", r.hasOffer ? "Soglia minima consigliata (lorda)" : "Quanto dovrebbe offrirti l'azienda (minimo lordo)");
    $("gaugeBox").hidden = !r.hasOffer;
    setText("sogliaVal", eur.format(r.soglia));
    setText("sogliaDesc", r.soglia > 0
      ? `Buonuscita lorda minima per pareggiare lo stipendio netto perso in ${d.orizzonte} mesi, tenendo conto della NASpI netta (${eur.format(r.n.nettoTot)}) e di una tassazione separata stimata al ${pct(r.aliq)}.`
      : `La sola NASpI copre lo stipendio netto del periodo: qualsiasi buonuscita è un guadagno netto.`);
    const gaugePos = isFinite(r.ratio) ? clamp(r.ratio / 1.5, 0, 1) : 1;
    $("gaugeFill").style.left = `calc(${gaugePos * 100}% - 2px)`;
    setText("gaugeCaption", isFinite(r.ratio)
      ? `La tua offerta è pari al ${pct(r.ratio, 0)} della soglia minima.`
      : `Soglia pari a zero: offerta interamente vantaggiosa.`);

    // KPI "Se resti"
    setText("kRal", eur.format(r.ral));
    setText("kNettoAnnuo", eur.format(r.stay.netto));
    setText("kNettoMese", eur.format(r.stay.netto / 12));
    setText("kMensLbl", `(÷${d.mensilita})`);
    setText("kNettoMens", eur.format(r.stay.netto / d.mensilita));
    setText("kStayTot", eur.format(r.stayPeriodo));

    // KPI Buonuscita
    setText("kBonusLordoLbl", r.hasOffer ? "Lorda offerta" : "Lorda minima consigliata");
    setText("kBonusLordo", eur.format(r.bonusLordo));
    setText("kAliquota", pct(r.aliq));
    setText("kBonusTax", "−" + eur.format(r.bonusTax));
    setText("kBonusMens", num(r.bonusLordo / d.stipendio) + " mensilità lorde");
    setText("kBonusNetto", eur.format(r.bonusNetto));

    // KPI NASpI
    setText("kRetrQuatt", d.mensilita === 14 ? "/14ª" : "");
    setText("kRetrMedia", eur2.format(r.n.retrMedia));
    setText("kNaspiBase", r.n.eligible ? eur2.format(r.n.base) + "/mese" : "Non spettante");
    setText("kNaspiDur", r.n.eligible
      ? `${num(r.n.durata)} mesi${r.n.durata >= P.NASPI_MAX_MESI - 0.01 ? " (Max)" : ""}`
      : "—");
    setText("kDecalage", `${r.n.meseDecal}° mese (−3%/mese)`);
    setText("kNaspiLordo", eur.format(r.n.lordoTot));
    setText("kNaspiNetto", eur.format(r.n.nettoTot));

    renderChart(d, r);

    // Avvisi
    const w = $("naspiWarning");
    const msgs = [];
    if (!r.n.eligible) msgs.push(`Con meno di ${P.NASPI_MIN_SETTIMANE} settimane di contributi negli ultimi 4 anni la NASpI non spetta.`);
    else if (r.n.durata < d.orizzonte) msgs.push(`La NASpI dura circa ${num(r.n.durata)} mesi: negli ultimi ${num(d.orizzonte - r.n.durata)} mesi dell'orizzonte scelto non avresti alcun sostegno al reddito.`);
    if (r.n.base >= P.NASPI_TETTO - 0.01) msgs.push(`L'importo NASpI ha raggiunto il tetto massimo di ${eur.format(P.NASPI_TETTO)} lordi mensili.`);
    if (d.anzianita < 4 && d.settimane > Math.round(d.anzianita * 52) + 1) msgs.push(`Hai indicato ${d.settimane} settimane ma un'anzianità aziendale inferiore a 4 anni: verifica che le settimane includano anche precedenti rapporti di lavoro.`);
    w.hidden = msgs.length === 0;
    w.innerHTML = msgs.map((m) => "⚠️ " + m).join("<br>");

    renderEmployer(d, r);
  }

  function renderEmployer(d, r) {
    const a = r.az;
    const p = r.pens;
    $("employerSection").hidden = false;
    setText("empIntro", r.hasOffer
      ? `Confronto calcolato sulla proposta di ${eur.format(a.bonusLordo)} lordi e uscita per ${p.tipoPensione}.`
      : `Nessuna proposta inserita: il confronto usa la buonuscita minima consigliata di ${eur.format(a.bonusLordo)} lordi e uscita per ${p.tipoPensione}.`);
    setText("empYears", a.anni > 0
      ? `${fmtAnniMesi(a.anni)} alla ${p.tipoPensione} (dai ${d.eta} ai ${fmtAnniMesi(p.etaUscita)}) · RAL ${eur.format(r.ral)}`
      : `Hai già raggiunto il requisito per la ${p.tipoPensione}`);
    const anniTxt = fmtAnniMesi(a.anni);
    setText("e1MesiLbl", `(${Math.round(a.anni * 12)} mensilità)`);
    setText("e1Stip", eur.format(a.stip));
    setText("e1TredLbl", `(${anniTxt})`);
    setText("e1Tred", eur.format(a.tred));
    $("e1QuattRow").hidden = d.mensilita !== 14;
    setText("e1QuattLbl", `(${anniTxt})`);
    setText("e1Quatt", eur.format(a.quatt));
    setText("e1Contr", eur.format(a.contr));
    setText("e1TfrInc", eur.format(a.tfrInc));
    setText("e1Tot", eur.format(a.tot1));

    setText("e2BonusLbl", r.hasOffer ? "(proposta)" : "(minimo consigliato)");
    setText("e2Bonus", eur.format(a.bonusLordo));
    setText("e2AliqB", pct(a.aliqBonus));
    setText("e2BonusTax", eur.format(a.bonusTax));
    setText("e2BonusNet", eur.format(a.bonusNet));
    setText("e2TicketLbl", `(${num(a.anniTicket)} ${a.anniTicket === 1 ? "anno" : "anni"})`);
    setText("e2Ticket", eur.format(a.ticket));
    setText("e2Tot", eur.format(a.tot2));

    const m = Math.max(a.tot1, a.tot2, 1);
    $("eBar1").style.width = (a.tot1 / m * 100) + "%";
    $("eBar2").style.width = (a.tot2 / m * 100) + "%";
    setText("eBarVal1", eur.format(a.tot1));
    setText("eBarVal2", eur.format(a.tot2));

    const box = $("savingBox");
    box.classList.toggle("negative", a.risparmio < 0);
    setText("savingVal", (a.risparmio >= 0 ? "" : "−") + eur.format(Math.abs(a.risparmio)));
    setText("savingDesc", a.risparmio >= 0
      ? `Con l'incentivo all'esodo l'azienda spende il ${pct(a.tot2 / a.tot1, 0)} di quanto le costeresti fino alla pensione (risparmio del ${pct(a.risparmio / a.tot1, 0)}).`
      : `Con questi dati l'esodo costerebbe all'azienda più che tenerti fino alla pensione.`);
    setText("negoMin", eur.format(a.negoMin));
    setText("negoMax", eur.format(a.negoMax));
    setText("negoDesc", a.negoMax > a.negoMin
      ? `Qualsiasi incentivo tra questi due valori conviene a entrambe le parti: sotto il minimo ci perdi tu, sopra il massimo l'azienda non risparmia più.`
      : `Il tuo minimo supera il costo che l'azienda sosterrebbe tenendoti: è improbabile che un esodo convenga a entrambi.`);
  }

  function renderChart(d, r) {
    const chart = $("monthChart");
    const stayMese = r.stay.netto / 12;
    const maxNaspi = Math.max(...r.n.mesi.map((x) => x.netto), 0);
    const scale = Math.max(stayMese, maxNaspi, 1) * 1.12;

    const cols = r.n.mesi.map((x) => {
      const h = (x.netto / scale) * 100;
      const cls = ["col", x.netto <= 0 ? "zero" : "", x.decal ? "decal" : ""].join(" ").trim();
      return `<div class="${cls}"><div class="fill" style="height:${h}%"></div>` +
             `<span class="tip">Mese ${x.m}: ${eur.format(x.netto)} netti</span>` +
             `<span class="lbl">${x.m}</span></div>`;
    }).join("");
    const refPos = (stayMese / scale);
    chart.innerHTML = cols +
      `<div class="ref" style="bottom:calc(22px + (100% - 22px) * ${refPos.toFixed(4)})"><span>Stipendio netto ${eur.format(stayMese)}/mese</span></div>`;
    chart.setAttribute("aria-label", `NASpI netta mensile su ${d.orizzonte} mesi rispetto a uno stipendio netto medio di ${eur.format(stayMese)}`);
  }

  function update(force) {
    const d = readInputs();
    const res = validate(d);
    if (force || submittedOnce) showErrors(res);
    if (!res.ok) {
      if (force) return;
      // calcolo live: se mancano dati non mostra risultati parziali
      return;
    }
    render(d, calcola(d));
  }

  /* ------------------------------ EVENTI ---------------------------------- */
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submittedOnce = true;
    update(true);
    const d = readInputs();
    if (validate(d).ok) {
      $("resultsBox").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  form.addEventListener("input", (e) => {
    if (e.target === fields.settimane) weeksTouched = true;
    if (e.target === fields.contributi || e.target === fields.contributiMesi) contribTouched = true;
    if (e.target === fields.anzianita) {
      const a = Number(fields.anzianita.value);
      if (fields.anzianita.value !== "" && a >= 0) {
        if (!weeksTouched) fields.settimane.value = Math.min(208, Math.round(a * 52));
        if (!contribTouched) {
          fields.contributi.value = Math.floor(a);
          fields.contributiMesi.value = Math.round((a - Math.floor(a)) * 12);
        }
      }
    }
    update(false);
  });
  form.addEventListener("change", () => update(false));

  $("suggestWeeks").addEventListener("click", () => {
    fields.settimane.value = 208;
    weeksTouched = true;
    update(false);
  });

  $("resetBtn").addEventListener("click", () => {
    form.reset();
    fields.settimane.value = 208;
    fields.contributiMesi.value = 0;
    fields.etaPensione.value = P.ETA_PENSIONE_DEFAULT;
    $("pensInfo").hidden = true;
    weeksTouched = false;
    contribTouched = false;
    submittedOnce = false;
    showErrors({ ok: true, errs: [], bad: new Set() });
    $("resultsBox").hidden = true;
    $("employerView").hidden = true;
    $("workerView").hidden = false;
    $("emptyState").hidden = false;
    $("monthChart").innerHTML = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
    fields.stipendio.focus({ preventScroll: true });
  });

  const workerView = $("workerView");
  const employerView = $("employerView");
  const toEmployerBtn = $("toEmployerBtn");
  const backToWorkerBtn = $("backToWorkerBtn");
  const empPillBackBtn = $("empPillBackBtn");

  function showEmployerView() {
    submittedOnce = true;
    update(true);
    const d = readInputs();
    const res = validate(d);
    if (res.ok) {
      if (workerView) workerView.hidden = true;
      if (employerView) employerView.hidden = false;
      window.scrollTo(0, 0);
    } else {
      const firstInvalid = form.querySelector("input.invalid");
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
        firstInvalid.focus({ preventScroll: true });
      } else {
        $("formError")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }

  function showWorkerView() {
    if (employerView) employerView.hidden = true;
    if (workerView) workerView.hidden = false;
    window.scrollTo(0, 0);
  }

  toEmployerBtn?.addEventListener("click", showEmployerView);
  backToWorkerBtn?.addEventListener("click", showWorkerView);
  empPillBackBtn?.addEventListener("click", showWorkerView);

  /* ------------------------------- PWA ------------------------------------ */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    });
  }

  const installBtn = $("installBtn");
  const installBtnLabel = $("installBtnLabel");
  const iosModal = $("iosInstallModal");
  let deferredPrompt = null;

  const standaloneQueries = [
    window.matchMedia("(display-mode: standalone)"),
    window.matchMedia("(display-mode: fullscreen)"),
    window.matchMedia("(display-mode: minimal-ui)")
  ];
  const isStandalone = () =>
    standaloneQueries.some((mq) => mq.matches) ||
    window.navigator.standalone === true ||
    document.referrer.includes("android-app://");

  const isPwaInstalledFlag = () => {
    try { return localStorage.getItem("pwa_installed") === "true"; } catch { return false; }
  };
  const setPwaInstalledFlag = () => {
    try { localStorage.setItem("pwa_installed", "true"); } catch {}
  };
  const shouldHideInstallBtn = () => isStandalone() || isPwaInstalledFlag();

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  const hideInstallBtn = () => {
    if (!installBtn) return;
    installBtn.hidden = true;
    installBtn.setAttribute("hidden", "");
    installBtn.style.setProperty("display", "none", "important");
  };

  const showInstallBtn = () => {
    if (!installBtn || shouldHideInstallBtn()) {
      hideInstallBtn();
      return;
    }
    installBtn.hidden = false;
    installBtn.removeAttribute("hidden");
    installBtn.style.removeProperty("display");
  };

  if (installBtn) {
    // Nascosto di default finché il browser non segnala che l'app è installabile
    hideInstallBtn();

    if (!shouldHideInstallBtn()) {
      // PC (Chrome/Edge) e Android
      window.addEventListener("beforeinstallprompt", (e) => {
        if (shouldHideInstallBtn()) {
          hideInstallBtn();
          return;
        }
        e.preventDefault();
        deferredPrompt = e;
        installBtnLabel.textContent = "Installa App";
        showInstallBtn();
      });

      // iOS Safari (non emette beforeinstallprompt)
      if (isIOS) {
        installBtnLabel.textContent = "Installa su iOS";
        showInstallBtn();
      }

      installBtn.addEventListener("click", async () => {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          try {
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === "accepted") {
              setPwaInstalledFlag();
              hideInstallBtn();
            }
          } catch {}
          deferredPrompt = null;
        } else if (isIOS && iosModal) {
          iosModal.hidden = false;
        }
      });
    }

    window.addEventListener("appinstalled", () => {
      setPwaInstalledFlag();
      hideInstallBtn();
      deferredPrompt = null;
    });

    standaloneQueries.forEach((mq) => {
      const onChange = (e) => {
        if (e.matches) {
          setPwaInstalledFlag();
          hideInstallBtn();
        }
      };
      if (typeof mq.addEventListener === "function") mq.addEventListener("change", onChange);
      else if (typeof mq.addListener === "function") mq.addListener(onChange);
    });
  }

  if (iosModal) {
    const closeIosModal = () => { iosModal.hidden = true; };
    $("iosModalClose")?.addEventListener("click", closeIosModal);
    $("iosModalOk")?.addEventListener("click", closeIosModal);
    iosModal.addEventListener("click", (e) => {
      if (e.target === iosModal) closeIosModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !iosModal.hidden) closeIosModal();
    });
  }

  /* ------------------------- OPZIONI & CHANGELOG -------------------------- */
  const APP_VERSION = "0.9.2 Beta";
  const APP_CHANGELOG = [
    {
      version: "v0.9.2 Beta",
      date: "13/12/2026",
      changes: [
        "Aggiornato l'indirizzo email di contatto e supporto in info@calcolobuonuscita.it (link mailto e funzione Copia email)."
      ]
    },
    {
      version: "v0.9.1 Beta",
      date: "13/12/2026",
      changes: [
        "Estesa la sfumatura azzurro/blu del banner superiore come sfondo continuo dell'intera pagina principale e della pagina Opzioni, migliorando il contrasto del footer e lasciando invariata la vista viola/lilla \"LATO AZIENDA\".",
        "Riordinati i riquadri nella pagina Opzioni spostando il blocco Changelog in fondo alla pagina, dopo Contatti e Suggerimenti e Supporta il progetto (Donazioni)."
      ]
    },
    {
      version: "v0.9.0 Beta",
      date: "13/12/2026",
      changes: [
        "Trasformata la sezione \"Opzioni\" da popup modale a pagina dedicata a schermo intero con pulsante \"← Torna al calcolatore\" e navigazione fluida senza perdita dei dati inseriti.",
        "Organizzata la pagina Opzioni in tre riquadri distinti: Changelog, Contatti e Suggerimenti (con email cliccabile info@calcolobuonuscita.it e pulsante \"Copia email\") e Supporta il progetto (con pulsanti PayPal \"Pagami un caffè\" e \"Dona quello che vuoi\").",
        "Aggiornata la cache del Service Worker per distribuire immediatamente la nuova versione."
      ]
    },
    {
      version: "v0.8.1 Beta",
      date: "12/12/2026",
      changes: [
        "Aggiornato il footer su due righe con dicitura di copyright (© anno dinamico CalcoloBuonuscita.it • Versione 0.8.1 Beta) e nota simulativa.",
        "Integrato il tag di monitoraggio Google (GTM-NJCC78FT) nell'intestazione HTML della pagina.",
        "Aggiornata la cache del Service Worker per distribuire immediatamente l'aggiornamento."
      ]
    },
    {
      version: "v0.8.0 Beta",
      date: "12/12/2026",
      changes: [
        "Impostata la versione corrente a 0.8.0 Beta con nota informativa sul carattere puramente simulativo e indicativo dei calcoli sia nel footer (visibile in entrambe le viste) sia nel pannello Opzioni.",
        "Aggiunto il pulsante \"Opzioni\" nell'header di entrambe le viste (Lato Lavoratore e Lato Azienda) con finestra modale dedicata contenente la sezione Changelog ordinata per versione.",
        "Ingrandito il pulsante centrale viola/rosa \"CAMBIO PROSPETTIVA\" con padding, testo e ombra più evidenti e leggibili anche su smartphone."
      ]
    },
    {
      version: "1.2.0",
      date: "12/12/2026",
      changes: [
        "Rimosso il riquadro aggiuntivo con freccia verso il basso e trasformato il badge centrale viola/rosa \"CAMBIO PROSPETTIVA\" in un pulsante interattivo.",
        "Separata l'applicazione in due viste dedicate (Lato Lavoratore e Lato Azienda) con scroll automatico in cima e pulsante di ritorno \"← Torna al calcolo lavoratore\".",
        "Fix definitivo per l'occultamento del pulsante \"Installa App\" ad installazione avvenuta (modalità standalone/minimal-ui/fullscreen, evento appinstalled e flag locale)."
      ]
    },
    {
      version: "1.1.0",
      date: "12/12/2026",
      changes: [
        "Introdotto il rilevamento della modalità PWA installata per nascondere automaticamente il pulsante \"Installa App\".",
        "Aggiunto il file CHANGELOG.md e aggiornata la cache del Service Worker."
      ]
    }
  ];

  const optionsView = $("optionsView");
  const changelogList = $("changelogList");
  let lastCalcView = "worker";

  function renderChangelog() {
    if (!changelogList) return;
    changelogList.innerHTML = APP_CHANGELOG.map((entry) => {
      const items = entry.changes.map((c) => `<li>${c}</li>`).join("");
      return `<article class="changelog-entry">` +
        `<div class="changelog-entry-head">` +
          `<span class="changelog-version">${entry.version}</span>` +
          `<span class="changelog-date">${entry.date}</span>` +
        `</div>` +
        `<ul>${items}</ul>` +
      `</article>`;
    }).join("");
  }

  if (optionsView) {
    renderChangelog();

    const openOptionsView = (fromView) => {
      lastCalcView = fromView || (employerView && !employerView.hidden ? "employer" : "worker");
      if (workerView) workerView.hidden = true;
      if (employerView) employerView.hidden = true;
      optionsView.hidden = false;
      window.scrollTo(0, 0);
      $("backFromOptionsBtn")?.focus({ preventScroll: true });
    };

    const closeOptionsView = () => {
      optionsView.hidden = true;
      if (lastCalcView === "employer" && employerView) {
        employerView.hidden = false;
        if (workerView) workerView.hidden = true;
      } else {
        if (workerView) workerView.hidden = false;
        if (employerView) employerView.hidden = true;
      }
      window.scrollTo(0, 0);
    };

    $("optionsBtnWorker")?.addEventListener("click", () => openOptionsView("worker"));
    $("optionsBtnEmployer")?.addEventListener("click", () => openOptionsView("employer"));
    $("backFromOptionsBtn")?.addEventListener("click", closeOptionsView);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !optionsView.hidden) closeOptionsView();
    });
  }

  const copyEmailBtn = $("copyEmailBtn");
  const copyEmailLabel = $("copyEmailLabel");
  if (copyEmailBtn) {
    let copyTimer = null;
    const emailAddress = "info@calcolobuonuscita.it";
    const showCopiedState = () => {
      copyEmailBtn.classList.add("copied");
      if (copyEmailLabel) copyEmailLabel.textContent = "Email copiata!";
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copyEmailBtn.classList.remove("copied");
        if (copyEmailLabel) copyEmailLabel.textContent = "Copia email";
      }, 2200);
    };

    copyEmailBtn.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(emailAddress);
          showCopiedState();
          return;
        }
      } catch {}
      // Fallback per contesti senza Clipboard API
      const ta = document.createElement("textarea");
      ta.value = emailAddress;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showCopiedState();
      } catch {}
      document.body.removeChild(ta);
    });
  }

  const currentYearEl = $("current-year");
  if (currentYearEl) {
    currentYearEl.textContent = String(new Date().getFullYear());
  }

  // Espone le funzioni di calcolo per eventuali verifiche da console (nessun dato persistito)
  window.BuonuscitaCalc = { calcola, nettoAnnuo, naspi, aliquotaSeparata, calcolaPensione, costiAzienda, P, APP_VERSION, APP_CHANGELOG };
})();
