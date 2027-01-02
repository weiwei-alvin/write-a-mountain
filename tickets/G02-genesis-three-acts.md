# G02: 荒原主舞台預設化與三幕貫通（山 → 水 → 木 不離場）

**What to build:** 將第一人稱荒原（原 `?genesis`）設為預設主舞台 `/`（保留 `?classic` 作為舊版正交方框退路，相容 `?genesis` 與 `?genesis&wide`），並打通 `山 → 水 → 木` 全程留在同一個 3D 透視荒原世界，不再在寫「水」時銷毀荒原並退回平面小方框。

**GitHub Issue:** [#2](https://github.com/weiwei-alvin/write-a-mountain/issues/2)

**Priority:** P0（阻斷票）

**Blocked by:** `main` `155076c`（已完成 `G01-R` 與 `ART-03C`）

**Status:** ready-for-agent

**期限:** 2027-01-02 晚（台北）

**建議分支:** `feat/g02-genesis-three-acts`

## 實作範圍

1. **預設入口與退路**：
   - `/` 直接進入第一人稱荒原主舞台；相容既有 `?genesis` 與 `?genesis&wide`。
   - 新增 `?classic` 保留舊版正交宣紙方框退路，避免新路徑在實機意外異常時沒有保底版本。
2. **三幕不離場**：
   - 修改 `view.js` `overhead()`：寫「水」「木」時不再呼叫 `dismiss()` 移除 `.immersive` 與銷毀荒原。
   - 改為在同一個 3D 透視荒原世界平滑升空俯瞰荒原中央的紙面區域，以 raycast 對應 `0..1` 座標落墨，停筆後降回透視景觀。
3. **關鍵幾何對位（踩坑防呆）**：
   - 將 `lake.mesh`、`forest.group`、雨絲 `streaks` 與山體 `mesh` 一併掛於 `genesis` `rig` 下，共用縮放 `unit`。
   - `wash.js` 在 `landscape > 0.5` 時移除了地面下坡（`+0.1*z`）並放大山脊；湖面（`lake.js`）與樹根（`forest.js`）必須套用一致的去坡高程映射，避免湖泊沉入荒原平面下方或樹幹懸空／埋土。
   - **不得改動 `world.heights` 與 `world.flow` 等核心物理數據。**
4. **關鍵鏡位遮擋修正（踩坑防呆）**：
   - `ART-03C` 寫完「山」停在 `height = 0.042` 仰視 `+23°`，但「山」底部橫畫（高約 `0.13`）會將後方谷地湖泊完全遮住。
   - 寫完「山」保留山腳 23° 仰視震撼；進入「水」降雨與「木」成林時，在同一片荒原天空平滑升至山坡展望位（約 15°–20° 俯視角），使三峰、谷湖與樹林同時清晰入鏡，並支援上下拖曳拉低回山腳或拉高俯看。
5. **補回漢字淡墨引導**：
   - 修正 `genesis.css` `section span { display:none }` 隱藏所有浮水印的問題。
   - 在 3D 宣紙與寫水／寫木階段皆顯示淡墨範例字（`山` / `水` / `木`），落墨首筆後自然淡出。
6. **修正「木」寫字節奏與乾地回饋**：
   - 移除 `ink.js` `onpointerup` 每筆提筆立刻呼叫 `world.plant()` 的截斷行為。
   - 改為與山／水一致的 **1.5 秒停筆自動種樹 ＋ 手動 `Plant` 按鈕**，確保玩家能寫完完整四筆「木」。
   - 若停筆後 `seedlings.length === 0`，於 `#finishHint` 顯示 `Too dry — draw 木 along the wet valleys.` 並保留紙面供玩家續寫。
7. **存圖卡片雙語補全（`picture.js`）**：
   - 任何階段（含高空寫字俯視狀態）按 `Save` 皆能擷取立體景觀再還原鏡位。
   - 在上方手寫字跡下方標註淡雅雙語小字：`shān · mountain`、`shuǐ · water`、`mù · tree`。

## 影響檔案

- `index.html`
- `genesis.css`
- `genesis.js`
- `view.js`
- `wash.js`
- `lake.js`
- `forest.js`
- `ink.js`
- `picture.js`

## 技術鐵律

- 不得改動 deterministic 世界核心（`terrain.mjs`、`rain.mjs`、`flow.mjs`、`seedlings.mjs`），既有 11 支 Node 核心測試（`02/03/08/09/10A/10B/15/16A/A02/A03/genesis`）hash 必須維持 100% 一致。
- 嚴守「一切皆由字生」，不加入玩家沒寫出來的角色、建築或裝飾物。
- Commit 訊息禁止加入 AI 個人簽名或 `Co-Authored-By`。

## 驗收條件

- [ ] 直接開啟 `/` 即進入乾裂荒原第一人稱世界，完成 `山 → 水 → 木` 全程不閃白、不退回正交方框。
- [ ] 寫「水」後從展望鏡位清楚看見湖面積於「山」底橫畫後方；拿掉底部橫畫時湖泊明顯縮小／流失。
- [ ] 寫「木」可從容寫完 4 筆後才成林，樹根全數緊貼地形無浮空或埋土；全寫在乾地時出現提示且不卡死。
- [ ] `山 / 水 / 木` 寫字階段皆有淡墨範例字引導，不認識中文者無說明即可起筆。
- [ ] 任何階段按 `Save` 皆能擷取立體景觀，且上方手寫字附有對應雙語註記。
- [ ] 既有 11 支 Node 核心測試全數通過；`?classic` 退路可用；`Rewrite` 完整清空無殘留。
