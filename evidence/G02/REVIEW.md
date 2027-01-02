# G02 獨立驗收審查報告 · Issue #2

## 審查標的與基本資訊

- **工單**：`G02` — 荒原主舞台預設化與三幕貫通（山 → 水 → 木 不離場）
- **GitHub Issue**：[#2](https://github.com/weiwei-alvin/write-a-mountain/issues/2)（狀態：`OPEN`，留言數：`0`）
- **票面檔案**：`tickets/G02-genesis-three-acts.md`（位於遠端分支 `docs/g02-g07-tickets` commit `4e8e675ba95a5792f52b5bf40ef306a052740a2e`，尚未併入 `main`）
- **預期受審分支**：`feat/g02-genesis-three-acts`（**遠端不存在**）
- **實際核對之遠端程式碼基準**：`origin/main` `155076ca242575bfb652e47aeefb42edf3f6b7fe`（PR #1 `art/03c-first-person-scale` 合併後）
- **審查角色**：獨立審查代理（對受審程式碼維持唯讀，僅提交審查報告至 `review/g02-issue-2`）
- **審查日期**：2027-01-02
- **審查結論**：**不通過（FAIL / BLOCKED — 具 P0 阻斷項）**

---

## 遠端 GitHub 狀態核對證據

於審查環境執行遠端核對（`git ls-remote --heads origin`、`gh api repos/weiwei-alvin/write-a-mountain/branches`、`gh pr list --state all`、`gh issue view 2`）：

1. **遠端分支**：`origin` 共有 29 支分支，**不存在** `feat/g02-genesis-three-acts` 或任何其他 G02 實作分支。與 G02 相關的僅有純文件分支 `docs/g02-g07-tickets`（`4e8e675ba95a5792f52b5bf40ef306a052740a2e`，僅新增 `tickets/G02`–`G07` 與更新 `PROGRESS.md`、`tickets/README.md`、`tickets/24`、`tickets/25`，未修改任何程式碼）。
2. **Pull Requests**：僅有已合併之 PR #1（`art/03c-first-person-scale`，head `5dcbfd4e90f94a3d1da18b43207b8bf4f22cccff`），**無任何對應 Issue #2 的 PR**。
3. **Issue #2**：狀態為 `OPEN`，更新時間 `2027-01-02T10:41:37Z`，**無留言（0 comments）**，無交接之受審 commit SHA。
4. **補充診斷線索（非正式受審標的）**：在已連結之 Google Drive 同步工作目錄中觀察到，本機 `.git/refs/heads/feat/g02-genesis-three-acts` 於 `2027-01-02T14:57:43Z` 自 `155076c` 建立，但其 ref 內容仍指向 `155076ca242575bfb652e47aeefb42edf3f6b7fe`（**尚未 commit**）；同時 9 個影響檔案（`wash.js`、`lake.js`、`index.html`、`forest.js`、`genesis.css`、`view.js`、`picture.js`、`ink.js`、`genesis.js`）在 `2027-01-02T15:00:18Z`–`15:13:54Z` 有修改紀錄，而 `tests/` 與 `evidence/` 未見更新（維持 `14:29:28Z`）。依全域工作指令第七條，未 commit 且未成功推送至 GitHub 之本機修改**不得作為正式驗收標的**，亦無法針對特定 commit SHA 進行可重現驗收。
5. **前置規範檢查**：repo（`main` 與 `docs/g02-g07-tickets`）、工作區及 Google Drive 均未發現 `工作守則.md` 或 `AGENTS.md`。

---

## 11 支 Node 核心基準測試實測結果（`main` `155076c`）

- 執行環境：Node.js `v22.23.5`（輸出導向 `/tmp/wam-03`、`/tmp/wam-09` 以保持工作區乾淨）。
- 結果：**11 / 11 全部通過（PASS）**，此結果僅作為 `main` `155076c` 之**基準雜湊**，供後續重審 G02 實作 commit 時核對「不得改動 deterministic 核心且 hash 維持 100% 一致」。

| 測試腳本 | 狀態 | 關鍵基準輸出 / 觀察 |
| --- | --- | --- |
| `node tests/02.mjs` | PASS | `blank`（`raised: 0`）、`dot`（`raised: 4509`、`maxLift: 0.11999999731779099`）等全數 `identical: true`、`rewrite: true` |
| `node tests/03.mjs /tmp/wam-03` | PASS | `vertical: 0.5706207379698753`、`horizontal: 0.1361994594335556`、`long: 0.673607349395752` |
| `node tests/08.mjs` | PASS | `standard` / `skew` / `shifted` 各 65,536 格 `differences: 0`、`reset: true` |
| `node tests/09.mjs /tmp/wam-09` | PASS | `short` 14/14 格合格、`long` 789/789 格合格、`total: 1.0000000000000007` / `1.0000000000000169` |
| `node tests/10A.mjs` | PASS | `size: 256`、`flowHz: 60`、`wetTicks: 240`、`ticks: 3600`、`threshold: 0.01` |
| `node tests/10B.mjs` | PASS | `ticks: 3600`、`identical: true`、`maxError: 1.9095836023552696e-14` |
| `node tests/15.mjs` | PASS | `minMoisture: 0.0002`、`maxDepth: 0.002`、`wet`: 71 plants（`[17, 30, 12, 12]`） |
| `node tests/16A.mjs` | PASS | `standard`: `plants: 71`、`nearShore: 11` |
| `node tests/A02.mjs` | PASS | `worldHash: fe2d7894df6e60f56b805b9b27c2556217d31743e43a63ae6746377cd7a5a066` |
| `node tests/A03.mjs` | PASS | 全部 6 組 fixture 通過（`standard` / `skewed` / `left` / `free` 皆 `peakCount: 3`） |
| `node tests/genesis.mjs` | PASS | 見下方完整 SHA-256 基準值 |

### 核心 SHA-256 基準值（`main` `155076c`）

- `tests/A02.mjs` `worldHash`：`fe2d7894df6e60f56b805b9b27c2556217d31743e43a63ae6746377cd7a5a066`
- `tests/A03.mjs`：
  - `standard.hash`：`40dc483d6095cbe47d639f93700d468b6dbfa5a62297352a1b33d66d4f301e06`
  - `skewed.hash`：`e5f4622033f402aec98202d75a44aceeffc2d89489c69e7efee5ca54ac760c27`
  - `left.hash`：`a29127ebf2ba72c32f399649649940356705a138f95f7cc3f7c9ba95a96ec2eb`
  - `free.hash`：`1aff09a72573ad85e90bda16edbb10b757cf94b6abae73a99e333786f26def1d`
  - `dot.hash`：`bfce9bf60314989d7504add71871f982ac5c9df05ee8fc8161cc66479c748213`
  - `empty.hash`：`14ae3934f9b232d9b507148b1f25d273b018b0e4295b3c426141436d14c7fd49`
- `tests/genesis.mjs`（`tick: 300`）：
  - `standard`：`height=40dc483d6095cbe47d639f93700d468b6dbfa5a62297352a1b33d66d4f301e06`、`drops=5f33f8f3ab20ad133fad0ed44e8d3ebb1f3a114f117467db12ea8035b2ccac89`、`depth=63c62e4aa4a98cfcbbc80df4c208f14b870064bf927f3da4152ec9c70ba1867b`、`absorbed=4d5be764ef1191a3f17c0e4364f155f9c5044b227a0b6ecca8390ba13fa7c3ef`
  - `skew`：`height=e5f4622033f402aec98202d75a44aceeffc2d89489c69e7efee5ca54ac760c27`、`drops=5f33f8f3ab20ad133fad0ed44e8d3ebb1f3a114f117467db12ea8035b2ccac89`、`depth=764e10a701795f8cc36607948c962a07ef5eb2c29929357b9b2a7b7fc88b7822`、`absorbed=8bccbf02dd9867dc225fd3b7a9ee96c68ebc6e6272dac0fbdaee9a4f3cd6bd82`
  - `left`：`height=a29127ebf2ba72c32f399649649940356705a138f95f7cc3f7c9ba95a96ec2eb`、`drops=5f33f8f3ab20ad133fad0ed44e8d3ebb1f3a114f117467db12ea8035b2ccac89`、`depth=1037ad156a29f6e30c5ca8660488ed1136a971a50f581ca3dc3d6df45f082e51`、`absorbed=d6238dcdf8a14619b6f6163e8cf040c3e53b8d3b95b0854ec677ce815bb25ebc`
  - `free`：`height=1aff09a72573ad85e90bda16edbb10b757cf94b6abae73a99e333786f26def1d`、`drops=5f33f8f3ab20ad133fad0ed44e8d3ebb1f3a114f117467db12ea8035b2ccac89`、`depth=cff14fc357072f5f077129b98b653c559549c5307e198e05b965ae79b132ed9a`、`absorbed=7c7bc7fb493ba26a965157807226ca89c78b4f217a6d5663a13bdfa690c40e9b`
  - `open`：`height=bbbb62be0174d78a382381729e3c61c36c0ddd60a32db64c6e2b46d40d5e38d5`、`drops=5f33f8f3ab20ad133fad0ed44e8d3ebb1f3a114f117467db12ea8035b2ccac89`、`depth=83fc2434301dad7e975d3971e4f11c57b034fb01e3261cfa49d250946c865944`、`absorbed=94e206245a754a520a4fff7a4f98d4502cfd22d91dca780d5705d46c75ef3b9d`

---

## 規格與驗收條件逐項核對表

以下係針對目前 GitHub 遠端唯一存在之程式碼基準 `origin/main`（`155076c`）的逐項核對：

| # | 驗收條件 | 狀態 | 程式碼核對證據（`main` `155076c`） |
| --- | --- | --- | --- |
| 1 | 直接開啟 `/` 即進入乾裂荒原第一人稱世界，完成 `山 → 水 → 木` 全程不閃白、不退回正交方框 | **FAIL** | `index.html:79` 仍需 `?genesis` 才載入 `genesis.css` 與設定 `WORLD_IDLE`，無 `?classic` 退路；`view.js:260-267` `overhead()` 在 `t === 1` 仍呼叫 `dismiss()`、重設 `960×960` 並移除 `.immersive`。 |
| 2 | 寫「水」後從展望鏡位清楚看見湖面積於「山」底橫畫後方；拿掉底部橫畫時湖泊明顯縮小／流失 | **FAIL** | 核心物理反向案例於 `10A.mjs` / `genesis.mjs` 基準存在，但視覺與鏡位層尚未實作：`view.js:37` `lake.mesh` 與 `view.js:307` `streaks` 掛於 `scene` 而非 `genesis` `rig`；`lake.js:17-22` 直接使用 `position + vec3(0., depth, 0.)`，未套用 `wash.js:32-44` `landscape > 0.5` 去坡（`+0.1*z`）高程映射；`genesis.js:226-239` 非 `wide` 僅停在 `rest = .042` 仰視 `+23°`，無山坡 15°–20° 展望鏡位。 |
| 3 | 寫「木」可完整寫完 4 筆後才成林，樹根全數緊貼地形無浮空或埋土；全寫在乾地時出現提示且不卡死 | **FAIL** | `ink.js:74-81` `onpointerup` 在 `world.current === world.wood` 時每提筆即呼叫 `world.plant()`，未改為 1.5 秒停筆自動種樹＋手動 `Plant` 鈕，亦無 `Too dry — draw 木 along the wet valleys.` 提示；`forest.js:11,68-76` `group` 掛於 `scene` 而非 `rig`，且使用未去坡之原始 `world.heights[i]`。 |
| 4 | `山 / 水 / 木` 寫字階段皆有淡墨範例字引導，不認識中文者無說明即可起筆 | **FAIL** | `genesis.css:14` 仍為 `section span { display:none }`，隱藏全部範例字浮水印。 |
| 5 | 任何階段按 `Save` 皆能擷取立體景觀，且上方手寫字附有對應雙語註記 | **FAIL** | `picture.js:8-14,50-76` `drawInk` 未繪製 `shān · mountain`、`shuǐ · water`、`mù · tree` 雙語註記，亦未處理高空寫字俯視時暫切立體景觀再還原鏡位。 |
| 6 | 既有 11 支 Node 核心測試全數通過；`?classic` 退路可用；`Rewrite` 完整清空無殘留 | **PARTIAL / FAIL** | 11 支 Node 核心測試於基準 `main` `155076c` 全部通過；但 `?classic` 退路尚未實作，G02 三幕流程下之 `Rewrite` 尚未推送可供瀏覽器實測。 |

---

## Findings（依嚴重程度排序）

### P0-1：主責尚未 commit 並 push 受審分支 `feat/g02-genesis-three-acts` 至 GitHub
- **位置**：遠端 repository `weiwei-alvin/write-a-mountain`（預期分支 `refs/heads/feat/g02-genesis-three-acts`）及 GitHub PR / Issue #2 交接資訊。
- **重現方式**：執行 `git ls-remote --heads origin | grep g02`、`gh pr list --state all` 及 `gh issue view 2 --json comments`；均查無 G02 實作分支、PR 或受審 commit SHA。Google Drive 同步工作目錄亦顯示本機分支 ref 仍停在 `155076c`，9 個檔案處於未提交狀態。
- **影響**：缺乏固定且遠端可取用的受審 commit SHA，違反全域工作指令第三條與第七條完成定義；獨立審查無法核對最終實作 diff、無法執行瀏覽器三幕實測與視覺驗收，阻斷 G02 結案及下游 G03 / G05 開工。
- **修正建議**：主責應在完成本機實作與驗證後，將變更與證據（`evidence/G02/`）commit 至 `feat/g02-genesis-three-acts`（不加 AI 簽名或 `Co-Authored-By`），push 至 `origin`，確認遠端 SHA 一致後回報受審 commit SHA 供獨立重審。

### P0-2：遠端程式碼基準 `main`（`155076c`）完全不含 G02 實作，6 項驗收條件均未通過
- **位置**：
  - `index.html:79`
  - `genesis.css:14`
  - `genesis.js:226-239`
  - `view.js:37,260-267,307`
  - `wash.js:32-44`
  - `lake.js:17-22`
  - `forest.js:11,68-76`
  - `ink.js:74-81`
  - `picture.js:8-14,50-76`
- **重現方式**：檢視 `origin/main`（`155076c`）上述行號，直接確認預設入口仍非荒原、`overhead()` 仍會 `dismiss()`、湖／樹／雨未與 `rig` 共用座標與去坡高程、缺少 15°–20° 展望鏡位、浮水印被隱藏、「木」每筆即種樹、以及存圖卡片缺少雙語註記。
- **影響**：Issue #2 核心需求「荒原主舞台預設化與三幕貫通」尚未交付，所有功能驗收項目失敗。
- **修正建議**：依 `tickets/G02-genesis-three-acts.md` 7 項實作範圍完成並通過 Playwright 瀏覽器實測後推送至 `feat/g02-genesis-three-acts`；實作時特別確認：
  1. `lake.js` 與 `forest.js` 與 `wash.js` `landscape > 0.5` 使用完全一致的去坡高程與位移映射（避免湖泊沉底或樹根浮空／埋土）。
  2. 不得改動 `terrain.mjs`、`rain.mjs`、`flow.mjs`、`seedlings.mjs`，並與本報告所列 SHA-256 基準 100% 比對一致。
  3. 嚴守「一切皆由字生」，不加入玩家未寫出的裝飾物。

### P2-1：工單與進度文件分支 `docs/g02-g07-tickets`（`4e8e675`）尚未併入 `main`
- **位置**：遠端分支 `docs/g02-g07-tickets`（commit `4e8e675ba95a5792f52b5bf40ef306a052740a2e`）與 `main`（`155076c`）。
- **重現方式**：`gh api repos/weiwei-alvin/write-a-mountain/compare/main...docs/g02-g07-tickets` 顯示 ahead 1 commit，包含 `tickets/G02-genesis-three-acts.md`～`G07` 與更新版 `PROGRESS.md`。
- **影響**：直接在 `main` 查閱倉庫時看不到最新 G02–G07 票面檔與進度總表，容易造成代理或協作者誤讀過時文件。
- **修正建議**：由專案負責人視流程開立並合併 `docs/g02-g07-tickets` 至 `main`（獨立審查代理依規定不自行合併 PR）。

---

## 主責修正與重送驗收檢核清單

主責代理在推送 `feat/g02-genesis-three-acts` 前，應逐項完成並附上證據：

1. **核心雜湊不變**：於 `feat/g02-genesis-three-acts` 重跑 11 支 Node 核心測試（`02/03/08/09/10A/10B/15/16A/A02/A03/genesis`），確認 `A02.mjs`、`A03.mjs`、`genesis.mjs` 全部 SHA-256 與本報告基準 100% 一致。
2. **三幕瀏覽器實測與截圖證據（`evidence/G02/`）**：
   - `/` 荒原開場、寫「山」淡墨浮水印、山腳 23° 仰視。
   - 寫「水」淡墨浮水印、升空 raycast 落墨、雨落不離場、15°–20° 展望鏡位清楚看見湖面積於底橫畫後方。
   - 去橫畫反向案例截圖，確認湖泊明顯縮小／流失。
   - 寫「木」淡墨浮水印、可從容寫完 4 筆後停筆 1.5 秒或按 `Plant` 成林、近距離確認樹根貼地無浮空或埋土；全寫在乾地時出現 `Too dry — draw 木 along the wet valleys.` 且可續寫不卡死。
   - 任意階段（含高空寫字俯視）按 `Save` 之輸出 PNG，確認立體景觀擷取完整且附 `shān · mountain`、`shuǐ · water`、`mù · tree` 雙語小字註記。
   - `?classic` 退路可用性與 `?genesis` / `?genesis&wide` 相容性驗證，以及三幕後 `Rewrite` 完整清空無殘留驗證。
   - 全程無 console/pageerror、無 HTTP ≥ 400。
3. **變更範圍檢查**：執行 `git diff --stat main`，確認未改動 `terrain.mjs`、`rain.mjs`、`flow.mjs`、`seedlings.mjs`，且未混入多餘未追蹤檔。
4. **Commit 規範**：commit 訊息不含 AI 個人簽名或 `Co-Authored-By`。
5. **Push 與遠端確認**：執行 `git push -u origin feat/g02-genesis-three-acts`，並用 `git ls-remote` 與 `gh api` 確認遠端 SHA 與本機一致。
6. **交付重審資訊**：回報確切分支名稱與 commit SHA，供獨立審查代理執行正式重審。

---

## 尚待驗證（真機 / 外部項目）

- 本次無可受審之 G02 commit，所有 G02 瀏覽器互動與視覺驗收均待主責推送後重審。
- Windows Chrome + Intel UHD Graphics 710（`1482×687`）持續 ≥ 30 FPS 效能實測（待驗，屬 G06 / 最終閘門）。
- 實體手機觸控書寫不捲動與存圖驗證（待驗）。
- 初次真人試玩無說明操作觀察（待驗）。
