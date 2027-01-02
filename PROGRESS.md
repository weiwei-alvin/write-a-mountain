# PROGRESS · 落筆成山

最後核對：2027-01-02（台北），基準 `main` `bc43e46`。

本檔記錄已完成工作與票面狀態的落差，避免照過時票面重做。票面（`tickets/`）保留原始規劃；完成與否以本檔、commit 與 `evidence/` 證據為準（見 `tickets/README.md`）。

## 票 15：「木」讓濕地長出幼苗 — 已完成，不重做

- 狀態：**已完成**。原票面 `tickets/15-seedlings-need-water.md` 仍寫 `ready-for-agent` 且驗收框未勾，屬**票面過時**；本次已同步更新票面狀態與勾選，不重做功能。
- 實作 commit：
  - `5ce1940` — 15: sow seedlings on eligible stroke cells after rain in isolated wood step
  - `a57a56d` — 15: record moisture, boundary, replay and Chrome evidence
- 主要檔案：`seedlings.mjs`（沿筆畫取合格濕地點）、`sprouts.js`（幼苗繪製）、`world.mjs`（木步驟）、`tests/15.mjs`、`tests/15.py`。
- 證據：`evidence/15/EVIDENCE.md`、`evidence/15/results.json`、`evidence/15/wood.png`、`evidence/15/dry.png`；使用者原文 `prompts/15.md`。
- 歷史實測（證據記錄，非本次重跑）：同一個「木」有雨 71 株、無雨 0 株；深水與臨界水深 0 株；全乾 0 株、至少三個合格濕地點保底 3 株、多數乾地僅三格合格仍 3 株；四筆分別覆蓋 17、30、12、12 株；相同輸入重播逐株相同。
- 票面第 3 項的判讀：依使用者原文（`prompts/15.md`）的細化規則——合格濕地點至少三個時保留至少三株，**全乾不造樹**，只回饋墨跡。不要把原票面「筆畫多半在乾地時仍至少有數株」讀成全乾也要長樹，也不要為了湊株數改濕度。
- 後續發展：票 15 之後主線已繼續演進（如 16A 墨林 `9b7846c`、合併 `0c0b817`，及其後 A02/A03），幼苗相關行為若有變動，以現行 `main` 與較新證據為準。

## 本次文件更新的驗證狀態

- 本次只做文件：新建本檔、更新票 15 狀態；未改任何程式碼。
- 測試：**未跑（未驗證）**。跑測試需 Dave 本人同意執行風險檢查；未同意前不執行 repo 程式碼。上列實測值引自既有證據，不是本次重跑結果。
- 推前核對：經 Composio GitHub 查 `main` 最新 head 為 `bc43e46`，根目錄尚無 `PROGRESS.md`，票 15 原文與本地一致。
