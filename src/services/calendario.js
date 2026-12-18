import { readJSON, writeJSON } from '../lib/storage.js';
import { parseDate, toISO, toItalianDate } from '../lib/dates.js';

const STORAGE_KEY = 'partite';

/** Identificativo univoco (con fallback dove crypto.randomUUID non esiste). */
function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Prima lettera maiuscola di ogni parola. */
function capitalize(str) {
  if (!str) return str;
  return str
    .toLowerCase()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** Normalizza la partita prima del salvataggio (id stabile, minuscolo, trim, data ISO). */
function normalizePartita(partita) {
  return {
    ...partita,
    id: partita.id ? String(partita.id) : newId(),
    avversario: String(partita.avversario ?? '').toLowerCase().trim(),
    luogo: String(partita.luogo ?? '').toLowerCase().trim(),
    data: toISO(partita.data),
    orarioInizio: String(partita.orarioInizio ?? '').trim(),
    tipo: partita.tipo === 'amichevole' ? 'amichevole' : 'campionato',
  };
}

/** Prepara la partita per la visualizzazione (data in formato italiano). */
function formatPartita(partita) {
  return {
    ...partita,
    id: String(partita.id),
    avversario: capitalize(partita.avversario ?? ''),
    luogo: capitalize(partita.luogo ?? ''),
    data: toItalianDate(partita.data),
  };
}

/**
 * Tutte le partite salvate. Le partite preesistenti senza `id` ricevono un
 * identificativo stabile al primo accesso, così pronostici Fantavolley e scout
 * possono collegarsi in modo affidabile.
 */
function tutte() {
  const raw = readJSON(STORAGE_KEY, []);
  const lista = Array.isArray(raw) ? raw.filter(Boolean) : [];
  let mancanoId = false;
  const conId = lista.map((partita) => {
    if (partita.id) return partita;
    mancanoId = true;
    return { ...partita, id: newId() };
  });
  if (mancanoId) writeJSON(STORAGE_KEY, conId);
  return conId;
}

/**
 * Calendario della squadra, ordinato per data crescente e pronto per la
 * visualizzazione. Ogni voce include `id` e `dataISO`.
 */
export function getPartite(squadraId) {
  return tutte()
    .filter((partita) => !squadraId || partita.squadraId === squadraId)
    .map((p) => ({ ...formatPartita(p), dataISO: toISO(p.data) }))
    .sort((a, b) => parseDate(a.dataISO).getTime() - parseDate(b.dataISO).getTime());
}

/** Singola partita per id, oppure `null`. */
export function getPartita(id) {
  if (!id) return null;
  const trovata = tutte().find((p) => String(p.id) === String(id));
  return trovata ? { ...formatPartita(trovata), dataISO: toISO(trovata.data) } : null;
}

/** Salva il calendario della squadra conservando gli id delle partite esistenti. */
export function setPartite(squadraId, partite) {
  const list = Array.isArray(partite) ? partite : [];
  const normalized = [
    ...tutte().filter((partita) => squadraId && partita.squadraId !== squadraId),
    ...list.map((partita) => ({ ...normalizePartita(partita), squadraId })),
  ].sort((a, b) => parseDate(a.data).getTime() - parseDate(b.data).getTime());
  writeJSON(STORAGE_KEY, normalized);
}

/** Calendario completo (usato dal backup). */
export function getTuttePartite() {
  return tutte()
    .map((p) => ({ ...formatPartita(p), dataISO: toISO(p.data) }))
    .sort((a, b) => parseDate(a.dataISO).getTime() - parseDate(b.dataISO).getTime());
}

/** Sostituisce l'intero calendario (usato dall'import del backup). */
export function setTuttePartite(partite) {
  const list = Array.isArray(partite) ? partite : [];
  const normalized = list
    .filter(Boolean)
    .map(normalizePartita)
    .sort((a, b) => parseDate(a.data).getTime() - parseDate(b.data).getTime());
  writeJSON(STORAGE_KEY, normalized);
}
