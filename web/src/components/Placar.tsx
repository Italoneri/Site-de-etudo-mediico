import { VIDAS_INICIAIS } from "../hooks/useQuiz";

interface Props {
  acertos: number;
  indice: number;
  total: number;
  vidas: number;
  dicas: number;
  podeUsarDica: boolean;
  onUsarDica: () => void;
  onSair: () => void;
}

export function Placar({ acertos, indice, total, vidas, dicas, podeUsarDica, onUsarDica, onSair }: Props) {
  return (
    <header className="flex items-center gap-3">
      <button
        type="button"
        onClick={onSair}
        className="rounded-lg px-2 py-1.5 text-sm text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
        aria-label="Volver a la selección de temas"
      >
        ←
      </button>

      <div
        className="flex gap-1 text-lg leading-none"
        role="status"
        aria-label={`${vidas} de ${VIDAS_INICIAIS} vidas restantes`}
      >
        {Array.from({ length: VIDAS_INICIAIS }, (_, i) => (
          <span key={i} className={i < vidas ? "" : "opacity-25 grayscale"} aria-hidden>
            ❤️
          </span>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-3 text-sm">
        <span className="tabular-nums text-slate-400">
          {Math.min(indice + 1, total)}
          <span className="text-slate-600">/{total}</span>
        </span>
        <span className="tabular-nums font-semibold text-emerald-400">{acertos} ✓</span>

        <button
          type="button"
          onClick={onUsarDica}
          disabled={!podeUsarDica}
          className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-400/20 disabled:opacity-30 disabled:hover:bg-amber-400/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          aria-label={`Usar pista: eliminar dos opciones incorrectas. ${dicas} restantes`}
        >
          💡 {dicas}
        </button>
      </div>
    </header>
  );
}
