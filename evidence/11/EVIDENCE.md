# 11 平視也看得見湖 ｜ 部分驗證，未簽核

2026/12/31 台北 13:42 起，agent，排程 1/2 10:00。受測版本 stage-11 / be986e00cc5841fe9666eb2cfff99474003be5e2，基準 stage-10b / 42d2ede。Linux，Chromium 156.0.8078.79，SwiftShader，本機攔截 https://local.invalid/，未部署。本文是摘要。原文在 prompts/11.md。

已核對附件 v2 SPEC.md、START.md、EVIDENCE.md、repo SPEC.md、tickets/11-visible-water.md、06 工單、10B 紀錄與本次指令。06 只有工單，現有主線及本機分支未見墨色材質與驗收證據。本次僅以原灰模驗證可獨立重現部分。未變更地形、水流、雨量或固定步長。水只作視覺模擬。

## 樣本與驗證方式

- 網頁回歸用 tests/10B.py 實際滑鼠書寫、刻意延遲與重寫。397 步，240 步新增雨量，總雨量 0.9999999999999979，重寫成功，見 regression.json。
- 錄影以 tests/03.json 的 standard 和 tests/10B.mjs 四筆水為輸入。使用正式 WritingWorld、createView、rainfall 與拖曳處理器。無隨機，256²，60 Hz，雨景鏡頭落在地平線上方 20°。山字初次揭示鏡位不變。
- tests/11.py 在 Chromium 控制時鐘，從下雨起第 12 秒開始固定 10 秒，接著從第 22 秒環視 10 秒，每幀 5 步，環視每幀 3°。兩段均為原始模型畫布，960 × 960，離線取樣每秒 12 幀。模擬時間與影片長度不可當作實機效能證據。
- 水網格共用地形頂點及三角形索引，頂點只加當步水深。以深度測試遮擋，插值深度不足 0.002 不畫。藍綠色按深淺變化，波光不移動岸線。偏好減少動態時關閉波光，保留水流。
- tests/11-shore.py 對成片逐幀解碼。灰模下以 8 位元綠減紅大於 25 作水色近似，包含壓縮及反鋸齒誤差。單幀反轉指同一像素連續三幀中僅中間一幀的水色分類不同。此統計僅輔助目視，不能證明所有輸入與角度均無瑕疵。

|項目|實測|狀態|證據|
|---|---|---|---|
|三峰與至少一湖同框|標準山三峰及兩片水面，320px 兩塊主要水色連通區分別為 1,577、1,525 像素|灰模通過|frame.png、320.png|
|動態水面|固定鏡頭相鄰幀，水面內部紅通道差大於 12 的像素中位數為 1,570|通過|fixed.mp4、shore.json|
|與墨色山體分明|缺 06 實作，灰模可見藍綠色|待驗|320.png|
|岸線與遮擋|兩段各 10.00 秒、120 幀。固定鏡頭水色 23,740–27,640 像素，單幀反轉最多 12 像素。環視水色 824–23,708 像素，側向由近山遮擋。抽查未見明顯穿山或岸線閃爍|灰模樣本通過，正式材質待驗|fixed.mp4、orbit.mp4、shore.json|
|真人指出湖面|只交無標註 320.png，請人指出水面，尚未取得原話或指點位置|待驗|320.png|
|UHD 710 達 30 FPS|無目標硬體，未量測|待驗|見下方|

## 重跑及補驗

repo 根目錄執行以下命令，需 Chromium、Python Playwright、Pillow、NumPy、SciPy、ImageMagick 與 FFmpeg。

```sh
python tests/10B.py > evidence/11/regression.json
python tests/11.py
python tests/11-shore.py > evidence/11/shore.json
```

取得 06 後，重錄同一組樣本並重驗岸線、墨色對比及真人縮圖。實機須用含此版本的頁面。補習班 UHD 710、Windows Chrome、視窗約 1482 × 687。前景頁籤，寫水之前可在 Chrome DevTools Console 載入以下一次性量測工具。需伺服器同時提供 tests/11-fps.mjs。

```js
await import('./tests/11-fps.mjs')
```

開始下雨連續 30 秒後執行以下指令，連同實機規格、日期、URL、SHA、Chrome Performance 畫面呈現紀錄保存。換頁、重寫或切背景須重新載入重測。

```js
copy(JSON.stringify(window.stage11Report))
```

工具以每次畫面更新的 elapsed 記錄回呼時間，不把補步算成額外畫面。windows 為 30 個一秒窗，rain 另列有降雨的各窗及重疊毫秒。以第一個判定雨停的回呼為截止，尾窗 FPS 仍取整秒。至少 29 窗達 30 FPS，另核對實際呈現有無掉幀。分窗邏輯已用合成時間戳測試，尚無實機結果。28B 維持「核心通過，整機效能待驗」。
