# WHW｜驗證與確認規格（V&V）

文件規範化版 6 · 2026-12-12 · 待整體人工審查的工程原件

SE-I07。輸入：[SRS](requirements.md)、[SAD](system-architecture.md)、[SDD](detailed-design.md)、[SDD-FE](frontend-design.md)、R13 RC4 C 及 `tasks.md` R14。此文件定義驗證方式，非測試報告、非新 Task/Check 或正式驗收裁決。原 Check 及固定交付標準不降低；實際完成依 record.md。新產品 0% 現行認列，歷史成果保存。C02 仍暫停；驗證設計不授權啟動。

## 1. 驗證策略

先對固定原件、build、依賴、Runtime/SAPI、有效配置、實際身份、作用域及版本建立定位。設計級核對判斷責任與契約一致；隔離試驗可驗可行性但不冒認產品驗收；正式產品驗證使用真實可運行候選及代表合法環境，正負例與獨立 oracle（實際內容、資源觀測、原始回執、可確認版本等）對照。測試者不以產品自身宣告替代效果；有副作用測試使用明示隔離 fixture，無法安全實測標明未驗。每個結果保留需求／契約／Check、固定版本、環境、輸入、預期、實際、證據位置、適用性及限制；PASS/FAIL/NOT_RUN/BLOCKED 如實呈現。需對變更受影響契約、證據和既有功能回歸；不一律重跑全部，不能沿用失效證據。正式接受須符合原全部義務，由實際裁決保存。

## 2. 正式 Check 接入

以下原標準取自 `tasks.md` 現行區；不是新註冊。C01–C03、F00–F08/H01–H03、Preview 全部固定義務仍由原固定 REQUEST 及證據補充，不得被下表摘要取代。

- CK29 可部署入口：CK10/12/14/15/27 的適用標準，真實 build/清冊、子路徑、有效程式與 SAPI、bootstrap/summary、入口/配置/契約診斷、私有資料與認證保護、部署/卸除及耗時。TG11/TG05/TG06。
- CK30 環境與能力：CK02/03/04/06/11/16/20/21(單後端)/22/28，真實需求導向 Info、全部當前 API 登記與安全驗證分類、代表四狀態與 scope/build/條件失效重驗、正負/獨立 oracle，未知保留。TG11/TG12/TG05/TG06。
- CK31 資源與比較：CK23/24 原完整標準，真實有界清冊/分頁/部分，身份、來源、內容、同名、大小及錯誤、真本地選擇、唯讀計畫、同 size/mtime 不同內容及過期反例；未選或遠端獨有不自動刪除。TG05/TG06。
- CK32 安全變更與回復：CK25、F01/02/06，真實多資源選擇性新增/修改、前置重查、內容/授權、意圖先持久化、分目標結果、未知義務/重送、重啟、回復新工作（含新增檔移除）、失敗及獨立磁碟核對；限制明示。TG06。
- CK33 真實能力成長：CK18/22/28 及 R13 P02，既有 R6 實作按用途承接、代表新增適配的契約/實作/驗證/發布/回退/重驗及消費、真實版本差異與未影響功能回歸，F03–07/H01–03。TG12/TG06。
- CK34 真實 Native 工作台：CK07/26 原完整標準，正常隔離瀏覽器完整 Info/Tests→比較→審查→更新→核對→回復，桌面/手機、鍵盤、深淺色、reload、console/network/截圖與獨立實際資料核對。TG05/TG06。
- CK35 Preview 修正及驗收：原 P01 與 B01 E01 全部既定反例、build 與瀏覽器、實際本地/合成分離、工作保存；Pages 資格/範圍另裁決，不阻塞 Native；不得以合成代 Native。無獨立 Target 註冊（仍是已核可交付義務）。
- CK36：至少另一個非固定四檔的代表隔離合法工作區，實際比較其資源／設定／限制和未知，完整/部分正確，依工作需求取得足夠觀測；不破壞 V01 已有效操作。TG11/TG06。具體環境樣本待可用及需求確認，暫不派工。
- CK19：兩種真實 backend 的相同代表契約、工具子功能及部署流程，以同一共用前端/測試向量實測；明示缺失能力、環境差異與擴充成本，無須依賴第一語言 runtime（TG05, TG06）
- CK21：當前部署的 catalog、handler/版本、驗證條件與實際結果一致，所有已註冊操作有可測/缺條件/未驗證等明確分類；兩種既有真 Runtime 的共用描述、代表安全驗證與缺失案例實測，Mock 證據分離；無法安全實測的操作不得認作通過（TG05, TG06）
- CK09：真實需求下功能與適用價值；同初始內容與完成條件，實際比較首次摘要/操作時間、人工步驟、能力覆蓋、總傳輸與 payload（含必要比較開銷）、準備/儲存成本、結果、回復及限制；不以合成計畫 bytes 或 VHC 歷史推論冒認實測（TG06, TG08）

## 3. 需求—設計—驗證追溯

| 需求 | 設計定位 | 既有驗收 |
|---|---|---|
| FR01 | IC01/09；SAD 部署 | CK29 |
| FR02 | IC01/08；SDD 環境/證據 | CK30/36 |
| FR03 | IC02/08；SDD 能力目錄及證據 | CK30/33/21 |
| FR04 | IC03/08；DM06/DC05 | CK31/36 |
| FR05 | IC03/04；DM07/08 | CK31/32/34 |
| FR06 | IC04/05/08/09；SDD §4–5 | CK32/34 |
| FR07 | IC06/03；DM10、SDD §5/8 | CK32/34 |
| FR08 | IC07/02；DEM/OP/AD/TS/RL/EV/CS | CK30/33 |
| FR09 | IC01–06/10；SDD §8、SDD-FE §3–10 | CK34/35 |
| FR10 | IC10/03–06；SDD 跨端及可攜 | R13 P03、V05 |
| FR11 | IC01–03/07/08；SAD/SDD 適配 | CK19/21/36 |
| FR12 | IC01/07/09；SAD 部署維護 | CK29/33/09 |

12/12 有設計與驗收責任定位，不代表產品通過。FR10 遠期 P03/V05 並非新增 Check；Preview CK35 無獨立 Target 權重但須完成。V01 不要求全部遠期能力；V03 不可延後首版代表增量；TG05/TG06 完整成果須真第二適配。

## 4. 驗證場景與獨立判準（設計，未執行）

| 原責任 | 代表場景／反例 | 預期與獨立證據 |
|---|---|---|
| CK29 | 子路徑啟動；入口/配置/契約錯；私有資料；版本更新及卸除 | 合法入口及真 build/SAPI 觀測；未授權存取被拒；移除不破壞原資源。獨立 HTTP、build 清冊、磁碟原件、耗時。 |
| CK30 | 需求導向摘要、全當前目錄；缺 adapter、未驗、矛盾、失效及重驗、同名重裝 | 四態技術判定及執行條件分離；以真 fixture 已知結果、實際 loaded identity、作用域及版本比對；未知不冒認成功。 |
| CK31 | 多資源、部分清冊、分頁、不同來源同名、同大小/mtime 不同 bytes、過期比較 | 實際清冊及已知 bytes 獨立比對，缺失與未知分離；未選/遠端獨有不自動刪除。 |
| CK32 | 合法多資源新增/修改、未審查/竄改/失效計畫、同 review 並發、不同工作同資源、意圖保存失敗、效果後回執失敗、重送/重啟/回復 | 效果前意圖已保存；同 review 不重複；未知可核對，保留部分結果；資源版本競爭依實際條件拒絕或控制。用獨立資源前後 bytes、持久紀錄及故障注入；回復為新工作且不破壞外部變更。 |
| CK33 | 代表新增能力、錯誤候選、可信切換、回退、重驗、未影響功能回歸 | 拒絕不可信/不相容包且保留活動版本；真實實作版本與已知 fixture oracle 一致；驗證新 generation，不復活舊 EV。 |
| CK34 | 正常 browser 從環境/能力到資源、審查、實際更新、核對及回復；切端點、亂序、逾時、reload、桌面/手機、鍵盤、深淺色 | 實際操作連貫，原工作可定位、來源目標清楚、無盲目重送；console/network/截圖及獨立實際資源核對。需合適合法正常瀏覽器。 |
| CK35 | Preview 本地檔案與合成環境分離、工作保存、原 E01 反例、build/browser | 真本地選取/比較/保存，合成資料明示；安全靜態成品及正常互動；Pages 資格/範圍另裁決，無未授權發布。 |
| CK36 | 非固定四檔陌生代表工作區、未知/部分與需求導向觀測 | 實際環境及清冊 oracle，不預填固定結果；保留 V01 已驗行為。 |
| CK19 | 兩種代表真實不同後端獨立部署、同前端和代表契約 | 實際 HTTP/工具流程/部署；同一語言 SAPI 或 mock 不算第二 Runtime，明示差異及適配成本。 |
| CK21 | 兩個真後端完整當前 catalog/handler/版本、安全驗證、缺失操作 | 登記與實際實作/結果相符；未驗及不可安全測試保留，不能以合成代真實。 |
| CK09 | 代表合法維護需求，同起始內容及完成條件，既有方式對比 WHW | 實際首次摘要時間、操作時間、步驟、覆蓋、總傳輸及 payload、準備/儲存成本、效果及回復限制；不以計畫值或模擬值冒認實測。 |
| R13 P03 / V05 | 真跨來源 browser、HTTPS/CORS/認證、兩端點部分結果、Discover/Review/Reconcile/Resume | 各端點獨立權威、合法連線及逐目標結果；匯入不恢復權限、不承諾全域交易。 |

### 4.1 結構化測試案例候選

[test-cases.csv](test-cases.csv) 採固定欄位 ID、原 Check、FR、fixture、procedure、expected、oracle、status。13 項代表案例定位 11 項既有 Check 與遠期 P03/V05；每個均為 NOT_RUN。它不取代 §2 原條文或完整固定反例；具體輸入、測試步驟、執行環境及驗收者須依固定實作進一步細化。參考 IEEE 1012-2024 與 ISO/IEC/IEEE 29119-3:2021 公開範圍，非完整標準模板符合性聲明。

## 5. 已保存的可行性證據及適用限制

| 來源（原件在 /WHW） | 記錄結果 | 可用於／限制 |
|---|---|---|
| R6 抽象模型，研究原件 §9.5 | 256 守衛＋120 終局枚舉 | 有限自洽檢查，非真實並發、授權或產品。 |
| R7 `whw-r7-persistence-probe.py` / `whw-r7-persistence-evidence.json` | 18/18 | Python/Linux/overlayfs 雙程序及退出點；非斷電、磁碟錯誤、PHP HTTP、跨資源競爭。 |
| R8 `whw-r8-runtime-probe.py` / `whw-r8-runtime-evidence.json` | 非特權 8/8；初次 root 7/8 | PHP CLI/loopback、OPcache 刻意配置、is_writable 觀測；非真寫入、多 worker、Apache/FPM。 |
| R9 `whw-r9-probe.py` / `whw-r9-evidence.json` | 16/16（11 雙端向量、4 合成結果、1 binary hash） | 有限 PHP schema 子集、Python CLI，非真 HTTP、完整 schema、認證或第二後端。 |
| R10 `whw-r10-probe.mjs` / `whw-r10-evidence.json` | 14/14 | Node 模型、Map 模擬保存、合成回執；Chromium sandbox 啟動阻塞；正常 DOM、鍵盤、畫面、真保存、跨頁籤、亂序回執、分頁追加未驗。 |
| R11 `whw-r11-probe.py` / `whw-r11-evidence.json` | 15/15 | PHP loopback、固定 token、唯讀單檔、測試 digest、固定回退；非正式認證/TLS/CSRF、寫入、可信供應鏈、真 Hosting。 |
| R13 RC4 `/WHW/r13-rc4/` | 64/64 HTTP/發布、36/36 離線介面 | 原有界 fixture，非第二 Runtime、正式信任鏈或 Native 完整驗收。 |
| C01 `/WHW/v01-final-runtime/`、`/WHW/v01-c01-final-review/` | lint 5/5、雙 SAPI 各 26/28、最終隔離 3/8 | 既有候選 CHANGES_REQUIRED；未審查計畫、loaded profile、建置隔離等缺陷仍需處理；非新架構驗收。 |

原 R3–R12 研究及證據細節見 [研究原件](research-architecture-r3-r12.md)，原工程接入見 [歷史接入](research-engineering-intake.md)。本次只做文件整合，未重跑實驗。所有原件保留。

## 6. 未決與實作接受邊界

具體真實 Hosting、驗證工具鏈、容量、正式認證、可信發布方案及完整 wire/schema 待設計裁決或實作。正常瀏覽器既有阻塞不得繞過；若環境不足，相關測試 NOT_RUN/BLOCKED，不減原責任。正式新產品驗收未開始；既有 C02 固定 REQUEST `9959940ad9c06b46b4073e112b0f663295c0b5de` 原樣保存，後續採用或替代須在整體大審查與實作授權後裁決，不重派、不提前解除。正式安裝/運行/維護文件依實際候選、環境、配置和驗證形成，不虛構。

## 7. 文件與模型靜態驗證

[validate-spec.py](validate-spec.py) 與 [spec-validation.json](spec-validation.json) 為本輪規格靜態檢查原件：JSON Schema metamodel、正負樣本、OpenAPI 局部結構與外部引用、決策表枚舉、FR/Check 原文與引用、Graphviz 來源及 SVG 檔案。並非真實產品測試或 OpenAPI 官方完整符合性驗證。實際可測範圍與結果以 JSON 為準；OpenAPI 全規格 validator、UML metamodel 與付費標準完整條文未取得，不能宣稱其符合性。

### 7.1 規範化版 3：跨模型及語意反例

既有 `validate-spec.py` 擴充介面映射、HTTP 路由綁定、圖的元件/領域 ID 與狀態守衛、回執關聯及總結判定的正負例；對應 INV04/05、FR06/07、CK32/34。新增 Schema 型別均以正例、缺欄位、額外欄位測試。以固定的原需求/Check 條文比對來源（不修改義務）。實際靜態結果見 [spec-validation.json](spec-validation.json)。檢查範圍是代表設計模型與候選資料，不等於完整 UML、OpenAPI 官方 validator、正式產品或安全驗收；原 test-cases.csv 仍 NOT_RUN。

### 7.2 規範化版 4：DC06 實作剖面隔離驗證

[persistence-probe.py](persistence-probe.py) 與 [persistence-evidence.json](persistence-evidence.json)：PHP CLI 有界真實鎖及檔案實證 34/34，對照 SDD §9.1、INV01–05、FR06/07、CK32。實際驗證正常提交、同一審查兩程序競爭、不同審查同一資源、原意圖查詢、前置版本不符、提交前後/marker 後/效果後/回執後退出；Python 直接讀 ledger 與資源 bytes/hash。只在固定暫存 fixture 測試，不涉及正式資料。原 test-cases.csv 仍為 NOT_RUN，原 CK 全部保留。

正式產品必補：真 HTTP 並發、實際身份/撤權、意圖寫入失敗與磁碟故障、斷電及目錄耐久、ledger 損壞拒絕、外部寫入競爭及資源別名、真正逐目標回復、內容 staging/摘要/配額；未決核對需要獨立歷史效果證據；不能以目前 hash 相符代替。受限環境不降低驗收。靜態驗證另外重跑既有規格檢查。


## 8. SDD-FE 前端設計驗證細化（既有 CK34/CK35）

[frontend-design.md](frontend-design.md) 定義 FE-T01–FE-T12，這些是既有 CK34/CK35 的設計級測試案例分解，不新增 Check、不改權重或正式分母。

| 案例群 | 原 Check | 驗證責任 | 目前狀態 |
|---|---|---|---|
| FE-T01–03 | CK34 | 隔離 context A→B→A（非 V01 endpoint-switch UI）、scope/query 隔離、snapshot/cursor 分頁一致性 | NOT_RUN |
| FE-T04–05 | CK34 | draft revision/review binding、能力驗證往返及 stale 裁決 | NOT_RUN |
| FE-T06–08 | CK34 | DC07 交易/讀回失敗阻止 dispatch、timeout/reload 原身份查詢、跨分頁記錄競爭、Work Locator 僅計算已保存引用 | NOT_RUN |
| FE-T09–11 | CK34 | 鍵盤/焦點、窄畫面/縮放、status/live message | NOT_RUN |
| FE-T12 | CK35 | 真本地檔案、合成 Preview 隔離、保存及未授權發布反例 | NOT_RUN |

WCAG 2.2 AA 為 SDD-FE 的設計目標候選，不代表已採納正式符合性聲明。驗證須以實際正常瀏覽器、鍵盤操作、螢幕閱讀器/輔助技術、桌面/手機、縮放、深淺色、console/network、截圖及獨立資源 oracle 執行。R10 Node 14/14 是狀態模型證據，不可代替 FE-T01–12。瀏覽器執行環境受阻時保留 BLOCKED/NOT_RUN，不得繞過安全政策或降低原 CK34/CK35 標準。

## 9. P0 契約收斂的驗證追溯（既有 Check，不新增）

- **P0-01 → CK31/CK32/CK35、FE-T12：** 真本地 File 明確選取；LocalSourceRef digest 對應 bytes；未選項目不推定刪除；stageRequestId 預保存；multipart bytes 真傳輸；端點獨立重算 length/SHA-256；錯誤 scope/target/hash/length/容量拒絕；Review 綁定正確 StagedContentRef；重試同 ID 同 bytes 不重複建立，不同 bytes 衝突。所有產品驗證 NOT_RUN。
- **P0-02 → CK35、FE-T12：** HTML/SVG/JavaScript/XML/PDF/Office/未知內容不得在同源執行；文字使用 text node；允許 raster image 需 allowlist+signature；object URL 正確 revoke；內容 API attachment/octet-stream/nosniff；無文件導覽、iframe/object/embed/innerHTML。NOT_RUN。
- **P0-03 → CK32/CK34、FE-T06/07：** IC04 對相同 plan revision 回傳穩定 intentId；PendingWorkRef 必須先保存；保存失敗不得 IC05；相同 intentId 查既有工作；同 tuple 不同 intentId 與同 intentId 不同 tuple 衝突；IC06 NOT_FOUND 僅在可信完整 ledger 下成立。NOT_RUN。
- **P0-04 → CK34、FE-T01/02：** endpoint/scope 不變時切換有效 principal/授權上下文，authContextGeneration 輪替；舊 response/review 被拒、viewEpoch 推進、敏感 projection 清除；PendingWorkRef 保留原身份但 IC06 重新授權。NOT_RUN。

`contracts.schema.json`、`frontend-contracts.schema.json`、`openapi.json` 的靜態一致性檢查只證明規格結構與引用，不等於真 multipart、PHP staging、HTTP、身份切換、CSP 或產品驗收。

## 10. P1 跨層收斂的驗證追溯（既有 Check，不新增）

- **P1-01 → CK34、FE-T08：** Work Locator 只能計算 DC07 已保存 PendingWorkRef，並以每筆最新可得 IC06 結果顯示狀態；不得聲稱端點/全裝置總數，也不得由查詢失敗推導工作不存在。NOT_RUN。
- **P1-02 → CK29/CK34、FE-T02：** Native 子路徑使用可信 bootstrap `apiBasePath`；只發同源請求、`credentials: same-origin`、拒絕 redirect 跨 origin；cookie auth 的 unsafe method 帶 session-bound CSRF header，缺 token fail closed；不得向任意 origin 洩漏 cookie/token。Connected 的 HTTPS/CORS/identity/scope 分離僅屬 V05。NOT_RUN。
- **P1-03 → CK34/CK35、FE-T01：** V01 Native 固定單一部署 endpoint，scope 僅限 endpoint 明確供應的合法範圍；不把 endpoint selector 誤讀成 Connected。A→B→A 僅以隔離 fixture 驗證 context invalidation。FR10 完整 Standalone/Connected 仍屬 V05，既有遠期義務保留。NOT_RUN。
- **P1-04 → CK32/CK34/CK35、FE-T06/07/08：** 兩筆不同 PendingWorkRef 在不同記錄 key 下並存；同 key stale recordRevision 寫入衝突且不得覆蓋；整體 WorkspaceSnapshot 不可作寫入單位；交易失敗/配額不足/讀回不符不得 IC05；交易完成後讀回需與 ReviewedPlan intent/plan binding 一致。NOT_RUN。

上述只增加既有 FE-T01/02/06/07/08 的設計判準，不新增 FE-T、Check、權重或產品分母。瀏覽器端 IndexedDB 交易、跨分頁競爭、儲存逐出、實際 CSRF/CORS、子路徑部署與產品效果仍須依原 CK29/CK32/CK34/CK35 真實環境驗證；靜態檢查不等於產品通過。
