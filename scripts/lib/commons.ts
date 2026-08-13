const API = "https://commons.wikimedia.org/w/api.php";

/** A Wikimedia bloqueia clientes sem User-Agent descritivo com contato real. */
export function montarUserAgent(app: string, contato: string): string {
  return `${app} (contato: ${contato})`;
}

export interface ClienteCommons {
  membrosDaCategoria(categoria: string, tipo: "file" | "subcat"): Promise<string[]>;
  infoDasImagens(titulos: string[]): Promise<PaginaImagem[]>;
}

export interface PaginaImagem {
  pageid: number;
  title: string;
  imageinfo?: Array<{
    url: string;
    /** Versão redimensionada (1024px). Ausente se o original já for menor. */
    thumburl?: string;
    descriptionurl: string;
    mime: string;
    extmetadata?: Record<string, { value?: string }>;
  }>;
}

const MIMES_ACEITOS = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

export function ehImagemUtil(pagina: PaginaImagem): boolean {
  const mime = pagina.imageinfo?.[0]?.mime;
  return mime !== undefined && MIMES_ACEITOS.has(mime);
}

export function criarCliente(userAgent: string, delayMs: number): ClienteCommons {
  let proximaJanela = 0;

  async function aguardarVez(): Promise<void> {
    const agora = Date.now();
    const espera = Math.max(0, proximaJanela - agora);
    proximaJanela = Math.max(agora, proximaJanela) + delayMs;
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  }

  async function chamar(params: Record<string, string>): Promise<any> {
    await aguardarVez();

    const url = new URL(API);
    for (const [chave, valor] of Object.entries({ format: "json", formatversion: "2", ...params })) {
      url.searchParams.set(chave, valor);
    }

    const resposta = await fetch(url, {
      headers: { "User-Agent": userAgent, Accept: "application/json" },
      signal: AbortSignal.timeout(30_000),
    });

    if (!resposta.ok) {
      throw new Error(`Commons ${resposta.status} ${resposta.statusText} em ${params.list ?? params.prop}`);
    }

    const corpo = await resposta.json();
    if (corpo.error) {
      throw new Error(`Commons: ${corpo.error.code} — ${corpo.error.info}`);
    }
    return corpo;
  }

  return {
    async membrosDaCategoria(categoria, tipo) {
      const titulos: string[] = [];
      let continuar: string | undefined;

      do {
        const corpo = await chamar({
          action: "query",
          list: "categorymembers",
          cmtitle: categoria.startsWith("Category:") ? categoria : `Category:${categoria}`,
          cmtype: tipo,
          cmlimit: "500",
          ...(continuar ? { cmcontinue: continuar } : {}),
        });

        for (const membro of corpo.query?.categorymembers ?? []) titulos.push(membro.title);
        continuar = corpo.continue?.cmcontinue;
      } while (continuar);

      return titulos;
    },

    async infoDasImagens(titulos) {
      const paginas: PaginaImagem[] = [];

      // A API aceita até 50 títulos por requisição — lotear corta ~50x as chamadas.
      for (let i = 0; i < titulos.length; i += 50) {
        const corpo = await chamar({
          action: "query",
          titles: titulos.slice(i, i + 50).join("|"),
          prop: "imageinfo",
          iiprop: "url|mime|extmetadata",
          // Pede a versão de 1024px: o original no Commons chega a dezenas de MB.
          iiurlwidth: "1024",
          iiextmetadatafilter: "ImageDescription|LicenseShortName|LicenseUrl|Artist|Credit|Restrictions",
        });

        for (const pagina of corpo.query?.pages ?? []) {
          if (!pagina.missing) paginas.push(pagina as PaginaImagem);
        }
      }

      return paginas;
    },
  };
}

/**
 * Percorre a categoria e suas subcategorias até `maxDepth`, devolvendo os
 * arquivos encontrados junto da categoria exata que os continha — o rastro
 * importa quando um arquivo cai no tema errado e você precisa achar o culpado.
 */
export async function coletarArquivos(
  cliente: ClienteCommons,
  raiz: string,
  maxDepth: number,
  jaVisitadas: Set<string>,
  ignorar: string[],
  aoVisitar?: (categoria: string, profundidade: number, arquivos: number) => void,
): Promise<Map<string, string>> {
  const encontrados = new Map<string, string>();
  const fila: Array<{ categoria: string; profundidade: number }> = [{ categoria: raiz, profundidade: 0 }];
  const podar = (categoria: string) =>
    ignorar.some((padrao) => new RegExp(padrao, "i").test(categoria.replace(/^Category:/i, "")));

  while (fila.length > 0) {
    const { categoria, profundidade } = fila.shift()!;
    const chave = categoria.toLowerCase();
    if (jaVisitadas.has(chave)) continue;
    jaVisitadas.add(chave);
    // Poda o galho inteiro: a subárvore de uma categoria ruim também é ruim.
    if (profundidade > 0 && podar(categoria)) continue;

    const arquivos = await cliente.membrosDaCategoria(categoria, "file");
    for (const arquivo of arquivos) {
      if (!encontrados.has(arquivo)) encontrados.set(arquivo, categoria);
    }
    aoVisitar?.(categoria, profundidade, arquivos.length);

    if (profundidade < maxDepth) {
      for (const sub of await cliente.membrosDaCategoria(categoria, "subcat")) {
        if (!jaVisitadas.has(sub.toLowerCase())) {
          fila.push({ categoria: sub, profundidade: profundidade + 1 });
        }
      }
    }
  }

  return encontrados;
}
