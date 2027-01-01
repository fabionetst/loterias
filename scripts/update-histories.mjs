import { readFile, writeFile } from "node:fs/promises";

const lotteries = {
  lotofacil: { drawSize: 15, minimumNumber: 1, maximumNumber: 25 },
  megasena: { drawSize: 6, minimumNumber: 1, maximumNumber: 60 },
  quina: { drawSize: 5, minimumNumber: 1, maximumNumber: 80 },
  lotomania: { drawSize: 20, minimumNumber: 0, maximumNumber: 99 },
  diadesorte: { drawSize: 7, minimumNumber: 1, maximumNumber: 31, includeMonth: true },
};
const months = new Set([
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
]);

const apiBase = "https://loteriascaixa-api.herokuapp.com/api";

async function fetchJson(url) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`API respondeu com HTTP ${response.status} em ${url}`);
  }

  return response.json();
}

function normalizeDraw(raw, config) {
  if (!raw || typeof raw !== "object") return null;

  const contest = Number(raw.concurso);
  const date = raw.data;
  const sourceNumbers = Array.isArray(raw.dezenas) ? raw.dezenas : null;

  if (!Number.isInteger(contest) || contest < 1 || typeof date !== "string" || !sourceNumbers) {
    return null;
  }

  const numbers = sourceNumbers.map(Number);
  if (
    numbers.length !== config.drawSize ||
    new Set(numbers).size !== config.drawSize ||
    numbers.some((number) =>
      !Number.isInteger(number) ||
      number < config.minimumNumber ||
      number > config.maximumNumber
    )
  ) {
    return null;
  }
  if (config.includeMonth && !months.has(raw.mesSorte)) return null;

  return {
    concurso: contest,
    data: date,
    dezenas: numbers.sort((first, second) => first - second),
    ...(config.includeMonth ? { mesSorte: raw.mesSorte } : {}),
  };
}

async function updateLottery(slug, config) {
  const filePath = `data/${slug}.json`;
  const raw = await readFile(filePath, "utf8");
  const records = JSON.parse(raw);
  const latestLocal = records.at(-1);

  const latest = normalizeDraw(await fetchJson(`${apiBase}/${slug}/latest`), config);
  if (!latest) throw new Error(`A API retornou um resultado inválido para ${slug}.`);

  if (latestLocal && latest.concurso <= latestLocal.concurso) {
    console.log(`${slug}: já atualizado até o concurso ${latestLocal.concurso}.`);
    return false;
  }

  const incoming = [];
  const firstContest = latestLocal ? latestLocal.concurso + 1 : 1;

  for (let contest = firstContest; contest < latest.concurso; contest += 1) {
    const draw = normalizeDraw(await fetchJson(`${apiBase}/${slug}/${contest}`), config);
    if (!draw || draw.concurso !== contest) {
      throw new Error(`${slug}: concurso ${contest} inválido ou ausente na API.`);
    }
    incoming.push(draw);
  }

  incoming.push(latest);

  const byContest = new Map(records.map((record) => [record.concurso, record]));
  for (const record of incoming) byContest.set(record.concurso, record);

  const updated = [...byContest.values()].sort(
    (first, second) => first.concurso - second.concurso,
  );

  await writeFile(filePath, `${JSON.stringify(updated, null, 2)}\n`, "utf8");
  console.log(`${slug}: atualizado até o concurso ${latest.concurso}.`);
  return true;
}

let changed = false;
for (const [slug, config] of Object.entries(lotteries)) {
  changed = (await updateLottery(slug, config)) || changed;
}

if (!changed) console.log("Nenhum histórico precisou ser atualizado.");
