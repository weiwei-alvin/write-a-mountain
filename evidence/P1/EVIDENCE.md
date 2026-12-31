# P1 樹林、宣紙及筆觸 · 事後摘要

獨立分支 art-p1，基準 art-p0 d876b5c。[原文](../../prompts/P1.md)。沿用 15 的位置與保底，不補水、不補樹。枝幹和墨點按格號生成，較濕和近岸處葉色較深，較高處收短樹冠。生長時間 2.35 秒，逐株延遲不超過 0.38 秒。宣紙與筆觸採固定纖維及書寫速度。僅在私人預覽測試，未替換正式版，未裁定 16B。

## 測試與證據

- [固定平視](forest.jpg)與[俯視前後](wood.jpg)以 256²、60 Hz 第 360 步、71 個合格保留位置拍攝。後者左為 P0 右為 P1。[資料摘要](p1.json)中地形、水深、吸水、植株格號及水量與 [P0](../P0/after.json) 一致。Node 24 重跑 tests/10B.mjs、tests/15.mjs，輸出逐位元組相同。
- [第 0 秒與第 3 秒](growth.jpg)固定同一側視和水面時間，測試時鐘單獨推進樹林生長。第三秒 PNG 與減少動態的側視 PNG 逐位元組相同。
- [書寫對照](writing.jpg)左 P0、右 P1，同組合成指標樣本。Chromium 156.0.8078.79 連續書寫 10.132 秒，[586/586 事件兩幀內顯墨](ink.json)，P95 13.1 毫秒，重寫通過。
- Chrome 159.0.8154.112、Linux SwiftShader、1280 × 790，正式網頁 HTTP 200，無頁面例外。[寫木](live.jpg)後按 View forest [平視](orbit.jpg)，拖曳切 480²、放開恢復 960²，Write more 補筆、再次平視、下載 1080 × 1590 PNG 及重寫通過。[乾區](dry.jpg)只留墨跡。圖片為實際畫面或同鏡位裁切，無外部模型。
- **未過**。長滿後用 requestAnimationFrame 連續旋轉約十秒，雲端軟體渲染 [960²](orbit-full.json) 17 幀 / 10.26 秒，1.66 FPS，改為 [480²](orbit.json) 25 幀 / 10.23 秒，2.44 FPS。未達 30 FPS。這是本機轉動畫面回呼的測量，無法推論 UHD 710。UHD 710 實機、手機及真人對森林外觀的判讀待驗。

## 重跑

從專案根目錄設定 CHROME 為 Chrome 路徑，使用 Python Playwright、Pillow。P0_DIR 指向獨立 P0 工作副本。

```sh
python3 tests/p1.py
python3 tests/p1.py --growth
python3 tests/p1-paper.py "$P0_DIR"
python3 -m http.server 8015 --bind 127.0.0.1
```

另一終端依序執行 `python3 tests/01.py http://127.0.0.1:8015/ /tmp/p1ink` 及 `python3 tests/p1-live.py`。固定圖測試用測試路由設定相機。效能初測使用全解析度，現行測試量測移動時的 480²。
