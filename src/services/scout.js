import { readJSON, writeJSON } from '../lib/storage.js';
import { toISO } from '../lib/dates.js';
import { TITOLARI, isAzione, isEsito } from '../lib/scout-stats.js';

const STORAGE_KEY = 'scout';

/** Numero massimo di set tracciabili in una partita. */
export const SET_MASSIMO = 5;

/** Identificativo univoco (con fallback dove crypto.randomUUID non esiste). */
function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isList(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function num(value, max = 999) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return 0;
  return Math.min(Math.max(parsed, 0), max);
}

function normalizeAzione(voce) {
  if (!voce || !num(voce.numero)) return null;
  if (!isAzione(voce.azione) || !isEsito(voce.esito)) return null;
  const giocatoreId = voce.giocatoreId ? String(voce.giocatoreId).trim() : '';
  return {
    id: voce.id ? String(voce.id) : newId(),
    ts: Number(voce.ts) || Date.now(),
    set: Math.max(1, Number(voce.set) || 1),
    numero: num(voce.numero),
    ...(giocatoreId ? { giocatoreId } : {}),
    azione: voce.azione,
    esito: voce.esito,
  };
}

function normalizeSet(voce, indice) {
  return {
    n: Math.max(1, Number(voce?.n) || indice + 1),
    nostro: num(voce?.nostro),
    loro: num(voce?.loro),
  };
}

/** Evento senza giocatore: errore generico o errore avversario. */
function normalizeEvento(voce) {
  if (!voce) return null;
  return {
    id: voce.id ? String(voce.id) : newId(),
    ts: Number(voce.ts) || Date.now(),
    set: Math.max(1, Number(voce.set) || 1),
  };
}

/** Numeri convocati: assenti o vuoti = tutta la rosa. */
function normalizeConvocati(value) {
  if (!Array.isArray(value)) return undefined;
  const numeri = [...new Set(value.map((n) => num(n)).filter((n) => n > 0))];
  return numeri.length > 0 ? numeri : undefined;
}

/** Identificativi stabili dei giocatori convocati (undefined = tutta la rosa). */
function normalizeIdList(value) {
  if (!Array.isArray(value)) return undefined;
  const ids = [...new Set(value.map((id) => String(id ?? '').trim()).filter(Boolean))];
  return ids.length > 0 ? ids : undefined;
}

function normalizeInCampo(value) {
  if (!Array.isArray(value)) return undefined;
  const numeri = [...new Set(value.map((n) => num(n)).filter((n) => n > 0))];
  return numeri.length > 0 ? numeri : undefined;
}

/** Ordine personalizzato dei giocatori (numeri di maglia), se definito. */
function normalizeOrdine(value) {
  if (!Array.isArray(value)) return undefined;
  const numeri = [...new Set(value.map((n) => num(n)).filter((n) => n > 0))];
  return numeri.length > 0 ? numeri : undefined;
}

/** Formazioni per set: `[{ set, numeri }]`, al massimo 6 movimento + 2 liberi per set. */
function normalizeFormazioni(value) {
  if (!Array.isArray(value)) return undefined;
  const perSet = new Map();
  value.forEach((voce) => {
    const set = Math.max(1, Number(voce?.set) || 1);
    const numeri = [
      ...new Set(
        (Array.isArray(voce?.numeri) ? voce.numeri : [])
          .map((n) => num(n))
          .filter((n) => n > 0),
      ),
    ].slice(0, TITOLARI);
    if (numeri.length > 0) perSet.set(set, numeri);
  });
  if (perSet.size === 0) return undefined;
  return [...perSet.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([set, numeri]) => ({ set, numeri }));
}

/** Tipo di gara: campionato (limiti convocati) o amichevole (senza limiti). */
function normalizeTipo(value) {
  return value === 'amichevole' ? 'amichevole' : 'campionato';
}

/** Normalizza il record scout prima del salvataggio. */
function normalizeScout(scout) {
  const sets = isList(scout?.sets).map(normalizeSet);
  const partitaId = String(scout?.partitaId ?? '').trim();
  return {
    id: scout?.id ? String(scout.id) : newId(),
    squadraId: scout?.squadraId ?? '',
    /** Collegamento alla partita del calendario (per Fantavolley). */
    ...(partitaId ? { partitaId } : {}),
    /** True quando lo scout è concluso e i punti Fantavolley possono essere calcolati. */
    completato: Boolean(scout?.completato),
    /** Data della gara in ISO. */
    data: toISO(scout?.data) || '',
    orarioInizio: String(scout?.orarioInizio ?? '').trim(),
    avversario: String(scout?.avversario ?? '').trim(),
    luogo: String(scout?.luogo ?? '').trim(),
    /** Tipo di gara: campionato o amichevole. */
    tipo: normalizeTipo(scout?.tipo),
    /** Quale delle due squadre si sta osservando. */
    squadraOsservata: scout?.squadraOsservata === 'avversaria' ? 'avversaria' : 'propria',
    /** Numeri convocati alla gara (undefined = tutta la rosa). */
    convocati: normalizeConvocati(scout?.convocati),
    /** Identificativi stabili dei convocati (sopravvivono ai cambi di numero di maglia). */
    convocatiIds: normalizeIdList(scout?.convocatiIds),
    /** Numeri attualmente in campo (undefined = formazione predefinita). */
    inCampo: normalizeInCampo(scout?.inCampo),
    /** Titolari scelti all'inizio di ogni set: `[{ set, numeri }]`. */
    formazioni: normalizeFormazioni(scout?.formazioni),
    /** Ordine con cui elencare i giocatori (undefined = per numero di maglia). */
    ordineGiocatori: normalizeOrdine(scout?.ordineGiocatori),
    setCorrente: Math.max(1, Number(scout?.setCorrente) || 1),
    sets: sets.length > 0 ? sets : [normalizeSet(null, 0)],
    azioni: isList(scout?.azioni).map(normalizeAzione).filter(Boolean),
    /** Errori generici: punto avversario senza giocatore. */
    generici: isList(scout?.generici).map(normalizeEvento).filter(Boolean),
    /** Errori avversari: punto nostro senza giocatore. */
    erroriAvversari: isList(scout?.erroriAvversari).map(normalizeEvento).filter(Boolean),
    aggiornato: Number(scout?.aggiornato) || Date.now(),
  };
}

function tutti() {
  return isList(readJSON(STORAGE_KEY, []));
}

/** Scout della squadra, ordinati per data decrescente (poi per ultimo aggiornamento). */
export function getScoutList(squadraId) {
  return tutti()
    .filter((scout) => scout.squadraId === squadraId)
    .map((scout) => normalizeScout(scout))
    .sort((a, b) => b.data.localeCompare(a.data) || b.aggiornato - a.aggiornato);
}

/** Singolo scout per id, oppure `null`. */
export function getScout(id) {
  if (!id) return null;
  const found = tutti().find((scout) => scout.id === id);
  return found ? normalizeScout(found) : null;
}

/** Crea e salva un nuovo scout, restituendo il record pronto. */
export function creaScout(dati) {
  const scout = normalizeScout({
    ...dati,
    id: undefined,
    azioni: [],
    generici: [],
    erroriAvversari: [],
    sets: null,
  });
  const list = tutti();
  list.push(scout);
  writeJSON(STORAGE_KEY, list);
  return scout;
}

/** Sostituisce lo scout per id (o lo accoda se mancante), con timestamp aggiornato. */
export function salvaScout(scout) {
  const normalized = normalizeScout({ ...scout, aggiornato: Date.now() });
  const list = tutti();
  const index = list.findIndex((voce) => voce.id === normalized.id);
  if (index >= 0) list[index] = normalized;
  else list.push(normalized);
  writeJSON(STORAGE_KEY, list);
  return normalized;
}

/** Elimina lo scout per id. */
export function eliminaScout(id) {
  writeJSON(
    STORAGE_KEY,
    tutti().filter((scout) => scout.id !== id),
  );
}

/** Imposta lo stato completato di uno scout e restituisce lo scout aggiornato. */
export function setScoutCompletato(id, completato) {
  const scout = getScout(id);
  if (!scout) return null;
  return salvaScout({ ...scout, completato: Boolean(completato) });
}

/** Tutti gli scout di tutte le squadre (usato dal backup completo). */
export function getTuttiScout() {
  return tutti().map(normalizeScout);
}

/** Sostituisce l'elenco completo degli scout (usato dall'import del backup). */
export function setTuttiScout(scouts) {
  const list = isList(scouts).map(normalizeScout);
  writeJSON(STORAGE_KEY, list);
  return list;
}

/**
 * Associa in modo stabile gli id dei giocatori della rosa agli scout della
 * squadra propria che hanno ancora solo il numero di maglia (azioni e
 * convocati). Va chiamata prima di cambiare il numero di maglia di un
 * giocatore così i suoi dati storici restano collegati al profilo.
 */
export function collegaGiocatoriAgliScout(squadraId, giocatori) {
  const rosa = Array.isArray(giocatori) ? giocatori.filter((g) => g?.id) : [];
  if (!squadraId || rosa.length === 0) return;
  const perNumero = new Map(rosa.map((g) => [Number(g.numeroMaglia), String(g.id)]));
  const lista = tutti();
  let modificato = false;

  const aggiornata = lista.map((raw) => {
    const scout = normalizeScout(raw);
    if (scout.squadraId !== squadraId || scout.squadraOsservata === 'avversaria') return raw;

    let scoutModificato = false;
    const azioni = scout.azioni.map((azione) => {
      if (azione.giocatoreId) return azione;
      const id = perNumero.get(Number(azione.numero));
      if (!id) return azione;
      scoutModificato = true;
      return { ...azione, giocatoreId: id };
    });

    let convocatiIds = scout.convocatiIds;
    if (!convocatiIds && Array.isArray(scout.convocati) && scout.convocati.length > 0) {
      const ids = [
        ...new Set(scout.convocati.map((n) => perNumero.get(Number(n))).filter(Boolean)),
      ];
      if (ids.length > 0) {
        convocatiIds = ids;
        scoutModificato = true;
      }
    }

    if (!scoutModificato) return raw;
    modificato = true;
    return { ...scout, azioni, ...(convocatiIds ? { convocatiIds } : {}) };
  });

  if (modificato) writeJSON(STORAGE_KEY, aggiornata);
}
