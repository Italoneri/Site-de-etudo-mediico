/** Espelha `scripts/lib/schemas.ts`. Mudou lá, muda aqui. */

export type Modalidade = "macro" | "micro" | "radiologia";

export interface Atribuicao {
  autor: string;
  licenca: string;
  licencaUrl: string | null;
  paginaCommons: string;
}

export interface Pergunta {
  id: string;
  imagem: { arquivo: string; imagemUrl: string };
  atribuicao: Atribuicao;
  modalidade: Modalidade;
  enunciado: string;
  correta: string;
  distratores: [string, string, string];
  origemDistratores: "pool" | "gerado";
  explicacao: string;
  descricaoOriginal: string;
  revisar: boolean;
  motivoRevisao: string | null;
}

export interface BancoPerguntas {
  tema: string;
  temaRotulo: string;
  geradoEm: string;
  modelo: string;
  versaoPrompt: number;
  perguntas: Pergunta[];
}

export interface ResumoTema {
  slug: string;
  rotulo: string;
  totalPerguntas: number;
  arquivo: string;
}

export interface Indice {
  geradoEm: string;
  temas: ResumoTema[];
}

export const ROTULO_MODALIDADE: Record<Modalidade, string> = {
  macro: "Macroscopía",
  micro: "Microscopía",
  radiologia: "Radiología",
};
