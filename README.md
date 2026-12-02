# verdant-garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Trojians/verdant-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Trojians/verdant-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Verdant Garden — a cosy 2D gardening game: plant, water and harvest across four seasons. Six crops on different schedules, soil moisture that carries between days, rain that waters for free, a season calendar with a forecast, and a quest per season. Twenty-eight days, then the harvest tally.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 to play
```

## How to play

- Pick a seed from the pouch (keys 1–6), click an empty bed to plant it.
- Water with the can (W) — damp soil keeps a crop growing for about two days; rain waters everything free.
- Crops grow fastest in the season they love and never sprout out of it — check the Almanac before you plant.
- Click a ripe crop to harvest it for coins. Finish the season's quest for a bonus.
- Space ends the day. After day 28 the year ends and your harvest is tallied. R plays again.

No build step, no dependencies, no network requests — plain static files under `game/`, served by `serve.ts`. `main.ts` hands the game in for make.fun (copies `game/` and `screenshots/` to `/output` and writes `dossier.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=zt1sj6ze&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
