import path from "node:path";
import { parseArgs } from "node:util";
import "dotenv/config";
import pLimit from "p-limit";
import { z } from "zod";

import { criarClienteAnthropic, MODELO, pedirEstruturado } from "./lib/anthropic.js";
import { RAIZ, lerJson, escreverJson } from "./lib/arquivos.js";
import {
  bancoImagensSchema,
  configSchema,
  type BancoPerguntas,
  type Imagem,
  type Pergunta,
} from "./lib/schemas.js";

const VERSAO_PROMPT = 1;

const { values: args } = parseArgs({
  options: {
    tema: { type: "string", multiple: true },
    limit: { type: "string" },
    force: { type: "boolean", default: false },
  },
});

const REGRAS = `Eres un patólogo que redacta un banco de preguntas de opción múltiple para un estudiante de medicina hispanohablante.

REGLA ABSOLUTA: NO ves la imagen. Trabaja exclusivamente con el título y la descripción proporcionados, que provienen de Wikimedia Commons. Nunca deduzcas un diagnóstico que el material no afirme.

- El título suele ser el diagnóstico mismo (ej.: "Bronchiectasis"). Eso basta, aunque no haya descripción larga.
- Descripción vacía Y título genérico (ej.: "Lung 3", "Specimen 12", "Case 4") no bastan: marca revisar.
- Título o descripción ambiguos, contradictorios, o que solo describen la técnica (ej.: "H&E stain, 40x") sin nombrar un hallazgo: marca revisar.
- Nunca adivines. Marcar revisar siempre es preferible a inventar.

IDIOMA — el material de origen está en inglés; tu salida debe estar en ESPAÑOL:
- No traduzcas literalmente. Redacta directamente en español a partir del contenido.
- Usa la terminología anatomopatológica estándar en español: "pulmón", "hígado", "riñón", "corazón", "hallazgo", "neoplasia", "inflamación", "carcinoma de células pequeñas", "bronquiectasia", "neumonía".
- Cuando el término en inglés sea el consagrado en la literatura y no tenga equivalente asentado, consérvalo entre paréntesis después del término en español.
- Los campos diagnosticoEn se mantienen en inglés; todos los demás campos de texto van en español.`;

const extracaoSchema = z.object({
  diagnosticoPt: z.string(),
  diagnosticoEn: z.string(),
  achados: z.array(z.string()),
  contexto: z.string().nullable(),
  confianca: z.enum(["alta", "media", "baixa"]),
  revisar: z.boolean(),
  motivoRevisao: z.string().nullable(),
});

type Extracao = z.infer<typeof extracaoSchema>;

const perguntaGeradaSchema = z.object({
  enunciado: z.string(),
  correta: z.string(),
  distratores: z.array(z.string()).length(3),
  origemDistratores: z.enum(["pool", "gerado"]),
  explicacao: z.string(),
  revisar: z.boolean(),
  motivoRevisao: z.string().nullable(),
});

const FERRAMENTA_EXTRACAO = {
  nome: "registrar_extracao",
  descricao: "Registra o diagnóstico ou estrutura principal extraído do material fornecido.",
  jsonSchema: {
    type: "object",
    properties: {
      diagnosticoPt: { type: "string", description: "Diagnóstico o estructura principal, EN ESPAÑOL. Cadena vacía si revisar=true." },
      diagnosticoEn: { type: "string", description: "El mismo término en inglés. Cadena vacía si revisar=true." },
      achados: { type: "array", items: { type: "string" }, description: "Hallazgos morfológicos citados explícitamente en el material, en español." },
      contexto: { type: ["string", "null"], description: "Contexto clínico en español, si el material lo trae." },
      confianca: { type: "string", enum: ["alta", "media", "baixa"] },
      revisar: { type: "boolean", description: "true quando o material não permite nomear o achado com segurança." },
      motivoRevisao: { type: ["string", "null"], description: "Por que precisa de revisão. null se revisar=false." },
    },
    required: ["diagnosticoPt", "diagnosticoEn", "achados", "contexto", "confianca", "revisar", "motivoRevisao"],
    additionalProperties: false,
  },
} as const;

const FERRAMENTA_PERGUNTA = {
  nome: "registrar_pergunta",
  descricao: "Registra a pergunta de múltipla escolha pronta para o quiz.",
  jsonSchema: {
    type: "object",
    properties: {
      enunciado: { type: "string", description: "La pregunta EN ESPAÑOL. Ej.: '¿Cuál es el diagnóstico de este hallazgo?'" },
      correta: { type: "string", description: "La opción correcta, EN ESPAÑOL." },
      distratores: {
        type: "array",
        items: { type: "string" },
        minItems: 3,
        maxItems: 3,
        description: "Tres opciones incorrectas EN ESPAÑOL, plausibles y del mismo tema, distinguibles de la correcta.",
      },
      origemDistratores: {
        type: "string",
        enum: ["pool", "gerado"],
        description: "'pool' se os três saíram da lista fornecida; 'gerado' se algum foi criado por você.",
      },
      explicacao: { type: "string", description: "1 a 3 frases EN ESPAÑOL explicando el porqué, basadas en el material proporcionado." },
      revisar: { type: "boolean" },
      motivoRevisao: { type: ["string", "null"] },
    },
    required: ["enunciado", "correta", "distratores", "origemDistratores", "explicacao", "revisar", "motivoRevisao"],
    additionalProperties: false,
  },
} as const;

/**
 * Vinte falhas idênticas de billing viram uma linha. O que importa é a causa
 * distinta, não a contagem de imagens que tropeçaram nela.
 */
function resumirFalhas(falhas: string[]): string[] {
  const porCausa = new Map<string, number>();
  for (const falha of falhas) {
    const causa = /"message":"([^"]+)"/.exec(falha)?.[1] ?? falha.split(": ").slice(1).join(": ") ?? falha;
    porCausa.set(causa, (porCausa.get(causa) ?? 0) + 1);
  }
  return [...porCausa].map(([causa, n]) => (n > 1 ? `${causa} (${n}x)` : causa));
}

function materialDe(imagem: Imagem): string {
  const titulo = imagem.titulo.replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, "");
  return [
    `TÍTULO: ${titulo}`,
    `DESCRIÇÃO: ${imagem.descricao || "(vacía)"}`,
    `MODALIDADE: ${imagem.modalidade}`,
    `CATEGORIA DE ORIGEM: ${imagem.categoriaOrigem}`,
  ].join("\n");
}

async function main(): Promise<void> {
  const cliente = criarClienteAnthropic();
  const config = configSchema.parse(await lerJson(path.join(RAIZ, "data", "config", "themes.json")));

  const filtro = args.tema?.flatMap((t) => t.split(","));
  const temas = filtro ? config.temas.filter((t) => filtro.includes(t.slug)) : config.temas;
  if (temas.length === 0) {
    console.error(`Nenhum tema casou com --tema. Disponíveis: ${config.temas.map((t) => t.slug).join(", ")}`);
    process.exit(1);
  }

  const limitePorTema = args.limit ? Number(args.limit) : Infinity;
  const limite = pLimit(4);

  // Cacheado entre chamadas: o bloco de regras é idêntico em toda requisição.
  const sistema = [{ type: "text" as const, text: REGRAS, cache_control: { type: "ephemeral" as const } }];

  for (const tema of temas) {
    const caminhoRaw = path.join(RAIZ, "data", "raw", `${tema.slug}.json`);
    let banco;
    try {
      banco = bancoImagensSchema.parse(await lerJson(caminhoRaw));
    } catch {
      console.warn(`\n${tema.slug}: sem data/raw/${tema.slug}.json — rode a ingestão primeiro. Pulando.`);
      continue;
    }

    const imagens = banco.imagens.slice(0, Number.isFinite(limitePorTema) ? limitePorTema : undefined);
    if (imagens.length === 0) {
      console.warn(`\n${tema.slug}: nenhuma imagem coletada. Pulando.`);
      continue;
    }

    console.log(`\n━━ ${tema.rotulo}: ${imagens.length} imagens`);

    // ── Passada 1: extrair o diagnóstico do material, sem inventar.
    process.stdout.write("   extraindo diagnósticos");
    const extracoes = new Map<number, Extracao>();
    const falhasExtracao: string[] = [];

    await Promise.all(
      imagens.map((imagem) =>
        limite(async () => {
          try {
            const extracao = await pedirEstruturado({
              cliente,
              sistema,
              usuario: `${materialDe(imagem)}\n\nExtrae el diagnóstico o estructura principal. Llama a registrar_extracao.`,
              ferramenta: FERRAMENTA_EXTRACAO,
              schema: extracaoSchema,
              esforco: "medium",
            });
            extracoes.set(imagem.pageId, extracao);
          } catch (erro) {
            falhasExtracao.push(`${imagem.titulo}: ${(erro as Error).message}`);
          }
          process.stdout.write(".");
        }),
      ),
    );
    console.log("");

    const usaveis = imagens.filter((i) => {
      const e = extracoes.get(i.pageId);
      return e && !e.revisar && e.diagnosticoPt.trim() !== "";
    });
    console.log(`   ${usaveis.length} com diagnóstico firme, ${imagens.length - usaveis.length} para revisar`);

    // O pool de distratores é a lista de diagnósticos REAIS deste tema.
    // Distrator plausível é diagnóstico que existe, não invenção do modelo.
    const pool = [...new Set(usaveis.map((i) => extracoes.get(i.pageId)!.diagnosticoPt.trim()))];

    // ── Passada 2: montar a pergunta escolhendo distratores do pool.
    process.stdout.write("   montando perguntas");
    const perguntas: Pergunta[] = [];
    const falhasPergunta: string[] = [];

    await Promise.all(
      usaveis.map((imagem) =>
        limite(async () => {
          const extracao = extracoes.get(imagem.pageId)!;
          const correta = extracao.diagnosticoPt.trim();
          const alternativasPossiveis = pool.filter((d) => d !== correta);

          const instrucao = [
            materialDe(imagem),
            "",
            `DIAGNÓSTICO CORRECTO (ya extraído): ${correta}`,
            `HALLAZGOS: ${extracao.achados.join("; ") || "(ninguno listado)"}`,
            "",
            "POOL DE DIAGNÓSTICOS REALES DE ESTE MISMO TEMA (úsalos como distractores):",
            alternativasPossiveis.length > 0
              ? alternativasPossiveis.map((d) => `- ${d}`).join("\n")
              : "(pool vazio)",
            "",
            alternativasPossiveis.length >= 3
              ? "Elige 3 del pool anterior como distractores y marca origemDistratores='pool'. Prefiere diagnósticos del mismo órgano que exijan una distinción real, pero que NO sean sinónimos de la correcta."
              : "El pool no tiene 3 opciones utilizables. Crea distractores plausibles del mismo tema, en español, y marca origemDistratores='gerado'.",
            "",
            "Llama a registrar_pergunta.",
          ].join("\n");

          try {
            const gerada = await pedirEstruturado({
              cliente,
              sistema,
              usuario: instrucao,
              ferramenta: FERRAMENTA_PERGUNTA,
              schema: perguntaGeradaSchema,
              esforco: "high",
            });

            const distratores = gerada.distratores.map((d) => d.trim());
            const conflito =
              new Set([gerada.correta.trim().toLowerCase(), ...distratores.map((d) => d.toLowerCase())]).size !== 4;

            perguntas.push({
              id: String(imagem.pageId),
              imagem: { arquivo: imagem.arquivo, imagemUrl: imagem.imagemUrl },
              atribuicao: imagem.atribuicao,
              modalidade: imagem.modalidade,
              enunciado: gerada.enunciado,
              correta: gerada.correta.trim(),
              distratores: [distratores[0], distratores[1], distratores[2]],
              origemDistratores: gerada.origemDistratores,
              explicacao: gerada.explicacao,
              descricaoOriginal: imagem.descricao,
              revisar: gerada.revisar || conflito,
              motivoRevisao: conflito ? "alternativa repetida entre correta e distratores" : gerada.motivoRevisao,
            });
          } catch (erro) {
            falhasPergunta.push(`${imagem.titulo}: ${(erro as Error).message}`);
          }
          process.stdout.write(".");
        }),
      ),
    );
    console.log("");

    // As marcadas para revisão entram no arquivo mas ficam fora do jogo.
    for (const imagem of imagens) {
      const extracao = extracoes.get(imagem.pageId);
      if (extracao && (extracao.revisar || extracao.diagnosticoPt.trim() === "")) {
        perguntas.push({
          id: String(imagem.pageId),
          imagem: { arquivo: imagem.arquivo, imagemUrl: imagem.imagemUrl },
          atribuicao: imagem.atribuicao,
          modalidade: imagem.modalidade,
          enunciado: "",
          correta: extracao.diagnosticoPt.trim() || "(não determinado)",
          distratores: ["", "", ""],
          origemDistratores: "gerado",
          explicacao: "",
          descricaoOriginal: imagem.descricao,
          revisar: true,
          motivoRevisao: extracao.motivoRevisao ?? "material insuficiente para gerar pergunta",
        });
      }
    }

    const falhas = [...falhasExtracao, ...falhasPergunta];

    // Uma rodada que falhou inteira (sem créditos, rede fora, chave inválida)
    // não pode apagar o banco anterior: sem isso, uma falha de billing derruba
    // o app inteiro.
    if (perguntas.length === 0 && falhas.length > 0) {
      console.error(`   nenhuma pergunta gerada — banco anterior preservado`);
      for (const motivo of resumirFalhas(falhas)) console.error(`     ! ${motivo}`);
      continue;
    }

    const jogaveis = perguntas.filter((p) => !p.revisar);
    const banco2: BancoPerguntas = {
      tema: tema.slug,
      temaRotulo: tema.rotulo,
      geradoEm: new Date().toISOString(),
      modelo: MODELO,
      versaoPrompt: VERSAO_PROMPT,
      perguntas,
    };

    await escreverJson(path.join(RAIZ, "data", "questions", `${tema.slug}.json`), banco2);
    console.log(`   ${jogaveis.length} perguntas jogáveis, ${perguntas.length - jogaveis.length} marcadas para revisar`);
    for (const motivo of resumirFalhas(falhas)) console.warn(`     ! ${motivo}`);
  }

  console.log("\nPronto. Bancos em data/questions/. Rode: npm run dev");
}

await main();
