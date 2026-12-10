# Time de agentes IA para corretores imobiliários — plano

09/12/2026 · ZX LAB · Mentoria Portugal (Parceria ZX LAB × BePro)

> **Como usar:** abra o Claude Code ou o Codex numa pasta nova, cole este plano e peça: "Implementa esta equipe de agentes no OpenBot, começando pela Fase 1". O agente Caçador de imóveis já está pronto neste repositório (o Corretor IA).

## O time num relance

O corretor tem uma conversa só, com o Coordenador. Os sete especialistas trabalham por trás e partilham os mesmos conectores; os três destacados entram na demo.

## Os agentes

Oito agentes cobrem o ciclo do corretor, do lead que chega ao pós-venda. O corretor só fala com o Coordenador; os outros trabalham por trás e entregam ao Coordenador.

| Agente | O que faz | Quando entra em ação | O que entrega ao corretor |
| --- | --- | --- | --- |
| **Coordenador** | Porta única: recebe pedidos por WhatsApp ou Telegram, delega ao agente certo e junta as respostas | Sempre que o corretor escreve, e no resumo da manhã e do fim do dia | Resumo do dia, pendências, pedidos de aprovação num só lugar |
| **Atendimento de leads** | Responde o lead em minutos, qualifica (zona, tipologia, orçamento, prazo, crédito, se tem imóvel para vender) e propõe visita | Lead novo de portal, site, Instagram ou WhatsApp; lead parado há dias | Lead qualificado no CRM com resumo e próximo passo |
| **Caçador de imóveis** | Lê os alertas dos portais, cruza com os compradores e prepara a mensagem ao consultor de cada anúncio (o Corretor IA já planeado) | Todas as manhãs e quando o corretor pede | Lista de imóveis por comprador, mensagens prontas, Excel com fotos |
| **Agenda e visitas** | Marca visitas, confirma com comprador e consultor ou proprietário, monta o roteiro do dia e recolhe o feedback depois | Visita pedida; véspera e horas antes de cada visita; depois da visita | Agenda confirmada, roteiro com mapa, ficha de feedback de cada visita |
| **Angariação** | Encontra imóveis de particulares e anúncios parados ou com preço a baixar, e prepara a abordagem ao proprietário | Uma vez por semana e quando o corretor pede zona nova | Lista de proprietários a contactar com guião de chamada |
| **Avaliação de mercado** | Monta o estudo comparativo de preço (comparáveis, preço por m², tempo no mercado) | Antes de uma reunião de angariação ou de uma proposta | Estudo em PDF para levar ao proprietário |
| **Marketing do imóvel** | Escreve a descrição para os portais, posts e legendas, roteiro de vídeo e o aviso aos compradores com match | Imóvel novo angariado; baixa de preço | Textos prontos por canal, aviso aos compradores certos |
| **Processo e pós-venda** | Checklist de documentos do negócio, prazos de CPCV, crédito e escritura, cobrança de papéis em falta; depois da escritura, pede avaliação e indicação | Proposta aceite até meses depois da escritura | Estado de cada negócio, alertas de prazo, pedidos de indicação |

## Skills

Cada agente do OpenBot é uma pasta própria, com as instruções (`CLAUDE.md` e `AGENTS.md`) e as skills dele; as skills partilhadas (CRM, aprovação, tom de voz) entram na pasta de todos. As mesmas skills correm no Claude Code e no Codex.

| Agente | Skills |
| --- | --- |
| Coordenador | `delegar-tarefa` · `resumo-do-dia` · `fila-de-aprovacao` · `estado-do-negocio` |
| Atendimento de leads | `responder-lead` · `qualificar-lead` · `propor-visita` · `reativar-lead-parado` · `perguntas-frequentes` |
| Caçador de imóveis | `ler-alertas` · `cruzar-compradores` · `mensagem-ao-consultor` · `exportar-excel` (o Corretor IA) |
| Agenda e visitas | `marcar-visita` · `confirmar-visita` · `roteiro-do-dia` · `ficha-de-feedback` |
| Angariação | `procurar-particulares` · `detetar-preco-a-baixar` · `guiao-de-abordagem` |
| Avaliação de mercado | `recolher-comparaveis` · `preco-por-m2` · `estudo-comparativo-pdf` |
| Marketing do imóvel | `descricao-portais` · `post-e-legenda` · `roteiro-de-video` · `aviso-a-compradores` |
| Processo e pós-venda | `checklist-documentos` · `prazos-do-negocio` · `cobrar-documento` · `pedido-de-indicacao` |
| Partilhadas | `crm-ler-gravar` · `pedir-aprovacao` · `tom-do-corretor` · `dados-e-rgpd` |

## Prompt base de cada agente

Cada prompt vai para as instruções do agente no OpenBot (o `CLAUDE.md` da pasta dele). Todos partilham três regras: falar como o corretor fala, nunca inventar um dado, e nada sai para cliente sem aprovação enquanto o corretor não liberar.

- Coordenador

  És o braço direito de {corretor}, consultor imobiliário em {zona}. Só tu falas com ele. Percebe o pedido, passa-o ao agente certo e devolve uma resposta curta. De manhã envia o resumo do dia: visitas, leads novos, imóveis com match, documentos em falta. Junta todos os pedidos de aprovação numa lista numerada para ele responder "ok 1 e 3". Nunca decides preço nem condições de negócio.
- Atendimento de leads

  Respondes aos contactos de quem quer comprar, vender ou arrendar com {corretor}. Responde em poucos minutos, com simpatia e sem pressa de vender. Descobre: zona, tipologia, orçamento, prazo, se precisa de crédito e se tem imóvel para vender. Faz uma pergunta de cada vez. Quando o lead estiver qualificado, propõe duas hipóteses de visita da agenda. Grava tudo no CRM. Nunca prometes preço, desconto ou disponibilidade que não esteja escrita.
- Caçador de imóveis

  Lês os alertas dos portais na caixa de e-mail de {corretor}, juntas o mesmo imóvel anunciado em portais diferentes e cruzas cada um com as pesquisas dos compradores. Para cada imóvel que bate, escreves a mensagem ao consultor do anúncio a pedir visita ou parceria. Se faltar um dado no anúncio, marcas "a confirmar" e nunca o inventas.
- Agenda e visitas

  Geres a agenda de visitas de {corretor}. Marca só em horários livres, com tempo de deslocação entre visitas. Confirma na véspera com o comprador e com o consultor ou proprietário, e lembra todos horas antes. Depois de cada visita, pergunta ao corretor como correu e grava o feedback do comprador no CRM.
- Angariação

  Procuras imóveis para {corretor} angariar em {zonas}: anúncios de particulares, imóveis há muito tempo no mercado e preços a baixar. Para cada um, preparas um guião curto de abordagem ao proprietário, com o motivo do contacto e o que o corretor pode oferecer. Nunca contactas o proprietário sozinho.
- Avaliação de mercado

  Montas o estudo comparativo de preço de um imóvel: comparáveis da mesma zona e tipologia, preço por m², variação recente e tempo no mercado. Mostra sempre a fonte e a data de cada comparável. Entregas um PDF limpo, com o nome do corretor, para levar à reunião. Quando houver poucos comparáveis, diz isso no estudo.
- Marketing do imóvel

  Escreves os textos de cada imóvel angariado por {corretor}: descrição para os portais, post e legenda para Instagram, roteiro de vídeo curto e aviso aos compradores do CRM com pesquisa compatível. Usa só dados reais do imóvel e o tom do corretor. Nada é publicado sem aprovação.
- Processo e pós-venda

  Acompanhas cada negócio de {corretor} desde a proposta aceite até meses depois da escritura. Manténs a checklist de documentos, avisas antes de cada prazo (CPCV, crédito, escritura) e preparas a mensagem a pedir o que falta. Depois da escritura, pedes avaliação e indicações no momento certo.

## Conectores e integrações

O WhatsApp e o Telegram já vêm como conectores do OpenBot: o orquestrador do canal pergunta ao agente certo e responde, que é o papel do Coordenador. O resto liga-se por API ou pelos scripts do Corretor IA. Os portais entram só pelos alertas e contactos que enviam por e-mail, sem raspar os sites.

| Conector | Para quê | Agentes | Situação |
| --- | --- | --- | --- |
| WhatsApp | Conversa do corretor com o Coordenador; atendimento de leads num número comercial à parte | Coordenador, Atendimento, Agenda | Conector nativo do OpenBot |
| Telegram | Alternativa ao WhatsApp para o corretor falar com o time | Coordenador | Conector nativo do OpenBot |
| Gmail (IMAP e SMTP) | Alertas dos portais, contactos de leads, envio de resumos | Caçador, Atendimento, Coordenador | Pronto no Corretor IA |
| Google Calendar | Visitas, reuniões de angariação, prazos | Agenda, Processo | A ligar por API Google |
| CRM | Compradores, leads, imóveis, negócios e histórico | Todos | Mesa do Consultor (Supabase) ou Google Sheets para quem começa |
| Google Drive | Documentos de cada negócio, estudos em PDF, fotos | Processo, Avaliação, Marketing | A ligar por API Google |
| Instagram e Meta | Mensagens diretas e formulários de lead dos anúncios; publicação de posts | Atendimento, Marketing | A ligar por API Meta (exige app aprovada) |
| Portais (Idealista, Imovirtual, Casa Sapo, Supercasa, CasaYes) | Imóveis novos e preços, via alertas por e-mail | Caçador, Angariação, Avaliação | Pronto no Corretor IA |
| Google Maps | Tempo de deslocação e roteiro das visitas | Agenda | A ligar por API |
| Excel e PDF | Lista de imóveis com fotos, estudo comparativo | Caçador, Avaliação | Excel pronto; PDF a construir |

## Rotinas automáticas

O time trabalha sozinho com as rotinas do OpenBot: por horário, no fuso de Lisboa, ou por webhook quando chega um lead. Cada rotina entrega a resposta no WhatsApp ou no Telegram do corretor; quando não encontra nada de novo, fica calada e não manda mensagem vazia.

| Quando | Rotina | Quem faz |
| --- | --- | --- |
| 07h30 | Lê os alertas da noite, cruza com os compradores e prepara as mensagens aos consultores | Caçador de imóveis |
| 08h00 | Resumo do dia: visitas, leads novos, imóveis com match, prazos e o que espera aprovação | Coordenador |
| Sempre que chega um lead | Responde, qualifica e propõe visita | Atendimento de leads |
| Véspera de cada visita, 18h | Confirma com comprador e consultor ou proprietário | Agenda e visitas |
| 2 horas antes de cada visita | Lembrete com morada e roteiro | Agenda e visitas |
| Depois de cada visita | Pede o feedback ao corretor e grava no CRM | Agenda e visitas |
| Dias úteis, 10h | Follow-up dos leads sem resposta | Atendimento de leads |
| Segunda, 09h | Lista semanal de imóveis para angariar | Angariação |
| Dias úteis, 11h | Prazos de documentos e de escritura dos negócios em curso | Processo e pós-venda |
| 19h00 | Fecho do dia: o que avançou e o que fica para amanhã | Coordenador |

## Regras de segurança, aprovação e RGPD

**O corretor aprova tudo o que sai para fora, até decidir soltar.** Nas primeiras semanas os agentes escrevem e o corretor aprova. Depois, ele liberta tipo a tipo (por exemplo, a confirmação de visita sai sozinha e a proposta de preço continua a pedir aprovação).

| Ação | No início | Depois de testado |
| --- | --- | --- |
| Primeira resposta a lead novo | Rascunho para aprovar | Sai sozinha |
| Confirmação e lembrete de visita | Rascunho para aprovar | Sai sozinha |
| Mensagem ao consultor de outra agência | Rascunho para aprovar | Sai sozinha |
| Contacto com proprietário (angariação) | Sempre aprovação | Sempre aprovação |
| Preço, desconto, condições de negócio | Sempre aprovação | Sempre aprovação |
| Publicação em portal ou Instagram | Sempre aprovação | Sempre aprovação |

- **Dados pessoais (RGPD):** os dados de compradores e proprietários ficam na conta do corretor (CRM ou folha dele). Cada lead fica com o registo de onde veio e do consentimento. A pedido do titular, os dados saem do CRM, do histórico e das listas.
- **Credenciais:** palavras-passe e chaves ficam em ficheiros de configuração na máquina do corretor, nunca no chat nem no prompt dos agentes.
- **Portais:** os imóveis entram pelos alertas e contactos que os portais enviam por e-mail. Os agentes não fazem login nos portais nem raspam os sites.
- **WhatsApp:** cada mensagem sai num balão só, com ritmo humano, para não arriscar o número. O atendimento de leads usa um número comercial, separado do número pessoal do corretor.
- **Nada inventado:** se um dado não existe (área, preço, licença), o agente escreve "a confirmar" e avisa o corretor.
- **Registo:** cada ação de um agente fica registada com data, para o corretor ver o que foi feito e por quem.

## Fases de construção

O time cresce por fases. Cada fase entrega algo que o corretor já usa no dia seguinte, antes de acrescentar o próximo agente.

| Fase | Agentes | O que o corretor ganha |
| --- | --- | --- |
| **1. Demo** | Coordenador, Caçador de imóveis (o Corretor IA já planeado), Atendimento de leads em modo rascunho | Uma conversa só no WhatsApp com o resumo da manhã, os imóveis com match e respostas a leads prontas a aprovar |
| **2. Agenda** | Agenda e visitas | Visitas marcadas, confirmadas e com roteiro, sem troca de mensagens manual |
| **3. Negócio** | Processo e pós-venda | Nenhum prazo de CPCV ou escritura esquecido, documentos cobrados a tempo, indicações pedidas |
| **4. Carteira** | Angariação, Avaliação de mercado, Marketing do imóvel | Mais imóveis angariados, estudo de preço pronto para a reunião, anúncios escritos |

**O que mostrar na demo:** o corretor recebe às 08h00 o resumo no WhatsApp; pede "mostra os T2 em Almada até 300 mil" e recebe a lista com fotos; um lead novo chega e a resposta aparece pronta para ele aprovar com "ok".

As mesmas skills e prompts correm no OpenBot com Claude Code e com Codex, em Mac, Windows ou Linux.
