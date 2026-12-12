# WHW｜前後端整合架構審查 v3 — P1 跨層收斂

**日期：** 2026-12-12  
**輸入：** architecture-review-v2.md、SRS、SAD、SDD、SDD-FE、V&V、frontend-contracts.schema.json、frontend-model-map.json、既有靜態驗證原件。  
**性質：** P1 設計契約收斂與文件同步；不是人工大審查、產品驗收或實作授權。

## 1. 結論

**P1-01～P1-04：設計層 4/4 已收斂。** 所有修訂保留既有 AC/IC/DM/DC/FE-C/FE-T/Task/Check 身分；沒有新增產品核心模組、HTTP 路由、Task、Check 或驗收分母。

P0-01～P0-04 維持 v2 已收斂。P1 收斂後仍是候選工程原件，須納入使用者整體人工大審查。正常瀏覽器、真實 HTTP、IndexedDB 多分頁/逐出、CSRF/CORS、部署子路徑及產品效果仍 NOT_RUN；正式實作與 C02 維持暫停。

## 2. 四項 P1 裁決

### P1-01｜Work Locator 計數域 — 已收斂

- Work Locator 只計算 DC07 中已成功保存的 PendingWorkRef，顯示「本工作區已保存的工作引用」及每筆引用最新可得的 IC06 狀態。
- 不宣稱端點、其他裝置或全域未決工作總數；未查詢、查詢失敗、授權上下文變更及引用遺失均顯示待查/未知，不推導不存在。
- 不新增全域工作清冊 API 或產品模組。

### P1-02｜API Client 安全傳輸 — 已收斂

- Native 僅呼叫目前 Workbench 同源 API；可信 bootstrap 提供含安裝子路徑的 `apiBasePath`，解析後檢查 origin/path containment。
- Native 使用 `credentials: same-origin`，API redirect 設為拒絕；不向跨 origin 傳送 cookie、Authorization 或 CSRF token。
- 若選用 cookie 認證，unsafe method 必須使用 session-bound CSRF header；token 缺失/取得失敗時 fail closed，不存入 DC07 或 URL。
- Native 不依賴 CORS；V05 Connected 需獨立 endpoint-bound client、HTTPS/CORS/identity/scope 驗證，不共用 Native session。實際認證產品與 token 格式仍未核定。

### P1-03｜V01／V05 前端邊界 — 已收斂

- V01 是單一 Native 部署 endpoint；只允許端點明確供應的合法 scope 切換，不提供任意 endpoint 登錄或 Connected 多端點 UI。
- FR10 的 Standalone/Connected 完整跨端互動屬 V05，保留遠期義務，不把共用語意或 context 測試誤報為產品功能。
- FE-T01 的 A→B→A 僅為隔離 context fixture，保留舊回應失效測試，不擴張 V01 範圍。

### P1-04｜DC07 多工作保存與競爭 — 已收斂

- DraftView 以 `draftRef`、PendingWorkRef 以 `(instance, scope, intentId)` 為獨立記錄 key；各自帶 `recordRevision`，與 DraftView 語意 revision 分離。
- 更新使用原子記錄級 compare-and-set；同 key stale write 回報 conflict，不 last-write-wins；不同 key 不互相覆蓋。
- WorkspaceSnapshot 僅是讀取/匯出聚合投影，不是寫入單位。V01 瀏覽器儲存首選候選為 IndexedDB；`localStorage` 不作權威工作引用儲存。
- IC05 前交易完成並讀回核對 intent/plan binding；交易失敗、配額不足、衝突未解或讀回不符不得 dispatch。
- IndexedDB 仍可能因使用者清除或瀏覽器逐出而遺失；文件不宣稱永久保存。正式瀏覽器支援矩陣與實際儲存驗證未完成。

## 3. 文件與契約同步

| 原件 | 同步內容 |
|---|---|
| frontend-design.md | Work Locator 計數域、Native API Client 安全傳輸、V01/V05 範圍、DC07 record-level CAS/IndexedDB 候選、既有 FE-T01/02/06/07/08 判準 |
| detailed-design.md | DC07 記錄 key/recordRevision/原子更新/readback；安全傳輸與 SDD-FE 互相引用；OpenAPI 11 路由數同步 |
| frontend-contracts.schema.json | DraftView/PendingWorkRef 增加 recordRevision；WorkspaceSnapshot schemaVersion 2 並標示為聚合讀取/匯出投影 |
| frontend-model-map.json | M09/M10 增補 Work Locator、API Client、V01/V05、DC07 concurrency coverage |
| verification.md | P1-01～04 映射至既有 FE-T01/02/06/07/08 及 CK29/32/34/35；所有案例 NOT_RUN |
| engineering-baseline.md | 將本審查列為 P1 收斂紀錄與工程導航；維持整體人工大審查及實作暫停 |
| validate-frontend.py / frontend-validation.json | 加入 schema revision、記錄級競爭模型、Work Locator/API Client/V01-V05 靜態檢查 |
| validate-spec.py / spec-validation.json | 修復既有靜態驗證器與目前 schema/OpenAPI/模型數量不一致，重新產生結果 |

## 4. 靜態驗證與證據界線

- 前端靜態驗證：**134/134 PASS**；檢查 JSON Schema、正負樣本、跨文件/模型追溯及 P1 設計模型。
- 主規格靜態驗證：**1183/1183 PASS**；檢查後端 JSON Schema、OpenAPI 引用、FR/Check、資料/介面模型及 Graphviz/SVG 一致性。
- 靜態驗證不執行瀏覽器、IndexedDB、真 HTTP、CSRF、CORS、Hosting、資源效果或多分頁競爭。FE-T01–12 與原產品測試仍 NOT_RUN。
- 本輪發現舊 `validate-spec.py` 的 schema example、OpenAPI route count 與模型數量檢查未跟上現行 P0 原件；已同步修正驗證器後重跑，不將舊 1148/1148 記錄沿用為本輪證據。

## 5. 最終裁決

- P0 設計契約：4/4 已收斂（v2）。
- P1 設計契約：4/4 已收斂（本輪）。
- 靜態規格檢查：以本輪兩份 JSON 證據為準。
- 產品/瀏覽器/HTTP 驗證：NOT_RUN。
- 整體人工大審查：待使用者進行。
- 正式產品實作/C02：維持暫停，未取得實作授權。

G03、R13 RC4、R14、3A/5TG、4 Task/11 Check、三條依賴、固定 C02、原成果認列與全部驗收義務均不變。