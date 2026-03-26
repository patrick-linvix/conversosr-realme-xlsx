# Conversor Realm → XLSX

Exporta **todas as collections** de um banco Realm para um único `.xlsx`,
onde cada collection vira uma aba separada da planilha.

## Estrutura do projeto

```
conversor-realm/
├── index.js
├── package.json
│
├── repository/
│   └── realm-data/          ← coloque o .realm aqui
│       ├── caixa1.realm
│       ├── caixa1.realm.lock        (gerado pelo Realm automaticamente)
│       └── caixa1.realm.management/ (gerado pelo Realm automaticamente)
│
├── logs/                    ← gerado automaticamente
│   └── run_2026-03-26_10h30.log
│
└── result/                  ← gerado automaticamente
    └── export_2026-03-26_10h30.xlsx
```

> **Por que realm-data?**
> O Realm gera arquivos auxiliares (`.lock`, `.management/`) sempre ao lado
> do arquivo `.realm`. Colocando o banco dentro de `repository/realm-data/`,
> todos esses arquivos ficam contidos nessa pasta — o restante do projeto
> permanece limpo.

## Instalação

```bash
npm install
```

## Setup inicial

```bash
# Crie a pasta e coloque seu banco lá
mkdir -p repository/realm-data
cp /caminho/do/seu/caixa1.realm repository/realm-data/
```

## Configuração

Edite o topo do `index.js`:

```js
const REALM_FILE = "caixa1.realm";   // nome do arquivo dentro de realm-data/

const DATA_INICIO = new Date("2026-02-01T00:00:00");
const DATA_FIM    = new Date("2026-03-22T23:59:59");

// null = sem filtro de data (exporta tudo)
const CAMPO_DATA = "criado_em";

// null = exporta TODAS as collections automaticamente
const COLLECTIONS = null;
// const COLLECTIONS = ["venda", "produto"];
```

## Execução

```bash
npm start
```

## O que é gerado no XLSX

| Aba         | Conteúdo                                     |
|-------------|----------------------------------------------|
| `_Resumo`   | Total de registros por collection            |
| `venda`     | Todos os registros da collection `venda`     |
| `produto`   | Todos os registros da collection `produto`   |
| …           | Uma aba por collection encontrada no banco   |

Cada aba inclui cabeçalho azul, linhas alternadas, freeze pane e auto-filter.