import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronRight,
  Hand,
  Plus,
  Shield,
  ShieldCheck,
  Trash,
  Upload,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { getGiocatori, setGiocatori } from '../services/giocatori.js';
import { getScoutList } from '../services/scout.js';
import { getSquadraAttiva } from '../services/squadre.js';
import { riconoscimentiSquadra } from '../lib/scout-stats.js';
import { openJSONFile } from '../lib/json-io.js';
import { useAuth } from '../components/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import GiocatoreForm from '../forms/GiocatoreForm.jsx';
import Riconoscimenti from '../components/scout/Riconoscimenti.jsx';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PageHeader,
} from '../components/ui.jsx';

const RUOLO_ICONS = {
  Schiacciatore: Zap,
  Opposto: ArrowUpRight,
  Centrale: Shield,
  Libero: ShieldCheck,
  Palleggiatore: Hand,
};

function ruoloIcon(ruolo) {
  if (!ruolo) return User;
  const key = ruolo.charAt(0).toUpperCase() + ruolo.slice(1).toLowerCase();
  return RUOLO_ICONS[key] ?? User;
}

export default function Squadra() {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const squadra = getSquadraAttiva();
  const [giocatori, setGiocatoriState] = useState(() => getGiocatori(squadra.id));
  const [formOpen, setFormOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null); // { giocatore, index }
  const [pendingImport, setPendingImport] = useState(null);

  const persist = (list) => {
    setGiocatori(squadra.id, list);
    setGiocatoriState(getGiocatori(squadra.id));
  };

  const openNew = () => {
    if (!isAdmin) return;
    setFormOpen(true);
  };

  const handleSave = (giocatore) => {
    if (!isAdmin) return;
    persist([...giocatori, giocatore]);
    setFormOpen(false);
    toast.show('Giocatore aggiunto alla rosa.');
  };

  const handleDelete = () => {
    if (!isAdmin || !toDelete) return;
    const { giocatore, index } = toDelete;
    persist(giocatori.filter((_, i) => i !== index));
    setToDelete(null);
    toast.show(`${giocatore.nome} ${giocatore.cognome} rimosso dalla rosa.`, 'info');
  };

  const handleImportClick = async () => {
    if (!isAdmin) return;
    const data = await openJSONFile();
    if (data === null) return;
    if (data?.__invalid || !Array.isArray(data)) {
      toast.show('Il file non contiene un array di giocatori valido.', 'error');
      return;
    }
    setPendingImport(data);
  };

  const confirmImport = () => {
    if (!isAdmin || !pendingImport) return;
    setGiocatori(squadra.id, pendingImport);
    setGiocatoriState(getGiocatori(squadra.id));
    setPendingImport(null);
    toast.show('Giocatori importati con successo!');
  };

  const riconoscimenti = riconoscimentiSquadra(getScoutList(squadra.id), giocatori);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Users}
        title={isAdmin ? 'Gestione giocatori' : 'Rosa squadra'}
        subtitle={`${giocatori.length} ${
          giocatori.length === 1 ? 'giocatore' : 'giocatori'
        } in rosa · ${squadra.nome}`}
        actions={
          isAdmin && (
            <>
              <Button onClick={openNew}>
                <Plus size={16} />
                Nuovo
              </Button>
              <Button variant="outline" onClick={handleImportClick}>
                <Upload size={16} />
                Importa
              </Button>
            </>
          )
        }
      />

      {giocatori.length === 0 ? (
        <EmptyState
          icon={Users}
          title="La rosa è vuota"
          description={
            isAdmin
              ? 'Aggiungi il primo giocatore oppure importa un file JSON esportato in precedenza.'
              : 'La rosa non contiene ancora giocatori.'
          }
          action={
            isAdmin && (
              <Button onClick={openNew}>
                <Plus size={16} />
                Aggiungi giocatore
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {giocatori.map((giocatore, index) => {
            const Icon = ruoloIcon(giocatore.ruolo);
            return (
              <Card
                key={giocatore.id}
                className="p-0 transition-colors duration-150 hover:border-line-strong"
              >
                <div className="flex items-center gap-2 py-2 pl-4 pr-2">
                  <Link
                    to={`/squadra/${giocatore.id}`}
                    aria-label={`Apri il profilo di ${giocatore.nome} ${giocatore.cognome}`}
                    className="group flex min-w-0 flex-1 items-center gap-4 py-2"
                  >
                    <div className="flex aspect-[4/5] w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-accent to-accent-strong text-lg font-bold text-on-accent shadow-lg shadow-accent/30">
                      {giocatore.foto ? (
                        <img
                          src={giocatore.foto}
                          alt={`Foto di ${giocatore.nome} ${giocatore.cognome}`}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        giocatore.numeroMaglia
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink sm:text-base">
                        {giocatore.nome} {giocatore.cognome}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft">
                        <Icon size={14} className="text-accent-text" />
                        {giocatore.ruolo}
                      </p>
                    </div>
                    <ChevronRight
                      size={18}
                      className="shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink-mute"
                    />
                  </Link>
                  {isAdmin && (
                    <IconButton
                      label="Elimina"
                      variant="danger"
                      onClick={() => setToDelete({ giocatore, index })}
                    >
                      <Trash size={15} />
                    </IconButton>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Riconoscimenti
        riconoscimenti={riconoscimenti}
        titolo="Migliori della squadra"
        sottotitolo="Statistiche cumulative di tutti gli scout della squadra."
      />

      {isAdmin && (
        <>
          <GiocatoreForm
            open={formOpen}
            giocatore={null}
            onCancel={() => setFormOpen(false)}
            onSave={handleSave}
          />

          <ConfirmDialog
            open={Boolean(toDelete)}
            title="Elimina giocatore"
            message={
              toDelete &&
              `Sei sicuro di voler eliminare ${toDelete.giocatore.nome} ${toDelete.giocatore.cognome}? L'operazione non può essere annullata.`
            }
            confirmLabel="Elimina"
            onConfirm={handleDelete}
            onCancel={() => setToDelete(null)}
          />

          <ConfirmDialog
            open={Boolean(pendingImport)}
            title="Importa giocatori"
            message={`Vuoi sostituire i ${giocatori.length} giocatori attuali con i ${
              pendingImport?.length ?? 0
            } giocatori importati?`}
            confirmLabel="Sostituisci"
            onConfirm={confirmImport}
            onCancel={() => setPendingImport(null)}
          />
        </>
      )}
    </div>
  );
}
