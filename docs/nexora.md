# NEXORA no BLOCKFIRE

Esta integração tem duas partes independentes:

1. **NEXORA no jogo** — painel de conversa com IA local, aberto pela tecla `N`.
2. **NEXORA Dev** — CLI de desenvolvimento que analisa o repositório, monta plano, roda testes autorizados e gera relatório.

Nenhuma das duas usa serviço pago, chave de API ou resposta simulada.

## 1. NEXORA no jogo

Arquivos:

```text
src/nexora/local-ai.js   contrato LocalAI e chamadas HTTP
src/nexora/persona.js    instruções da NEXORA para o BLOCKFIRE
src/nexora/assistant.js  painel, histórico, status e cancelamento
```

O painel abre com `N` e fecha com `N` ou `Escape`. Enquanto estiver aberto, o jogo
fica pausado e os controles são desativados. A NEXORA **não** move o jogador, não
atira e não altera o placar: ela só conversa e dá dicas.

### Requisito real

O painel só responde se existir um servidor `llama.cpp` compatível com OpenAI em:

```text
http://127.0.0.1:9931
```

Ele consulta `/health` e `/v1/models`, e gera em `/v1/chat/completions`, usando o
mesmo contrato da NEXORA (`CONTRACT_VERSION` 1.0.0, `max_tokens`,
`temperature` e `chat_template_kwargs.enable_thinking = false`).

Se o servidor não estiver rodando, o painel mostra **IA local indisponível** com
o motivo. Ele não inventa uma resposta.

### Electron x navegador x Android

- **Electron/Windows:** o jogo é servido em `127.0.0.1:4173`; o processo principal
  faz proxy de `/nexora/*` para `127.0.0.1:9931`, evitando CORS.
- **Navegador:** a chamada vai direto para `127.0.0.1:9931`. Se o `llama.cpp` não
  enviar CORS, o navegador vai bloquear; use o Electron ou um proxy local.
- **Android:** o APK atual não inclui o plugin nativo `LocalAI` da NEXORA. Para
  funcionar no celular, é necessário portar esse plugin/servidor nativo. O painel
  continua honesto: sem servidor, mostra indisponível.

Para apontar para outro endereço, defina antes de carregar o jogo:

```js
window.NEXORA_AI_BASE_URL = 'http://127.0.0.1:9931';
```

## 2. NEXORA Dev

Arquivo: `tools/nexora-dev.mjs`.

```bash
npm run nexora:status
npm run nexora:analyze
npm run nexora:test
npm run nexora:run -- "adicionar um mapa novo" . --authorize --mode=propose
npm run nexora:run -- "revisar o modo CS" . --ai --authorize --mode=propose
```

Comandos disponíveis:

| Comando | O que faz |
|---|---|
| `status` | Verifica se a IA local está realmente disponível. |
| `analyze [dir]` | Lê o repositório, conta arquivos/linguagens, detecta scripts, TODOs e possíveis segredos (redigidos). |
| `plan "objetivo" [dir] [--ai]` | Gera um plano heurístico; com `--ai`, tenta refinar usando o modelo local. |
| `test [dir] [--authorize]` | Roda os comandos de teste detectados. Sem `--authorize`, não executa. |
| `run "objetivo" [dir] [--authorize] [--ai] [--mode=propose]` | Análise + plano + testes autorizados + relatório. |

### Segurança

- Sem `--authorize`, nada é executado.
- Só `npm test`, `npm run test*`, `npm run build*`, `npm run check` e
  `node --test` passam pela allowlist.
- Não usa shell; o comando é tokenizado.
- O ambiente do filho não recebe tokens, senhas ou chaves.
- Nada é enviado ao GitHub (`githubPushed: false` sempre).
- O modo padrão é `propose`; esta versão **não aplica patches automaticamente**.
  Ela mostra o plano e o relatório para revisão humana.

### Limite atual

O BLOCKFIRE é JavaScript puro, sem TypeScript nem bundler. Para não duplicar
milhares de linhas do pacote NEXORA, esta primeira integração cobre análise,
plano, testes e relatório. O ciclo completo de `CodeWriter/AutoFix` com aplicação
de patch ainda não foi portado para cá.

## Testes

```bash
npm test
```

Os testes novos ficam em:

```text
tests/nexora-local-ai.test.mjs
tests/nexora-dev.test.mjs
```
