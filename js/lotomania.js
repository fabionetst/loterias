import { LotteryApp } from "./LotteryApp.js";
import { LotomaniaGame } from "./LotomaniaGame.js";
new LotteryApp(new LotomaniaGame(), {
    numberCount: 100,
    gameSize: 50,
    drawSize: 20,
    minimumNumber: 0,
    maximumNumber: 99,
    prizeTiers: [20, 19, 18, 17, 16, 15, 0],
    rangeLabel: "faixa de referência",
    dataFilePath: "data/lotomania.json",
    storageKey: "lotomania-historico-v1",
    dataPath: "./data/lotomania.json",
    apiSlug: "lotomania",
    savedGamesStorageKey: "lotomania-jogos-salvos-v1",
    mirrorEnabled: true,
}).start();
