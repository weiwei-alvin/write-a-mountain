# Save 預覽修正 · 事後摘要

基準 c5995a9。[使用者回報原文](../../../prompts/12.md)。舊流程在支援 download 的大部分瀏覽器只模擬點連結，無法確認下載是否成功。無法由回報判定使用者裝置的確切原因。

- Linux Google Chrome 159.0.8154.112。從專案根目錄設定 CHROME 指向 Chrome 執行檔，使用 Python Playwright、Pillow。
- `python3 tests/save-blocked.py` 主動攔下非使用者點擊的下載，預覽仍可見。手動按 Download PNG 取得 write-a-mountain.png，3,105,220 bytes，1080 × 1590，PNG 校驗通過。Esc 關閉並清除連結。
- `python3 tests/29B.py demo` 在獨立副本中以 Chrome 觸控模擬測試，示範時下載與空白基準相同。[測試紀錄](demo.json)
- [桌機預覽](desktop.jpg)顯示雨後手寫和兩湖，保留手動下載按鈕。瀏覽器不回報是否已存到使用者裝置，因此未顯示「已儲存」。
- iPhone Safari 長按存入照片及實機下載位置待驗。
- `TRANSITION=1 OUT12=/tmp/save-new python3 tests/12.py` 逐檔用 Chrome 實開 [11 張 PNG](results.json)，含轉場、降雨、雨後及模擬檢視，均為 1080 × 1590。重寫後與初始空白檔逐位元組相同。Chrome 模擬 Safari 識別 [390 × 844 預覽](fallback.jpg)，按 Download PNG 後另驗證一張 PNG。
