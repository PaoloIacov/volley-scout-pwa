import { readJSON, writeJSON } from '../lib/storage.js';
import { getGiocatori, getTuttiGiocatori } from './giocatori.js';
import { getSquadraAttiva } from './squadre.js';

const UTENTI_KEY = 'utenti';
const SESSIONE_KEY = 'sessioneUtente';

export const RUOLI_UTENTE = ['giocatore', 'admin'];

function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Normalizza stringhe per confronti case-insensitive e spazi multipli. */
export function normalizzaTesto(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function capitalize(str) {
  const clean = String(str ?? '').trim();
  if (!clean) return '';
  return clean
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function normalizeUtente(utente) {
  return {
    id: utente?.id ? String(utente.id) : newId(),
    username: normalizzaTesto(utente?.username),
    password: String(utente?.password ?? ''),
    nome: capitalize(utente?.nome),
    cognome: capitalize(utente?.cognome),
    ruolo: utente?.ruolo === 'admin' ? 'admin' : 'giocatore',
    ...(utente?.giocatoreId ? { giocatoreId: String(utente.giocatoreId) } : {}),
    creatoIl: utente?.creatoIl || new Date().toISOString(),
  };
}

/* Reattività: header, rotte e pagine si aggiornano a login/logout/import. */
let versione = 0;
const ascoltatori = new Set();

export function subscribeAuth(ascoltatore) {
  ascoltatori.add(ascoltatore);
  return () => ascoltatori.delete(ascoltatore);
}

export function getVersioneAuth() {
  return versione;
}

function notifica() {
  versione += 1;
  ascoltatori.forEach((ascoltatore) => ascoltatore());
}

/** Tutti gli utenti salvati (inclusi nel backup JSON completo). */
export function getUtenti() {
  const raw = readJSON(UTENTI_KEY, []);
  return Array.isArray(raw) ? raw.filter(Boolean).map(normalizeUtente) : [];
}

/** Sostituisce l'elenco utenti (usato dall'import del backup JSON). */
export function setUtenti(utenti) {
  const list = (Array.isArray(utenti) ? utenti : []).filter(Boolean).map(normalizeUtente);
  writeJSON(UTENTI_KEY, list);
  // Se l'utente in sessione non esiste più, pulisce la sessione.
  const sessioneId = readJSON(SESSIONE_KEY, null);
  if (sessioneId && !list.some((u) => u.id === sessioneId)) {
    writeJSON(SESSIONE_KEY, null);
  }
  notifica();
  return list;
}

/** Cerca nella rosa della squadra un giocatore con lo stesso nome e cognome. */
export function trovaGiocatoreInRosa(nome, cognome) {
  const n = normalizzaTesto(nome);
  const c = normalizzaTesto(cognome);
  if (!n || !c) return null;
  const squadra = getSquadraAttiva();
  const rosa = squadra ? getGiocatori(squadra.id) : getTuttiGiocatori();
  return (
    rosa.find(
      (g) => normalizzaTesto(g.nome) === n && normalizzaTesto(g.cognome) === c,
    ) ?? null
  );
}

/** Restituisce l'utente attualmente loggato, oppure `null`. */
export function getUtenteCorrente() {
  const sessioneId = readJSON(SESSIONE_KEY, null);
  if (!sessioneId) return null;
  const utente = getUtenti().find((u) => u.id === String(sessioneId)) ?? null;
  if (!utente) return null;
  // Se non è admin, verifica comunque che sia ancora presente nella rosa.
  if (utente.ruolo !== 'admin') {
    const giocatore = trovaGiocatoreInRosa(utente.nome, utente.cognome);
    if (!giocatore) return null;
    if (giocatore.id && utente.giocatoreId !== String(giocatore.id)) {
      return { ...utente, giocatoreId: String(giocatore.id) };
    }
  }
  return utente;
}

/** Giocatore della rosa collegato a un utente (se presente). */
export function giocatorePerUtente(utente) {
  if (!utente) return null;
  const squadra = getSquadraAttiva();
  const rosa = squadra ? getGiocatori(squadra.id) : getTuttiGiocatori();
  if (utente.giocatoreId) {
    const byId = rosa.find((g) => String(g.id) === String(utente.giocatoreId));
    if (byId) return byId;
  }
  return trovaGiocatoreInRosa(utente.nome, utente.cognome);
}

/**
 * Registra un nuovo account (sempre con ruolo predefinito `giocatore`).
 * Richiede che nome e cognome corrispondano a un giocatore presente nella rosa.
 */
export function registraUtente({ username, password, nome, cognome }) {
  const userNorm = normalizzaTesto(username);
  const pass = String(password ?? '');
  const nomeClean = capitalize(nome);
  const cognomeClean = capitalize(cognome);

  if (userNorm.length < 3) {
    return { ok: false, error: 'Lo username deve avere almeno 3 caratteri.' };
  }
  if (pass.length < 4) {
    return { ok: false, error: 'La password deve avere almeno 4 caratteri.' };
  }
  if (normalizzaTesto(nomeClean).length < 2 || normalizzaTesto(cognomeClean).length < 2) {
    return { ok: false, error: 'Inserisci sia nome che cognome (almeno 2 caratteri ciascuno).' };
  }

  const utenti = getUtenti();
  if (utenti.some((u) => u.username === userNorm)) {
    return { ok: false, error: 'Questo username è già registrato.' };
  }

  const giocatore = trovaGiocatoreInRosa(nomeClean, cognomeClean);
  if (!giocatore) {
    return {
      ok: false,
      error:
        'Non fai parte della squadra: nome e cognome non corrispondono a nessun giocatore presente nella rosa.',
    };
  }

  const nuovo = normalizeUtente({
    username: userNorm,
    password: pass,
    nome: nomeClean,
    cognome: cognomeClean,
    ruolo: 'giocatore',
    giocatoreId: giocatore.id,
  });

  writeJSON(UTENTI_KEY, [...utenti, nuovo]);
  writeJSON(SESSIONE_KEY, nuovo.id);
  notifica();
  return { ok: true, utente: nuovo, giocatore };
}

/**
 * Effettua il login con username e password.
 * Verifica che l'utente corrisponda a un giocatore in rosa (salvo ruolo `admin`).
 */
export function accediUtente({ username, password }) {
  const userNorm = normalizzaTesto(username);
  const pass = String(password ?? '');

  if (!userNorm || !pass) {
    return { ok: false, error: 'Inserisci username e password.' };
  }

  const utenti = getUtenti();
  const index = utenti.findIndex((u) => u.username === userNorm);
  if (index < 0 || utenti[index].password !== pass) {
    return { ok: false, error: 'Username o password non validi.' };
  }

  const utente = utenti[index];
  const giocatore = trovaGiocatoreInRosa(utente.nome, utente.cognome);

  if (utente.ruolo !== 'admin' && !giocatore) {
    return {
      ok: false,
      error:
        'Non fai parte della squadra: il tuo nome e cognome non risultano nella rosa attuale.',
    };
  }

  // Aggiorna giocatoreId se disponibile così resta sempre collegato
  const aggiornato =
    giocatore?.id && utente.giocatoreId !== String(giocatore.id)
      ? { ...utente, giocatoreId: String(giocatore.id) }
      : utente;
  if (aggiornato !== utente) {
    const next = [...utenti];
    next[index] = aggiornato;
    writeJSON(UTENTI_KEY, next);
  }

  writeJSON(SESSIONE_KEY, aggiornato.id);
  notifica();
  return { ok: true, utente: aggiornato, giocatore };
}

/** Effettua il logout sul dispositivo corrente. */
export function esciUtente() {
  writeJSON(SESSIONE_KEY, null);
  notifica();
}

/** Crea o aggiorna un utente (uso admin). */
export function salvaUtente(dati) {
  const utenti = getUtenti();
  const normalized = normalizeUtente(dati);
  if (!normalized.username) {
    return { ok: false, error: 'Username obbligatorio.' };
  }
  const duplicato = utenti.find(
    (u) => u.username === normalized.username && u.id !== normalized.id,
  );
  if (duplicato) {
    return { ok: false, error: 'Esiste già un altro utente con questo username.' };
  }
  const giocatore = trovaGiocatoreInRosa(normalized.nome, normalized.cognome);
  const finale = giocatore?.id
    ? { ...normalized, giocatoreId: String(giocatore.id) }
    : normalized;
  const index = utenti.findIndex((u) => u.id === finale.id);
  const next = index >= 0 ? utenti.map((u, i) => (i === index ? finale : u)) : [...utenti, finale];
  writeJSON(UTENTI_KEY, next);
  notifica();
  return { ok: true, utente: finale };
}

/** Cambia il ruolo (`giocatore` | `admin`) di un utente (uso admin). */
export function aggiornaRuoloUtente(id, ruolo) {
  const utenti = getUtenti();
  const next = utenti.map((u) =>
    u.id === String(id) ? { ...u, ruolo: ruolo === 'admin' ? 'admin' : 'giocatore' } : u,
  );
  writeJSON(UTENTI_KEY, next);
  notifica();
}

/** Elimina un utente per id (uso admin). */
export function eliminaUtente(id) {
  const target = String(id);
  writeJSON(
    UTENTI_KEY,
    getUtenti().filter((u) => u.id !== target),
  );
  if (String(readJSON(SESSIONE_KEY, '')) === target) {
    writeJSON(SESSIONE_KEY, null);
  }
  notifica();
}

/** Forza il ricalcolo dello stato auth (es. dopo modifiche alla rosa o import backup). */
export function notificaAuth() {
  notifica();
}
