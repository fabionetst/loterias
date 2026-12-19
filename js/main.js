import { LotteryApp } from "./LotteryApp.js";
import { LotofacilGame } from "./LotofacilGame.js";
new LotteryApp(new LotofacilGame(), {
    numberCount: 25,
    gameSize: 15,
    maximumNumber: 25,
    prizeTiers: [15, 14, 13, 12, 11],
    rangeLabel: "ideal",
    dataFilePath: "data/lotofacil.json",
    storageKey: "lotofacil-historico-v1",
    dataPath: "./data/lotofacil.json",
    apiSlug: "lotofacil",
    savedGamesStorageKey: "lotofacil-jogos-salvos-v1",
}).start();
