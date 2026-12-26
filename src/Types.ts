export const GAME_SIZE = 15;
export const MAX_NUMBER = 25;
export const PRIZE_TIERS = [15, 14, 13, 12, 11] as const;

export interface DrawRecord {
  concurso: number;
  data: string;
  dezenas: number[];
}

export interface Statistic {
  label: string;
  value: number;
  minimum: number;
  maximum: number;
}

export type GenerationResult =
  | { success: true; numbers: number[] }
  | { success: false; message: string };

export interface LotteryGameModel {
  readonly numbers: number[];
  toggle(number: number): boolean;
  clear(): void;
  select(numbers: readonly number[]): void;
  mirror?(): boolean;
  wasGenerated(numbers: readonly number[]): boolean;
  analyze(numbers: readonly number[], history: readonly DrawRecord[]): Statistic[] | null;
  generate(history: readonly DrawRecord[]): GenerationResult;
}

export interface SavedGame {
  dezenas: number[];
  salvoEm: string;
  usado: boolean;
  usadoEm?: string;
}

export interface SavedGameCard {
  game: SavedGame;
  scores: ReadonlyMap<number, number> | null;
  historyCount: number;
}

export function formatNumber(number: number): string {
  return String(number).padStart(2, "0");
}

export function combinationKey(numbers: readonly number[]): string {
  return [...numbers].sort((a, b) => a - b).join(",");
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "erro inesperado";
}

export function normalizeDraw(
  raw: unknown,
  expectedNumberCount = GAME_SIZE,
  maximumNumber = MAX_NUMBER,
  minimumNumber = 1,
): DrawRecord | null {
  if (raw === null || typeof raw !== "object") return null;

  const record = raw as Record<string, unknown>;
  const concurso = Number(record.concurso ?? record.numero);
  const dateValue = record.data ?? record.dataApuracao;
  const numbersValue = Array.isArray(record.dezenas)
    ? record.dezenas
    : Array.isArray(record.listaDezenas)
      ? record.listaDezenas
      : null;

  if (!Number.isInteger(concurso) || concurso < 1 || typeof dateValue !== "string" || !numbersValue) {
    return null;
  }

  const dezenas = numbersValue.map(Number);
  if (
    dezenas.length !== expectedNumberCount ||
    new Set(dezenas).size !== expectedNumberCount ||
    dezenas.some((number) => !Number.isInteger(number) || number < minimumNumber || number > maximumNumber)
  ) {
    return null;
  }

  return { concurso, data: dateValue, dezenas: dezenas.sort((a, b) => a - b) };
}

export function parseHistory(
  raw: unknown,
  source: string,
  expectedNumberCount = GAME_SIZE,
  maximumNumber = MAX_NUMBER,
  minimumNumber = 1,
): DrawRecord[] {
  if (!Array.isArray(raw)) throw new Error(`${source} não contém uma lista de concursos válida.`);

  const records = raw.map((entry, index) => {
    const draw = normalizeDraw(entry, expectedNumberCount, maximumNumber, minimumNumber);
    if (!draw) throw new Error(`${source} contém um resultado inválido na posição ${index + 1}.`);
    return draw;
  });

  const uniqueRecords = new Map<number, DrawRecord>();
  for (const draw of records) uniqueRecords.set(draw.concurso, draw);
  const sortedRecords = [...uniqueRecords.values()].sort((a, b) => a.concurso - b.concurso);

  for (let index = 0; index < sortedRecords.length; index += 1) {
    if (sortedRecords[index].concurso !== index + 1) {
      throw new Error(`${source} está incompleto: falta o concurso ${index + 1}.`);
    }
  }

  return sortedRecords;
}
