# WHW-R13-PREVIEW-01 回傳

## 結果

狀態：**PARTIAL**。

本次在 `handoff/whw-r13-preview-01` 完成隔離的 P01 Preview 工程，未重置既有後續實作、未 merge、未發布。固定交付點為 `107bfc62a8a0589423480ae5e0166e022c57aa59`；`REQUEST.md` 位於該提交，`ARCHITECTURE.md` 位於其固定 ancestry parent `622d357`，兩者均已核對。既有工程與 return 保留，新增驗收修正提交：`31d305e62d353d8b83fb7a9e66414fa5a25a8931`。

## 已交付工程

- `preview/r13/` 是獨立靜態 Preview，不修改舊產品、R12-T06、CAP-R1 或其他 handoff。
- Native Preview 以 Alpha/Beta 兩個明示 `synthetic` identity 展示環境探索、完整/部分清冊、資源預覽、Web/Data table 服務視角、選擇性 plan、過期拒絕、未知回應核對與安全回復。
- Standalone 以瀏覽器真實 file chooser 讀取本機 bytes，區分完整目錄/部分選取，保留二進位/空檔/同大小不同內容的 digest 語義、duplicate path 與摘要算法邊界，支援內容預覽、文字草稿、選定變更計畫匯出；不上傳、不改寫原檔。
- Work continuity 保存一致的 synthetic state/lineage、generation、unknown obligation 與 bounded metadata；模式/環境/重新觀測/重新整理不丟失工作。匯入驗證 `whw.r13.work` schema/version/plan/receipt/identity/scope，malformed 保留原工作；缺原始內容不允許執行。
- Model 實作 stale generation/identity 拒絕、歷史回執隔離、未知結果明確結案與「回復 = 新計畫」；能力不足及不合法 plan 在 Model 層拒絕。
- Native Web/Data table 具專屬 synthetic work，支援逐目標 partial/unknown 結果；Growth 具 DEM/OP/AD/TS/RL/EV/CS，只有 EV 通過才可發布，失效會阻斷已知 consumer。
- `build.mjs` 產生可重現、相對資產路徑、repo 子路徑可用、無外部網路的 `preview/r13/dist/`，含 `.nojekyll` 與 manifest；保護輸出路徑，不允許任意遞迴覆寫。

## 驗收

| 項目 | 判定 | 證據 |
|---|---|---|
| PV01 共用產品/Native/Standalone/響應式/深淺色/鍵盤 | PASS | `preview/r13/`、browser log |
| PV02 真實本地 bytes/比較/預覽/匯出/不上傳 | PASS | browser log；真實選取、同名不同內容、草稿及選定計畫匯出 |
| PV03 合成 Native 閉環、未知結果、核對/回復、服務邊界 | PASS | browser log、model tests；6/6 Chromium replay flows |
| PV04 能力成長與安全 synthetic fixture | PASS | browser log；EV→RL→CS 與失效阻斷 |
| PV05 工作延續與匯入邊界 | PASS | browser log、model tests、storage guard |
| PV06 代表性產品品質 | PASS | browser log；390/1280 均無水平溢出 |
| PV07 靜態 build 與 Pages 安全發布 | PARTIAL | build PASS；Pages BLOCKED，見下節 |
| A01 自動化測試 | PASS | 29/29（含原有回歸與 13 項 F01–F07 反例），`logs/r13-preview-tests.tap` |
| A02 真實瀏覽器 | PARTIAL | 6/6 指定功能重播、viewport、console PASS；network inspector 與 screenshot API NOT_RUN |
| A03 build/rebuild/subpath/clean install | PASS | build tests、manifest；未上線所以沒有公開 URL 驗證 |
| A04 diff scope | PASS | 僅 `preview/r13/` 與本 handoff return |
| A05 true-local/synthetic/not implemented 分類 | PASS | 本文件、`evidence.json` |

自動驗收命令與結果：

```text
node preview/r13/build.mjs                         PASS
node --check preview/r13/app.mjs                   PASS
node --test --test-reporter=tap preview/r13/tests/*.test.mjs  PASS (29/29)
git diff --check                                  PASS
```

Build identity：`7413c0579b35b31c6183247ca92ebdde379407f2f0c9c5f9c1cb05091f2715f7`。

## Pages 安全判定

判定：**BLOCKED；未發布**。

GitHub connector 讀取 repository metadata 顯示 repo 為 private，帳號具 admin/maintain/pull/push；Pages endpoints 無法由 connector 驗證，GitHub settings UI 要求登入/顯示 Page not found，且預期 URL `https://s10459020.github.io/webhost_workbench_develop/` 實際為 GitHub Pages 404。故目前沒有可驗證的 Pages eligibility、既有 site scope 或 deployment source，也沒有證據證明可在不改可見性、不覆蓋站點、不擴權的情況下發布獨立 Preview。

沒有登入、沒有改 repo 可見性、沒有改 Pages 設定/部署來源、沒有覆蓋既有站點、沒有發布嘗試。可部署成品已保留於 `preview/r13/dist/`，其 manifest 為相對路徑、`externalNetwork: false`，只包含安全 synthetic/device-only 程式與資料。

需要另行決策/授權：確認該 private repo 的 Pages 資格、既有站點與 deployment source，並明確授權一個不覆蓋既有站點的 Preview 路徑；本工程不自行做這些改變。

## 限制與未實作

- screenshot：NOT_RUN，瀏覽器兩次 screenshot API 均回傳 `Unable to capture screenshot`；不冒認截圖。
- network：NOT_RUN，現有瀏覽器工具沒有 network-log inspector；以靜態 source/build 檢查確認沒有 fetch/XHR/WebSocket、外部 asset 或任意 code execution。
- P02 真實 Native、P03 Connected、P04 其他正式發布不在本 P01 scope，未冒認完成。
- 真實 host/PHP/runtime、真實 capability release、跨 origin/CORS/認證與正式 Pages 上線未實作/未驗收。

## 證據索引

- `return/evidence.json`：機讀驗收與阻塞結果。
- `return/logs/r13-preview-tests.tap`：raw automated test log。
- `return/logs/browser-acceptance.md`：raw browser acceptance notes。
- `return/logs/pages-check.json`：Pages eligibility/site/deployment 檢查。
- `return/logs/screenshot-status.json`：截圖 NOT_RUN 原因。
- `preview/r13/dist/manifest.json`：可部署成品與 build identity。
