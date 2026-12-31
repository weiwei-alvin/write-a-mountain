# 06 宣紙與墨色｜畫面通過，指定桌機待驗，未簽核

台北 2026/12/31 13:48–13:51，排程 1/2 09:00，agent。基準 stage-11 dd88178，受測 stage-06 9f94f21。本頁為摘要，原文見 prompts/06.md。未推送或部署。

核對附件 v2 SPEC.md、START.md、repo tickets/06-ink-wash-look.md、05 工單及 evidence/10B/EVIDENCE.md。05B 無真人與目標機驗收紀錄可核對。10B 有 361 步網頁紀錄與 3,600 步重播證據。只檢查 06，未重驗或簽核其他階段。

paper.js 固定種子 617 產生紙紋與纖維，書寫和 3D 共用。wash.js 扣除基面坡度後依相對高度、法線與紋理分配墨色。原本的 256² 地形、鏡頭、降雨和水流未修改，沒有動態霧或新增景物。

|項目|實測|狀態|證據|
|---|---|---|---|
|無外部模型或付費素材|程式生成紙紋與墨色，沿用本機 Three.js|通過|paper.js、wash.js|
|濃淡|俯視 8 位元灰階，山脊 77、底橫山腳 135、地面 230，越低越濃|通過|tones.json、top-gray.png|
|字與三峰|標準俯視可見山，平視 10° 三峰分離，中峰最高。兩谷相對較低峰的局部谷深比為 28.20%、29.04%|畫面檢查通過|top.png、front.png、side.png、三張 -gray.png、terrain.json|
|雲端書寫 30 秒|平均 59.7 次/秒，53–61，30/30 窗達 30|通過（輔助）|desktop.json|
|雲端環視 30 秒|平均 3.5 次/秒，2–4，0/30 窗達 30|未過（輔助）|desktop.json|
|Windows Chrome UHD 710|無此機器，無紀錄|待驗|無|

以 tests/03.json 的 standard 在正式頁面按 Raise 後拖曳。正面方位 0°、側面 90°、俯視垂直。灰階縮圖各 320×320。取俯視相對座標 (0.50,0.45)、(0.36,0.78)、(0.10,0.10) 的 13×13 灰階中位數。首輪裝置像素比 1.5 測得 68、135、230，交付圖及正式複測使用像素比 1。

Linux Xeon Platinum 8573C、Chromium 156.0.8078.79、SwiftShader、1482×687，無 /dev/dri。https://local.invalid/ 由 Playwright 本機攔截。開啟減少動態以略過轉場。兩次測試分別連續模擬書寫和水平拖曳，各 30 秒，逐秒分窗，逐次確認 stroke 或 drawElements 被呼叫。記錄有繪圖的動畫回呼，非螢幕呈現幀數。軟體繪圖結果不能外推指定 GPU，也未據此改動網格或降級。

重跑需 Playwright、Chromium、Pillow 與 Node。在 repo 根目錄執行：

```sh
python tests/06.py --fps
node tests/03.mjs /tmp/check06
```

下一步補 05B 紀錄，在指定 Windows Chrome UHD 710、約 1482×687 用受測版本各錄書寫和環視 30 秒，核對實際呈現幀與逐秒數據。每項至少 29/30 窗達 30 FPS 才通過。未代替真人裁決。
