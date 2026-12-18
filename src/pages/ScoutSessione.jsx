import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ClipboardList, RotateCcw, UsersRound } from 'lucide-react';
import { getScout, salvaScout, SET_MASSIMO } from '../services/scout.js';
import { useAuth } from '../components/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { getGiocatori } from '../services/giocatori.js';
import { getSquadra } from '../services/squadre.js';
import { shortDate } from '../lib/dates.js';
import {
  puntiPerEsito,
  costruisciRiepilogo,
  contaErroriAvversari,
  contaGenerici,
  formazioneDelSet,
  formazionePredefinita,
  componiFormazione,
  impostaFormazione,
  giocatoriConvocati,
  liberiConvocati,
  ordinaNumeri,
} from '../lib/scout-stats.js';
import { Badge, Button, ConfirmDialog, IconButton, SegmentedControl } from '../components/ui.jsx';
import BarraPunteggio from '../components/scout/BarraPunteggio.jsx';
import Inserimento from '../components/scout/Inserimento.jsx';
import Riepilogo from '../components/scout/Riepilogo.jsx';
import Totali from '../components/scout/Totali.jsx';
import AzioniRiepilogo from '../components/scout/AzioniRiepilogo.jsx';
import FormazioneModal from '../components/scout/FormazioneModal.jsx';
import ConvocatiModal from '../components/scout/ConvocatiModal.jsx';

function clampPunteggio(value) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return 0;
  return Math.min(Math.max(parsed, 0), 999);
}

/**
 * Somma (o sottrae) punti a un set, clamped 0-999: usato dagli esiti
 * automatici, dagli errori generici e dai relativi annullamenti.
 */
function applicaPunti(sets, setN, deltaNostro, deltaLoro) {
  return sets.map((set) =>
    set.n === setN
      ? {
          ...set,
          nostro: clampPunteggio(set.nostro + deltaNostro),
          loro: clampPunteggio(set.loro + deltaLoro),
        }
      : set,
  );
}

const TABS_ADMIN = [
  { value: 'inserimento', label: 'Inserimento' },
  { value: 'riepilogo', label: 'Riepilogo' },
  { value: 'totali', label: 'Totali' },
];

const TABS_LETTURA = [
  { value: 'riepilogo', label: 'Riepilogo' },
  { value: 'totali', label: 'Totali' },
];

/**
 * Set per cui va scelta la formazione appena si apre lo scout: il primo set
 * (o quello corrente) se non ha ancora titolari salvati. Così anche il set 1
 * chiede subito i titolari di movimento, come i set successivi.
 */
function setDaFormare(scout) {
  if (!scout || scout.squadraOsservata !== 'propria') return null;
  if (getGiocatori(scout.squadraId).length === 0) return null;
  return formazioneDelSet(scout, scout.setCorrente) ? null : scout.setCorrente;
}

/**
 * Schermata di scouting: punteggio sempre visibile e tre tab,
 * Inserimento (touch friendly), Riepilogo e Totali. Ogni modifica è salvata
 * subito in localStorage: si può uscire e rientrare senza perdere i dati.
 */
export default function ScoutSessione() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [scout, setScout] = useState(() => getScout(id));
  const [tab, setTab] = useState(() => (isAdmin ? 'inserimento' : 'riepilogo'));
  const [numeroSel, setNumeroSel] = useState(null);
  const [azioneSel, setAzioneSel] = useState(null);
  /** Set in attesa di conferma per l'eliminazione (null = nessuna). */
  const [setDaEliminare, setSetDaEliminare] = useState(null);
  /** Set per cui si stanno scegliendo i titolari (null = modale chiusa). */
  const [setFormazione, setSetFormazione] = useState(() => (isAdmin ? setDaFormare(scout) : null));
  const [modificaConvocati, setModificaConvocati] = useState(false);

  /** Applica la modifica, la salva subito e aggiorna lo stato (solo Admin). */
  const aggiorna = (next) => {
    if (!isAdmin) return;
    setScout(salvaScout(next));
  };

  const toggleCompletato = () => {
    const prossimo = !scout.completato;
    aggiorna({ ...scout, completato: prossimo });
    toast.show(
      prossimo
        ? 'Scout completato! I punti Fantavolley della partita sono ora calcolati.'
        : 'Scout riaperto in modifica.',
      prossimo ? 'success' : 'info',
    );
  };

  const salvaConvocati = (numeri) => {
    const rosa = getGiocatori(scout.squadraId);
    const ammessi = new Set(numeri);
    const convocatiIds = rosa
      .filter((giocatore) => ammessi.has(giocatore.numeroMaglia) && giocatore.id)
      .map((giocatore) => String(giocatore.id));
    const limita = (elenco) =>
      Array.isArray(elenco) && numeri.length > 0
        ? elenco.filter((numero) => ammessi.has(numero))
        : elenco;
    aggiorna({
      ...scout,
      convocati: numeri,
      convocatiIds: convocatiIds.length > 0 ? convocatiIds : undefined,
      inCampo: limita(scout.inCampo),
      formazioni: Array.isArray(scout.formazioni)
        ? scout.formazioni.map((formazione) => ({
            ...formazione,
            numeri: limita(formazione.numeri),
          }))
        : scout.formazioni,
    });
    setModificaConvocati(false);
  };

  /**
   * Formazione del set: quella scelta esplicitamente (solo i 6 di movimento)
   * più i liberi convocati (fino a due), oppure quella predefinita tra i
   * convocati. I liberi entrano sempre e vengono mostrati in fondo.
   * Solo per la nostra squadra: quando si scoutizza l'avversaria i numeri
   * restano 1-20.
   */
  const formazionePerSet = (setN) => {
    if (!scout || scout.squadraOsservata !== 'propria') return undefined;
    const rosa = getGiocatori(scout.squadraId);
    const disponibili = giocatoriConvocati(rosa, scout);
    const numeriDisponibili = disponibili.map((giocatore) => giocatore.numeroMaglia);
    const numeri = ordinaNumeri(numeriDisponibili, scout.ordineGiocatori);
    const scelta = formazioneDelSet(scout, setN);
    const hasConvocati =
      (Array.isArray(scout.convocatiIds) && scout.convocatiIds.length > 0) ||
      (Array.isArray(scout.convocati) && scout.convocati.length > 0);
    const liberi = liberiConvocati(rosa, hasConvocati ? numeriDisponibili : undefined);
    if (!scelta) return formazionePredefinita([...numeri, ...liberi], rosa);
    // Compatibilità con le formazioni salvate prima del doppio libero: i
    // liberi eventualmente presenti vengono comunque integrati con tutti
    // quelli convocati.
    const ammessi = new Set(numeri);
    return componiFormazione(
      [...scelta.filter((numero) => ammessi.has(numero)), ...liberi],
      rosa,
    );
  };

  const cambiaPunteggio = (setN, campo, valore) =>
    aggiorna({
      ...scout,
      sets: scout.sets.map((set) =>
        set.n === setN ? { ...set, [campo]: clampPunteggio(valore) } : set,
      ),
    });

  const deltaPunteggio = (setN, campo, delta) => {
    const set = scout.sets.find((voce) => voce.n === setN);
    cambiaPunteggio(setN, campo, Math.max(0, (set?.[campo] ?? 0) + delta));
  };

  const selezionaSet = (n) => {
    if (!isAdmin) {
      // In sola lettura cambia il set visualizzato localmente senza scrivere in storage.
      setScout((prev) => (prev ? { ...prev, setCorrente: n } : prev));
      return;
    }
    aggiorna({ ...scout, setCorrente: n });
    // A ogni nuovo set si scelgono i titolari (se non sono già impostati).
    if (
      n !== scout.setCorrente &&
      scout.squadraOsservata === 'propria' &&
      !formazioneDelSet(scout, n) &&
      getGiocatori(scout.squadraId).length > 0
    ) {
      setSetFormazione(n);
    }
  };

  /** Le sostituzioni valgono per il set corrente e restano salvate. */
  const cambiaInCampo = (inCampo) =>
    aggiorna({
      ...scout,
      inCampo,
      formazioni: impostaFormazione(scout, scout.setCorrente, inCampo),
    });

  /**
   * Sostituzione dalla tabella del riepilogo: stesso vincolo dell'inserimento
   * (6 di movimento scelti + i liberi automatici), salvata nella formazione
   * del set corrente.
   */
  const sostituisci = (uscita, entrata) => {
    const attuale = formazionePerSet(scout.setCorrente) ?? [];
    if (!attuale.includes(uscita)) return;
    const prossima = attuale.map((numero) => (numero === uscita ? entrata : numero));
    aggiorna({
      ...scout,
      inCampo: prossima,
      formazioni: impostaFormazione(scout, scout.setCorrente, prossima),
    });
  };

  const confermaFormazione = (numeri) => {
    if (setFormazione === null) return;
    // La modale restituisce solo i 6 di movimento: i liberi convocati
    // (fino a due) vengono aggiunti sempre, in fondo alla formazione.
    const rosa = getGiocatori(scout.squadraId);
    const hasConvocati =
      (Array.isArray(scout.convocatiIds) && scout.convocatiIds.length > 0) ||
      (Array.isArray(scout.convocati) && scout.convocati.length > 0);
    const convocatiNumeri = hasConvocati
      ? giocatoriConvocati(rosa, scout).map((g) => g.numeroMaglia)
      : undefined;
    const formazione = componiFormazione(
      [...numeri, ...liberiConvocati(rosa, convocatiNumeri)],
      rosa,
    );
    aggiorna({
      ...scout,
      formazioni: impostaFormazione(scout, setFormazione, formazione),
      ...(setFormazione === scout.setCorrente ? { inCampo: formazione } : {}),
    });
    setSetFormazione(null);
  };

  const aggiungiSet = () => {
    if (scout.sets.length >= SET_MASSIMO) return;
    const n = scout.sets.length + 1;
    aggiorna({ ...scout, sets: [...scout.sets, { n, nostro: 0, loro: 0 }], setCorrente: n });
    // All'inizio di ogni set si scelgono i titolari di movimento.
    if (scout.squadraOsservata === 'propria' && getGiocatori(scout.squadraId).length > 0) {
      setSetFormazione(n);
    }
  };

  /** Descrive cosa contiene un set, per l'avviso prima dell'eliminazione. */
  const descriviSet = (n) => {
    const set = scout.sets.find((voce) => voce.n === n);
    const azioni = scout.azioni.filter((voce) => voce.set === n).length;
    const generici = (scout.generici ?? []).filter((voce) => voce.set === n).length;
    const parti = [];
    if (azioni > 0) parti.push(`${azioni} ${azioni === 1 ? 'azione' : 'azioni'}`);
    if (generici > 0) {
      parti.push(`${generici} ${generici === 1 ? 'errore generico' : 'errori generici'}`);
    }
    if (set && (set.nostro > 0 || set.loro > 0)) {
      parti.push(`il punteggio ${set.nostro}-${set.loro}`);
    }
    const elenco =
      parti.length <= 1
        ? (parti[0] ?? '')
        : `${parti.slice(0, -1).join(', ')} e ${parti[parti.length - 1]}`;
    return { elenco, vuoto: parti.length === 0 };
  };

  /** Elimina il set con i dati al suo interno e rinumera i set restanti. */
  const eliminaSet = (n) => {
    if (scout.sets.length <= 1) return;
    const restanti = scout.sets.filter((set) => set.n !== n);
    aggiorna({
      ...scout,
      sets: restanti.map((set, index) => ({ ...set, n: index + 1 })),
      azioni: scout.azioni
        .filter((voce) => voce.set !== n)
        .map((voce) => ({ ...voce, set: voce.set > n ? voce.set - 1 : voce.set })),
      generici: (scout.generici ?? [])
        .filter((voce) => voce.set !== n)
        .map((voce) => ({ ...voce, set: voce.set > n ? voce.set - 1 : voce.set })),
      formazioni: (scout.formazioni ?? [])
        .filter((voce) => voce.set !== n)
        .map((voce) => ({ ...voce, set: voce.set > n ? voce.set - 1 : voce.set })),
      setCorrente: Math.min(
        scout.setCorrente > n ? scout.setCorrente - 1 : scout.setCorrente,
        restanti.length,
      ),
    });
  };

  /** Un set senza dati si elimina subito, uno con dati chiede conferma. */
  const richiediEliminaSet = (n) => {
    if (descriviSet(n).vuoto) eliminaSet(n);
    else setSetDaEliminare(n);
  };

  const confermaEliminaSet = () => {
    const n = setDaEliminare;
    setSetDaEliminare(null);
    if (n !== null) eliminaSet(n);
  };

  /**
   * Registra l'azione e aggiorna in automatico il punteggio del set corrente:
   * # fa segnare un punto a noi (tranne che per la ricezione), = un punto
   * all'avversario.
   */
  const registra = (numero, azione, esito, setN = scout.setCorrente) => {
    const punti = puntiPerEsito(esito, azione);
    const giocatore =
      scout.squadraOsservata === 'propria'
        ? getGiocatori(scout.squadraId).find((g) => Number(g.numeroMaglia) === Number(numero))
        : null;
    aggiorna({
      ...scout,
      azioni: [
        ...scout.azioni,
        {
          ts: Date.now(),
          set: setN,
          numero,
          ...(giocatore?.id ? { giocatoreId: String(giocatore.id) } : {}),
          azione,
          esito,
        },
      ],
      sets: applicaPunti(scout.sets, setN, punti.nostro, punti.loro),
    });
  };

  /**
   * Errore generico: dà un punto all'avversario e registra la statistica
   * senza associarla ad alcun giocatore.
   */
  const registraErroreGenerico = () =>
    aggiorna({
      ...scout,
      generici: [...(scout.generici ?? []), { ts: Date.now(), set: scout.setCorrente }],
      sets: applicaPunti(scout.sets, scout.setCorrente, 0, 1),
    });

  /** Errore avversario: dà un punto a noi, senza associarlo a un giocatore. */
  const registraErroreAvversario = () =>
    aggiorna({
      ...scout,
      erroriAvversari: [
        ...(scout.erroriAvversari ?? []),
        { ts: Date.now(), set: scout.setCorrente },
      ],
      sets: applicaPunti(scout.sets, scout.setCorrente, 1, 0),
    });

  /** Rimuove l'ultimo dato inserito (azione o errore), con il suo punto. */
  const annullaUltimo = () => {
    const eventi = [
      ...scout.azioni.map((voce) => ({ ...voce, tipo: 'azione' })),
      ...(scout.generici ?? []).map((voce) => ({ ...voce, tipo: 'generico' })),
      ...(scout.erroriAvversari ?? []).map((voce) => ({ ...voce, tipo: 'avversario' })),
    ].sort((a, b) => a.ts - b.ts);
    const ultimo = eventi[eventi.length - 1] ?? null;
    if (!ultimo) return;

    if (ultimo.tipo === 'generico') {
      // L'errore generico aveva aggiunto un punto all'avversario: lo si toglie.
      aggiorna({
        ...scout,
        generici: scout.generici.filter((voce) => voce.id !== ultimo.id),
        sets: applicaPunti(scout.sets, ultimo.set, 0, -1),
      });
      return;
    }
    if (ultimo.tipo === 'avversario') {
      // L'errore avversario aveva aggiunto un punto a noi: lo si toglie.
      aggiorna({
        ...scout,
        erroriAvversari: scout.erroriAvversari.filter((voce) => voce.id !== ultimo.id),
        sets: applicaPunti(scout.sets, ultimo.set, -1, 0),
      });
      return;
    }
    // Un esito automatico (# o =) aveva mosso il punteggio: lo si riporta indietro.
    const punti = puntiPerEsito(ultimo.esito, ultimo.azione);
    aggiorna({
      ...scout,
      azioni: scout.azioni.filter((voce) => voce.id !== ultimo.id),
      sets: applicaPunti(scout.sets, ultimo.set, -punti.nostro, -punti.loro),
    });
  };

  /** Toglie un'azione dalla cronologia, riportando indietro il suo punto. */
  const rimuoviAzione = (azioneId) => {
    const azione = scout.azioni.find((voce) => voce.id === azioneId);
    if (!azione) return;
    const punti = puntiPerEsito(azione.esito, azione.azione);
    aggiorna({
      ...scout,
      azioni: scout.azioni.filter((voce) => voce.id !== azioneId),
      sets: applicaPunti(scout.sets, azione.set, -punti.nostro, -punti.loro),
    });
  };

  /** Toglie un errore generico dall'elenco, riportando indietro il punto. */
  const rimuoviGenerico = (genericoId) => {
    const generico = (scout.generici ?? []).find((voce) => voce.id === genericoId);
    if (!generico) return;
    aggiorna({
      ...scout,
      generici: scout.generici.filter((voce) => voce.id !== genericoId),
      sets: applicaPunti(scout.sets, generico.set, 0, -1),
    });
  };

  /** Toglie un errore avversario dall'elenco, riportando indietro il nostro punto. */
  const rimuoviErroreAvversario = (erroreId) => {
    const errore = (scout.erroriAvversari ?? []).find((voce) => voce.id === erroreId);
    if (!errore) return;
    aggiorna({
      ...scout,
      erroriAvversari: scout.erroriAvversari.filter((voce) => voce.id !== erroreId),
      sets: applicaPunti(scout.sets, errore.set, -1, 0),
    });
  };

  if (!scout) return <Navigate to="/scout" replace />;

  const squadra = getSquadra(scout.squadraId);
  const giocatori = getGiocatori(scout.squadraId);
  const hasConvocati =
    (Array.isArray(scout.convocatiIds) && scout.convocatiIds.length > 0) ||
    (Array.isArray(scout.convocati) && scout.convocati.length > 0);
  const convocatiNumeri = hasConvocati
    ? giocatoriConvocati(giocatori, scout).map((g) => g.numeroMaglia)
    : undefined;
  const formazione = formazionePerSet(scout.setCorrente);
  const osservata =
    scout.squadraOsservata === 'propria' ? (squadra?.nome ?? 'La mia squadra') : 'Avversaria';
  const genericiTotali = contaGenerici(scout);
  const avversariTotali = contaErroriAvversari(scout);
  /** C'è qualcosa da annullare? */
  const puoAnnullare = scout.azioni.length > 0 || genericiTotali > 0 || avversariTotali > 0;
  /** Il riepilogo sarebbe vuoto (niente righe e nessun errore)? */
  const riepilogoVuoto =
    costruisciRiepilogo(scout, giocatori).righe.length === 0 &&
    genericiTotali === 0 &&
    avversariTotali === 0;
  /** Formazione proposta aprendo la scelta dei titolari. */
  const formazioneIniziale =
    setFormazione !== null
      ? (formazioneDelSet(scout, setFormazione) ??
        formazioneDelSet(scout, setFormazione - 1) ??
        formazione ??
        [])
      : [];

  return (
    <div className="space-y-3">
      {/* Intestazione responsive */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <IconButton label="Torna all'elenco scout" onClick={() => navigate('/scout')}>
            <ArrowLeft size={18} />
          </IconButton>
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 truncate text-lg font-semibold tracking-tight text-ink sm:text-xl">
              <ClipboardList size={19} className="shrink-0 text-accent-text" />
              <span className="truncate">vs {scout.avversario}</span>
            </h1>
            <p className="mt-0.5 truncate text-xs text-ink-mute">
              {[shortDate(scout.data), scout.luogo, `Scout: ${osservata}`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:justify-end">
          <Badge
            className={
              scout.tipo === 'amichevole'
                ? 'shrink-0 bg-info/10 text-info ring-1 ring-info/30'
                : 'shrink-0 bg-panel-2 text-ink-soft ring-1 ring-line-strong'
            }
          >
            {scout.tipo === 'amichevole' ? 'Amichevole' : 'Campionato'}
          </Badge>
          <Badge className="shrink-0 bg-accent/15 text-accent-text ring-1 ring-accent/25">
            {scout.azioni.length} {scout.azioni.length === 1 ? 'azione' : 'azioni'}
          </Badge>
          {isAdmin && scout.squadraOsservata === 'propria' && (
            <div className="grid w-full grid-cols-2 gap-2 pt-1 sm:flex sm:w-auto sm:pt-0">
              <Button
                size="sm"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => setModificaConvocati(true)}
              >
                <UsersRound size={15} className="shrink-0" />
                Convocati
              </Button>
              <Button
                size="sm"
                variant={scout.completato ? 'outline' : 'primary'}
                className="w-full sm:w-auto"
                onClick={toggleCompletato}
              >
                {scout.completato ? (
                  <RotateCcw size={15} className="shrink-0" />
                ) : (
                  <CheckCircle2 size={15} className="shrink-0" />
                )}
                {scout.completato ? 'Riapri scout' : 'Completa scout'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Punteggio e azioni: restano fissi sotto l'header mentre si scorre */}
      <div className="sticky top-16 z-30 -mx-1 space-y-2 bg-app/95 px-1 pb-2 pt-1 backdrop-blur">
        <BarraPunteggio
          scout={scout}
          readOnly={!isAdmin}
          onCambiaPunteggio={isAdmin ? cambiaPunteggio : undefined}
          onDeltaPunteggio={isAdmin ? deltaPunteggio : undefined}
          onSelezionaSet={selezionaSet}
          onAggiungiSet={isAdmin ? aggiungiSet : undefined}
          onErroreGenerico={isAdmin ? registraErroreGenerico : undefined}
          onErroreAvversario={isAdmin ? registraErroreAvversario : undefined}
          onEliminaSet={isAdmin ? richiediEliminaSet : undefined}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            ariaLabel="Sezione scout"
            options={isAdmin ? TABS_ADMIN : TABS_LETTURA}
            value={!isAdmin && tab === 'inserimento' ? 'riepilogo' : tab}
            onChange={setTab}
          />
          {(tab !== 'inserimento' || !isAdmin) && !riepilogoVuoto && (
            <AzioniRiepilogo
              scout={scout}
              giocatori={giocatori}
              squadraNome={squadra?.nome ?? ''}
              puoAnnullare={puoAnnullare}
              onAnnullaUltimo={isAdmin ? annullaUltimo : undefined}
            />
          )}
        </div>
      </div>

      {isAdmin && tab === 'inserimento' ? (
        <Inserimento
          scout={scout}
          giocatori={giocatori}
          formazione={formazione}
          numeroSel={numeroSel}
          setNumeroSel={setNumeroSel}
          azioneSel={azioneSel}
          setAzioneSel={setAzioneSel}
          onRegistra={registra}
          onCambiaInCampo={cambiaInCampo}
          onAnnullaUltimo={annullaUltimo}
          onRimuoviAzione={rimuoviAzione}
          onRimuoviGenerico={rimuoviGenerico}
          onRimuoviErroreAvversario={rimuoviErroreAvversario}
        />
      ) : tab === 'totali' ? (
        <Totali
          scout={scout}
          giocatori={giocatori}
          onAggiungi={isAdmin ? registra : undefined}
          onRimuovi={isAdmin ? rimuoviAzione : undefined}
        />
      ) : (
        <Riepilogo
          scout={scout}
          giocatori={giocatori}
          formazione={formazione}
          onRegistra={isAdmin ? registra : undefined}
          onSostituisci={isAdmin ? sostituisci : undefined}
          onScegliFormazione={isAdmin ? () => setSetFormazione(scout.setCorrente) : undefined}
        />
      )}

      {isAdmin && (
        <>
          <FormazioneModal
            open={setFormazione !== null}
            numeroSet={setFormazione ?? scout.setCorrente}
            giocatori={giocatori}
            convocati={convocatiNumeri}
            iniziale={formazioneIniziale}
            onCancel={() => setSetFormazione(null)}
            onConfirm={confermaFormazione}
          />

          <ConvocatiModal
            open={modificaConvocati}
            tipo={scout.tipo}
            giocatori={giocatori}
            convocati={convocatiNumeri}
            onCancel={() => setModificaConvocati(false)}
            onConfirm={salvaConvocati}
          />

          <ConfirmDialog
            open={setDaEliminare !== null}
            title="Elimina set"
            message={
              setDaEliminare !== null &&
              `Nel set ${setDaEliminare} ci sono ${descriviSet(setDaEliminare).elenco}. Eliminandolo i dati verranno persi per sempre: vuoi davvero eliminarlo?`
            }
            confirmLabel="Elimina"
            onConfirm={confermaEliminaSet}
            onCancel={() => setSetDaEliminare(null)}
          />
        </>
      )}
    </div>
  );
}
