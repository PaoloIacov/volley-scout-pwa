import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  Plus,
  Trash,
} from 'lucide-react';
import { creaScout, eliminaScout, getScoutList } from '../services/scout.js';
import { getPartite } from '../services/calendario.js';
import { getGiocatori } from '../services/giocatori.js';
import { useSquadraAttiva } from '../hooks/useSquadre.js';
import { dayMonth, shortDate } from '../lib/dates.js';
import { useAuth } from '../components/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import ScoutForm from '../forms/ScoutForm.jsx';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PageHeader,
} from '../components/ui.jsx';

export default function Scout() {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { partitaIndex } = useParams();
  const squadra = useSquadraAttiva();
  const [scoutList, setScoutList] = useState(() => getScoutList(squadra.id));
  const [toDelete, setToDelete] = useState(null); // scout da eliminare

  const richiestaNuovo = pathname === '/scout/nuovo' || partitaIndex !== undefined;

  // Solo gli admin possono creare nuovi scout.
  if (!isAdmin && richiestaNuovo) {
    return <Navigate to="/scout" replace />;
  }

  // Arrivo da "/scout/nuovo" (Home) o da "/scout/nuovo/:partitaIndex" (Calendario).
  const formAperto = isAdmin && richiestaNuovo;

  const prefill = (() => {
    if (partitaIndex === undefined) return null;
    const partita = getPartite(squadra.id)[Number(partitaIndex)];
    if (!partita) return null;
    return {
      partitaId: partita.id,
      data: partita.dataISO,
      orarioInizio: partita.orarioInizio,
      avversario: partita.avversario,
      luogo: partita.luogo,
      tipo: partita.tipo,
    };
  })();

  const chiudiForm = () => navigate('/scout', { replace: true });

  const handleSave = (dati) => {
    if (!isAdmin) return;
    const scout = creaScout({ ...dati, squadraId: squadra.id });
    toast.show(`Scout contro ${scout.avversario} creato. Buon lavoro!`);
    navigate(`/scout/${scout.id}`, { replace: true });
  };

  const handleDelete = () => {
    if (!isAdmin || !toDelete) return;
    eliminaScout(toDelete.id);
    setScoutList(getScoutList(squadra.id));
    setToDelete(null);
    toast.show(`Scout contro ${toDelete.avversario} eliminato.`, 'info');
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        icon={ClipboardList}
        title="Scout"
        subtitle={`${scoutList.length} ${scoutList.length === 1 ? 'rilevamento' : 'rilevamenti'} · ${squadra.nome}`}
        actions={
          isAdmin && (
            <ButtonLink to="/scout/nuovo" className="w-full sm:w-auto">
              <Plus size={16} />
              Nuovo scout
            </ButtonLink>
          )
        }
      />

      {scoutList.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Nessuno scout ancora"
          description={
            isAdmin
              ? 'Crea il primo rilevamento statistico: puoi farlo anche da una partita del calendario.'
              : 'Non ci sono ancora scout registrati.'
          }
          action={
            isAdmin && (
              <ButtonLink to="/scout/nuovo" variant="primary">
                <Plus size={16} />
                Nuovo scout
              </ButtonLink>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {scoutList.map((scout) => {
            const { day, month } = dayMonth(scout.data);
            return (
              <Card key={scout.id} className="overflow-hidden p-0">
                <div className="flex items-start gap-3.5 p-4 sm:p-5">
                  <div className="flex h-13 w-13 shrink-0 flex-col items-center justify-center rounded-2xl border border-accent/25 bg-accent/10 text-accent-text sm:h-14 sm:w-14">
                    <span className="text-lg font-bold leading-none">{day}</span>
                    <span className="mt-1 text-[10px] font-semibold uppercase tracking-widest">
                      {month}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-base font-semibold leading-snug text-ink sm:text-lg">
                        vs {scout.avversario}
                      </p>
                      {scout.completato && (
                        <Badge className="bg-ok/15 text-ok ring-1 ring-ok/30">
                          <CheckCircle2 size={12} />
                          Completato
                        </Badge>
                      )}
                      {scout.squadraOsservata === 'avversaria' && (
                        <Badge className="bg-panel-2 text-ink-soft ring-1 ring-line-strong">
                          Avversaria
                        </Badge>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-mute">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={12} />
                        {shortDate(scout.data)}
                      </span>
                      {scout.orarioInizio && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} />
                          {scout.orarioInizio}
                        </span>
                      )}
                    </div>
                    {scout.luogo && (
                      <p className="mt-0.5 flex items-start gap-1 text-xs leading-snug text-ink-mute">
                        <MapPin size={12} className="mt-0.5 shrink-0" />
                        <span className="min-w-0">{scout.luogo}</span>
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <Badge
                        className={
                          scout.tipo === 'amichevole'
                            ? 'bg-info/10 text-info ring-1 ring-info/30'
                            : 'bg-panel-2 text-ink-soft ring-1 ring-line'
                        }
                      >
                        {scout.tipo === 'amichevole' ? 'Amichevole' : 'Campionato'}
                      </Badge>
                      <Badge className="bg-panel-2 text-ink-soft ring-1 ring-line">
                        {scout.azioni.length} {scout.azioni.length === 1 ? 'azione' : 'azioni'} ·{' '}
                        {scout.sets.length} {scout.sets.length === 1 ? 'set' : 'set'}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-line/70 bg-panel-2/35 px-4 py-2.5 sm:justify-end sm:px-5">
                  <ButtonLink
                    to={`/scout/${scout.id}`}
                    size="sm"
                    variant="outline"
                    className="flex-1 justify-between sm:flex-none sm:justify-center"
                  >
                    <span>Apri</span>
                    <ChevronRight size={15} />
                  </ButtonLink>
                  {isAdmin && (
                    <IconButton label="Elimina" variant="danger" onClick={() => setToDelete(scout)}>
                      <Trash size={15} />
                    </IconButton>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {formAperto && (
        <ScoutForm
          key={partitaIndex ?? 'new'}
          open
          prefill={prefill}
          squadra={squadra}
          giocatori={getGiocatori(squadra.id)}
          onCancel={chiudiForm}
          onSave={handleSave}
        />
      )}

      {isAdmin && (
        <ConfirmDialog
          open={Boolean(toDelete)}
          title="Elimina scout"
          message={
            toDelete &&
            `Sei sicuro di voler eliminare lo scout contro ${toDelete.avversario}? Verranno persi i ${toDelete.azioni.length} dati rilevati. L'operazione non può essere annullata.`
          }
          confirmLabel="Elimina"
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
