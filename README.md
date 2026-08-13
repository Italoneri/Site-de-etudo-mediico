# PathoQuiz

Treino de reconhecimento de achados de patologia no estilo "adivinhe a bandeira": imagem grande no topo, 4 alternativas em 2x2, 3 vidas, 2 dicas por partida.

**A interface e as perguntas estão em espanhol** (o app é para um estudante hispanofalante). Esta documentação e os comentários de código estão em português.

Imagens do [Wikimedia Commons](https://commons.wikimedia.org), sob licenças Creative Commons e domínio público. Projeto pessoal de estudo — não é ferramenta de diagnóstico.

---

## Começando

```bash
npm install
cp .env.example .env      # preencha COMMONS_CONTACT
npm run dev               # abre em http://localhost:5173
```

O app já funciona no primeiro clone: `data/seed/pulmao.json` traz 10 perguntas curadas à mão. As imagens ficam fora do versionamento (`data/images/` é gitignored — 60 imagens já dão 26 MB), então num clone novo elas carregam direto do Commons até você rodar a ingestão. Para o banco completo, siga o pipeline abaixo.

---

## Chaves e credenciais

| Variável | Obrigatória para | Como obter |
|---|---|---|
| `COMMONS_CONTACT` | `npm run ingest` | Seu e-mail. A Wikimedia exige um `User-Agent` com contato real e **bloqueia requisições sem ele**. |
| `ANTHROPIC_API_KEY` | `npm run generate` | [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys). Alternativa sem chave estática: `ant auth login` — o SDK lê o perfil sozinho. |

O Wikimedia Commons **não exige chave de API**. Só o passo de geração de perguntas custa dinheiro, e ele roda uma vez.

Nunca cole uma chave no chat, num commit ou num arquivo versionado. O `.env` está no `.gitignore`.

---

## Pipeline

Quatro etapas, cada uma verificável em isolamento. Nenhuma chamada de API acontece durante a partida.

```
Commons API ──▶ ingest ──▶ data/raw/*.json + data/images/
                              │
                           generate (Anthropic, 1x) ──▶ data/questions/*.json
                              │
                           publish ──▶ web/public/data/ ──▶ app React (offline)
```

### 1. Ingestão

```bash
npm run ingest -- --tema pulmao --limit 60     # um tema, limitado
npm run ingest -- --dry-run                    # só metadados, não baixa imagem
npm run ingest                                 # todos os temas, sem limite
```

Percorre as categorias do Commons de cada tema (e suas subcategorias, até `maxDepth`), filtra por licença, e baixa as imagens em 1024px para `data/images/`.

O script é idempotente: imagens já em disco são puladas, então dá para interromper e retomar. Downloads rodam com 2 conexões e backoff — o `upload.wikimedia.org` devolve 429 sob rajada.

### 2. Geração das perguntas

```bash
npm run generate -- --tema pulmao
npm run generate -- --tema pulmao --limit 20   # controla custo no primeiro teste
```

Duas passadas por imagem, com `claude-opus-5`:

1. **Extração** — lê o título e a descrição do Commons (em inglês) e extrai o diagnóstico **em espanhol**. Se o material não nomeia o achado com segurança, marca `revisar: true` em vez de chutar.
2. **Montagem** — escreve o enunciado, a explicação e escolhe **3 distratores de um pool de diagnósticos reais do mesmo tema**. Distrator plausível é diagnóstico que existe, não invenção do modelo.

Perguntas com `revisar: true` ficam no arquivo mas **não entram no jogo**.

### 3. Publicação

```bash
npm run publish
```

Copia o que é jogável para `web/public/data/`. Sem `data/questions/`, cai automaticamente no seed curado à mão.

### 4. App

```bash
npm run dev       # publish + servidor de desenvolvimento
npm run build     # publish + build estático em web/dist/
npm test          # testes das libs de ingestão
```

---

## Editando os temas

Tudo em **`data/config/themes.json`** — é o único arquivo que você precisa mexer no dia a dia.

```json
{
  "slug": "pulmao",
  "rotulo": "Pulmón y vías respiratorias",
  "categorias": ["Lung pathology", "Files from Yale Rosen Flickr stream"]
}
```

- `rotulo` é o nome **em espanhol** exibido ao usuário.
- `categorias` ficam **em inglês** — é assim que existem no Commons.
- **A ordem importa.** Um arquivo que aparece na árvore de dois temas fica com o primeiro da lista. Por isso `figado` vem antes de `tgi`, e `ginecologico` antes de `rim`.
- `categoriasIgnoradas` poda galhos ruins. As categorias `Diseases and disorders of the ... system` trazem fotos de sinais clínicos em pacientes (espirro, epistaxe, postura), não espécimes.
- `licencasAceitas` é uma allowlist de regex. Licença desconhecida ou ilegível é descartada — na dúvida, fora.

Reclassificar é instantâneo: mexer nas categorias exige rodar `ingest` de novo, mas nada de re-chamar a IA para as imagens que já têm pergunta.

---

## Licença e atribuição

As imagens vêm sob CC BY, CC BY-SA, CC0 e domínio público. As licenças CC exigem atribuição, e o app cumpre isso em três lugares:

1. **Faixa sobre a imagem**, sempre visível durante o jogo — autor, licença e link para o arquivo original.
2. **Rodapé** na tela de seleção de tema.
3. **Página de créditos** com a listagem completa.

A faixa em `web/src/components/ImagemComCredito.tsx` é obrigação legal, não enfeite. Não remova, não esconda atrás de hover.

Cada pergunta guarda a descrição original do autor (`descricaoOriginal`) verbatim no JSON — é a base de auditoria quando uma pergunta parecer errada, e fica visível no app atrás de "Descripción original de la fuente".

---

## Estrutura

```
scripts/
  ingest-commons.ts       # Commons API → metadados + download
  generate-questions.ts   # Anthropic → banco de perguntas (prompts ficam aqui)
  publish-assets.ts       # data/ → web/public/data/
  lib/
    commons.ts            # cliente MediaWiki: throttle, paginação, poda de categoria
    metadados.ts          # licença, modalidade, nome de arquivo
    html.ts               # extmetadata vem em HTML multilíngue
    schemas.ts            # Zod — fonte de verdade dos tipos
data/
  config/themes.json      # ← o arquivo que você edita
  seed/pulmao.json        # banco curado à mão, para rodar sem chave
  raw/                    # saída da ingestão (gitignored)
  images/                 # imagens baixadas
  questions/              # banco gerado
web/src/
  hooks/useQuiz.ts        # máquina de estado da partida
  screens/                # SelecaoTema, Jogo, FimDeJogo, Creditos
  components/             # ImagemComCredito, GradeAlternativas, Placar
```

`web/src/types.ts` espelha `scripts/lib/schemas.ts` — mudou lá, muda aqui.

---

## Escalando

Para os ~2.800 arquivos que a árvore de pulmão sozinha oferece, ou para os 12 temas:

```bash
npm run ingest                    # sem --limit; leva um tempo, é idempotente
npm run generate                  # custa dinheiro proporcional ao nº de imagens
```

Rode `generate` com `--limit` primeiro e inspecione `data/questions/<tema>.json` na mão antes de confiar no banco: confira que toda `correta` é derivável de `descricaoOriginal`, que nenhuma alternativa se repete, e que as `revisar: true` são de fato material insuficiente.
