import { useState } from 'react';
import {
  AlertCircle,
  Cloud,
  LogIn,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import LogoHB from '../components/LogoHB.jsx';
import { useAuth } from '../components/AuthContext.jsx';
import { useSettings } from '../components/SettingsContext.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  Badge,
  Button,
  Card,
  Field,
  SegmentedControl,
  inputClass,
} from '../components/ui.jsx';
import { getGiocatori } from '../services/giocatori.js';
import { getSquadraAttiva } from '../services/squadre.js';
import { openJSONFile } from '../lib/json-io.js';
import { applicaBackup, descriviBackup, parseBackupData } from '../lib/backup.js';
import {
  downloadLatestJSONFromDrive,
  googleDriveConfigurato,
} from '../services/google-drive.js';

const MODALITA = [
  { value: 'login', label: 'Accedi', icon: LogIn },
  { value: 'register', label: 'Registrati', icon: UserPlus },
];

export default function Login() {
  const { login, register } = useAuth();
  const { replace } = useSettings();
  const toast = useToast();

  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nome, setNome] = useState('');
  const [cognome, setCognome] = useState('');
  const [error, setError] = useState('');
  const [driveBusy, setDriveBusy] = useState(false);
  const [rosaCount, setRosaCount] = useState(() => {
    const squadra = getSquadraAttiva();
    return squadra ? getGiocatori(squadra.id).length : 0;
  });

  const refreshRosaCount = () => {
    const squadra = getSquadraAttiva();
    setRosaCount(squadra ? getGiocatori(squadra.id).length : 0);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');
    const result =
      mode === 'login'
        ? login({ username, password })
        : register({ username, password, nome, cognome });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    toast.show(
      mode === 'login'
        ? `Benvenuto, ${result.utente.nome}!`
        : `Account creato! Benvenuto in Hitora Banzai, ${result.utente.nome}.`,
    );
  };

  const handleImportJSON = async () => {
    setError('');
    const data = await openJSONFile();
    if (data === null) return;
    const payload = parseBackupData(data);
    if (!payload) {
      toast.show('Il file non contiene un backup riconoscibile.', 'error');
      return;
    }
    applicaBackup(payload, replace);
    refreshRosaCount();
    toast.show(`Dati caricati: ${descriviBackup(payload)}.`);
  };

  const handleDriveRefresh = async () => {
    setError('');
    setDriveBusy(true);
    try {
      const { data, filename } = await downloadLatestJSONFromDrive();
      const payload = parseBackupData(data);
      if (!payload) {
        throw new Error('Il backup più recente su Drive non è riconoscibile.');
      }
      applicaBackup(payload, replace);
      refreshRosaCount();
      toast.show(`Dati aggiornati da Drive (${filename}).`);
    } catch (err) {
      toast.show(err.message || 'Aggiornamento da Google Drive non riuscito.', 'error');
    } finally {
      setDriveBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-app px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        {/* Branding Hitora Banzai */}
        <div className="flex flex-col items-center text-center">
          <LogoHB className="h-20 w-20 drop-shadow-xl" />
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-ink">Hitora Banzai</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Accesso riservato ai giocatori della squadra
          </p>
        </div>

        {/* Form Login / Registrazione */}
        <Card className="p-6">
          <div className="mb-5 flex justify-center">
            <SegmentedControl
              ariaLabel="Modalità di accesso"
              options={MODALITA}
              value={mode}
              onChange={(next) => {
                setMode(next);
                setError('');
              }}
            />
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nome *" htmlFor="auth-nome">
                  <input
                    id="auth-nome"
                    type="text"
                    autoComplete="given-name"
                    placeholder="Es. Mario"
                    className={inputClass(false)}
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Cognome *" htmlFor="auth-cognome">
                  <input
                    id="auth-cognome"
                    type="text"
                    autoComplete="family-name"
                    placeholder="Es. Rossi"
                    className={inputClass(false)}
                    value={cognome}
                    onChange={(e) => setCognome(e.target.value)}
                    required
                  />
                </Field>
              </div>
            )}

            <Field label="Username *" htmlFor="auth-username">
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                placeholder="Es. mrossi"
                className={inputClass(false)}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </Field>

            <Field
              label="Password *"
              htmlFor="auth-password"
              hint={
                mode === 'register'
                  ? 'Almeno 4 caratteri. Di default l’account nasce come Giocatore.'
                  : undefined
              }
            >
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                className={inputClass(false)}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-ko/30 bg-ko/10 px-3.5 py-3 text-xs font-medium text-ko"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" variant="primary" className="w-full">
              {mode === 'login' ? (
                <>
                  <LogIn size={16} />
                  Accedi
                </>
              ) : (
                <>
                  <UserPlus size={16} />
                  Registrati ed entra
                </>
              )}
            </Button>
          </form>

          {mode === 'register' && (
            <p className="mt-3 text-center text-xs text-ink-mute">
              Nome e cognome devono coincidere con un giocatore già presente nella rosa di Hitora
              Banzai.
            </p>
          )}
        </Card>

        {/* Caricamento backup JSON prima del login (nuovo dispositivo / rosa vuota) */}
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-ink-soft">
              <Users size={15} className="text-accent-text" />
              <span>Rosa su questo dispositivo:</span>
              <Badge
                className={
                  rosaCount > 0
                    ? 'bg-ok/10 text-ok ring-1 ring-ok/30'
                    : 'bg-warn/10 text-warn ring-1 ring-warn/30'
                }
              >
                {rosaCount} {rosaCount === 1 ? 'giocatore' : 'giocatori'}
              </Badge>
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-mute">
            Primo accesso su questo dispositivo? Importa il JSON della squadra per caricare la rosa
            e gli account prima di accedere.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleImportJSON}>
              <Upload size={14} />
              Importa backup JSON
            </Button>
            {googleDriveConfigurato() && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDriveRefresh}
                disabled={driveBusy}
              >
                <Cloud size={14} />
                {driveBusy ? 'Carico…' : 'Carica da Drive'}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
