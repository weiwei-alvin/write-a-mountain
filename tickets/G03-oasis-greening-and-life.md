# G03: 荒漠解渴、苔青初綠與呼吸中的綠洲

**What to build:** 利用既有 `flow.absorbed` 土壤濕度場驅動荒原龜裂癒合與苔青初綠，解除終局靜止凍結，在模擬檢視補齊 `Moisture` 圖層，並支援終局自由續寫「水」或「木」，讓「荒漠 → 綠洲」的生態因果一眼可見且持續呼吸。

**GitHub Issue:** [#3](https://github.com/weiwei-alvin/write-a-mountain/issues/3)

**Priority:** P0（故事靈魂票）

**Blocked by:** [G02 荒原主舞台預設化與三幕貫通](G02-genesis-three-acts.md)

**Status:** ready-for-agent

**期限:** 2027-01-03 午（台北）

**建議分支:** `feat/g03-oasis-greening-and-life`

## 實作範圍

1. **濕度貼圖驅動荒漠退裂與泛綠**：
   - 將 `flow.mjs` 的 `flow.absorbed`（以 `soilCapacity` 正規化）轉為 `256×256` 單通道 `moisture` `DataTexture`（與 `wash.js` 的 `relief` 同構，零物理改動）。
   - 修改 `genesis.js` 荒原地面 shader（`clay()`）：有濕度之處**乾裂紋（`crack`）平滑癒合**、枯土轉潤，並於湖岸與濕谷暈出克制的水墨**石綠／苔青**；雨水未觸及的遠處荒原維持龜裂，形成強烈「荒漠 → 綠洲」對比。
   - 修改 `wash.js`（`landscape > 0.5`）：山腳濕潤處與成林根部周邊暈出微潤墨綠底韻，銜接湖岸與墨林。
2. **解除終局凍結，讓綠洲持續呼吸**：
   - 修正 `view.js` 樹長滿 2.8 秒後完全停繪的問題：在 `EXPLORE`（非 `prefers-reduced-motion` 且分頁可見時）維持輕量循環，持續驅動 `lake.js` 湖面波光。
   - 在 `forest.js` vertex shader 加入根部固定、樹梢微幅隨風擺動的律動。
3. **模擬檢視補齊 `Moisture` 圖層**：
   - 在 `simulation.js` 與 `index.html` 新增第三顆切換鈕 **`Moisture`**，映射 `world.flow?.absorbed`（由乾紙色至濕土墨綠／赭石色）。
   - 點選格子讀值顯示是否達 `seedlings.mjs` 的 `minMoisture` 發芽門檻，補齊「山 → 水 → 土 → 木」評審查證鏈。
4. **終局自由續寫水／木（精簡版 [Ticket 23](23-free-writing.md)）**：
   - 走完 `山 → 水 → 木` 後，允許玩家選擇繼續寫 **`+ 水`**（解救仍乾裂的另一側山谷；以向後相容的新方法追加新雨季，不破壞 `world.mjs` 舊測試介面）或 **`+ 木`**（繼續拓林），不清空既有世界。

## 影響檔案

- `genesis.js`
- `wash.js`
- `forest.js`
- `view.js`
- `world.mjs`
- `ink.js`
- `simulation.js`
- `index.html`

## 技術鐵律

- 不得改動 `terrain.mjs`、`rain.mjs`、`flow.mjs`、`seedlings.mjs` 既有計算結果；既有 Node 回歸測試 SHA 必須維持 100% 一致。
- `prefers-reduced-motion: reduce` 時停止持續擺動與波光動畫。
- Commit 訊息禁止加入 AI 個人簽名或 `Co-Authored-By`。

## 驗收條件

- [ ] 截圖對比可一眼看出：未下雨前 100% 荒裂 → 下雨後濕谷退裂生苔、外圍荒原維持龜裂 → 種木後形成綠洲。
- [ ] 成林後不操作 30 秒，湖面波光與樹梢微風持續運作；`prefers-reduced-motion: reduce` 時停止持續擺動。
- [ ] `See the simulation` 可切換 `Height` / `Water depth` / `Moisture`，點格讀值與 `flow.absorbed` 一致並正確顯示發芽門檻判定。
- [ ] 終局補寫「水」可讓新濕潤區再退裂泛綠並再長新樹，且不清空既有地形與樹林。
- [ ] 既有 Node 核心測試全數通過。
