# G05: 程序合成聲景演化（荒風 → 筆墨 → 山起 → 雨落 → 綠洲生機）

**What to build:** 新增純 Web Audio API 合成聲景（零外部音檔），隨生態演進從荒原乾風逐步過渡至筆墨、拔山、落雨與綠洲生機；關掉聲音也不影響任何理解（`SPEC.md` #34）。涵蓋原 [Ticket 20](20-synthesized-sound.md)。

**GitHub Issue:** [#5](https://github.com/weiwei-alvin/write-a-mountain/issues/5)

**Priority:** P1（可與 `G03` / `G04` 並行）

**Blocked by:** [G02 荒原主舞台預設化與三幕貫通](G02-genesis-three-acts.md)

**Status:** ready-for-agent

**期限:** 2027-01-03 晚（台北）

**建議分支:** `feat/g05-procedural-sound`

## 實作範圍

1. 新增 `sound.js`（100% Web Audio API 合成，零外部素材）：
   - 僅於第一次使用者互動（`pointerdown` / `keydown`）後建立或解鎖 `AudioContext`，未互動前絕不自動發聲。
   - 在介面角落提供可鍵盤操作的 `Mute` 靜音切換鈕（同步更新 `aria-pressed`）。
2. 五層隨生態演化的聲景：
   - **荒原乾風**：進入荒原後的極輕低頻濾波風聲。
   - **落筆宣紙聲**：隨 `pointermove` 筆速調變頻寬的輕微紙纖維摩擦音。
   - **拔山低鳴**：隨升山進度 `pose.scale` 上升的低頻大地共鳴（60–110 Hz）。
   - **落雨與水聲**：隨 `rain.arrived` 密度漸入漸出的雨點白噪濾波，雨停後轉為微弱水波聲。
   - **綠洲生機**：成林後荒風轉為柔和葉響；若 [G04](G04-sheng-awakens-life.md) 啟用「生」，於飛鳥起飛與盤旋時點綴極稀疏、克制的五聲音階遠鳴。
3. **生命週期保護**：
   - 分頁隱藏（`visibilitychange`）或視窗失焦（`blur`）自動靜音暫停，回來正常恢復。
   - `Rewrite` 立即停止過渡音並重置回荒原乾風狀態。
   - 靜音或瀏覽器封鎖 `AudioContext` 時零報錯、不阻擋遊戲流程。

## 影響檔案

- 新增：`sound.js`
- 輕量事件掛接：`ink.js`、`view.js`、`index.html`

## 技術鐵律

- 禁止使用任何外部錄音、付費音效或第三方音訊 CDN。
- 時間不夠時可優先保留落筆、山起與雨聲（對齊 Ticket 20 停損原則）。
- Commit 訊息禁止加入 AI 個人簽名或 `Co-Authored-By`。

## 驗收條件

- [ ] 聲音 100% 由 Web Audio API 合成，零外部音檔。
- [ ] 未互動前絕不自動播放；靜音或無音訊環境下完整流程零報錯且不影響理解。
- [ ] 具備可鍵盤操作之 `Mute` 切換鈕並能即時靜音。
- [ ] 切換分頁／`blur` 立即靜音暫停、回來正常恢復；`Rewrite` 不殘留任何聲音。
