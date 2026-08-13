import type { ResumoTema } from "../types";

interface Props {
  temas: ResumoTema[];
  recordes: Record<string, number>;
  onEscolher: (tema: ResumoTema) => void;
  onAbrirCreditos: () => void;
}

export function SelecaoTema({ temas, recordes, onEscolher, onAbrirCreditos }: Props) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 p-5 pb-10">
      <header className="pt-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-100">PathoQuiz</h1>
        <p className="mt-1 text-sm text-slate-400">
          Elige un tema e identifica el hallazgo. 3 vidas, 2 pistas por partida.
        </p>
      </header>

      {temas.length === 0 ? (
        <div className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-5">
          <p className="text-sm font-medium text-amber-200">Ningún tema disponible</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Ejecuta la ingesta y la generación del banco:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-300">
            npm run ingest -- --tema pulmao --limit 60{"\n"}
            npm run generate -- --tema pulmao
          </pre>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {temas.map((tema) => {
            const recorde = recordes[tema.slug] ?? 0;
            return (
              <li key={tema.slug}>
                <button
                  type="button"
                  onClick={() => onEscolher(tema)}
                  className="group flex w-full flex-col items-start gap-1 rounded-xl border border-white/10 bg-slate-800/60 p-4 text-left transition-all hover:border-sky-400/50 hover:bg-slate-800 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
                >
                  <span className="font-semibold text-slate-100">{tema.rotulo}</span>
                  <span className="text-xs text-slate-400">
                    {tema.totalPerguntas} {tema.totalPerguntas === 1 ? "pregunta" : "preguntas"}
                    {recorde > 0 && <span className="text-amber-400/80"> · récord {recorde}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <footer className="mt-auto border-t border-white/5 pt-5 text-xs leading-relaxed text-slate-500">
        <p>
          Imágenes de{" "}
          <a
            href="https://commons.wikimedia.org"
            target="_blank"
            rel="noreferrer noopener"
            className="underline underline-offset-2 hover:text-slate-300"
          >
            Wikimedia Commons
          </a>
          , bajo licencias Creative Commons y dominio público. La autoría y la licencia de cada imagen aparecen sobre ella
          durante el juego.{" "}
          <button
            type="button"
            onClick={onAbrirCreditos}
            className="underline underline-offset-2 hover:text-slate-300"
          >
            Ver todos los créditos
          </button>
          .
        </p>
        <p className="mt-2">
          Proyecto personal de estudio. No es una herramienta diagnóstica ni sustituye material didáctico revisado.
        </p>
      </footer>
    </div>
  );
}
