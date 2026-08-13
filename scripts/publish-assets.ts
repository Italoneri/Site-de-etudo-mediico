import { readdir, copyFile, mkdir, access } from "node:fs/promises";
import path from "node:path";

import { RAIZ, lerJson, escreverJson } from "./lib/arquivos.js";
import { bancoPerguntasSchema, type Indice } from "./lib/schemas.js";

const DIR_QUESTOES = path.join(RAIZ, "data", "questions");
const DIR_SEED = path.join(RAIZ, "data", "seed");
const DIR_IMAGENS = path.join(RAIZ, "data", "images");
const DIR_PUBLICO = path.join(RAIZ, "web", "public", "data");

async function listarBancos(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
}

async function existe(caminho: string): Promise<boolean> {
  try {
    await access(caminho);
    return true;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  // Sem banco gerado ainda (falta ANTHROPIC_API_KEY), cai no seed curado à mão
  // para que o app seja testável desde o primeiro clone.
  const gerados = await listarBancos(DIR_QUESTOES);
  const origem = gerados.length > 0 ? DIR_QUESTOES : DIR_SEED;
  const arquivos = gerados.length > 0 ? gerados : await listarBancos(DIR_SEED);

  if (arquivos.length === 0) {
    console.error("Nada para publicar: data/questions/ e data/seed/ estão vazios.");
    process.exit(1);
  }

  if (origem === DIR_SEED) {
    console.log("Usando data/seed/ (banco curado à mão). Rode `npm run generate` para o banco completo.");
  }

  await mkdir(path.join(DIR_PUBLICO, "images"), { recursive: true });

  const temas: Indice["temas"] = [];
  let imagensCopiadas = 0;
  const imagensFaltando: string[] = [];

  for (const arquivo of arquivos) {
    const banco = bancoPerguntasSchema.parse(await lerJson(path.join(origem, arquivo)));

    // Só o que é jogável vai para o app; as marcadas para revisão ficam no
    // arquivo-fonte, fora do caminho do estudante.
    const jogaveis = banco.perguntas.filter((p) => !p.revisar);
    if (jogaveis.length === 0) {
      console.warn(`   ${banco.tema}: nenhuma pergunta jogável, pulando`);
      continue;
    }

    for (const pergunta of jogaveis) {
      const destino = path.join(DIR_PUBLICO, "images", pergunta.imagem.arquivo);
      if (await existe(destino)) continue;

      const fonte = path.join(DIR_IMAGENS, pergunta.imagem.arquivo);
      if (await existe(fonte)) {
        await copyFile(fonte, destino);
        imagensCopiadas++;
      } else {
        imagensFaltando.push(pergunta.imagem.arquivo);
      }
    }

    await escreverJson(path.join(DIR_PUBLICO, `${banco.tema}.json`), { ...banco, perguntas: jogaveis });
    temas.push({
      slug: banco.tema,
      rotulo: banco.temaRotulo,
      totalPerguntas: jogaveis.length,
      arquivo: `${banco.tema}.json`,
    });
    console.log(`   ${banco.temaRotulo}: ${jogaveis.length} perguntas`);
  }

  await escreverJson(path.join(DIR_PUBLICO, "index.json"), {
    geradoEm: new Date().toISOString(),
    temas: temas.sort((a, b) => b.totalPerguntas - a.totalPerguntas),
  } satisfies Indice);

  console.log(`\nPublicado: ${temas.length} temas, ${imagensCopiadas} imagens novas em web/public/data/`);
  if (imagensFaltando.length > 0) {
    console.warn(`Faltando ${imagensFaltando.length} imagens em data/images/ — o app cai na URL do Commons:`);
    for (const f of imagensFaltando.slice(0, 5)) console.warn(`  - ${f}`);
  }
}

await main();
