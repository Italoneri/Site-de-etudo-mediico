import { describe, expect, it } from "vitest";
import { detectarModalidade, licencaAceita, nomeDeArquivoSeguro, temRestricao } from "./metadados.js";

const PADROES = ["^cc0", "^cc by", "^cc-by", "^public domain", "^pd-", "^attribution"];

describe("licencaAceita", () => {
  const casos: Array<[string, boolean]> = [
    ["CC BY 2.0", true],
    ["CC BY-SA 4.0", true],
    ["cc by-sa 3.0", true],
    ["CC0", true],
    ["Public domain", true],
    ["PD-USGov", true],
    ["Attribution", true],
    ["All rights reserved", false],
    ["Fair use", false],
    ["", false],
    ["   ", false],
  ];

  it.each(casos)("classifica %j como aceita=%s", (licenca, esperado) => {
    expect(licencaAceita(licenca, PADROES)).toBe(esperado);
  });

  it("rejeita licenca desconhecida em vez de assumir permissiva", () => {
    expect(licencaAceita("Licença Exótica 1.0", PADROES)).toBe(false);
  });
});

describe("temRestricao", () => {
  it("detecta qualquer restricao declarada", () => {
    expect(temRestricao("trademarked")).toBe(true);
    expect(temRestricao("Personality rights")).toBe(true);
  });

  it("aceita campo vazio como sem restricao", () => {
    expect(temRestricao("")).toBe(false);
    expect(temRestricao("  ")).toBe(false);
  });
});

describe("detectarModalidade", () => {
  const MAPA = {
    micro: ["histopatholog", "micrograph", "h&e", "magnification"],
    radiologia: ["radiograph", "x-ray", "ct scan", "mri"],
  };

  const casos: Array<[string, string]> = [
    ["Histopathology of bronchiolitis", "micro"],
    ["Photomicrograph of lung, H&E, 40x magnification", "micro"],
    ["Chest radiograph showing consolidation", "radiologia"],
    ["CT scan of pneumatocele", "radiologia"],
    ["Bronchiectasis, gross specimen", "macro"],
    ["", "macro"],
  ];

  it.each(casos)("classifica %j como %s", (texto, esperado) => {
    expect(detectarModalidade(texto, MAPA)).toBe(esperado);
  });

  it("prioriza radiologia quando o texto cita as duas tecnicas", () => {
    expect(detectarModalidade("CT scan correlated with histopathology", MAPA)).toBe("radiologia");
  });
});

describe("nomeDeArquivoSeguro", () => {
  it("prefixa com pageId para garantir unicidade entre titulos iguais", () => {
    expect(nomeDeArquivoSeguro("File:Bronchiectasis.jpg", 123)).toBe("123-bronchiectasis.jpg");
  });

  it("remove acentos e caracteres de caminho", () => {
    expect(nomeDeArquivoSeguro("File:Macro Cœur - Dilatação/55.jpg", 7)).toMatch(/^7-[a-z0-9-]+\.jpg$/);
  });

  it("nao deixa separador de caminho escapar para o nome", () => {
    const nome = nomeDeArquivoSeguro("File:../../etc/passwd.png", 9);
    expect(nome).not.toContain("/");
    expect(nome).not.toContain("..");
  });

  it("preserva a extensao original", () => {
    expect(nomeDeArquivoSeguro("File:Lung.PNG", 1)).toMatch(/\.png$/);
  });

  it("cai para 'imagem' quando o titulo nao tem caractere aproveitavel", () => {
    expect(nomeDeArquivoSeguro("File:===.jpg", 5)).toBe("5-imagem.jpg");
  });
});
