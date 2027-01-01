export const GAME_SIZE = 15;
export const MAX_NUMBER = 25;
export const PRIZE_TIERS = [15, 14, 13, 12, 11];
export const MONTH_NAMES = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
];
export function formatNumber(number) {
    return String(number).padStart(2, "0");
}
export function combinationKey(numbers) {
    return [...numbers].sort((a, b) => a - b).join(",");
}
export function errorMessage(error) {
    return error instanceof Error ? error.message : "erro inesperado";
}
export function normalizeDraw(raw, expectedNumberCount = GAME_SIZE, maximumNumber = MAX_NUMBER, minimumNumber = 1, includeMonth = false) {
    if (raw === null || typeof raw !== "object")
        return null;
    const record = raw;
    const concurso = Number(record.concurso ?? record.numero);
    const dateValue = record.data ?? record.dataApuracao;
    const numbersValue = Array.isArray(record.dezenas)
        ? record.dezenas
        : Array.isArray(record.listaDezenas)
            ? record.listaDezenas
            : null;
    const mesSorte = record.mesSorte;
    if (!Number.isInteger(concurso) || concurso < 1 || typeof dateValue !== "string" || !numbersValue) {
        return null;
    }
    if (includeMonth && (typeof mesSorte !== "string" ||
        !MONTH_NAMES.includes(mesSorte))) {
        return null;
    }
    const dezenas = numbersValue.map(Number);
    if (dezenas.length !== expectedNumberCount ||
        new Set(dezenas).size !== expectedNumberCount ||
        dezenas.some((number) => !Number.isInteger(number) || number < minimumNumber || number > maximumNumber)) {
        return null;
    }
    return {
        concurso,
        data: dateValue,
        dezenas: dezenas.sort((a, b) => a - b),
        ...(typeof mesSorte === "string" ? { mesSorte } : {}),
    };
}
export function parseHistory(raw, source, expectedNumberCount = GAME_SIZE, maximumNumber = MAX_NUMBER, minimumNumber = 1, includeMonth = false) {
    if (!Array.isArray(raw))
        throw new Error(`${source} não contém uma lista de concursos válida.`);
    const records = raw.map((entry, index) => {
        const draw = normalizeDraw(entry, expectedNumberCount, maximumNumber, minimumNumber, includeMonth);
        if (!draw)
            throw new Error(`${source} contém um resultado inválido na posição ${index + 1}.`);
        return draw;
    });
    const uniqueRecords = new Map();
    for (const draw of records)
        uniqueRecords.set(draw.concurso, draw);
    const sortedRecords = [...uniqueRecords.values()].sort((a, b) => a.concurso - b.concurso);
    for (let index = 0; index < sortedRecords.length; index += 1) {
        if (sortedRecords[index].concurso !== index + 1) {
            throw new Error(`${source} está incompleto: falta o concurso ${index + 1}.`);
        }
    }
    return sortedRecords;
}
