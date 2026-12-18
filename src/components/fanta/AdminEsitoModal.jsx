import { useState } from 'react';
import { Check, Lock, RotateCcw, Shield } from 'lucide-react';
import { Button, Field, Modal, inputClass } from '../ui.jsx';
import { RISULTATI_GARA } from '../../lib/fanta-scoring.js';

function ChipPicker({ giocatori, selezionati, onToggle, labelPrefix }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {giocatori.map((g) => {
        const attivo = selezionati.includes(String(g.id));
        return (
          <button
            key={g.id}
            type="button"
            aria-pressed={attivo}
            aria-label={`${labelPrefix} ${g.nome} ${g.cognome}`}
            onClick={() => onToggle(String(g.id))}
            className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              attivo
                ? 'border-accent bg-accent text-on-accent'
                : 'border-line-strong bg-panel-2 text-ink hover:border-ink-faint'
            }`}
          >
            #{g.numeroMaglia} {g.nome} {g.cognome}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Modale Admin per impostare o sovrascrivere manualmente l'esito reale di una
 * partita (titolari 1° set, marcatori, pericolo pubblico, risultato e blocco).
 */
export default function AdminEsitoModal({
  open,
  partita,
  giocatori = [],
  esitoCorrente,
  haOverrideManuale = false,
  onSave,
  onResetManuale,
  onClose,
}) {
  const [titolariSet1Ids, setTitolariSet1Ids] = useState(
    () => esitoCorrente?.titolariSet1Ids ?? [],
  );
  const [marcatoriIds, setMarcatoriIds] = useState(() => esitoCorrente?.marcatoriIds ?? []);
  const [pericoloPubblicoIds, setPericoloPubblicoIds] = useState(
    () => esitoCorrente?.pericoloPubblicoIds ?? [],
  );
  const [risultato, setRisultato] = useState(() => esitoCorrente?.risultato ?? '');
  const [bloccata, setBloccata] = useState(() => Boolean(esitoCorrente?.bloccata));

  const toggleIn = (setter) => (id) =>
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleSave = () => {
    onSave({
      titolariSet1Ids,
      marcatoriIds,
      pericoloPubblicoIds,
      risultato,
      bloccata,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Esito reale Admin · vs ${partita?.avversario ?? ''}`}
      icon={Shield}
      footer={
        <>
          {haOverrideManuale && (
            <Button variant="danger" size="sm" onClick={onResetManuale}>
              <RotateCcw size={14} />
              Usa dati scout
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Annulla
          </Button>
          <Button variant="primary" onClick={handleSave}>
            <Check size={16} />
            Salva esito
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-xs text-ink-mute">
          {esitoCorrente?.scout
            ? `Scout collegato (${esitoCorrente.scout.completato ? 'completato' : 'in corso'}). Qui puoi modificare manualmente i risultati usati per il calcolo punti Fantavolley.`
            : 'Nessuno scout completato collegato: puoi inserire manualmente i dati reali della partita per calcolare subito i punti.'}
        </p>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-panel-2 px-3.5 py-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={bloccata}
            onChange={(e) => setBloccata(e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
          <Lock size={15} className="text-accent-text" />
          <span>Blocca inserimento/modifica pronostici ai giocatori</span>
        </label>

        <Field label="Risultato gara" htmlFor="admin-esito-risultato">
          <select
            id="admin-esito-risultato"
            className={inputClass(false)}
            value={risultato}
            onChange={(e) => setRisultato(e.target.value)}
          >
            <option value="">Non impostato</option>
            {RISULTATI_GARA.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label={`Titolari del 1° set (${titolariSet1Ids.length} selezionati)`}
          hint="Usati per calcolare i punti della formazione fantatitolari."
        >
          <ChipPicker
            giocatori={giocatori}
            selezionati={titolariSet1Ids}
            onToggle={toggleIn(setTitolariSet1Ids)}
            labelPrefix="Titolare 1° set"
          />
        </Field>

        <Field
          label="Miglior/i Marcatore/i"
          hint="Puoi selezionarne più di uno in caso di pari merito."
        >
          <ChipPicker
            giocatori={giocatori}
            selezionati={marcatoriIds}
            onToggle={toggleIn(setMarcatoriIds)}
            labelPrefix="Marcatore"
          />
        </Field>

        <Field
          label="Top Pericolo Pubblico"
          hint="Puoi selezionarne più di uno in caso di pari merito."
        >
          <ChipPicker
            giocatori={giocatori}
            selezionati={pericoloPubblicoIds}
            onToggle={toggleIn(setPericoloPubblicoIds)}
            labelPrefix="Pericolo pubblico"
          />
        </Field>
      </div>
    </Modal>
  );
}
