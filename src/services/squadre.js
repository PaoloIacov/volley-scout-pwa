import { readJSON, writeJSON } from '../lib/storage.js';
import { TEMI } from './impostazioni.js';

const STORAGE_KEY = 'squadre';
const ACTIVE_KEY = 'squadraAttiva';
const GIOCATORI_KEY = 'giocatori';
const PARTITE_KEY = 'partite';
const SCOUT_KEY = 'scout';
const IMPOSTAZIONI_KEY = 'impostazioni';

export const DEFAULT_SQUADRA_ID = 'hitora-banzai';

/** Testo trimmato, o stringa vuota. */
function text(value) {
  return String(value ?? '').trim();
}

function isList(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

/** Squadra predefinita di Hitora Banzai. */
export function squadraDefault() {
  return {
    id: DEFAULT_SQUADRA_ID,
    nome: 'Hitora Banzai',
    club: 'Hitora Banzai',
    stagione: '',
    foto: '',
    fotoUrl: '',
  };
}

/** Normalizza la squadra prima del salvataggio. */
function normalizeSquadra(squadra) {
  const nome = text(squadra?.nome) || 'Hitora Banzai';
  return {
    id: squadra?.id ? String(squadra.id) : DEFAULT_SQUADRA_ID,
    nome,
    club: text(squadra?.club),
    stagione: text(squadra?.stagione),
    /** Immagine caricata dal dispositivo (data URL). */
    foto: text(squadra?.foto),
    /** URL esterno, usato se `foto` è vuoto. */
    fotoUrl: text(squadra?.fotoUrl),
  };
}

/* Notifiche: header e pagine si aggiornano quando cambiano i dati della squadra. */
let versione = 0;
const ascoltatori = new Set();

export function subscribeSquadre(ascoltatore) {
  ascoltatori.add(ascoltatore);
  return () => ascoltatori.delete(ascoltatore);
}

export function getVersioneSquadre() {
  return versione;
}

function notifica() {
  versione += 1;
  ascoltatori.forEach((ascoltatore) => ascoltatore());
}

/**
 * Restituisce l'unica squadra dell'app. Se lo storage è vuoto, inizializza
 * automaticamente "Hitora Banzai" così l'app è subito pronta.
 */
export function getSquadraAttiva() {
  const raw = isList(readJSON(STORAGE_KEY, [])).map(normalizeSquadra);
  if (raw.length === 0) {
    const def = squadraDefault();
    writeJSON(STORAGE_KEY, [def]);
    writeJSON(ACTIVE_KEY, def.id);
    return def;
  }
  const activeId = readJSON(ACTIVE_KEY, null);
  return raw.find((s) => s.id === activeId) ?? raw[0];
}

/** Alias esplicito per il modello a squadra unica. */
export function getSquadraUnica() {
  return getSquadraAttiva();
}

/** Mantiene compatibilità con il formato backup `squadre: [squadra]`. */
export function getSquadre() {
  return [getSquadraAttiva()];
}

/** Sostituisce la squadra dall'import del backup (mantenendo solo la squadra attiva). */
export function setSquadre(squadre, preferredId = null) {
  const list = isList(squadre).map(normalizeSquadra);
  const scelta =
    (preferredId ? list.find((s) => s.id === preferredId) : null) ??
    list[0] ??
    squadraDefault();
  writeJSON(STORAGE_KEY, [scelta]);
  writeJSON(ACTIVE_KEY, scelta.id);
  notifica();
  return [scelta];
}

/** Restituisce la squadra (compatibile con chiamate `getSquadra(id)`). */
export function getSquadra(id) {
  const unica = getSquadraAttiva();
  if (!id || unica.id === id) return unica;
  return unica;
}

/** Mantiene compatibilità con backup/import. */
export function setSquadraAttiva(id) {
  const unica = getSquadraAttiva();
  writeJSON(ACTIVE_KEY, id || unica.id);
  notifica();
}

/**
 * Immagine di copertina della squadra: foto caricata o URL, oppure stringa
 * vuota (la UI mostra allora il logo HB stilizzato).
 */
export function fotoSquadra(squadra) {
  return squadra?.foto || squadra?.fotoUrl || '';
}

/**
 * Aggiorna i dati dell'unica squadra dell'app (nome, club, stagione, foto).
 */
export function salvaSquadra(squadra) {
  const corrente = getSquadraAttiva();
  const normalized = normalizeSquadra({ ...corrente, ...squadra, id: squadra?.id || corrente.id });
  writeJSON(STORAGE_KEY, [normalized]);
  writeJSON(ACTIVE_KEY, normalized.id);
  assegnaTuttiASquadra(normalized.id);
  notifica();
  return normalized;
}

/** Associa alla squadra unica eventuali giocatori, partite o scout rimasti orfani. */
function assegnaTuttiASquadra(squadraId) {
  if (!squadraId) return;
  const giocatori = isList(readJSON(GIOCATORI_KEY, []));
  const partite = isList(readJSON(PARTITE_KEY, []));
  const scouts = isList(readJSON(SCOUT_KEY, []));

  if (giocatori.some((g) => !g.squadraId)) {
    writeJSON(
      GIOCATORI_KEY,
      giocatori.map((g) => (g.squadraId ? g : { ...g, squadraId })),
    );
  }
  if (partite.some((p) => !p.squadraId)) {
    writeJSON(
      PARTITE_KEY,
      partite.map((p) => (p.squadraId ? p : { ...p, squadraId })),
    );
  }
  if (scouts.some((s) => !s.squadraId)) {
    writeJSON(
      SCOUT_KEY,
      scouts.map((s) => (s.squadraId ? s : { ...s, squadraId })),
    );
  }
}

/**
 * Migrazione verso Hitora Banzai (squadra unica):
 * 1. se esistono vecchie impostazioni con identità squadra e nessuna squadra salvata,
 *    le converte nell'unica squadra;
 * 2. se in storage c'erano più squadre, tiene quella attiva come squadra unica
 *    e conserva i relativi dati (adottando eventuali orfani);
 * 3. se non esiste nessuna squadra, inizializza Hitora Banzai;
 * 4. nelle impostazioni resta solo il tema.
 */
export function migraDati() {
  const rawImp = readJSON(IMPOSTAZIONI_KEY, null);
  const source = rawImp && typeof rawImp === 'object' && !Array.isArray(rawImp) ? rawImp : null;
  const rawSquadre = isList(readJSON(STORAGE_KEY, [])).map(normalizeSquadra);
  const activeId = readJSON(ACTIVE_KEY, null);

  let unica = null;
  if (rawSquadre.length > 0) {
    unica = rawSquadre.find((s) => s.id === activeId) ?? rawSquadre[0];
    if (rawSquadre.length > 1) {
      // Mantiene i dati della squadra attiva (più gli eventuali orfani)
      const keepId = unica.id;
      const filtra = (key) => {
        const list = isList(readJSON(key, []));
        const filtrati = list
          .filter((item) => !item.squadraId || item.squadraId === keepId)
          .map((item) => ({ ...item, squadraId: keepId }));
        writeJSON(key, filtrati);
      };
      filtra(GIOCATORI_KEY);
      filtra(PARTITE_KEY);
      filtra(SCOUT_KEY);
    }
    writeJSON(STORAGE_KEY, [unica]);
    writeJSON(ACTIVE_KEY, unica.id);
  } else {
    const identita = source
      ? {
          nome: text(source.squadra) || 'Hitora Banzai',
          club: text(source.club) || 'Hitora Banzai',
          stagione: text(source.stagione),
          foto: text(source.foto),
          fotoUrl: text(source.fotoUrl),
        }
      : squadraDefault();
    unica = normalizeSquadra(identita);
    writeJSON(STORAGE_KEY, [unica]);
    writeJSON(ACTIVE_KEY, unica.id);
  }

  assegnaTuttiASquadra(unica.id);

  if (source && Object.keys(source).some((key) => key !== 'tema')) {
    writeJSON(IMPOSTAZIONI_KEY, { tema: TEMI.includes(source.tema) ? source.tema : 'sistema' });
  }
}
