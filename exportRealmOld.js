const Realm = require("realm");
const { createObjectCsvWriter } = require("csv-writer");

// CONFIGURAÇÃO
const realmPath = "./caixa1.realm"; // caminho do arquivo
const OUTPUT = "output.csv";

// Datas do filtro
const dataInicio = new Date("2026-02-01T00:00:00");
const dataFim = new Date("2026-03-22T23:59:59");

const nameCollection = "venda";

// Schema dinâmico (sem precisar definir tudo)
const TransacaoSchema = {
  name: nameCollection,
  properties: {}, // permite leitura dinâmica
};

async function main() {
  const realm = await Realm.open({
  path: realmPath,
});

  console.log("Banco aberto com sucesso!");

  // Query com filtro de data
  const results = realm
    .objects(nameCollection)
    .filtered("criado_em >= $0 AND criado_em <= $1", dataInicio, dataFim);

  console.log(`Registros encontrados: ${results.length}`);

  if (results.length === 0) {
    console.log("Nenhum dado encontrado.");
    return;
  }

  // Descobrir campos dinamicamente
  const sample = results[0];
  const headers = Object.keys(sample.toJSON()).map((key) => ({
    id: key,
    title: key,
  }));

  const csvWriter = createObjectCsvWriter({
    path: OUTPUT,
    header: headers,
  });

  // Converter dados
  const data = results.map((item) => item.toJSON());

  await csvWriter.writeRecords(data);

  console.log("CSV gerado com sucesso:", OUTPUT);

  realm.close();
}

main().catch(console.error);
