import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import { SettingsProvider } from '../components/SettingsContext.jsx';
import { ToastProvider } from '../components/Toast.jsx';
import { AuthProvider } from '../components/AuthContext.jsx';
import {
  accediUtente,
  esciUtente,
  getUtenteCorrente,
  getUtenti,
  notificaAuth,
  registraUtente,
} from '../services/auth.js';
import {
  calcolaPunteggioPronostico,
  costruisciClassificaFanta,
  estraiEsitoDaScout,
  formattaPronosticoWhatsApp,
  REGOLE_PUNTI_FANTA_DEFAULT,
} from '../lib/fanta-scoring.js';
import {
  getFanta,
  impostaEsitoJolly,
  impostaOverridePronostico,
  impostaRettificaClassifica,
  salvaPronostico,
} from '../services/fanta.js';
import { applicaBackup, buildBackup } from '../lib/backup.js';

const SQUADRA_ID = 'hitora-banzai';

const ROSA = [
  { id: 'g1', squadraId: SQUADRA_ID, nome: 'luca', cognome: 'zelinotti', numeroMaglia: 1, ruolo: 'centrale' },
  { id: 'g2', squadraId: SQUADRA_ID, nome: 'marco', cognome: 'mm', numeroMaglia: 2, ruolo: 'centrale' },
  { id: 'g3', squadraId: SQUADRA_ID, nome: 'paolo', cognome: 'napo', numeroMaglia: 3, ruolo: 'schiacciatore' },
  { id: 'g4', squadraId: SQUADRA_ID, nome: 'zio', cognome: 'rossi', numeroMaglia: 4, ruolo: 'schiacciatore' },
  { id: 'g5', squadraId: SQUADRA_ID, nome: 'fratello', cognome: 'bianchi', numeroMaglia: 5, ruolo: 'opposto' },
  { id: 'g6', squadraId: SQUADRA_ID, nome: 'fabrizio', cognome: 'verdi', numeroMaglia: 6, ruolo: 'palleggiatore' },
  { id: 'g7', squadraId: SQUADRA_ID, nome: 'daniele', cognome: 'neri', numeroMaglia: 7, ruolo: 'libero' },
  { id: 'g8', squadraId: SQUADRA_ID, nome: 'sergio', cognome: 'extra', numeroMaglia: 8, ruolo: 'schiacciatore' },
];

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(
    'squadre',
    JSON.stringify([{ id: SQUADRA_ID, nome: 'Hitora Banzai', club: 'Hitora Banzai', stagione: '2026/2027' }]),
  );
  localStorage.setItem('squadraAttiva', JSON.stringify(SQUADRA_ID));
  localStorage.setItem('giocatori', JSON.stringify(ROSA));
});

describe('autenticazione e profilazione', () => {
  it('rifiuta la registrazione se nome e cognome non sono presenti nella rosa', () => {
    const res = registraUtente({
      username: 'intruso',
      password: 'password',
      nome: 'Esterno',
      cognome: 'Sconosciuto',
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Non fai parte della squadra/i);
    expect(getUtenti()).toHaveLength(0);
  });

  it('registra come giocatore di default chi è in rosa e salva nel backup JSON', () => {
    const res = registraUtente({
      username: 'zelinotti',
      password: 'password123',
      nome: 'Luca',
      cognome: 'Zelinotti',
    });
    expect(res.ok).toBe(true);
    expect(res.utente.ruolo).toBe('giocatore');
    expect(getUtenteCorrente().username).toBe('zelinotti');

    // Simula promozione manuale a admin nel JSON e re-import del backup
    const backup = buildBackup();
    expect(backup.utenti).toHaveLength(1);
    backup.utenti[0].ruolo = 'admin';
    applicaBackup(backup);

    expect(getUtenteCorrente().ruolo).toBe('admin');
  });

  it('blocca al login un giocatore rimosso dalla rosa', () => {
    registraUtente({
      username: 'fabri',
      password: 'password123',
      nome: 'Fabrizio',
      cognome: 'Verdi',
    });
    esciUtente();

    // Rimuove Fabrizio dalla rosa
    localStorage.setItem('giocatori', JSON.stringify(ROSA.filter((g) => g.id !== 'g6')));
    const res = accediUtente({ username: 'fabri', password: 'password123' });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Non fai parte della squadra/i);
  });
});

describe('Fantavolley scoring, Jolly e override Admin', () => {
  const PARTITA = {
    id: 'p1',
    squadraId: SQUADRA_ID,
    dataISO: '2026-12-20',
    avversario: 'Volley Roma',
    tipo: 'campionato',
  };

  const SCOUT_COMPLETATO = {
    id: 'sc1',
    squadraId: SQUADRA_ID,
    partitaId: 'p1',
    completato: true,
    data: '2026-12-20',
    avversario: 'Volley Roma',
    squadraOsservata: 'propria',
    formazioni: [{ set: 1, numeri: [1, 2, 3, 4, 5, 6, 7] }],
    sets: [
      { n: 1, nostro: 25, loro: 20 },
      { n: 2, nostro: 20, loro: 25 },
      { n: 3, nostro: 25, loro: 22 },
      { n: 4, nostro: 18, loro: 25 },
      { n: 5, nostro: 13, loro: 15 },
    ],
    azioni: [
      // g2 fa 2 punti (attacco # + muro #) -> miglior marcatore
      { id: 'a1', ts: 1, set: 1, numero: 2, giocatoreId: 'g2', azione: 'attacco', esito: '#' },
      { id: 'a2', ts: 2, set: 1, numero: 2, giocatoreId: 'g2', azione: 'muro', esito: '#' },
      // g3 fa 3 errori (=) -> top pericolo pubblico
      { id: 'a3', ts: 3, set: 1, numero: 3, giocatoreId: 'g3', azione: 'attacco', esito: '=' },
      { id: 'a4', ts: 4, set: 2, numero: 3, giocatoreId: 'g3', azione: 'ricezione', esito: '=' },
      { id: 'a5', ts: 5, set: 3, numero: 3, giocatoreId: 'g3', azione: 'battuta', esito: '=' },
    ],
  };

  it('estrae esito reale dallo scout completato (titolari 1° set, marcatore, risultato, pericolo pubblico)', () => {
    const esito = estraiEsitoDaScout(SCOUT_COMPLETATO, ROSA);
    expect(esito.titolariSet1Ids).toEqual(['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7']);
    expect(esito.marcatoriIds).toEqual(['g2']);
    expect(esito.pericoloPubblicoIds).toEqual(['g3']);
    expect(esito.risultato).toBe('2-3'); // 3-2 SCONFITTA
  });

  it('assegna i punti automatici, convalida Jolly e gestisce override/rettifiche admin in classifica', () => {
    const reg = registraUtente({
      username: 'zel',
      password: 'password',
      nome: 'Luca',
      cognome: 'Zelinotti',
    });
    const uid = reg.utente.id;

    salvaPronostico({
      partitaId: 'p1',
      utenteId: uid,
      autoreNome: 'Luca Zelinotti',
      formazione: {
        centrale1: 'g1',
        centrale2: 'g2',
        banda1: 'g3',
        banda2: 'g8', // sbagliato
        opposto: 'g5',
        palleggio: 'g6',
        libero: 'g7',
      },
      marcatoreId: 'g2',
      risultato: '2-3',
      pericoloPubblicoId: 'g3',
      jolly: 'Giannini opposto e Sergio a banda',
    });

    const pron = getFanta().pronostici[0];
    const esito = { ...estraiEsitoDaScout(SCOUT_COMPLETATO, ROSA), disponibile: true };

    // Prima della convalida Jolly: 6 titolari + 1 marcatore + 1 risultato + 1 pericolo = 9 pt
    const scorePrima = calcolaPunteggioPronostico(pron, esito, REGOLE_PUNTI_FANTA_DEFAULT);
    expect(scorePrima.formazione.indovinati).toBe(6);
    expect(scorePrima.marcatore.preso).toBe(true);
    expect(scorePrima.risultato.presoEsatto).toBe(true);
    expect(scorePrima.pericoloPubblico.preso).toBe(true);
    expect(scorePrima.totaleFinale).toBe(9);

    // Convalida manuale Jolly da admin -> +1 pt (totale 10)
    impostaEsitoJolly(pron.id, 'verificato');
    let classifica = costruisciClassificaFanta({
      utenti: getUtenti(),
      giocatori: ROSA,
      partite: [PARTITA],
      scouts: [SCOUT_COMPLETATO],
      fanta: getFanta(),
    });
    expect(classifica[0].totale).toBe(10);

    // Rettifica manuale diretta classifica da admin (+5 bonus) -> totale 15
    impostaRettificaClassifica(uid, 5, 'Bonus admin');
    classifica = costruisciClassificaFanta({
      utenti: getUtenti(),
      giocatori: ROSA,
      partite: [PARTITA],
      scouts: [SCOUT_COMPLETATO],
      fanta: getFanta(),
    });
    expect(classifica[0].totale).toBe(15);

    // Override manuale diretto sul singolo pronostico (forza 20 pt) -> 20 + 5 rettifica = 25
    impostaOverridePronostico(pron.id, 20, 'Forzato da admin');
    classifica = costruisciClassificaFanta({
      utenti: getUtenti(),
      giocatori: ROSA,
      partite: [PARTITA],
      scouts: [SCOUT_COMPLETATO],
      fanta: getFanta(),
    });
    expect(classifica[0].totale).toBe(25);

    // Verifica formato WhatsApp
    const testoWA = formattaPronosticoWhatsApp(getFanta().pronostici[0], PARTITA, ROSA);
    expect(testoWA).toContain('Risultato gara: 3-2 SCONFITTA');
    expect(testoWA).toContain('Jolly: Giannini opposto e Sergio a banda');
  });
});

describe('permessi esclusivi Admin (UI sola lettura per giocatori)', () => {
  function renderAsGiocatore(path) {
    registraUtente({
      username: 'zelinotti',
      password: 'password123',
      nome: 'Luca',
      cognome: 'Zelinotti',
    });
    notificaAuth();
    return render(
      <MemoryRouter initialEntries={[path]}>
        <SettingsProvider>
          <ToastProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </ToastProvider>
        </SettingsProvider>
      </MemoryRouter>,
    );
  }

  it('nasconde aggiunta, importazione, modifica ed eliminazione su rosa e profilo giocatore', () => {
    renderAsGiocatore('/squadra');
    expect(screen.getByRole('heading', { name: 'Rosa squadra' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nuovo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Importa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Elimina' })).not.toBeInTheDocument();
  });

  it('nasconde modifica dati e nuovo scout dal profilo giocatore', () => {
    renderAsGiocatore('/squadra/g1');
    expect(screen.queryByRole('button', { name: 'Modifica dati' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Nuovo scout/ })).not.toBeInTheDocument();
  });

  it('nasconde modifica squadra, gestione utenti ed export su Drive in Impostazioni', () => {
    renderAsGiocatore('/impostazioni');
    expect(screen.queryByRole('button', { name: 'Modifica squadra' })).not.toBeInTheDocument();
    expect(screen.queryByText('Utenti registrati e ruoli')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Esporta su Drive/ })).not.toBeInTheDocument();
  });

  it('apre lo scout in sola lettura (senza Inserimento, Convocati, modifica punteggi o Annulla)', () => {
    localStorage.setItem(
      'scout',
      JSON.stringify([
        {
          id: 'sc-ro',
          squadraId: SQUADRA_ID,
          data: '2026-12-20',
          avversario: 'Volley Roma',
          squadraOsservata: 'propria',
          setCorrente: 1,
          sets: [{ n: 1, nostro: 25, loro: 20 }],
          azioni: [{ id: 'a1', ts: 1, set: 1, numero: 1, giocatoreId: 'g1', azione: 'attacco', esito: '#' }],
          aggiornato: 1,
        },
      ]),
    );
    renderAsGiocatore('/scout/sc-ro');
    expect(screen.queryByRole('radio', { name: 'Inserimento' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Riepilogo' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('button', { name: 'Convocati' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Completa scout' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aggiungi set' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Annulla ultimo' })).not.toBeInTheDocument();
  });
});
