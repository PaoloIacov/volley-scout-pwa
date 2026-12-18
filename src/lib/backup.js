import { getGiocatori, getTuttiGiocatori, setTuttiGiocatori } from '../services/giocatori.js';
import { getTuttePartite, setTuttePartite } from '../services/calendario.js';
import { collegaGiocatoriAgliScout, getTuttiScout, setTuttiScout } from '../services/scout.js';
import { getSquadraAttiva, getSquadre, salvaSquadra, setSquadre } from '../services/squadre.js';
import { getUtenti, notificaAuth, setUtenti } from '../services/auth.js';
import { getFanta, setFanta } from '../services/fanta.js';
import { getImpostazioni, setImpostazioni } from '../services/impostazioni.js';

export const BACKUP_KEYS = [
  'squadre',
  'giocatori',
  'partite',
  'scout',
  'utenti',
  'fanta',
  'impostazioni',
];

/** Costruisce il JSON completo dell'app (inclusi utenti di login e dati Fantavolley). */
export function buildBackup(settingsOverride = null) {
  return {
    version: 4,
    esportatoIl: new Date().toISOString(),
    squadre: getSquadre(),
    squadraAttiva: getSquadraAttiva()?.id ?? null,
    giocatori: getTuttiGiocatori(),
    partite: getTuttePartite(),
    scout: getTuttiScout(),
    utenti: getUtenti(),
    fanta: getFanta(),
    impostazioni: settingsOverride ?? getImpostazioni(),
  };
}

/** Valida e normalizza il payload letto da un file JSON o da Google Drive. */
export function parseBackupData(data) {
  if (!data || data.__invalid) return null;
  if (Array.isArray(data)) {
    return { giocatori: data };
  }
  if (typeof data !== 'object') return null;

  const payload = {};
  if (Array.isArray(data.squadre)) {
    payload.squadre = data.squadre;
    if (data.squadraAttiva) payload.squadraAttiva = data.squadraAttiva;
  }
  if (Array.isArray(data.giocatori)) payload.giocatori = data.giocatori;
  if (Array.isArray(data.partite)) payload.partite = data.partite;
  if (Array.isArray(data.scout)) payload.scout = data.scout;
  if (Array.isArray(data.utenti)) payload.utenti = data.utenti;
  if (data.fanta && typeof data.fanta === 'object' && !Array.isArray(data.fanta)) {
    payload.fanta = data.fanta;
  }
  if (data.impostazioni && typeof data.impostazioni === 'object') {
    payload.impostazioni = data.impostazioni;
  }

  return Object.keys(payload).length > 0 ? payload : null;
}

/** Descrizione sintetica dei dati contenuti in un backup per la modale di conferma. */
export function descriviBackup(payload) {
  const parts = [];
  if (payload?.squadre) parts.push('dati squadra');
  if (payload?.giocatori) parts.push(`${payload.giocatori.length} giocatori`);
  if (payload?.partite) parts.push(`${payload.partite.length} partite`);
  if (payload?.scout) parts.push(`${payload.scout.length} scout`);
  if (payload?.utenti) parts.push(`${payload.utenti.length} utenti`);
  if (payload?.fanta) {
    const nPron = Array.isArray(payload.fanta.pronostici) ? payload.fanta.pronostici.length : 0;
    parts.push(`Fantavolley (${nPron} pronostici)`);
  }
  if (payload?.impostazioni) parts.push('il tema');
  return parts.join(', ');
}

/**
 * Applica il backup allo storage locale mantenendo il modello a squadra unica
 * e aggiornando rosa, calendario, scout, utenti, Fantavolley e impostazioni.
 */
export function applicaBackup(payload, replaceSettings = null) {
  const source = payload ?? {};
  const identita = source.impostazioni;

  if (source.squadre) {
    setSquadre(source.squadre, source.squadraAttiva ?? null);
  } else if (identita && (identita.squadra || identita.club)) {
    salvaSquadra({
      nome: identita.squadra ?? '',
      club: identita.club ?? '',
      stagione: identita.stagione ?? '',
      foto: identita.foto ?? '',
      fotoUrl: identita.fotoUrl ?? '',
    });
  }

  const unica = getSquadraAttiva();
  const attivaId = unica.id;
  // Nel modello a squadra unica, se il backup aveva più squadre tiene solo i dati
  // della squadra scelta (più eventuali record senza squadraId).
  const multiSquadre = Array.isArray(source.squadre) && source.squadre.length > 1;
  const filtraECollega = (lista) =>
    lista
      .filter((voce) => {
        if (!voce) return false;
        if (!multiSquadre) return true;
        return !voce.squadraId || voce.squadraId === attivaId;
      })
      .map((voce) => ({ ...voce, squadraId: attivaId }));

  if (source.giocatori) setTuttiGiocatori(filtraECollega(source.giocatori));
  if (source.partite) setTuttePartite(filtraECollega(source.partite));
  if (source.scout) setTuttiScout(filtraECollega(source.scout));
  if (source.giocatori || source.scout) {
    collegaGiocatoriAgliScout(attivaId, getGiocatori(attivaId));
  }
  if (source.utenti) setUtenti(source.utenti);
  if (source.fanta) setFanta(source.fanta);
  if (identita) {
    if (typeof replaceSettings === 'function') replaceSettings(identita);
    else setImpostazioni(identita);
  }

  notificaAuth();
}
