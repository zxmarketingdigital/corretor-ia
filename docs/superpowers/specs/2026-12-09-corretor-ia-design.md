# Spec: Agente Corretor IA (Mentoria Portugal)

09/12/2026 · Rafael Castro · cópia da spec aprovada em Claude Docs (https://claude.ai/artifact/6A7qS8MPx3Wip3Ey2GaVkv, rev 7)

## Objetivo e decisões

O Corretor IA transforma as funções da Mesa do Consultor num agente que o aluno da mentoria de Portugal instala sozinho, sem conta nem servidor. O agente lê os alertas de imóveis que os portais enviam por e-mail, cruza esses imóveis com os compradores do corretor e entrega a mensagem pronta para o consultor de cada anúncio.

A base é a Mesa do Consultor, a app em React e Supabase feita na turma anterior. O agente reaproveita dela as regras de match, de dedup e de mensagens, e também o schema de dados. O público são corretores e consultores imobiliários da 1ª turma de Portugal, sem perfil técnico.

| Decisão | Escolha | Motivo |
| --- | --- | --- |
| Formas de uso | Um núcleo único com 3 formas de uso: skill de Claude Code e Codex, skill num agente do OpenBot (ou no Grok Bot) e rotina diária | Uma lógica só, com três portas de entrada |
| Dados | Pasta local em JSON, com Excel gerado quando o corretor pede | Sem conta e sem configuração |
| Entrada de imóveis | Só os alertas de e-mail dos portais (Idealista, Imovirtual, Casa Sapo, Supercasa) | Raspar os portais viola os termos de uso deles |
| Limite de ação | O agente prepara a mensagem e o corretor envia | O agente nunca envia nada por conta própria |
| Acesso ao e-mail | Caixa pessoal com um filtro que manda os alertas para uma etiqueta, lida por IMAP com palavra-passe de aplicação | O aluno não precisa criar outra conta. Como a credencial abre a caixa inteira, a instalação avisa isso de forma explícita |
| Arquitetura | Modo B: instruções em que o modelo faz extração, match, dedup e mensagens. Modo C opcional: grava no Supabase da Mesa | O schema local é o mesmo da Mesa, então passar para o modo C só muda onde os dados são gravados |

## Estrutura e dados

O repo `zxmarketingdigital/corretor-ia` é público e tem apenas dois scripts. O resto são instruções que o modelo segue.

```text
corretor-ia/
├── SKILL.md                  o cérebro: fluxo, regras, tom PT-PT, validação antes de gravar
├── regras/
│   ├── criterios.md          match em tabela fechada: tipologia, preço, zonas, garagem, idade, "A confirmar"
│   ├── dedup.md              o mesmo imóvel em 2 portais conta como 1
│   └── mensagens.md          modelos PT-PT para o consultor do anúncio (WhatsApp e e-mail)
├── scripts/
│   ├── ler-alertas.mjs       IMAP: busca os e-mails novos da etiqueta e devolve texto e links
│   └── exportar-excel.mjs    gera o .xlsx com a foto na célula
├── dados/                    local (modo B), com o schema da Mesa
│   ├── compradores.json  pesquisas.json  imoveis.json  anuncios.json  contactos.json
│   └── estado.json           último UID lido e e-mails ignorados
├── cascas/
│   ├── claude-codex/         SKILL para Claude Code e Codex
│   ├── openbot/              skill para um agente do OpenBot e para o Grok Bot
│   └── rotina/               agendamento das rodadas diárias
└── adaptadores/
    └── mesa-supabase.md      modo C: mesmos campos, gravados no Supabase da Mesa do aluno
```

| Trabalho | Quem faz |
| --- | --- |
| Ler e-mails da etiqueta, guardar o UID | `ler-alertas.mjs` |
| Gerar o Excel com foto | `exportar-excel.mjs` |
| Extrair anúncios, deduplicar, fazer o match, escrever mensagens, conversar com o corretor | Modelo, seguindo `SKILL.md` e `regras/` |
| Validar cada registo contra o schema antes de gravar | Modelo, seguindo a lista de campos obrigatórios em `SKILL.md` |

Os ficheiros de `dados/` usam os nomes de campo da migração `20261104000001_esquema.sql` da Mesa:

| Ficheiro | Campos |
| --- | --- |
| `compradores.json` | id, nome, contacto, criado_em |
| `pesquisas.json` | id, comprador_id, tipologia (T0…T5+), preco_max, zonas[], garagem_obrigatoria, menos_de_anos, novos_desde |
| `imoveis.json` | id, referencia, imobiliaria, tipologia, preco, area_m2, concelho, zona, ano_construcao, construcao_nova, garagem, consultor_nome, telefone, email, foto_url, primeira_vez, ultima_vez |
| `anuncios.json` | id, imovel_id, portal, preco, chave_portal, url, primeira_vez, ultima_vez |
| `contactos.json` | id, comprador_id, imovel_id, canal (whatsapp ou email), texto, criado_em |

A diferença entre o modo local e a Mesa é uma só: localmente a foto fica em `foto_url` (o link do portal), enquanto a Mesa grava `foto_caminho` no bucket. No modo C, `adaptadores/mesa-supabase.md` descarrega a foto para o bucket e preenche `foto_caminho`. Os campos de dono (`consultor_id`) ficam a cargo da RLS da Mesa.

## Uma rodada

Cada rodada pega os alertas novos e termina com um resumo por comprador no telemóvel do corretor. O agente nunca envia nada ao consultor do anúncio. A rodada é a mesma nas três formas de uso e começa de uma de três maneiras: pela rotina (sugestão: 9h e 18h, hora de Lisboa), pelo corretor no bot ("há novidades?") ou por um pedido no Claude Code ou no Codex.

1. **Ler.** `ler-alertas.mjs` busca na etiqueta só os e-mails com UID maior que o guardado em `estado.json`. O UID avança apenas depois de o passo 5 gravar tudo, por isso uma rodada interrompida não perde nenhum e-mail.
2. **Extrair.** O modelo transforma cada anúncio do e-mail num registo de `anuncios` e `imoveis`. Campo que o e-mail não traz fica `null` e nunca é inventado.
3. **Deduplicar** (`regras/dedup.md`). Um anúncio de outro portal para o mesmo imóvel liga-se ao imóvel que já existe. A chave é a mesma da Mesa: referência, imobiliária, tipologia, concelho e zona. Se o preço mudar, o imóvel fica marcado como "atualizado".
4. **Match** (`regras/criterios.md`), para cada pesquisa:
   - ✅ **Entra** quando bate em todos os critérios.
   - ⚠️ **A confirmar** quando falta um dado (por exemplo, a garagem não foi informada).
   - ❌ **Fora** quando falha qualquer critério.
5. **Gravar.** Valida cada registo contra o schema, grava em `dados/` e só então avança o `estado.json`.
6. **Entregar.** Envia uma mensagem ao corretor por rodada. Os links wa.me e mailto já levam o texto em PT-PT.
7. **Marcar.** Quando o corretor responde "contactei 1 e 3", o agente grava em `contactos` e esses imóveis deixam de aparecer como pendentes.

Exemplo do resumo:

```text
🏠 3 imóveis novos para Ana (T2 até 350 mil €, Lisboa)
1. T2 Alvalade · 340.000 € · Imovirtual
   Consultor: João (RE/MAX) → [WhatsApp] [E-mail]
   Mensagem pronta: "Bom dia João, tenho um cliente…"
⚠️ 1 a confirmar: garagem não informada
```

| Situação | O que o agente faz |
| --- | --- |
| IMAP recusa a ligação (palavra-passe ou etiqueta) | Avisa o corretor com o passo exato para corrigir e não avança o estado |
| E-mail que não é alerta de portal | Ignora e regista o UID em `estado.json` |
| Anúncio sem telefone nem e-mail | Mostra "contactar a imobiliária X" no lugar dos botões |
| Rodada sem novidades | Na rotina, fica em silêncio. No pedido manual, responde "Sem imóveis novos desde \<hora>" |
| Pedido de Excel ("manda o Excel da Ana") | Corre `exportar-excel.mjs` e entrega o ficheiro |

## Instalação para o aluno

O aluno instala com um comando, e o próprio agente conduz o resto da configuração em conversa, em PT-PT, um passo de cada vez. Nenhum segredo entra no repo: as credenciais ficam em `~/.corretor-ia/config.env`, fora da pasta clonada. Os créditos são só da ZX LAB.

```bash
gh repo clone zxmarketingdigital/corretor-ia && cd corretor-ia && claude
```

Quem usa o Codex troca `claude` por `codex`.

1. **Ambiente.** O agente confere se o Node 20+ está instalado e instala as dependências dos dois scripts. Se o Node faltar, mostra o comando certo para Mac, Windows ou Linux.
2. **Gmail.**
   - Guia a ativação da verificação em 2 passos e a criação da palavra-passe de aplicação.
   - Guia a criação do filtro que manda os e-mails dos portais para a etiqueta `Alertas Imóveis`.
   - Testa o IMAP na hora e só segue em frente depois de uma leitura bem-sucedida.
   - Avisa de forma explícita que a palavra-passe abre a caixa inteira, que o agente só lê a etiqueta e que ela pode ser revogada a qualquer momento na conta Google.
3. **Alertas nos portais.** Para cada comprador, guia a criação do alerta de pesquisa com os mesmos critérios nos portais que o corretor usa, enviado para o e-mail dele.
4. **Compradores.** O corretor dita os dados ("Ana, T2, até 350 mil, Alvalade ou Areeiro, com garagem") e o agente grava o comprador e a pesquisa.
5. **Forma de uso.** O agente pergunta onde o corretor quer receber os resumos:
   - **Claude Code ou Codex:** já fica pronto.
   - **OpenBot ou Grok Bot:** instala a skill na pasta do agente com `cascas/openbot/` e cria a Rotina das rodadas no OpenBot.
   - **Rotina:** agenda as rodadas diárias.
6. **Rodada de teste.** Lê os alertas que já estão na caixa e mostra o primeiro resumo.

O README traz dois limites. A rotina só corre com o computador ligado, também quando é a Rotina do OpenBot. E o formato exato para o Grok Bot é confirmado na documentação atual dele durante a implementação, não de memória.

## Testes e critérios de aceite

O agente só vai para os alunos depois de passar o mesmo gabarito nas três formas de uso, com 0 erros de ❌ ↔ ✅. O ponto fraco do modo B é a consistência entre plataformas, por isso os testes medem sobretudo isso.

- **Corpus real.** São 3 a 5 e-mails de alerta verdadeiros por portal, guardados em `testes/emails/` com o nome e o telefone do consultor anonimizados. Eles vêm de alertas que o Rafael ou um aluno reencaminham, ou de alertas criados numa caixa de teste (criar essa conta fica com o Rafael).
- **Gabarito.** `testes/gabarito.json` tem 5 compradores × cerca de 20 anúncios, com o resultado esperado (✅, ⚠️ ou ❌) e o motivo de cada um. Os casos saem dos testes já revistos da Mesa (`criterios.test.ts` e os de dedup).
- **Mesma rodada nas 3 formas de uso.** O corpus corre no Claude Code, no Codex e no OpenBot e cada resultado é comparado com o gabarito. Se uma plataforma falhar, a regra em `regras/` é endurecida até passar, sem passar a lógica para script.
- **Scripts.** `ler-alertas.mjs` corre contra um servidor IMAP local de teste e tem de ler só a etiqueta, respeitar o UID e não reprocessar. `exportar-excel.mjs` tem de abrir no Excel com a foto na célula.
- **Instalação do zero.** Num Mac e num Windows limpos, desde o `gh repo clone` até ao primeiro resumo, com o tempo cronometrado.

| Critério | Aceite |
| --- | --- |
| Imóvel fora mostrado como dentro, ou o contrário | 0 casos |
| "A confirmar" | só quando falta mesmo o dado |
| Dedup entre portais | todos os casos repetidos do gabarito ligados a 1 imóvel |
| Dados inventados | 0: campo ausente fica `null` |
| Rodar 2 vezes seguidas | 0 duplicados |
| Instalação de um corretor | menos de 30 minutos |
| Antes de publicar o repo | scan de segredos limpo, grep de créditos só com ZX LAB, README a citar "Claude Code e Codex" sem exigir sistema operativo, mensagens em PT-PT |

## Fora de escopo, riscos e pendências

**Fora de escopo:** busca automática nos sites dos portais, envio autónomo de mensagens, painel visual (para isso existe a Mesa), multi-utilizador e qualquer servidor da ZX LAB.

| Risco aceite | Mitigação |
| --- | --- |
| O modelo varia entre plataformas | Regras em tabela fechada, validação de schema antes de gravar e gabarito nas 3 formas de uso |
| A palavra-passe de aplicação abre a caixa pessoal inteira | Aviso explícito na instalação, leitura só da etiqueta, credencial fora do repo e revogável no Google |
| Os portais mudam o formato do e-mail de alerta | A extração é feita pelo modelo e não por parser fixo, e o corpus de teste é renovado quando um alerta falhar |
| A rotina depende do computador ligado | Limite dito no README; para correr sempre, um computador que fica ligado (com o OpenBot aberto, se for essa a forma de uso) |

- [ ] Conseguir o corpus de e-mails reais: o Rafael ou um aluno reencaminha, ou o Rafael cria a caixa de teste
- [x] Decidir os portais do modo C (decidido no plano, Tarefa 12): a tabela `anuncios` da Mesa só aceita Imovirtual, Casa Sapo, CasaYes e Outro. Idealista e Supercasa caem em "Outro", a menos que o aluno aplique uma migração na Mesa dele
- [x] Incluir o CasaYes no filtro do Gmail, porque a Mesa já o reconhece (Tarefa 9 do plano)
- [x] Confirmar o formato no OpenBot (openbot.run), confirmado no app instalado em 09/Dez/26: skills em `.claude/skills/` e `.agents/skills/` da pasta do agente (`~/OpenBot/Agents/<id>/`), Rotinas por horário ou webhook com entrega no WhatsApp ou Telegram e silêncio com `[[no-update]]`, CLI `openbot-cli run`
- [ ] Confirmar o formato do Grok Bot na documentação atual dele, durante a implementação
- [ ] Licença do OpenBot (PolyForm Noncommercial): confirmar com licenses@openbot.run se o uso por corretores, que é comercial, exige licença
- [x] Depois da aprovação desta spec: copiá-la para `docs/superpowers/specs/2026-12-09-corretor-ia-design.md` no repo e escrever o plano de implementação
