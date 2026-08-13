import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";

export const MODELO = "claude-opus-5";

/**
 * Saída estruturada via ferramenta.
 *
 * O SDK 0.68 ainda não expõe `output_config.format`, e forçar `tool_choice`
 * conflita com o thinking (ligado por padrão no Opus 5). Uma única ferramenta
 * disponível + `tool_choice: auto` resolve os dois: o modelo tem um só caminho
 * para responder, e a resposta vem como JSON já parseado em `input`.
 */
export async function pedirEstruturado<T>({
  cliente,
  sistema,
  usuario,
  ferramenta,
  schema,
  esforco,
}: {
  cliente: Anthropic;
  sistema: Anthropic.TextBlockParam[];
  usuario: string;
  ferramenta: { nome: string; descricao: string; jsonSchema: Record<string, unknown> };
  schema: z.ZodType<T>;
  esforco: "low" | "medium" | "high";
}): Promise<T> {
  const resposta = await cliente.messages.create({
    model: MODELO,
    max_tokens: 4096,
    system: sistema,
    tools: [
      {
        name: ferramenta.nome,
        description: ferramenta.descricao,
        input_schema: ferramenta.jsonSchema as Anthropic.Tool.InputSchema,
        // Garante que `input` valide exatamente contra o schema.
        strict: true,
      } as Anthropic.Tool,
    ],
    messages: [{ role: "user", content: usuario }],
    // @ts-expect-error `output_config` ainda não está nos tipos do SDK 0.68.
    output_config: { effort: esforco },
  });

  const chamada = resposta.content.find((bloco) => bloco.type === "tool_use");
  if (!chamada || chamada.type !== "tool_use") {
    const texto = resposta.content
      .filter((b) => b.type === "text")
      .map((b) => (b as Anthropic.TextBlock).text)
      .join(" ")
      .slice(0, 200);
    throw new Error(
      `modelo não chamou a ferramenta ${ferramenta.nome} (stop_reason: ${resposta.stop_reason})` +
        (texto ? ` — respondeu: ${texto}` : ""),
    );
  }

  return schema.parse(chamada.input);
}

export function criarClienteAnthropic(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) {
    throw new Error(
      "Falta ANTHROPIC_API_KEY no .env.\n" +
        "Pegue uma chave em https://console.anthropic.com/settings/keys e cole no .env.\n" +
        "Alternativa sem chave estática: rode `ant auth login` — o SDK lê o perfil sozinho.",
    );
  }
  return new Anthropic();
}
