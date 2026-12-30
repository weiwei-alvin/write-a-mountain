# 10B 網頁固定步長接線

本機 stage-10b，基準 9da0462，提示詞原文見 prompts/28B.md。本頁為測試摘要。沿用 256²，flow.mjs 與基準相同。未部署，未新增湖面繪製。28B 維持「核心通過，整機效能待驗」。

從開始下雨起，每次動畫回呼推進至 floor(已過毫秒 × 60 / 1000)。每個到期的模擬步呼叫一次 stepFlow，逐格加總該步新落地的雨滴，沒有新增雨量時不帶參數。雨停繼續補步，重寫停止並清空。長時間暫停後一次補完可能造成卡頓，尚未量測整機負載。

|項目|本機結果|證據|
|---|---|---|
|網頁書寫、延後一次回呼 300 ms、雨停及重寫|通過。Chromium 156.0.8078.79 共 361 步，240 步有新增雨量，最多一次執行 24 步。每次回呼步數符合目標，逐格增量一致，總雨量 0.9999999999999979，重寫後停止|browser.json|
|不規則回呼與逐步參照|通過。Node v24.22.3 模擬 60 秒共 3,600 步，水深及吸收逐格一致，收支一致，地形未變。逐秒抽查參照組最大水量相對誤差 1.91 × 10⁻¹⁴|replay.json|
|09、10A 回歸|通過。10A 輸出與既存 results.json 逐位元組一致|tests/09.mjs、evidence/10A/results.json|
|UHD 710 整機 FPS|待驗。瀏覽器測試只驗功能，未進行 FPS 驗收|evidence/28B/EVIDENCE.md|

在 repo 根目錄重跑，瀏覽器測試需 Python Playwright 與 Chromium。回呼批次依機器而異。

```sh
node tests/10B.mjs
python tests/10B.py
node tests/09.mjs /tmp/10B09
node tests/10A.mjs > /tmp/10A-replay.json
cmp /tmp/10A-replay.json evidence/10A/results.json
git diff --exit-code 9da0462 -- flow.mjs
```
