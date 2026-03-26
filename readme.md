# Conversor Realm → XLSX

Exporta **todas as collections** de um banco Realm para um único arquivo `.xlsx`,
onde cada collection vira uma aba separada da planilha.

## Estrutura gerada

```
conversor-realm/
├── index.js           ← script principal
├── package.json
├── caixa1.realm       ← seu banco (coloque aqui)
│
├── logs/              ← gerado automaticamente
│   ├── run_2026-03-26_10h30.log   ← log de cada execução
│   └── caixa1.realm.lock          ← arquivos auxiliares do Realm
│
└── result/            ← gerado automaticamente
    └── export_2026-03-26_10h30.xlsx  ← resultado final
```

## Instalação

```bash
npm install
```

## Configuração

Edite o topo do `index.js`:

```js
const REALM_PATH  = "./caixa1.realm";   // caminho do arquivo .realm

const DATA_INICIO = new Date("2026-02-01T00:00:00");
const DATA_FIM    = new Date("2026-03-22T23:59:59");

// Campo de data para filtrar. null = sem filtro (exporta tudo)
const CAMPO_DATA = "criado_em";

// null  = exporta TODAS as collections automaticamente
// ["venda", "produto"] = exporta só as listadas
const COLLECTIONS = null;
```

## Execução

```bash
npm start
```

## O que é gerado no XLSX

| Aba         | Conteúdo                                      |
|-------------|-----------------------------------------------|
| `_Resumo`   | Tabela com total de registros por collection  |
| `venda`     | Todos os registros da collection `venda`      |
| `produto`   | Todos os registros da collection `produto`    |
| …           | Uma aba por collection encontrada no banco    |

Cada aba inclui:
- Cabeçalho com fundo azul e texto branco
- Linhas com cores alternadas
- Auto-filter ativado em todas as colunas
- Linha do cabeçalho fixada (freeze pane)
- Largura das colunas ajustada automaticamente