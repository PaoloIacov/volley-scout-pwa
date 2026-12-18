import { useState } from 'react';
import {
  Calendar,
  CalendarDays,
  ClipboardList,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Trash,
  Upload,
} from 'lucide-react';
import { getPartite, setPartite } from '../services/calendario.js';
import { getSquadraAttiva } from '../services/squadre.js';
import { openJSONFile } from '../lib/json-io.js';
import { dayMonth, parseDate, shortDate, todayISO } from '../lib/dates.js';
import { useAuth } from '../components/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import PartitaForm from '../forms/PartitaForm.jsx';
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

export default function Calendario() {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const squadra = getSquadraAttiva();
  const [partite, setPartiteState] = useState(() => getPartite(squadra.id));
  const [formState, setFormState] = useState(null); // { partita, index }
  const [toDelete, setToDelete] = useState(null); // { partita, index }
  const [pendingImport, setPendingImport] = useState(null);

  const persist = (list) => {
    setPartite(squadra.id, list);
    setPartiteState(getPartite(squadra.id));
  };

  const openNew = () => {
    if (!isAdmin) return;
    setFormState({ partita: null, index: -1 });
  };

  const openEdit = (partita, index) => {
    if (!isAdmin) return;
    setFormState({ partita, index });
  };

  const handleSave = (partita) => {
    if (!isAdmin || !formState) return;
    const list = [...partite];
    if (formState.index >= 0) list[formState.index] = partita;
    else list.push(partita);
    persist(list);
    setFormState(null);
    toast.show(
      formState.index >= 0 ? 'Partita aggiornata con successo.' : 'Partita aggiunta al calendario.',
    );
  };

  const handleDelete = () => {
    if (!isAdmin || !toDelete) return;
    const { partita, index } = toDelete;
    persist(partite.filter((_, i) => i !== index));
    setToDelete(null);
    toast.show(`Partita contro ${partita.avversario} eliminata.`, 'info');
  };

  const handleImportClick = async () => {
    if (!isAdmin) return;
    const data = await openJSONFile();
    if (data === null) return;
    const partiteImportate = Array.isArray(data) ? data : data?.partite;
    if (data?.__invalid || !Array.isArray(partiteImportate)) {
      toast.show('Il file non contiene un calendario di partite valido.', 'error');
      return;
    }
    setPendingImport(partiteImportate);
  };

  const confirmImport = () => {
    if (!isAdmin || !pendingImport) return;
    setPartite(squadra.id, pendingImport);
    setPartiteState(getPartite(squadra.id));
    setPendingImport(null);
    toast.show('Partite importate con successo!');
  };

  const today = todayISO();
  const todayTime = parseDate(today).getTime();

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        icon={CalendarDays}
        title="Calendario partite"
        subtitle={`${partite.length} ${
          partite.length === 1 ? 'partita' : 'partite'
        } in programma · ${squadra.nome}`}
        actions={
          isAdmin && (
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <Button className="w-full sm:w-auto" onClick={openNew}>
                <Plus size={16} />
                Nuova
              </Button>
              <Button variant="outline" className="w-full sm:w-auto" onClick={handleImportClick}>
                <Upload size={16} />
                Importa calendario
              </Button>
            </div>
          )
        }
      />

      {partite.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Nessuna partita in calendario"
          description={
            isAdmin
              ? 'Aggiungi la prima partita oppure importa il calendario completo da un file JSON.'
              : 'Nessuna partita ancora inserita in calendario.'
          }
          action={
            isAdmin && (
              <Button onClick={openNew}>
                <Plus size={16} />
                Aggiungi partita
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {partite.map((partita, index) => {
            const { day, month } = dayMonth(partita.dataISO);
            const isPast = parseDate(partita.dataISO).getTime() < todayTime;
            return (
              <Card
                key={`${partita.dataISO}-${index}`}
                className={`overflow-hidden p-0 ${isPast ? 'opacity-75' : ''}`}
              >
                <div className="flex items-start gap-3.5 p-4 sm:p-5">
                  <div
                    className={`flex h-13 w-13 shrink-0 flex-col items-center justify-center rounded-2xl border sm:h-14 sm:w-14 ${
                      isPast
                        ? 'border-line-strong bg-panel-2 text-ink-soft'
                        : 'border-accent/25 bg-accent/10 text-accent-text'
                    }`}
                  >
                    <span className="text-lg font-bold leading-none">{day}</span>
                    <span className="mt-1 text-[10px] font-semibold uppercase tracking-widest">
                      {month}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-base font-semibold leading-snug text-ink sm:text-lg">
                        vs {partita.avversario}
                      </p>
                      {isPast && (
                        <Badge className="bg-panel-2 text-ink-soft ring-1 ring-line-strong">
                          Passata
                        </Badge>
                      )}
                      <Badge
                        className={
                          partita.tipo === 'amichevole'
                            ? 'bg-info/10 text-info ring-1 ring-info/30'
                            : 'bg-panel-2 text-ink-soft ring-1 ring-line'
                        }
                      >
                        {partita.tipo === 'amichevole' ? 'Amichevole' : 'Campionato'}
                      </Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-mute">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={12} />
                        {shortDate(partita.dataISO)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {partita.orarioInizio}
                      </span>
                    </div>
                    {partita.luogo && (
                      <p className="mt-0.5 flex items-start gap-1 text-xs leading-snug text-ink-mute">
                        <MapPin size={12} className="mt-0.5 shrink-0" />
                        <span className="min-w-0">{partita.luogo}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-line/70 bg-panel-2/35 px-4 py-2.5 sm:justify-end sm:px-5">
                  <ButtonLink
                    to={`/fanta?partita=${encodeURIComponent(partita.id)}&apri=1`}
                    size="sm"
                    variant="outline"
                    className="flex-1 sm:flex-none"
                    aria-label={`Fantavolley contro ${partita.avversario}`}
                  >
                    <Sparkles size={14} />
                    Fanta
                  </ButtonLink>
                  {isAdmin && (
                    <>
                      <ButtonLink
                        to={`/scout/nuovo/${index}`}
                        size="sm"
                        variant="outline"
                        className="flex-1 sm:flex-none"
                        aria-label={`Scout contro ${partita.avversario}`}
                      >
                        <ClipboardList size={14} />
                        Scout
                      </ButtonLink>
                      <IconButton label="Modifica" onClick={() => openEdit(partita, index)}>
                        <Pencil size={15} />
                      </IconButton>
                      <IconButton
                        label="Elimina"
                        variant="danger"
                        onClick={() => setToDelete({ partita, index })}
                      >
                        <Trash size={15} />
                      </IconButton>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {isAdmin && formState && (
        <PartitaForm
          key={formState.index >= 0 ? `edit-${formState.index}` : 'new'}
          open
          partita={formState.partita}
          onCancel={() => setFormState(null)}
          onSave={handleSave}
        />
      )}

      {isAdmin && (
        <>
          <ConfirmDialog
            open={Boolean(toDelete)}
            title="Elimina partita"
            message={
              toDelete &&
              `Sei sicuro di voler eliminare la partita contro ${toDelete.partita.avversario}? L'operazione non può essere annullata.`
            }
            confirmLabel="Elimina"
            onConfirm={handleDelete}
            onCancel={() => setToDelete(null)}
          />

          <ConfirmDialog
            open={Boolean(pendingImport)}
            title="Importa partite"
            message={`Vuoi sostituire le ${partite.length} partite attuali con le ${
              pendingImport?.length ?? 0
            } partite importate?`}
            confirmLabel="Sostituisci"
            onConfirm={confirmImport}
            onCancel={() => setPendingImport(null)}
          />
        </>
      )}
    </div>
  );
}
