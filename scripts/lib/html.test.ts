import { describe, expect, it } from "vitest";
import { htmlParaTexto } from "./html.js";

describe("htmlParaTexto", () => {
  it("remove tags e devolve texto simples", () => {
    expect(htmlParaTexto("<p>Bronquiectasia <b>grave</b></p>")).toBe("Bronquiectasia grave");
  });

  it("decodifica entidades nomeadas e numericas", () => {
    expect(htmlParaTexto("H&amp;E, 40&#215; &#x2014; 5&micro;m")).toBe("H&E, 40× — 5µm");
  });

  it("converte br e blocos em quebra de linha", () => {
    expect(htmlParaTexto("linha 1<br/>linha 2<p>linha 3</p>")).toBe("linha 1\nlinha 2\nlinha 3");
  });

  it("escolhe o bloco em ingles quando a descricao e multilingue", () => {
    const html =
      '<div class="description mw-content-ltr de" lang="de">Deutsch: Lungenentzündung</div>' +
      '<div class="description mw-content-ltr en" lang="en">English: Pneumonia</div>' +
      '<div class="description mw-content-ltr fr" lang="fr">Français: Pneumonie</div>';
    expect(htmlParaTexto(html)).toBe("Pneumonia");
  });

  it("cai para o primeiro bloco quando nao ha ingles nem portugues", () => {
    const html =
      '<div class="description" lang="de">Deutsch: Lungenentzündung</div>' +
      '<div class="description" lang="fr">Français: Pneumonie</div>';
    expect(htmlParaTexto(html)).toBe("Deutsch: Lungenentzündung");
  });

  it("mantem o texto intacto quando ha um unico bloco de descricao", () => {
    expect(htmlParaTexto('<div class="description" lang="en">English: Bronchiectasis</div>')).toBe(
      "Bronchiectasis",
    );
  });

  it("descarta script e style", () => {
    expect(htmlParaTexto("<style>.a{color:red}</style>Texto<script>alert(1)</script>")).toBe("Texto");
  });

  it("colapsa espacos e linhas em branco repetidas", () => {
    expect(htmlParaTexto("<p>a</p><p></p><p>b</p>")).toBe("a\nb");
  });

  it("devolve string vazia para entrada ausente", () => {
    expect(htmlParaTexto(undefined)).toBe("");
    expect(htmlParaTexto(null)).toBe("");
    expect(htmlParaTexto("")).toBe("");
  });
});
