# PROGRESS · 落筆成山

最後核對：2027-01-02（台北），基準 `main` `155076c`。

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

## 主線演進與 2027-01-02 故事路線決議（G02–G07）

### 已併入 `main` 的主線進展（`bc43e46` 之後）

- `69e26c1` / `15be0e2`（`G01-R`）：第一人稱荒原中取紙、落筆與釋放，移除手部與衣袖模型，讓玩家直接引導毛筆。
- `5dcbfd4` / PR #1 `155076c`（`ART-03C`）：寫下「山」後墨跡留在地面、山體從原處隆起並於山腳 23° 仰視；`?genesis&wide` 保留全景。

### 2027-01-02 使用者裁定

1. **主舞台定位**：確認將**第一人稱荒原（原 `?genesis`）設為預設入口 `/`**，並打通 `山 → 水 → 木` 全程留在同一個 3D 透視荒原世界，不再退回舊版正交小方框（保留 `?classic` 作保底退路）。
2. **生態弧線與第四字**：採方案 B 四字生態弧線 **`山 → 水 → 木 → 生`**，第四字定案為 **`生`（`shēng · life`）**，正式取代舊選做票 `24`、`25`（火）。`G04` 採獨立可退回模組架構，**硬停損為 `2027-01-04 12:00`（台北）**——未達 30 FPS 或穩定性門檻即撤回 `山 → 水 → 木` 三字穩定版送件。
3. **執行方式**：先建立正式工單與 GitHub Issues，本輪不動工實作任何程式碼。

### 工單總覽（G02–G07）

| 工單 | 標題 | 優先級 | 前置 | 期限（台北） | 建議分支 | 票面檔 | GitHub Issue | 狀態 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `G02` | 荒原主舞台預設化與三幕貫通（山 → 水 → 木 不離場） | P0 | `main` `155076c` | 2027-01-02 晚 | `feat/g02-genesis-three-acts` | [G02-genesis-three-acts.md](tickets/G02-genesis-three-acts.md) | [#2](https://github.com/weiwei-alvin/write-a-mountain/issues/2) | `ready-for-agent` |
| `G03` | 荒漠解渴、苔青初綠與呼吸中的綠洲 | P0 | `G02` | 2027-01-03 午 | `feat/g03-oasis-greening-and-life` | [G03-oasis-greening-and-life.md](tickets/G03-oasis-greening-and-life.md) | [#3](https://github.com/weiwei-alvin/write-a-mountain/issues/3) | `ready-for-agent` |
| `G04` | 第四字「生」：綠洲成林後落筆喚出生命（方案 B・獨立可退回） | P1 | `G03` | 2027-01-03 晚（停損 1/4 12:00） | `feat/g04-sheng-life` | [G04-sheng-awakens-life.md](tickets/G04-sheng-awakens-life.md) | [#4](https://github.com/weiwei-alvin/write-a-mountain/issues/4) | `ready-for-agent` |
| `G05` | 程序合成聲景演化（荒風 → 筆墨 → 山起 → 雨落 → 綠洲生機） | P1 | `G02` | 2027-01-03 晚 | `feat/g05-procedural-sound` | [G05-procedural-soundscape.md](tickets/G05-procedural-soundscape.md) | [#5](https://github.com/weiwei-alvin/write-a-mountain/issues/5) | `ready-for-agent` |
| `G06` | 裝置適配、五分鐘穩定性、UHD 710 與真人試玩閘門 | P0 | `G02`、`G03`（視裁定含 `G04`/`G05`） | 2027-01-04 中午 | `test/g06-release-gate` | [G06-device-soak-playtest-gate.md](tickets/G06-device-soak-playtest-gate.md) | [#6](https://github.com/weiwei-alvin/write-a-mountain/issues/6) | `ready-for-agent` / `ready-for-human` |
| `G07` | 公開敘事、提示詞補檔、30 秒實機影片與最終封版 | P0 | `G06` | 2027-01-04 晚（1/5 僅修致命錯誤） | `docs/g07-final-release` | [G07-public-story-film-release.md](tickets/G07-public-story-film-release.md) | [#7](https://github.com/weiwei-alvin/write-a-mountain/issues/7) | `ready-for-agent` / `ready-for-human` |

### 取代舊票

- [tickets/24-fire-burns-trees.md](tickets/24-fire-burns-trees.md) 與 [tickets/25-ash-to-sprouts.md](tickets/25-ash-to-sprouts.md) 已標記為 `superseded-by-G04`。

## 本次文件更新的驗證狀態

- 本次僅更新工單與文件（分支 `docs/g02-g07-tickets`）：新增 `tickets/G02`–`G07` 六份票面檔、建立 GitHub Issues `#2`–`#7`、更新 `PROGRESS.md`、`tickets/README.md`，並將舊票 `24`、`25` 標記為 `superseded-by-G04`；未修改任何程式碼檔。
- 測試：**未跑（未驗證）**。本次無程式碼變更，上列票 15 實測值仍引自既有證據而非本次重跑。
- 基準核對：`main` head 為 `155076c`（PR #1 `ART-03C` 已合併），本工作分支自 `155076c` 切出。

