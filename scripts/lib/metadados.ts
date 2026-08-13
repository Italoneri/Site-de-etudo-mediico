import type { Modalidade } from "./schemas.js";

/**
 * Aceita a licença só se ela casar com um dos padrões configurados.
 * Desconhecida ou ilegível = descartada. A licença é obrigação legal, não
 * detalhe cosmético — na dúvida, fora.
 */
export function licencaAceita(licenca: string, padroes: string[]): boolean {
  const normalizada = licenca.trim().toLowerCase();
  if (normalizada === "") return false;
  return padroes.some((padrao) => new RegExp(padrao, "i").test(normalizada));
}

/** `Restrictions` sinaliza marca registrada, uso pessoal etc. Qualquer valor = descarta. */
export function temRestricao(restricoes: string): boolean {
  return restricoes.trim() !== "";
}

export function detectarModalidade(texto: string, mapa: Record<string, string[]>): Modalidade {
  const alvo = texto.toLowerCase();
  for (const chave of ["radiologia", "micro"] as const) {
    if (mapa[chave]?.some((termo) => alvo.includes(termo.toLowerCase()))) return chave;
  }
  return "macro";
}

/** Nome de arquivo seguro para disco a partir do título `File:...` do Commons. */
export function nomeDeArquivoSeguro(titulo: string, pageId: number): string {
  const semPrefixo = titulo.replace(/^File:/i, "");
  const extensao = /\.([a-z0-9]{2,5})$/i.exec(semPrefixo)?.[1]?.toLowerCase() ?? "jpg";
  const base = semPrefixo
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .normalize("NFD")
    // eslint-disable-next-line no-misleading-character-class -- marcas de acento combinantes
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .toLowerCase();

  return `${pageId}-${base || "imagem"}.${extensao}`;
}
