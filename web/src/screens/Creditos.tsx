import type { BancoPerguntas } from "../types";

interface Props {
  bancos: BancoPerguntas[];
  onVoltar: () => void;
}

export function Creditos({ bancos, onVoltar }: Props) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 p-5 pb-10">
      <header className="flex items-center gap-3 pt-4">
        <button
          type="button"
          onClick={onVoltar}
          className="rounded-lg px-2 py-1.5 text-sm text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          aria-label="Volver"
        >
          ←
        </button>
        <h1 className="text-xl font-bold text-slate-100">Créditos de las imágenes</h1>
      </header>

      <p className="text-sm leading-relaxed text-slate-400">
        Todas las imágenes provienen de Wikimedia Commons bajo licencias que permiten su reutilización con atribución. Cada línea
        enlaza al archivo original y a su licencia correspondiente.
      </p>

      {bancos.map((banco) => (
        <section key={banco.tema} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">{banco.temaRotulo}</h2>
          <ul className="flex flex-col gap-1.5">
            {banco.perguntas.map((pergunta) => (
              <li key={pergunta.id} className="text-xs leading-relaxed text-slate-400">
                <a
                  href={pergunta.atribuicao.paginaCommons}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-slate-300 underline underline-offset-2 hover:text-white"
                >
                  {pergunta.correta}
                </a>
                {" — "}
                {pergunta.atribuicao.autor}
                {" · "}
                {pergunta.atribuicao.licencaUrl ? (
                  <a
                    href={pergunta.atribuicao.licencaUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="underline underline-offset-2 hover:text-slate-200"
                  >
                    {pergunta.atribuicao.licenca}
                  </a>
                ) : (
                  pergunta.atribuicao.licenca
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
