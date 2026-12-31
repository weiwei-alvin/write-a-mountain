# 12 存成一張圖｜Chrome 通過，Safari 實機待驗

台北 2026/12/31 14:53–14:58，排程 1/2 12:00，agent。基準 main f88be3c，受測 stage-12 12837e9。摘要，原文在 prompts/12.md。核對附件 v2 SPEC.md、START.md、tickets/12-save-one-picture.md、04 紀錄 9d148f2、06 及 11 紀錄 be986e0。11 尚有實機與真人待驗。依既有公開範圍，主版有降雨及模擬檢視，湖面只在隔離整合測試中啟用。

Linux Google Chrome Stable 159.0.8154.112，Playwright 無頭模式、SwiftShader，1280×1000，本地攔截 https://local.invalid/。256²、60 Hz，固定滑鼠路徑見 tests/12.py，實際時間隨機器速度而異。沒有生成新景物。

|項目|實測|判定|證據|
|---|---|---|---|
|各步存圖|空白、單筆、鏡頭轉場、山景、回紙面、寫水首筆、雨中、雨後、模擬檢視、重寫、重寫新筆共 11 檔|通過|steps.jpg、results.json|
|手寫原跡|以兩層原始座標重畫，抽查中央、左右豎及水字位置。重寫空白等於初始圖，逐位元組相同。新字區差異僅在 [412,115,455,176) 內|通過|tests/12.py、results.json|
|版面|上方手寫，下方地景，底部 Write a Mountain 與完整公開網址，無按鈕。未按 Raise 由當下筆跡另算預覽，模擬檢視存底層景觀|通過|steps.jpg、opened.jpg|
|Chrome 實開|實際下載後在另一 Chrome 分頁用 file URL 逐檔開啟及解碼，11/11 均為 1080 × 1590 PNG|通過|results.json、opened.jpg|
|11 湖面整合|另以 stage-18 的 view.js、lake.js 套用本階段 capture，10/10 檔 Chrome 實開，雨後可見兩湖，未部署該湖面|隔離通過|lake-results.json、lake-preview.jpg|
|Safari 備援|Chrome 模擬 Safari 識別，390×844 顯示可長按圖片與 Download，圖片解碼通過。無 iOS 裝置|真機待驗|fallback.jpg|

重跑使用 Python Playwright、Pillow 及 Google Chrome，在 repo 根目錄執行 TRANSITION=1 CHROME=/path/to/google-chrome python tests/12.py。每次重跑宜指定空目錄 OUT12。存圖不暫停降雨倒數，水字首筆測試與完整降雨分兩輪，避免下載等待超過 1.5 秒。

請本人在 iPhone Safari 開啟 https://weiwei-alvin.github.io/write-a-mountain/ ，寫山後點 Save，按 Download。若未下載，長按同一張圖選加入照片，在相簿打開核對字、景及網址。再點 Close、Rewrite，寫另一筆重測無殘影。記錄 iOS 版本及兩種存法的結果。Safari 無可靠的下載完成通知，因此直接顯示可長按的圖。
