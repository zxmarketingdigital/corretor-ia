# Corretor IA · ZX LAB

Agente para corretores e consultores imobiliários em Portugal. Lê os alertas de imóveis que os portais enviam por e-mail (Idealista, Imovirtual, Casa Sapo, Supercasa, CasaYes), cruza-os com os seus compradores, junta o mesmo imóvel anunciado em vários portais e deixa pronta a mensagem para o consultor de cada anúncio. Quem envia é sempre o corretor.

Funciona no Claude Code e no Codex, no seu computador (Mac, Windows ou Linux).

## Ver a demonstração (2 minutos, sem configurar nada)

```bash
git clone https://github.com/zxmarketingdigital/corretor-ia && cd corretor-ia
node demo/reiniciar.mjs
claude    # ou: codex
```

E peça: **"Há novidades? Faz a rodada do Corretor IA em modo demo."**

A demo traz 2 compradores e 5 e-mails de alerta fictícios em `demo/alertas/`. O agente:
- separa os alertas de uma newsletter;
- junta o T2 do Lumiar que aparece no Idealista e no Supercasa (fica o preço mais baixo);
- tira do resumo o que não serve (zona errada, acima do orçamento);
- marca "a confirmar" quando o anúncio não diz se tem garagem;
- prepara a mensagem em português de Portugal com a ligação de WhatsApp.

Depois responda "contactei 1" e ele regista o contacto. Para repetir: `node demo/reiniciar.mjs`.

## Funciona com o Codex do ChatGPT?

Sim. O repositório tem `AGENTS.md`, que o Codex lê, e `CLAUDE.md`, que o Claude Code lê. Os dois apontam para o mesmo `SKILL.md`.

## A equipe completa: 8 agentes

O Corretor IA é o Caçador de imóveis de uma equipe de 8 agentes. O plano da equipe inteira (papéis, skills, prompts, conectores, rotinas e fases) está em [`docs/plano-time-de-agentes.md`](docs/plano-time-de-agentes.md).

## Próximo passo

A leitura direta do Gmail, a rotina diária e a instalação num agente do OpenBot estão em `docs/superpowers/plans/`.

## Suporte

https://suporte.zxlab.com.br/hub · contato@zxlab.com.br
