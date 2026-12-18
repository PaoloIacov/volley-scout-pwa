import { readJSON, writeJSON } from '../lib/storage.js';
import {
  REGOLE_PUNTI_FANTA_DEFAULT,
  SLOT_FORMAZIONE,
  normalizeRegoleFanta,
} from '../lib/fanta-scoring.js';

const STORAGE_KEY = 'fanta';

function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const JOLLY_ESITI = ['in_attesa', 'verificato', 'non_verificato'];

function normalizeFormazione(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return Object.fromEntries(
    SLOT_FORMAZIONE.map((slot) => [slot.id, String(src[slot.id] ?? '').trim()]),
  );
}

function normalizePronostico(p) {
  if (!p || typeof p !== 'object') return null;
  const puntiManuali =
    p.puntiManuali !== null &&
    p.puntiManuali !== undefined &&
    p.puntiManuali !== '' &&
    Number.isFinite(Number(p.puntiManuali))
      ? Number(p.puntiManuali)
      : null;

  return {
    id: p.id ? String(p.id) : newId(),
    partitaId: String(p.partitaId ?? '').trim(),
    utenteId: String(p.utenteId ?? '').trim(),
    giocatoreId: String(p.giocatoreId ?? '').trim(),
    autoreNome: String(p.autoreNome ?? '').trim(),
    formazione: normalizeFormazione(p.formazione),
    marcatoreId: String(p.marcatoreId ?? '').trim(),
    risultato: String(p.risultato ?? '').trim(),
    pericoloPubblicoId: String(p.pericoloPubblicoId ?? '').trim(),
    jolly: String(p.jolly ?? '').trim(),
    jollyEsito: JOLLY_ESITI.includes(p.jollyEsito) ? p.jollyEsito : 'in_attesa',
    puntiManuali,
    notaAdmin: String(p.notaAdmin ?? '').trim(),
    aggiornatoIl: Number(p.aggiornatoIl) || Date.now(),
  };
}

function normalizeEsitiManuali(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  Object.entries(raw).forEach(([partitaId, voce]) => {
    if (!partitaId || !voce || typeof voce !== 'object') return;
    const toIdList = (arr) =>
      Array.isArray(arr) ? [...new Set(arr.map((x) => String(x ?? '').trim()).filter(Boolean))] : [];
    out[String(partitaId)] = {
      titolariSet1Ids: toIdList(voce.titolariSet1Ids),
      marcatoriIds: toIdList(voce.marcatoriIds),
      pericoloPubblicoIds: toIdList(voce.pericoloPubblicoIds),
      risultato: String(voce.risultato ?? '').trim(),
      ...(typeof voce.bloccata === 'boolean' ? { bloccata: voce.bloccata } : {}),
    };
  });
  return out;
}

function normalizeRettifiche(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  Object.entries(raw).forEach(([utenteId, voce]) => {
    if (!utenteId || !voce || typeof voce !== 'object') return;
    const punti = Number(voce.punti);
    const nota = String(voce.nota ?? '').trim();
    if ((Number.isFinite(punti) && punti !== 0) || nota) {
      out[String(utenteId)] = {
        punti: Number.isFinite(punti) ? punti : 0,
        nota,
      };
    }
  });
  return out;
}

export function fantaDefault() {
  return {
    regole: { ...REGOLE_PUNTI_FANTA_DEFAULT },
    pronostici: [],
    esitiManuali: {},
    rettificheClassifica: {},
  };
}

export function normalizeFanta(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fantaDefault();
  return {
    regole: normalizeRegoleFanta(raw.regole),
    pronostici: (Array.isArray(raw.pronostici) ? raw.pronostici : [])
      .map(normalizePronostico)
      .filter((p) => p && p.partitaId && p.utenteId),
    esitiManuali: normalizeEsitiManuali(raw.esitiManuali),
    rettificheClassifica: normalizeRettifiche(raw.rettificheClassifica),
  };
}

let versione = 0;
const ascoltatori = new Set();

export function subscribeFanta(ascoltatore) {
  ascoltatori.add(ascoltatore);
  return () => ascoltatori.delete(ascoltatore);
}

export function getVersioneFanta() {
  return versione;
}

function notifica() {
  versione += 1;
  ascoltatori.forEach((ascoltatore) => ascoltatore());
}

/** Legge l'intero stato Fantavolley. */
export function getFanta() {
  return normalizeFanta(readJSON(STORAGE_KEY, null));
}

/** Sostituisce l'intero stato Fantavolley (usato anche dall'import backup JSON). */
export function setFanta(next) {
  const normalized = normalizeFanta(next);
  writeJSON(STORAGE_KEY, normalized);
  notifica();
  return normalized;
}

/** Salva (inserisce o aggiorna) il pronostico di un utente per una partita. */
export function salvaPronostico(dati) {
  const corrente = getFanta();
  const normalized = normalizePronostico({ ...dati, aggiornatoIl: Date.now() });
  if (!normalized || !normalized.partitaId || !normalized.utenteId) return null;

  const index = corrente.pronostici.findIndex(
    (p) =>
      p.id === normalized.id ||
      (p.partitaId === normalized.partitaId && p.utenteId === normalized.utenteId),
  );

  const pronostici = [...corrente.pronostici];
  if (index >= 0) {
    // Mantiene l'id e (se non esplicitamente passati) lo stato jolly/override esistenti
    const prev = pronostici[index];
    pronostici[index] = {
      ...normalized,
      id: prev.id,
      jollyEsito: dati.jollyEsito !== undefined ? normalized.jollyEsito : prev.jollyEsito,
      puntiManuali: dati.puntiManuali !== undefined ? normalized.puntiManuali : prev.puntiManuali,
      notaAdmin: dati.notaAdmin !== undefined ? normalized.notaAdmin : prev.notaAdmin,
    };
  } else {
    pronostici.push(normalized);
  }

  return setFanta({ ...corrente, pronostici });
}

/** Elimina un pronostico per id (uso admin). */
export function eliminaPronostico(id) {
  const corrente = getFanta();
  return setFanta({
    ...corrente,
    pronostici: corrente.pronostici.filter((p) => p.id !== String(id)),
  });
}

/** Convalida manualmente il Jolly di un pronostico (uso admin). */
export function impostaEsitoJolly(pronosticoId, jollyEsito) {
  const corrente = getFanta();
  const stato = JOLLY_ESITI.includes(jollyEsito) ? jollyEsito : 'in_attesa';
  return setFanta({
    ...corrente,
    pronostici: corrente.pronostici.map((p) =>
      p.id === String(pronosticoId) ? { ...p, jollyEsito: stato, aggiornatoIl: Date.now() } : p,
    ),
  });
}

/** Override manuale del punteggio di un singolo pronostico (uso admin). */
export function impostaOverridePronostico(pronosticoId, puntiManuali, notaAdmin = '') {
  const corrente = getFanta();
  const valore =
    puntiManuali === null || puntiManuali === undefined || puntiManuali === ''
      ? null
      : Number(puntiManuali);
  return setFanta({
    ...corrente,
    pronostici: corrente.pronostici.map((p) =>
      p.id === String(pronosticoId)
        ? {
            ...p,
            puntiManuali: Number.isFinite(valore) ? valore : null,
            notaAdmin: String(notaAdmin ?? '').trim(),
            aggiornatoIl: Date.now(),
          }
        : p,
    ),
  });
}

/** Salva o rimuove l'esito manuale di una partita (uso admin). */
export function salvaEsitoManuale(partitaId, esito) {
  const corrente = getFanta();
  const nextEsiti = { ...corrente.esitiManuali };
  if (!esito) {
    delete nextEsiti[String(partitaId)];
  } else {
    nextEsiti[String(partitaId)] = esito;
  }
  return setFanta({ ...corrente, esitiManuali: nextEsiti });
}

/** Imposta una rettifica manuale (bonus/malus) sui punti in classifica di un utente (uso admin). */
export function impostaRettificaClassifica(utenteId, punti, nota = '') {
  const corrente = getFanta();
  const next = { ...corrente.rettificheClassifica };
  const val = Number(punti) || 0;
  const notaClean = String(nota ?? '').trim();
  if (val === 0 && !notaClean) {
    delete next[String(utenteId)];
  } else {
    next[String(utenteId)] = { punti: val, nota: notaClean };
  }
  return setFanta({ ...corrente, rettificheClassifica: next });
}

/** Aggiorna lo schema punteggi Fantavolley (uso admin). */
export function salvaRegoleFanta(regole) {
  const corrente = getFanta();
  return setFanta({ ...corrente, regole: normalizeRegoleFanta(regole) });
}
