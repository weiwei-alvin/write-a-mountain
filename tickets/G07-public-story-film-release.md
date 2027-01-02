# G07: 公開敘事、提示詞補檔、30 秒實機影片與最終封版

**What to build:** 確保公開說明、真實提示詞紀錄、30 秒全實機影片、GitHub repo、GitHub Pages 與送件頁面完全指向同一個已驗證 commit SHA。整併原 [Ticket 13](13-public-story.md)、[Ticket 26](26-thirty-second-film.md) 與 [Ticket 27](27-final-submission.md)。

**GitHub Issue:** [#7](https://github.com/weiwei-alvin/write-a-mountain/issues/7)

**Priority:** P0（送件票）

**Blocked by:** [G06 裝置適配、五分鐘穩定性、UHD 710 與真人試玩閘門](G06-device-soak-playtest-gate.md) 裁定最終發布版本

**Status:** ready-for-agent（最終對外送件更新為 `ready-for-human`）

**期限:** 2027-01-04 晚（台北）；2027-01-05 僅修致命錯誤，不加新功能

**建議分支:** `docs/g07-final-release`

## 實作範圍

1. **全面更新 `README.md`**：
   - 第一屏保留可玩網址與新首圖（荒原 → 山 → 湖與苔綠 → 墨林 → 生靈）。
   - 更新完整玩法、核心測試重現指令與技術說明，保留「簡化淺水模型僅為視覺模擬，不適合作水文分析」聲明。
   - 依 `G04` 是否出貨決定主標語：`Four characters. One small world.`（四字全過）或 `Write a small world.`（三字版）。
   - 如實列出所有未驗證項目，不宣稱未完成或未驗的功能。
2. **補齊 `prompts/README.md` 與 `PROGRESS.md`**：
   - 補入資料夾內已存在但漏列的 `16A`、`17A-17B`、`A02`、`A03`，以及 `G01-R`、`ART-03C`、`G02`–`G07` 之真實原文提示詞（嚴格標註原文／摘要／草稿）。
   - 同步 `PROGRESS.md` 記錄最終發布 commit SHA 與各票狀態。
3. **30 秒全實機影片**：
   - 鎖定最終發布 commit SHA，全部使用實際操作畫面與英文字幕：
     - `0–3s`：荒原落筆寫「山」
     - `3–9s`：拔地成峰
     - `9–16s`：寫「水」成湖、荒漠退裂泛綠
     - `16–22s`：寫「木」成林
     - `22–26s`：（若含 `G04`）寫「生」喚出飛鳥生機
     - `26–29s`：約 3 秒模擬檢視（`Height` / `Water depth` / `Moisture`）
     - `29–30s`：雙語存圖紀念卡與網址
4. **最終核對與封版**：
   - 線上 GitHub Pages 從頭完整操作兩次零錯。
   - 記錄最後更新時間，確認 `2027-01-04` 晚上後不再加功能。

## 技術鐵律

- 原始提示詞與事後摘要嚴格區分，不得改寫摘要冒充原文。
- 未出貨的選做項目（如已被取代的「火」，或未通過停損的 `G04`）不得在介面、影片或宣傳文字中出現。
- Commit 訊息禁止加入 AI 個人簽名或 `Co-Authored-By`。

## 驗收條件

- [ ] `README.md` 第一屏有可玩網址與新首圖，主標語與實際出貨範圍一致，未驗項目如實列出。
- [ ] `prompts/README.md` 補齊所有漏列與新增提示詞，且原文與摘要標記正確。
- [ ] 30 秒影片全實機錄製、前 10 秒見字變成山、含約 3 秒模擬檢視、英文字幕且記錄 commit SHA。
- [ ] 線上 GitHub Pages 完整操作兩次零錯；repo、Live URL、影片與作品頁指向同一 commit SHA。
- [ ] 舊票 `24`、`25`（火）於公開說明與介面皆未誤宣稱已實作。
