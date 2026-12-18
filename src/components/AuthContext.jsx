import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import {
  accediUtente,
  esciUtente,
  getUtenteCorrente,
  getVersioneAuth,
  giocatorePerUtente,
  notificaAuth,
  registraUtente,
  subscribeAuth,
} from '../services/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const versione = useSyncExternalStore(subscribeAuth, getVersioneAuth, getVersioneAuth);

  const utente = useMemo(() => {
    void versione;
    return getUtenteCorrente();
  }, [versione]);

  const giocatore = useMemo(() => giocatorePerUtente(utente), [utente]);
  const isAdmin = utente?.ruolo === 'admin';

  const login = useCallback((credenziali) => accediUtente(credenziali), []);
  const register = useCallback((dati) => registraUtente(dati), []);
  const logout = useCallback(() => esciUtente(), []);
  const refreshAuth = useCallback(() => notificaAuth(), []);

  const value = useMemo(
    () => ({ utente, giocatore, isAdmin, login, register, logout, refreshAuth }),
    [utente, giocatore, isAdmin, login, register, logout, refreshAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere usato dentro <AuthProvider>');
  return ctx;
}
