# G04: 第四字「生」：綠洲成林後落筆喚出生命（方案 B・獨立可退回）

**What to build:** 定案第四字為 **`生`（`shēng · life`）**，正式取代原選做票 [24 火](24-fire-burns-trees.md) 與 [25 焦土再發芽](25-ash-to-sprouts.md)。只有當前三字創造出「有水＋有林」的綠洲棲地後，玩家寫下「生」，極簡水墨飛鳥才從真實樹冠起飛，掠過山谷與湖面。

**GitHub Issue:** [#4](https://github.com/weiwei-alvin/write-a-mountain/issues/4)

**Priority:** P1（獨立可退回）

**Blocked by:** [G03 荒漠解渴、苔青初綠與呼吸中的綠洲](G03-oasis-greening-and-life.md) 全部驗收通過

**Status:** ready-for-agent

**期限:** 2027-01-03 晚（台北）

**硬停損／回退規則:** 若於 **2027-01-04 12:00（台北）** 未達 30 FPS 或穩定性門檻，直接撤下 `life.mjs` / `life-view.js` 掛接，不影響 `山 → 水 → 木` 三字穩定版送件。

**建議分支:** `feat/g04-sheng-life`

## 實作範圍

1. **模組隔離架構**：
   - 核心計算獨立於 `life.mjs`，視覺渲染獨立於 `life-view.js`，保持低耦合以利停損回退。
2. **Deterministic 棲地核心（`life.mjs` ＋ `world.mjs` 步驟 4）**：
   - 依玩家寫 `生` 的筆畫座標，結合既有 `world.seedlings`（樹林）與 `world.flow.depth`（湖面範圍），以固定種子決定性算出 **3–7 隻** 水墨飛鳥的起飛樹格、盤旋半徑、相位與高度。
   - 上限鎖死 `≤ 7`，亂寫 100 筆壓力輸入也不失控、不產生 `NaN`。
   - **生態因果檢查**：僅當世界已具備水與林（`seedlings.length >= 3` 且具濕潤／湖域棲地）時，`生` 才喚出生靈；若無林或全乾則回傳 `0`，並於提示區顯示 `Grow a forest first — life needs water and trees.`。
3. **極簡水墨生命視覺（`life-view.js`）**：
   - 零外部 3D 模型；單一批次幾何（`≤ 1 draw call`、`≤ 300 triangles`），以兩筆弧形水墨筆鋒構成飛翼與尾羽。
   - 停筆 1.5 秒後，飛鳥從玩家種出的真實樹冠起飛，沿三峰與青瓷湖面之間盤旋滑翔，並可在同批次／低預算下於掠水與林間帶出細微漣漪或生機微粒。
   - `prefers-reduced-motion: reduce` 時停於柔和剪影姿態，不作持續飛動。
4. **存圖與標語銜接（`picture.js`）**：
   - 完成第四字時，上方自動排版四字手寫條（`山 · 水 · 木 · 生`）與雙語註記：`shān · mountain`、`shuǐ · water`、`mù · tree`、`shēng · life`。
   - 完成四字後抬頭顯示 `shēng · life`；僅於 [G06](G06-device-soak-playtest-gate.md) 全部通過後，才在公開頁面啟用 `Four characters. One small world.`。

## 影響檔案

- 新增：`life.mjs`、`life-view.js`、`tests/G04.mjs`、`tests/G04.py`
- 輕量掛接：`world.mjs`、`view.js`、`ink.js`、`picture.js`

## 技術鐵律

- 不得改動既有 `terrain.mjs`、`rain.mjs`、`flow.mjs`、`seedlings.mjs` 結果。
- 嚴守「有水有林且玩家寫下 `生` 才生靈」，未寫第四字絕不自動冒出動物。
- Commit 訊息禁止加入 AI 個人簽名或 `Co-Authored-By`。

## 驗收條件

- [ ] `node tests/G04.mjs` 通過：相同筆畫重播 hash 完全一致、無林／全乾回傳 0、100 筆壓力輸入仍 `≤ 7` 隻且無 `NaN`。
- [ ] `tests/G04.py` Chrome 實測：飛鳥確實從真實樹冠起飛並在山谷湖面間盤旋；`Rewrite` 完整釋放幾何無殘留；存圖包含四字手寫條與雙語註記。
- [ ] 效能門檻：新增 draw call `≤ 2`、總三角數增幅 `≤ 300`，且不導致 5 分鐘 soak 掉幀超標。
- [ ] `prefers-reduced-motion: reduce` 時飛鳥停於柔和靜態剪影。
