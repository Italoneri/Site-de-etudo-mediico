import { useState } from "react";
import type { Atribuicao } from "../types";

interface Props {
  arquivo: string;
  urlOriginal: string;
  atribuicao: Atribuicao;
  alt: string;
}

/**
 * A faixa de crédito é obrigação da licença CC-BY, não enfeite.
 * Não remova, não esconda atrás de hover, não mova para uma página separada.
 */
export function ImagemComCredito({ arquivo, urlOriginal, atribuicao, alt }: Props) {
  const [carregando, setCarregando] = useState(true);
  const [usarFallback, setUsarFallback] = useState(false);

  const src = usarFallback ? urlOriginal : `./data/images/${arquivo}`;

  return (
    <figure className="relative overflow-hidden rounded-xl bg-slate-950 ring-1 ring-white/10">
      {carregando && <div className="absolute inset-0 animate-pulse bg-slate-800" aria-hidden />}

      <img
        key={src}
        src={src}
        alt={alt}
        className="mx-auto block max-h-[46vh] w-full object-contain"
        loading="eager"
        onLoad={() => setCarregando(false)}
        onError={() => {
          // Imagem local ausente: cai para o Commons em vez de mostrar quadro vazio.
          if (!usarFallback) setUsarFallback(true);
          else setCarregando(false);
        }}
      />

      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-3 pb-1.5 pt-6 text-[11px] leading-tight text-slate-300">
        <a
          href={atribuicao.paginaCommons}
          target="_blank"
          rel="noreferrer noopener"
          className="underline decoration-slate-500 underline-offset-2 hover:text-white"
        >
          {atribuicao.autor}
        </a>
        {" — "}
        {atribuicao.licencaUrl ? (
          <a
            href={atribuicao.licencaUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="underline decoration-slate-500 underline-offset-2 hover:text-white"
          >
            {atribuicao.licenca}
          </a>
        ) : (
          atribuicao.licenca
        )}
        , via Wikimedia Commons
      </figcaption>
    </figure>
  );
}
