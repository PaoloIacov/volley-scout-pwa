import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Squadra from './pages/Squadra.jsx';
import Giocatore from './pages/Giocatore.jsx';
import Calendario from './pages/Calendario.jsx';
import Scout from './pages/Scout.jsx';
import ScoutSessione from './pages/ScoutSessione.jsx';
import Fantavolley from './pages/Fantavolley.jsx';
import Impostazioni from './pages/Impostazioni.jsx';
import Login from './pages/Login.jsx';
import AggiornaApp from './components/AggiornaApp.jsx';
import { useAuth } from './components/AuthContext.jsx';
import { migraDati } from './services/squadre.js';

// Primo avvio / migrazione verso Hitora Banzai (squadra unica).
migraDati();

export default function App() {
  const { utente } = useAuth();

  if (!utente) {
    return (
      <>
        <Login />
        <AggiornaApp />
      </>
    );
  }

  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<Home />} />
          <Route path="/squadre" element={<Navigate to="/home" replace />} />
          <Route path="/squadra" element={<Squadra />} />
          <Route path="/squadra/:id" element={<Giocatore />} />
          <Route path="/calendario" element={<Calendario />} />
          <Route path="/scout" element={<Scout />} />
          <Route path="/scout/nuovo" element={<Scout />} />
          <Route path="/scout/nuovo/:partitaIndex" element={<Scout />} />
          <Route path="/scout/:id" element={<ScoutSessione />} />
          <Route path="/fanta" element={<Fantavolley />} />
          <Route path="/impostazioni" element={<Impostazioni />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Route>
      </Routes>
      <AggiornaApp />
    </>
  );
}
