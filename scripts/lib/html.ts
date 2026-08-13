const ENTIDADES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  deg: "°",
  micro: "µ",
  times: "×",
};

function decodificarEntidades(texto: string): string {
  return texto
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (inteiro, nome) => ENTIDADES[nome.toLowerCase()] ?? inteiro);
}

/**
 * O `extmetadata` do Commons devolve HTML. Descrições multilíngues vêm como
 * vários `<div class="description" lang="xx">` irmãos — pegamos só um idioma,
 * senão o mesmo achado apareceria repetido em cinco línguas.
 */
function selecionarIdioma(html: string): string {
  const blocos = [...html.matchAll(/<div[^>]*class="[^"]*\bdescription\b[^"]*"[^>]*>/gi)];
  if (blocos.length < 2) return html;

  const trechos = blocos.map((abertura, i) => {
    const inicio = abertura.index! + abertura[0].length;
    const fim = i + 1 < blocos.length ? blocos[i + 1].index! : html.length;
    const lang = /lang="([^"]+)"/i.exec(abertura[0])?.[1]?.toLowerCase() ?? "";
    return { lang, texto: html.slice(inicio, fim) };
  });

  for (const preferido of ["en", "pt", "pt-br"]) {
    const achado = trechos.find((t) => t.lang === preferido);
    if (achado) return achado.texto;
  }
  return trechos[0].texto;
}

/** Converte um campo HTML do `extmetadata` em texto simples legível. */
export function htmlParaTexto(html: string | undefined | null): string {
  if (!html) return "";

  return decodificarEntidades(
    selecionarIdioma(html)
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      // Abertura E fechamento viram quebra: só o fechamento cola o fim de um
      // bloco no começo do próximo ("…linha 2linha 3").
      .replace(/<(p|div|li|tr|h[1-6])\b[^>]*>/gi, "\n")
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    // Prefixos de idioma que o Commons injeta no início da descrição.
    .replace(/^\s*(English|Português|Portugu[eê]s do Brasil)\s*:\s*/i, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}
