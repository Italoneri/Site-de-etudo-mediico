import { GradeAlternativas } from "../components/GradeAlternativas";
import { ImagemComCredito } from "../components/ImagemComCredito";
import { Placar } from "../components/Placar";
import { useQuiz } from "../hooks/useQuiz";
import { ROTULO_MODALIDADE, type BancoPerguntas } from "../types";
import { FimDeJogo } from "./FimDeJogo";

interface Props {
  banco: BancoPerguntas;
  recorde: number;
  onRegistrarRecorde: (acertos: number) => void;
  onSair: () => void;
}

export function Jogo({ banco, recorde, onRegistrarRecorde, onSair }: Props) {
  const { estado, responder, proxima, usarDica, reiniciar } = useQuiz(banco.perguntas);

  if (estado.fase.nome === "fim") {
    return (
      <FimDeJogo
        acertos={estado.acertos}
        total={estado.total}
        motivo={estado.fase.motivo}
        recorde={recorde}
        onRegistrarRecorde={onRegistrarRecorde}
        onJogarDeNovo={reiniciar}
        onSair={onSair}
      />
    );
  }

  const { rodada } = estado;
  if (!rodada) {
    return <p className="p-6 text-slate-400">No hay preguntas disponibles en este tema.</p>;
  }

  const revelado = estado.fase.nome === "revelado";
  const escolhida = estado.fase.nome === "revelado" ? estado.fase.escolhida : null;
  const acertou = estado.fase.nome === "revelado" && estado.fase.acertou;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-4 p-4 pb-8">
      <Placar
        acertos={estado.acertos}
        indice={estado.indice}
        total={estado.total}
        vidas={estado.vidas}
        dicas={estado.dicas}
        podeUsarDica={!revelado && estado.dicas > 0 && estado.eliminadas.length === 0}
        onUsarDica={usarDica}
        onSair={onSair}
      />

      <ImagemComCredito
        arquivo={rodada.pergunta.imagem.arquivo}
        urlOriginal={rodada.pergunta.imagem.imagemUrl}
        atribuicao={rodada.pergunta.atribuicao}
        alt={`Hallazgo de patología — ${ROTULO_MODALIDADE[rodada.pergunta.modalidade]}. Identifica el diagnóstico.`}
      />

      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-base font-semibold text-slate-100">{rodada.pergunta.enunciado}</h1>
        <span className="shrink-0 rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-400">
          {ROTULO_MODALIDADE[rodada.pergunta.modalidade]}
        </span>
      </div>

      <GradeAlternativas
        alternativas={rodada.alternativas}
        correta={rodada.pergunta.correta}
        escolhida={escolhida}
        eliminadas={estado.eliminadas}
        bloqueado={revelado}
        onEscolher={responder}
      />

      {revelado && (
        <section
          className={[
            "rounded-xl border p-4",
            acertou ? "border-emerald-400/30 bg-emerald-500/10" : "border-rose-400/30 bg-rose-500/10",
          ].join(" ")}
          aria-live="polite"
        >
          <p className={`text-sm font-semibold ${acertou ? "text-emerald-300" : "text-rose-300"}`}>
            {acertou ? "Correcto" : `Incorrecto — era ${rodada.pergunta.correta}`}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{rodada.pergunta.explicacao}</p>

          {rodada.pergunta.descricaoOriginal && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-300">
                Descripción original de la fuente
              </summary>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-400">
                {rodada.pergunta.descricaoOriginal}
              </p>
            </details>
          )}

          <button
            type="button"
            onClick={proxima}
            autoFocus
            className="mt-4 w-full rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            {estado.vidas <= 0 || estado.indice + 1 >= estado.total ? "Ver resultado" : "Siguiente"}
          </button>
        </section>
      )}
    </div>
  );
}
