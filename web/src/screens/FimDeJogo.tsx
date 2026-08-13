import { useEffect } from "react";

interface Props {
  acertos: number;
  total: number;
  motivo: "vidas" | "concluiu";
  recorde: number;
  onRegistrarRecorde: (acertos: number) => void;
  onJogarDeNovo: () => void;
  onSair: () => void;
}

export function FimDeJogo({ acertos, total, motivo, recorde, onRegistrarRecorde, onJogarDeNovo, onSair }: Props) {
  useEffect(() => {
    onRegistrarRecorde(acertos);
  }, [acertos, onRegistrarRecorde]);

  const bateuRecorde = acertos > recorde;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 p-6 text-center">
      <div>
        <p className="text-sm font-medium uppercase tracking-wider text-slate-500">
          {motivo === "vidas" ? "Te quedaste sin vidas" : "Completaste el tema"}
        </p>
        <p className="mt-3 text-6xl font-bold tabular-nums text-slate-100">{acertos}</p>
        <p className="mt-1 text-sm text-slate-400">
          {acertos === 1 ? "acierto" : "aciertos"} de {total} {total === 1 ? "pregunta" : "preguntas"}
        </p>
      </div>

      {bateuRecorde ? (
        <p className="rounded-full bg-amber-400/15 px-4 py-1.5 text-sm font-semibold text-amber-300">
          🏆 Nuevo récord en este tema
        </p>
      ) : (
        recorde > 0 && <p className="text-sm text-slate-500">Tu récord: {recorde}</p>
      )}

      <div className="flex w-full flex-col gap-2.5">
        <button
          type="button"
          onClick={onJogarDeNovo}
          autoFocus
          className="w-full rounded-xl bg-sky-500 px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
        >
          Jugar de nuevo
        </button>
        <button
          type="button"
          onClick={onSair}
          className="w-full rounded-xl border border-white/10 px-4 py-3.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
        >
          Cambiar de tema
        </button>
      </div>
    </div>
  );
}
