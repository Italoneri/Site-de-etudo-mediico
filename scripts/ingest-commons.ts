import { mkdir, writeFile, access } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import "dotenv/config";
import pLimit from "p-limit";

import { coletarArquivos, criarCliente, ehImagemUtil, montarUserAgent } from "./lib/commons.js";
import { htmlParaTexto } from "./lib/html.js";
import { detectarModalidade, licencaAceita, nomeDeArquivoSeguro, temRestricao } from "./lib/metadados.js";
import { configSchema, type BancoImagens, type Imagem } from "./lib/schemas.js";
import { RAIZ, lerJson, escreverJson } from "./lib/arquivos.js";

const { values: args } = parseArgs({
  options: {
    tema: { type: "string", multiple: true },
    limit: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    force: { type: "boolean", default: false },
  },
});

const DIR_IMAGENS = path.join(RAIZ, "data", "images");
const DIR_RAW = path.join(RAIZ, "data", "raw");
// 2 downloads simultâneos: acima disso o upload.wikimedia.org devolve 429.
const limiteDownload = pLimit(2);

async function existe(caminho: string): Promise<boolean> {
  try {
    await access(caminho);
    return true;
  } catch {
    return false;
  }
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * O upload.wikimedia.org devolve 429 sob rajada. Espaça as requisições e
 * respeita o Retry-After — insistir sem backoff é o caminho para um bloqueio.
 */
async function baixar(url: string, destino: string, userAgent: string, intervaloMs: number): Promise<void> {
  const MAX_TENTATIVAS = 4;

  for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
    const resposta = await fetch(url, {
      headers: { "User-Agent": userAgent },
      signal: AbortSignal.timeout(60_000),
    });

    if (resposta.ok && resposta.body) {
      await pipeline(Readable.fromWeb(resposta.body as never), createWriteStream(destino));
      await dormir(intervaloMs);
      return;
    }

    const recuperavel = resposta.status === 429 || resposta.status >= 500;
    if (!recuperavel || tentativa === MAX_TENTATIVAS) {
      throw new Error(`HTTP ${resposta.status}`);
    }

    const retryAfter = Number(resposta.headers.get("retry-after"));
    const espera = Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter * 1000
      : intervaloMs * 2 ** tentativa + Math.random() * 500;
    await dormir(espera);
  }
}

async function main(): Promise<void> {
  const contato = process.env.COMMONS_CONTACT?.trim();
  if (!contato) {
    console.error(
      "Falta COMMONS_CONTACT no .env.\n" +
        "A Wikimedia exige um User-Agent com contato real e bloqueia requisições sem ele.\n" +
        "Copie .env.example para .env e preencha com seu e-mail.",
    );
    process.exit(1);
  }

  const config = configSchema.parse(await lerJson(path.join(RAIZ, "data", "config", "themes.json")));
  const userAgent = montarUserAgent(config.userAgentApp, contato);
  const cliente = criarCliente(userAgent, config.requestDelayMs);

  const limitePorTema = args.limit ? Number(args.limit) : Infinity;
  if (Number.isNaN(limitePorTema) || limitePorTema <= 0) {
    console.error("--limit precisa ser um número positivo");
    process.exit(1);
  }

  const filtroTemas = args.tema?.flatMap((t) => t.split(","));
  const temas = filtroTemas
    ? config.temas.filter((t) => filtroTemas.includes(t.slug))
    : config.temas;

  if (temas.length === 0) {
    console.error(`Nenhum tema casou com --tema. Disponíveis: ${config.temas.map((t) => t.slug).join(", ")}`);
    process.exit(1);
  }

  await mkdir(DIR_IMAGENS, { recursive: true });
  await mkdir(DIR_RAW, { recursive: true });

  // Compartilhado entre temas: o primeiro tema da lista fica com o arquivo.
  const categoriasVisitadas = new Set<string>();
  const arquivosReivindicados = new Map<string, string>();

  for (const tema of temas) {
    console.log(`\n━━ ${tema.rotulo} (${tema.slug})`);

    const candidatos = new Map<string, string>();
    for (const categoria of tema.categorias) {
      const achados = await coletarArquivos(
        cliente,
        categoria,
        config.maxDepth,
        categoriasVisitadas,
        config.categoriasIgnoradas,
        (cat, prof, n) => {
          if (n > 0) console.log(`   ${"  ".repeat(prof)}↳ ${cat.replace("Category:", "")} — ${n}`);
        },
      );
      for (const [arquivo, origem] of achados) {
        if (!candidatos.has(arquivo)) candidatos.set(arquivo, origem);
      }
    }

    const novos = [...candidatos].filter(([arquivo]) => !arquivosReivindicados.has(arquivo));
    const repetidos = candidatos.size - novos.length;
    console.log(`   ${candidatos.size} arquivos na árvore, ${novos.length} inéditos${repetidos ? ` (${repetidos} já de outro tema)` : ""}`);

    if (novos.length === 0) {
      await escreverJson(path.join(DIR_RAW, `${tema.slug}.json`), {
        tema: tema.slug,
        temaRotulo: tema.rotulo,
        coletadoEm: new Date().toISOString(),
        imagens: [],
      } satisfies BancoImagens);
      continue;
    }

    const selecionados = novos.slice(0, Number.isFinite(limitePorTema) ? limitePorTema : undefined);
    const paginas = await cliente.infoDasImagens(selecionados.map(([arquivo]) => arquivo));

    const descartes = { mime: 0, licenca: 0, restricao: 0, semUrl: 0 };
    const imagens: Imagem[] = [];

    for (const pagina of paginas) {
      if (!ehImagemUtil(pagina)) {
        descartes.mime++;
        continue;
      }

      const info = pagina.imageinfo![0];
      const meta = info.extmetadata ?? {};
      const licenca = htmlParaTexto(meta.LicenseShortName?.value);
      const restricoes = htmlParaTexto(meta.Restrictions?.value);

      if (!licencaAceita(licenca, config.licencasAceitas)) {
        descartes.licenca++;
        continue;
      }
      if (temRestricao(restricoes)) {
        descartes.restricao++;
        continue;
      }

      const imagemUrl = info.thumburl ?? info.url;
      if (!imagemUrl) {
        descartes.semUrl++;
        continue;
      }

      const descricao = htmlParaTexto(meta.ImageDescription?.value);
      const autor = htmlParaTexto(meta.Artist?.value) || htmlParaTexto(meta.Credit?.value) || "Autor não informado";

      imagens.push({
        pageId: pagina.pageid,
        titulo: pagina.title,
        arquivo: nomeDeArquivoSeguro(pagina.title, pagina.pageid),
        imagemUrl,
        descricao,
        modalidade: detectarModalidade(`${pagina.title} ${descricao}`, config.modalidades),
        atribuicao: {
          autor,
          licenca,
          licencaUrl: htmlParaTexto(meta.LicenseUrl?.value) || null,
          paginaCommons: info.descriptionurl,
        },
        categoriaOrigem: candidatos.get(pagina.title)!.replace("Category:", ""),
      });

      arquivosReivindicados.set(pagina.title, tema.slug);
    }

    const descartados = Object.entries(descartes).filter(([, n]) => n > 0);
    console.log(
      `   ${imagens.length} aproveitadas` +
        (descartados.length ? ` · descartadas: ${descartados.map(([m, n]) => `${n} ${m}`).join(", ")}` : ""),
    );

    if (!args["dry-run"]) {
      let baixadas = 0;
      let reaproveitadas = 0;
      const falhas: string[] = [];

      await Promise.all(
        imagens.map((imagem) =>
          limiteDownload(async () => {
            const destino = path.join(DIR_IMAGENS, imagem.arquivo);
            if (!args.force && (await existe(destino))) {
              reaproveitadas++;
              return;
            }
            try {
              await baixar(imagem.imagemUrl, destino, userAgent, config.requestDelayMs);
              baixadas++;
            } catch (erro) {
              falhas.push(`${imagem.titulo}: ${(erro as Error).message}`);
            }
          }),
        ),
      );

      console.log(`   imagens: ${baixadas} baixadas, ${reaproveitadas} já em disco${falhas.length ? `, ${falhas.length} falharam` : ""}`);
      for (const falha of falhas) console.warn(`     ! ${falha}`);
    }

    await escreverJson(path.join(DIR_RAW, `${tema.slug}.json`), {
      tema: tema.slug,
      temaRotulo: tema.rotulo,
      coletadoEm: new Date().toISOString(),
      imagens,
    } satisfies BancoImagens);
  }

  console.log(`\nPronto. Metadados em data/raw/, imagens em data/images/.`);
  console.log(`Próximo passo: npm run generate -- --tema ${temas[0].slug}`);
}

await main();
