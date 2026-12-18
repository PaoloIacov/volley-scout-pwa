import { Link } from 'react-router-dom';
import {
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  Settings,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { getGiocatori } from '../services/giocatori.js';
import { getPartite } from '../services/calendario.js';
import { getScoutList } from '../services/scout.js';
import { getUtenti } from '../services/auth.js';
import { getFanta } from '../services/fanta.js';
import { fotoSquadra } from '../services/squadre.js';
import { useSquadraAttiva } from '../hooks/useSquadre.js';
import { useAuth } from '../components/AuthContext.jsx';
import { costruisciClassificaFanta } from '../lib/fanta-scoring.js';
import { parseDate, shortDate, todayISO } from '../lib/dates.js';
import LogoHB from '../components/LogoHB.jsx';
import { Badge, ButtonLink, Card, Section } from '../components/ui.jsx';

export default function Home() {
  const squadra = useSquadraAttiva();
  const { utente, isAdmin } = useAuth();

  const { club, stagione } = squadra;
  const copertina = fotoSquadra(squadra);
  const giocatori = getGiocatori(squadra.id);
  const partite = getPartite(squadra.id);
  const scouts = getScoutList(squadra.id);
  const fanta = getFanta();
  const classifica = costruisciClassificaFanta({
    utenti: getUtenti(),
    giocatori,
    partite,
    scouts,
    fanta,
  });
  const miaRiga = classifica.find((r) => String(r.utenteId) === String(utente?.id));

  const todayTime = parseDate(todayISO()).getTime();
  const prossima = partite.find((p) => parseDate(p.dataISO).getTime() >= todayTime) ?? partite[0];
  const mioPronosticoProssima = prossima
    ? fanta.pronostici.find(
        (p) =>
          String(p.partitaId) === String(prossima.id) &&
          String(p.utenteId) === String(utente?.id),
      )
    : null;

  const stats = [
    { label: 'Giocatori in rosa', value: giocatori.length, icon: Users, to: '/squadra' },
    {
      label: 'Partite in calendario',
      value: partite.length,
      icon: CalendarDays,
      to: '/calendario',
    },
    {
      label: miaRiga ? `Fantavolley (#${miaRiga.posizione})` : 'Fantavolley',
      value: miaRiga ? `${miaRiga.totale} pt` : '0 pt',
      icon: Sparkles,
      to: '/fanta',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <Card className="overflow-hidden p-0">
        <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,540px)_1fr]">
          <div className="aspect-[4/3] w-full overflow-hidden bg-panel-2">
            {copertina ? (
              <img
                src={copertina}
                alt={`${squadra.nome} ${stagione}`.trim()}
                className="h-full w-full object-cover object-center"
                loading="eager"
                width={1600}
                height={1200}
              />
            ) : (
              /* Nessuna foto caricata: logo HB grande stilizzato. */
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-accent via-accent-strong to-accent-hover p-6">
                <LogoHB className="h-28 w-28 drop-shadow-2xl" showBg={false} />
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-on-accent/80">
                  Hitora Banzai
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-col justify-center gap-4 p-5 sm:p-6 lg:p-8">
            <div className="flex flex-wrap items-center gap-2">
              {stagione && (
                <Badge className="w-fit bg-accent text-on-accent shadow-lg shadow-black/20">
                  Stagione {stagione}
                </Badge>
              )}
              {utente && (
                <Badge className="bg-panel-2 text-ink-soft ring-1 ring-line-strong">
                  Ciao, {utente.nome} ({isAdmin ? 'Admin' : 'Giocatore'})
                </Badge>
              )}
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl lg:text-4xl">
                {squadra.nome || 'Hitora Banzai'}
              </h1>
              {club && club !== squadra.nome && (
                <p className="mt-1 text-sm text-ink-soft sm:text-base">{club}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink to="/fanta" variant="primary" size="sm">
                <Sparkles size={15} />
                Fantavolley
              </ButtonLink>
              {isAdmin && (
                <ButtonLink to="/scout/nuovo" variant="outline" size="sm">
                  <ClipboardList size={15} />
                  Nuovo scout
                </ButtonLink>
              )}
              <ButtonLink to="/squadra" variant="outline" size="sm">
                Vedi la rosa
                <ChevronRight size={15} />
              </ButtonLink>
              <ButtonLink to="/calendario" variant="outline" size="sm">
                Calendario
                <ChevronRight size={15} />
              </ButtonLink>
            </div>
          </div>
        </div>
      </Card>

      {/* Statistiche rapide */}
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon, to }) => (
          <Link key={label} to={to} className="group">
            <Card className="flex items-center gap-4 p-4 transition-colors duration-150 group-hover:border-line-strong group-hover:bg-panel-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent-text ring-1 ring-accent/25">
                <Icon size={20} />
              </div>
              <div>
                <p className="text-2xl font-semibold leading-none text-ink">{value}</p>
                <p className="mt-1.5 text-xs text-ink-mute">{label}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {/* Prossima partita */}
      <Section icon={Trophy} title="Prossima partita" subtitle="Dal calendario">
        {prossima ? (
          <div className="flex flex-1 flex-col justify-between gap-4">
            <div className="rounded-2xl border border-line bg-panel-2 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-lg font-semibold text-ink">vs {prossima.avversario}</p>
                <Badge
                  className={
                    prossima.tipo === 'amichevole'
                      ? 'bg-info/10 text-info ring-1 ring-info/30'
                      : 'bg-panel text-ink-soft ring-1 ring-line-strong'
                  }
                >
                  {prossima.tipo === 'amichevole' ? 'Amichevole' : 'Campionato'}
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={13} className="text-accent-text" />
                  {shortDate(prossima.dataISO)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={13} className="text-accent-text" />
                  {prossima.orarioInizio}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} className="text-accent-text" />
                  {prossima.luogo}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <ButtonLink
                to={`/fanta?partita=${encodeURIComponent(prossima.id)}&apri=1`}
                variant="primary"
                size="sm"
              >
                <Sparkles size={14} />
                {mioPronosticoProssima
                  ? 'Modifica pronostico Fantavolley'
                  : 'Inserisci pronostico Fantavolley'}
              </ButtonLink>
              <Link
                to="/calendario"
                className="text-sm font-medium text-accent-text transition-colors hover:text-accent-hover"
              >
                Vedi tutto il calendario
                <ChevronRight size={14} className="inline" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-4">
            <p className="text-sm text-ink-mute">Nessuna partita in calendario per ora.</p>
            <Link
              to="/calendario"
              className="text-sm font-medium text-accent-text transition-colors hover:text-accent-hover"
            >
              Vai al calendario
              <ChevronRight size={14} className="inline" />
            </Link>
          </div>
        )}
      </Section>

      {/* Personalizza */}
      <Link to="/impostazioni" className="group block">
        <Card className="flex items-center gap-4 p-5 transition-colors duration-150 group-hover:border-line-strong">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent-text ring-1 ring-accent/25">
            <Settings size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">Impostazioni &amp; Backup</p>
            <p className="mt-0.5 truncate text-sm text-ink-soft">
              {isAdmin
                ? 'Dati squadra, foto, utenti, tema e backup completo'
                : 'Tema, account e sincronizzazione dati'}
            </p>
            <p className="mt-1 text-xs font-medium text-accent-text">Apri le impostazioni</p>
          </div>
          <ChevronRight
            size={18}
            className="shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-1 group-hover:text-ink-mute"
          />
        </Card>
      </Link>
    </div>
  );
}
