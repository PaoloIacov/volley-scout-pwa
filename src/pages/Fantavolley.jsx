import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  Award,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Trash,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../components/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSquadraAttiva } from '../hooks/useSquadre.js';
import { getGiocatori } from '../services/giocatori.js';
import { getPartite } from '../services/calendario.js';
import { getScoutList } from '../services/scout.js';
import { getUtenti } from '../services/auth.js';
import {
  eliminaPronostico,
  getFanta,
  getVersioneFanta,
  impostaEsitoJolly,
  impostaRettificaClassifica,
  salvaEsitoManuale,
  salvaPronostico,
  salvaRegoleFanta,
  subscribeFanta,
} from '../services/fanta.js';
import {
  REGOLE_PUNTI_FANTA_DEFAULT,
  SLOT_FORMAZIONE,
  calcolaPunteggioPronostico,
  costruisciClassificaFanta,
  formattaPronosticoWhatsApp,
  labelRisultato,
  risolviEsitoPartita,
} from '../lib/fanta-scoring.js';
import { dayMonth, parseDate, shortDate, todayISO } from '../lib/dates.js';
import PronosticoForm from '../forms/PronosticoForm.jsx';
import ConvalidaJollyModal from '../components/fanta/ConvalidaJollyModal.jsx';
import AdminEsitoModal from '../components/fanta/AdminEsitoModal.jsx';
import AdminRettificaModal from '../components/fanta/AdminRettificaModal.jsx';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  PageHeader,
  Section,
  SegmentedControl,
  inputClass,
} from '../components/ui.jsx';

const CAMPI_REGOLE = [
  { key: 'titolareIndovinato', label: 'Per ogni titolare 1° set indovinato' },
  { key: 'bonusFormazioneCompleta', label: 'Bonus formazione 7/7 completa' },
  { key: 'marcatore', label: 'Marcatore indovinato' },
  { key: 'risultatoEsatto', label: 'Risultato gara esatto' },
  { key: 'esitoPartita', label: 'Solo esito (Vittoria/Sconfitta)' },
  { key: 'pericoloPubblico', label: 'Top Pericolo Pubblico indovinato' },
  { key: 'jolly', label: 'Jolly convalidato da admin' },
];

export default function Fantavolley() {
  const { utente, isAdmin } = useAuth();
  const squadra = useSquadraAttiva();
  const toast = useToast();

  const versioneFanta = useSyncExternalStore(subscribeFanta, getVersioneFanta, getVersioneFanta);
  const fanta = useMemo(() => {
    void versioneFanta;
    return getFanta();
  }, [versioneFanta]);

  const giocatori = useMemo(() => getGiocatori(squadra.id), [squadra.id]);
  const partite = useMemo(() => getPartite(squadra.id), [squadra.id]);
  const scouts = useMemo(() => getScoutList(squadra.id), [squadra.id]);
  const utenti = useMemo(() => getUtenti(), []);

  const [tab, setTab] = useState('partite');
  const [aperte, setAperte] = useState(() => new Set());
  /** { partita, pronostico, adminMode } */
  const [formState, setFormState] = useState(null);
  /** Partita di cui convalidare i Jolly (Admin) */
  const [jollyPartita, setJollyPartita] = useState(null);
  /** { partita, esito } per modifica esito reale Admin */
  const [esitoModal, setEsitoModal] = useState(null);
  /** Riga classifica da rettificare (Admin) */
  const [rettificaRiga, setRettificaRiga] = useState(null);
  /** Pronostico da eliminare (Admin) */
  const [daEliminare, setDaEliminare] = useState(null);
  /** Bozza regole punteggi in tab Admin */
  const [regoleBozza, setRegoleBozza] = useState(() => fanta.regole);

  const mappaGiocatori = useMemo(
    () => new Map(giocatori.map((g) => [String(g.id), g])),
    [giocatori],
  );
  const nomeGiocatore = (id) => {
    const g = mappaGiocatori.get(String(id));
    return g ? `${g.nome} ${g.cognome}`.trim() : '—';
  };
  const nomeUtente = (p) => {
    const u = utenti.find((item) => String(item.id) === String(p.utenteId));
    return u ? `${u.nome} ${u.cognome}`.trim() : p.autoreNome || 'Giocatore';
  };

  const classifica = useMemo(
    () => costruisciClassificaFanta({ utenti, giocatori, partite, scouts, fanta }),
    [utenti, giocatori, partite, scouts, fanta],
  );

  const esitiPerPartita = useMemo(
    () =>
      new Map(
        partite.map((partita) => [
          String(partita.id),
          risolviEsitoPartita(partita, scouts, giocatori, fanta.esitiManuali),
        ]),
      ),
    [partite, scouts, giocatori, fanta.esitiManuali],
  );

  // Ordina partite: prima le prossime (o di oggi), poi le passate più recenti in cima
  const partiteOrdinate = useMemo(() => {
    const todayTime = parseDate(todayISO()).getTime();
    const future = partite.filter((p) => parseDate(p.dataISO).getTime() >= todayTime);
    const passate = partite
      .filter((p) => parseDate(p.dataISO).getTime() < todayTime)
      .reverse();
    return [...future, ...passate];
  }, [partite]);

  const jollyInAttesaTotali = useMemo(
    () => fanta.pronostici.filter((p) => p.jolly && p.jollyEsito === 'in_attesa').length,
    [fanta.pronostici],
  );

  const tabs = useMemo(() => {
    const base = [
      { value: 'partite', label: 'Partite & Pronostici', icon: Sparkles },
      { value: 'classifica', label: 'Classifica', icon: Trophy },
    ];
    if (isAdmin) base.push({ value: 'admin', label: 'Gestione Admin', icon: Shield });
    return base;
  }, [isAdmin]);

  const toggleAperta = (partitaId) => {
    setAperte((prev) => {
      const next = new Set(prev);
      if (next.has(partitaId)) next.delete(partitaId);
      else next.add(partitaId);
      return next;
    });
  };

  const handleSavePronostico = (dati) => {
    salvaPronostico(dati);
    setFormState(null);
    toast.show('Pronostico salvato!');
  };

  const handleDeletePronostico = () => {
    if (!daEliminare) return;
    eliminaPronostico(daEliminare.id);
    setDaEliminare(null);
    toast.show('Pronostico eliminato.', 'info');
  };

  const handleCopyWhatsApp = async (pronostico, partita) => {
    const testo = formattaPronosticoWhatsApp(pronostico, partita, giocatori);
    try {
      await navigator.clipboard.writeText(testo);
      toast.show('Pronostico copiato negli appunti per WhatsApp!');
    } catch {
      toast.show('Impossibile copiare automaticamente dagli appunti.', 'error');
    }
  };

  const handleSaveRegole = () => {
    salvaRegoleFanta(regoleBozza);
    toast.show('Schema punteggi Fantavolley aggiornato!');
  };

  const handleResetRegole = () => {
    setRegoleBozza({ ...REGOLE_PUNTI_FANTA_DEFAULT });
    salvaRegoleFanta(REGOLE_PUNTI_FANTA_DEFAULT);
    toast.show('Punteggi simbolici predefiniti ripristinati.', 'info');
  };

  const miaPosizione = classifica.find((r) => String(r.utenteId) === String(utente?.id));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Sparkles}
        title="Fantavolley Hitora Banzai"
        subtitle={
          miaPosizione
            ? `La tua posizione: #${miaPosizione.posizione} · ${miaPosizione.totale} pt`
            : 'Pronostici pre-partita, formazione fantatitolari e classifica'
        }
        actions={
          <SegmentedControl
            ariaLabel="Sezioni Fantavolley"
            options={tabs}
            value={tab}
            onChange={(next) => {
              setTab(next);
              if (next === 'admin') setRegoleBozza(fanta.regole);
            }}
          />
        }
      />

      {/* TAB 1: PARTITE & PRONOSTICI */}
      {tab === 'partite' && (
        <>
          {partiteOrdinate.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="Nessuna partita in calendario"
              description="Quando ci saranno partite in calendario potrai inserire qui la tua formazione fantatitolari, marcatore, risultato, pericolo pubblico e Jolly."
              action={
                <ButtonLink to="/calendario" variant="primary">
                  Vai al calendario
                </ButtonLink>
              }
            />
          ) : (
            <div className="space-y-4">
              {partiteOrdinate.map((partita) => {
                const { day, month } = dayMonth(partita.dataISO);
                const esito = esitiPerPartita.get(String(partita.id));
                const pronosticiPartita = fanta.pronostici.filter(
                  (p) => String(p.partitaId) === String(partita.id),
                );
                const mioPronostico = pronosticiPartita.find(
                  (p) => String(p.utenteId) === String(utente?.id),
                );
                const jollyPending = pronosticiPartita.filter(
                  (p) => p.jolly && p.jollyEsito === 'in_attesa',
                ).length;
                const aperta = aperte.has(partita.id);
                const puoModificareMio = isAdmin || !esito?.bloccata;

                return (
                  <Card key={partita.id} className="overflow-hidden p-0">
                    {/* Intestazione partita */}
                    <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                      <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-accent/25 bg-accent/10 text-accent-text">
                        <span className="text-lg font-bold leading-none">{day}</span>
                        <span className="mt-1 text-[10px] font-semibold tracking-widest">
                          {month}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-ink sm:text-lg">
                            vs {partita.avversario}
                          </h2>
                          {esito?.disponibile ? (
                            <Badge className="bg-ok/15 text-ok ring-1 ring-ok/30">
                              {esito.fonte === 'scout'
                                ? 'Scout completato'
                                : esito.fonte === 'scout+admin'
                                  ? 'Scout + Admin'
                                  : 'Esito Admin'}
                            </Badge>
                          ) : esito?.bloccata ? (
                            <Badge className="bg-panel-2 text-ink-soft ring-1 ring-line-strong">
                              <Lock size={12} />
                              Bloccata
                            </Badge>
                          ) : (
                            <Badge className="bg-info/15 text-info ring-1 ring-info/30">
                              Pronostici aperti
                            </Badge>
                          )}
                          <Badge className="bg-panel-2 text-ink-soft ring-1 ring-line-strong">
                            {pronosticiPartita.length}{' '}
                            {pronosticiPartita.length === 1 ? 'pronostico' : 'pronostici'}
                          </Badge>
                          {isAdmin && jollyPending > 0 && (
                            <Badge className="bg-warn/15 text-warn ring-1 ring-warn/30">
                              {jollyPending} Jolly da convalidare
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-ink-mute">
                          {[shortDate(partita.dataISO), partita.orarioInizio, partita.luogo]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        {puoModificareMio && giocatori.length > 0 && (
                          <Button
                            size="sm"
                            variant={mioPronostico ? 'outline' : 'primary'}
                            onClick={() =>
                              setFormState({
                                partita,
                                pronostico: mioPronostico ?? null,
                                adminMode: false,
                              })
                            }
                          >
                            {mioPronostico ? <Pencil size={14} /> : <Plus size={14} />}
                            {mioPronostico ? 'Modifica mio pronostico' : 'Inserisci pronostico'}
                          </Button>
                        )}
                        {isAdmin && (
                          <>
                            <Button
                              size="sm"
                              variant={jollyPending > 0 ? 'primary' : 'outline'}
                              onClick={() => setJollyPartita(partita)}
                            >
                              <Sparkles size={14} />
                              Convalida Jolly
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEsitoModal({ partita, esito })}
                            >
                              <Shield size={14} />
                              Esito
                            </Button>
                            <IconButton
                              label="Aggiungi pronostico per un giocatore"
                              onClick={() =>
                                setFormState({ partita, pronostico: null, adminMode: true })
                              }
                            >
                              <UserPlus size={15} />
                            </IconButton>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleAperta(partita.id)}
                          aria-expanded={aperta}
                        >
                          {aperta ? 'Nascondi' : 'Dettagli'}
                          {aperta ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </Button>
                      </div>
                    </div>

                    {/* Riepilogo esito reale se calcolato */}
                    {esito?.disponibile && (
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line bg-panel-2/80 px-4 py-2.5 text-xs text-ink-soft sm:px-5">
                        <span>
                          <strong className="text-ink">Risultato:</strong>{' '}
                          {labelRisultato(esito.risultato)}
                        </span>
                        <span>
                          <strong className="text-ink">Marcatore:</strong>{' '}
                          {esito.marcatoriIds.length > 0
                            ? esito.marcatoriIds.map(nomeGiocatore).join(', ')
                            : '—'}
                        </span>
                        <span>
                          <strong className="text-ink">Pericolo pubblico:</strong>{' '}
                          {esito.pericoloPubblicoIds.length > 0
                            ? esito.pericoloPubblicoIds.map(nomeGiocatore).join(', ')
                            : '—'}
                        </span>
                        <span>
                          <strong className="text-ink">Titolari 1° set:</strong>{' '}
                          {esito.titolariSet1Ids.length > 0
                            ? esito.titolariSet1Ids.map(nomeGiocatore).join(', ')
                            : '—'}
                        </span>
                      </div>
                    )}

                    {/* Elenco pronostici espandibile */}
                    {aperta && (
                      <div className="border-t border-line bg-app/40 p-4 sm:p-5">
                        {pronosticiPartita.length === 0 ? (
                          <p className="text-center text-sm text-ink-mute">
                            Nessun pronostico ancora inserito per questa gara.
                          </p>
                        ) : (
                          <div className="grid gap-3 lg:grid-cols-2">
                            {pronosticiPartita.map((p) => {
                              const score = calcolaPunteggioPronostico(p, esito, fanta.regole);
                              return (
                                <div
                                  key={p.id}
                                  className="rounded-xl border border-line bg-panel p-4 space-y-3"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <p className="text-sm font-semibold text-ink">
                                        {nomeUtente(p)}
                                      </p>
                                      {p.notaAdmin && (
                                        <p className="text-[11px] text-ink-mute">
                                          Nota admin: {p.notaAdmin}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <Badge className="bg-accent/15 text-accent-text ring-1 ring-accent/25">
                                        {score.calcolabile ||
                                        score.jolly.punti > 0 ||
                                        score.haOverrideManuale
                                          ? `${score.totaleFinale} pt${score.haOverrideManuale ? ' (admin)' : ''}`
                                          : 'In attesa'}
                                      </Badge>
                                      <IconButton
                                        label="Copia per WhatsApp"
                                        variant="ghost"
                                        onClick={() => handleCopyWhatsApp(p, partita)}
                                      >
                                        <Copy size={14} />
                                      </IconButton>
                                      {isAdmin && (
                                        <>
                                          <IconButton
                                            label="Modifica pronostico (Admin)"
                                            variant="ghost"
                                            onClick={() =>
                                              setFormState({
                                                partita,
                                                pronostico: p,
                                                adminMode: true,
                                              })
                                            }
                                          >
                                            <Pencil size={14} />
                                          </IconButton>
                                          <IconButton
                                            label="Elimina pronostico"
                                            variant="danger"
                                            onClick={() => setDaEliminare(p)}
                                          >
                                            <Trash size={14} />
                                          </IconButton>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  {/* Formazione 7 titolari */}
                                  <div className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
                                    {SLOT_FORMAZIONE.map((slot) => {
                                      const det = score.formazione.dettaglio.find(
                                        (d) => d.slotId === slot.id,
                                      );
                                      return (
                                        <div
                                          key={slot.id}
                                          className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                                            det?.preso
                                              ? 'bg-ok/10 text-ok ring-1 ring-ok/25'
                                              : 'bg-panel-2 text-ink-soft'
                                          }`}
                                        >
                                          <span className="text-ink-mute">{slot.label}:</span>
                                          <span className="ml-1 truncate font-medium text-ink">
                                            {nomeGiocatore(p.formazione?.[slot.id])}
                                            {det?.preso && (
                                              <Check size={12} className="ml-1 inline text-ok" />
                                            )}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {/* Altre scommesse */}
                                  <div className="flex flex-wrap gap-2 border-t border-line pt-2.5 text-xs">
                                    <Badge
                                      className={
                                        score.marcatore.preso
                                          ? 'bg-ok/15 text-ok ring-1 ring-ok/30'
                                          : 'bg-panel-2 text-ink-soft ring-1 ring-line'
                                      }
                                    >
                                      Marcatore: {nomeGiocatore(p.marcatoreId)}
                                      {score.marcatore.preso && ` (+${score.marcatore.punti})`}
                                    </Badge>
                                    <Badge
                                      className={
                                        score.risultato.presoEsatto || score.risultato.presoEsito
                                          ? 'bg-ok/15 text-ok ring-1 ring-ok/30'
                                          : 'bg-panel-2 text-ink-soft ring-1 ring-line'
                                      }
                                    >
                                      Risultato: {labelRisultato(p.risultato)}
                                      {score.risultato.punti > 0 && ` (+${score.risultato.punti})`}
                                    </Badge>
                                    <Badge
                                      className={
                                        score.pericoloPubblico.preso
                                          ? 'bg-ok/15 text-ok ring-1 ring-ok/30'
                                          : 'bg-panel-2 text-ink-soft ring-1 ring-line'
                                      }
                                    >
                                      Pericolo pubblico: {nomeGiocatore(p.pericoloPubblicoId)}
                                      {score.pericoloPubblico.preso &&
                                        ` (+${score.pericoloPubblico.punti})`}
                                    </Badge>
                                  </div>

                                  {/* Jolly */}
                                  {p.jolly && (
                                    <div className="flex items-start justify-between gap-2 rounded-lg border border-line bg-panel-2 px-3 py-2 text-xs">
                                      <div className="min-w-0">
                                        <span className="font-semibold text-ink">Jolly: </span>
                                        <span className="text-ink-soft">{p.jolly}</span>
                                      </div>
                                      <Badge
                                        className={
                                          p.jollyEsito === 'verificato'
                                            ? 'shrink-0 bg-ok/15 text-ok ring-1 ring-ok/30'
                                            : p.jollyEsito === 'non_verificato'
                                              ? 'shrink-0 bg-ko/15 text-ko ring-1 ring-ko/30'
                                              : 'shrink-0 bg-warn/15 text-warn ring-1 ring-warn/30'
                                        }
                                      >
                                        {p.jollyEsito === 'verificato'
                                          ? `Preso (+${score.jolly.punti})`
                                          : p.jollyEsito === 'non_verificato'
                                            ? 'Mancato'
                                            : 'Da convalidare'}
                                      </Badge>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: CLASSIFICA */}
      {tab === 'classifica' && (
        <div className="space-y-4">
          {classifica.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="Classifica vuota"
              description="I punti appariranno qui non appena gli utenti registrati inseriranno pronostici e verranno completati gli scout."
            />
          ) : (
            <Card className="overflow-hidden p-0">
              <div className="border-b border-line bg-panel-2 px-4 py-3">
                <p className="text-sm font-semibold text-ink">Classifica generale Fantavolley</p>
                <p className="text-xs text-ink-mute">
                  Punti calcolati automaticamente dagli scout completati, Jolly convalidati ed
                  eventuali rettifiche admin.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table
                  aria-label="Classifica Fantavolley"
                  className="w-full min-w-[700px] border-separate border-spacing-0 text-left"
                >
                  <thead>
                    <tr className="bg-panel-2 text-[11px] font-semibold uppercase tracking-wider text-ink">
                      <th className="border-b border-line-strong px-3 py-3 text-center">#</th>
                      <th className="border-b border-line-strong px-3 py-3">Giocatore</th>
                      <th className="border-b border-line-strong px-2 py-3 text-center">Form.</th>
                      <th className="border-b border-line-strong px-2 py-3 text-center">Marc.</th>
                      <th className="border-b border-line-strong px-2 py-3 text-center">Ris.</th>
                      <th className="border-b border-line-strong px-2 py-3 text-center">Peric.</th>
                      <th className="border-b border-line-strong px-2 py-3 text-center">Jolly</th>
                      <th className="border-b border-line-strong px-2 py-3 text-center">Admin</th>
                      <th className="border-b border-l-2 border-line-strong px-3 py-3 text-center">
                        Totale
                      </th>
                      {isAdmin && (
                        <th className="border-b border-line-strong px-3 py-3 text-right">Azioni</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {classifica.map((riga, idx) => (
                      <tr
                        key={riga.utenteId}
                        className={`transition-colors hover:bg-accent/5 ${
                          idx % 2 === 1 ? 'bg-panel-2/65' : ''
                        }`}
                      >
                        <td className="border-t border-line-strong/60 px-3 py-2.5 text-center font-bold tabular-nums text-ink">
                          {riga.posizione === 1 ? (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-warn/20 text-warn">
                              1
                            </span>
                          ) : (
                            riga.posizione
                          )}
                        </td>
                        <td className="border-t border-line-strong/60 px-3 py-2.5">
                          <p className="text-sm font-semibold text-ink">{riga.nome}</p>
                          {riga.rettificaNota && (
                            <p className="text-[11px] text-ink-mute">{riga.rettificaNota}</p>
                          )}
                        </td>
                        <td className="border-t border-line-strong/60 px-2 py-2.5 text-center text-sm tabular-nums text-ink-soft">
                          {riga.puntiFormazione}
                        </td>
                        <td className="border-t border-line-strong/60 px-2 py-2.5 text-center text-sm tabular-nums text-ink-soft">
                          {riga.puntiMarcatore}
                        </td>
                        <td className="border-t border-line-strong/60 px-2 py-2.5 text-center text-sm tabular-nums text-ink-soft">
                          {riga.puntiRisultato}
                        </td>
                        <td className="border-t border-line-strong/60 px-2 py-2.5 text-center text-sm tabular-nums text-ink-soft">
                          {riga.puntiPericolo}
                        </td>
                        <td className="border-t border-line-strong/60 px-2 py-2.5 text-center text-sm tabular-nums text-ink-soft">
                          {riga.puntiJolly}
                        </td>
                        <td className="border-t border-line-strong/60 px-2 py-2.5 text-center text-sm tabular-nums">
                          {riga.rettificaPunti !== 0 ? (
                            <span className={riga.rettificaPunti > 0 ? 'text-ok' : 'text-ko'}>
                              {riga.rettificaPunti > 0
                                ? `+${riga.rettificaPunti}`
                                : riga.rettificaPunti}
                            </span>
                          ) : (
                            <span className="text-ink-faint">0</span>
                          )}
                        </td>
                        <td className="border-t border-l-2 border-line-strong/60 px-3 py-2.5 text-center text-base font-bold tabular-nums text-accent-text">
                          {riga.totale}
                        </td>
                        {isAdmin && (
                          <td className="border-t border-line-strong/60 px-3 py-2.5 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setRettificaRiga(riga)}
                            >
                              <Pencil size={13} />
                              Modifica punti
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: GESTIONE ADMIN */}
      {tab === 'admin' && isAdmin && (
        <div className="space-y-6">
          {/* Coda Jolly da convalidare */}
          <Section
            icon={Sparkles}
            title="Jolly in attesa di convalida"
            subtitle={
              jollyInAttesaTotali > 0
                ? `${jollyInAttesaTotali} Jolly ancora da convalidare`
                : 'Tutti i Jolly sono stati convalidati'
            }
          >
            {jollyInAttesaTotali === 0 ? (
              <p className="text-sm text-ink-mute">Nessun Jolly in attesa al momento.</p>
            ) : (
              <div className="space-y-2.5">
                {fanta.pronostici
                  .filter((p) => p.jolly && p.jollyEsito === 'in_attesa')
                  .map((p) => {
                    const part = partite.find((item) => String(item.id) === String(p.partitaId));
                    return (
                      <div
                        key={p.id}
                        className="flex flex-col gap-2.5 rounded-xl border border-line bg-panel-2 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink">
                            {nomeUtente(p)}{' '}
                            {part && (
                              <span className="font-normal text-ink-mute">
                                · vs {part.avversario} ({shortDate(part.dataISO)})
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-sm text-ink-soft">&ldquo;{p.jolly}&rdquo;</p>
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              impostaEsitoJolly(p.id, 'verificato');
                              toast.show(`Jolly di ${nomeUtente(p)} convalidato!`);
                            }}
                          >
                            <Check size={14} />
                            Verificato
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              impostaEsitoJolly(p.id, 'non_verificato');
                              toast.show(`Jolly di ${nomeUtente(p)} segnato non verificato.`, 'info');
                            }}
                          >
                            Non verificato
                          </Button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </Section>

          {/* Schema punteggi configurabile */}
          <Section
            icon={Award}
            title="Schema punteggi Fantavolley"
            subtitle="Valori simbolici di default (1 punto per voce): modifica i numeri quando avrai lo schema definitivo"
            actions={
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={handleResetRegole}>
                  <RotateCcw size={14} />
                  Ripristina default
                </Button>
                <Button size="sm" variant="primary" onClick={handleSaveRegole}>
                  <Check size={14} />
                  Salva regole
                </Button>
              </div>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CAMPI_REGOLE.map(({ key, label }) => (
                <Field key={key} label={label} htmlFor={`regola-${key}`}>
                  <input
                    id={`regola-${key}`}
                    type="number"
                    step="0.5"
                    className={inputClass(false)}
                    value={regoleBozza[key]}
                    onChange={(e) =>
                      setRegoleBozza((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                  />
                </Field>
              ))}
            </div>
          </Section>
        </div>
      )}

      {/* Modali */}
      {formState && (
        <PronosticoForm
          key={`${formState.partita.id}-${formState.pronostico?.id ?? 'new'}-${formState.adminMode}`}
          open
          partita={formState.partita}
          giocatori={giocatori}
          pronostico={formState.pronostico}
          utenteCorrente={utente}
          utenti={utenti}
          isAdmin={isAdmin}
          adminMode={formState.adminMode}
          onCancel={() => setFormState(null)}
          onSave={handleSavePronostico}
        />
      )}

      {jollyPartita && (
        <ConvalidaJollyModal
          open
          partita={jollyPartita}
          pronostici={fanta.pronostici.filter(
            (p) => String(p.partitaId) === String(jollyPartita.id),
          )}
          utenti={utenti}
          puntiJolly={fanta.regole.jolly}
          onImpostaEsito={(pronId, stato) => {
            impostaEsitoJolly(pronId, stato);
            toast.show('Esito Jolly aggiornato!');
          }}
          onClose={() => setJollyPartita(null)}
        />
      )}

      {esitoModal && (
        <AdminEsitoModal
          key={esitoModal.partita.id}
          open
          partita={esitoModal.partita}
          giocatori={giocatori}
          esitoCorrente={esitoModal.esito}
          haOverrideManuale={Boolean(fanta.esitiManuali?.[esitoModal.partita.id])}
          onSave={(datiEsito) => {
            salvaEsitoManuale(esitoModal.partita.id, datiEsito);
            setEsitoModal(null);
            toast.show('Esito partita aggiornato e classifica ricalcolata!');
          }}
          onResetManuale={() => {
            salvaEsitoManuale(esitoModal.partita.id, null);
            setEsitoModal(null);
            toast.show('Override manuale rimosso: ora valgono i dati dello scout.', 'info');
          }}
          onClose={() => setEsitoModal(null)}
        />
      )}

      {rettificaRiga && (
        <AdminRettificaModal
          key={rettificaRiga.utenteId}
          open
          riga={rettificaRiga}
          onSave={(uid, punti, nota) => {
            impostaRettificaClassifica(uid, punti, nota);
            setRettificaRiga(null);
            toast.show('Punteggio in classifica aggiornato!');
          }}
          onClose={() => setRettificaRiga(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(daEliminare)}
        title="Elimina pronostico"
        message="Vuoi davvero eliminare questo pronostico? I relativi punti verranno rimossi dalla classifica."
        confirmLabel="Elimina"
        onConfirm={handleDeletePronostico}
        onCancel={() => setDaEliminare(null)}
      />
    </div>
  );
}
