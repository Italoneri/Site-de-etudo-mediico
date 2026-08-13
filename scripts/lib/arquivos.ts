import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Raiz do projeto — os scripts rodam de qualquer diretório. */
export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export async function lerJson(caminho: string): Promise<unknown> {
  return JSON.parse(await readFile(caminho, "utf8"));
}

export async function escreverJson(caminho: string, dados: unknown): Promise<void> {
  await mkdir(path.dirname(caminho), { recursive: true });
  await writeFile(caminho, `${JSON.stringify(dados, null, 2)}\n`, "utf8");
}
