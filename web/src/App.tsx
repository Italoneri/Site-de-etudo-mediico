import { useCallback, useEffect, useState } from "react";
import { Creditos } from "./screens/Creditos";
import { Jogo } from "./screens/Jogo";
import { SelecaoTema } from "./screens/SelecaoTema";
import type { BancoPerguntas, Indice, ResumoTema } from "./types";

const CHAVE_RECORDES = "pathoquiz:recordes";

type Tela =
  | { nome: "temas" }
  | { nome: "jogo"; tema: ResumoTema; banco: BancoPerguntas }
  | { nome: "creditos"; bancos: BancoPerguntas[] };

function lerRecordes(): Record<string, number> {
  try {
    const bruto = localStorage.getItem(CHAVE_RECORDES);
    return bruto ? (JSON.parse(bruto) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

async function carregarBanco(arquivo: string): Promise<BancoPerguntas> {
  const resposta = await fetch(`./data/${arquivo}`);
  if (!resposta.ok) throw new Error(`não consegui carregar ${arquivo}`);
  return resposta.json() as Promise<BancoPerguntas>;
}

export default function App() {
  const [indice, setIndice] = useState<Indice | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tela, setTela] = useState<Tela>({ nome: "temas" });
  const [recordes, setRecordes] = useState<Record<string, number>>(lerRecordes);

  useEffect(() => {
    fetch("./data/index.json")
      .then((r) => {
        if (!r.ok) throw new Error("index.json não encontrado");
        return r.json() as Promise<Indice>;
      })
      .then(setIndice)
      .catch(() =>
        setErro("No encontré el banco de preguntas. Ejecuta `npm run publish` y recarga."),
      );
  }, []);

  const registrarRecorde = useCallback(
    (slug: string, acertos: number) => {
      setRecordes((atuais) => {
        if (acertos <= (atuais[slug] ?? 0)) return atuais;
        const novos = { ...atuais, [slug]: acertos };
        try {
          localStorage.setItem(CHAVE_RECORDES, JSON.stringify(novos));
        } catch {
          // localStorage indisponível (aba privada, cota cheia): o jogo segue sem recorde.
        }
        return novos;
      });
    },
    [],
  );

  const abrirTema = useCallback(async (tema: ResumoTema) => {
    try {
      setTela({ nome: "jogo", tema, banco: await carregarBanco(tema.arquivo) });
    } catch {
      setErro(`Error al cargar el tema ${tema.rotulo}.`);
    }
  }, []);

  const abrirCreditos = useCallback(async () => {
    if (!indice) return;
    try {
      setTela({
        nome: "creditos",
        bancos: await Promise.all(indice.temas.map((t) => carregarBanco(t.arquivo))),
      });
    } catch {
      setErro("Error al cargar los créditos.");
    }
  }, [indice]);

  if (erro) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-rose-300">{erro}</p>
        <button
          type="button"
          onClick={() => location.reload()}
          className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
        >
          Recargar
        </button>
      </div>
    );
  }

  if (!indice) {
    return <div className="flex min-h-dvh items-center justify-center text-sm text-slate-500">Cargando…</div>;
  }

  switch (tela.nome) {
    case "jogo":
      return (
        <Jogo
          key={tela.tema.slug}
          banco={tela.banco}
          recorde={recordes[tela.tema.slug] ?? 0}
          onRegistrarRecorde={(acertos) => registrarRecorde(tela.tema.slug, acertos)}
          onSair={() => setTela({ nome: "temas" })}
        />
      );
    case "creditos":
      return <Creditos bancos={tela.bancos} onVoltar={() => setTela({ nome: "temas" })} />;
    case "temas":
      return (
        <SelecaoTema
          temas={indice.temas}
          recordes={recordes}
          onEscolher={abrirTema}
          onAbrirCreditos={abrirCreditos}
        />
      );
  }
}
