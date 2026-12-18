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
  Users,
} from 'lucide-react';
import { useSettings } from '../components/SettingsContext.jsx';
import { useAuth } from '../components/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSquadraAttiva } from '../hooks/useSquadre.js';
import LogoHB from '../components/LogoHB.jsx';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  IconButton,
  PageHeader,
  SegmentedControl,
} from '../components/ui.jsx';
import SquadraForm from '../forms/SquadraForm.jsx';
import { fotoSquadra, salvaSquadra } from '../services/squadre.js';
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

function inizialiUtente(utente) {
  const n = String(utente?.nome ?? '').trim()[0] ?? '';
  const c = String(utente?.cognome ?? '').trim()[0] ?? '';
  return (n + c).toUpperCase() || String(utente?.username ?? 'U').slice(0, 2).toUpperCase();
}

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

  const driveAttivo = googleDriveConfigurato();
  const copertina = fotoSquadra(squadra);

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
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        icon={Settings}
        title="Impostazioni"
        subtitle={
          isAdmin
            ? 'Account, squadra, utenti, tema e backup'
            : 'Account, tema e sincronizzazione dati'
        }
      />

      {/* Account corrente: compatto su una sola riga */}
      {utente && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-sm font-bold text-accent-text ring-1 ring-accent/25">
                {inizialiUtente(utente)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-ink sm:text-base">
                    {utente.nome} {utente.cognome}
                  </p>
                  <Badge
                    className={
                      isAdmin
                        ? 'bg-accent/15 text-accent-text ring-1 ring-accent/25'
                        : 'bg-panel-2 text-ink-soft ring-1 ring-line-strong'
                    }
                  >
                    {isAdmin ? (
                      <>
                        <Shield size={11} />
                        Admin
                      </>
                    ) : (
                      'Giocatore'
                    )}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-xs text-ink-mute">@{utente.username}</p>
              </div>
            </div>

            <Button variant="outline" size="sm" className="shrink-0" onClick={logout}>
              <LogOut size={14} />
              Esci
            </Button>
          </div>

          {!isAdmin && (
            <p className="mt-3 border-t border-line/70 pt-2.5 text-xs leading-relaxed text-ink-mute">
              Per i permessi di amministratore chiedi a un admin oppure imposta{' '}
              <code>&quot;ruolo&quot;: &quot;admin&quot;</code> nel backup JSON e reimportalo.
            </p>
          )}
        </Card>
      )}

      {/* Dati squadra (solo Admin) */}
      {isAdmin && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-text ring-1 ring-accent/25">
                <Shirt size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-ink">Dati squadra</h2>
                <p className="truncate text-xs text-ink-mute">Identità, stagione e foto</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label="Modifica squadra"
              className="shrink-0"
              onClick={() => setSquadraFormOpen(true)}
            >
              <Pencil size={14} />
              <span className="sm:hidden">Modifica</span>
              <span className="hidden sm:inline">Modifica squadra</span>
            </Button>
          </div>

          <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex h-16 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-panel-2 sm:h-16 sm:w-24">
              {copertina ? (
                <img
                  src={copertina}
                  alt={`Foto ${squadra.nome}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center gap-2 bg-gradient-to-br from-accent/90 to-accent-strong px-3">
                  <LogoHB className="h-9 w-9" showBg={false} />
                  <span className="text-xs font-semibold text-on-accent/90 sm:hidden">
                    Nessuna foto caricata
                  </span>
                </div>
              )}
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="col-span-2 rounded-xl border border-line bg-panel-2/70 px-3 py-2 sm:col-span-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-mute">
                  Squadra
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-ink sm:text-sm">
                  {squadra.nome}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-panel-2/70 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-mute">
                  Club
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-ink sm:text-sm">
                  {squadra.club || '—'}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-panel-2/70 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-mute">
                  Stagione
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-ink sm:text-sm">
                  {squadra.stagione || '—'}
                </p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Gestione utenti e ruoli (solo Admin) */}
      {isAdmin && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-text ring-1 ring-accent/25">
                <Users size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-ink">Utenti registrati e ruoli</h2>
                <p className="truncate text-xs text-ink-mute">
                  Gestisci gli accessi e i permessi admin
                </p>
              </div>
            </div>
            <Badge className="shrink-0 bg-panel-2 text-ink-soft ring-1 ring-line">
              {utenti.length}
            </Badge>
          </div>

          {utenti.length === 0 ? (
            <p className="mt-3 text-sm text-ink-mute">Nessun utente registrato.</p>
          ) : (
            <div className="mt-3.5 space-y-2">
              {utenti.map((u) => {
                const isSelf = String(u.id) === String(utente?.id);
                return (
                  <div
                    key={u.id}
                    className="flex flex-col gap-2.5 rounded-xl border border-line bg-panel-2/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {u.nome} {u.cognome}
                        </p>
                        <p className="truncate text-xs text-ink-mute">@{u.username}</p>
                      </div>
                      <Badge
                        className={
                          u.ruolo === 'admin'
                            ? 'shrink-0 bg-accent/15 text-accent-text ring-1 ring-accent/25'
                            : 'shrink-0 bg-panel text-ink-soft ring-1 ring-line-strong'
                        }
                      >
                        {u.ruolo === 'admin' ? 'Admin' : 'Giocatore'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 sm:shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 sm:flex-none"
                        onClick={() => toggleRuolo(u)}
                      >
                        {u.ruolo === 'admin' ? 'Imposta Giocatore' : 'Rendi Admin'}
                      </Button>
                      {!isSelf && (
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
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Aspetto */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-text ring-1 ring-accent/25">
            <Palette size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink">Aspetto</h2>
            <p className="text-xs text-ink-mute">Tema scuro, chiaro o dal sistema</p>
          </div>
        </div>

        <div className="mt-3.5 space-y-3">
          <SegmentedControl
            ariaLabel="Seleziona il tema"
            options={TEMA_OPTIONS}
            value={settings.tema}
            onChange={(tema) => {
              update({ tema });
              toast.show(`Tema ${TEMA_LABELS[tema].toLowerCase()} applicato.`, 'info');
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
            <div className="flex items-center gap-2 text-xs text-ink-mute">
              <span>Attivo:</span>
              <Badge className="bg-accent/15 text-accent-text ring-1 ring-accent/25">
                {settings.tema === 'sistema'
                  ? `Sistema (${dark ? 'scuro' : 'chiaro'})`
                  : TEMA_LABELS[settings.tema]}
              </Badge>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={14} />
              Ripristina tema
            </Button>
          </div>
        </div>
      </Card>

      {/* Dati e backup: due gruppi chiari e simmetrici */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-text ring-1 ring-accent/25">
            <Database size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink">Dati e backup</h2>
            <p className="text-xs text-ink-mute">
              Salva o sincronizza tutti i dati dell&apos;app
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3.5">
          {/* Gruppo 1: File JSON locale */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-mute">
              File JSON locale
            </p>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={handleExport}>
                <Download size={15} className="shrink-0" />
                <span className="truncate">Esporta JSON</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full sm:w-auto"
                onClick={handleImportClick}
              >
                <Upload size={15} className="shrink-0" />
                <span className="truncate">Importa JSON</span>
              </Button>
            </div>
          </div>

          {/* Gruppo 2: Google Drive */}
          <div className="space-y-2 border-t border-line/60 pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-mute">
                Google Drive
              </p>
              {!driveAttivo && (
                <span className="text-[11px] text-ink-faint">Non configurato</span>
              )}
            </div>
            <div
              className={
                isAdmin
                  ? 'grid grid-cols-2 gap-2 sm:flex sm:flex-wrap'
                  : 'flex flex-col sm:flex-row'
              }
            >
              {isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full sm:w-auto"
                  onClick={handleDriveExport}
                  disabled={!driveAttivo || driveBusy !== ''}
                  title={!driveAttivo ? 'Configura VITE_GOOGLE_CLIENT_ID' : undefined}
                >
                  <Cloud size={15} className="shrink-0" />
                  <span className="truncate">
                    {driveBusy === 'export' ? 'Esporto…' : 'Esporta su Drive'}
                  </span>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="w-full sm:w-auto"
                onClick={handleDriveRefresh}
                disabled={!driveAttivo || driveBusy !== ''}
                title={!driveAttivo ? 'Configura VITE_GOOGLE_CLIENT_ID' : undefined}
              >
                <RefreshCw size={15} className="shrink-0" />
                <span className="truncate">
                  {driveBusy === 'refresh' ? 'Aggiorno…' : 'Aggiorna da Drive'}
                </span>
              </Button>
            </div>
          </div>

          <p className="border-t border-line/60 pt-3 text-xs leading-relaxed text-ink-mute">
            Il backup include squadra, rosa, calendario, scout, utenti e Fantavolley.
          </p>
        </div>
      </Card>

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
