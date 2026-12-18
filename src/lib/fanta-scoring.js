import {
  costruisciRiepilogo,
  formazioneDelSet,
  formazionePredefinita,
  giocatoriConvocati,
  liberiConvocati,
  sintesiCelle,
} from './scout-stats.js';

/**
 * Schema punteggi Fantavolley centralizzato.
 * Cifre simboliche (1 punto per ogni voce beccata): basta modificare questi
 * numeri (o regolarli dal pannello Admin) per adottare lo schema definitivo.
 */
export const REGOLE_PUNTI_FANTA_DEFAULT = {
  /** Punti per ogni titolare del 1° set indovinato nella formazione (max 7). */
  titolareIndovinato: 1,
  /** Eventuale bonus extra se vengono indovinati tutti e 7 i titolari. */
  bonusFormazioneCompleta: 0,
  /** Punti per aver indovinato il miglior marcatore (attacco + muro + battuta). */
  marcatore: 1,
  /** Punti per aver indovinato il risultato esatto della gara (es. 3-2 Sconfitta). */
  risultatoEsatto: 1,
  /** Eventuali punti per aver preso almeno Vittoria/Sconfitta senza risultato esatto. */
  esitoPartita: 0,
  /** Punti per aver indovinato il top Pericolo Pubblico (più errori `=`). */
  pericoloPubblico: 1,
  /** Punti per il Jolly convalidato manualmente dall'admin. */
  jolly: 1,
};

/** I 7 ruoli della Formazione fantatitolari (6 di movimento + 1 libero). */
export const SLOT_FORMAZIONE = [
  { id: 'centrale1', label: 'Centrale 1', whatsappLabel: 'Centrale', ruoloPreferito: 'Centrale' },
  { id: 'centrale2', label: 'Centrale 2', whatsappLabel: 'Centrale', ruoloPreferito: 'Centrale' },
  { id: 'banda1', label: 'Banda 1', whatsappLabel: 'Banda', ruoloPreferito: 'Schiacciatore' },
  { id: 'banda2', label: 'Banda 2', whatsappLabel: 'Banda', ruoloPreferito: 'Schiacciatore' },
  { id: 'opposto', label: 'Opposto', whatsappLabel: 'Opposto', ruoloPreferito: 'Opposto' },
  { id: 'palleggio', label: 'Palleggio', whatsappLabel: 'Palleggio', ruoloPreferito: 'Palleggiatore' },
  { id: 'libero', label: 'Libero', whatsappLabel: 'Libero', ruoloPreferito: 'Libero' },
];

/** Possibili risultati finali di gara (al meglio dei 5 set). */
export const RISULTATI_GARA = [
  { id: '3-0', label: '3-0 VITTORIA', esito: 'vittoria', nostri: 3, loro: 0 },
  { id: '3-1', label: '3-1 VITTORIA', esito: 'vittoria', nostri: 3, loro: 1 },
  { id: '3-2', label: '3-2 VITTORIA', esito: 'vittoria', nostri: 3, loro: 2 },
  { id: '2-3', label: '3-2 SCONFITTA', esito: 'sconfitta', nostri: 2, loro: 3 },
  { id: '1-3', label: '3-1 SCONFITTA', esito: 'sconfitta', nostri: 1, loro: 3 },
  { id: '0-3', label: '3-0 SCONFITTA', esito: 'sconfitta', nostri: 0, loro: 3 },
];

/** Normalizza le regole punteggi rispetto ai default. */
export function normalizeRegoleFanta(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const toNum = (key) => {
    const val = Number(src[key]);
    return Number.isFinite(val) ? val : REGOLE_PUNTI_FANTA_DEFAULT[key];
  };
  return {
    titolareIndovinato: toNum('titolareIndovinato'),
    bonusFormazioneCompleta: toNum('bonusFormazioneCompleta'),
    marcatore: toNum('marcatore'),
    risultatoEsatto: toNum('risultatoEsatto'),
    esitoPartita: toNum('esitoPartita'),
    pericoloPubblico: toNum('pericoloPubblico'),
    jolly: toNum('jolly'),
  };
}

/** Restituisce l'etichetta leggibile del risultato (es. '2-3' → '3-2 SCONFITTA'). */
export function labelRisultato(codice) {
  if (!codice) return '—';
  const trovato = RISULTATI_GARA.find((r) => r.id === codice);
  if (trovato) return trovato.label;
  const [nostri, loro] = String(codice).split('-').map(Number);
  if (!Number.isFinite(nostri) || !Number.isFinite(loro)) return String(codice);
  if (nostri > loro) return `${nostri}-${loro} VITTORIA`;
  if (loro > nostri) return `${loro}-${nostri} SCONFITTA`;
  return `${nostri}-${loro}`;
}

/** Restituisce 'vittoria' | 'sconfitta' | null da un codice risultato tipo '3-2'. */
export function esitoDaRisultato(codice) {
  if (!codice) return null;
  const [nostri, loro] = String(codice).split('-').map(Number);
  if (!Number.isFinite(nostri) || !Number.isFinite(loro)) return null;
  if (nostri > loro) return 'vittoria';
  if (loro > nostri) return 'sconfitta';
  return null;
}

function normText(v) {
  return String(v ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** Trova lo scout proprio collegato a una partita del calendario. */
export function trovaScoutPerPartita(partita, scouts = []) {
  if (!partita) return null;
  const propri = (Array.isArray(scouts) ? scouts : []).filter(
    (s) => s && s.squadraOsservata !== 'avversaria',
  );
  const byId = propri.find((s) => s.partitaId && String(s.partitaId) === String(partita.id));
  if (byId) return byId;
  const dataISO = partita.dataISO || partita.data;
  const avv = normText(partita.avversario);
  return (
    propri.find((s) => s.data === dataISO && normText(s.avversario) === avv) ?? null
  );
}

/**
 * Estrae i dati reali utili al Fantavolley da uno scout:
 * - titolari del 1° set (id giocatori)
 * - miglior/i marcatore/i (più punti tra attacco, muro e battuta; pari merito inclusi)
 * - risultato finale in set (`nostri-loro`)
 * - top pericolo pubblico (più errori `=`; pari merito inclusi)
 */
export function estraiEsitoDaScout(scout, giocatori = []) {
  if (!scout) return null;
  const rosa = Array.isArray(giocatori) ? giocatori : [];
  const perNumero = new Map(rosa.map((g) => [Number(g.numeroMaglia), String(g.id)]));

  // 1. Titolari del 1° set
  const sceltaSet1 = formazioneDelSet(scout, 1);
  let numeriSet1 = [];
  if (Array.isArray(sceltaSet1) && sceltaSet1.length > 0) {
    numeriSet1 = sceltaSet1;
  } else {
    const convocati = giocatoriConvocati(rosa, scout);
    const numeriDisp = convocati.map((g) => g.numeroMaglia);
    const hasConvocati =
      (Array.isArray(scout.convocatiIds) && scout.convocatiIds.length > 0) ||
      (Array.isArray(scout.convocati) && scout.convocati.length > 0);
    const liberi = liberiConvocati(rosa, hasConvocati ? numeriDisp : undefined);
    numeriSet1 = formazionePredefinita([...numeriDisp, ...liberi], rosa);
  }
  const titolariSet1Ids = [
    ...new Set(numeriSet1.map((n) => perNumero.get(Number(n))).filter(Boolean)),
  ];

  // 2. Riepilogo partita per Marcatore e Pericolo Pubblico
  const { righe } = costruisciRiepilogo(scout, rosa);
  const stats = righe
    .map((riga) => {
      const id = riga.giocatoreId || perNumero.get(Number(riga.numero));
      if (!id) return null;
      const sintesi = sintesiCelle(riga.celle);
      return { id: String(id), punti: sintesi.puntiFatti, errori: sintesi.erroriFatti };
    })
    .filter(Boolean);

  const maxPunti = stats.reduce((max, s) => Math.max(max, s.punti), 0);
  const marcatoriIds =
    maxPunti > 0 ? stats.filter((s) => s.punti === maxPunti).map((s) => s.id) : [];

  const maxErrori = stats.reduce((max, s) => Math.max(max, s.errori), 0);
  const pericoloPubblicoIds =
    maxErrori > 0 ? stats.filter((s) => s.errori === maxErrori).map((s) => s.id) : [];

  // 3. Risultato gara dai set
  let nostri = 0;
  let loro = 0;
  (Array.isArray(scout.sets) ? scout.sets : []).forEach((set) => {
    const n = Number(set?.nostro) || 0;
    const l = Number(set?.loro) || 0;
    if (n > l) nostri += 1;
    else if (l > n) loro += 1;
  });
  const risultato = nostri > 0 || loro > 0 ? `${nostri}-${loro}` : '';

  return {
    scoutId: scout.id,
    completato: Boolean(scout.completato),
    titolariSet1Ids,
    marcatoriIds,
    maxPunti,
    pericoloPubblicoIds,
    maxErrori,
    risultato,
    fonte: 'scout',
  };
}

/**
 * Risolve l'esito reale di una partita combinando lo scout completato
 * con eventuali override manuali inseriti dall'admin (`esitiManuali[partitaId]`).
 */
export function risolviEsitoPartita(partita, scouts = [], giocatori = [], esitiManuali = {}) {
  const manuale = esitiManuali?.[partita?.id] ?? null;
  const scout = trovaScoutPerPartita(partita, scouts);
  const daScout = scout && scout.completato ? estraiEsitoDaScout(scout, giocatori) : null;

  if (!daScout && !manuale) {
    return {
      disponibile: false,
      bloccata: Boolean(scout?.completato),
      scout,
      titolariSet1Ids: [],
      marcatoriIds: [],
      pericoloPubblicoIds: [],
      risultato: '',
      fonte: null,
    };
  }

  const base = daScout ?? {
    titolariSet1Ids: [],
    marcatoriIds: [],
    pericoloPubblicoIds: [],
    risultato: '',
  };

  const titolariSet1Ids =
    Array.isArray(manuale?.titolariSet1Ids) && manuale.titolariSet1Ids.length > 0
      ? manuale.titolariSet1Ids.map(String)
      : base.titolariSet1Ids;
  const marcatoriIds =
    Array.isArray(manuale?.marcatoriIds) && manuale.marcatoriIds.length > 0
      ? manuale.marcatoriIds.map(String)
      : base.marcatoriIds;
  const pericoloPubblicoIds =
    Array.isArray(manuale?.pericoloPubblicoIds) && manuale.pericoloPubblicoIds.length > 0
      ? manuale.pericoloPubblicoIds.map(String)
      : base.pericoloPubblicoIds;
  const risultato = manuale?.risultato || base.risultato || '';

  const disponibile = Boolean(
    daScout ||
      titolariSet1Ids.length > 0 ||
      marcatoriIds.length > 0 ||
      pericoloPubblicoIds.length > 0 ||
      risultato,
  );

  const bloccata =
    typeof manuale?.bloccata === 'boolean' ? manuale.bloccata : Boolean(scout?.completato);

  return {
    disponibile,
    bloccata,
    scout,
    titolariSet1Ids,
    marcatoriIds,
    pericoloPubblicoIds,
    risultato,
    fonte: manuale ? (daScout ? 'scout+admin' : 'admin') : 'scout',
  };
}

/**
 * Calcola il punteggio dettagliato di un singolo pronostico rispetto all'esito reale.
 * Se l'admin ha impostato `pronostico.puntiManuali`, quello prevale come `totaleFinale`.
 */
export function calcolaPunteggioPronostico(pronostico, esitoReale, regoleRaw) {
  const regole = normalizeRegoleFanta(regoleRaw);
  const calcolabile = Boolean(esitoReale?.disponibile);
  const setTitolari = new Set((esitoReale?.titolariSet1Ids ?? []).map(String));
  const setMarcatori = new Set((esitoReale?.marcatoriIds ?? []).map(String));
  const setPericolo = new Set((esitoReale?.pericoloPubblicoIds ?? []).map(String));

  // Formazione (confronto sui titolari del 1° set, conteggiando ciascun giocatore scelto una sola volta)
  const visti = new Set();
  const dettaglioFormazione = SLOT_FORMAZIONE.map((slot) => {
    const gid = pronostico?.formazione?.[slot.id] ? String(pronostico.formazione[slot.id]) : '';
    const preso = Boolean(calcolabile && gid && !visti.has(gid) && setTitolari.has(gid));
    if (gid) visti.add(gid);
    return { slotId: slot.id, giocatoreId: gid, preso };
  });
  const titolariIndovinati = dettaglioFormazione.filter((d) => d.preso).length;
  const puntiFormazione = calcolabile
    ? titolariIndovinati * regole.titolareIndovinato +
      (titolariIndovinati === SLOT_FORMAZIONE.length ? regole.bonusFormazioneCompleta : 0)
    : 0;

  // Marcatore
  const marcatorePreso = Boolean(
    calcolabile && pronostico?.marcatoreId && setMarcatori.has(String(pronostico.marcatoreId)),
  );
  const puntiMarcatore = marcatorePreso ? regole.marcatore : 0;

  // Risultato gara
  const risultatoEsatto = Boolean(
    calcolabile &&
      esitoReale?.risultato &&
      pronostico?.risultato &&
      pronostico.risultato === esitoReale.risultato,
  );
  const esitoPreso = Boolean(
    calcolabile &&
      !risultatoEsatto &&
      esitoReale?.risultato &&
      pronostico?.risultato &&
      esitoDaRisultato(pronostico.risultato) === esitoDaRisultato(esitoReale.risultato),
  );
  const puntiRisultato = risultatoEsatto
    ? regole.risultatoEsatto
    : esitoPreso
      ? regole.esitoPartita
      : 0;

  // Pericolo pubblico
  const pericoloPreso = Boolean(
    calcolabile &&
      pronostico?.pericoloPubblicoId &&
      setPericolo.has(String(pronostico.pericoloPubblicoId)),
  );
  const puntiPericolo = pericoloPreso ? regole.pericoloPubblico : 0;

  // Jolly (sempre convalidato manualmente dall'admin)
  const jollyStato = pronostico?.jollyEsito || 'in_attesa';
  const puntiJolly = jollyStato === 'verificato' ? regole.jolly : 0;

  const totaleAutomatico =
    puntiFormazione + puntiMarcatore + puntiRisultato + puntiPericolo + puntiJolly;

  const haOverrideManuale =
    pronostico?.puntiManuali !== null &&
    pronostico?.puntiManuali !== undefined &&
    pronostico?.puntiManuali !== '' &&
    Number.isFinite(Number(pronostico.puntiManuali));

  const totaleFinale = haOverrideManuale ? Number(pronostico.puntiManuali) : totaleAutomatico;

  return {
    calcolabile,
    formazione: {
      indovinati: titolariIndovinati,
      totale: SLOT_FORMAZIONE.length,
      punti: puntiFormazione,
      dettaglio: dettaglioFormazione,
    },
    marcatore: { preso: marcatorePreso, punti: puntiMarcatore },
    risultato: { presoEsatto: risultatoEsatto, presoEsito: esitoPreso, punti: puntiRisultato },
    pericoloPubblico: { preso: pericoloPreso, punti: puntiPericolo },
    jolly: { stato: jollyStato, punti: puntiJolly },
    totaleAutomatico,
    haOverrideManuale,
    totaleFinale,
  };
}

/**
 * Costruisce la classifica generale Fantavolley ordinata per punteggio totale
 * decrescente, includendo dettaglio per categoria e rettifiche manuali admin.
 */
export function costruisciClassificaFanta({
  utenti = [],
  giocatori = [],
  partite = [],
  scouts = [],
  fanta,
}) {
  const regole = normalizeRegoleFanta(fanta?.regole);
  const pronostici = Array.isArray(fanta?.pronostici) ? fanta.pronostici : [];
  const esitiManuali = fanta?.esitiManuali ?? {};
  const rettifiche = fanta?.rettificheClassifica ?? {};

  const esitiPerPartita = new Map(
    partite.map((partita) => [
      String(partita.id),
      risolviEsitoPartita(partita, scouts, giocatori, esitiManuali),
    ]),
  );

  // Raccoglie tutti gli utenti noti + eventuali utenteId presenti in pronostici/rettifiche
  const righeMap = new Map();
  const assicuraRiga = (utenteId, fallbackNome = 'Utente') => {
    const key = String(utenteId);
    if (!righeMap.has(key)) {
      const utente = utenti.find((u) => String(u.id) === key) ?? null;
      const nome = utente
        ? `${utente.nome} ${utente.cognome}`.trim() || utente.username
        : fallbackNome;
      const rettifica = rettifiche[key] ?? null;
      const puntiRettifica = Number.isFinite(Number(rettifica?.punti))
        ? Number(rettifica.punti)
        : 0;
      righeMap.set(key, {
        utenteId: key,
        nome,
        username: utente?.username ?? '',
        ruolo: utente?.ruolo ?? 'giocatore',
        pronosticiInseriti: 0,
        partiteCalcolate: 0,
        puntiFormazione: 0,
        puntiMarcatore: 0,
        puntiRisultato: 0,
        puntiPericolo: 0,
        puntiJolly: 0,
        puntiPronostici: 0,
        rettificaPunti: puntiRettifica,
        rettificaNota: String(rettifica?.nota ?? ''),
        totale: puntiRettifica,
      });
    }
    return righeMap.get(key);
  };

  utenti.forEach((u) => assicuraRiga(u.id));
  Object.keys(rettifiche).forEach((uid) => assicuraRiga(uid));

  pronostici.forEach((p) => {
    if (!p?.utenteId) return;
    const riga = assicuraRiga(p.utenteId, p.autoreNome || 'Giocatore');
    riga.pronosticiInseriti += 1;
    const esito = esitiPerPartita.get(String(p.partitaId)) ?? { disponibile: false };
    const score = calcolaPunteggioPronostico(p, esito, regole);
    if (score.calcolabile || score.jolly.punti > 0 || score.haOverrideManuale) {
      riga.partiteCalcolate += 1;
      riga.puntiFormazione += score.formazione.punti;
      riga.puntiMarcatore += score.marcatore.punti;
      riga.puntiRisultato += score.risultato.punti;
      riga.puntiPericolo += score.pericoloPubblico.punti;
      riga.puntiJolly += score.jolly.punti;
      riga.puntiPronostici += score.totaleFinale;
      riga.totale = riga.puntiPronostici + riga.rettificaPunti;
    }
  });

  const ordinata = [...righeMap.values()].sort(
    (a, b) =>
      b.totale - a.totale ||
      b.puntiJolly - a.puntiJolly ||
      b.puntiRisultato - a.puntiRisultato ||
      a.nome.localeCompare(b.nome),
  );

  // Posizioni con gestione pari merito
  let posizione = 1;
  return ordinata.map((voce, index) => {
    if (index > 0 && voce.totale < ordinata[index - 1].totale) {
      posizione = index + 1;
    }
    return { ...voce, posizione };
  });
}

/** Formatta un pronostico nel classico formato testo pronto da incollare su WhatsApp. */
export function formattaPronosticoWhatsApp(pronostico, partita, giocatori = []) {
  const mappa = new Map(
    (Array.isArray(giocatori) ? giocatori : []).map((g) => [
      String(g.id),
      `${g.nome} ${g.cognome}`.trim(),
    ]),
  );
  const nome = (id) => (id ? mappa.get(String(id)) || '—' : '—');
  const righe = [
    partita ? `Formazione fantatitolari — vs ${partita.avversario}` : 'Formazione fantatitolari',
    '',
    ...SLOT_FORMAZIONE.map(
      (slot) => `${slot.whatsappLabel}: ${nome(pronostico?.formazione?.[slot.id])}`,
    ),
    '',
    `Marcatore: ${nome(pronostico?.marcatoreId)}`,
    `Pericolo pubblico: ${nome(pronostico?.pericoloPubblicoId)}`,
    `Risultato gara: ${labelRisultato(pronostico?.risultato)}`,
    `Jolly: ${pronostico?.jolly?.trim() || '—'}`,
  ];
  return righe.join('\n');
}
