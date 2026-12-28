# Inbox de conversas

Tela em que a equipe de uma clínica acompanha as conversas do WhatsApp, assume uma delas e depois
devolve ao agente. Solução do [desafio da Analu](https://github.com/JulioPeixoto/analu-jobs/blob/main/desafios/inbox-conversas.md).
Os dados e a API são fictícios.

## Como rodar

Precisa do [Bun](https://bun.sh) (usei a versão 1.5.0).

```bash
bun install
bun run dev      # tela em http://localhost:3000 e API em http://localhost:3001
```

| Comando         | O que faz                                                            |
| --------------- | -------------------------------------------------------------------- |
| `bun run test`  | roda os testes                                                       |
| `bun run check` | tipos, lint, formatação e testes (o mesmo que o GitHub Actions roda) |
| `bun run api`   | sobe só a API falsa                                                  |

Para ver o erro 409, abra duas janelas lado a lado digitando o endereço em cada uma (cada aba é uma
pessoa da equipe), abra a mesma conversa e clique em "Assumir" nas duas em menos de 2 segundos.

## Organização

```
server/          API falsa em Hono (app.ts) e o servidor que gera mensagens (index.ts)
src/components/  lista, conversa aberta, anúncio para leitor de tela
src/lib/         chamadas à API e formatação de horário
src/types.ts     tipos de Conversa e Mensagem
```

A API guarda tudo em memória: começa com 500 conversas, cria uma mensagem de paciente a cada 3
segundos e falha 15% dos envios.

## Decisões

**Polling a cada 2 segundos** para mensagens novas. É o mais simples, não precisa manter uma conexão
aberta e volta a funcionar sozinho quando a API volta. O custo é buscar as 500 conversas a cada vez.
Em um sistema real eu usaria SSE, enviando só o que mudou.

**Estado do servidor separado do estado local.** Conversas e mensagens ficam no cache do TanStack
Query. Conversa aberta, aba e texto digitado ficam em `useState`.

**Envio otimista com uma "caixa de saída".** As mensagens enviadas pela aba ficam em um estado local,
fora do cache, porque o polling substitui o cache e apagaria as que falharam. Cada mensagem tem um
`clientId` criado no navegador: a API ignora repetidos e a tela usa o mesmo id para não mostrar a
mensagem duas vezes.

**Regras também na API.** Só quem assumiu consegue responder ou devolver, e a segunda pessoa que
tenta assumir recebe 409. Bloquear só na tela não bastaria.

**Lista virtualizada** (`@tanstack/react-virtual`), com linhas de altura fixa: só as visíveis vão
para a página.

**Rolagem.** A tela só acompanha uma mensagem nova se a pessoa já estava no fim. Ao enviar, vai para
o fim.

**Celular.** Abaixo de 768px aparece um painel por vez: a lista, ou a conversa com um botão de
voltar.

**Acessibilidade.** Abas navegáveis pelas setas, lista e botões acessíveis por teclado, balões com o
autor escrito (não só a cor) e uma região que anuncia "Nova mensagem de ..." para leitores de tela.

**Testes** com Vitest e Testing Library. Os testes da tela usam a própria API falsa em memória, no
lugar do `fetch`, então cobrem a tela e a API juntas.

## O que ficou de fora e por quê

O prazo era curto e priorizei os requisitos obrigatórios. Não fiz os bônus (busca, "o agente está
digitando", separadores de dia, rascunho por conversa) nem os itens "hard core"
(paginação do histórico e tratamento de queda de conexão).

## Limitações conhecidas

- Recarregar a página apaga as mensagens que falharam, porque a caixa de saída fica na memória.
- Não há login. O id da pessoa é por aba: se a aba que assumiu for fechada, a conversa fica presa até
  reiniciar a API. "Duplicar aba" copia o id.
- Com uma mensagem a cada 3 segundos, o anúncio para leitor de tela fica repetitivo.
- Não testei com um leitor de tela de verdade.
