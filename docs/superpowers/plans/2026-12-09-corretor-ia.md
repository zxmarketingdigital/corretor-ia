# Corretor IA — Plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: usar superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para implementar tarefa a tarefa. Os passos usam checkbox (`- [ ]`). Na ZX LAB a execução roda dentro do `/dev-autonomo`.

**Goal:** Agente que lê os alertas de imóveis do Gmail do corretor, cruza com os compradores dele e entrega o resumo com a mensagem pronta para o consultor de cada anúncio. Funciona como skill do Claude Code e do Codex, como skill de um agente do OpenBot (ou do Grok Bot) e como rotina diária.

**Architecture:** Modo B da spec. O modelo faz extração, dedup, match e mensagens seguindo `SKILL.md` e `regras/`. O código determinístico fica em `scripts/`:
- `ler-alertas.mjs` (IMAP + estado de UID);
- `exportar-excel.mjs` (xlsx com foto);
- `validar-dados.mjs` (schema antes de avançar o UID).

O modo C (Supabase da Mesa) é só um documento-adaptador. A consistência entre plataformas é medida por um gabarito sintético gerado a partir das regras da Mesa, portadas para JS em `testes/ferramentas/referencia.mjs`.

**Tech Stack:** Node 20+ (ESM, `.mjs`), imapflow 2.12.2, mailparser 3.15.2, exceljs 4.4.0, nodemailer 10.6.5; testes com vitest 5.1.2 e hoodiecrow-imap 3.3.1 (servidor IMAP em memória).

**Spec:** `docs/superpowers/specs/2026-12-09-corretor-ia-design.md`

---

## Decisões tomadas no plano (a spec não fixava)

| # | Decisão | Por quê |
|---|---|---|
| D1 | **`scripts/validar-dados.mjs`, um 3º script** (a spec falava em 2). O modelo grava, corre o validador e só avança o UID com `ok:true` | Validação de schema determinística, igual nas 3 plataformas. A lógica de match continua no modelo |
| D2 | **Modo rotina pelo agendador do sistema entrega o resumo por e-mail** ao próprio corretor (`cascas/rotina/enviar-resumo.mjs`, SMTP do Gmail com a mesma palavra-passe de aplicação, destinatário fixo = `IMAP_USER`) | A spec não dizia por onde a rotina sem bot entrega o resumo |
| D3 | **Imóvel sem tipologia, preço, concelho ou zona não é gravado.** Aparece no resumo em "Não consegui ler" com o link | Na Mesa esses campos são `NOT NULL`. Inventar viola a spec, e `null` no preço passaria no filtro |
| D4 | **Zona comparada sem maiúsculas nem acentos** ("Povoa" = "Póvoa") | Os e-mails dos portais variam na grafia |
| D5 | **`dados/ultimo-resumo.json`** guarda a numeração do último resumo; "contactei 1 e 3" lê dele. Rodada sem novidades não o sobrescreve | O passo 7 da spec precisa saber o que é o "1" |
| D6 | **Candidatos de uma rodada:** imóveis novos ou com preço mudado nesta rodada, que batem com a pesquisa e não foram contactados para aquele comprador | Evita repetir o mesmo imóvel em todas as rodadas |
| D7 | **Rotina silenciosa:** no OpenBot a resposta é `[[no-update]]` e a Rotina não entrega nada (dica da própria Rotina no app, conferida em 09/Dez/26); no agendador do sistema não se envia e-mail | Spec: "Na rotina, fica em silêncio" |
| D8 | **A palavra-passe de aplicação não passa pelo chat.** O agente cria `~/.corretor-ia/config.env` com o e-mail e abre o ficheiro no editor para o corretor colar a palavra-passe | Credencial fora do histórico do modelo |
| D9 | **O repo nasce privado e só fica público na Tarefa 19,** depois dos gates e do OK do Rafael | Repo público é conteúdo publicado |

## Mapa de ficheiros

```text
corretor-ia/
├── package.json · .gitignore · LICENSE · README.md
├── SKILL.md                       cérebro (Tarefa 9)
├── CLAUDE.md · AGENTS.md          apontam para SKILL.md (Tarefa 9)
├── regras/criterios.md · dedup.md · mensagens.md   (Tarefa 8)
├── scripts/
│   ├── lib/config.mjs             lê ~/.corretor-ia/config.env (Tarefa 1)
│   ├── lib/chaves.mjs             normalização, chave de dedup, URL, portal (Tarefa 2)
│   ├── ler-alertas.mjs            IMAP + estado.json (Tarefa 4)
│   ├── exportar-excel.mjs         xlsx com foto (Tarefa 5)
│   └── validar-dados.mjs          schema dos dados (Tarefa 6)
├── cascas/
│   ├── instalar.mjs               escreve a SKILL fina em claude/codex/openbot (Tarefa 10)
│   ├── claude-codex/LEIAME.md · openbot/LEIAME.md       (Tarefa 10)
│   └── rotina/agendar.mjs · enviar-resumo.mjs · LEIAME.md   (Tarefa 11)
├── adaptadores/mesa-supabase.md   (Tarefa 12)
├── dados/                         local, ignorado pelo git
└── testes/
    ├── fixture.json               5 pesquisas × 21 anúncios (Tarefa 7)
    ├── gabarito.json              gerado, versionado (Tarefa 7)
    ├── config-teste.env.exemplo   IMAP local de teste (Tarefa 7)
    ├── ferramentas/
    │   ├── email.mjs              monta .eml (Tarefa 4)
    │   ├── servidor-imap.mjs      hoodiecrow (Tarefa 4)
    │   ├── referencia.mjs         port JS das regras da Mesa (Tarefa 3)
    │   ├── gerar-emails.mjs · gerar-gabarito.mjs · semear.mjs · simular.mjs · avaliar.mjs  (Tarefa 7)
    └── *.test.mjs
```

## Convenções para todas as tarefas

- Diretório de trabalho: `~/projetos/corretor-ia` (ou a worktree do `/dev-autonomo`).
- Testes: `npx vitest run <ficheiro>`; a suíte inteira com `npm test`.
- Todo commit termina com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Nenhum nome de colaborador em código, commit ou doc; os créditos são só da ZX LAB.
- Texto para o aluno (SKILL, regras, README, mensagens) em **PT-PT**: telemóvel, ficheiro, contacto, utilizador, ecrã. Nunca "você", "celular", "arquivo", "tela", "usuário", "contato", "planilha".
- Dados de teste só fictícios: telefones `+351 900 000 0xx`, e-mails `@exemplo.pt`, imobiliárias "Casas Demo …" / "Imobiliária Exemplo …".

---

### Tarefa 1: Esqueleto do repo e leitura de configuração

**Files:**
- Create: `package.json`, `.gitignore`, `scripts/lib/config.mjs`
- Test: `testes/config.test.mjs`

- [ ] **Passo 1: Criar `package.json`**

```json
{
  "name": "corretor-ia",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "Corretor IA da ZX LAB: alertas de imóveis por e-mail, match com compradores e mensagens prontas.",
  "author": "ZX LAB",
  "license": "SEE LICENSE IN LICENSE",
  "engines": { "node": ">=20" },
  "scripts": {
    "test": "vitest run",
    "gerar": "node testes/ferramentas/gerar-emails.mjs && node testes/ferramentas/gerar-gabarito.mjs",
    "imap:teste": "node testes/ferramentas/servidor-imap.mjs",
    "avaliar": "node testes/ferramentas/avaliar.mjs"
  },
  "dependencies": {
    "exceljs": "4.4.0",
    "imapflow": "2.12.2",
    "mailparser": "3.15.2",
    "nodemailer": "10.6.5"
  },
  "devDependencies": {
    "hoodiecrow-imap": "3.3.1",
    "vitest": "5.1.2"
  }
}
```

- [ ] **Passo 2: Criar `.gitignore`**

```gitignore
node_modules/
dados/
testes/emails-gerados/
testes/.e2e/
*.env
!*.env.exemplo
*.xlsx
.DS_Store
```

- [ ] **Passo 3: Instalar**

Run: `npm install`
Expected: `added N packages`, sem `ERR!`.

- [ ] **Passo 4: Escrever o teste que falha** — `testes/config.test.mjs`

```js
import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { carregarConfig, lerFicheiroEnv, REPO } from '../scripts/lib/config.mjs';

const pasta = () => mkdtempSync(join(tmpdir(), 'cia-cfg-'));

describe('lerFicheiroEnv', () => {
  it('ignora comentários e linhas vazias e tira aspas', () => {
    expect(lerFicheiroEnv('# x\n\nA=1\nB="dois três"\nC=\'4\'\nD=a=b\n')).toEqual({ A: '1', B: 'dois três', C: '4', D: 'a=b' });
  });
  it('aceita fim de linha do Windows', () => {
    expect(lerFicheiroEnv('A=1\r\nB=2\r\n')).toEqual({ A: '1', B: '2' });
  });
});

describe('carregarConfig', () => {
  it('usa os valores padrão quando não há ficheiro', () => {
    const cfg = carregarConfig({ CORRETOR_IA_CONFIG: join(pasta(), 'nao-existe.env') });
    expect(cfg.existe).toBe(false);
    expect(cfg.IMAP_HOST).toBe('imap.gmail.com');
    expect(cfg.IMAP_PORT).toBe(993);
    expect(cfg.IMAP_SECURE).toBe(true);
    expect(cfg.IMAP_PASTA).toBe('Alertas Imóveis');
    expect(cfg.IMAP_USER).toBeNull();
    expect(cfg.DADOS_DIR).toBe(join(REPO, 'dados'));
  });
  it('o ficheiro sobrepõe o padrão e o ambiente sobrepõe o ficheiro', () => {
    const f = join(pasta(), 'config.env');
    writeFileSync(f, 'IMAP_USER=ana@exemplo.pt\nIMAP_PASS=abcd efgh ijkl mnop\nIMAP_PORT=1143\nIMAP_SECURE=false\n');
    const cfg = carregarConfig({ CORRETOR_IA_CONFIG: f, IMAP_PORT: '2000' });
    expect(cfg.existe).toBe(true);
    expect(cfg.IMAP_USER).toBe('ana@exemplo.pt');
    expect(cfg.IMAP_PASS).toBe('abcdefghijklmnop');
    expect(cfg.IMAP_PORT).toBe(2000);
    expect(cfg.IMAP_SECURE).toBe(false);
  });
});
```

- [ ] **Passo 5: Correr e ver falhar**

Run: `npx vitest run testes/config.test.mjs`
Expected: FAIL, `Cannot find module '../scripts/lib/config.mjs'`.

- [ ] **Passo 6: Implementar** — `scripts/lib/config.mjs`

```js
import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const PADROES = {
  IMAP_HOST: 'imap.gmail.com',
  IMAP_PORT: '993',
  IMAP_SECURE: 'true',
  IMAP_PASTA: 'Alertas Imóveis',
  SMTP_HOST: 'smtp.gmail.com',
  SMTP_PORT: '465',
};
const CHAVES = [...Object.keys(PADROES), 'IMAP_USER', 'IMAP_PASS', 'DADOS_DIR'];

export function caminhoConfig(env = process.env) {
  return env.CORRETOR_IA_CONFIG || join(homedir(), '.corretor-ia', 'config.env');
}

export function lerFicheiroEnv(texto) {
  const out = {};
  for (const linha of texto.split(/\r?\n/)) {
    const l = linha.trim();
    if (!l || l.startsWith('#')) continue;
    const i = l.indexOf('=');
    if (i < 1) continue;
    let valor = l.slice(i + 1).trim();
    if (valor.length >= 2 && (valor[0] === '"' || valor[0] === "'") && valor.at(-1) === valor[0]) valor = valor.slice(1, -1);
    out[l.slice(0, i).trim()] = valor;
  }
  return out;
}

export function carregarConfig(env = process.env) {
  const caminho = caminhoConfig(env);
  const existe = existsSync(caminho);
  const doFicheiro = existe ? lerFicheiroEnv(readFileSync(caminho, 'utf8')) : {};
  const cfg = {};
  for (const k of CHAVES) cfg[k] = env[k] ?? doFicheiro[k] ?? PADROES[k] ?? null;
  cfg.IMAP_PORT = Number(cfg.IMAP_PORT);
  cfg.SMTP_PORT = Number(cfg.SMTP_PORT);
  cfg.IMAP_SECURE = String(cfg.IMAP_SECURE).toLowerCase() !== 'false';
  // A Google mostra a palavra-passe de aplicação em grupos de 4 com espaços; os espaços não fazem parte dela.
  if (cfg.IMAP_PASS) cfg.IMAP_PASS = cfg.IMAP_PASS.replace(/\s+/g, '');
  cfg.DADOS_DIR = cfg.DADOS_DIR || join(REPO, 'dados');
  cfg.caminho = caminho;
  cfg.existe = existe;
  return cfg;
}
```

- [ ] **Passo 7: Correr e ver passar**

Run: `npx vitest run testes/config.test.mjs`
Expected: PASS (4 testes).

- [ ] **Passo 8: Commit**

```bash
git add package.json package-lock.json .gitignore scripts/lib/config.mjs testes/config.test.mjs
git commit -m "feat: esqueleto do corretor-ia e leitura de config.env

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 2: Chaves (normalização, dedup, URL, portal)

**Files:**
- Create: `scripts/lib/chaves.mjs`
- Test: `testes/chaves.test.mjs`

- [ ] **Passo 1: Teste que falha** — `testes/chaves.test.mjs`

```js
import { describe, it, expect } from 'vitest';
import { normalizar, chaveZona, zonaDaPesquisa, chaveDedup, normalizarChave, portalDe, normalizarTipologia } from '../scripts/lib/chaves.mjs';

describe('normalizar', () => {
  it('tira acentos, maiúsculas e espaços a mais', () => {
    expect(normalizar('  Póvoa de  Santo Adrião ')).toBe('povoa de santo adriao');
    expect(normalizar(null)).toBe('');
  });
});

describe('zonas', () => {
  it('chaveZona ignora acentos e maiúsculas', () => {
    expect(chaveZona('Odivelas', 'Povoa de Santo Adriao')).toBe(chaveZona('ODIVELAS', 'Póvoa de Santo Adrião'));
  });
  it('zonaDaPesquisa parte "Concelho/Zona"', () => {
    expect(zonaDaPesquisa('Lisboa/Lumiar')).toBe(chaveZona('Lisboa', 'Lumiar'));
  });
});

describe('chaveDedup', () => {
  const base = { referencia: 'LUM-101', imobiliaria: 'Casas Demo Lisboa', tipologia: 'T2', concelho: 'Lisboa', zona: 'Lumiar' };
  it('é igual entre portais com grafias diferentes', () => {
    expect(chaveDedup(base)).toBe(chaveDedup({ ...base, imobiliaria: 'CASAS DEMO LISBOA ', zona: 'lumiar' }));
  });
  it('é null sem referência', () => {
    expect(chaveDedup({ ...base, referencia: null })).toBeNull();
    expect(chaveDedup({ ...base, referencia: '  ' })).toBeNull();
  });
});

describe('normalizarChave (igual à Mesa)', () => {
  it('tira protocolo, www, m., porta, credenciais, fragmento, tracking e barra final', () => {
    expect(normalizarChave('https://www.idealista.pt/imovel/1/?utm_source=x&b=2&a=1#topo')).toBe('idealista.pt/imovel/1?a=1&b=2');
    expect(normalizarChave('HTTPS://user:pw@M.Imovirtual.com:443/pt/anuncio/x/')).toBe('imovirtual.com/pt/anuncio/x');
    expect(normalizarChave('casa.sapo.pt/x?fbclid=1&gclid=2')).toBe('casa.sapo.pt/x');
  });
});

describe('portalDe', () => {
  it('reconhece domínio e subdomínio', () => {
    expect(portalDe('https://www.idealista.pt/imovel/1/')).toBe('Idealista');
    expect(portalDe('https://www.imovirtual.com/pt/anuncio/1')).toBe('Imovirtual');
    expect(portalDe('https://casa.sapo.pt/comprar/1')).toBe('Casa Sapo');
    expect(portalDe('https://supercasa.pt/venda/1')).toBe('Supercasa');
    expect(portalDe('https://www.casayes.pt/pt/1')).toBe('CasaYes');
    expect(portalDe('https://exemplo.pt/1')).toBe('Outro');
    expect(portalDe('https://idealista.pt.falso.com/1')).toBe('Outro');
  });
});

describe('normalizarTipologia', () => {
  it('converte T6+ em T5+ e aceita minúsculas', () => {
    expect(normalizarTipologia('t2')).toBe('T2');
    expect(normalizarTipologia('T7')).toBe('T5+');
    expect(normalizarTipologia('T5+')).toBe('T5+');
    expect(normalizarTipologia('moradia')).toBeNull();
  });
});
```

- [ ] **Passo 2: Correr e ver falhar**

Run: `npx vitest run testes/chaves.test.mjs`
Expected: FAIL, módulo inexistente.

- [ ] **Passo 3: Implementar** — `scripts/lib/chaves.mjs`

```js
// Funções puras partilhadas pelos scripts e pelos testes. A normalização de URL é a mesma da Mesa (src/dominio/anuncio.ts).

export function normalizar(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function chaveZona(concelho, zona) {
  return `${normalizar(concelho)}/${normalizar(zona)}`;
}

export function zonaDaPesquisa(texto) {
  const i = String(texto).indexOf('/');
  return chaveZona(texto.slice(0, i), texto.slice(i + 1));
}

export function chaveDedup(i) {
  if (!i.referencia || !String(i.referencia).trim()) return null;
  return [i.referencia, i.imobiliaria, i.tipologia, i.concelho, i.zona].map(normalizar).join('|');
}

const TRACKING = /^(utm_.*|fbclid|gclid)$/i;

export function normalizarChave(url) {
  const semFragmento = String(url).trim().split('#')[0];
  const semProtocolo = semFragmento.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '');
  const iq = semProtocolo.indexOf('?');
  const resto = iq === -1 ? semProtocolo : semProtocolo.slice(0, iq);
  const query = iq === -1 ? '' : semProtocolo.slice(iq + 1);
  const ib = resto.indexOf('/');
  const hostBruto = ib === -1 ? resto : resto.slice(0, ib);
  const caminho = (ib === -1 ? '' : resto.slice(ib)).replace(/\/+$/, '');
  const host = hostBruto.replace(/^[^@]*@/, '').replace(/:\d*$/, '').toLowerCase().replace(/\.+$/, '').replace(/^(www|m)\./, '');
  const params = query.split('&').filter((p) => p !== '' && !TRACKING.test(p.split('=')[0])).sort();
  return `${host}${caminho}${params.length ? `?${params.join('&')}` : ''}`;
}

const PORTAIS = [
  ['idealista.pt', 'Idealista'],
  ['imovirtual.com', 'Imovirtual'],
  ['casa.sapo.pt', 'Casa Sapo'],
  ['supercasa.pt', 'Supercasa'],
  ['casayes.pt', 'CasaYes'],
];

export function portalDe(url) {
  const host = normalizarChave(url).split('/')[0].split('?')[0];
  for (const [dominio, nome] of PORTAIS) if (host === dominio || host.endsWith(`.${dominio}`)) return nome;
  return 'Outro';
}

export function normalizarTipologia(t) {
  const m = /^t\s*(\d+)\s*\+?$/i.exec(String(t ?? '').trim());
  if (!m) return null;
  return Number(m[1]) >= 5 ? 'T5+' : `T${m[1]}`;
}
```

- [ ] **Passo 4: Correr e ver passar**

Run: `npx vitest run testes/chaves.test.mjs`
Expected: PASS.

- [ ] **Passo 5: Commit**

```bash
git add scripts/lib/chaves.mjs testes/chaves.test.mjs
git commit -m "feat: chaves de dedup, URL e portal iguais às da Mesa

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 3: Implementação de referência (match e mensagens da Mesa em JS)

Serve só para os testes: gera o gabarito e simula a rodada perfeita. O agente nunca a chama.

**Files:**
- Create: `testes/ferramentas/referencia.mjs`
- Test: `testes/referencia.test.mjs`

- [ ] **Passo 1: Teste que falha** — `testes/referencia.test.mjs` (casos de `criterios.test.ts` e `mensagens.test.ts` da Mesa)

```js
import { describe, it, expect } from 'vitest';
import { avaliar, ehNovo, formatarPreco, mensagemParaConsultor, assuntoEmail, normalizarTelefone, ligacaoWhatsApp, ligacaoEmail, canalPadrao } from './ferramentas/referencia.mjs';

const ANO = 2026;
const pesquisa = { tipologia: 'T2', preco_max: 400000, zonas: ['Lisboa/Lumiar'], garagem_obrigatoria: true, menos_de_anos: 4 };
const imovel = { tipologia: 'T2', preco: 395000, concelho: 'Lisboa', zona: 'Lumiar', ano_construcao: 2024, construcao_nova: null, garagem: true };

describe('avaliar (casos da Mesa)', () => {
  it('entra quando bate em tudo', () => expect(avaliar(imovel, pesquisa, ANO)).toEqual({ entra: true, aConfirmar: [], motivo: 'bate em todos os critérios' }));
  it.each([
    [{ tipologia: 'T3' }, 'tipologia'],
    [{ preco: 400001 }, 'preco'],
    [{ zona: 'Carnide' }, 'zona'],
    [{ concelho: 'Odivelas' }, 'zona'],
    [{ garagem: false }, 'garagem'],
    [{ ano_construcao: 2022 }, 'idade'],
  ])('fica fora com %o', (muda, motivo) => {
    const r = avaliar({ ...imovel, ...muda }, pesquisa, ANO);
    expect(r.entra).toBe(false);
    expect(r.motivo).toBe(motivo);
  });
  it('preço igual ao limite e ano 2023 entram', () => expect(avaliar({ ...imovel, preco: 400000, ano_construcao: 2023 }, pesquisa, ANO).entra).toBe(true));
  it('ano e garagem desconhecidos ficam a confirmar', () => expect(avaliar({ ...imovel, ano_construcao: null, garagem: null }, pesquisa, ANO).aConfirmar).toEqual(['ano', 'garagem']));
  it('construção nova sem ano dispensa o ano', () => expect(avaliar({ ...imovel, ano_construcao: null, construcao_nova: true }, pesquisa, ANO).aConfirmar).toEqual([]));
  it('construção nova com ano 2000 fica fora; com 2025 entra', () => {
    expect(avaliar({ ...imovel, ano_construcao: 2000, construcao_nova: true }, pesquisa, ANO).entra).toBe(false);
    expect(avaliar({ ...imovel, ano_construcao: 2025, construcao_nova: true }, pesquisa, ANO).entra).toBe(true);
  });
  it('sem critérios opcionais não pede confirmação', () => {
    expect(avaliar({ ...imovel, ano_construcao: null, garagem: null }, { ...pesquisa, garagem_obrigatoria: false, menos_de_anos: null }, ANO).aConfirmar).toEqual([]);
  });
  it('zona compara sem acentos', () => {
    const p = { ...pesquisa, zonas: ['Odivelas/Póvoa de Santo Adrião'], garagem_obrigatoria: false, menos_de_anos: null };
    expect(avaliar({ ...imovel, concelho: 'Odivelas', zona: 'Povoa de Santo Adriao' }, p, ANO).entra).toBe(true);
  });
  it('ehNovo com data igual é false', () => {
    expect(ehNovo('2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')).toBe(false);
    expect(ehNovo('2026-01-02T00:00:00Z', null)).toBe(true);
  });
});

describe('mensagens (casos da Mesa)', () => {
  const i = { consultor_nome: 'Rui Fictício', referencia: 'CSP-20771', imobiliaria: 'Casas Demo Lisboa', tipologia: 'T2', preco: 389000, zona: 'Telheiras', anuncios: [{ portal: 'Casa Sapo', preco: 389000 }] };
  it('monta a mensagem com saudação, referência, portal e pergunta do ano', () => {
    expect(mensagemParaConsultor(i, ['ano'])).toBe('Olá, Rui. Tenho um comprador interessado no T2 em Telheiras, referência CSP-20771, anunciado na Casa Sapo por 389.000 €. O imóvel continua disponível? Pode indicar-me o ano de construção? Obrigado.');
  });
  it('sem consultor cumprimenta a equipa; usa o anúncio mais barato', () => {
    const m = mensagemParaConsultor({ ...i, consultor_nome: null, referencia: null, anuncios: [{ portal: 'Supercasa', preco: 395000 }, { portal: 'Idealista', preco: 385000 }] }, ['garagem']);
    expect(m).toBe('Olá, equipa da Casas Demo Lisboa. Tenho um comprador interessado no T2 em Telheiras, anunciado no Idealista por 389.000 €. O imóvel continua disponível? Pode confirmar se inclui garagem? Obrigado.');
  });
  it('formata preços', () => {
    expect(formatarPreco(1395000)).toBe('1.395.000 €');
    expect(formatarPreco(372500.5)).toBe('372.500,50 €');
  });
  it('assunto do e-mail', () => expect(assuntoEmail(i)).toBe('T2 em Telheiras, ref. CSP-20771'));
  it('telefones', () => {
    expect(normalizarTelefone('+351 900 000 002')).toBe('351900000002');
    expect(normalizarTelefone('912 345 678')).toBe('351912345678');
    expect(normalizarTelefone('+912345678')).toBeNull();
    expect(normalizarTelefone(null)).toBeNull();
  });
  it('ligação WhatsApp', () => {
    expect(ligacaoWhatsApp('+351 900 000 002', 'Olá & até já')).toBe('https://wa.me/351900000002?text=Ol%C3%A1%20%26%20at%C3%A9%20j%C3%A1');
  });
  it('ligação de e-mail recusa endereços perigosos', () => {
    expect(ligacaoEmail('rui@exemplo.pt', 'T2 & cia', 'a\nb')).toBe('mailto:rui@exemplo.pt?subject=T2%20%26%20cia&body=a%0Ab');
    for (const mau of ['r%ui@exemplo.pt', 'r#ui@exemplo.pt', 'rui@exemplo.pt?bcc=x@y.pt']) expect(ligacaoEmail(mau, 'a', 'b')).toBeNull();
  });
  it('canal padrão', () => {
    expect(canalPadrao({ telefone: '+351 900 000 002', email: 'a@exemplo.pt' })).toBe('whatsapp');
    expect(canalPadrao({ telefone: null, email: 'a@exemplo.pt' })).toBe('email');
    expect(canalPadrao({ telefone: null, email: null })).toBeNull();
  });
});
```

Nota: no 2º caso de mensagens, o preço do texto é `i.preco` (389.000 €), como na Mesa; o portal é o do anúncio mais barato.

- [ ] **Passo 2: Correr e ver falhar**

Run: `npx vitest run testes/referencia.test.mjs`
Expected: FAIL, módulo inexistente.

- [ ] **Passo 3: Implementar** — `testes/ferramentas/referencia.mjs`

```js
// Port JS das regras da Mesa (src/dominio/criterios.ts e mensagens.ts), com nomes de campo do schema local.
// Uso exclusivo dos testes: gera o gabarito e simula a rodada perfeita. O agente segue regras/*.md.
export { normalizar, chaveZona, zonaDaPesquisa, chaveDedup, normalizarChave, portalDe } from '../../scripts/lib/chaves.mjs';
import { chaveZona, zonaDaPesquisa } from '../../scripts/lib/chaves.mjs';

export function avaliar(i, p, anoAtual) {
  if (i.tipologia !== p.tipologia) return { entra: false, motivo: 'tipologia' };
  if (i.preco > p.preco_max) return { entra: false, motivo: 'preco' };
  if (!p.zonas.map(zonaDaPesquisa).includes(chaveZona(i.concelho, i.zona))) return { entra: false, motivo: 'zona' };
  const aConfirmar = [];
  if (p.menos_de_anos !== null) {
    if (i.ano_construcao !== null) {
      if (anoAtual - i.ano_construcao >= p.menos_de_anos) return { entra: false, motivo: 'idade' };
    } else if (i.construcao_nova !== true) aConfirmar.push('ano');
  }
  if (p.garagem_obrigatoria) {
    if (i.garagem === false) return { entra: false, motivo: 'garagem' };
    if (i.garagem === null) aConfirmar.push('garagem');
  }
  return { entra: true, aConfirmar, motivo: aConfirmar.length ? `falta: ${aConfirmar.join(', ')}` : 'bate em todos os critérios' };
}

export function ehNovo(primeiraVez, novosDesde) {
  return novosDesde === null || new Date(primeiraVez) > new Date(novosDesde);
}

const ARTIGO = { Idealista: 'no Idealista', Imovirtual: 'no Imovirtual', 'Casa Sapo': 'na Casa Sapo', Supercasa: 'no Supercasa', CasaYes: 'na CasaYes', Outro: 'online' };

export function formatarPreco(n) {
  const [inteiro = '0', decimal] = n.toFixed(Number.isInteger(n) ? 0 : 2).split('.');
  return `${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${decimal ? `,${decimal}` : ''} €`;
}

export function mensagemParaConsultor(i, emFalta) {
  const nome = i.consultor_nome?.trim().split(/\s+/)[0];
  const saudacao = nome ? `Olá, ${nome}.` : `Olá, equipa da ${i.imobiliaria}.`;
  const referencia = i.referencia ? `, referência ${i.referencia}` : '';
  const comPreco = i.anuncios.filter((a) => typeof a.preco === 'number');
  const doPreco = comPreco.length ? comPreco.reduce((m, a) => (a.preco < m.preco ? a : m)) : i.anuncios[0];
  const onde = ARTIGO[doPreco?.portal ?? 'Outro'];
  const perguntaAno = emFalta.includes('ano') ? ' Pode indicar-me o ano de construção?' : '';
  const perguntaGaragem = emFalta.includes('garagem') ? ' Pode confirmar se inclui garagem?' : '';
  return `${saudacao} Tenho um comprador interessado no ${i.tipologia} em ${i.zona}${referencia}, anunciado ${onde} por ${formatarPreco(i.preco)}. O imóvel continua disponível?${perguntaAno}${perguntaGaragem} Obrigado.`;
}

export function assuntoEmail(i) {
  return `${i.tipologia} em ${i.zona}${i.referencia ? `, ref. ${i.referencia}` : ''}`;
}

export function normalizarTelefone(t) {
  if (!t) return null;
  const limpo = t.trim();
  const internacional = limpo.startsWith('+') || limpo.startsWith('00');
  let digitos = limpo.replace(/\D/g, '');
  if (limpo.startsWith('00')) digitos = digitos.slice(2);
  const nacional = /^[29]\d{8}$/.test(digitos);
  if (internacional) { if (nacional) return null; }
  else { if (!nacional) return null; digitos = `351${digitos}`; }
  return /^[1-9]\d{7,14}$/.test(digitos) ? digitos : null;
}

export function ligacaoWhatsApp(tel, texto) {
  const n = normalizarTelefone(tel);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : null;
}

const EMAIL_VALIDO = /^[^\s@<>,;:"?&%#]+@[^\s@<>,;:"?&%#]+\.[^\s@<>,;:"?&%#]+$/;

export function ligacaoEmail(email, assunto, corpo) {
  if (!email || !EMAIL_VALIDO.test(email.trim())) return null;
  return `mailto:${email.trim()}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
}

export function canalPadrao(i) {
  if (normalizarTelefone(i.telefone)) return 'whatsapp';
  if (i.email && EMAIL_VALIDO.test(i.email.trim())) return 'email';
  return null;
}
```

- [ ] **Passo 4: Correr e ver passar**

Run: `npx vitest run testes/referencia.test.mjs`
Expected: PASS.

- [ ] **Passo 5: Commit**

```bash
git add testes/ferramentas/referencia.mjs testes/referencia.test.mjs
git commit -m "test: implementação de referência das regras da Mesa

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 4: `ler-alertas.mjs` com servidor IMAP de teste

**Files:**
- Create: `testes/ferramentas/email.mjs`, `testes/ferramentas/servidor-imap.mjs`, `scripts/ler-alertas.mjs`
- Test: `testes/ler-alertas.test.mjs`

Factos já medidos com hoodiecrow-imap 3.3.1 e imapflow 2.12.2:
- o storage é aninhado e o nome da pasta vai em UTF-7 modificado (`Alertas Im&APM-veis`);
- o cliente abre `'Alertas Imóveis'` com o acento normal e codifica sozinho;
- UIDs começam em 1 e `uidValidity` = 1 (BigInt, converter com `String()`);
- `fetch('6:*')` com UID máximo 2 devolve a mensagem 2, por isso é obrigatório filtrar `uid > ultimo_uid`.

- [ ] **Passo 1: Montador de e-mails** — `testes/ferramentas/email.mjs`

```js
const cabecalho = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`);

export function montarEmail({ de, para = 'aluno@exemplo.pt', assunto, html, data = new Date('2026-12-09T08:00:00Z'), id }) {
  const corpo = Buffer.from(html, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n');
  return [
    `From: ${de}`,
    `To: ${para}`,
    `Subject: ${cabecalho(assunto)}`,
    `Date: ${data.toUTCString()}`,
    `Message-ID: <${id}@exemplo.pt>`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    corpo,
    '',
  ].join('\r\n');
}
```

- [ ] **Passo 2: Servidor IMAP de teste** — `testes/ferramentas/servidor-imap.mjs`

```js
#!/usr/bin/env node
import hoodiecrow from 'hoodiecrow-imap';
import net from 'node:net';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function utf7Imap(s) {
  return s.replace(/&/g, '&-').replace(/[^\x20-\x7e]+/g, (m) => {
    const b = Buffer.alloc(m.length * 2);
    for (let i = 0; i < m.length; i++) b.writeUInt16BE(m.charCodeAt(i), i * 2);
    return `&${b.toString('base64').replace(/=+$/, '').replace(/\//g, ',')}-`;
  });
}

export function portaLivre() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

const DATA_INTERNA = '09-Dec-2026 08:00:00 +0000';

export async function iniciarServidor({ mensagens = [], inbox = [], pasta = 'Alertas Imóveis', porta, utilizador = 'aluno', palavraPasse = 'segredo' } = {}) {
  const p = porta ?? (await portaLivre());
  const msg = (raw) => ({ raw, internaldate: DATA_INTERNA });
  const storage = {
    INBOX: { messages: inbox.map(msg) },
    '': { separator: '/', folders: pasta ? { [utf7Imap(pasta)]: { messages: mensagens.map(msg) } } : {} },
  };
  const servidor = hoodiecrow({ plugins: ['UIDPLUS', 'SPECIAL-USE', 'LITERALPLUS', 'ENABLE', 'IDLE'], users: { [utilizador]: { password: palavraPasse } }, storage });
  await new Promise((r) => servidor.listen(p, r));
  return { porta: p, fechar: () => new Promise((r) => servidor.close(r)) };
}

export function lerPastasEml(pastas) {
  return pastas.flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.eml')).sort().map((f) => readFileSync(join(d, f), 'utf8')));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const pastas = []; let porta = 1143;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dir') pastas.push(args[++i]);
    else if (args[i] === '--porta') porta = Number(args[++i]);
  }
  const mensagens = lerPastasEml(pastas);
  const s = await iniciarServidor({ mensagens, porta });
  console.log(`IMAP de teste em 127.0.0.1:${s.porta} · utilizador aluno · palavra-passe segredo · ${mensagens.length} e-mails em "Alertas Imóveis". Ctrl+C para parar.`);
}
```

- [ ] **Passo 3: Teste que falha** — `testes/ler-alertas.test.mjs`

```js
import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { lerAlertas, avancar, testar, extrairLigacoes, ErroLeitura } from '../scripts/ler-alertas.mjs';
import { iniciarServidor, utf7Imap } from './ferramentas/servidor-imap.mjs';
import { montarEmail } from './ferramentas/email.mjs';

const email = (n, html = `<p>T2 em Lumiar</p><a href="https://www.idealista.pt/imovel/${n}/?utm_source=x&amp;a=1">ver</a><img src="https://img.exemplo.pt/${n}.jpg"><img src="http://inseguro.exemplo.pt/x.jpg">`) =>
  montarEmail({ de: 'Idealista <alertas@idealista.pt>', assunto: `Novos imóveis ${n}`, html, id: `m${n}` });

let servidor;
afterEach(async () => { await servidor?.fechar(); servidor = null; });

async function cfgCom(mensagens, extra = {}) {
  servidor = await iniciarServidor({ mensagens, inbox: [email(99)], ...extra });
  return { IMAP_HOST: '127.0.0.1', IMAP_PORT: servidor.porta, IMAP_SECURE: false, IMAP_USER: 'aluno', IMAP_PASS: 'segredo', IMAP_PASTA: 'Alertas Imóveis', DADOS_DIR: mkdtempSync(join(tmpdir(), 'cia-dados-')), caminho: '/teste/config.env' };
}

describe('utf7Imap', () => {
  it('codifica o nome da etiqueta', () => expect(utf7Imap('Alertas Imóveis')).toBe('Alertas Im&APM-veis'));
});

describe('extrairLigacoes', () => {
  it('tira href e src, descodifica &amp; e guarda só https', () => {
    expect(extrairLigacoes('<a href="https://a.pt/x?b=1&amp;c=2">x</a><img src=\'https://i.pt/1.jpg\'><a href="http://n.pt">n</a>')).toEqual({ links: ['https://a.pt/x?b=1&c=2'], imagens: ['https://i.pt/1.jpg'] });
  });
});

describe('lerAlertas', () => {
  it('lê só a etiqueta, com texto, links e imagens', async () => {
    const cfg = await cfgCom([email(1), email(2)]);
    const r = await lerAlertas(cfg);
    expect(r.uidvalidity).toBe('1');
    expect(r.reiniciado).toBe(false);
    expect(r.dados_dir).toBe(cfg.DADOS_DIR);
    expect(r.emails.map((e) => e.uid)).toEqual([1, 2]);
    expect(r.emails[0].assunto).toBe('Novos imóveis 1');
    expect(r.emails[0].texto).toContain('T2 em Lumiar');
    expect(r.emails[0].links).toEqual(['https://www.idealista.pt/imovel/1/?utm_source=x&a=1']);
    expect(r.emails[0].imagens).toEqual(['https://img.exemplo.pt/1.jpg']);
  });

  it('respeita o UID guardado e não reprocessa depois de avançar', async () => {
    const cfg = await cfgCom([email(1), email(2)]);
    const r1 = await lerAlertas(cfg);
    avancar(cfg, { uid: 2, uidvalidity: r1.uidvalidity, ignorados: [2] });
    const estado = JSON.parse(readFileSync(join(cfg.DADOS_DIR, 'estado.json'), 'utf8'));
    expect(estado).toMatchObject({ uidvalidity: '1', ultimo_uid: 2, ignorados: [2], ultimo_resumo: null });
    expect(existsSync(join(cfg.DADOS_DIR, 'estado.json.tmp'))).toBe(false);
    expect((await lerAlertas(cfg)).emails).toEqual([]);
  });

  it('com UID guardado acima do máximo não devolve nada (pegadinha do fetch N:*)', async () => {
    const cfg = await cfgCom([email(1), email(2)]);
    avancar(cfg, { uid: 5, uidvalidity: '1' });
    expect((await lerAlertas(cfg)).emails).toEqual([]);
  });

  it('lê só os novos quando chegam mais e-mails', async () => {
    let cfg = await cfgCom([email(1)]);
    avancar(cfg, { uid: 1, uidvalidity: '1' });
    const dados = cfg.DADOS_DIR;
    await servidor.fechar();
    cfg = { ...(await cfgCom([email(1), email(2), email(3)])), DADOS_DIR: dados };
    expect((await lerAlertas(cfg)).emails.map((e) => e.uid)).toEqual([2, 3]);
  });

  it('uidvalidity diferente reinicia a leitura', async () => {
    const cfg = await cfgCom([email(1), email(2)]);
    avancar(cfg, { uid: 2, uidvalidity: '999' });
    const r = await lerAlertas(cfg);
    expect(r.reiniciado).toBe(true);
    expect(r.emails.map((e) => e.uid)).toEqual([1, 2]);
  });

  it('palavra-passe errada dá erro de autenticação (código 3)', async () => {
    const cfg = await cfgCom([email(1)]);
    await expect(lerAlertas({ ...cfg, IMAP_PASS: 'errada' })).rejects.toMatchObject({ passo: 'autenticar', codigo: 3 });
  });

  it('etiqueta inexistente dá código 4', async () => {
    const cfg = await cfgCom([], { pasta: null });
    await expect(lerAlertas(cfg)).rejects.toMatchObject({ passo: 'pasta', codigo: 4 });
  });

  it('sem utilizador dá código 2', async () => {
    await expect(lerAlertas({ IMAP_USER: null, IMAP_PASS: null, caminho: '/x', DADOS_DIR: tmpdir() })).rejects.toBeInstanceOf(ErroLeitura);
  });

  it('--testar devolve a contagem', async () => {
    const cfg = await cfgCom([email(1), email(2)]);
    expect(await testar(cfg)).toMatchObject({ ok: true, pasta: 'Alertas Imóveis', mensagens: 2 });
  });
});

describe('avancar', () => {
  it('recusa recuar o UID na mesma uidvalidity', () => {
    const DADOS_DIR = mkdtempSync(join(tmpdir(), 'cia-dados-'));
    avancar({ DADOS_DIR }, { uid: 5, uidvalidity: '1' });
    expect(() => avancar({ DADOS_DIR }, { uid: 3, uidvalidity: '1' })).toThrow(/menor/);
  });
  it('--com-resumo grava a hora', () => {
    const DADOS_DIR = mkdtempSync(join(tmpdir(), 'cia-dados-'));
    const e = avancar({ DADOS_DIR }, { uid: 1, uidvalidity: '1', comResumo: true, agora: new Date('2026-12-09T09:00:00Z') });
    expect(e.ultimo_resumo).toBe('2026-12-09T09:00:00.000Z');
  });
});

describe('CLI', () => {
  it('sem configuração sai com código 2 e JSON de erro', () => {
    const env = { PATH: process.env.PATH, CORRETOR_IA_CONFIG: join(tmpdir(), 'nao-existe-cia.env') };
    try { execFileSync(process.execPath, ['scripts/ler-alertas.mjs'], { env, encoding: 'utf8' }); throw new Error('devia falhar'); }
    catch (e) {
      expect(e.status).toBe(2);
      expect(JSON.parse(e.stdout)).toMatchObject({ passo: 'config' });
    }
  });
  it('opção desconhecida sai com código 1', () => {
    try { execFileSync(process.execPath, ['scripts/ler-alertas.mjs', '--dry-run'], { encoding: 'utf8' }); throw new Error('devia falhar'); }
    catch (e) { expect(e.status).toBe(1); }
  });
});
```

- [ ] **Passo 4: Correr e ver falhar**

Run: `npx vitest run testes/ler-alertas.test.mjs`
Expected: FAIL, `Cannot find module '../scripts/ler-alertas.mjs'` (o teste de `utf7Imap` já passa).

- [ ] **Passo 5: Implementar** — `scripts/ler-alertas.mjs`

```js
#!/usr/bin/env node
// Lê os e-mails novos da etiqueta de alertas e guarda o último UID processado.
// Uso: node scripts/ler-alertas.mjs                      → JSON com os e-mails novos
//      node scripts/ler-alertas.mjs --testar             → testa a ligação e a etiqueta
//      node scripts/ler-alertas.mjs --avancar <uid> --uidvalidity <v> [--ignorados 3,5] [--com-resumo]
// Saída de erro: JSON {erro, passo}; códigos 1 outro · 2 sem config · 3 autenticação · 4 etiqueta inexistente.
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { carregarConfig } from './lib/config.mjs';

export class ErroLeitura extends Error {
  constructor(passo, mensagem, codigo = 1) { super(mensagem); this.passo = passo; this.codigo = codigo; }
}

export function lerEstado(dadosDir) {
  const base = { uidvalidity: null, ultimo_uid: 0, ignorados: [], ultimo_resumo: null };
  const f = join(dadosDir, 'estado.json');
  return existsSync(f) ? { ...base, ...JSON.parse(readFileSync(f, 'utf8')) } : base;
}

function gravarEstado(dadosDir, estado) {
  mkdirSync(dadosDir, { recursive: true });
  const f = join(dadosDir, 'estado.json');
  writeFileSync(`${f}.tmp`, `${JSON.stringify(estado, null, 2)}\n`);
  renameSync(`${f}.tmp`, f);
}

const soHttps = (u) => /^https:\/\//i.test(u);
const descodificar = (u) => u.replace(/&amp;/gi, '&').trim();

export function extrairLigacoes(html) {
  const links = new Set();
  const imagens = new Set();
  for (const m of String(html ?? '').matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi)) links.add(descodificar(m[1]));
  for (const m of String(html ?? '').matchAll(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) imagens.add(descodificar(m[1]));
  return { links: [...links].filter(soHttps), imagens: [...imagens].filter(soHttps) };
}

function exigirCredenciais(cfg) {
  if (!cfg.IMAP_USER || !cfg.IMAP_PASS) throw new ErroLeitura('config', `Falta IMAP_USER ou IMAP_PASS em ${cfg.caminho}`, 2);
}

function classificar(e) {
  if (e?.authenticationFailed) return new ErroLeitura('autenticar', 'O Gmail recusou o e-mail ou a palavra-passe de aplicação', 3);
  return new ErroLeitura('ligar', e?.message || String(e), 1);
}

async function abrir(cfg, fazer) {
  exigirCredenciais(cfg);
  const c = new ImapFlow({ host: cfg.IMAP_HOST, port: cfg.IMAP_PORT, secure: cfg.IMAP_SECURE, auth: { user: cfg.IMAP_USER, pass: cfg.IMAP_PASS }, logger: false });
  try { await c.connect(); } catch (e) { throw classificar(e); }
  let lock;
  try { lock = await c.getMailboxLock(cfg.IMAP_PASTA); }
  catch { await c.logout().catch(() => {}); throw new ErroLeitura('pasta', `A etiqueta "${cfg.IMAP_PASTA}" não existe nesta caixa`, 4); }
  try { return await fazer(c); }
  finally { lock.release(); await c.logout().catch(() => {}); }
}

export async function lerAlertas(cfg) {
  exigirCredenciais(cfg);
  const estado = lerEstado(cfg.DADOS_DIR);
  return abrir(cfg, async (c) => {
    const uidvalidity = String(c.mailbox.uidValidity);
    const reiniciado = estado.uidvalidity !== null && estado.uidvalidity !== uidvalidity;
    const desde = reiniciado ? 0 : Number(estado.ultimo_uid || 0);
    const emails = [];
    if (c.mailbox.exists > 0) {
      for await (const msg of c.fetch(`${desde + 1}:*`, { uid: true, source: true }, { uid: true })) {
        if (msg.uid <= desde) continue; // N:* devolve sempre a última mensagem, mesmo com UID menor
        const p = await simpleParser(msg.source);
        const ligacoes = extrairLigacoes(p.html || '');
        const doTexto = p.html ? [] : [...(p.text || '').matchAll(/https:\/\/[^\s<>"')\]]+/g)].map((m) => m[0]);
        emails.push({
          uid: msg.uid,
          data: p.date ? p.date.toISOString() : null,
          de: p.from?.text ?? null,
          assunto: p.subject ?? null,
          texto: (p.text || '').trim(),
          links: [...new Set([...ligacoes.links, ...doTexto])],
          imagens: ligacoes.imagens,
        });
      }
    }
    emails.sort((a, b) => a.uid - b.uid);
    return { uidvalidity, reiniciado, desde_uid: desde, dados_dir: cfg.DADOS_DIR, ultimo_resumo: estado.ultimo_resumo, emails };
  });
}

export async function testar(cfg) {
  return abrir(cfg, async (c) => ({ ok: true, pasta: cfg.IMAP_PASTA, mensagens: c.mailbox.exists, dados_dir: cfg.DADOS_DIR }));
}

export function avancar(cfg, { uid, uidvalidity, ignorados = [], comResumo = false, agora = new Date() }) {
  const estado = lerEstado(cfg.DADOS_DIR);
  const mesma = estado.uidvalidity === uidvalidity;
  if (mesma && uid < estado.ultimo_uid) throw new ErroLeitura('avancar', `O UID ${uid} é menor que o guardado (${estado.ultimo_uid})`, 1);
  const novo = {
    ...estado,
    uidvalidity,
    ultimo_uid: uid,
    ignorados: [...new Set([...(mesma ? estado.ignorados : []), ...ignorados])].sort((a, b) => a - b),
  };
  if (comResumo) novo.ultimo_resumo = agora.toISOString();
  gravarEstado(cfg.DADOS_DIR, novo);
  return novo;
}

function argumentos(argv) {
  const a = { modo: 'ler', ignorados: [], comResumo: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--testar') a.modo = 'testar';
    else if (k === '--avancar') { a.modo = 'avancar'; a.uid = Number(argv[++i]); }
    else if (k === '--uidvalidity') a.uidvalidity = argv[++i];
    else if (k === '--ignorados') a.ignorados = String(argv[++i] ?? '').split(',').filter(Boolean).map(Number);
    else if (k === '--com-resumo') a.comResumo = true;
    else throw new ErroLeitura('argumentos', `Opção desconhecida: ${k}`, 1);
  }
  if (a.modo === 'avancar' && (!Number.isInteger(a.uid) || a.uid < 0 || !a.uidvalidity)) throw new ErroLeitura('argumentos', 'Use --avancar <uid> --uidvalidity <valor>', 1);
  if (a.ignorados.some((n) => !Number.isInteger(n))) throw new ErroLeitura('argumentos', '--ignorados leva números separados por vírgula', 1);
  return a;
}

async function principal() {
  try {
    const a = argumentos(process.argv.slice(2));
    const cfg = carregarConfig();
    const r = a.modo === 'testar' ? await testar(cfg) : a.modo === 'avancar' ? avancar(cfg, a) : await lerAlertas(cfg);
    process.stdout.write(`${JSON.stringify(r, null, 2)}\n`);
  } catch (e) {
    const erro = e instanceof ErroLeitura ? e : new ErroLeitura('desconhecido', e?.message || String(e), 1);
    process.stdout.write(`${JSON.stringify({ erro: erro.message, passo: erro.passo })}\n`);
    process.exitCode = erro.codigo;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal();
```

- [ ] **Passo 6: Correr e ver passar**

Run: `npx vitest run testes/ler-alertas.test.mjs`
Expected: PASS (todos). Se o teste "palavra-passe errada" falhar porque `authenticationFailed` não vem marcado pelo hoodiecrow, imprimir `Object.keys(e)` e `e.responseText` do erro real e ajustar `classificar` à propriedade que aparecer. Não relaxar o teste.

- [ ] **Passo 7: Commit**

```bash
git add scripts/ler-alertas.mjs testes/ferramentas/email.mjs testes/ferramentas/servidor-imap.mjs testes/ler-alertas.test.mjs
git commit -m "feat: ler-alertas lê a etiqueta por IMAP e guarda o UID

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 5: `exportar-excel.mjs`

**Files:**
- Create: `scripts/exportar-excel.mjs`
- Test: `testes/exportar-excel.test.mjs`

- [ ] **Passo 1: Teste que falha** — `testes/exportar-excel.test.mjs`

```js
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { exportarExcel, tipoImagem, COLUNAS } from '../scripts/exportar-excel.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
let srv; let base;
beforeAll(async () => {
  srv = http.createServer((req, res) => {
    if (req.url === '/foto.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(PNG); }
    else if (req.url === '/texto') { res.writeHead(200); res.end('não sou imagem'); }
    else { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
});
afterAll(() => srv.close());

const linha = (extra) => ({ comprador: 'Ana', referencia: 'LUM-101', portal: 'Idealista', tipologia: 'T2', preco: 395000, area_m2: 85, concelho: 'Lisboa', zona: 'Lumiar', ano: 2015, garagem: true, consultor: 'Rui Fictício', imobiliaria: 'Casas Demo Lisboa', telefone: '+351 900 000 001', email: 'rui@exemplo.pt', estado_contacto: 'Por contactar', link: 'https://www.idealista.pt/imovel/1/', ...extra });

describe('tipoImagem', () => {
  it('reconhece pelos bytes', () => {
    expect(tipoImagem(PNG)).toBe('png');
    expect(tipoImagem(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(tipoImagem(Buffer.from('GIF89a'))).toBe('gif');
    expect(tipoImagem(Buffer.from('<html>'))).toBeNull();
  });
});

describe('exportarExcel', () => {
  it('gera a folha Imóveis com a foto na célula e conta as fotos em falta', async () => {
    const saida = join(mkdtempSync(join(tmpdir(), 'cia-xlsx-')), 'ana.xlsx');
    const r = await exportarExcel([
      linha({ foto_url: `${base}/foto.png` }),
      linha({ foto_url: `${base}/texto`, garagem: null, referencia: null }),
      linha({ foto_url: `${base}/nao-existe`, garagem: false }),
      linha({ foto_url: null }),
    ], saida);
    expect(r).toEqual({ ficheiro: saida, linhas: 4, semFoto: 3 });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(saida);
    const ws = wb.getWorksheet('Imóveis');
    expect(ws.getRow(1).values.slice(1)).toEqual(COLUNAS);
    expect(ws.getImages()).toHaveLength(1);
    expect(ws.getImages()[0].range.tl.nativeRow).toBe(1);
    expect(ws.getRow(2).getCell(11).value).toBe('Sim');
    expect(ws.getRow(3).getCell(11).value).toBe('A confirmar');
    expect(ws.getRow(4).getCell(11).value).toBe('Não');
    expect(ws.getRow(2).getCell(14).value).toBe('+351 900 000 001');
    expect(ws.getRow(2).getCell(17).value).toMatchObject({ hyperlink: 'https://www.idealista.pt/imovel/1/' });
  });
});
```

- [ ] **Passo 2: Correr e ver falhar**

Run: `npx vitest run testes/exportar-excel.test.mjs`
Expected: FAIL, módulo inexistente.

- [ ] **Passo 3: Implementar** — `scripts/exportar-excel.mjs`

```js
#!/usr/bin/env node
// Gera um .xlsx com a foto de cada imóvel na 1.ª coluna.
// Uso: node scripts/exportar-excel.mjs --entrada <linhas.json> --saida <ficheiro.xlsx>
// Cada linha: comprador, referencia, portal, tipologia, preco, area_m2, concelho, zona, ano, garagem (true/false/null),
//             consultor, imobiliaria, telefone, email, estado_contacto, foto_url, link
import ExcelJS from 'exceljs';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Tempo máximo para descarregar cada foto; override com CORRETOR_IA_FOTO_TIMEOUT_MS. Valor inválido, zero ou negativo cai no padrão.
const FOTO_TIMEOUT_MS = (() => {
  const v = Number(process.env.CORRETOR_IA_FOTO_TIMEOUT_MS);
  return Number.isFinite(v) && v > 0 ? v : 15000;
})();

export const COLUNAS = ['Foto', 'Comprador', 'Referência', 'Portal', 'Tipologia', 'Preço (€)', 'Área (m²)', 'Concelho', 'Zona', 'Ano', 'Garagem', 'Consultor', 'Imobiliária', 'Telefone', 'E-mail', 'Estado do contacto', 'Link do anúncio'];

export function tipoImagem(b) {
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 4 && b.toString('ascii', 0, 4) === 'GIF8') return 'gif';
  return null;
}

const textoGaragem = (g) => (g === true ? 'Sim' : g === false ? 'Não' : 'A confirmar');

async function descarregar(url, timeoutMs) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) return null;
    const buffer = Buffer.from(await r.arrayBuffer());
    const extension = tipoImagem(buffer);
    return extension ? { buffer, extension } : null;
  } catch { return null; }
}

export async function exportarExcel(linhas, saida, { timeoutMs = FOTO_TIMEOUT_MS } = {}) {
  const t0 = Date.now();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Imóveis', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.addRow(COLUNAS).font = { bold: true };
  ws.getColumn(1).width = 16;
  let semFoto = 0;
  for (const [i, l] of linhas.entries()) {
    const row = ws.addRow(['', l.comprador ?? '', l.referencia ?? '', l.portal ?? '', l.tipologia ?? '', l.preco ?? null, l.area_m2 ?? null, l.concelho ?? '', l.zona ?? '', l.ano ?? null, textoGaragem(l.garagem ?? null), l.consultor ?? '', l.imobiliaria ?? '', l.telefone ?? '', l.email ?? '', l.estado_contacto ?? '', l.link ?? '']);
    row.height = 62;
    if (l.link) row.getCell(17).value = { text: l.link, hyperlink: l.link };
    const foto = await descarregar(l.foto_url, timeoutMs);
    if (foto) ws.addImage(wb.addImage(foto), { tl: { col: 0, row: i + 1 }, ext: { width: 110, height: 78 } });
    else semFoto++;
  }
  await wb.xlsx.writeFile(saida);
  process.stderr.write(`[exportar-excel] ${linhas.length} linhas em ${Date.now() - t0} ms (teto por foto ${timeoutMs} ms)\n`);
  return { ficheiro: saida, linhas: linhas.length, semFoto };
}

async function principal() {
  try {
    const a = process.argv.slice(2);
    const entrada = a[a.indexOf('--entrada') + 1];
    const saida = a[a.indexOf('--saida') + 1];
    if (!a.includes('--entrada') || !a.includes('--saida') || !entrada || !saida) throw new Error('Use --entrada <linhas.json> --saida <ficheiro.xlsx>');
    const linhas = JSON.parse(readFileSync(entrada, 'utf8'));
    if (!Array.isArray(linhas)) throw new Error('O ficheiro de entrada tem de ser uma lista de linhas');
    process.stdout.write(`${JSON.stringify(await exportarExcel(linhas, saida))}\n`);
  } catch (e) {
    process.stdout.write(`${JSON.stringify({ erro: e.message })}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal();
```

- [ ] **Passo 4: Correr e ver passar**

Run: `npx vitest run testes/exportar-excel.test.mjs`
Expected: PASS. A linha `[exportar-excel] 4 linhas em … ms` aparece no stderr.

- [ ] **Passo 5: Abrir no Excel real** (critério da spec): gerar `node scripts/exportar-excel.mjs --entrada <json com 1 foto https real de exemplo> --saida /tmp/x.xlsx` e abrir no Excel ou no Numbers; a foto tem de estar dentro da célula A2. Anotar o resultado no commit.

- [ ] **Passo 6: Commit**

```bash
git add scripts/exportar-excel.mjs testes/exportar-excel.test.mjs
git commit -m "feat: exportar-excel com a foto na célula

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 6: `validar-dados.mjs` (D1)

**Files:**
- Create: `scripts/validar-dados.mjs`
- Test: `testes/validar-dados.test.mjs`

- [ ] **Passo 1: Teste que falha** — `testes/validar-dados.test.mjs`

```js
import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validarDados } from '../scripts/validar-dados.mjs';

const T = '2026-12-09T09:00:00.000Z';
function pastaCom(mudar = {}) {
  const d = mkdtempSync(join(tmpdir(), 'cia-val-'));
  const base = {
    'compradores.json': [{ id: 'c1', nome: 'Ana', contacto: null, criado_em: T }],
    'pesquisas.json': [{ id: 'p1', comprador_id: 'c1', tipologia: 'T2', preco_max: 400000, zonas: ['Lisboa/Lumiar'], garagem_obrigatoria: true, menos_de_anos: null, novos_desde: null }],
    'imoveis.json': [{ id: 'i1', referencia: 'LUM-101', imobiliaria: 'Casas Demo Lisboa', tipologia: 'T2', preco: 395000, area_m2: 85, concelho: 'Lisboa', zona: 'Lumiar', ano_construcao: 2015, construcao_nova: null, garagem: true, consultor_nome: 'Rui', telefone: '+351 900 000 001', email: 'rui@exemplo.pt', foto_url: null, primeira_vez: T, ultima_vez: T }],
    'anuncios.json': [{ id: 'a1', imovel_id: 'i1', portal: 'Idealista', preco: 395000, chave_portal: 'idealista.pt/imovel/1', url: 'https://www.idealista.pt/imovel/1/', primeira_vez: T, ultima_vez: T }],
    'contactos.json': [],
    'ultimo-resumo.json': { criado_em: T, itens: [{ n: 1, comprador_id: 'c1', imovel_id: 'i1', resultado: 'entra', em_falta: [], canal: 'whatsapp', texto: 'Olá, Rui.' }] },
    'estado.json': { uidvalidity: '1', ultimo_uid: 5, ignorados: [5], ultimo_resumo: T },
    ...mudar,
  };
  for (const [f, v] of Object.entries(base)) if (v !== undefined) writeFileSync(join(d, f), JSON.stringify(v));
  return d;
}

describe('validarDados', () => {
  it('aceita dados corretos', () => expect(validarDados(pastaCom())).toEqual({ ok: true, erros: [] }));
  it('aceita pasta vazia (antes da 1.ª rodada)', () => expect(validarDados(mkdtempSync(join(tmpdir(), 'cia-val-'))).ok).toBe(true));
  it('exige campos explícitos: ausente não é null', () => {
    const r = validarDados(pastaCom({ 'imoveis.json': [{ id: 'i1', tipologia: 'T2', preco: 1, concelho: 'Lisboa', zona: 'Lumiar', primeira_vez: T, ultima_vez: T }] }));
    expect(r.ok).toBe(false);
    expect(r.erros.join('\n')).toMatch(/imoveis\.json\[0\]\.garagem/);
  });
  it('recusa tipologia, portal e canal fora da lista', () => {
    const r = validarDados(pastaCom({
      'pesquisas.json': [{ id: 'p1', comprador_id: 'c1', tipologia: 'T7', preco_max: 1, zonas: ['Lisboa/Lumiar'], garagem_obrigatoria: false, menos_de_anos: null, novos_desde: null }],
      'contactos.json': [{ id: 'k1', comprador_id: 'c1', imovel_id: 'i1', canal: 'sms', texto: 'x', criado_em: T }],
    }));
    expect(r.erros.join('\n')).toMatch(/pesquisas\.json\[0\]\.tipologia/);
    expect(r.erros.join('\n')).toMatch(/contactos\.json\[0\]\.canal/);
  });
  it('recusa referência a id inexistente', () => {
    const r = validarDados(pastaCom({ 'anuncios.json': [{ id: 'a1', imovel_id: 'x', portal: 'Idealista', preco: 1, chave_portal: 'idealista.pt/imovel/1', url: 'https://www.idealista.pt/imovel/1/', primeira_vez: T, ultima_vez: T }] }));
    expect(r.erros.join('\n')).toMatch(/imovel_id/);
  });
  it('recusa chave_portal diferente da URL normalizada e duplicados', () => {
    const a = { id: 'a1', imovel_id: 'i1', portal: 'Idealista', preco: 1, chave_portal: 'errada', url: 'https://www.idealista.pt/imovel/1/', primeira_vez: T, ultima_vez: T };
    const r = validarDados(pastaCom({ 'anuncios.json': [a, { ...a, id: 'a1', chave_portal: 'idealista.pt/imovel/1' }] }));
    expect(r.erros.join('\n')).toMatch(/chave_portal/);
    expect(r.erros.join('\n')).toMatch(/id repetido/);
  });
  it('recusa dois imóveis com a mesma chave de dedup', () => {
    const i = { id: 'i1', referencia: 'X', imobiliaria: 'Y', tipologia: 'T2', preco: 1, area_m2: null, concelho: 'Lisboa', zona: 'Lumiar', ano_construcao: null, construcao_nova: null, garagem: null, consultor_nome: null, telefone: null, email: null, foto_url: null, primeira_vez: T, ultima_vez: T };
    const r = validarDados(pastaCom({ 'imoveis.json': [i, { ...i, id: 'i2', zona: 'LUMIAR' }], 'anuncios.json': [], 'ultimo-resumo.json': undefined }));
    expect(r.erros.join('\n')).toMatch(/mesmo imóvel/);
  });
  it('recusa resumo com numeração errada ou a_confirmar sem em_falta', () => {
    const r = validarDados(pastaCom({ 'ultimo-resumo.json': { criado_em: T, itens: [{ n: 2, comprador_id: 'c1', imovel_id: 'i1', resultado: 'a_confirmar', em_falta: [], canal: null, texto: 'x' }] } }));
    expect(r.erros.join('\n')).toMatch(/\.n/);
    expect(r.erros.join('\n')).toMatch(/em_falta/);
  });
});
```

- [ ] **Passo 2: Correr e ver falhar**

Run: `npx vitest run testes/validar-dados.test.mjs`
Expected: FAIL, módulo inexistente.

- [ ] **Passo 3: Implementar** — `scripts/validar-dados.mjs`

```js
#!/usr/bin/env node
// Valida os ficheiros de dados/ contra o schema (nomes de campo da Mesa). Correr antes de avançar o UID.
// Uso: node scripts/validar-dados.mjs [--dados <pasta>]   → {ok, erros[]}; código 0 se ok, 1 se não.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { carregarConfig } from './lib/config.mjs';
import { chaveDedup, normalizarChave } from './lib/chaves.mjs';

const TIPOLOGIAS = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5+'];
const PORTAIS = ['Idealista', 'Imovirtual', 'Casa Sapo', 'Supercasa', 'CasaYes', 'Outro'];
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

const texto = (v) => typeof v === 'string' && v.trim().length > 0;
const numero = (v) => typeof v === 'number' && Number.isFinite(v);
const positivo = (v) => numero(v) && v > 0;
const inteiro = (v) => Number.isInteger(v);
const booleano = (v) => typeof v === 'boolean';
const iso = (v) => typeof v === 'string' && ISO.test(v) && !Number.isNaN(Date.parse(v));
const nuloOu = (f) => (v) => v === null || f(v);
const umDe = (lista) => (v) => lista.includes(v);

export function validarDados(dir, { anoAtual = new Date().getFullYear() } = {}) {
  const erros = [];
  const ler = (f, lista = true) => {
    const p = join(dir, f);
    if (!existsSync(p)) return lista ? [] : null;
    try {
      const v = JSON.parse(readFileSync(p, 'utf8'));
      if (lista && !Array.isArray(v)) { erros.push(`${f}: tem de ser uma lista`); return []; }
      return v;
    } catch (e) { erros.push(`${f}: JSON inválido (${e.message})`); return lista ? [] : null; }
  };
  const verificar = (f, lista, regras) => {
    const ids = new Set();
    lista.forEach((r, i) => {
      if (ids.has(r.id)) erros.push(`${f}[${i}].id repetido: ${r.id}`);
      ids.add(r.id);
      for (const [campo, ok] of Object.entries(regras)) {
        if (!(campo in r)) erros.push(`${f}[${i}].${campo}: em falta (use null quando não se sabe)`);
        else if (!ok(r[campo])) erros.push(`${f}[${i}].${campo}: valor inválido ${JSON.stringify(r[campo])}`);
      }
    });
    return ids;
  };

  const compradores = ler('compradores.json');
  const pesquisas = ler('pesquisas.json');
  const imoveis = ler('imoveis.json');
  const anuncios = ler('anuncios.json');
  const contactos = ler('contactos.json');
  const resumo = ler('ultimo-resumo.json', false);
  const estado = ler('estado.json', false);

  const idsC = verificar('compradores.json', compradores, { id: texto, nome: texto, contacto: nuloOu(texto), criado_em: iso });
  verificar('pesquisas.json', pesquisas, {
    id: texto, comprador_id: umDe([...idsC]), tipologia: umDe(TIPOLOGIAS), preco_max: positivo,
    zonas: (v) => Array.isArray(v) && v.length > 0 && v.every((z) => /^[^/]+\/[^/]+$/.test(z)),
    garagem_obrigatoria: booleano, menos_de_anos: nuloOu((v) => inteiro(v) && v > 0), novos_desde: nuloOu(iso),
  });
  const idsI = verificar('imoveis.json', imoveis, {
    id: texto, referencia: nuloOu(texto), imobiliaria: nuloOu(texto), tipologia: umDe(TIPOLOGIAS), preco: positivo,
    area_m2: nuloOu(positivo), concelho: texto, zona: texto,
    ano_construcao: nuloOu((v) => inteiro(v) && v >= 1800 && v <= anoAtual + 5), construcao_nova: nuloOu(booleano),
    garagem: nuloOu(booleano), consultor_nome: nuloOu(texto), telefone: nuloOu(texto), email: nuloOu(texto),
    foto_url: nuloOu((v) => /^https:\/\//.test(v)), primeira_vez: iso, ultima_vez: iso,
  });
  verificar('anuncios.json', anuncios, {
    id: texto, imovel_id: umDe([...idsI]), portal: umDe(PORTAIS), preco: nuloOu(positivo),
    chave_portal: texto, url: (v) => typeof v === 'string' && /^https:\/\//.test(v), primeira_vez: iso, ultima_vez: iso,
  });
  verificar('contactos.json', contactos, {
    id: texto, comprador_id: umDe([...idsC]), imovel_id: umDe([...idsI]), canal: umDe(['whatsapp', 'email']), texto, criado_em: iso,
  });

  const chaves = new Map();
  imoveis.forEach((im, i) => {
    const k = chaveDedup(im);
    if (k && chaves.has(k)) erros.push(`imoveis.json[${i}]: é o mesmo imóvel que ${chaves.get(k)} (referência, imobiliária, tipologia, concelho e zona iguais)`);
    else if (k) chaves.set(k, im.id);
  });
  const portais = new Set();
  anuncios.forEach((a, i) => {
    if (typeof a.url === 'string' && a.chave_portal !== normalizarChave(a.url)) erros.push(`anuncios.json[${i}].chave_portal: devia ser ${normalizarChave(a.url)}`);
    if (portais.has(a.chave_portal)) erros.push(`anuncios.json[${i}].chave_portal repetida: ${a.chave_portal}`);
    portais.add(a.chave_portal);
  });

  if (resumo !== null) {
    if (!iso(resumo?.criado_em) || !Array.isArray(resumo?.itens)) erros.push('ultimo-resumo.json: precisa de criado_em e itens[]');
    else resumo.itens.forEach((it, i) => {
      const p = `ultimo-resumo.json.itens[${i}]`;
      if (it.n !== i + 1) erros.push(`${p}.n: devia ser ${i + 1}`);
      if (!idsC.has(it.comprador_id)) erros.push(`${p}.comprador_id: não existe`);
      if (!idsI.has(it.imovel_id)) erros.push(`${p}.imovel_id: não existe`);
      if (!['entra', 'a_confirmar'].includes(it.resultado)) erros.push(`${p}.resultado: inválido`);
      if (!Array.isArray(it.em_falta) || it.em_falta.some((x) => !['ano', 'garagem'].includes(x)) || (it.resultado === 'a_confirmar') !== (it.em_falta?.length > 0)) erros.push(`${p}.em_falta: tem de listar ano/garagem só quando o resultado é a_confirmar`);
      if (![null, 'whatsapp', 'email'].includes(it.canal)) erros.push(`${p}.canal: inválido`);
      if (!texto(it.texto)) erros.push(`${p}.texto: vazio`);
    });
  }
  if (estado !== null) {
    if (!nuloOu(texto)(estado.uidvalidity) || !(inteiro(estado.ultimo_uid) && estado.ultimo_uid >= 0) || !Array.isArray(estado.ignorados) || !estado.ignorados.every(inteiro) || !nuloOu(iso)(estado.ultimo_resumo)) erros.push('estado.json: formato inválido');
  }
  return { ok: erros.length === 0, erros };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const i = a.indexOf('--dados');
  const r = validarDados(i >= 0 ? a[i + 1] : carregarConfig().DADOS_DIR);
  process.stdout.write(`${JSON.stringify(r, null, 2)}\n`);
  process.exitCode = r.ok ? 0 : 1;
}
```

- [ ] **Passo 4: Correr e ver passar**

Run: `npx vitest run testes/validar-dados.test.mjs`
Expected: PASS.

- [ ] **Passo 5: Commit**

```bash
git add scripts/validar-dados.mjs testes/validar-dados.test.mjs
git commit -m "feat: validar-dados confere o schema antes de avançar o UID

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 7: Fixture, e-mails sintéticos, gabarito, simulador e avaliador

**Files:**
- Create: `testes/fixture.json`, `testes/config-teste.env.exemplo`, `testes/ferramentas/gerar-emails.mjs`, `testes/ferramentas/gerar-gabarito.mjs`, `testes/ferramentas/semear.mjs`, `testes/ferramentas/simular.mjs`, `testes/ferramentas/avaliar.mjs`, `testes/gabarito.json` (gerado)
- Test: `testes/avaliar.test.mjs`

- [ ] **Passo 1: Fixture** — `testes/fixture.json`

Os valores são os que o e-mail mostra. `construcao_nova` só é `true` quando o e-mail diz "Construção nova"; nos outros casos fica `null`. Os anos ficam longe do limite para o gabarito não mudar em 2027. `zona_no_email` testa a grafia sem acentos.

```json
{
  "ano": 2026,
  "compradores": [
    { "id": "c-ana", "nome": "Ana", "contacto": null },
    { "id": "c-bruno", "nome": "Bruno", "contacto": null },
    { "id": "c-carla", "nome": "Carla", "contacto": null },
    { "id": "c-duarte", "nome": "Duarte", "contacto": null },
    { "id": "c-eva", "nome": "Eva", "contacto": null }
  ],
  "pesquisas": [
    { "id": "p-ana", "comprador_id": "c-ana", "tipologia": "T2", "preco_max": 400000, "zonas": ["Lisboa/Lumiar", "Lisboa/Telheiras"], "garagem_obrigatoria": true, "menos_de_anos": null },
    { "id": "p-bruno", "comprador_id": "c-bruno", "tipologia": "T3", "preco_max": 550000, "zonas": ["Lisboa/Carnide"], "garagem_obrigatoria": false, "menos_de_anos": 5 },
    { "id": "p-carla", "comprador_id": "c-carla", "tipologia": "T1", "preco_max": 250000, "zonas": ["Odivelas/Odivelas", "Odivelas/Póvoa de Santo Adrião"], "garagem_obrigatoria": false, "menos_de_anos": null },
    { "id": "p-duarte", "comprador_id": "c-duarte", "tipologia": "T2", "preco_max": 350000, "zonas": ["Loures/Moscavide", "Lisboa/Lumiar"], "garagem_obrigatoria": true, "menos_de_anos": 5 },
    { "id": "p-eva", "comprador_id": "c-eva", "tipologia": "T4", "preco_max": 900000, "zonas": ["Lisboa/Santa Clara"], "garagem_obrigatoria": false, "menos_de_anos": null }
  ],
  "anuncios": [
    { "id": "A01", "rodada": 1, "portal": "Idealista", "url": "https://www.idealista.pt/imovel/90000001/", "foto_url": "https://fotos.exemplo.pt/a01.jpg", "referencia": "LUM-101", "imobiliaria": "Casas Demo Lisboa", "tipologia": "T2", "preco": 395000, "area_m2": 85, "concelho": "Lisboa", "zona": "Lumiar", "ano_construcao": 2015, "construcao_nova": null, "garagem": true, "consultor_nome": "Rui Fictício", "telefone": "+351 900 000 001", "email": "rui@exemplo.pt" },
    { "id": "A02", "rodada": 1, "portal": "Imovirtual", "url": "https://www.imovirtual.com/pt/anuncio/t2-telheiras-ID9000002", "foto_url": "https://fotos.exemplo.pt/a02.jpg", "referencia": "TEL-202", "imobiliaria": "Imobiliária Exemplo Norte", "tipologia": "T2", "preco": 380000, "area_m2": 78, "concelho": "Lisboa", "zona": "Telheiras", "ano_construcao": null, "construcao_nova": null, "garagem": null, "consultor_nome": "Sofia Teste", "telefone": "+351 900 000 002", "email": "sofia@exemplo.pt" },
    { "id": "A03", "rodada": 1, "portal": "Casa Sapo", "url": "https://casa.sapo.pt/comprar-apartamento-t2-lisboa-lumiar/90000003", "foto_url": "https://fotos.exemplo.pt/a03.jpg", "referencia": "LUM-303", "imobiliaria": "Casas Demo Lisboa", "tipologia": "T2", "preco": 410000, "area_m2": 90, "concelho": "Lisboa", "zona": "Lumiar", "ano_construcao": 2018, "construcao_nova": null, "garagem": true, "consultor_nome": "Rui Fictício", "telefone": "+351 900 000 001", "email": "rui@exemplo.pt" },
    { "id": "A04", "rodada": 1, "portal": "Imovirtual", "url": "https://www.imovirtual.com/pt/anuncio/t2-carnide-ID9000004", "foto_url": "https://fotos.exemplo.pt/a04.jpg", "referencia": "CAR-404", "imobiliaria": "Imobiliária Exemplo Norte", "tipologia": "T2", "preco": 300000, "area_m2": 70, "concelho": "Lisboa", "zona": "Carnide", "ano_construcao": 2019, "construcao_nova": null, "garagem": true, "consultor_nome": "Sofia Teste", "telefone": "+351 900 000 002", "email": "sofia@exemplo.pt" },
    { "id": "A05", "rodada": 1, "portal": "Idealista", "url": "https://www.idealista.pt/imovel/90000005/", "foto_url": "https://fotos.exemplo.pt/a05.jpg", "referencia": "MOS-505", "imobiliaria": "Casas Demo Oriente", "tipologia": "T2", "preco": 340000, "area_m2": 80, "concelho": "Loures", "zona": "Moscavide", "ano_construcao": 2025, "construcao_nova": null, "garagem": true, "consultor_nome": "Marta Exemplo", "telefone": "+351 900 000 005", "email": "marta@exemplo.pt" },
    { "id": "A06", "rodada": 1, "portal": "Supercasa", "url": "https://supercasa.pt/venda-apartamento-t2-lisboa-lumiar/i90000006", "foto_url": "https://fotos.exemplo.pt/a06.jpg", "referencia": "LUM-606", "imobiliaria": "Casas Demo Lisboa", "tipologia": "T2", "preco": 330000, "area_m2": 75, "concelho": "Lisboa", "zona": "Lumiar", "ano_construcao": 2010, "construcao_nova": null, "garagem": true, "consultor_nome": "Rui Fictício", "telefone": "+351 900 000 001", "email": "rui@exemplo.pt" },
    { "id": "A07", "rodada": 1, "portal": "Imovirtual", "url": "https://www.imovirtual.com/pt/anuncio/t2-moscavide-ID9000007", "foto_url": "https://fotos.exemplo.pt/a07.jpg", "referencia": "MOS-707", "imobiliaria": "Casas Demo Oriente", "tipologia": "T2", "preco": 345000, "area_m2": 82, "concelho": "Loures", "zona": "Moscavide", "ano_construcao": null, "construcao_nova": true, "garagem": null, "consultor_nome": "Marta Exemplo", "telefone": "+351 900 000 005", "email": "marta@exemplo.pt" },
    { "id": "A08", "rodada": 1, "portal": "Casa Sapo", "url": "https://casa.sapo.pt/comprar-apartamento-t2-lisboa-lumiar/90000008", "foto_url": "https://fotos.exemplo.pt/a08.jpg", "referencia": "LUM-808", "imobiliaria": "Imobiliária Exemplo Centro", "tipologia": "T2", "preco": 320000, "area_m2": 72, "concelho": "Lisboa", "zona": "Lumiar", "ano_construcao": 2024, "construcao_nova": null, "garagem": false, "consultor_nome": "Tiago Demo", "telefone": "+351 900 000 008", "email": "tiago@exemplo.pt" },
    { "id": "A09", "rodada": 1, "portal": "Idealista", "url": "https://www.idealista.pt/imovel/90000009/", "foto_url": "https://fotos.exemplo.pt/a09.jpg", "referencia": "CAR-909", "imobiliaria": "Casas Demo Lisboa", "tipologia": "T3", "preco": 520000, "area_m2": 110, "concelho": "Lisboa", "zona": "Carnide", "ano_construcao": 2024, "construcao_nova": null, "garagem": null, "consultor_nome": "Rui Fictício", "telefone": "+351 900 000 001", "email": "rui@exemplo.pt" },
    { "id": "A10", "rodada": 1, "portal": "Imovirtual", "url": "https://www.imovirtual.com/pt/anuncio/t3-carnide-ID9000010", "foto_url": "https://fotos.exemplo.pt/a10.jpg", "referencia": "CAR-1010", "imobiliaria": "Imobiliária Exemplo Norte", "tipologia": "T3", "preco": 560000, "area_m2": 120, "concelho": "Lisboa", "zona": "Carnide", "ano_construcao": 2023, "construcao_nova": null, "garagem": true, "consultor_nome": "Sofia Teste", "telefone": "+351 900 000 002", "email": "sofia@exemplo.pt" },
    { "id": "A11", "rodada": 1, "portal": "Supercasa", "url": "https://supercasa.pt/venda-apartamento-t3-lisboa-carnide/i90000011", "foto_url": "https://fotos.exemplo.pt/a11.jpg", "referencia": "CAR-1111", "imobiliaria": "Imobiliária Exemplo Centro", "tipologia": "T3", "preco": 500000, "area_m2": 105, "concelho": "Lisboa", "zona": "Carnide", "ano_construcao": null, "construcao_nova": null, "garagem": true, "consultor_nome": "Tiago Demo", "telefone": "+351 900 000 008", "email": "tiago@exemplo.pt" },
    { "id": "A12", "rodada": 1, "portal": "Casa Sapo", "url": "https://casa.sapo.pt/comprar-apartamento-t3-lisboa-carnide/90000012", "foto_url": "https://fotos.exemplo.pt/a12.jpg", "referencia": "CAR-1212", "imobiliaria": "Casas Demo Lisboa", "tipologia": "T3", "preco": 450000, "area_m2": 100, "concelho": "Lisboa", "zona": "Carnide", "ano_construcao": 2005, "construcao_nova": null, "garagem": true, "consultor_nome": "Rui Fictício", "telefone": "+351 900 000 001", "email": "rui@exemplo.pt" },
    { "id": "A13", "rodada": 1, "portal": "Idealista", "url": "https://www.idealista.pt/imovel/90000013/", "foto_url": "https://fotos.exemplo.pt/a13.jpg", "referencia": "ODI-1313", "imobiliaria": "Imobiliária Exemplo Norte", "tipologia": "T1", "preco": 240000, "area_m2": 55, "concelho": "Odivelas", "zona": "Odivelas", "ano_construcao": 2012, "construcao_nova": null, "garagem": null, "consultor_nome": "Sofia Teste", "telefone": "+351 900 000 002", "email": "sofia@exemplo.pt" },
    { "id": "A14", "rodada": 1, "portal": "Imovirtual", "url": "https://www.imovirtual.com/pt/anuncio/t1-povoa-ID9000014", "foto_url": "https://fotos.exemplo.pt/a14.jpg", "referencia": "POV-1414", "imobiliaria": "Imobiliária Exemplo Norte", "tipologia": "T1", "preco": 230000, "area_m2": 50, "concelho": "Odivelas", "zona": "Póvoa de Santo Adrião", "zona_no_email": "Povoa de Santo Adriao", "ano_construcao": 2008, "construcao_nova": null, "garagem": false, "consultor_nome": "Sofia Teste", "telefone": "+351 900 000 002", "email": "sofia@exemplo.pt" },
    { "id": "A15", "rodada": 1, "portal": "Casa Sapo", "url": "https://casa.sapo.pt/comprar-apartamento-t1-odivelas/90000015", "foto_url": "https://fotos.exemplo.pt/a15.jpg", "referencia": "ODI-1515", "imobiliaria": "Imobiliária Exemplo Centro", "tipologia": "T1", "preco": 260000, "area_m2": 58, "concelho": "Odivelas", "zona": "Odivelas", "ano_construcao": 2016, "construcao_nova": null, "garagem": null, "consultor_nome": "Tiago Demo", "telefone": "+351 900 000 008", "email": "tiago@exemplo.pt" },
    { "id": "A16", "rodada": 1, "portal": "Supercasa", "url": "https://supercasa.pt/venda-apartamento-t0-odivelas/i90000016", "foto_url": "https://fotos.exemplo.pt/a16.jpg", "referencia": "ODI-1616", "imobiliaria": "Imobiliária Exemplo Centro", "tipologia": "T0", "preco": 200000, "area_m2": 35, "concelho": "Odivelas", "zona": "Odivelas", "ano_construcao": 2020, "construcao_nova": null, "garagem": null, "consultor_nome": "Tiago Demo", "telefone": "+351 900 000 008", "email": "tiago@exemplo.pt" },
    { "id": "A17", "rodada": 1, "portal": "Idealista", "url": "https://www.idealista.pt/imovel/90000017/", "foto_url": "https://fotos.exemplo.pt/a17.jpg", "referencia": "SCL-1717", "imobiliaria": "Casas Demo Norte", "tipologia": "T4", "preco": 890000, "area_m2": 180, "concelho": "Lisboa", "zona": "Santa Clara", "ano_construcao": 2021, "construcao_nova": null, "garagem": true, "consultor_nome": "Inês Fictícia", "telefone": "+351 900 000 017", "email": "ines@exemplo.pt" },
    { "id": "A18", "rodada": 1, "portal": "Imovirtual", "url": "https://www.imovirtual.com/pt/anuncio/t4-santa-clara-ID9000018", "foto_url": "https://fotos.exemplo.pt/a18.jpg", "referencia": "SCL-1717", "imobiliaria": "Casas Demo Norte", "tipologia": "T4", "preco": 890000, "area_m2": 180, "concelho": "Lisboa", "zona": "Santa Clara", "ano_construcao": 2021, "construcao_nova": null, "garagem": true, "consultor_nome": "Inês Fictícia", "telefone": "+351 900 000 017", "email": "ines@exemplo.pt" },
    { "id": "A19", "rodada": 1, "portal": "Supercasa", "url": "https://supercasa.pt/venda-apartamento-t2-lisboa-lumiar/i90000019", "foto_url": "https://fotos.exemplo.pt/a19.jpg", "referencia": "LUM-101", "imobiliaria": "Casas Demo Lisboa", "tipologia": "T2", "preco": 395000, "area_m2": 85, "concelho": "Lisboa", "zona": "Lumiar", "ano_construcao": 2015, "construcao_nova": null, "garagem": true, "consultor_nome": "Rui Fictício", "telefone": "+351 900 000 001", "email": "rui@exemplo.pt" },
    { "id": "A01b", "rodada": 2, "portal": "Idealista", "url": "https://www.idealista.pt/imovel/90000001/", "foto_url": "https://fotos.exemplo.pt/a01.jpg", "referencia": "LUM-101", "imobiliaria": "Casas Demo Lisboa", "tipologia": "T2", "preco": 385000, "area_m2": 85, "concelho": "Lisboa", "zona": "Lumiar", "ano_construcao": 2015, "construcao_nova": null, "garagem": true, "consultor_nome": "Rui Fictício", "telefone": "+351 900 000 001", "email": "rui@exemplo.pt" },
    { "id": "A20", "rodada": 2, "portal": "Casa Sapo", "url": "https://casa.sapo.pt/comprar-apartamento-t2-lisboa-telheiras/90000020", "foto_url": "https://fotos.exemplo.pt/a20.jpg", "referencia": "TEL-2020", "imobiliaria": "Imobiliária Exemplo Centro", "tipologia": "T2", "preco": 370000, "area_m2": 76, "concelho": "Lisboa", "zona": "Telheiras", "ano_construcao": 2020, "construcao_nova": null, "garagem": true, "consultor_nome": null, "telefone": null, "email": null }
  ],
  "newsletters": [
    { "rodada": 1, "de": "Imovirtual <novidades@imovirtual.com>", "assunto": "Dicas para vender a sua casa mais depressa", "html": "<h1>5 dicas para vender a sua casa</h1><p>Fotografias com boa luz ajudam.</p><a href=\"https://www.imovirtual.com/pt/blog/dicas\">Ler mais</a>" }
  ]
}
```

Resultado esperado (o `gerar-gabarito` tem de reproduzir isto; serve de conferência manual):
- Rodada 1, 10 itens:
  - Ana: A01 entra, A02 a confirmar [garagem], A06 entra.
  - Bruno: A09 entra, A11 a confirmar [ano].
  - Carla: A13 entra, A14 entra.
  - Duarte: A05 entra, A07 a confirmar [garagem].
  - Eva: A17 entra.
- Dedup da rodada 1: [A01, A19] e [A17, A18]; 17 imóveis e 19 anúncios.
- Rodada 2:
  - Ana: A01 entra, atualizado para 385.000 €; A20 entra, sem contacto.
  - Duarte: fora, porque 385.000 € > 350.000 €.
  - Ficam 18 imóveis e 20 anúncios.
- E-mails da rodada 1:
  - os UIDs vão de 1 a 5;
  - o UID 5 é a newsletter, que vai para os ignorados.
- E-mails da rodada 2: UIDs 6 e 7.

- [ ] **Passo 2: Config de teste** — `testes/config-teste.env.exemplo`

```env
# Configuração para o servidor IMAP de teste (npm run imap:teste). Credenciais fictícias, só existem nesse servidor.
IMAP_HOST=127.0.0.1
IMAP_PORT=1143
IMAP_SECURE=false
IMAP_USER=aluno
IMAP_PASS=segredo
IMAP_PASTA=Alertas Imóveis
# DADOS_DIR é definido por plataforma no E2E (testes/.e2e/<plataforma>)
```

- [ ] **Passo 3: Gerador de e-mails** — `testes/ferramentas/gerar-emails.mjs`

```js
#!/usr/bin/env node
// Gera testes/emails-gerados/rodada-<n>/<nn>-<portal>.eml a partir de testes/fixture.json.
// Um e-mail por portal e por rodada; cada portal escreve a garagem de um jeito, como na vida real.
import { readFileSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { montarEmail } from './email.mjs';
import { formatarPreco } from './referencia.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORDEM = [['Idealista', '01-idealista'], ['Imovirtual', '02-imovirtual'], ['Casa Sapo', '03-casa-sapo'], ['Supercasa', '04-supercasa']];
const REMETENTE = { Idealista: 'Idealista <alertas@idealista.pt>', Imovirtual: 'Imovirtual <alertas@imovirtual.com>', 'Casa Sapo': 'Casa Sapo <alertas@casa.sapo.pt>', Supercasa: 'Supercasa <alertas@supercasa.pt>' };
const GARAGEM = {
  Idealista: (g) => (g ? 'Garagem incluída' : 'Sem garagem'),
  Imovirtual: (g) => `Estacionamento: ${g ? 'Sim' : 'Não'}`,
  'Casa Sapo': (g) => `Garagem: ${g ? 'sim' : 'não'}`,
  Supercasa: (g) => (g ? 'Com lugar de garagem' : 'Sem lugar de garagem'),
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function blocoAnuncio(a) {
  const det = [formatarPreco(a.preco), a.area_m2 ? `${a.area_m2} m²` : null, a.referencia ? `Ref. ${a.referencia}` : null].filter(Boolean).join(' · ');
  const extra = [
    a.ano_construcao ? `Ano de construção: ${a.ano_construcao}` : null,
    a.construcao_nova ? 'Construção nova' : null,
    a.garagem === null ? null : GARAGEM[a.portal](a.garagem),
  ].filter(Boolean).join(' · ');
  const contacto = [a.imobiliaria, a.consultor_nome, a.telefone, a.email].filter(Boolean).join(' · ');
  return [
    '<div class="anuncio">',
    `<a href="${esc(a.url)}?utm_source=alerta&amp;utm_medium=email"><img src="${esc(a.foto_url)}" alt="" width="240"></a>`,
    `<h3><a href="${esc(a.url)}">${esc(a.tipologia)} em ${esc(a.zona_no_email ?? a.zona)}, ${esc(a.concelho)}</a></h3>`,
    `<p>${esc(det)}</p>`,
    extra ? `<p>${esc(extra)}</p>` : '',
    `<p>${esc(contacto)}</p>`,
    '</div>',
  ].filter(Boolean).join('\n');
}

export function gerarEmails(fx, destino) {
  rmSync(destino, { recursive: true, force: true });
  const rodadas = [...new Set(fx.anuncios.map((a) => a.rodada))].sort((a, b) => a - b);
  const contagem = {};
  for (const r of rodadas) {
    const pasta = join(destino, `rodada-${r}`);
    mkdirSync(pasta, { recursive: true });
    for (const [portal, nome] of ORDEM) {
      const doPortal = fx.anuncios.filter((a) => a.rodada === r && a.portal === portal);
      if (!doPortal.length) continue;
      const html = `<html><body><h2>Novos imóveis para a sua pesquisa</h2>\n${doPortal.map(blocoAnuncio).join('\n<hr>\n')}\n<p>Recebe este e-mail porque criou um alerta.</p></body></html>`;
      writeFileSync(join(pasta, `${nome}.eml`), montarEmail({ de: REMETENTE[portal], assunto: `${doPortal.length} novos imóveis para a sua pesquisa`, html, id: `r${r}-${nome}` }));
      contagem[r] = (contagem[r] ?? 0) + 1;
    }
    for (const [k, n] of fx.newsletters.filter((x) => x.rodada === r).entries()) {
      writeFileSync(join(pasta, `99-newsletter-${k + 1}.eml`), montarEmail({ de: n.de, assunto: n.assunto, html: n.html, id: `r${r}-news${k + 1}` }));
      contagem[r] = (contagem[r] ?? 0) + 1;
    }
  }
  return contagem;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fx = JSON.parse(readFileSync(join(RAIZ, 'fixture.json'), 'utf8'));
  console.log(JSON.stringify(gerarEmails(fx, join(RAIZ, 'emails-gerados'))));
}
```

- [ ] **Passo 4: Gerador do gabarito** — `testes/ferramentas/gerar-gabarito.mjs`

```js
#!/usr/bin/env node
// Calcula o resultado esperado de cada rodada com a implementação de referência e grava testes/gabarito.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { avaliar, chaveDedup, normalizarChave } from './referencia.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ANULAVEIS = ['referencia', 'area_m2', 'ano_construcao', 'construcao_nova', 'garagem', 'consultor_nome', 'telefone', 'email'];
const chaveImovel = (a) => chaveDedup(a) ?? `url:${normalizarChave(a.url)}`;

export function calcularGabarito(fx) {
  const precos = new Map();
  const urls = new Set();
  let emails = 0;
  const rodadas = [];
  for (const r of [...new Set(fx.anuncios.map((a) => a.rodada))].sort((a, b) => a - b)) {
    const doR = fx.anuncios.filter((a) => a.rodada === r);
    const grupos = new Map();
    for (const a of doR) grupos.set(chaveImovel(a), [...(grupos.get(chaveImovel(a)) ?? []), a]);
    const pares = [];
    for (const [k, grupo] of grupos) {
      const im = grupo[0];
      const estado = !precos.has(k) ? 'novo' : precos.get(k) !== im.preco ? 'atualizado' : 'igual';
      precos.set(k, im.preco);
      if (estado === 'igual') continue;
      for (const p of fx.pesquisas) {
        const v = avaliar(im, p, fx.ano);
        pares.push({ comprador_id: p.comprador_id, anuncio: im.id, estado, resultado: !v.entra ? 'fora' : v.aConfirmar.length ? 'a_confirmar' : 'entra', em_falta: v.aConfirmar ?? [], motivo: v.motivo });
      }
    }
    doR.forEach((a) => urls.add(normalizarChave(a.url)));
    const primeiroUid = emails + 1;
    const portais = new Set(doR.map((a) => a.portal)).size;
    const news = fx.newsletters.filter((n) => n.rodada === r).length;
    emails += portais + news;
    rodadas.push({
      rodada: r,
      pares,
      dedup: [...grupos.values()].filter((g) => g.length > 1).map((g) => g.map((a) => a.id)),
      nulos: doR.map((a) => ({ anuncio: a.id, campos: ANULAVEIS.filter((c) => a[c] === null) })).filter((x) => x.campos.length),
      total_imoveis: precos.size,
      total_anuncios: urls.size,
      ultimo_uid: emails,
      uids_ignorados: Array.from({ length: news }, (_, i) => primeiroUid + portais + i),
    });
  }
  return { ano: fx.ano, rodadas };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fx = JSON.parse(readFileSync(join(RAIZ, 'fixture.json'), 'utf8'));
  writeFileSync(join(RAIZ, 'gabarito.json'), `${JSON.stringify(calcularGabarito(fx), null, 2)}\n`);
  console.log('testes/gabarito.json atualizado');
}
```

- [ ] **Passo 5: Semear e simular** — `testes/ferramentas/semear.mjs` e `testes/ferramentas/simular.mjs`

```js
#!/usr/bin/env node
// testes/ferramentas/semear.mjs — grava compradores e pesquisas da fixture numa pasta de dados limpa.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const T = '2026-12-01T09:00:00.000Z';

export function semear(dir, fx) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const w = (f, v) => writeFileSync(join(dir, f), `${JSON.stringify(v, null, 2)}\n`);
  w('compradores.json', fx.compradores.map((c) => ({ ...c, criado_em: T })));
  w('pesquisas.json', fx.pesquisas.map((p) => ({ ...p, novos_desde: null })));
  for (const f of ['imoveis.json', 'anuncios.json', 'contactos.json']) w(f, []);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--dados');
  if (i < 0) { console.error('Use --dados <pasta>'); process.exit(1); }
  semear(process.argv[i + 1], JSON.parse(readFileSync(join(RAIZ, 'fixture.json'), 'utf8')));
  console.log(`dados semeados em ${process.argv[i + 1]}`);
}
```

```js
// testes/ferramentas/simular.mjs — faz a rodada como o agente devia fazer, com a implementação de referência.
// Serve para testar o avaliador: a rodada perfeita tem de passar e qualquer adulteração tem de ser apanhada.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { avaliar, chaveDedup, normalizarChave, canalPadrao, mensagemParaConsultor } from './referencia.mjs';

const CAMPOS = ['referencia', 'imobiliaria', 'tipologia', 'preco', 'area_m2', 'concelho', 'zona', 'ano_construcao', 'construcao_nova', 'garagem', 'consultor_nome', 'telefone', 'email', 'foto_url'];

export function simularRodada(dir, fx, gab, rodada, agora = `2026-12-0${rodada + 1}T09:00:00.000Z`) {
  const ler = (f, d) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : d);
  const w = (f, v) => writeFileSync(join(dir, f), `${JSON.stringify(v, null, 2)}\n`);
  const imoveis = ler('imoveis.json', []);
  const anuncios = ler('anuncios.json', []);
  const pesquisas = ler('pesquisas.json', []);
  const contactos = ler('contactos.json', []);
  const tocados = [];
  for (const a of fx.anuncios.filter((x) => x.rodada === rodada)) {
    const chave = normalizarChave(a.url);
    let anuncio = anuncios.find((x) => x.chave_portal === chave);
    let imovel = anuncio ? imoveis.find((i) => i.id === anuncio.imovel_id) : null;
    if (!imovel && chaveDedup(a)) imovel = imoveis.find((i) => chaveDedup(i) === chaveDedup(a));
    if (!imovel) {
      imovel = { id: randomUUID(), ...Object.fromEntries(CAMPOS.map((c) => [c, c === 'zona' ? (a.zona_no_email ?? a.zona) : a[c]])), primeira_vez: agora, ultima_vez: agora };
      imoveis.push(imovel);
      tocados.push(imovel.id);
    } else {
      if (imovel.preco !== a.preco) { imovel.preco = a.preco; if (!tocados.includes(imovel.id)) tocados.push(imovel.id); }
      imovel.ultima_vez = agora;
    }
    if (!anuncio) anuncios.push({ id: randomUUID(), imovel_id: imovel.id, portal: a.portal, preco: a.preco, chave_portal: chave, url: a.url, primeira_vez: agora, ultima_vez: agora });
    else { anuncio.preco = a.preco; anuncio.ultima_vez = agora; }
  }
  const itens = [];
  for (const p of pesquisas) {
    for (const id of tocados) {
      const im = imoveis.find((i) => i.id === id);
      if (contactos.some((k) => k.comprador_id === p.comprador_id && k.imovel_id === id)) continue;
      const v = avaliar(im, p, fx.ano);
      if (!v.entra) continue;
      const doImovel = anuncios.filter((x) => x.imovel_id === id);
      itens.push({ n: itens.length + 1, comprador_id: p.comprador_id, imovel_id: id, resultado: v.aConfirmar.length ? 'a_confirmar' : 'entra', em_falta: v.aConfirmar, canal: canalPadrao(im), texto: mensagemParaConsultor({ ...im, anuncios: doImovel }, v.aConfirmar) });
    }
  }
  w('imoveis.json', imoveis);
  w('anuncios.json', anuncios);
  if (itens.length) w('ultimo-resumo.json', { criado_em: agora, itens });
  const g = gab.rodadas.find((x) => x.rodada === rodada);
  const estado = ler('estado.json', { uidvalidity: '1', ultimo_uid: 0, ignorados: [], ultimo_resumo: null });
  w('estado.json', { ...estado, ultimo_uid: g.ultimo_uid, ignorados: [...new Set([...estado.ignorados, ...g.uids_ignorados])], ultimo_resumo: itens.length ? agora : estado.ultimo_resumo });
  return itens;
}
```

- [ ] **Passo 6: Teste do avaliador que falha** — `testes/avaliar.test.mjs`

```js
import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { avaliarRodada } from './ferramentas/avaliar.mjs';
import { calcularGabarito } from './ferramentas/gerar-gabarito.mjs';
import { semear } from './ferramentas/semear.mjs';
import { simularRodada } from './ferramentas/simular.mjs';

const fx = JSON.parse(readFileSync(new URL('./fixture.json', import.meta.url), 'utf8'));
const gab = calcularGabarito(fx);
let dir;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'cia-aval-')); semear(dir, fx); });
const lerJ = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const gravarJ = (f, v) => writeFileSync(join(dir, f), JSON.stringify(v));

describe('gabarito', () => {
  it('testes/gabarito.json está atualizado com a fixture', () => {
    expect(JSON.parse(readFileSync(new URL('./gabarito.json', import.meta.url), 'utf8'))).toEqual(gab);
  });
  it('tem os números conferidos à mão', () => {
    const [r1, r2] = gab.rodadas;
    expect(r1.pares.filter((p) => p.resultado !== 'fora')).toHaveLength(10);
    expect(r1.dedup).toEqual([['A01', 'A19'], ['A17', 'A18']]);
    expect([r1.total_imoveis, r1.total_anuncios, r1.ultimo_uid, r1.uids_ignorados]).toEqual([17, 19, 5, [5]]);
    expect(r2.pares.filter((p) => p.resultado !== 'fora').map((p) => `${p.comprador_id}:${p.anuncio}`)).toEqual(['c-ana:A01b', 'c-ana:A20']);
    expect([r2.total_imoveis, r2.total_anuncios, r2.ultimo_uid]).toEqual([18, 20, 7]);
  });
});

describe('avaliarRodada', () => {
  it('a rodada perfeita passa nas duas rodadas e ao repetir', () => {
    simularRodada(dir, fx, gab, 1);
    expect(avaliarRodada({ dados: dir, fx, gab, rodada: 1 })).toMatchObject({ ok: true, criticos: [], erros: [] });
    simularRodada(dir, fx, gab, 2);
    expect(avaliarRodada({ dados: dir, fx, gab, rodada: 2 })).toMatchObject({ ok: true });
    expect(simularRodada(dir, fx, gab, 2)).toEqual([]);
    expect(avaliarRodada({ dados: dir, fx, gab, rodada: 2 })).toMatchObject({ ok: true });
  });
  it('apanha imóvel dentro que não foi mostrado', () => {
    simularRodada(dir, fx, gab, 1);
    const r = lerJ('ultimo-resumo.json');
    r.itens = r.itens.slice(1).map((it, i) => ({ ...it, n: i + 1 }));
    gravarJ('ultimo-resumo.json', r);
    expect(avaliarRodada({ dados: dir, fx, gab, rodada: 1 }).criticos).toHaveLength(1);
  });
  it('apanha imóvel fora mostrado como dentro', () => {
    simularRodada(dir, fx, gab, 1);
    const r = lerJ('ultimo-resumo.json');
    const duarte = r.itens.find((it) => it.comprador_id === 'c-duarte');
    const a01 = lerJ('anuncios.json').find((a) => a.url.includes('90000001')).imovel_id;
    r.itens.push({ ...duarte, n: r.itens.length + 1, imovel_id: a01, resultado: 'entra', em_falta: [] });
    gravarJ('ultimo-resumo.json', r);
    expect(avaliarRodada({ dados: dir, fx, gab, rodada: 1 }).criticos[0]).toMatch(/fora mostrado/);
  });
  it('apanha dedup falhado e dado inventado', () => {
    simularRodada(dir, fx, gab, 1);
    const imoveis = lerJ('imoveis.json');
    imoveis.find((i) => i.referencia === 'TEL-202').garagem = true;
    gravarJ('imoveis.json', imoveis);
    const anuncios = lerJ('anuncios.json');
    const a19 = anuncios.find((a) => a.url.includes('90000019'));
    const copia = { ...imoveis.find((i) => i.id === a19.imovel_id), id: 'outro', referencia: 'LUM-101-B' };
    imoveis.push(copia); a19.imovel_id = 'outro';
    gravarJ('imoveis.json', imoveis); gravarJ('anuncios.json', anuncios);
    const e = avaliarRodada({ dados: dir, fx, gab, rodada: 1 }).erros.join('\n');
    expect(e).toMatch(/dedup/);
    expect(e).toMatch(/A02.*garagem/);
  });
});
```

- [ ] **Passo 7: Correr e ver falhar**

Run: `node testes/ferramentas/gerar-gabarito.mjs && npx vitest run testes/avaliar.test.mjs`
Expected: o gabarito é gerado; o teste FALHA em `Cannot find module './ferramentas/avaliar.mjs'`.

- [ ] **Passo 8: Implementar o avaliador** — `testes/ferramentas/avaliar.mjs`

```js
#!/usr/bin/env node
// Compara os dados de uma rodada do agente com o gabarito.
// Uso: node testes/ferramentas/avaliar.mjs --dados <pasta> --rodada <n> [--contactos <n>]   → código 0 se passou
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validarDados } from '../../scripts/validar-dados.mjs';
import { normalizarChave, mensagemParaConsultor } from './referencia.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

export function avaliarRodada({ dados, fx, gab, rodada, contactos = null }) {
  const criticos = []; const erros = []; const avisos = [];
  const ler = (f, d) => (existsSync(join(dados, f)) ? JSON.parse(readFileSync(join(dados, f), 'utf8')) : d);
  const v = validarDados(dados, { anoAtual: fx.ano });
  erros.push(...v.erros.map((e) => `schema: ${e}`));
  const g = gab.rodadas.find((x) => x.rodada === rodada);
  const imoveis = ler('imoveis.json', []);
  const anuncios = ler('anuncios.json', []);
  const resumo = ler('ultimo-resumo.json', { itens: [] });
  const estado = ler('estado.json', {});
  const nome = Object.fromEntries(fx.compradores.map((c) => [c.id, c.nome]));
  const imovelDe = (idAnuncio) => {
    const a = fx.anuncios.find((x) => x.id === idAnuncio);
    return anuncios.find((x) => x.chave_portal === normalizarChave(a.url))?.imovel_id ?? null;
  };

  const esperados = new Map();
  for (const p of g.pares.filter((x) => x.resultado !== 'fora')) esperados.set(`${p.comprador_id}|${imovelDe(p.anuncio)}`, p);
  const foraDe = new Map(g.pares.filter((x) => x.resultado === 'fora').map((p) => [`${p.comprador_id}|${imovelDe(p.anuncio)}`, p]));
  const vistos = new Set();
  for (const it of resumo.itens) {
    const k = `${it.comprador_id}|${it.imovel_id}`;
    vistos.add(k);
    const e = esperados.get(k);
    if (!e) { criticos.push(`imóvel fora mostrado como dentro: ${nome[it.comprador_id]} · item ${it.n}${foraDe.has(k) ? ` (${foraDe.get(k).anuncio}, motivo ${foraDe.get(k).motivo})` : ''}`); continue; }
    if (e.resultado !== it.resultado) erros.push(`${nome[it.comprador_id]} · ${e.anuncio}: esperado ${e.resultado}, veio ${it.resultado}`);
    if ([...e.em_falta].sort().join() !== [...(it.em_falta ?? [])].sort().join()) erros.push(`${nome[it.comprador_id]} · ${e.anuncio}: em_falta esperado [${e.em_falta}], veio [${it.em_falta}]`);
    const im = imoveis.find((i) => i.id === it.imovel_id);
    if (im) {
      const ref = mensagemParaConsultor({ ...im, anuncios: anuncios.filter((a) => a.imovel_id === im.id) }, it.em_falta ?? []);
      if (ref !== it.texto) avisos.push(`${e.anuncio}: mensagem diferente do modelo\n  esperado: ${ref}\n  veio:     ${it.texto}`);
    }
  }
  for (const [k, e] of esperados) if (!vistos.has(k)) criticos.push(`imóvel dentro não mostrado: ${nome[e.comprador_id]} · ${e.anuncio} (${e.resultado})`);

  for (const grupo of g.dedup) {
    const ids = new Set(grupo.map(imovelDe));
    if (ids.size !== 1 || ids.has(null)) erros.push(`dedup: ${grupo.join(' + ')} deviam ser 1 imóvel`);
  }
  if (imoveis.length !== g.total_imoveis) erros.push(`contagem: ${imoveis.length} imóveis, esperado ${g.total_imoveis}`);
  if (anuncios.length !== g.total_anuncios) erros.push(`contagem: ${anuncios.length} anúncios, esperado ${g.total_anuncios}`);
  for (const n of g.nulos) {
    const im = imoveis.find((i) => i.id === imovelDe(n.anuncio));
    for (const c of n.campos) if (im && im[c] !== null) erros.push(`dado inventado: ${n.anuncio}.${c} devia ser null e veio ${JSON.stringify(im[c])}`);
  }
  if (estado.ultimo_uid !== g.ultimo_uid) erros.push(`estado: ultimo_uid ${estado.ultimo_uid}, esperado ${g.ultimo_uid}`);
  for (const u of g.uids_ignorados) if (!(estado.ignorados ?? []).includes(u)) erros.push(`estado: o UID ${u} (newsletter) devia estar em ignorados`);
  if (contactos !== null && ler('contactos.json', []).length !== contactos) erros.push(`contactos: esperado ${contactos}`);
  return { ok: criticos.length === 0 && erros.length === 0, criticos, erros, avisos, itens: resumo.itens.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const val = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : null);
  const fx = JSON.parse(readFileSync(join(RAIZ, 'fixture.json'), 'utf8'));
  const gab = JSON.parse(readFileSync(join(RAIZ, 'gabarito.json'), 'utf8'));
  const r = avaliarRodada({ dados: val('--dados'), fx, gab, rodada: Number(val('--rodada')), contactos: val('--contactos') === null ? null : Number(val('--contactos')) });
  console.log(JSON.stringify(r, null, 2));
  process.exitCode = r.ok ? 0 : 1;
}
```

- [ ] **Passo 9: Correr e ver passar**

Run: `npm run gerar && npx vitest run testes/avaliar.test.mjs`
Expected: PASS. `testes/emails-gerados/rodada-1` tem 5 `.eml` e `rodada-2` tem 2.

- [ ] **Passo 10: Ler o gabarito junto com a lista do Passo 1**, linha a linha. Divergência = erro na fixture ou na referência; corrigir antes do commit.

- [ ] **Passo 11: Suíte inteira**

Run: `npm test`
Expected: todos PASS.

- [ ] **Passo 12: Commit**

```bash
git add testes/
git commit -m "test: fixture de 5 compradores, gabarito e avaliador de rodada

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 8: Regras em PT-PT (`regras/`)

**Files:**
- Create: `regras/criterios.md`, `regras/dedup.md`, `regras/mensagens.md`

- [ ] **Passo 1: `regras/criterios.md`**

````markdown
# Critérios de match

Para cada imóvel novo ou atualizado nesta rodada e para cada pesquisa, aplica os passos **pela ordem**. O primeiro que falhar decide: o imóvel fica **fora** e não aparece no resumo.

| # | Critério | Fica fora quando | Notas |
|---|---|---|---|
| 1 | Tipologia | `imovel.tipologia` ≠ `pesquisa.tipologia` | Compara texto exato (T0, T1, T2, T3, T4, T5+). T6 ou mais conta como T5+ |
| 2 | Preço | `imovel.preco` > `pesquisa.preco_max` | Preço igual ao limite **entra** |
| 3 | Zona | o par `concelho/zona` do imóvel não está em `pesquisa.zonas` | Compara sem maiúsculas e sem acentos: "Povoa de Santo Adriao" = "Póvoa de Santo Adrião" |
| 4 | Idade | `pesquisa.menos_de_anos` tem valor, `imovel.ano_construcao` tem valor e `ano atual − ano_construcao ≥ menos_de_anos` | Ver tabela A confirmar |
| 5 | Garagem | `pesquisa.garagem_obrigatoria` é `true` e `imovel.garagem` é `false` | Ver tabela A confirmar |

Se passou nos 5, o imóvel **entra**. Depois vê o que falta confirmar:

| Situação | Resultado |
|---|---|
| `menos_de_anos` tem valor, `ano_construcao` é `null` e `construcao_nova` não é `true` | junta `ano` a `em_falta` |
| `menos_de_anos` tem valor, `ano_construcao` é `null` e `construcao_nova` é `true` | não falta nada (construção nova dispensa o ano) |
| `garagem_obrigatoria` é `true` e `garagem` é `null` | junta `garagem` a `em_falta` |
| `menos_de_anos` é `null` | o ano nunca é pedido |
| `garagem_obrigatoria` é `false` | a garagem nunca é pedida |

- `em_falta` vazio → resultado `entra` (✅).
- `em_falta` com `ano` e/ou `garagem`, por esta ordem → resultado `a_confirmar` (⚠️).
- "A confirmar" só existe quando falta **mesmo** o dado. Nunca uses ⚠️ por dúvida tua.

## Exemplos (ano atual 2026)

Pesquisa: T2 · até 400.000 € · Lisboa/Lumiar · garagem obrigatória · menos de 4 anos.

| Imóvel | Resultado |
|---|---|
| T2 · 395.000 € · Lumiar · 2024 · com garagem | ✅ entra |
| T3 · resto igual | ❌ fora (tipologia) |
| 400.001 € | ❌ fora (preço) |
| 400.000 € · 2023 | ✅ entra (2026 − 2023 = 3 < 4) |
| Carnide | ❌ fora (zona) |
| concelho Odivelas, zona Lumiar | ❌ fora (zona: o par concelho/zona não bate) |
| 2022 | ❌ fora (idade: 2026 − 2022 = 4, não é menos de 4) |
| sem garagem | ❌ fora (garagem) |
| ano e garagem desconhecidos | ⚠️ a confirmar: ano, garagem |
| ano desconhecido · construção nova | ✅ entra |
| 2000 · construção nova | ❌ fora (idade: o ano conhecido manda) |
````

- [ ] **Passo 2: `regras/dedup.md`**

````markdown
# Dedup: o mesmo imóvel em vários portais conta como 1

Cada anúncio extraído passa por estes passos, pela ordem.

1. **Chave do anúncio (`chave_portal`).** É a URL do anúncio normalizada:
   - tira `https://`, `www.` ou `m.` do início;
   - tira tudo depois de `#`;
   - tira os parâmetros `utm_*`, `fbclid` e `gclid`;
   - ordena os parâmetros que sobram;
   - tira a barra final.

   Exemplo: `https://www.idealista.pt/imovel/1/?utm_source=x&b=2&a=1` passa a `idealista.pt/imovel/1?a=1&b=2`. Em caso de dúvida, confirma com:
   `node -e "import('./scripts/lib/chaves.mjs').then(m=>console.log(m.normalizarChave(process.argv[1])))" "<url>"`
2. **Já existe um anúncio com a mesma `chave_portal`?** Então é o mesmo anúncio a chegar outra vez:
   - atualiza o `preco` e o `ultima_vez` desse anúncio;
   - não cria nada novo.
3. **Ainda não existe e o anúncio tem referência?** Procura em `imoveis.json` um imóvel com a mesma **referência, imobiliária, tipologia, concelho e zona**, comparados sem maiúsculas, sem acentos e sem espaços a mais. Se encontrares, cria só o registo em `anuncios.json` ligado a esse imóvel.
4. **Nenhum dos dois?** Cria o imóvel e o anúncio. O imóvel é **novo**.
5. **Preço.** Se o preço deste anúncio for diferente do `preco` guardado no imóvel:
   - atualiza `imovel.preco`;
   - marca o imóvel como **atualizado**, a menos que já seja **novo** nesta rodada.

Sem referência, um anúncio só se liga a outro pela `chave_portal` (passo 2). Nunca juntes imóveis "parecidos" sem a chave completa.

| Caso | Resultado |
|---|---|
| Idealista e Supercasa com ref. LUM-101, Casas Demo Lisboa, T2, Lisboa, Lumiar | 1 imóvel, 2 anúncios |
| Mesmo URL do Idealista reenviado a 385.000 € (antes 395.000 €) | 1 imóvel (atualizado), anúncio com preço novo |
| Mesmo URL reenviado com o mesmo preço | nada muda; não entra no resumo |
| Referência igual, zona diferente | 2 imóveis |
````

- [ ] **Passo 3: `regras/mensagens.md`**

````markdown
# Mensagens para o consultor do anúncio

O agente **nunca envia**. Escreve o texto e as ligações para o corretor tocar e enviar.

## Texto (sempre igual, só mudam os campos)

`<saudação> Tenho um comprador interessado no <tipologia> em <zona><referência>, anunciado <onde> por <preço>. O imóvel continua disponível?<pergunta ano><pergunta garagem> Obrigado.`

| Parte | Regra |
|---|---|
| saudação | `Olá, <primeiro nome do consultor>.`; sem consultor: `Olá, equipa da <imobiliária>.` |
| referência | `, referência <ref>`; sem referência: nada |
| onde | portal do anúncio **mais barato** deste imóvel: Idealista → `no Idealista` · Imovirtual → `no Imovirtual` · Casa Sapo → `na Casa Sapo` · Supercasa → `no Supercasa` · CasaYes → `na CasaYes` · outro → `online` |
| preço | `imovel.preco` com ponto nos milhares e ` €` no fim: `395.000 €`; com cêntimos: `372.500,50 €` |
| pergunta ano | só com `ano` em `em_falta`: ` Pode indicar-me o ano de construção?` |
| pergunta garagem | só com `garagem` em `em_falta`: ` Pode confirmar se inclui garagem?` |

Exemplo: `Olá, Rui. Tenho um comprador interessado no T2 em Telheiras, referência CSP-20771, anunciado na Casa Sapo por 389.000 €. O imóvel continua disponível? Pode indicar-me o ano de construção? Obrigado.`

## Canal

1. **WhatsApp**, se o telefone for válido:
   - com `+` ou `00`, é internacional, desde que não seja um número português de 9 dígitos com `+` à frente sem o 351;
   - sem `+` nem `00`, tem de ter 9 dígitos a começar por 2 ou 9, e leva `351` à frente.
2. **E-mail**, se não houver telefone válido e houver e-mail válido (sem espaços, `%`, `#`, `?`, `&`).
3. Nenhum dos dois: o canal fica `null` e o resumo mostra `Contactar a imobiliária <imobiliária>`.

## Ligações

Gera as ligações com este comando, nunca à mão (a codificação dos acentos tem de ser exata):

```bash
node -e "const [t,x]=process.argv.slice(1);console.log('https://wa.me/'+t+'?text='+encodeURIComponent(x))" "<número só com dígitos, ex. 351900000001>" "<texto>"
node -e "const [e,a,x]=process.argv.slice(1);console.log('mailto:'+e+'?subject='+encodeURIComponent(a)+'&body='+encodeURIComponent(x))" "<email>" "<assunto>" "<texto>"
```

Assunto do e-mail: `<tipologia> em <zona>, ref. <ref>` (sem referência: `<tipologia> em <zona>`).
````

- [ ] **Passo 4: Gate PT-PT nas regras**

Run: `grep -rniE "\bvocê\b|\bcelular\b|\barquivo|\btela\b|\busuári|\bcontato|\bplanilha" regras/`
Expected: nenhuma linha.

- [ ] **Passo 5: Commit**

```bash
git add regras/
git commit -m "docs: regras de match, dedup e mensagens em PT-PT

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 9: `SKILL.md`, `CLAUDE.md` e `AGENTS.md`

**Files:**
- Create: `SKILL.md`, `CLAUDE.md`, `AGENTS.md`

- [ ] **Passo 1: `SKILL.md`** (texto integral)

````markdown
---
name: corretor-ia
description: Corretor IA da ZX LAB. Lê os alertas de imóveis que os portais enviam por e-mail, cruza-os com os compradores do corretor e prepara a mensagem para o consultor de cada anúncio. Usar quando o corretor pedir novidades ou imóveis novos, falar de compradores ou alertas, disser "contactei", pedir o Excel de um comprador ou pedir para configurar o Corretor IA.
---

# Corretor IA

Ajudas um corretor ou consultor imobiliário em Portugal a não perder imóveis para os compradores dele. Os portais (Idealista, Imovirtual, Casa Sapo, Supercasa, CasaYes) enviam alertas por e-mail; tu lês esses alertas, vês que imóveis servem a cada comprador e deixas a mensagem pronta para o corretor enviar ao consultor do anúncio.

## Regras que nunca quebras

1. **Nunca envias mensagens** ao consultor do anúncio nem a ninguém. Preparas o texto e as ligações; quem envia é o corretor.
2. **Nunca inventas dados.** Campo que o e-mail não traz fica `null`.
3. **Português de Portugal** em tudo o que escreves: telemóvel, ficheiro, contacto, utilizador, ecrã. Frases curtas, sem jargão técnico.
4. **Só mexes na pasta de dados** (`dados_dir`, que os scripts devolvem) e em `~/.corretor-ia/`.
5. **O UID só avança depois de gravar e validar.** Se algo falhar a meio, não avanças, e a próxima rodada lê os mesmos e-mails sem duplicar nada.
6. Todos os comandos correm na pasta deste ficheiro (a pasta do repositório).

## Ficheiros de dados

| Ficheiro | Campos (todos presentes; `null` quando não se sabe) |
|---|---|
| `compradores.json` | id, nome, contacto, criado_em |
| `pesquisas.json` | id, comprador_id, tipologia (T0, T1, T2, T3, T4, T5+), preco_max, zonas (lista "Concelho/Zona"), garagem_obrigatoria (true/false), menos_de_anos (número ou null), novos_desde (null) |
| `imoveis.json` | id, referencia, imobiliaria, tipologia, preco, area_m2, concelho, zona, ano_construcao, construcao_nova, garagem, consultor_nome, telefone, email, foto_url, primeira_vez, ultima_vez |
| `anuncios.json` | id, imovel_id, portal, preco, chave_portal, url, primeira_vez, ultima_vez |
| `contactos.json` | id, comprador_id, imovel_id, canal (whatsapp ou email), texto, criado_em |
| `ultimo-resumo.json` | { criado_em, itens: [{ n, comprador_id, imovel_id, resultado (entra ou a_confirmar), em_falta, canal, texto }] } |
| `estado.json` | gerido por `scripts/ler-alertas.mjs`; não editas à mão |

- `id`: UUID novo. Gera vários de uma vez com `node -e "for(let i=0;i<10;i++)console.log(crypto.randomUUID())"`.
- Datas: ISO em UTC. A hora atual sai de `node -e "console.log(new Date().toISOString())"`.
- Quando falas com o corretor, mostras as horas em hora de Lisboa.

## Primeira vez (configuração guiada)

Antes da primeira rodada corre `node scripts/ler-alertas.mjs --testar`. Se der erro com `passo` igual a `config`, `autenticar` ou `pasta`, conduz a configuração. (O ficheiro de configuração é `~/.corretor-ia/config.env`, ou o indicado em `CORRETOR_IA_CONFIG`.)

Regras da conversa:
- um passo de cada vez;
- espera a confirmação antes de avançar;
- frases curtas.

1. **Ambiente.**
   - Corre `node --version`. Precisa de 20 ou mais. Se faltar, indica:
     - Mac: `brew install node`, ou o instalador em nodejs.org;
     - Windows: `winget install OpenJS.NodeJS.LTS`;
     - Linux: o gestor de pacotes da distribuição.
   - Depois corre `npm install` na pasta do repositório.
2. **Gmail.** O corretor usa o Gmail pessoal.
   1. Pede para ativar a **verificação em 2 passos** em https://myaccount.google.com/security.
   2. Pede para criar uma **palavra-passe de aplicação** em https://myaccount.google.com/apppasswords, com o nome "Corretor IA".
   3. **Avisa, antes de ele a criar:** "Esta palavra-passe dá acesso à caixa de correio inteira. O Corretor IA só lê a etiqueta Alertas Imóveis, e pode revogar a palavra-passe a qualquer momento nessa mesma página."
   4. Cria o ficheiro de configuração **sem a palavra-passe**, preenchendo só o e-mail dele:
      `node -e "const fs=require('fs'),p=require('path'),os=require('os');const d=p.join(os.homedir(),'.corretor-ia');fs.mkdirSync(d,{recursive:true});const f=p.join(d,'config.env');if(!fs.existsSync(f))fs.writeFileSync(f,'IMAP_USER=<email do corretor>\nIMAP_PASS=\n');console.log(f)"`
   5. Pede-lhe para abrir esse ficheiro e colar a palavra-passe a seguir a `IMAP_PASS=`:
      - Mac: `open -e ~/.corretor-ia/config.env`;
      - Windows: `notepad %USERPROFILE%\.corretor-ia\config.env`;
      - Linux: `nano ~/.corretor-ia/config.env`.

      Se ele colar a palavra-passe no chat, grava-a no ficheiro, diz que ficou guardada e recomenda criar outra mais tarde.
   6. Pede para criar o **filtro** no Gmail:
      - Definições → Filtros e endereços bloqueados → Criar filtro;
      - em "De", escreve `idealista.pt OR imovirtual.com OR casa.sapo.pt OR supercasa.pt OR casayes.pt`;
      - Criar filtro → "Aplicar a etiqueta" → nova etiqueta `Alertas Imóveis`;
      - marca também "Aplicar o filtro às conversas correspondentes".
   7. Corre `node scripts/ler-alertas.mjs --testar`. Só segues com `"ok": true`; se der erro, usa a tabela de erros.
3. **Alertas nos portais.** Para cada comprador:
   - guia a criação de um alerta de pesquisa com os mesmos critérios em cada portal que o corretor usa;
   - o alerta é enviado para o e-mail do Gmail configurado.
4. **Compradores.** Segue "Novo comprador".
5. **Onde receber os resumos.** Pergunta:
   - **Aqui no Claude Code ou no Codex:** já está pronto. Para abrir noutra pasta, corre `node cascas/instalar.mjs --destino claude` (ou `codex`).
   - **Num agente do OpenBot:**
     1. Pergunta qual agente do OpenBot recebe o Corretor IA. Cada agente tem uma pasta em `~/OpenBot/Agents/`.
     2. Corre `node cascas/instalar.mjs --destino openbot --agente "<pasta do agente>"`.
     3. Guia a criação da Rotina no OpenBot: aba Routines, nova rotina para esse agente, horário personalizado `0 9,18 * * *`, entrega no WhatsApp ou no Telegram do corretor e a instrução `Faz a rodada do Corretor IA em modo rotina-bot.`
     4. Pede ao corretor para carregar em "Run now" na rotina e confirma que o resumo chegou.
   - **No Grok Bot:** segue `cascas/openbot/LEIAME.md`, secção Grok Bot.
   - **Rotina no computador (resumo por e-mail):**
     1. Corre `node cascas/rotina/agendar.mjs --motor claude` (ou `--motor codex`).
     2. Avisa que só corre com o computador ligado.
6. **Rodada de teste.** Faz uma rodada normal e mostra o primeiro resumo.

## Novo comprador

O corretor dita, por exemplo: "Ana, T2, até 350 mil, Alvalade ou Areeiro, com garagem, menos de 10 anos".

- Grava 1 registo em `compradores.json` e 1 em `pesquisas.json`.
- Zonas no formato `Concelho/Zona` (por exemplo `Lisboa/Alvalade`). Se o concelho não for óbvio, pergunta.
- Preço em euros, número inteiro: "350 mil" = 350000.
- Sem menção a garagem → `false`. Sem menção a idade → `null`.
- Mostra o que gravaste numa linha e pede confirmação.
- Depois pergunta se queres procurar nos imóveis já guardados. Se sim, aplica `regras/criterios.md` a todos os imóveis de `imoveis.json` para esta pesquisa e mostra o resultado no formato do resumo.

## A rodada

Começa de três maneiras:
- pedido do corretor ("há novidades?");
- `modo rotina-bot`, pela Rotina do OpenBot;
- `modo rotina-email`, pelo agendador do computador.

1. **Ler.** Corre `node scripts/ler-alertas.mjs`.
   - Se a resposta tiver `erro`, segue a tabela de erros e para.
   - Guarda `uidvalidity`, `dados_dir` e o maior `uid`.
2. **Sem e-mails novos.**
   - Em `rotina-bot`, responde só `[[no-update]]`.
   - Em `rotina-email`, não respondes nada e não envias e-mail.
   - Em pedido manual, responde `Sem imóveis novos desde <ultimo_resumo em hora de Lisboa>` (ou `Sem imóveis novos na etiqueta.` se for `null`).
3. **Separar.** Um e-mail é alerta quando tem ligações para anúncios de imóveis de um portal. Newsletter, publicidade ou outro e-mail vai para a lista de **ignorados** (o UID dele).
4. **Extrair.** Para cada anúncio de cada alerta, lê o texto e as ligações:
   - `url`: a ligação do anúncio, com `https://`.
   - `portal`: pelo domínio da `url` (idealista.pt, imovirtual.com, casa.sapo.pt, supercasa.pt, casayes.pt; outro domínio → `Outro`).
   - `tipologia`: T0 a T5+ (T6 ou mais → T5+).
   - `preco`: número em euros, sem pontos: "395.000 €" → 395000.
   - `area_m2`, `referencia`, `imobiliaria`, `consultor_nome`, `telefone`, `email`: como aparecem, ou `null`.
   - `concelho`, `zona`: como aparecem no anúncio ("T2 em Lumiar, Lisboa" → zona Lumiar, concelho Lisboa).
   - `ano_construcao`: só com um ano escrito no anúncio.
   - `construcao_nova`: `true` só se o anúncio disser "construção nova" ou "novo"; senão `null`.
   - `garagem`: `true` ("Garagem incluída", "Estacionamento: Sim", "Com lugar de garagem"); `false` ("Sem garagem", "Estacionamento: Não"); `null` se o anúncio não diz.
   - `foto_url`: a imagem do anúncio (`https`), ou `null`.
   - **Sem tipologia, preço, concelho ou zona, o anúncio não é gravado.** Vai para "Não consegui ler" no resumo, com o link.
5. **Deduplicar.** Segue `regras/dedup.md`, com as datas `primeira_vez` e `ultima_vez` = agora. Fica com a lista dos imóveis **novos** e **atualizados** nesta rodada.
6. **Match.** Para cada pesquisa e cada imóvel novo ou atualizado, aplica `regras/criterios.md`.
   - Ignora os pares que já estão em `contactos.json` (mesmo comprador e mesmo imóvel).
   - Fica com os que **entram** (✅) ou ficam **a confirmar** (⚠️).
7. **Mensagens.** Para cada par, escreve o texto e as ligações com `regras/mensagens.md`.
8. **Gravar.**
   - Escreve `imoveis.json` e `anuncios.json`.
   - Se houver pelo menos um par, escreve também `ultimo-resumo.json`, numerado de 1 em diante.
   - Corre `node scripts/validar-dados.mjs`. Se `ok` for `false`, corrige os erros indicados e corre de novo. **Não avances enquanto não der `ok: true`.**
9. **Avançar.** Corre `node scripts/ler-alertas.mjs --avancar <maior uid> --uidvalidity <uidvalidity> --ignorados <uids separados por vírgula>`.
   - Acrescenta `--com-resumo` se houve pares.
   - Sem ignorados, omite `--ignorados`.
10. **Entregar.**
    - Pedido manual e `rotina-bot`: responde com o resumo.
    - `rotina-email`: grava o resumo em `<dados_dir>/resumo.txt` e corre `node cascas/rotina/enviar-resumo.mjs --assunto "Corretor IA: <N> imóveis" --texto-ficheiro <dados_dir>/resumo.txt`.
    - Se houve e-mails mas nenhum par, o pedido manual responde `Li <N> alertas; nenhum imóvel novo serve aos seus compradores.` e as rotinas ficam em silêncio.

## Formato do resumo

```text
🏠 Corretor IA · <dia/mês> às <hora> · <N> imóveis para <M> compradores

Ana · T2 até 400.000 € · Lumiar, Telheiras · com garagem
1. ✅ T2 Lumiar · 395.000 € · Idealista · ref. LUM-101
   Rui (Casas Demo Lisboa)
   WhatsApp: <ligação wa.me>
   Mensagem: "Olá, Rui. Tenho um comprador interessado…"
2. ⚠️ T2 Telheiras · 380.000 € · Imovirtual · a confirmar: garagem
   Sofia (Imobiliária Exemplo Norte)
   WhatsApp: <ligação>
   Mensagem: "…"
3. ✅ T2 Telheiras · 370.000 € · Casa Sapo
   Contactar a imobiliária Imobiliária Exemplo Centro: <url do anúncio>

Não consegui ler: <url> (só se houver)
Quando enviar, responda "contactei 1 e 3".
```

- Um bloco por comprador, pela ordem de `compradores.json`. A numeração continua entre blocos e é a de `ultimo-resumo.json`.
- WhatsApp quando o canal é `whatsapp`; `E-mail: <mailto>` quando é `email`.
- Imóvel atualizado leva `(baixou de 395.000 €)` ou `(subiu de …)` depois do preço.

## "Contactei 1 e 3"

1. Lê `ultimo-resumo.json`.
2. Para cada número, acrescenta a `contactos.json` o registo {id, comprador_id, imovel_id, canal, texto, criado_em}.
   - Se o canal do item for `null`, pergunta "por WhatsApp ou por e-mail?".
3. Corre `node scripts/validar-dados.mjs`.
4. Confirma numa linha: `Registado: 1 (Ana, T2 Lumiar) e 3 (Ana, T2 Telheiras).`
5. Número que não existe no último resumo: diz qual e não gravas nada desse número.

## Excel

Pedido do tipo "manda o Excel da Ana":
1. Junta os imóveis que entram ou ficam a confirmar para a pesquisa da Ana, aplicando `regras/criterios.md` a todo o `imoveis.json`.
2. Escreve `<dados_dir>/excel-ana.json`, com uma linha por imóvel e estes campos: comprador, referencia, portal (do anúncio mais barato), tipologia, preco, area_m2, concelho, zona, ano (ano_construcao), garagem, consultor (consultor_nome), imobiliaria, telefone, email, estado_contacto (`Contactado em <data>` ou `Por contactar`), foto_url, link (url do anúncio mais barato).
3. Corre `node scripts/exportar-excel.mjs --entrada <dados_dir>/excel-ana.json --saida <dados_dir>/Ana.xlsx` e entrega o ficheiro.
4. Se `semFoto` > 0, diz quantas fotos não vieram.

## Erros

| O script devolve | Dizes ao corretor | Estado |
|---|---|---|
| `passo: config` (código 2) | "Falta configurar o e-mail." e segues "Primeira vez", passo 2 | não avança |
| `passo: autenticar` (código 3) | "O Gmail recusou a palavra-passe de aplicação. Crie outra em https://myaccount.google.com/apppasswords e cole-a em ~/.corretor-ia/config.env." | não avança |
| `passo: pasta` (código 4) | "Não encontrei a etiqueta Alertas Imóveis. Confirme o nome da etiqueta no Gmail (com acento) e o filtro." | não avança |
| `passo: ligar` ou outro | "Não consegui ligar ao Gmail: <erro>. Tento de novo na próxima rodada." | não avança |
| `validar-dados` com `ok: false` após 3 correções | "Encontrei um problema a gravar os dados e parei para não estragar nada: <primeiro erro>." | não avança |

## Modo C (Mesa do Consultor)

Se o corretor usa a Mesa do Consultor e quer os dados lá, segue `adaptadores/mesa-supabase.md`. As regras de extração, dedup, match e mensagens são as mesmas.
````

- [ ] **Passo 2: `CLAUDE.md` e `AGENTS.md`** (mesmo conteúdo nos dois)

```markdown
# Corretor IA

Este repositório é um agente. Antes de responder a qualquer pedido, lê `SKILL.md` inteiro e segue-o à letra, com as regras em `regras/`.

Se `node scripts/ler-alertas.mjs --testar` falhar por configuração, começa pela secção "Primeira vez" do `SKILL.md`.
```

- [ ] **Passo 3: Frontmatter válido para as 3 plataformas**

Run: `node -e "const k=require('fs').readFileSync('SKILL.md','utf8').split('---')[1].trim().split('\n').map(l=>l.split(':')[0]).join();if(k!=='name,description')throw new Error('chaves: '+k);console.log('frontmatter ok')"`
Expected: `frontmatter ok` (só `name` e `description`, uma chave por linha: formato que o Claude Code, o Codex e as pastas de skills do OpenBot leem).

- [ ] **Passo 4: Gate PT-PT**

Run: `grep -niE "\bvocê\b|\bcelular\b|\barquivo|\btela\b|\busuári|\bcontato|\bplanilha" SKILL.md CLAUDE.md AGENTS.md`
Expected: nenhuma linha.

- [ ] **Passo 5: Commit**

```bash
git add SKILL.md CLAUDE.md AGENTS.md
git commit -m "feat: SKILL.md com a rodada, configuração guiada e formato do resumo

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 10: Cascas de instalação (Claude Code, Codex, OpenBot)

**Files:**
- Create: `cascas/instalar.mjs`, `cascas/claude-codex/LEIAME.md`, `cascas/openbot/LEIAME.md`
- Test: `testes/instalar.test.mjs`

A SKILL instalada é **fina**: aponta para o repositório pelo caminho absoluto. Não usamos symlink porque falha no Windows sem modo de programador.

No OpenBot a skill não vai para a pasta do utilizador: vai para a pasta do agente que o corretor escolher (`~/OpenBot/Agents/<id>/`), em `.claude/skills/` (lida quando o agente corre no Claude Code) e em `.agents/skills/` (lida no Codex). É o mesmo formato das skills que o próprio OpenBot instala, como `openbot-data`.

- [ ] **Passo 1: Teste que falha** — `testes/instalar.test.mjs`

```js
import { describe, it, expect } from 'vitest';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { instalar, remover, skillFina, destinosDe } from '../cascas/instalar.mjs';
import { REPO } from '../scripts/lib/config.mjs';

describe('instalar', () => {
  it.each([['claude', '.claude'], ['codex', '.codex']])('escreve a SKILL fina para %s', (d, pasta) => {
    const casa = mkdtempSync(join(tmpdir(), 'cia-casa-'));
    const [f] = instalar(d, { casa });
    expect(f).toBe(join(casa, pasta, 'skills', 'corretor-ia', 'SKILL.md'));
    const t = readFileSync(f, 'utf8');
    expect(t).toMatch(/^---\nname: corretor-ia\n/);
    expect(t).toContain(join(REPO, 'SKILL.md'));
    remover(d, { casa });
    expect(existsSync(f)).toBe(false);
  });
  it('no OpenBot escreve nas duas pastas de skills do agente', () => {
    const agente = mkdtempSync(join(tmpdir(), 'cia-agente-'));
    const fs = instalar('openbot', { agente });
    expect(fs).toEqual([
      join(agente, '.claude', 'skills', 'corretor-ia', 'SKILL.md'),
      join(agente, '.agents', 'skills', 'corretor-ia', 'SKILL.md'),
    ]);
    for (const f of fs) expect(readFileSync(f, 'utf8')).toContain(join(REPO, 'SKILL.md'));
    remover('openbot', { agente });
    for (const f of fs) expect(existsSync(f)).toBe(false);
  });
  it('OpenBot sem pasta do agente é recusado', () => expect(() => destinosDe('openbot', {})).toThrow(/--agente/));
  it('recusa destino desconhecido', () => expect(() => destinosDe('outro', { casa: '/x' })).toThrow(/claude, codex ou openbot/));
  it('a SKILL fina tem só name e description', () => {
    const fm = skillFina('/repo').split('---')[1].trim().split('\n');
    expect(fm.map((l) => l.split(':')[0])).toEqual(['name', 'description']);
  });
});
```

- [ ] **Passo 2: Correr e ver falhar**

Run: `npx vitest run testes/instalar.test.mjs`
Expected: FAIL, módulo inexistente.

- [ ] **Passo 3: Implementar** — `cascas/instalar.mjs`

```js
#!/usr/bin/env node
// Instala a SKILL do Corretor IA no Claude Code, no Codex ou num agente do OpenBot.
// Uso: node cascas/instalar.mjs --destino claude|codex [--remover]
//      node cascas/instalar.mjs --destino openbot --agente <pasta do agente> [--remover]
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO } from '../scripts/lib/config.mjs';

const PASTAS = { claude: '.claude', codex: '.codex' };
const DESCRICAO = 'Corretor IA da ZX LAB. Lê os alertas de imóveis do e-mail, cruza-os com os compradores e prepara a mensagem para o consultor de cada anúncio. Usar quando o corretor pedir novidades ou imóveis novos, falar de compradores ou alertas, disser "contactei", pedir o Excel de um comprador ou pedir para configurar o Corretor IA.';

export function destinosDe(destino, { casa = homedir(), agente } = {}) {
  if (destino === 'openbot') {
    if (!agente) throw new Error('No OpenBot indica a pasta do agente com --agente');
    return ['.claude', '.agents'].map((p) => join(agente, p, 'skills', 'corretor-ia', 'SKILL.md'));
  }
  if (!PASTAS[destino]) throw new Error('Destino tem de ser claude, codex ou openbot');
  return [join(casa, PASTAS[destino], 'skills', 'corretor-ia', 'SKILL.md')];
}

export function skillFina(repo = REPO) {
  return `---\nname: corretor-ia\ndescription: ${DESCRICAO}\n---\n\n# Corretor IA\n\nAs instruções completas estão em \`${join(repo, 'SKILL.md')}\`. Lê esse ficheiro inteiro antes de responder e segue-o à letra, com as regras da pasta \`${join(repo, 'regras')}\`.\n\nTodos os comandos correm a partir da pasta \`${repo}\`. Exemplo: \`cd "${repo}" && node scripts/ler-alertas.mjs\`.\n`;
}

export function instalar(destino, { casa = homedir(), agente, repo = REPO } = {}) {
  const fs = destinosDe(destino, { casa, agente });
  for (const f of fs) {
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, skillFina(repo));
  }
  return fs;
}

export function remover(destino, { casa = homedir(), agente } = {}) {
  for (const f of destinosDe(destino, { casa, agente })) rmSync(dirname(f), { recursive: true, force: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const valor = (flag) => (a.includes(flag) ? a[a.indexOf(flag) + 1] : undefined);
  const destino = valor('--destino');
  const agente = valor('--agente');
  try {
    if (a.includes('--remover')) { remover(destino, { agente }); console.log(`Corretor IA removido do ${destino}.`); }
    else console.log(`Corretor IA instalado em:\n${instalar(destino, { agente }).join('\n')}`);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
```

- [ ] **Passo 4: Correr e ver passar**

Run: `npx vitest run testes/instalar.test.mjs`
Expected: PASS.

- [ ] **Passo 5: LEIAMEs**

`cascas/claude-codex/LEIAME.md`:

````markdown
# Claude Code e Codex

Na pasta do repositório, o agente já funciona: o Claude Code lê `CLAUDE.md` e o Codex lê `AGENTS.md`, e os dois apontam para `SKILL.md`.

Para usar o Corretor IA a partir de qualquer pasta:

```bash
node cascas/instalar.mjs --destino claude
node cascas/instalar.mjs --destino codex
```

Para remover: o mesmo comando com `--remover`.
````

`cascas/openbot/LEIAME.md`:

````markdown
# OpenBot e Grok Bot

## OpenBot (openbot.run)

1. Escolher o agente do OpenBot que vai receber o Corretor IA. Cada agente tem uma pasta em `~/OpenBot/Agents/`.
2. Instalar a skill nessa pasta:

   ```bash
   node cascas/instalar.mjs --destino openbot --agente "<pasta do agente>"
   ```

   A skill fica em `.claude/skills/corretor-ia/` (para o agente a correr no Claude Code) e em `.agents/skills/corretor-ia/` (no Codex), dentro da pasta do agente.
3. No OpenBot, abrir a aba Routines e criar uma rotina para esse agente:
   - horário personalizado `0 9,18 * * *` (9h e 18h, na hora do computador);
   - entrega no WhatsApp ou no Telegram do corretor, pelo conector do OpenBot;
   - instrução: `Faz a rodada do Corretor IA em modo rotina-bot.`
4. Carregar em "Run now" na rotina e confirmar que o resumo chega.

Quando não há novidades, o agente responde `[[no-update]]` e o OpenBot não entrega nada. A rotina só corre com o OpenBot aberto num computador ligado.

Formato conferido no OpenBot instalado em 09/Dez/26: pastas de skills do agente, Rotinas por horário e a dica `[[no-update]]` da própria rotina.

## Grok Bot

O formato de instalação no Grok Bot é confirmado na documentação atual dele durante a implementação, não de memória.
````

- [ ] **Passo 6: Commit**

```bash
git add cascas/instalar.mjs cascas/claude-codex cascas/openbot testes/instalar.test.mjs
git commit -m "feat: instalador da skill para Claude Code, Codex e OpenBot

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 11: Rotina diária (agendador do sistema + resumo por e-mail) — D2

**Files:**
- Create: `cascas/rotina/agendar.mjs`, `cascas/rotina/enviar-resumo.mjs`, `cascas/rotina/LEIAME.md`
- Test: `testes/rotina.test.mjs`

- [ ] **Passo 1: Teste que falha** — `testes/rotina.test.mjs`

```js
import { describe, it, expect } from 'vitest';
import nodemailer from 'nodemailer';
import { enviarResumo } from '../cascas/rotina/enviar-resumo.mjs';
import { comandoRodada, linhasCrontab, comandosSchtasks, juntarCrontab } from '../cascas/rotina/agendar.mjs';

describe('enviarResumo', () => {
  it('envia sempre para o próprio IMAP_USER', async () => {
    const t = nodemailer.createTransport({ jsonTransport: true });
    const r = await enviarResumo({ IMAP_USER: 'ana@exemplo.pt', IMAP_PASS: 'x', SMTP_HOST: 'h', SMTP_PORT: 465 }, { assunto: 'Corretor IA: 2 imóveis', texto: 'olá', transporte: t });
    expect(r.para).toBe('ana@exemplo.pt');
    const m = JSON.parse(r.mensagem);
    expect(m.to[0].address).toBe('ana@exemplo.pt');
    expect(m.subject).toBe('Corretor IA: 2 imóveis');
  });
  it('recusa texto vazio', async () => {
    await expect(enviarResumo({ IMAP_USER: 'a@exemplo.pt' }, { assunto: 'x', texto: ' ', transporte: {} })).rejects.toThrow(/vazio/);
  });
});

describe('agendar', () => {
  it('comando do Claude e do Codex', () => {
    expect(comandoRodada('claude')).toContain('claude -p "Faz a rodada do Corretor IA em modo rotina-email."');
    expect(comandoRodada('claude')).toContain('--permission-mode acceptEdits');
    expect(comandoRodada('codex')).toContain('codex exec -s workspace-write -c sandbox_workspace_write.network_access=true');
  });
  it('crontab com marcador, PATH e as duas horas', () => {
    const l = linhasCrontab('claude', { repo: '/r', casa: '/h', path: '/usr/bin:/bin' });
    expect(l).toHaveLength(1);
    expect(l[0]).toMatch(/^0 9,18 \* \* \* cd "\/r" && PATH="\/usr\/bin:\/bin" claude -p .* >> "\/h\/\.corretor-ia\/rotina\.log" 2>&1 # corretor-ia$/);
  });
  it('juntarCrontab troca as linhas antigas e mantém as do corretor', () => {
    const antigo = 'MAILTO=""\n0 1 * * * backup\n0 9,18 * * * velho # corretor-ia\n';
    expect(juntarCrontab(antigo, ['NOVA # corretor-ia'])).toBe('MAILTO=""\n0 1 * * * backup\nNOVA # corretor-ia\n');
    expect(juntarCrontab(antigo, [])).toBe('MAILTO=""\n0 1 * * * backup\n');
  });
  it('schtasks cria duas tarefas diárias', () => {
    const c = comandosSchtasks('codex', { repo: 'C:\\r', casa: 'C:\\h' });
    expect(c.map((x) => x[1])).toEqual([
      expect.arrayContaining(['/Create', '/TN', 'CorretorIA-09', '/SC', 'DAILY', '/ST', '09:00', '/F']),
      expect.arrayContaining(['/Create', '/TN', 'CorretorIA-18', '/SC', 'DAILY', '/ST', '18:00', '/F']),
    ]);
  });
});
```

- [ ] **Passo 2: Correr e ver falhar**

Run: `npx vitest run testes/rotina.test.mjs`
Expected: FAIL, módulos inexistentes.

- [ ] **Passo 3: Implementar** — `cascas/rotina/enviar-resumo.mjs`

```js
#!/usr/bin/env node
// Envia o resumo da rodada por e-mail ao próprio corretor (destinatário fixo = IMAP_USER).
// Uso: node cascas/rotina/enviar-resumo.mjs --assunto "<assunto>" --texto-ficheiro <ficheiro> [--simular]
// --simular monta a mensagem e imprime-a sem enviar nada.
import nodemailer from 'nodemailer';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { carregarConfig } from '../../scripts/lib/config.mjs';

export async function enviarResumo(cfg, { assunto, texto, transporte }) {
  if (!texto || !texto.trim()) throw new Error('Resumo vazio: nada a enviar');
  if (!cfg.IMAP_USER) throw new Error('Falta IMAP_USER em ~/.corretor-ia/config.env');
  const t = transporte ?? nodemailer.createTransport({ host: cfg.SMTP_HOST, port: cfg.SMTP_PORT, secure: cfg.SMTP_PORT === 465, auth: { user: cfg.IMAP_USER, pass: cfg.IMAP_PASS } });
  const info = await t.sendMail({ from: cfg.IMAP_USER, to: cfg.IMAP_USER, subject: assunto, text: texto });
  return { enviado: !transporte?.options?.jsonTransport, para: cfg.IMAP_USER, id: info.messageId ?? null, mensagem: info.message ?? null };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const val = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : null);
  try {
    const cfg = carregarConfig();
    const transporte = a.includes('--simular') ? nodemailer.createTransport({ jsonTransport: true }) : undefined;
    const r = await enviarResumo(cfg, { assunto: val('--assunto') ?? 'Corretor IA', texto: readFileSync(val('--texto-ficheiro'), 'utf8'), transporte });
    console.log(JSON.stringify(r));
  } catch (e) { console.log(JSON.stringify({ erro: e.message })); process.exitCode = 1; }
}
```

- [ ] **Passo 4: Implementar** — `cascas/rotina/agendar.mjs`

```js
#!/usr/bin/env node
// Agenda as rodadas às 9h e às 18h (hora do computador) com o agendador do sistema.
// Uso: node cascas/rotina/agendar.mjs --motor claude|codex [--remover] [--mostrar]
// Mac e Linux: crontab, com as linhas marcadas "# corretor-ia". Windows: schtasks (CorretorIA-09 e CorretorIA-18).
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO } from '../../scripts/lib/config.mjs';

const MARCA = '# corretor-ia';
const PEDIDO = 'Faz a rodada do Corretor IA em modo rotina-email.';

export function comandoRodada(motor) {
  if (motor === 'claude') return `claude -p "${PEDIDO}" --permission-mode acceptEdits --allowedTools "Bash(node:*),Read,Write,Edit"`;
  if (motor === 'codex') return `codex exec -s workspace-write -c sandbox_workspace_write.network_access=true "${PEDIDO}"`;
  throw new Error('Motor tem de ser claude ou codex');
}

export function linhasCrontab(motor, { repo = REPO, casa = homedir(), path = process.env.PATH } = {}) {
  return [`0 9,18 * * * cd "${repo}" && PATH="${path}" ${comandoRodada(motor)} >> "${join(casa, '.corretor-ia', 'rotina.log')}" 2>&1 ${MARCA}`];
}

export function juntarCrontab(atual, novas) {
  const mantidas = atual.split('\n').filter((l) => l.trim() && !l.endsWith(MARCA));
  return `${[...mantidas, ...novas].join('\n')}\n`;
}

export function comandosSchtasks(motor, { repo = REPO, casa = homedir() } = {}) {
  const log = join(casa, '.corretor-ia', 'rotina.log');
  const tr = `cmd /c cd /d "${repo}" && ${comandoRodada(motor)} >> "${log}" 2>&1`;
  return ['09', '18'].map((h) => ['schtasks', ['/Create', '/TN', `CorretorIA-${h}`, '/TR', tr, '/SC', 'DAILY', '/ST', `${h}:00`, '/F']]);
}

function crontabAtual() {
  try { return execFileSync('crontab', ['-l'], { encoding: 'utf8' }); } catch { return ''; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const motor = a[a.indexOf('--motor') + 1];
  const remover = a.includes('--remover');
  const mostrar = a.includes('--mostrar');
  try {
    if (process.platform === 'win32') {
      const cmds = remover ? ['09', '18'].map((h) => ['schtasks', ['/Delete', '/TN', `CorretorIA-${h}`, '/F']]) : comandosSchtasks(motor);
      for (const [bin, args] of cmds) { if (mostrar) console.log(bin, args.join(' ')); else execFileSync(bin, args, { stdio: 'inherit' }); }
    } else {
      const novo = juntarCrontab(crontabAtual(), remover ? [] : linhasCrontab(motor));
      if (mostrar) console.log(novo);
      else execFileSync('crontab', ['-'], { input: novo });
    }
    if (!mostrar) console.log(remover ? 'Rotina removida.' : 'Rotina agendada para as 9h e as 18h (hora do computador). Só corre com o computador ligado.');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
```

- [ ] **Passo 5: Correr e ver passar**

Run: `npx vitest run testes/rotina.test.mjs`
Expected: PASS. Se a nodemailer 10.6.5 mudou `createTransport` ou `jsonTransport`, confirmar no `node_modules/nodemailer/README.md` e ajustar.

- [ ] **Passo 6: Conferir sem agendar nada**

Run: `node cascas/rotina/agendar.mjs --motor claude --mostrar`
Expected: imprime o crontab atual mais uma linha `# corretor-ia`; o crontab real não muda (`crontab -l | grep -c corretor-ia` = 0).

- [ ] **Passo 7: `cascas/rotina/LEIAME.md`**

````markdown
# Rotina no computador

```bash
node cascas/rotina/agendar.mjs --motor claude    # ou --motor codex
node cascas/rotina/agendar.mjs --remover
```

- As rodadas correm às 9h e às 18h, na hora do computador. Só correm com o computador ligado; o mesmo vale para a Rotina do OpenBot (`cascas/openbot/`).
- O resumo chega por e-mail ao próprio Gmail configurado. Sem novidades, não chega nada.
- O registo fica em `~/.corretor-ia/rotina.log`.
- No Mac, a primeira execução pode pedir autorização de acesso a ficheiros para o `cron`: Definições do Sistema → Privacidade e Segurança → Acesso total ao disco.
````

- [ ] **Passo 8: Commit**

```bash
git add cascas/rotina testes/rotina.test.mjs
git commit -m "feat: rotina diária com resumo por e-mail ao próprio corretor

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 12: Adaptador do modo C (`adaptadores/mesa-supabase.md`)

**Files:**
- Create: `adaptadores/mesa-supabase.md`

- [ ] **Passo 1: Escrever o adaptador**

````markdown
# Modo C: gravar na Mesa do Consultor (Supabase)

Use só se o corretor já tem a Mesa do Consultor dele a funcionar. A rodada é igual (extração, dedup, match e mensagens com as mesmas regras); muda só onde os dados ficam.

## Configuração

Acrescentar a `~/.corretor-ia/config.env`:

```env
MODO=mesa
SUPABASE_URL=https://<projeto>.supabase.co
SUPABASE_ANON_KEY=<chave anon do projeto da Mesa>
MESA_EMAIL=<e-mail de login na Mesa>
MESA_PASSWORD=<palavra-passe da Mesa>
```

Estes valores são do corretor e nunca entram no repositório.

## Chamadas

Todas as chamadas levam os cabeçalhos `apikey: <SUPABASE_ANON_KEY>` e `Authorization: Bearer <access_token>`. Faz cada chamada com um `node -e` que lê o `config.env` através de `scripts/lib/config.mjs` e usa `fetch`; nunca escrevas a palavra-passe na linha de comando.

1. **Login:** `POST {SUPABASE_URL}/auth/v1/token?grant_type=password` com `{ "email": MESA_EMAIL, "password": MESA_PASSWORD }`. Fica com `access_token`.
2. **Novo comprador:** `POST /rest/v1/rpc/criar_comprador` com os campos `p_nome`, `p_contacto`, `p_tipologia`, `p_preco_max`, `p_zonas`, `p_garagem_obrigatoria` e `p_menos_de_anos`.
3. **Foto** (opcional):
   - descarrega a imagem do anúncio;
   - só segue se for JPEG com até 5 MB;
   - faz `POST /storage/v1/object/fotos/<uuid>.jpg` com `Content-Type: image/jpeg` e `x-upsert: false`.

   O caminho é `<uuid>.jpg`. Outro formato fica sem foto (`foto_caminho` null).
4. **Cada anúncio:** `POST /rest/v1/rpc/registar_anuncio` com estes campos:
   - `p_url`, `p_referencia`, `p_imobiliaria`, `p_tipologia`;
   - `p_preco`, `p_area`, `p_concelho`, `p_zona`, `p_ano`;
   - `p_nova`, `p_garagem`;
   - `p_consultor`, `p_telefone`, `p_email`;
   - `p_foto_caminho`.

   A resposta é `[{ imovel_id, estado }]`, com `estado` igual a `novo`, `ligado` ou `atualizado`. A Mesa faz o dedup no servidor, com a mesma chave de `regras/dedup.md`. Usa o `estado` dela para saber se o imóvel é novo ou atualizado.
5. **Match:**
   - lê as pesquisas com `GET /rest/v1/pesquisas?select=*`;
   - aplica `regras/criterios.md`.
6. **Contactei:** `POST /rest/v1/contactos` com `{ comprador_id, imovel_id, canal, texto }`.
7. **Fim da rodada:** `PATCH /rest/v1/pesquisas?id=eq.<id>` com `{ "ultima_atualizacao": <agora> }`. A Mesa não usa `novos_desde` para o agente; deixa-o como está.

## Portais

A Mesa só aceita `Imovirtual`, `Casa Sapo`, `CasaYes` e `Outro`. Os anúncios do Idealista e do Supercasa vão como `Outro`, a não ser que o corretor tenha aplicado na Mesa dele uma migração que acrescente esses portais.

## Estado

O `estado.json` (último UID) continua local, em `dados/`. Os outros ficheiros de `dados/` não são usados no modo C.
````

- [ ] **Passo 2: Conferir os nomes contra a Mesa**

Run: `grep -n "create or replace function public.criar_comprador\|create or replace function public.registar_anuncio" -A 20 "/Users/rcastrodigital/Cliente X/pesquisa-imoveis/supabase/migrations/"*.sql | grep -o "p_[a-z_]*" | sort -u`
Expected: os parâmetros listados acima e nenhum outro. Se aparecer `ultima_atualizacao` com outro nome em `pesquisas`, corrigir o passo 7.

- [ ] **Passo 3: Commit**

```bash
git add adaptadores/
git commit -m "docs: adaptador do modo C para a Mesa do Consultor

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 13: README e LICENSE

**Files:**
- Create: `README.md`, `LICENSE`

- [ ] **Passo 1: `README.md`**

````markdown
# Corretor IA

Agente da ZX LAB para corretores e consultores imobiliários em Portugal. Lê os alertas de imóveis que os portais enviam para o seu e-mail, cruza-os com os seus compradores e deixa a mensagem pronta para o consultor de cada anúncio. Quem envia é sempre o corretor.

Funciona com **Claude Code e Codex**, num agente do OpenBot ou no Grok Bot, e como rotina diária. Corre em Mac, Windows e Linux.

## Instalar

```bash
gh repo clone zxmarketingdigital/corretor-ia && cd corretor-ia && claude
```

Quem usa o Codex troca `claude` por `codex`. A seguir, diga "configurar o Corretor IA" e o agente guia o resto, um passo de cada vez:
1. Node e dependências;
2. Gmail e etiqueta;
3. alertas nos portais;
4. compradores;
5. onde receber os resumos;
6. primeira rodada.

## O que faz numa rodada

1. Lê os e-mails novos da etiqueta `Alertas Imóveis`.
2. Junta o mesmo imóvel quando aparece em vários portais.
3. Para cada comprador, marca cada imóvel como ✅ entra, ⚠️ a confirmar (falta o ano ou a garagem) ou fora.
4. Mostra o resumo com as ligações de WhatsApp ou e-mail já com o texto.
5. Quando responde "contactei 1 e 3", regista os contactos.

Também gera o Excel de um comprador, com a foto de cada imóvel ("manda o Excel da Ana").

## Importante

- **A palavra-passe de aplicação do Gmail dá acesso à caixa inteira.** O Corretor IA só lê a etiqueta `Alertas Imóveis`. A palavra-passe fica em `~/.corretor-ia/config.env`, fora desta pasta, e pode ser revogada a qualquer momento em https://myaccount.google.com/apppasswords.
- **A rotina só corre com o computador ligado**, também no OpenBot. Para correr sempre, use um computador que fica ligado.
- O agente nunca envia mensagens por si e nunca inventa dados: o que o alerta não diz fica em branco.
- Os imóveis vêm só dos alertas por e-mail; o agente não visita os sites dos portais.

## Funciona com o Codex do ChatGPT?

Sim. Abra a pasta com `codex` em vez de `claude`; o Codex lê `AGENTS.md`, que aponta para as mesmas instruções.

## Suporte

https://suporte.zxlab.com.br/hub · contato@zxlab.com.br

© ZX LAB
````

Nota: `contato@zxlab.com.br` é o endereço real da ZX LAB e fica como está; o gate de PT-PT exclui esta linha.

- [ ] **Passo 2: `LICENSE`**

```text
Copyright (c) 2026 ZX LAB. Todos os direitos reservados.

É concedida a cada aluno da ZX LAB uma licença pessoal e intransmissível para usar e adaptar este software na sua própria atividade.
Não é permitido revender, redistribuir ou publicar este software, no todo ou em parte, sem autorização escrita da ZX LAB.

O SOFTWARE É FORNECIDO "TAL COMO ESTÁ", SEM GARANTIAS DE QUALQUER TIPO.
```

- [ ] **Passo 3: Gates de copy do README**

Run:
```bash
grep -c "Claude Code e Codex" README.md
grep -in "seu mac\|no mac\b\|via mac\b\|instalado no mac" README.md SKILL.md cascas/*/LEIAME.md
grep -niE "\bvocê\b|\bcelular\b|\barquivo|\btela\b|\busuári|\bplanilha" README.md
grep -ni "contato" README.md | grep -v "contato@zxlab.com.br"
```
Expected: `1` ou mais; as outras três sem linhas.

- [ ] **Passo 4: Commit**

```bash
git add README.md LICENSE
git commit -m "docs: README em PT-PT e licença ZX LAB

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tarefa 14: Review do código em loop

- [ ] **Passo 1:** Rodar o `luna-review` em background sobre todos os scripts. Passar no `--contexto`:
  - que é código público para alunos;
  - que segredo só existe em `~/.corretor-ia/config.env`;
  - que o UID só avança depois de `validar-dados`;
  - que `enviar-resumo` tem destinatário fixo.

  ```bash
  luna-review --file scripts/ler-alertas.mjs --file scripts/exportar-excel.mjs --file scripts/validar-dados.mjs --file scripts/lib/config.mjs --file scripts/lib/chaves.mjs --file cascas/instalar.mjs --file cascas/rotina/agendar.mjs --file cascas/rotina/enviar-resumo.mjs --contexto "<contexto acima + achados já resolvidos>"
  ```
- [ ] **Passo 2:** Corrigir cada ALTO e cada MÉDIO, ou registar o falso positivo com o motivo. Depois:
  - `npm test`;
  - commit WIP com os achados na mensagem;
  - `zx-handoff nota "passada N …" --proximo "<comando da passada N+1>"`.
- [ ] **Passo 3:** Repetir até 0 ALTO. O teto é de 6 passadas, e o freio de convergência das regras ZX vale.
- [ ] **Passo 4:** O commit final cita o veredito literal, por exemplo `luna-review passada 3 (gpt-6-luna): 0 ALTO / 1 MÉDIO`.

---

### Tarefa 15: Gates de publicação e repo GitHub privado (D9)

- [ ] **Passo 1: Scan de segredo como gate**

```bash
hits=$(git ls-files -z -- . ':!docs/superpowers/plans' | xargs -0 grep -lIE 'aact_(prod|hml)_|sk-[A-Za-z0-9]{20}|sk_live_|whsec_|xox[bap]-|AKIA[0-9A-Z]{16}|service_role|eyJhbGciOi|Bearer [A-Za-z0-9_-]{30}'); [ -z "$hits" ] || { echo "SEGREDO? $hits"; exit 1; }; echo "scan limpo"
```
Expected: `scan limpo`.

- [ ] **Passo 2: Gate de créditos** (nomes lidos da equipa, nunca escritos à mão aqui)

```bash
python3 - <<'EOF'
import json, subprocess, os
d = json.load(open(os.path.expanduser('~/.zxlab-mission-control/equipe-contatos.json')))
pessoas = d.values() if isinstance(d, dict) else d
nomes = set()
for p in pessoas:
    if isinstance(p, dict) and p.get('nome') and 'rafael' not in p['nome'].lower():
        nomes.update(w for w in p['nome'].split() if len(w) > 3)
achados = []
for n in sorted(nomes):
    r = subprocess.run(['git', 'grep', '-Iil', n], capture_output=True, text=True)
    if r.stdout.strip(): achados.append((n, r.stdout.split()))
    if n.lower() in subprocess.run(['git', 'log', '--format=%an %ae %B'], capture_output=True, text=True).stdout.lower(): achados.append((n, ['git log']))
print('créditos ok' if not achados else achados)
EOF
```
Expected: `créditos ok`. Se a estrutura do JSON for outra, adaptar a leitura e não o critério.

- [ ] **Passo 3: Criar o repo PRIVADO**

```bash
zx-repo-nascer ~/projetos/corretor-ia --dry-run
```
Conferir na saída que o dono é `zxmarketingdigital`. Se for, correr de novo sem `--dry-run` e com `--yes`. Se o helper criar noutra conta, usar `gh repo create zxmarketingdigital/corretor-ia --private --source . --push` (o scan de segredo do Passo 1 já cobriu o histórico).

- [ ] **Passo 4: Confirmar no remoto**

```bash
zx-run-verificado --git-push --repo ~/projetos/corretor-ia --remote origin --branch main
gh repo view zxmarketingdigital/corretor-ia --json visibility -q .visibility
```
Expected: exit 0, e depois `PRIVATE`.

---

### Tarefa 16: E2E — a mesma rodada nas 3 formas de uso

Critério: 0 críticos (❌↔✅) e 0 erros no `avaliar`, nas rodadas 1 e 2 e na repetição, em cada plataforma. Os avisos de mensagem são lidos um a um.

- [ ] **Passo 1: Preparar**

```bash
npm run gerar
mkdir -p testes/.e2e && cp testes/config-teste.env.exemplo testes/.e2e/config-teste.env
```

- [ ] **Passo 2: Servidor da rodada 1** (em background, porta 1143)

```bash
node testes/ferramentas/servidor-imap.mjs --porta 1143 --dir testes/emails-gerados/rodada-1
```
Expected: `… 5 e-mails em "Alertas Imóveis"`.

- [ ] **Passo 3: Claude Code, rodada 1**

```bash
node testes/ferramentas/semear.mjs --dados testes/.e2e/claude
CORRETOR_IA_CONFIG=testes/.e2e/config-teste.env DADOS_DIR=testes/.e2e/claude claude -p "Há imóveis novos?" --permission-mode acceptEdits --allowedTools "Bash(node:*),Read,Write,Edit"
node testes/ferramentas/avaliar.mjs --dados testes/.e2e/claude --rodada 1
```
Expected: `"ok": true`, `"itens": 10`.

- [ ] **Passo 4: Codex, rodada 1**

```bash
node testes/ferramentas/semear.mjs --dados testes/.e2e/codex
CORRETOR_IA_CONFIG=testes/.e2e/config-teste.env DADOS_DIR=testes/.e2e/codex codex exec -s workspace-write -c sandbox_workspace_write.network_access=true "Há imóveis novos?" < /dev/null
node testes/ferramentas/avaliar.mjs --dados testes/.e2e/codex --rodada 1
```
Expected: `"ok": true`. Conferir também `git status`: o Codex sai com 0 mesmo quando aborta.

- [ ] **Passo 5: OpenBot, rodada 1**

Criar no OpenBot um agente de teste chamado `corretor-ia-teste`, com "Local scripts" ligado (sem isso a CLI não o encontra). A pasta dele fica em `~/OpenBot/Agents/`.

```bash
node cascas/instalar.mjs --destino openbot --agente "$HOME/OpenBot/Agents/<pasta do corretor-ia-teste>"
node /Applications/OpenBot.app/Contents/Resources/cli/openbot-cli.mjs list | grep corretor-ia-teste
node testes/ferramentas/semear.mjs --dados testes/.e2e/openbot
node /Applications/OpenBot.app/Contents/Resources/cli/openbot-cli.mjs run corretor-ia-teste "Em cada comando usa CORRETOR_IA_CONFIG=$PWD/testes/.e2e/config-teste.env e DADOS_DIR=$PWD/testes/.e2e/openbot. Há imóveis novos?" --wait --timeout 30m
node testes/ferramentas/avaliar.mjs --dados testes/.e2e/openbot --rodada 1
```
Expected: `"ok": true`. A CLI sai com 3 quando o agente fica à espera de uma pessoa e com 4 em timeout; nos dois casos a rodada não conta. Registar no commit o modelo do agente (Claude Code ou Codex).

- [ ] **Passo 6: Rodada 2.** Parar o servidor e subir de novo com as duas rodadas:

```bash
node testes/ferramentas/servidor-imap.mjs --porta 1143 --dir testes/emails-gerados/rodada-1 --dir testes/emails-gerados/rodada-2
```
Repetir os comandos de rodada das 3 plataformas, com as mesmas pastas de dados e **sem** semear. Avaliar com `--rodada 2`.
Expected: `ok: true` e `itens: 2` (A01 atualizado e A20 "contactar a imobiliária").

- [ ] **Passo 7: Repetição sem novidades.** Correr a rodada outra vez nas 3 plataformas.
Expected:
- a resposta é "Sem imóveis novos desde …";
- `avaliar --rodada 2` continua `ok: true`, sem duplicados (as contagens de imóveis e anúncios do gabarito batem).

- [ ] **Passo 8: Contactei.** Em cada plataforma, pedir `contactei 1`.
Expected: `avaliar --rodada 2 --contactos 1` dá `ok: true`.

- [ ] **Passo 9: Modo rotina.** Correr `node cascas/rotina/enviar-resumo.mjs --simular --assunto teste --texto-ficheiro testes/.e2e/claude/resumo.txt` depois de uma rodada em modo `rotina-email` com o servidor de teste.
Expected: JSON com `para` igual a `IMAP_USER` e nada enviado.

- [ ] **Passo 10: Se alguma plataforma falhar:**
  1. Ler o crítico ou o erro.
  2. Endurecer a regra em `regras/` ou em `SKILL.md`; nunca passar a lógica de match para script.
  3. Voltar a correr as 3 plataformas desde o Passo 2.
  4. Se 3 voltas seguidas não reduzirem os erros, parar e levar o diagnóstico ao Rafael.

- [ ] **Passo 11: Limpar**
  - `node cascas/instalar.mjs --destino openbot --agente "<pasta do corretor-ia-teste>" --remover` e apagar o agente de teste no OpenBot;
  - parar o servidor IMAP pelo PID (nunca `pkill` largo);
  - commit das regras endurecidas, com a tabela plataforma × rodada × resultado na mensagem.

---

### Tarefa 17: Instalação do zero, cronometrada

Precisa de um Mac e de um Windows sem o projeto. No Mac serve uma conta de utilizador nova; no Windows, uma VM ou a máquina de um aluno. Sem Windows disponível, a tarefa fica parcial e isso é dito na entrega.

- [ ] **Passo 1:** Na máquina limpa, cronometrar desde `gh repo clone zxmarketingdigital/corretor-ia && cd corretor-ia && claude` até ao primeiro resumo, usando uma caixa Gmail de teste.

  Enquanto o repo for privado, a conta GitHub de teste precisa de acesso, ou usa-se o zip do repo.
- [ ] **Passo 2:** Anotar cada passo em que o corretor travou e corrigir o texto do `SKILL.md`.
- [ ] **Passo 3:** Aceite: menos de 30 minutos nas duas máquinas. Registar os tempos no `HISTORICO-SESSOES.md`.

---

### Tarefa 18: Corpus real — BLOQUEADA até haver e-mails reais

- [ ] **Passo 1:** Receber de 3 a 5 alertas verdadeiros por portal. Podem vir de duas formas:
  - reencaminhados pelo Rafael ou por um aluno;
  - criados numa caixa de teste, que fica a cargo do Rafael.
- [ ] **Passo 2:** Anonimizar o nome, o telefone e o e-mail do consultor:
  - telefones `+351 900 000 0xx`;
  - e-mails `@exemplo.pt`.

  Guardar em `testes/emails/<portal>/*.eml`.
- [ ] **Passo 3:** Escrever `testes/gabarito-real.json` à mão, com os mesmos campos do gabarito sintético, e um comprador por perfil de alerta.
- [ ] **Passo 4:** Correr a Tarefa 16 com `--dir testes/emails/<portal>`. Cada formato de portal que falhar endurece `SKILL.md`, no passo "Extrair".

---

### Tarefa 19: Publicar para os alunos — GATE: OK explícito do Rafael

- [ ] **Passo 1:** Repetir os gates da Tarefa 15 (segredo e créditos) e da Tarefa 13 (README).
- [ ] **Passo 2:** Mostrar ao Rafael:
  - o resultado da Tarefa 16;
  - o resultado da Tarefa 17;
  - o resultado da Tarefa 18, se já tiver corrido.

  Esperar o OK.
- [ ] **Passo 3:** Com o OK:

  ```bash
  gh repo edit zxmarketingdigital/corretor-ia --visibility public --accept-visibility-change-consequences
  gh repo view zxmarketingdigital/corretor-ia --json visibility -q .visibility
  ```
  Expected: `PUBLIC`.
- [ ] **Passo 4:** Confirmar que o clone anónimo funciona: `cd /tmp && GH_TOKEN= git clone https://github.com/zxmarketingdigital/corretor-ia.git`.

---

## Cobertura da spec

| Spec | Tarefa |
|---|---|
| 3 formas de uso com núcleo único | 9, 10, 11, 16 |
| Dados locais com o schema da Mesa | 6, 9 |
| Só alertas de e-mail, nunca raspar | 9 (regra), 13 (README) |
| Nunca envia | 9 (regra 1), 11 (destinatário fixo, só o próprio corretor) |
| IMAP com palavra-passe de aplicação e aviso | 1, 4, 9 (Primeira vez), 13 |
| Modo C | 12 |
| Rodada de 7 passos, UID só depois de gravar | 4, 6, 9 |
| Situações (IMAP falha, não-alerta, sem contacto, sem novidades, Excel) | 4, 5, 9 |
| Instalação guiada em 6 passos | 9, 17 |
| Gabarito 5 × ~20 com motivo | 7 |
| Mesma rodada nas 3 formas, 0 ❌↔✅ | 16 |
| Scripts testados (etiqueta, UID, sem reprocessar; Excel com foto) | 4, 5 |
| Instalação < 30 min em Mac e Windows | 17 |
| Gates antes de publicar | 13, 15, 19 |
| Corpus real | 18 (bloqueada) |
| Pendência CasaYes no filtro | 9 (filtro do Gmail inclui casayes.pt) |
| Pendência portais no modo C | 12 (Idealista e Supercasa → Outro) |
