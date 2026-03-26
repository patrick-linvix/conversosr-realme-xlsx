const Realm = require("realm");
const ExcelJS = require("exceljs");
const path = require("path");
const fs = require("fs");

// ─── CONFIGURAÇÃO ────────────────────────────────────────────────────────────
const REALM_FILE = "T2.realm"; // apenas o nome do arquivo

const DATA_INICIO = new Date("2026-02-01T00:00:00");
const DATA_FIM = new Date("2026-03-22T23:59:59");

// Campo de data usado para filtrar (null = sem filtro)
const CAMPO_DATA = null;

// Collections para exportar (null = exporta TODAS automaticamente)
const COLLECTIONS = null;
// const COLLECTIONS = ["venda", "produto"]; // ou especifique manualmente
// ─────────────────────────────────────────────────────────────────────────────

const REALM_DIR  = "./repository/realm-data"; // banco + arquivos gerados pelo Realm
const LOGS_DIR   = "./logs";                  // logs de execução
const RESULT_DIR = "./result";                // xlsx final

const REALM_PATH = path.join(REALM_DIR, REALM_FILE);

// ─── LOGGER ──────────────────────────────────────────────────────────────────
function criarLogger() {
  fs.mkdirSync(REALM_DIR, { recursive: true });
  fs.mkdirSync(LOGS_DIR, { recursive: true });
  fs.mkdirSync(RESULT_DIR, { recursive: true });

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .slice(0, 19);
  const logFile = path.join(LOGS_DIR, `run_${timestamp}.log`);
  const stream = fs.createWriteStream(logFile, { flags: "a" });

  function log(nivel, msg) {
    const linha = `[${new Date().toISOString()}] [${nivel}] ${msg}`;
    console.log(linha);
    stream.write(linha + "\n");
  }

  return {
    info: (msg) => log("INFO", msg),
    warn: (msg) => log("WARN", msg),
    error: (msg) => log("ERROR", msg),
    fechar: () => stream.end(),
    logFile,
  };
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function nomeArquivoResultado() {
  const agora = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const data = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
  const hora = `${pad(agora.getHours())}h${pad(agora.getMinutes())}`;
  return path.join(RESULT_DIR, `export_${data}_${hora}.xlsx`);
}

function serializarValor(valor) {
  if (valor === null || valor === undefined) return "";
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === "object") return JSON.stringify(valor);
  return valor;
}

function estiloCabecalho(cell) {
  cell.font = { bold: true, color: { argb: "FFFFFFFF" }, name: "Arial", size: 10 };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2E75B6" } };
  cell.alignment = { horizontal: "center", vertical: "middle" };
  cell.border = {
    bottom: { style: "thin", color: { argb: "FF1F4E79" } },
  };
}

function estiloAlternado(row, idx) {
  const cor = idx % 2 === 0 ? "FFDCE6F1" : "FFFFFFFF";
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: cor } };
    cell.font = { name: "Arial", size: 9 };
    cell.alignment = { vertical: "middle", wrapText: false };
  });
}

// ─── LISTAR ARQUIVOS DO REALM-DATA ───────────────────────────────────────────
function listarArquivosRealmData(log) {
  try {
    const arquivos = fs.readdirSync(REALM_DIR);
    if (arquivos.length === 0) {
      log.info("  (pasta realm-data vazia)");
      return;
    }
    arquivos.forEach((f) => {
      const stat = fs.statSync(path.join(REALM_DIR, f));
      const kb = (stat.size / 1024).toFixed(1);
      log.info(`  ${f}  (${kb} KB)`);
    });
  } catch (e) {
    log.warn(`Não foi possível listar realm-data: ${e.message}`);
  }
}

// ─── EXPORTAR UMA COLLECTION ─────────────────────────────────────────────────
async function exportarCollection(realm, nomeCollection, workbook, log) {
  log.info(`Processando collection: ${nomeCollection}`);

  let resultados;
  try {
    if (CAMPO_DATA) {
      resultados = realm
        .objects(nomeCollection)
        .filtered(`${CAMPO_DATA} >= $0 AND ${CAMPO_DATA} <= $1`, DATA_INICIO, DATA_FIM);
    } else {
      resultados = realm.objects(nomeCollection);
    }
  } catch (err) {
    log.warn(`  Não foi possível ler "${nomeCollection}": ${err.message}`);
    return 0;
  }

  const total = resultados.length;
  log.info(`  Registros encontrados: ${total}`);

  if (total === 0) {
    const sheet = workbook.addWorksheet(nomeCollection);
    sheet.addRow(["Nenhum registro encontrado para o período selecionado."]);
    return 0;
  }

  const primario = resultados[0].toJSON();
  const colunas = Object.keys(primario);

  const sheet = workbook.addWorksheet(nomeCollection);
  sheet.properties.defaultRowHeight = 18;

  // Cabeçalho
  sheet.columns = colunas.map((col) => ({
    header: col,
    key: col,
    width: Math.max(col.length + 4, 14),
  }));

  const headerRow = sheet.getRow(1);
  headerRow.height = 22;
  colunas.forEach((_, i) => estiloCabecalho(headerRow.getCell(i + 1)));

  // Dados
  resultados.forEach((item, idx) => {
    const json = item.toJSON();
    const linha = colunas.map((col) => serializarValor(json[col]));
    const row = sheet.addRow(linha);
    estiloAlternado(row, idx);
  });

  // Auto-fit largura baseado nos dados
  colunas.forEach((col, i) => {
    const colRef = sheet.getColumn(i + 1);
    let maxLen = col.length;
    colRef.eachCell({ includeEmpty: false }, (cell) => {
      const len = cell.value ? String(cell.value).length : 0;
      if (len > maxLen) maxLen = len;
    });
    colRef.width = Math.min(maxLen + 2, 60);
  });

  // Freeze pane no cabeçalho
  sheet.views = [{ state: "frozen", xSplit: 0, ySplit: 1 }];

  // Auto-filter
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: colunas.length },
  };

  log.info(`  ✓ Aba "${nomeCollection}" criada com ${total} registros.`);
  return total;
}

// ─── MAIN ────────────────────────────────────────────────────────────────────
async function main() {
  const log = criarLogger();
  log.info("═══════════════════════════════════════════════");
  log.info("  Conversor Realm → XLSX iniciado");
  log.info(`  Banco:   ${path.resolve(REALM_PATH)}`);
  log.info(`  Logs:    ${path.resolve(LOGS_DIR)}`);
  log.info(`  Result:  ${path.resolve(RESULT_DIR)}`);
  if (CAMPO_DATA) {
    log.info(`  Filtro:  ${DATA_INICIO.toISOString()} → ${DATA_FIM.toISOString()}`);
  } else {
    log.info("  Filtro:  nenhum (exportando todos os registros)");
  }
  log.info("═══════════════════════════════════════════════");

  // Verificar se o banco existe antes de abrir
  if (!fs.existsSync(REALM_PATH)) {
    log.error(`Banco não encontrado: ${path.resolve(REALM_PATH)}`);
    log.error(`Coloque o arquivo "${REALM_FILE}" dentro de "${REALM_DIR}/" e tente novamente.`);
    log.fechar();
    process.exit(1);
  }

  let realm;
  try {
    // O Realm gera .lock, .management etc. automaticamente ao lado do .realm
    // Como REALM_PATH aponta para realm-data/, tudo fica contido lá
    realm = await Realm.open({ path: REALM_PATH });
    log.info("Banco Realm aberto com sucesso.");
  } catch (err) {
    log.error(`Erro ao abrir o Realm: ${err.message}`);
    log.fechar();
    process.exit(1);
  }

  // Listar arquivos presentes em realm-data/ (banco + auxiliares gerados)
  log.info(`Arquivos em ${REALM_DIR}/:`);
  listarArquivosRealmData(log);

  // Descobrir collections
  const todasCollections = realm.schema.map((s) => s.name);
  log.info(`Collections no banco: ${todasCollections.join(", ")}`);

  const collectionsParaExportar = COLLECTIONS ?? todasCollections;
  log.info(`Exportando: ${collectionsParaExportar.join(", ")}`);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Conversor Realm";
  workbook.created = new Date();

  // Aba de resumo
  const resumoSheet = workbook.addWorksheet("_Resumo");
  resumoSheet.columns = [
    { header: "Collection", key: "col", width: 30 },
    { header: "Registros Exportados", key: "qtd", width: 22 },
    { header: "Filtro Início", key: "ini", width: 25 },
    { header: "Filtro Fim", key: "fim", width: 25 },
  ];
  const resumoHeader = resumoSheet.getRow(1);
  resumoHeader.height = 22;
  resumoSheet.columns.forEach((_, i) => estiloCabecalho(resumoHeader.getCell(i + 1)));

  let totalGeral = 0;
  const resultados = [];

  for (const nome of collectionsParaExportar) {
    const qtd = await exportarCollection(realm, nome, workbook, log);
    resultados.push({ col: nome, qtd });
    totalGeral += qtd;
  }

  // Preencher aba de resumo
  resultados.forEach(({ col, qtd }, idx) => {
    const row = resumoSheet.addRow({
      col,
      qtd,
      ini: CAMPO_DATA ? DATA_INICIO.toISOString() : "—",
      fim: CAMPO_DATA ? DATA_FIM.toISOString() : "—",
    });
    estiloAlternado(row, idx);
  });

  const outputPath = nomeArquivoResultado();
  await workbook.xlsx.writeFile(outputPath);

  realm.close();

  log.info("═══════════════════════════════════════════════");
  log.info(`Total de registros exportados: ${totalGeral}`);
  log.info(`Arquivo gerado: ${path.resolve(outputPath)}`);
  log.info(`Log salvo em:   ${path.resolve(log.logFile)}`);
  log.info("Concluído com sucesso!");
  log.info("═══════════════════════════════════════════════");
  log.fechar();
}

main().catch((err) => {
  console.error("Erro fatal:", err);
  process.exit(1);
});