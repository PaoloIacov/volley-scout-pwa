/* Costanti e calcoli dello scout partita. */

/** Azioni rilevabili, nell'ordine di visualizzazione. */
export const AZIONI = [
  { id: 'ricezione', label: 'Ricezione' },
  { id: 'attacco', label: 'Attacco' },
  { id: 'muro', label: 'Muro' },
  { id: 'battuta', label: 'Battuta' },
];

/** Quattro codici di esito dell'azione. */
export const ESITI = [
  { id: '#', label: 'Perfetta', breve: 'perfetta' },
  { id: '+', label: 'Positiva', breve: 'positiva' },
  { id: '-', label: 'Negativa', breve: 'negativa' },
  { id: '=', label: 'Errore', breve: 'errore' },
];

/**
 * Classi per gli esiti: `attivo` per i pulsanti selezionati (tono pieno),
 * `tondo` per i riepiloghi testuali (tono tenue + cerchio).
 */
export const ESITO_CLASSI = {
  '#': { attivo: 'bg-ok text-white', tondo: 'text-ok bg-ok/10 ring-ok/30' },
  '+': { attivo: 'bg-info text-white', tondo: 'text-info bg-info/10 ring-info/30' },
  '-': { attivo: 'bg-warn text-white', tondo: 'text-warn bg-warn/10 ring-warn/30' },
  '=': { attivo: 'bg-ko text-white', tondo: 'text-ko bg-ko/10 ring-ko/30' },
};

/** True se la stringa è un codice esito valido. */
export function isEsito(value) {
  return ESITI.some((esito) => esito.id === value);
}

/** True se la stringa è un'azione valida. */
export function isAzione(value) {
  return AZIONI.some((azione) => azione.id === value);
}

/**
 * Punti generati automaticamente da un esito: il perfetto (#) segna per noi
 * solo per attacco, muro e battuta; la ricezione perfetta è un dato tecnico e
 * non muove il punteggio. L'errore (=) segna sempre per l'avversario; + e -
 * non muovono il punteggio.
 *
 * @param {string} esito codice esito (# + - =)
 * @param {string} [azione] azione rilevata (ricezione, attacco, muro, battuta)
 */
export function puntiPerEsito(esito, azione) {
  if (esito === '#') return azione === 'ricezione' ? { nostro: 0, loro: 0 } : { nostro: 1, loro: 0 };
  if (esito === '=') return { nostro: 0, loro: 1 };
  return { nostro: 0, loro: 0 };
}

/**
 * Stato del set secondo le regole della pallavolo: si chiude a 25 (15 nel
 * tie-break) con almeno due punti di scarto. Finché lo scarto è di uno si è
 * ai vantaggi: non esiste alcun tetto al punteggio.
 *
 * @param {{nostro:number, loro:number}} set punteggio del set
 * @param {number} [nSet] numero del set (il quinto è il tie-break)
 * @returns {{etichetta:string, tipo:'set-point'|'vantaggio'|'concluso'}|null}
 */
export function statoSet(set, nSet = 1) {
  const nostro = Math.max(0, Number(set?.nostro) || 0);
  const loro = Math.max(0, Number(set?.loro) || 0);
  const traguardo = Number(nSet) >= 5 ? 15 : 25;
  const massimo = Math.max(nostro, loro);
  const minimo = Math.min(nostro, loro);
  if (massimo >= traguardo && massimo - minimo >= 2) {
    return { etichetta: 'Set concluso', tipo: 'concluso' };
  }
  if (massimo >= traguardo && massimo - minimo === 1) {
    return { etichetta: 'Vantaggio', tipo: 'vantaggio' };
  }
  if (massimo >= traguardo - 1 && massimo - minimo >= 1) {
    return { etichetta: 'Set point', tipo: 'set-point' };
  }
  return null;
}

/** Limite dei convocati: 12 di movimento più fino a 2 liberi. */
export const MAX_MOVIMENTO = 12;
export const MAX_LIBERI = 2;
export const MAX_CONVOCATI = MAX_MOVIMENTO + MAX_LIBERI;

/**
 * In campo: 6 giocatori di movimento più fino a 2 liberi (doppio libero).
 * I liberi non fanno parte della scelta dei titolari: entrano sempre.
 */
export const IN_CAMPO_MOVIMENTO = 6;
export const IN_CAMPO_LIBERI = 2;
/** Titolari scelti nella modale di ogni set: solo i giocatori di movimento. */
export const TITOLARI_MOVIMENTO = IN_CAMPO_MOVIMENTO;
/** Massimo di numeri salvati in una formazione (6 di movimento + 2 liberi). */
export const TITOLARI = IN_CAMPO_MOVIMENTO + IN_CAMPO_LIBERI;

/** True se il giocatore è di ruolo libero (il ruolo è case-insensitive). */
export function isLibero(giocatore) {
  return (
    String(giocatore?.ruolo ?? '')
      .trim()
      .toLowerCase() === 'libero'
  );
}

/** Numeri dei giocatori di ruolo libero. */
export function numeriLiberi(giocatori) {
  return new Set(
    (Array.isArray(giocatori) ? giocatori : []).filter(isLibero).map((g) => g.numeroMaglia),
  );
}

/**
 * Compone una formazione valida per il campo: al massimo 6 giocatori di
 * movimento e 2 liberi, con i liberi sempre in fondo (per la tabella).
 * L'ordine dei giocatori di movimento resta quello ricevuto.
 *
 * @param {number[]} numeri numeri scelti
 * @param {Array} giocatori rosa (per riconoscere i liberi)
 * @returns {number[]}
 */
export function componiFormazione(numeri, giocatori) {
  const liberi = numeriLiberi(giocatori);
  const scelti = [...new Set((Array.isArray(numeri) ? numeri : []).map(Number))].filter(
    (numero) => numero > 0,
  );
  const movimento = scelti.filter((numero) => !liberi.has(numero)).slice(0, IN_CAMPO_MOVIMENTO);
  const portieri = scelti.filter((numero) => liberi.has(numero)).slice(0, IN_CAMPO_LIBERI);
  return [...movimento, ...portieri];
}

/**
 * Formazione predefinita: i primi 6 di movimento e i liberi tra i numeri
 * disponibili (di norma i convocati), nell'ordine ricevuto.
 */
export function formazionePredefinita(numeri, giocatori) {
  return componiFormazione(numeri, giocatori);
}

/**
 * Numeri dei liberi convocati (massimo 2, per il doppio libero). Con
 * `convocati` assente o vuoto valgono tutti i liberi della rosa.
 *
 * @param {Array} giocatori rosa
 * @param {number[]|undefined} convocati numeri convocati
 * @returns {number[]}
 */
export function liberiConvocati(giocatori, convocati) {
  const ammessi =
    Array.isArray(convocati) && convocati.length > 0 ? new Set(convocati) : null;
  return (Array.isArray(giocatori) ? giocatori : [])
    .filter((giocatore) => isLibero(giocatore) && (!ammessi || ammessi.has(giocatore.numeroMaglia)))
    .map((giocatore) => giocatore.numeroMaglia)
    .slice(0, IN_CAMPO_LIBERI);
}

/** Formazione scelta per un set (undefined se non ancora impostata). */
export function formazioneDelSet(scout, setN) {
  const voci = Array.isArray(scout?.formazioni) ? scout.formazioni : [];
  return voci.find((voce) => Number(voce?.set) === Number(setN))?.numeri;
}

/** Restituisce l'elenco formazioni aggiornato con quella del set indicato. */
export function impostaFormazione(scout, setN, numeri) {
  const elenco = [...new Set((Array.isArray(numeri) ? numeri : []).map(Number))].filter(
    (numero) => numero > 0,
  );
  const altre = (Array.isArray(scout?.formazioni) ? scout.formazioni : []).filter(
    (voce) => Number(voce?.set) !== Number(setN),
  );
  return [...altre, { set: Number(setN), numeri: elenco }].sort((a, b) => a.set - b.set);
}

/** Numero di errori generici (punto all'avversario, fuori dalle statistiche). */
export function contaGenerici(scout) {
  return Array.isArray(scout?.generici) ? scout.generici.length : 0;
}

/** Numero di errori avversari (punto nostro, fuori dalle statistiche). */
export function contaErroriAvversari(scout) {
  return Array.isArray(scout?.erroriAvversari) ? scout.erroriAvversari.length : 0;
}

/** Eventi senza giocatore raggruppati per set: `[{ set, n }]` ordinati per set. */
function eventiPerSet(eventi) {
  const conteggi = new Map();
  (Array.isArray(eventi) ? eventi : []).forEach((evento) => {
    const set = Math.max(1, Number(evento?.set) || 1);
    conteggi.set(set, (conteggi.get(set) ?? 0) + 1);
  });
  return [...conteggi.entries()].sort((a, b) => a[0] - b[0]).map(([set, n]) => ({ set, n }));
}

/** Errori generici raggruppati per set: `[{ set, n }]` ordinati per set. */
export function genericiPerSet(scout) {
  return eventiPerSet(scout?.generici);
}

/** Errori avversari raggruppati per set: `[{ set, n }]` ordinati per set. */
export function erroriAvversariPerSet(scout) {
  return eventiPerSet(scout?.erroriAvversari);
}

function cellaVuota() {
  return { tot: 0, '#': 0, '+': 0, '-': 0, '=': 0 };
}

function chiaveGiocatore(giocatore) {
  return giocatore?.id ? `id:${giocatore.id}` : `num:${Number(giocatore?.numeroMaglia)}`;
}

function mappaRosa(giocatori) {
  const rosa = Array.isArray(giocatori) ? giocatori : [];
  const perId = new Map();
  const perNumero = new Map();
  rosa.forEach((giocatore) => {
    if (!giocatore) return;
    if (giocatore.id) perId.set(String(giocatore.id), giocatore);
    perNumero.set(Number(giocatore.numeroMaglia), giocatore);
  });
  return { rosa, perId, perNumero };
}

function giocatoreDaAzione(azione, perId, perNumero) {
  if (azione?.giocatoreId) {
    return perId.get(String(azione.giocatoreId)) ?? null;
  }
  return perNumero.get(Number(azione?.numero)) ?? null;
}

/**
 * True se l'azione appartiene al giocatore indicato: privilegia l'id univoco
 * stabile (`giocatoreId`) e usa il numero di maglia solo per le azioni
 * precedenti che non hanno ancora un id associato.
 */
export function azioneAppartieneAGiocatore(azione, giocatore) {
  if (!azione || !giocatore) return false;
  if (azione.giocatoreId) {
    return Boolean(giocatore.id) && String(azione.giocatoreId) === String(giocatore.id);
  }
  return Number(azione.numero) === Number(giocatore.numeroMaglia);
}

/**
 * Giocatori convocati per lo scout: privilegia `convocatiIds` (stabili ai
 * cambi di numero di maglia), poi `convocati` (numeri di maglia); se assenti
 * o vuoti restituisce l'intera rosa.
 */
export function giocatoriConvocati(giocatori, scout) {
  const rosa = Array.isArray(giocatori) ? giocatori : [];
  if (Array.isArray(scout?.convocatiIds) && scout.convocatiIds.length > 0) {
    const ids = new Set(scout.convocatiIds.map(String));
    return rosa.filter((giocatore) => giocatore?.id && ids.has(String(giocatore.id)));
  }
  if (Array.isArray(scout?.convocati) && scout.convocati.length > 0) {
    const numeri = new Set(scout.convocati.map(Number));
    return rosa.filter((giocatore) => numeri.has(Number(giocatore.numeroMaglia)));
  }
  return rosa;
}

/**
 * Sintesi di un giocatore (o dei totali di squadra) a partire dalle celle per
 * azione restituite da `costruisciRiepilogo`.
 *
 * - Punti fatti: i `#` di attacco, muro e battuta (la ricezione perfetta è un
 *   dato tecnico e non assegna punto).
 * - Errori fatti: tutti i `=` (ricezione, attacco, muro, battuta).
 * - Palloni attaccati: tutte le azioni di attacco, qualunque sia l'esito.
 *
 * @param {object} celle oggetto `{ ricezione, attacco, muro, battuta }`
 * @returns {{puntiFatti:number, erroriFatti:number, palloniAttaccati:number}}
 */
export function sintesiCelle(celle) {
  const vuota = cellaVuota();
  const ricezione = celle?.ricezione ?? vuota;
  const attacco = celle?.attacco ?? vuota;
  const muro = celle?.muro ?? vuota;
  const battuta = celle?.battuta ?? vuota;
  return {
    puntiFatti: attacco['#'] + muro['#'] + battuta['#'],
    erroriFatti: ricezione['='] + attacco['='] + muro['='] + battuta['='],
    palloniAttaccati: attacco.tot,
  };
}

/**
 * Statistiche complessive di un giocatore basate su tutti gli scout della
 * squadra. Le azioni vengono riconosciute dal numero di maglia e si considerano
 * solo gli scout in cui si osserva la squadra propria (le rilevazioni
 * sull'avversaria non possono essere attribuite ai nostri giocatori).
 *
 * @param {object} giocatore giocatore della rosa
 * @param {Array} scouts scout della squadra
 * @returns {{
 *   celle: object,
 *   totaliPerEsito: object,
 *   sintesi: {puntiFatti:number, erroriFatti:number, palloniAttaccati:number},
 *   azioni: number,
 *   setGiocati: number,
 *   partite: Array
 * }}
 */
export function statisticheGiocatore(giocatore, scouts = []) {
  const celle = Object.fromEntries(AZIONI.map((azione) => [azione.id, cellaVuota()]));
  const partite = [];

  (Array.isArray(scouts) ? scouts : []).forEach((scout) => {
    if (!scout || scout.squadraOsservata === 'avversaria') return;
    const azioni = (Array.isArray(scout.azioni) ? scout.azioni : []).filter((azione) =>
      azioneAppartieneAGiocatore(azione, giocatore),
    );
    if (azioni.length === 0) return;

    const cellePartita = Object.fromEntries(AZIONI.map((azione) => [azione.id, cellaVuota()]));
    const set = new Set();
    azioni.forEach((azione) => {
      const cella = cellePartita[azione.azione];
      if (!cella) return;
      cella.tot += 1;
      if (isEsito(azione.esito)) cella[azione.esito] += 1;
      set.add(Math.max(1, Number(azione.set) || 1));
    });

    const sintesi = sintesiCelle(cellePartita);
    partite.push({
      id: scout.id,
      data: scout.data,
      avversario: scout.avversario,
      luogo: scout.luogo,
      tipo: scout.tipo,
      setGiocati: set.size,
      azioni: azioni.length,
      ...sintesi,
    });

    AZIONI.forEach((azione) => {
      const cella = celle[azione.id];
      const parziale = cellePartita[azione.id];
      cella.tot += parziale.tot;
      ESITI.forEach(({ id }) => (cella[id] += parziale[id]));
    });
  });

  const totaliPerEsito = Object.fromEntries(
    ESITI.map(({ id }) => [id, AZIONI.reduce((somma, azione) => somma + celle[azione.id][id], 0)]),
  );

  return {
    celle,
    totaliPerEsito,
    sintesi: sintesiCelle(celle),
    azioni: AZIONI.reduce((somma, azione) => somma + celle[azione.id].tot, 0),
    setGiocati: partite.reduce((somma, partita) => somma + partita.setGiocati, 0),
    partite: partite.sort((a, b) => String(b.data).localeCompare(String(a.data))),
  };
}

/**
 * Ordina un elenco di numeri di maglia secondo l'ordine personalizzato salvato
 * nello scout: chi è nell'ordine segue quella sequenza, gli altri (numeri nuovi
 * o non presenti) restano in coda in ordine numerico crescente.
 *
 * @param {number[]} numeri numeri da ordinare
 * @param {number[]|undefined} ordine ordine personalizzato (`scout.ordineGiocatori`)
 */
export function ordinaNumeri(numeri, ordine) {
  const elenco = [...numeri];
  if (!Array.isArray(ordine) || ordine.length === 0) return elenco.sort((a, b) => a - b);
  const posizione = new Map(ordine.map((numero, index) => [numero, index]));
  const valore = (numero) =>
    posizione.has(numero) ? posizione.get(numero) : Number.MAX_SAFE_INTEGER;
  return elenco.sort((a, b) => valore(a) - valore(b) || a - b);
}

/**
 * Riepilogo parziale dello scout: una riga per ogni convocato della squadra
 * (più ogni numero che ha registrato azioni), con i conteggi per azione ed esito.
 *
 * @param {object} scout record scout
 * @param {Array} giocatori rosa della squadra che possiede lo scout
 * @param {number|null} [setN] se indicato, considera solo le azioni di quel set
 * @returns {{ righe: Array, totali: object, totaliPerEsito: object }}
 */
export function costruisciRiepilogo(scout, giocatori, setN = null) {
  const osservaRosa = scout.squadraOsservata === 'propria';
  const { rosa, perId, perNumero } = mappaRosa(giocatori);
  const azioni =
    setN === null || setN === undefined
      ? scout.azioni
      : scout.azioni.filter((azione) => Number(azione.set) === Number(setN));

  // Chi compare: la rosa convocata (se scoutizziamo la nostra squadra)
  // + ogni giocatore/numero che ha registrato azioni.
  const voci = new Map();
  const assicuraVoce = (chiave, numero, nome = '', giocatoreId = undefined) => {
    if (!voci.has(chiave)) {
      voci.set(chiave, {
        numero: Number(numero),
        nome,
        ...(giocatoreId ? { giocatoreId } : {}),
        celle: Object.fromEntries(AZIONI.map((azione) => [azione.id, cellaVuota()])),
      });
    }
    return voci.get(chiave);
  };

  if (osservaRosa) {
    giocatoriConvocati(rosa, scout).forEach((giocatore) => {
      assicuraVoce(
        chiaveGiocatore(giocatore),
        giocatore.numeroMaglia,
        `${giocatore.nome ?? ''} ${giocatore.cognome ?? ''}`.trim(),
        giocatore.id ? String(giocatore.id) : undefined,
      );
    });
  }

  azioni.forEach((azione) => {
    const giocatore = osservaRosa ? giocatoreDaAzione(azione, perId, perNumero) : null;
    const voce = giocatore
      ? assicuraVoce(
          chiaveGiocatore(giocatore),
          giocatore.numeroMaglia,
          `${giocatore.nome ?? ''} ${giocatore.cognome ?? ''}`.trim(),
          giocatore.id ? String(giocatore.id) : undefined,
        )
      : assicuraVoce(
          osservaRosa && azione.giocatoreId
            ? `id:${azione.giocatoreId}`
            : `num:${Number(azione.numero)}`,
          azione.numero,
          '',
          osservaRosa && azione.giocatoreId ? String(azione.giocatoreId) : undefined,
        );
    const cella = voce.celle[azione.azione];
    if (!cella) return;
    cella.tot += 1;
    if (isEsito(azione.esito)) cella[azione.esito] += 1;
  });

  const ordine = Array.isArray(scout?.ordineGiocatori) ? scout.ordineGiocatori : [];
  const posizione = new Map(ordine.map((numero, index) => [Number(numero), index]));
  const pesoOrdine = (numero) =>
    posizione.has(numero) ? posizione.get(numero) : Number.MAX_SAFE_INTEGER;

  const righe = [...voci.values()]
    .sort((a, b) => pesoOrdine(a.numero) - pesoOrdine(b.numero) || a.numero - b.numero)
    .map((voce) => {
      const tot = AZIONI.reduce((somma, azione) => somma + voce.celle[azione.id].tot, 0);
      // Totali della riga per esito: mantenuti per le sintesi statistiche.
      const perEsito = Object.fromEntries(
        ESITI.map(({ id }) => [
          id,
          AZIONI.reduce((somma, azione) => somma + voce.celle[azione.id][id], 0),
        ]),
      );
      return {
        numero: voce.numero,
        nome: voce.nome,
        ...(voce.giocatoreId ? { giocatoreId: voce.giocatoreId } : {}),
        celle: voce.celle,
        tot,
        perEsito,
      };
    });

  const totali = Object.fromEntries(AZIONI.map((azione) => [azione.id, cellaVuota()]));
  righe.forEach((riga) => {
    AZIONI.forEach((azione) => {
      const cella = riga.celle[azione.id];
      const somma = totali[azione.id];
      somma.tot += cella.tot;
      ESITI.forEach(({ id }) => (somma[id] += cella[id]));
    });
  });

  const totaliPerEsito = Object.fromEntries(
    ESITI.map(({ id }) => [id, AZIONI.reduce((somma, azione) => somma + totali[azione.id][id], 0)]),
  );

  return { righe, totali, totaliPerEsito };
}

/**
 * Riepilogo cumulativo di tutti gli scout della squadra: somma le azioni di
 * ogni partita in cui si osserva la squadra propria (le rilevazioni
 * sull'avversaria non sono attribuibili ai nostri giocatori) e restituisce la
 * stessa struttura di `costruisciRiepilogo`, con una riga per ogni giocatore
 * della rosa.
 *
 * @param {Array} scouts scout della squadra
 * @param {Array} giocatori rosa della squadra
 * @returns {{ righe: Array, totali: object, totaliPerEsito: object }}
 */
export function costruisciRiepilogoCumulativo(scouts, giocatori = []) {
  const azioni = (Array.isArray(scouts) ? scouts : [])
    .filter((scout) => scout && scout.squadraOsservata !== 'avversaria')
    .flatMap((scout) => (Array.isArray(scout.azioni) ? scout.azioni : []));
  return costruisciRiepilogo({ azioni, squadraOsservata: 'propria' }, giocatori);
}

function efficienza(cella) {
  if (!cella?.tot) return null;
  return Math.round(
    ((cella['#'] + cella['+'] - cella['-'] - cella['=']) / cella.tot) * 100,
  );
}

function nomeGiocatore(giocatore, numero) {
  return (
    `${giocatore?.nome ?? ''} ${giocatore?.cognome ?? ''}`.trim() || `N. ${numero}`
  );
}

/**
 * Prime tre voci di una classifica, includendo anche gli eventuali pari merito
 * con il terzo classificato (che altrimenti resterebbero fuori).
 *
 * @param {Array} voci classifica già ordinata
 * @param {(voce:object) => number} valore valore usato per confrontare i pari merito
 */
function primiTre(voci, valore) {
  const prime = voci.slice(0, 3);
  if (prime.length < 3) return prime;
  const soglia = valore(prime[2]);
  return [...prime, ...voci.slice(3).filter((voce) => valore(voce) === soglia)];
}

/**
 * Riconoscimenti della partita: classifiche e migliori efficienze calcolate
 * sulle azioni dello scout (o sul singolo set, se indicato).
 */
export function riconoscimentiPartita(scout, giocatori = [], setN = null) {
  const azioni =
    setN === null || setN === undefined
      ? Array.isArray(scout?.azioni)
        ? scout.azioni
        : []
      : (Array.isArray(scout?.azioni) ? scout.azioni : []).filter(
          (azione) => Number(azione.set) === Number(setN),
        );
  const osservaRosa = scout?.squadraOsservata !== 'avversaria';
  const { perId, perNumero } = mappaRosa(giocatori);
  const perGiocatore = new Map();
  azioni.forEach((azione) => {
    const numeroAzione = Number(azione.numero);
    if (!numeroAzione || !isAzione(azione.azione) || !isEsito(azione.esito)) return;
    const giocatore = osservaRosa ? giocatoreDaAzione(azione, perId, perNumero) : null;
    const chiave = giocatore
      ? chiaveGiocatore(giocatore)
      : osservaRosa && azione.giocatoreId
        ? `id:${azione.giocatoreId}`
        : `num:${numeroAzione}`;
    if (!perGiocatore.has(chiave)) {
      const numero = giocatore ? Number(giocatore.numeroMaglia) : numeroAzione;
      perGiocatore.set(chiave, {
        numero,
        nome: nomeGiocatore(giocatore, numero),
        giocatore,
        celle: Object.fromEntries(AZIONI.map(({ id }) => [id, cellaVuota()])),
      });
    }
    const cella = perGiocatore.get(chiave).celle[azione.azione];
    cella.tot += 1;
    cella[azione.esito] += 1;
  });

  const voci = [...perGiocatore.values()];
  const perEfficienza = (azione, filtro) => {
    const classifica = voci
      .filter((voce) => (!filtro || filtro(voce.giocatore)) && voce.celle[azione].tot > 0)
      .map((voce) => ({
        numero: voce.numero,
        nome: voce.nome,
        efficienza: efficienza(voce.celle[azione]),
        palloni: voce.celle[azione].tot,
      }))
      .sort((a, b) => b.efficienza - a.efficienza || b.palloni - a.palloni || a.numero - b.numero);
    return primiTre(classifica, (voce) => voce.efficienza);
  };

  // Punti fatti: i `#` di attacco, muro e battuta. La ricezione perfetta resta
  // esclusa, come nella sintesi dei totali.
  const puntiFatti = (voce) =>
    voce.celle.attacco['#'] + voce.celle.muro['#'] + voce.celle.battuta['#'];
  const topPunti = primiTre(
    voci
      .map((voce) => ({
        numero: voce.numero,
        nome: voce.nome,
        punti: puntiFatti(voce),
      }))
      .filter((voce) => voce.punti > 0)
      .sort((a, b) => b.punti - a.punti || a.numero - b.numero),
    (voce) => voce.punti,
  );
  const topEfficienzaRicezione = perEfficienza(
    'ricezione',
    (giocatore) => isLibero(giocatore) || String(giocatore?.ruolo ?? '').trim().toLowerCase() === 'schiacciatore',
  );
  const topEfficienzaAttacco = perEfficienza(
    'attacco',
    (giocatore) =>
      String(giocatore?.ruolo ?? '').trim().toLowerCase() !== 'palleggiatore' &&
      !isLibero(giocatore),
  );
  const topEfficienzaBattuta = perEfficienza('battuta');
  const topAceMan = primiTre(
    voci
      .map((voce) => ({
        numero: voce.numero,
        nome: voce.nome,
        ace: voce.celle.battuta['#'],
      }))
      .filter((voce) => voce.ace > 0)
      .sort((a, b) => b.ace - a.ace || a.numero - b.numero),
    (voce) => voce.ace,
  );
  const topPericoloPubblico = primiTre(
    voci
      .map((voce) => ({
        numero: voce.numero,
        nome: voce.nome,
        errori: AZIONI.reduce((totale, { id }) => totale + voce.celle[id]['='], 0),
      }))
      .filter((voce) => voce.errori > 0)
      .sort((a, b) => b.errori - a.errori || a.numero - b.numero),
    (voce) => voce.errori,
  );

  return {
    topPunti,
    topEfficienzaRicezione,
    topEfficienzaAttacco,
    topEfficienzaBattuta,
    topAceMan,
    topPericoloPubblico,
  };
}

/** Riconoscimenti cumulativi di tutti gli scout della squadra. */
export function riconoscimentiSquadra(scouts, giocatori = []) {
  const scoutPropri = (Array.isArray(scouts) ? scouts : []).filter(
    (scout) => scout?.squadraOsservata !== 'avversaria',
  );
  const azioni = scoutPropri.flatMap((scout) => (Array.isArray(scout.azioni) ? scout.azioni : []));
  const riconoscimenti = riconoscimentiPartita({ azioni }, giocatori);
  const { rosa, perId, perNumero } = mappaRosa(giocatori);
  const giocatorePerChiave = new Map(rosa.map((giocatore) => [chiaveGiocatore(giocatore), giocatore]));
  const panchine = new Map(rosa.map((giocatore) => [chiaveGiocatore(giocatore), 0]));
  scoutPropri.forEach((scout) => {
    const convocati = giocatoriConvocati(rosa, scout);
    const rilevati = new Set();
    (Array.isArray(scout.azioni) ? scout.azioni : []).forEach((azione) => {
      const giocatore = giocatoreDaAzione(azione, perId, perNumero);
      if (giocatore) rilevati.add(chiaveGiocatore(giocatore));
    });
    convocati.forEach((giocatore) => {
      const chiave = chiaveGiocatore(giocatore);
      if (panchine.has(chiave) && !rilevati.has(chiave)) {
        panchine.set(chiave, panchine.get(chiave) + 1);
      }
    });
  });
  const panchinari = [...panchine.entries()]
    .map(([chiave, partite]) => {
      const giocatore = giocatorePerChiave.get(chiave);
      const numero = Number(giocatore?.numeroMaglia) || 0;
      return {
        numero,
        nome: nomeGiocatore(giocatore, numero),
        partite,
      };
    })
    .filter((voce) => voce.partite > 0)
    .sort((a, b) => b.partite - a.partite || a.numero - b.numero);
  return {
    ...riconoscimenti,
    // Come le altre classifiche, mostra i primi tre (con eventuali pari merito).
    topPanchinaro: primiTre(panchinari, (voce) => voce.partite),
  };
}
