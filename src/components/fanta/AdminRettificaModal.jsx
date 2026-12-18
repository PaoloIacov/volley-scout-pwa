import { useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import { Button, Field, Modal, inputClass } from '../ui.jsx';

/**
 * Modale Admin per modificare manualmente i punti in classifica di un giocatore
 * (sia impostando il totale finale desiderato, sia tramite bonus/malus diretto).
 */
export default function AdminRettificaModal({ open, riga, onSave, onClose }) {
  const [totaleDesiderato, setTotaleDesiderato] = useState(() => String(riga?.totale ?? 0));
  const [nota, setNota] = useState(() => riga?.rettificaNota ?? '');

  if (!riga) return null;

  const basePronostici = Number(riga.puntiPronostici) || 0;
  const parsedTotale = Number(totaleDesiderato);
  const rettificaCalcolata = Number.isFinite(parsedTotale)
    ? parsedTotale - basePronostici
    : Number(riga.rettificaPunti) || 0;

  const handleSubmit = (event) => {
    event?.preventDefault();
    if (!Number.isFinite(parsedTotale)) return;
    onSave(riga.utenteId, rettificaCalcolata, nota.trim());
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Modifica punti · ${riga.nome}`}
      icon={Pencil}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Annulla
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={!Number.isFinite(parsedTotale)}>
            <Check size={16} />
            Salva punteggio
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-panel-2 p-3 text-center">
          <div>
            <p className="text-xs text-ink-mute">Punti da pronostici</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-ink">{basePronostici}</p>
          </div>
          <div>
            <p className="text-xs text-ink-mute">Rettifica admin</p>
            <p
              className={`mt-1 text-lg font-bold tabular-nums ${
                rettificaCalcolata > 0
                  ? 'text-ok'
                  : rettificaCalcolata < 0
                    ? 'text-ko'
                    : 'text-ink-soft'
              }`}
            >
              {rettificaCalcolata > 0 ? `+${rettificaCalcolata}` : rettificaCalcolata}
            </p>
          </div>
        </div>

        <Field
          label="Totale punti in classifica *"
          htmlFor="rettifica-totale"
          hint="Imposta direttamente il punteggio finale che vuoi vedere in classifica (puoi anche usare +/- qui sotto)."
        >
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTotaleDesiderato(String((Number(totaleDesiderato) || 0) - 1))}
            >
              -1
            </Button>
            <input
              id="rettifica-totale"
              type="number"
              step="0.5"
              className={`${inputClass(false)} text-center font-semibold`}
              value={totaleDesiderato}
              onChange={(e) => setTotaleDesiderato(e.target.value)}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTotaleDesiderato(String((Number(totaleDesiderato) || 0) + 1))}
            >
              +1
            </Button>
          </div>
        </Field>

        <Field label="Nota (facoltativa)" htmlFor="rettifica-nota">
          <input
            id="rettifica-nota"
            type="text"
            placeholder="Es. Bonus recupero giornata o rettifica manuale"
            className={inputClass(false)}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
        </Field>

        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
