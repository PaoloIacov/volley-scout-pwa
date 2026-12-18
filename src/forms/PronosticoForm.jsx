import { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { Button, Field, Modal, inputClass } from '../components/ui.jsx';
import { RISULTATI_GARA, SLOT_FORMAZIONE } from '../lib/fanta-scoring.js';

function normalizzaRuolo(ruolo) {
  return String(ruolo ?? '').trim().toLowerCase();
}

/** Select giocatori della rosa con quelli del ruolo preferito raggruppati in cima. */
function PlayerSelect({ id, value, onChange, giocatori, ruoloPreferito = '', placeholder = 'Seleziona giocatore…' }) {
  const { nelRuolo, altri } = useMemo(() => {
    const pref = normalizzaRuolo(ruoloPreferito);
    if (!pref) return { nelRuolo: [], altri: giocatori };
    const match = [];
    const rest = [];
    giocatori.forEach((g) => {
      if (normalizzaRuolo(g.ruolo) === pref) match.push(g);
      else rest.push(g);
    });
    return { nelRuolo: match, altri: rest };
  }, [giocatori, ruoloPreferito]);

  const labelGiocatore = (g) => `#${g.numeroMaglia} ${g.nome} ${g.cognome} (${g.ruolo})`;

  return (
    <select id={id} className={inputClass(false)} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {nelRuolo.length > 0 ? (
        <>
          <optgroup label={`Nel ruolo (${ruoloPreferito})`}>
            {nelRuolo.map((g) => (
              <option key={g.id} value={g.id}>
                {labelGiocatore(g)}
              </option>
            ))}
          </optgroup>
          {altri.length > 0 && (
            <optgroup label="Altri giocatori">
              {altri.map((g) => (
                <option key={g.id} value={g.id}>
                  {labelGiocatore(g)}
                </option>
              ))}
            </optgroup>
          )}
        </>
      ) : (
        giocatori.map((g) => (
          <option key={g.id} value={g.id}>
            {labelGiocatore(g)}
          </option>
        ))
      )}
    </select>
  );
}

/**
 * Form modale per inserire o modificare un pronostico Fantavolley.
 * In modalità admin consente anche di scegliere per quale utente salvare,
 * impostare l'esito del Jolly e forzare manualmente i punti della partita.
 */
export default function PronosticoForm({
  open,
  partita,
  giocatori = [],
  pronostico = null,
  utenteCorrente,
  utenti = [],
  isAdmin = false,
  adminMode = false,
  onCancel,
  onSave,
}) {
  const [utenteId, setUtenteId] = useState(
    () => pronostico?.utenteId || utenteCorrente?.id || utenti[0]?.id || '',
  );
  const [formazione, setFormazione] = useState(() =>
    Object.fromEntries(
      SLOT_FORMAZIONE.map((slot) => [slot.id, pronostico?.formazione?.[slot.id] ?? '']),
    ),
  );
  const [marcatoreId, setMarcatoreId] = useState(() => pronostico?.marcatoreId ?? '');
  const [pericoloPubblicoId, setPericoloPubblicoId] = useState(
    () => pronostico?.pericoloPubblicoId ?? '',
  );
  const [risultato, setRisultato] = useState(() => pronostico?.risultato ?? '');
  const [jolly, setJolly] = useState(() => pronostico?.jolly ?? '');
  const [jollyEsito, setJollyEsito] = useState(() => pronostico?.jollyEsito ?? 'in_attesa');
  const [puntiManuali, setPuntiManuali] = useState(() =>
    pronostico?.puntiManuali !== null && pronostico?.puntiManuali !== undefined
      ? String(pronostico.puntiManuali)
      : '',
  );
  const [notaAdmin, setNotaAdmin] = useState(() => pronostico?.notaAdmin ?? '');
  const [errore, setErrore] = useState('');

  const setSlot = (slotId, val) => {
    setFormazione((prev) => ({ ...prev, [slotId]: val }));
    setErrore('');
  };

  const handleSubmit = (event) => {
    event?.preventDefault();
    const scelti = SLOT_FORMAZIONE.map((s) => formazione[s.id]).filter(Boolean);
    if (scelti.length < SLOT_FORMAZIONE.length) {
      setErrore('Seleziona tutti e 7 i giocatori della formazione fantatitolari.');
      return;
    }
    if (new Set(scelti).size !== scelti.length) {
      setErrore('Non puoi selezionare lo stesso giocatore due volte nella formazione.');
      return;
    }
    if (!marcatoreId) {
      setErrore('Seleziona il miglior marcatore.');
      return;
    }
    if (!pericoloPubblicoId) {
      setErrore('Seleziona la scommessa su Top Pericolo Pubblico.');
      return;
    }
    if (!risultato) {
      setErrore('Seleziona il risultato della gara.');
      return;
    }
    if (!utenteId) {
      setErrore('Seleziona un utente.');
      return;
    }

    const autore = utenti.find((u) => String(u.id) === String(utenteId)) ?? utenteCorrente;
    onSave({
      ...(pronostico?.id ? { id: pronostico.id } : {}),
      partitaId: partita.id,
      utenteId,
      giocatoreId: autore?.giocatoreId ?? '',
      autoreNome: autore ? `${autore.nome} ${autore.cognome}`.trim() : '',
      formazione,
      marcatoreId,
      pericoloPubblicoId,
      risultato,
      jolly: jolly.trim(),
      ...(isAdmin && adminMode
        ? {
            jollyEsito,
            puntiManuali: puntiManuali.trim() === '' ? null : Number(puntiManuali),
            notaAdmin: notaAdmin.trim(),
          }
        : {}),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={
        pronostico
          ? `Modifica pronostico · vs ${partita?.avversario ?? ''}`
          : `Nuovo pronostico · vs ${partita?.avversario ?? ''}`
      }
      icon={Sparkles}
      footer={
        <>
          <Button variant="outline" onClick={onCancel}>
            Annulla
          </Button>
          <Button variant="primary" onClick={handleSubmit}>
            <Check size={16} />
            Salva pronostico
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {isAdmin && adminMode && (
          <Field label="Giocatore (utente) *" htmlFor="fanta-utente">
            <select
              id="fanta-utente"
              className={inputClass(false)}
              value={utenteId}
              disabled={Boolean(pronostico)}
              onChange={(e) => setUtenteId(e.target.value)}
            >
              <option value="">Seleziona utente…</option>
              {utenti.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome} {u.cognome} (@{u.username})
                </option>
              ))}
            </select>
          </Field>
        )}

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-mute">
            Formazione fantatitolari (1° set)
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {SLOT_FORMAZIONE.map((slot) => (
              <Field key={slot.id} label={`${slot.label} *`} htmlFor={`slot-${slot.id}`}>
                <PlayerSelect
                  id={`slot-${slot.id}`}
                  value={formazione[slot.id]}
                  onChange={(val) => setSlot(slot.id, val)}
                  giocatori={giocatori}
                  ruoloPreferito={slot.ruoloPreferito}
                />
              </Field>
            ))}
          </div>
        </div>

        <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <Field
            label="Marcatore *"
            htmlFor="fanta-marcatore"
            hint="Chi farà più punti (attacco, muro, battuta)"
          >
            <PlayerSelect
              id="fanta-marcatore"
              value={marcatoreId}
              onChange={(val) => {
                setMarcatoreId(val);
                setErrore('');
              }}
              giocatori={giocatori}
            />
          </Field>

          <Field
            label="Top Pericolo Pubblico *"
            htmlFor="fanta-pericolo"
            hint="Chi farà più errori (=) nella partita"
          >
            <PlayerSelect
              id="fanta-pericolo"
              value={pericoloPubblicoId}
              onChange={(val) => {
                setPericoloPubblicoId(val);
                setErrore('');
              }}
              giocatori={giocatori}
            />
          </Field>
        </div>

        <Field label="Risultato gara *" htmlFor="fanta-risultato">
          <select
            id="fanta-risultato"
            className={inputClass(false)}
            value={risultato}
            onChange={(e) => {
              setRisultato(e.target.value);
              setErrore('');
            }}
          >
            <option value="">Seleziona risultato…</option>
            {RISULTATI_GARA.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Jolly (previsione libera)"
          htmlFor="fanta-jolly"
          hint="Scrivi una previsione speciale/strana sulla partita: verrà convalidata manualmente dagli admin."
        >
          <textarea
            id="fanta-jolly"
            rows={3}
            placeholder="Es. Giannini opposto e Sergio a banda…"
            className={inputClass(false)}
            value={jolly}
            onChange={(e) => setJolly(e.target.value)}
          />
        </Field>

        {isAdmin && adminMode && (
          <div className="space-y-3 rounded-xl border border-accent/25 bg-accent/5 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-text">
              Controlli Admin (modifica a posteriori)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Stato Jolly" htmlFor="fanta-jolly-esito">
                <select
                  id="fanta-jolly-esito"
                  className={inputClass(false)}
                  value={jollyEsito}
                  onChange={(e) => setJollyEsito(e.target.value)}
                >
                  <option value="in_attesa">In attesa</option>
                  <option value="verificato">Verificato</option>
                  <option value="non_verificato">Non verificato</option>
                </select>
              </Field>
              <Field
                label="Override punti partita"
                htmlFor="fanta-punti-manuali"
                hint="Lascia vuoto per calcolo automatico"
              >
                <input
                  id="fanta-punti-manuali"
                  type="number"
                  step="0.5"
                  placeholder="Automatico"
                  className={inputClass(false)}
                  value={puntiManuali}
                  onChange={(e) => setPuntiManuali(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Nota admin" htmlFor="fanta-nota-admin">
              <input
                id="fanta-nota-admin"
                type="text"
                placeholder="Motivo modifica o nota visibile sul pronostico"
                className={inputClass(false)}
                value={notaAdmin}
                onChange={(e) => setNotaAdmin(e.target.value)}
              />
            </Field>
          </div>
        )}

        {errore && <p className="text-xs font-medium text-ko">{errore}</p>}

        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
