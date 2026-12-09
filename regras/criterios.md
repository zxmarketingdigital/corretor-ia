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
