import { z } from "zod";

/** Configuração de tema — `data/config/themes.json`. */
export const temaSchema = z.object({
  slug: z.string().min(1),
  rotulo: z.string().min(1),
  categorias: z.array(z.string().min(1)).min(1),
});

export const configSchema = z.object({
  userAgentApp: z.string().min(1),
  maxDepth: z.number().int().min(0).max(6),
  requestDelayMs: z.number().int().min(0),
  licencasAceitas: z.array(z.string().min(1)).min(1),
  categoriasIgnoradas: z.array(z.string().min(1)),
  modalidades: z.record(z.array(z.string().min(1))),
  temas: z.array(temaSchema).min(1),
});

export type Tema = z.infer<typeof temaSchema>;
export type Config = z.infer<typeof configSchema>;

/** Atribuição exigida pela licença. Acompanha a imagem em todo lugar. */
export const atribuicaoSchema = z.object({
  autor: z.string().min(1),
  licenca: z.string().min(1),
  licencaUrl: z.string().url().nullable(),
  paginaCommons: z.string().url(),
});

export type Atribuicao = z.infer<typeof atribuicaoSchema>;

export const modalidadeSchema = z.enum(["macro", "micro", "radiologia"]);
export type Modalidade = z.infer<typeof modalidadeSchema>;

/** Uma imagem colhida do Commons, antes da geração de perguntas. */
export const imagemSchema = z.object({
  pageId: z.number().int(),
  titulo: z.string().min(1),
  arquivo: z.string().min(1),
  imagemUrl: z.string().url(),
  descricao: z.string(),
  modalidade: modalidadeSchema,
  atribuicao: atribuicaoSchema,
  categoriaOrigem: z.string().min(1),
});

export type Imagem = z.infer<typeof imagemSchema>;

export const bancoImagensSchema = z.object({
  tema: z.string().min(1),
  temaRotulo: z.string().min(1),
  coletadoEm: z.string().min(1),
  imagens: z.array(imagemSchema),
});

export type BancoImagens = z.infer<typeof bancoImagensSchema>;

/** Uma pergunta pronta para o quiz. */
export const perguntaSchema = z.object({
  id: z.string().min(1),
  imagem: z.object({
    arquivo: z.string().min(1),
    imagemUrl: z.string().url(),
  }),
  atribuicao: atribuicaoSchema,
  modalidade: modalidadeSchema,
  enunciado: z.string().min(1),
  correta: z.string().min(1),
  distratores: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1)]),
  origemDistratores: z.enum(["pool", "gerado"]),
  explicacao: z.string().min(1),
  descricaoOriginal: z.string(),
  revisar: z.boolean(),
  motivoRevisao: z.string().nullable(),
});

export type Pergunta = z.infer<typeof perguntaSchema>;

export const bancoPerguntasSchema = z.object({
  tema: z.string().min(1),
  temaRotulo: z.string().min(1),
  geradoEm: z.string().min(1),
  modelo: z.string().min(1),
  versaoPrompt: z.number().int(),
  perguntas: z.array(perguntaSchema),
});

export type BancoPerguntas = z.infer<typeof bancoPerguntasSchema>;

/** Índice consumido pela tela de seleção de tema. */
export const indiceSchema = z.object({
  geradoEm: z.string().min(1),
  temas: z.array(
    z.object({
      slug: z.string().min(1),
      rotulo: z.string().min(1),
      totalPerguntas: z.number().int().min(0),
      arquivo: z.string().min(1),
    }),
  ),
});

export type Indice = z.infer<typeof indiceSchema>;
