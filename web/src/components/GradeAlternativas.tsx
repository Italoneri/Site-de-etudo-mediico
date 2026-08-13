interface Props {
  alternativas: string[];
  correta: string;
  escolhida: string | null;
  eliminadas: string[];
  bloqueado: boolean;
  onEscolher: (alternativa: string) => void;
}

function estiloDe(
  alternativa: string,
  { correta, escolhida, eliminada }: { correta: string; escolhida: string | null; eliminada: boolean },
): string {
  if (eliminada) return "border-white/5 bg-slate-900/40 text-slate-600 line-through";

  if (escolhida === null) {
    return "border-white/10 bg-slate-800 text-slate-100 hover:border-sky-400/60 hover:bg-slate-700 active:scale-[0.98]";
  }
  if (alternativa === correta) return "border-emerald-400 bg-emerald-500/20 text-emerald-50";
  if (alternativa === escolhida) return "border-rose-400 bg-rose-500/20 text-rose-50";
  return "border-white/5 bg-slate-900/60 text-slate-500";
}

export function GradeAlternativas({ alternativas, correta, escolhida, eliminadas, bloqueado, onEscolher }: Props) {
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {alternativas.map((alternativa) => {
        const eliminada = eliminadas.includes(alternativa);
        const desabilitado = bloqueado || eliminada;

        return (
          <button
            key={alternativa}
            type="button"
            disabled={desabilitado}
            onClick={() => onEscolher(alternativa)}
            aria-label={eliminada ? `${alternativa} (eliminada por la pista)` : alternativa}
            className={[
              "min-h-16 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all duration-150",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400",
              "disabled:cursor-default",
              estiloDe(alternativa, { correta, escolhida, eliminada }),
            ].join(" ")}
          >
            {alternativa}
          </button>
        );
      })}
    </div>
  );
}
