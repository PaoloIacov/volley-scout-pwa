import { useState } from 'react';
import {
  Cloud,
  Database,
  Download,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Pencil,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  Shirt,
  Sun,
  Trash,
  Upload,
  User,
  Users,
} from 'lucide-react';
import { useSettings } from '../components/SettingsContext.jsx';
import { useAuth } from '../components/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSquadraAttiva } from '../hooks/useSquadre.js';
import {
  Badge,
  Button,
  ConfirmDialog,
  IconButton,
  PageHeader,
  Section,
  SegmentedControl,
} from '../components/ui.jsx';
import SquadraForm from '../forms/SquadraForm.jsx';
import { salvaSquadra } from '../services/squadre.js';
import {
  aggiornaRuoloUtente,
  eliminaUtente,
  getUtenti,
} from '../services/auth.js';
import { TEMA_LABELS } from '../services/impostazioni.js';
import { downloadJSON, openJSONFile, timestampJSON } from '../lib/json-io.js';
import {
  applicaBackup,
  buildBackup,
  descriviBackup,
  parseBackupData,
} from '../lib/backup.js';
import {
  downloadLatestJSONFromDrive,
  googleDriveConfigurato,
  uploadJSONToDrive,
} from '../services/google-drive.js';

const TEMA_OPTIONS = [
  { value: 'scuro', label: TEMA_LABELS.scuro, icon: Moon },
  { value: 'chiaro', label: TEMA_LABELS.chiaro, icon: Sun },
  { value: 'sistema', label: TEMA_LABELS.sistema, icon: Monitor },
];

export default function Impostazioni() {
  const { settings, dark, update, replace, reset } = useSettings();
  const { utente, isAdmin, logout } = useAuth();
  const squadra = useSquadraAttiva();
  const toast = useToast();

  const [pendingBackup, setPendingBackup] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [driveBusy, setDriveBusy] = useState('');
  const [squadraFormOpen, setSquadraFormOpen] = useState(false);
  const [utenti, setUtentiState] = useState(() => getUtenti());
  const [utenteDaEliminare, setUtenteDaEliminare] = useState(null);

  const refreshUtenti = () => setUtentiState(getUtenti());

  const handleExport = () => {
    downloadJSON(buildBackup(settings), timestampJSON('backup_hitora_banzai'));
    toast.show('Backup completo esportato in JSON (inclusi utenti e Fantavolley).');
  };

  const handleDriveExport = async () => {
    if (!isAdmin) return;
    setDriveBusy('export');
    try {
      await uploadJSONToDrive(buildBackup(settings), timestampJSON('backup_hitora_banzai'));
      toast.show('Backup esportato su Google Drive.');
    } catch (error) {
      console.error('Esportazione Google Drive fallita', error);
      toast.show(error.message || 'Esportazione su Google Drive non riuscita.', 'error');
    } finally {
      setDriveBusy('');
    }
  };

  const handleDriveRefresh = async () => {
    setDriveBusy('refresh');
    try {
      const { data, filename } = await downloadLatestJSONFromDrive();
      const payload = parseBackupData(data);
      if (!payload) {
        throw new Error('Il backup più recente non è riconoscibile.');
      }
      setPendingBackup(payload);
      toast.show(`Trovato il backup più recente: ${filename}.`);
    } catch (error) {
      console.error('Aggiornamento Google Drive fallito', error);
      toast.show(error.message || 'Aggiornamento da Google Drive non riuscito.', 'error');
    } finally {
      setDriveBusy('');
    }
  };

  const handleImportClick = async () => {
    const data = await openJSONFile();
    if (data === null) return;

    if (data?.__invalid) {
      toast.show('Il file JSON non è valido.', 'error');
      return;
    }

    const payload = parseBackupData(data);
    if (payload) {
      setPendingBackup(payload);
      return;
    }

    toast.show('Il file non contiene un backup riconoscibile.', 'error');
  };

  const confirmImport = () => {
    applicaBackup(pendingBackup, replace);
    refreshUtenti();
    setPendingBackup(null);
    toast.show('Backup importato con successo!');
  };

  const handleReset = () => {
    reset();
    setConfirmReset(false);
    toast.show('Impostazioni predefinite ripristinate.', 'info');
  };

  const handleSaveSquadra = (dati) => {
    if (!isAdmin) return;
    salvaSquadra(dati);
    setSquadraFormOpen(false);
    toast.show('Dati della squadra aggiornati.');
  };

  const toggleRuolo = (target) => {
    if (!isAdmin) return;
    const prossimo = target.ruolo === 'admin' ? 'giocatore' : 'admin';
    aggiornaRuoloUtente(target.id, prossimo);
    refreshUtenti();
    toast.show(`Ruolo di ${target.nome} ${target.cognome} impostato su ${prossimo}.`);
  };

  const confirmDeleteUtente = () => {
    if (!isAdmin || !utenteDaEliminare) return;
    eliminaUtente(utenteDaEliminare.id);
    refreshUtenti();
    setUtenteDaEliminare(null);
    toast.show('Utente eliminato.', 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Settings}
        title="Impostazioni"
        subtitle={
          isAdmin
            ? 'Account, dati squadra, utenti, aspetto e backup JSON completo'
            : 'Account, aspetto e sincronizzazione dati'
        }
      />

      {/* Account corrente */}
      {utente && (
        <Section
          icon={User}
          title="Il tuo account"
          subtitle={`Connesso come @${utente.username}`}
          actions={
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut size={15} />
              Esci
            </Button>
          }
        >
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-ink">
              {utente.nome} {utente.cognome}
            </span>
            <Badge
              className={
                isAdmin
                  ? 'bg-accent/15 text-accent-text ring-1 ring-accent/25'
                  : 'bg-panel-2 text-ink-soft ring-1 ring-line-strong'
              }
            >
              {isAdmin ? (
                <>
                  <Shield size={12} />
                  Admin
                </>
              ) : (
                'Giocatore'
              )}
            </Badge>
          </div>
          {!isAdmin && (
            <p className="mt-2 text-xs text-ink-mute">
              Per abilitare i privilegi di amministratore, un admin può promuoverti qui oppure
              impostare <code>&quot;ruolo&quot;: &quot;admin&quot;</code> nel file JSON di backup e
              reimportarlo.
            </p>
          )}
        </Section>
      )}

      {/* Dati squadra (solo Admin) */}
      {isAdmin && (
        <Section
          icon={Shirt}
          title="Dati squadra"
          subtitle="Nome, club, stagione e foto di copertina di Hitora Banzai"
          actions={
            <Button variant="outline" size="sm" onClick={() => setSquadraFormOpen(true)}>
              <Pencil size={14} />
              Modifica squadra
            </Button>
          }
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-soft">
            <span>
              <strong className="text-ink">Nome:</strong> {squadra.nome}
            </span>
            {squadra.club && (
              <span>
                <strong className="text-ink">Club:</strong> {squadra.club}
              </span>
            )}
            {squadra.stagione && (
              <span>
                <strong className="text-ink">Stagione:</strong> {squadra.stagione}
              </span>
            )}
          </div>
        </Section>
      )}

      {/* Gestione utenti e ruoli (solo Admin) */}
      {isAdmin && (
        <Section
          icon={Users}
          title="Utenti registrati e ruoli"
          subtitle={`${utenti.length} ${utenti.length === 1 ? 'account' : 'account'} salvati nel JSON dell'app`}
        >
          {utenti.length === 0 ? (
            <p className="text-sm text-ink-mute">Nessun utente registrato.</p>
          ) : (
            <div className="space-y-2">
              {utenti.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-panel-2 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {u.nome} {u.cognome}{' '}
                      <span className="font-normal text-ink-mute">(@{u.username})</span>
                    </p>
                    <div className="mt-1">
                      <Badge
                        className={
                          u.ruolo === 'admin'
                            ? 'bg-accent/15 text-accent-text ring-1 ring-accent/25'
                            : 'bg-panel text-ink-soft ring-1 ring-line-strong'
                        }
                      >
                        {u.ruolo === 'admin' ? 'Admin' : 'Giocatore'}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => toggleRuolo(u)}>
                      {u.ruolo === 'admin' ? 'Imposta Giocatore' : 'Rendi Admin'}
                    </Button>
                    {String(u.id) !== String(utente?.id) && (
                      <IconButton
                        label={`Elimina ${u.nome} ${u.cognome}`}
                        variant="danger"
                        onClick={() => setUtenteDaEliminare(u)}
                      >
                        <Trash size={14} />
                      </IconButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {/* Aspetto */}
      <Section icon={Palette} title="Aspetto" subtitle="Tema scuro, chiaro o dal sistema">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SegmentedControl
            ariaLabel="Seleziona il tema"
            options={TEMA_OPTIONS}
            value={settings.tema}
            onChange={(tema) => {
              update({ tema });
              toast.show(`Tema ${TEMA_LABELS[tema].toLowerCase()} applicato.`, 'info');
            }}
          />
          <p className="text-xs text-ink-mute">
            Tema attivo:{' '}
            <Badge className="bg-accent/15 text-accent-text ring-1 ring-accent/25">
              {settings.tema === 'sistema'
                ? `Sistema (${dark ? 'scuro' : 'chiaro'})`
                : TEMA_LABELS[settings.tema]}
            </Badge>
          </p>
        </div>
      </Section>

      {/* Dati e backup */}
      <Section
        icon={Database}
        title="Dati e backup"
        subtitle="Squadra, rosa, calendario, scout, utenti di login, Fantavolley e tema in un unico JSON"
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExport}>
            <Download size={16} />
            Esporta tutto
          </Button>
          {isAdmin && (
            <Button
              variant="outline"
              onClick={handleDriveExport}
              disabled={!googleDriveConfigurato() || driveBusy !== ''}
              title={!googleDriveConfigurato() ? 'Configura VITE_GOOGLE_CLIENT_ID' : undefined}
            >
              <Cloud size={16} />
              {driveBusy === 'export' ? 'Esporto…' : 'Esporta su Drive'}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleDriveRefresh}
            disabled={!googleDriveConfigurato() || driveBusy !== ''}
            title={!googleDriveConfigurato() ? 'Configura VITE_GOOGLE_CLIENT_ID' : undefined}
          >
            <RefreshCw size={16} />
            {driveBusy === 'refresh' ? 'Aggiorno…' : 'Aggiorna dati da Drive'}
          </Button>
          <Button variant="outline" onClick={handleImportClick}>
            <Upload size={16} />
            Importa backup
          </Button>
          <Button variant="danger" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={16} />
            Ripristina tema
          </Button>
        </div>
        <p className="mt-3 text-xs text-ink-mute">
          L&apos;export include tutti i dati dell&apos;app: squadra, rosa, calendario, scout,
          credenziali e ruoli utenti, pronostici e classifica Fantavolley. Puoi anche modificare
          manualmente il campo <code>&quot;ruolo&quot;: &quot;admin&quot;</code> nel JSON e
          reimportarlo.
        </p>
      </Section>

      {isAdmin && squadraFormOpen && (
        <SquadraForm
          open
          squadra={squadra}
          onCancel={() => setSquadraFormOpen(false)}
          onSave={handleSaveSquadra}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingBackup)}
        title="Importa backup"
        message={`Vuoi sovrascrivere i dati attuali con il contenuto del file (${descriviBackup(
          pendingBackup,
        )})? L'operazione non può essere annullata.`}
        confirmLabel="Importa"
        onConfirm={confirmImport}
        onCancel={() => setPendingBackup(null)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Ripristina impostazioni"
        message="Tornare al tema predefinito? Rosa, calendario, scout, utenti e Fantavolley non vengono toccati."
        confirmLabel="Ripristina"
        onConfirm={handleReset}
        onCancel={() => setConfirmReset(false)}
      />

      {isAdmin && (
        <ConfirmDialog
          open={Boolean(utenteDaEliminare)}
          title="Elimina utente"
          message={
            utenteDaEliminare &&
            `Vuoi eliminare l'account di ${utenteDaEliminare.nome} ${utenteDaEliminare.cognome} (@${utenteDaEliminare.username})?`
          }
          confirmLabel="Elimina"
          onConfirm={confirmDeleteUtente}
          onCancel={() => setUtenteDaEliminare(null)}
        />
      )}
    </div>
  );
}
