# Bitcoin — Análise Mensal (RSI + Fibonacci)

Site estático que analisa o Bitcoin no timeframe **mensal (1M)** e indica se está
em **sobrecompra** ou **sobrevenda** usando dois indicadores clássicos:

- **RSI (14)** — Índice de Força Relativa, suavização de Wilder.
- **Fibonacci Retracement** — calculado a partir do maior topo e do menor fundo
  dos últimos 24 candles mensais (~2 anos).

## Como rodar

Basta abrir o arquivo `index.html` em qualquer navegador moderno — não há build
step nem dependências para instalar.

```bash
# Opção 1 — abrir direto
xdg-open index.html   # Linux
open index.html       # macOS

# Opção 2 — servir com um servidor estático simples
python3 -m http.server 8080
# acesse http://localhost:8080
```

## Fontes

- **Dados de preço**: [Binance Public API](https://binance-docs.github.io/apidocs/spot/en/#kline-candlestick-data)
  (endpoint `/api/v3/klines`, símbolo `BTCUSDT`, intervalo `1M`).
- **Biblioteca de charts**: [TradingView Lightweight Charts](https://tradingview.github.io/lightweight-charts/)
  (via CDN).

## Como interpretar

| RSI           | Significado                                   |
|---------------|-----------------------------------------------|
| `>= 70`       | Sobrecomprado — possível exaustão compradora  |
| `60 – 70`     | Tendência de alta                             |
| `40 – 60`     | Neutro                                        |
| `30 – 40`     | Tendência de baixa                            |
| `<= 30`       | Sobrevendido — possível exaustão vendedora    |

Os níveis de Fibonacci (38,2%, 50%, 61,8%) costumam atuar como suporte ou
resistência importantes.

## Disclaimer

Conteúdo estritamente **educacional**. Nada aqui constitui recomendação
financeira ou de investimento.
