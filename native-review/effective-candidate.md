# WHW｜跨文件有效候選視圖 R2

**日期：** 2026-12-13  
**性質：** 跨文件閱讀整合；不是新規格、正式核定或取代來源文件。  
**涵蓋來源：** SAD §8、SDD §11、SDD-FE §15、V&V §9–§10，以及 Library `/WHW/` 的 `contracts.schema.json`、`frontend-contracts.schema.json` 結構對照。

> **先看狀態：** 以下整理的是目前可從來源文件讀出的有效設計候選。SDD §11 明確優先於 SDD 較早候選敘述；SDD-FE §15 明確優先於 SDD-FE 較早候選敘述。這個頁面只幫助讀者理解優先關係，不會把候選變成已採用設計。產品實作及 C02 仍暫停；P0／P1 對應的產品測試仍為 NOT_RUN。

## 1. 如何判斷哪一段目前優先

| 文件 | 目前有效閱讀規則 | 責任定位 |
|---|---|---|
| SRS v4 | 定義產品問題、需求及本次 Native 審查範圍；FR10 未納入副本不等於正式取消 | 產品承諾與需求邊界 |
| SAD v5 §8 | 提供 P0 跨層安全與資源權威的架構摘要 | 元件責任、部署與信任邊界 |
| SDD v7 §11 | 明確優先於 SDD 較早候選敘述，控制 P0-01～P0-04 的端點／資料／操作契約細節 | 後端權威、資料生命週期、操作身份與恢復 |
| SDD-FE v7 §15 | 明確優先於 SDD-FE 較早候選敘述，控制前端如何保存、顯示及安全呼叫 | 使用者互動、本地狀態、同源 API 與工作接續 |
| V&V v7 §9–§10 | 對應既有 Check 與 FE-T 案例，不新增 Check 或測試分母 | 驗證方法、證據範圍及狀態 |

**閱讀時的優先順序：** 先讀 SAD 理解系統責任；涉及端點事實、資料權威或外部效果時，以 SDD §11 的詳細規則為準；涉及瀏覽器狀態、畫面與前端請求時，以 SDD-FE §15 的前端規則為準；是否已被證明，最後回到 V&V 的驗證狀態與獨立證據。

較早段落不會整段失效。只有與較新收斂內容不一致的部分，才由明示的優先條款取代；其餘資料模型、設計背景與未衝突條件仍可閱讀。

## 2. P0 跨層契約收斂

P0-01～P0-04 是端到端安全與一致性的重要契約。每項都要同時理解端點責任、前端責任與驗證界線。

### P0-01｜本地來源、比較與內容暫存

**要解決的問題：** 使用者想把本地檔案與 Hosting 上的資源比較，並在明確選擇後更新目標。不能把瀏覽器選到的檔案摘要誤認為端點已驗證的內容，也不能在比較時就改動目標。

**目前有效候選規則：**

1. 本地來源只由使用者明確選取建立；不掃描未選路徑，不把未選項目推定為刪除。`LocalSourceRef` 是本次選取的暫時身份，記錄實際 bytes 的 length／SHA-256 與必要來源描述；檔名、路徑、大小或修改時間本身不能證明內容相同。
2. 本地 SHA-256 只作比較提示，不是端點證據、授權或可執行內容。遠端若沒有可信內容摘要，必須讀取獲授權的實際內容比較；取不到就保留 UNKNOWN，不以 size／mtime 推定相同。
3. 只有在使用者確認差異、明確把來源映射到目標並納入草稿後，才暫存真正需要新增／替換的 bytes。暫存前先把 `StageRequestRef` 保存到 DC07，再以 multipart 傳送原始 bytes；不得以 base64／JSON 包裝檔案內容。
4. `stageRequestId` 綁定同一來源、目標、metadata 與 bytes。端點必須從實際收到的 bytes 重算 length／SHA-256，檢查 instance、scope、target、授權、操作限制及容量。相同 ID／相同內容重送應回傳同一引用；相同 ID 綁定不同內容必須衝突。
5. 暫存不會修改目標資源。端點回傳 `StagedContentRef` 後，ReviewRequest／ReviewedPlan 必須綁定與 Comparison、草稿目標相符的暫存內容；只有被 Review 引用的內容能進入工作。
6. 未 staging 的本地檔案在重新載入後需重新選取並核對；已 staging 的 bytes 由端點私有保存。未決工作仍引用的內容不得清理；所有引用責任結束後才依端點保留政策回收，不虛構固定 TTL。
7. 目前只定義有界單次 multipart 傳輸，不宣稱分段／串流效能已驗證。

**前端如何承接：** `LocalSourceRef`、`StageRequestRef` 與 `StagedContentBinding` 是瀏覽器側草稿／暫存狀態；使用者明確選檔後才可建立。`LocalContentDescriptor` 是由已選檔案整理出的 IC03 比較請求資料，不等同於本地來源物件，也不因此成為端點證據。若檔案不可讀或無摘要，不得暫存。stage 前先保存 request reference；上傳後把本地請求狀態轉成端點回傳的暫存引用。重新載入時，未暫存檔案要求重新選取，已暫存內容則只保留端點引用。

**需要分清的三種資料：**

| 名稱 | 由誰建立／保存 | 用途 | 不能被誤認為 |
|---|---|---|---|
| `LocalSourceRef` | 瀏覽器由使用者明確選檔產生；本地只保存必要 metadata，不長期保存原始 bytes | 瀏覽器內的本地檔案暫時身份與來源定位 | 端點驗證證據、授權或已上傳內容 |
| `LocalContentDescriptor` | 前端從已選取的 `LocalSourceRef` 整理成 IC03 比較請求資料；端點原樣保存其 client-claimed provenance | 唯讀比較候選；其中 digest 只是用戶端提供的比較提示 | 端點觀測、可信證據、授權或可直接執行的內容 |
| `StageRequestRef` | 瀏覽器先保存到 DC07；`stageRequestId` 同時定位端點 staging 請求 | 在失聯或 reload 時辨識原暫存請求 | 目標已修改或暫存已成功 |
| `StagedContentRef` | Native 端點在核對實際 bytes 並私有保存後回傳 | 供 Review／工作引用已暫存內容 | 瀏覽器本地摘要或目標已套用結果 |

**Schema 邊界核對：** `frontend-contracts.schema.json` 的本地 `StageRequestRef` 含 `clientState`，它是瀏覽器保存／接續狀態；`contracts.schema.json` 的端點 `ContentStageRequest` 不含 `clientState`，而 `stageRequestId` 由 URL 路徑承載。不可把本地欄位誤送成端點 wire 欄位。這是本次讀回 schema 後確認的邊界，不代表實際 HTTP 已測試。

**來源：** SAD §8.1；SDD §11.1；SDD-FE §15.1；V&V §9 P0-01。  
**驗證映射：** CK31／CK32／CK35、FE-T12；產品測試 NOT_RUN。

### P0-02｜不可信內容的預覽安全

**要解決的問題：** 本地與遠端檔案可能含有 HTML、SVG、JavaScript 或其他主動內容。若在 WHW 同源頁面直接執行，檔案內容可能取得工作台所在來源的權限上下文。

**目前有效候選規則：**
- 本地與遠端 bytes 一律視為不可信。
- 文字只能以 text node／`textContent` 顯示，不使用 `innerHTML` 或任意 Markdown／HTML renderer。
- 只有 PNG／JPEG／GIF／WebP 等明確 allowlist 且通過 bytes signature 核對的點陣圖，可用 `<img>` 顯示；離開視圖或取消選取時撤銷 object URL。
- SVG、HTML、JavaScript、XML、PDF／Office、audio／video、未知或無法確認格式，只顯示 metadata 或安全下載，不在 WHW 同源環境執行。
- 禁止 iframe／object／embed、文件導覽、inline script 與 active preview。CSP 至少禁止 object／frame；內容下載預設 attachment、`application/octet-stream`、`nosniff`，且重新核對 instance／scope／目前讀取授權。
- 未來若需要主動網頁預覽，必須另有隔離 origin、sandbox、CSP、憑證隔離與網路政策，重新審查。

**範圍釐清：** 本審查網站為了閱讀 WHW 自己的受控工程 Markdown 文件而產生的靜態頁面，與 WHW 產品中「預覽使用者／遠端資源內容」是兩個不同情境。產品預覽契約仍禁止把不可信資源內容交給同源 Markdown／HTML renderer。

**來源：** SAD §8.3；SDD §11.2；SDD-FE §15.2；V&V §9 P0-02。  
**驗證映射：** CK35、FE-T12；產品測試 NOT_RUN。

### P0-03｜由端點簽發工作意圖身份

**要解決的問題：** 提交回應可能遺失；若前端自行產生新身份或盲目重送，可能讓同一個審查計畫產生重複效果。

**目前有效候選規則：**
1. IC04 建立 ReviewedPlan 時，Native 端點為精確 `(instance, scope, planId, revision)` 預留穩定 `intentId` 與伺服器端 `idempotencyIdentity`。這是可查詢的身份預留，不代表已建立 ExecutionIntent、已提交或已產生外部效果。
2. 同一 plan revision 必須回傳同一組身份；同 tuple 配不同 intentId，或同 intentId 配不同 tuple，均拒絕 CONFLICT。
3. `intentId` 是前端提交前保存與之後查詢的工作身份；`idempotencyIdentity` 是端點產生的 opaque canonical 去重身份。後者不是 client input、credential 或 bearer token，兩者不可混用。
4. 前端不得自行產生或替換 intentId。必須先將 ReviewedPlan 的 intentId、planId／revision、instance／scope 等資訊寫入 DC07 `PendingWorkRef` 並完成保存，再呼叫 IC05。
5. `ExecutionIntent` 使用端點生成的 `idempotencyIdentity`；SubmitRequest 只帶 endpoint-issued intentId 及原 PlanRef。IC06 永遠查詢原 intentId。
6. 逾時或 reload 後不自動重送，只查詢原 intentId。`NOT_FOUND` 只有在端點 ledger 可讀且完整性已確認時才能表示不存在；ledger 讀取或信任失敗不能當作不存在。

**前端如何承接：** ReviewedPlan 必須帶 endpoint-issued intentId；前端只保存並使用，不負責生成。DC07 保存失敗時不得提交。回應未知時保持原引用，查詢原工作；不得建立新身份來「重試」。

**來源：** SDD §11.3；SDD-FE §15.3；V&V §9 P0-03。  
**驗證映射：** CK32／CK34、FE-T06／FE-T07；產品測試 NOT_RUN。

### P0-04｜認證上下文變更與畫面失效

**要解決的問題：** 同一個端點可能切換登入主體或有效授權；如果舊畫面資料與舊審查仍被使用，可能把上一個身份看到的資料或權限帶到下一個身份。

**目前有效候選規則：**
- IC01 EndpointContext 提供非秘密 `authContextGeneration`。
- 當有效 principal 或會影響可見資源／操作／權限的授權上下文改變時，端點輪替 generation；單純 credential refresh、但有效主體與授權未變時，可以保持 generation。
- ViewToken 與 ReviewedBinding 必須綁定 generation。有效身份／授權上下文變更時，前端立即推進 `viewEpoch`，清除或標示為 stale 的授權敏感資料投影及 ReviewedBinding，並重新取得 IC01。
- `PendingWorkRef` 保留原 instance／scope／intentId；IC06 由端點依目前登入主體重新授權。DC07 不保存 credential、session secret 或 principal token。

**來源：** SAD §8.2；SDD §11.4；SDD-FE §15.4；V&V §9 P0-04。  
**驗證映射：** CK34、FE-T01／FE-T02；產品測試 NOT_RUN。

## 3. P1 跨層互動與保存收斂

### P1-01｜Work Locator 只呈現本工作區已保存的工作引用

**目前有效候選規則：** Work Locator 只計算目前 DC07 已成功保存的 `PendingWorkRef`。每筆狀態只取自最新可得 IC06 結果與本地 lookup 狀態。未查詢、查詢失敗、authContextGeneration 改變或引用遺失時顯示待查／未知。不得稱為端點待處理總數、全域未決工作數，也不建立新的工作清冊 API。

**來源：** SDD-FE §15.6；V&V §10 P1-01。  
**驗證映射：** CK34、FE-T08；產品測試 NOT_RUN。

### P1-02｜Native API Client 僅安全呼叫同源 API

**目前有效候選規則：**
- `apiBasePath` 由可信 Native bootstrap／configuration 提供，包含實際安裝子路徑；不得硬編碼網站根目錄或固定 `/api`，不得接受使用者輸入任意 URL。
- 每個解析後 URL 都核對 origin 與 API path containment。
- fetch 使用 `credentials: same-origin`；request 使用 `redirect: error`；不得將 cookie、Authorization 或 CSRF token 放在 URL、query、referrer 或一般持久化資料。
- 若實際採 cookie authentication，所有會改變狀態的請求都要帶 session-bound CSRF header；token 取得失敗或缺少時 fail closed。此候選不選定認證產品或 token 格式。
- 同源路徑不依賴 CORS；CORS 不是授權機制，HTTPS、身份與 scope 仍須分別驗證。

**來源：** SAD §5.1／§8.2；SDD-FE §15.7；V&V §10 P1-02。  
**驗證映射：** CK29／CK34、FE-T02；產品測試 NOT_RUN。

### P1-03｜Native 固定目前部署端點，scope 不可越權

**目前有效候選規則：** Native 工作台固定綁定目前部署端點，不提供部署目標／端點 selector。使用者只可在同一端點明確供應且授權的 scope 範圍內切換。FE-T01 中的 endpoint A→B→A 是隔離測試注入的上下文變更，不是產品提供的端點切換功能。

**來源：** SAD §2.1／§2.2；SDD-FE §15.8；V&V §10 P1-03。  
**驗證映射：** CK34／CK35、FE-T01；產品測試 NOT_RUN。

### P1-04｜DC07 多筆工作引用各自保存，不互相覆蓋

**目前有效候選規則：**
- `DraftView` 以 `draftRef` 為記錄 key；`PendingWorkRef` 以 `(instance, scope, intentId)` 為 key。每筆記錄有獨立 `recordRevision`，與草稿內容 `revision` 及 ReviewedPlan `planRevision` 分開。
- 更新在單一原子 readwrite transaction 內執行 compare-and-set：讀取目前記錄、核對預期 `recordRevision`，成功後才寫入下一版。同 key 的 stale write 回報衝突；不同 key 的寫入不得互相覆蓋。
- `WorkspaceSnapshot` 只作讀取／匯出聚合，不是持久化寫入單位。IndexedDB 是 V01 首選候選；`localStorage` 不作工作引用／草稿權威庫。
- IC05 前確認交易完成並讀回核對 endpoint／scope／intentId／planId／planRevision。交易失敗、配額不足、不可用、衝突未解或讀回不符，一律不得送出。
- IndexedDB 可能被瀏覽器逐出或使用者清除，不是永久保存保證。引用遺失時必須顯示未知，不得推定工作沒有發生。

**來源：** SDD §9.4；SDD-FE §4.7／§15.9；V&V §10 P1-04。  
**驗證映射：** CK32／CK34／CK35、FE-T06／FE-T07／FE-T08；產品測試 NOT_RUN。

## 4. 跨文件責任矩陣

| 收斂項目 | 架構責任 | 後端／資料契約 | 前端承接 | 驗證映射 |
|---|---|---|---|---|
| P0-01 本地來源與 staging | SAD §8.1 | SDD §11.1 | SDD-FE §15.1 | CK31／32／35；FE-T12 |
| P0-02 不可信內容預覽 | SAD §8.3 | SDD §11.2 | SDD-FE §15.2 | CK35；FE-T12 |
| P0-03 intent identity | — | SDD §11.3 | SDD-FE §15.3 | CK32／34；FE-T06／07 |
| P0-04 認證上下文 | SAD §8.2 | SDD §11.4 | SDD-FE §15.4 | CK34；FE-T01／02 |
| P1-01 Work Locator | — | — | SDD-FE §15.6 | CK34；FE-T08 |
| P1-02 API Client 安全傳輸 | SAD §5.1／§8.2（身份／安全背景） | — | SDD-FE §15.7 | CK29／34；FE-T02 |
| P1-03 Native endpoint／scope | SAD §2.1／§2.2 | — | SDD-FE §15.8 | CK34／35；FE-T01 |
| P1-04 DC07 多筆保存 | — | SDD §9.4 | SDD-FE §4.7／§15.9 | CK32／34／35；FE-T06／07／08 |

## 5. 目前仍未解決或不能推定的事項

1. **Native-only 是否正式取代兩種部署配置：** 仍待人工裁決；R13 RC4 A02 的既有基準未變更。
2. **FR10／P03／V05 與既有下游義務：** 不得因 Native 審查副本未包含而取消；需逐項確認保留、重定義、延後或取消。
3. **真實 Hosting、Runtime、認證與發布配置：** 尚未全部選定或完成代表環境驗證；`apiBasePath` 的可信 bootstrap 來源也不是任意使用者輸入。
4. **IndexedDB 正式採用與耐久性：** 目前是首選候選，不是已完成瀏覽器矩陣驗證或永久保存承諾。
5. **完整 wire schema、API 路由、資料庫欄位與授權配置：** 不得由概念模型或靜態 schema 候選推定已正式定案。
6. **產品測試：** P0／P1 對應的正式產品測試維持 NOT_RUN；既有歷史實驗只支持其原本的版本、環境與範圍。
7. **實作授權：** 本視圖不解除產品實作與 C02 暫停狀態。

## 6. 來源定位

- [SAD §2 部署與依賴](document.html?file=system-architecture.md#2-部署視圖與依賴方向)、[SAD §5 身份與安全](document.html?file=system-architecture.md#5-安全部署與運行架構)、[SAD §8 P0 收斂](document.html?file=system-architecture.md#8-p0-跨層安全與內容契約收斂候選)。
- [SDD §9.4 DC07 保存](document.html?file=detailed-design.md#94-dc07-多工作記錄及並行保存契約p1-04)、[SDD §11 P0 收斂](document.html?file=detailed-design.md#11-前後端契約收斂12-candidate優先於本文件較早候選敘述)。
- [SDD-FE §4.7 前端保存](document.html?file=frontend-design.md#47-dc07-記錄保存與並行寫入)、[SDD-FE §15 前後端收斂](document.html?file=frontend-design.md#15-前後端契約收斂sdd-fe-12-candidate優先於較早候選敘述)。
- [V&V §9 P0 追溯](document.html?file=verification.md#9-p0-契約收斂的驗證追溯既有-check不新增)、[V&V §10 P1 追溯](document.html?file=verification.md#10-p1-跨層收斂的驗證追溯既有-check不新增)。

## 7. 讀完這份視圖後要能回答

- 哪些規則由端點負責，哪些由瀏覽器負責？
- 哪些狀態是本地保存，哪些是端點事實？
- 哪些失敗必須保留未知，而不能推定不存在或自動重試？
- P0／P1 的每項規則由哪份來源文件主責、由哪些既有 Check 驗證？
- 哪些內容仍是候選、未選定或 NOT_RUN？

若仍有歧義，回到對應來源段落，不由本摘要自行補定。任何正式裁決都必須回寫 Library `/WHW/` 權威文件與受影響的既有義務。