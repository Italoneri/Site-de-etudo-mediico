import { useCallback, useMemo, useState } from "react";
import { embaralhar } from "../lib/shuffle";
import type { Pergunta } from "../types";

export const VIDAS_INICIAIS = 3;
export const DICAS_INICIAIS = 2;

/** Uma pergunta com as alternativas já embaralhadas para esta partida. */
export interface Rodada {
  pergunta: Pergunta;
  alternativas: string[];
}

type Fase =
  | { nome: "respondendo" }
  | { nome: "revelado"; escolhida: string; acertou: boolean }
  | { nome: "fim"; motivo: "vidas" | "concluiu" };

export interface EstadoQuiz {
  fase: Fase;
  rodada: Rodada | undefined;
  indice: number;
  total: number;
  acertos: number;
  vidas: number;
  dicas: number;
  eliminadas: string[];
}

function montarRodadas(perguntas: readonly Pergunta[]): Rodada[] {
  return embaralhar(perguntas).map((pergunta) => ({
    pergunta,
    alternativas: embaralhar([pergunta.correta, ...pergunta.distratores]),
  }));
}

export function useQuiz(perguntas: readonly Pergunta[]) {
  const [semente, setSemente] = useState(0);
  const rodadas = useMemo(() => montarRodadas(perguntas), [perguntas, semente]);

  const [indice, setIndice] = useState(0);
  const [fase, setFase] = useState<Fase>({ nome: "respondendo" });
  const [acertos, setAcertos] = useState(0);
  const [vidas, setVidas] = useState(VIDAS_INICIAIS);
  const [dicas, setDicas] = useState(DICAS_INICIAIS);
  const [eliminadas, setEliminadas] = useState<string[]>([]);

  const rodada = rodadas[indice];

  const responder = useCallback(
    (escolhida: string) => {
      if (fase.nome !== "respondendo" || !rodada) return;

      const acertou = escolhida === rodada.pergunta.correta;
      setFase({ nome: "revelado", escolhida, acertou });

      if (acertou) {
        setAcertos((n) => n + 1);
      } else {
        setVidas((n) => n - 1);
      }
    },
    [fase.nome, rodada],
  );

  const proxima = useCallback(() => {
    if (fase.nome !== "revelado") return;

    // A vida perdida nesta rodada já está em `vidas`; zerou, acabou.
    if (vidas <= 0) {
      setFase({ nome: "fim", motivo: "vidas" });
      return;
    }
    if (indice + 1 >= rodadas.length) {
      setFase({ nome: "fim", motivo: "concluiu" });
      return;
    }

    setIndice((n) => n + 1);
    setEliminadas([]);
    setFase({ nome: "respondendo" });
  }, [fase.nome, indice, rodadas.length, vidas]);

  const usarDica = useCallback(() => {
    if (fase.nome !== "respondendo" || dicas <= 0 || !rodada || eliminadas.length > 0) return;

    const erradas = rodada.alternativas.filter((a) => a !== rodada.pergunta.correta);
    setEliminadas(embaralhar(erradas).slice(0, 2));
    setDicas((n) => n - 1);
  }, [dicas, eliminadas.length, fase.nome, rodada]);

  const reiniciar = useCallback(() => {
    setSemente((n) => n + 1);
    setIndice(0);
    setFase({ nome: "respondendo" });
    setAcertos(0);
    setVidas(VIDAS_INICIAIS);
    setDicas(DICAS_INICIAIS);
    setEliminadas([]);
  }, []);

  const estado: EstadoQuiz = {
    fase,
    rodada,
    indice,
    total: rodadas.length,
    acertos,
    vidas,
    dicas,
    eliminadas,
  };

  return { estado, responder, proxima, usarDica, reiniciar };
}
