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
