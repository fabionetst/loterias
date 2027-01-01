import { LotteryApp } from "./LotteryApp.js";
import { DiaDeSorteGame } from "./DiaDeSorteGame.js";
import { MONTH_NAMES } from "./Types.js";
new LotteryApp(new DiaDeSorteGame(), {
    numberCount: 31,
    gameSize: 7,
    gameSizes: [7, 8, 9, 10, 11, 12, 13, 14, 15],
    maximumNumber: 31,
    includeMonth: true,
    prizeTiers: [7, 6, 5, 4, -1],
    monthOptions: MONTH_NAMES,
    monthPrizeTier: -1,
    rangeLabel: "faixa histórica",
    dataFilePath: "data/diadesorte.json",
    storageKey: "diadesorte-historico-v1",
    dataPath: "./data/diadesorte.json",
    apiSlug: "diadesorte",
    savedGamesStorageKey: "diadesorte-apostas-salvas-v1",
}).start();
