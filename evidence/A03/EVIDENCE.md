# A03｜筆跡成山（獨立候選版）

Base `bda41c712e339c4d5073e141c4ee28a4220efb9c` (A02). 本人 2027-01-01 18:26 台北同意 [推薦方案](PLAN.md)。本分支不整合 A01、P2、霧，亦不發布。參考與研究見 [RESEARCH.md](RESEARCH.md)。以下是實作證據，不是全票驗收通過的聲明。

## 實際改變
- `cinematic.mjs`：從實際地形的山脊與谷地計算取景、安全投影與斜視角。分開的山峰若因斜視互相遮蔽，退回前視。原墨跡滿版對位，地形升起後墨色逐步交給山體材質；鏡位以 2.5 秒為目標，最終仰角 22°（正面回退 20°）。
- `view.js`／`wash.js`：讀取同一張實際書寫透明 canvas，既有地形 UV 不變；首末 960、運鏡中 480、運鏡中用真實網格每隔一個頂點的索引，末尾還原 390,150 索引；沒有改動世界高度、水量、物理、生長或原始筆跡。
- `ink.js`／`index.html`：Skip、原有一秒補筆、拖鏡接管、減少動態、重寫，並保留較慢瀏覽器延後派送但原 timestamp 仍在補筆期間的真實 pointerdown。Continue 仍正上方對位寫水。不遮擋書寫區的新增按鈕。

## 實際驗證
| 固定輸入 | 首幀墨跡 2px precision / recall | 斜視角 | CDP 實錄：Raise 到 Continue | 實際運鏡 draw 呼叫 / 時間 |
|---|---:|---:|---:|---:|
| standard | 100% / 100% | -8° | 5.57s | 15 / 2.67s |
| skewed | 100% / 100% | -8° | 5.07s | 9 / 2.83s |
| left | 100% / 100% | -8° | 4.84s | 9 / 2.71s |
| free | 100% / 100% | -8° | 5.87s | 4 / 2.54s |

實際首幀 registration：將透明紙面 alpha>90 的筆跡與 WebGL 960px 首幀亮度<150 比對，容許 2px 距離，並非逐像素完全相同。完整照片見 [四組對照](actual-reveal-board.jpg)；[fixed fixture](fixtures.json)；[互動原始數據](interaction-results.json)。不同筆畫之地形 hash 按實際資料計算，不用假山。四組 footage 由 Chromium CDP screencast 真實時間戳編成 VFR silent MP4；不補造中間幀、不加音樂、不以影片覆蓋遊戲。[實錄接觸表](record-contact-sheet.jpg)、[實錄時間與鏡位](record-results.json)。軟體 SwiftShader 環境實際可見幀數太少，不得稱為流暢電影級或已通過 UHD 710。原版同環境固定案例 Raise 到 Continue 4.43–4.69 秒；不同測量輪次不能聲稱性能提升。

### 互動與邏輯
- `tests/A03.mjs`：6 組（上述 4 + 單點、空白），實際 field 不變、完整地形投影、非造峰；首格、過渡和終格；Skip 與減動態同終格。
- `tests/A03-interaction.py`：4 組實際 WebGL 首末圖、raw stroke hashes；左偏同 timestamp 的正常、Skip、reduce hash 及終鏡一致；Continue 完整紙面投影。真實鼠標補筆、延遲送達內合法事件、過期後鏡頭拖曳、快速重寫，無頁面錯誤。過期拖曳用 test-only 固定分析時間 1.2s，以便重複命中過場，而非聲稱真實 FPS。
- `tests/A03-device.py`：兩種動態模式用 CDP 真實觸摸事件，均有第四筆正確保留；其中事件 timestamp 在 1s 內、實際 dispatch 在截止後，修正後保留原筆；旋轉與過場中止測過。Chromium CDP freeze/active 與重寫通過；headless 沒有觀察到 native tab hidden。見 [device-results.json](device-results.json)。不等於實體手機、Safari 或 Apple Pencil 通過。
- RED：新增純函式測試在模組尚未存在時失敗；DOM 缺 Skip 時失敗。迭代中實際觸摸曾於 grace 內發出但過期才處理，發現丟筆原因後才修正，最終兩個實際 CDP mode 均保留第四筆。

### 影片校驗（完整檔案已透過 ChatGPT Library 交本人）
81bd98e46857966af4715fb14abcff010e895fd460bb0d31ae6df6de8902909c  free-actual.mp4
9f58a6c9211dd353a35d5a386cdd430f78016ddc2f2d37db27b57490abcb5c74  left-actual.mp4
724e25ac77d983f77deb645e8913f15a3c635cb722429b9b43f96ab3a0e55e93  skewed-actual.mp4
5d60d783d39aee8fb960597838f2403b83bbc58fd9d94b0f79cd69c3fcaec549  standard-actual.mp4

## 尚未通過全票／發布門檻
- 雲端 GPU 模擬、實體 UHD 710 過場及平視／拖曳 30 FPS 尚未驗證；實際雲端錄影掉幀。不可先以純數學鏡位或美術截圖認定達標。
- 三位首次使用者無指導試玩、實體手機觸控／減動態、真正背景分頁切回仍無真人／裝置證據。票 17 五分鐘穩定性以此候選重新跑；不是 17B 裁定正式版的替代。
- 退回路徑：保留現有 main 的 A02 版本，若實機 gate 失敗不要合併此候選；不改世界核心，也不因本分支自動併入其他美術分支。

- Fresh final source: all 10 Node regression scripts exited zero (02/03/08/09/10A/10B/15/16A/A02/A03). Full output: [core-results.txt](core-results.txt).

- Fresh real HTTP mouse gameplay: p1-live.py exit 0, Chromium 158.0.8127.0 / 200 / no page errors. Mountain auto-reveal, water, wood, drag, write more, save, rewrite and dry brush passed. Verified output PNG 1080x1590. [Result](p1-live-results.txt).

- Final five-minute mature-wood run: relative stability passes (10.5→10 draw FPS, 4.76% decrease; no simulation drift, no error, restore and rewrite pass), absolute 30 FPS fails in this software environment. [Full report](SOAK.md).
