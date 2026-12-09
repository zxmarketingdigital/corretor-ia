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
