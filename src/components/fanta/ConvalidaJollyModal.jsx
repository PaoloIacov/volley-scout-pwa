import { Check, Clock, Sparkles, X } from 'lucide-react';
import { Badge, Button, Modal } from '../ui.jsx';

/**
 * Finestra dedicata agli Admin per convalidare manualmente i Jolly
 * scommessi dai giocatori in una partita.
 */
export default function ConvalidaJollyModal({
  open,
  partita,
  pronostici = [],
  utenti = [],
  puntiJolly = 1,
  onImpostaEsito,
  onClose,
}) {
  const nomeUtente = (p) => {
    const u = utenti.find((item) => String(item.id) === String(p.utenteId));
    return u ? `${u.nome} ${u.cognome}`.trim() : p.autoreNome || 'Giocatore';
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Convalida Jolly · vs ${partita?.avversario ?? ''}`}
      icon={Sparkles}
      footer={
        <Button variant="primary" onClick={onClose}>
          Chiudi
        </Button>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-ink-mute">
          Convalida per ciascun giocatore se il Jolly si è verificato durante la partita (assegna{' '}
          <strong className="text-ink">+{puntiJolly} pt</strong> in classifica).
        </p>

        {pronostici.length === 0 ? (
          <p className="rounded-xl border border-line bg-panel-2 p-4 text-center text-sm text-ink-mute">
            Nessun pronostico registrato per questa partita.
          </p>
        ) : (
          <div className="space-y-3">
            {pronostici.map((p) => {
              const stato = p.jollyEsito || 'in_attesa';
              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-line bg-panel-2 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">{nomeUtente(p)}</p>
                    <Badge
                      className={
                        stato === 'verificato'
                          ? 'bg-ok/15 text-ok ring-1 ring-ok/30'
                          : stato === 'non_verificato'
                            ? 'bg-ko/15 text-ko ring-1 ring-ko/30'
                            : 'bg-warn/15 text-warn ring-1 ring-warn/30'
                      }
                    >
                      {stato === 'verificato'
                        ? `Verificato (+${puntiJolly} pt)`
                        : stato === 'non_verificato'
                          ? 'Non verificato (0 pt)'
                          : 'In attesa'}
                    </Badge>
                  </div>

                  <p className="rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink-soft">
                    {p.jolly ? `"${p.jolly}"` : <span className="italic text-ink-mute">Nessun Jolly inserito</span>}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant={stato === 'verificato' ? 'primary' : 'outline'}
                      onClick={() => onImpostaEsito(p.id, 'verificato')}
                    >
                      <Check size={14} />
                      Verificato
                    </Button>
                    <Button
                      size="sm"
                      variant={stato === 'non_verificato' ? 'danger' : 'outline'}
                      onClick={() => onImpostaEsito(p.id, 'non_verificato')}
                    >
                      <X size={14} />
                      Non verificato
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={stato === 'in_attesa'}
                      onClick={() => onImpostaEsito(p.id, 'in_attesa')}
                    >
                      <Clock size={14} />
                      In attesa
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
