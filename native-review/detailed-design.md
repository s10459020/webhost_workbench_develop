# WHW｜軟體詳細設計（SDD）

Native 人工審查版 · 2026-12-13 · 由 SDD v7 範圍裁剪；非正式權威

> **Native 人工審查版｜範圍限定副本**
> 本文件只供審查單一 Native 部署方向；不是正式規格替代品。原正式文件、R13 RC4、R14、Goal／Target／Task／Check／依賴及固定交付均未在本副本中修改。Native-only 方向尚待整體人工審查及正式裁決。


> **這份文件回答：** 架構中的各項責任如何落實為資料概念、介面、工作狀態、操作前置條件、保存方式及安全限制。
>
> **建議讀法：** 先讀第 1–4 節了解資料與介面，再讀第 5–7 節了解工作一致性、能力證據及操作契約。第 8–10 節描述工作台與前端責任；第 11 節是較新的跨層收斂內容，明確優先於前面較早的候選敘述。

本文件屬 SE-I05。上游為 [SRS](requirements.md)、[SAD](system-architecture.md) 的 AC01–08，以及 R13 RC4 B。

本文件承接 R3–R12 研究中的領域概念、資料責任、介面、狀態及操作契約。DM／DC／IC 識別碼全部保留，供跨文件追溯。

本文仍是待審設計候選，不是已核定的實際傳輸格式（wire schema），也不是已完成程式。資料庫欄位、實體目錄、API 路由、完整資料結構規格及授權配置尚未定案；不得把原型結果擅自提升為已核定規格。產品實作及 C02 仍暫停。

**共通術語：** Environment、Endpoint、Scope、Capability、OP、AD、Evidence、Intent、Receipt 等名詞，依 [SRS 共通術語與閱讀約定](requirements.md) 使用。

## 1. 領域資訊模型（描述概念，不是資料庫欄位或 API 路由）

本節的 DM01–DM11 是用來區分 WHW 需要理解的概念。它們不表示實作時必須建立十一張資料表或十一個獨立物件。表中的 AC、OP、AD、EV 等縮寫依 SRS「共通術語與閱讀約定」使用。

| ID／型別 | 最小語意及主責 | 關係／不變量 |
|---|---|---|
| DM01 EndpointContext | AC02：端點身分、實際 runtime/build 觀測、配置與限制、觀測時間/來源、合法作用域引用 | 同名稱/URL 不足證明同一實例；未知保持未知；授權另有權威 |
| DM02 OperationContract（OP） | AC03：穩定操作 ID/版本、輸入、輸出、作用與錯誤、前後條件、驗證條件 | 1 OP 可有多 AD；描述不等同實作或可用 |
| DM03 AdapterImplementation（AD） | AC07：實現身分、OP 引用、profile 適用、依賴及限制 | AD 不得擴大 OP 或授權；一個 AD 可供應多 OP，按實際契約明示 |
| DM04 Demand/Test/Release（DEM/TS/RL） | AC06：缺口、目標 OP、獨立 oracle/安全測試、可信包、依賴與 generation | RL 引用精確 DEM/OP/AD/TS；活動發布是端點事實；安裝/回退不能復活舊 EV |
| DM05 Evidence（EV） | AC03：OP/版本、AD、實際 build/release/context/scope/generation、條件、oracle、觀測及來源 | 證據可歷史保存但現行有效性按當前條件裁決；多筆證據不自動合併成單一實際使用條件證明 |
| DM06 ResourceRef/Snapshot | AC04：端點/作用域內資源身分、內容或觀測定位、版本證據、清冊完整性、錯誤/未知 | 0..n ResourceRef 屬一個有界觀測；同名不是同資源；部分清冊不可推出不存在 |
| DM07 Comparison | AC04：至少兩個具來源的觀測引用、比較條件、差異與未知 | 比較可過期，不能授權或自行產生效果；同大小/時間非內容同一證明 |
| DM08 Draft/ReviewedPlan | AC01 擁有草稿；AC05 擁有端點保存的審查計畫：身分、目標、效果、內容、條件、scope、版本及授權關聯 | 草稿≠審查；伺服器權威身分及完整內容需核對；client digest 非充分審查證據；變更後新審查 |
| DM09 Intent/TargetReceipt/WorkReceipt | AC05：效果前持久化意圖、逐目標事實及整體工作結果、來源與恢復資料定位 | 一個工作意圖包含一或多目標；可部分成功；同有效身分重送不重複效果；持久化結果失敗保留未知義務 |
| DM10 Reconciliation/Recovery | AC05：歷史效果、當前觀測、未知範圍、合法核對/閉合結果及新恢復計畫 | 不從目前 bytes 推定歷史歸因；回復是新工作，檢查當前條件；刪除新增項只在合法且無衝突時 |
| DM11 WorkspaceState | AC01：草稿、選取、觀測及目前 Native 工作引用、保存狀態 | 本地保存只供同一 Native 部署的工作接續；不保存授權或效果權威 |

上述 0..n、1..n 等數量關係，是概念上的限制，不是 SQL 資料庫結構。實際識別碼格式、傳輸格式、保存方式、容量上限及錯誤碼仍待設計。

執行環境、資源與服務不應被強迫使用同一種資料型別。服務以各自操作契約（OP）的專業語意表達；`ResourceRef` 只用於具有資源身分的工作對象。

### 1.1 領域關係模型（M04）

### M04-A｜核心概念如何互相關聯？

先把 WHW 需要理解的事物分成環境與能力、資源與觀測、工作與恢復三組。這些是分析概念，不是資料庫欄位；一個概念可以被多個責任使用，恢復也必須建立新的工作草稿。

![M04-A｜核心領域概念關係](model-domain-concepts.svg)

*M04-A｜DM01–DM11 的白話關係視圖；箭頭表示概念引用或工作承接，不代表資料表關係已定案。*

### M04-B｜資料由誰保存？哪些不能互相取代？

概念分類和保存責任不是一對一關係。七組資料責任說明誰持有資料、哪些要保留歷史、哪些可按需重新觀測，以及哪些只是工作台引用。

![M04-B｜資料權威與保存關係](model-data-authority.svg)

*M04-B｜DC01–DC07 是資料責任識別，不代表固定七張資料表。*

原始完整概念模型仍保留供追溯：[開啟 M04 原始模型](model-domain.svg) · [Graphviz 原始來源](models-native-review.dot)。

## 2. 介面契約候選（輸入 → 檢查條件 → 輸出）

IC01–IC10 是架構責任之間的邏輯介面識別碼，不是新增的 HTTP 路由或操作功能。表格用來回答：誰向誰提出什麼請求、供應者必須回傳什麼，以及哪些情況必須拒絕。

| ID | 請求方→提供方 | 請求及輸出 | 必要條件／拒絕 |
|---|---|---|---|
| IC01 | AC01→AC02 | 明確端點與觀測需要→Context/摘要 | 入口、實例或契約不符可辨；不冒認成功 |
| IC02 | AC01/04/05→AC03 | OP/Context/scope→描述與適用性；驗證請求→EV | 未知 OP 不執行；測試副作用隔離；證據與授權分開 |
| IC03 | AC01→AC04 | scope/資源選擇/分頁→Snapshot；兩份觀測→Comparison | 不可讀/未知/不存在分開；有界、來源可追溯 |
| IC04 | AC01→AC05 | Draft+Comparison+明確效果→端點 ReviewedPlan 或拒絕 | 不默認刪除未選；保存權威審查；準備無效果 |
| IC05 | AC01→AC05 | ReviewedPlan 身分與綁定內容→WorkReceipt 或未決 | 當前身份/授權/實例/前置/證據皆符合才持久化意圖；意圖失敗無效果；回執失敗不可盲重送 |
| IC06 | AC01→AC05 | 工作身分與觀測需求→歷史回執、當前事實、核對與新恢復候選 | Discover/Review/Reconcile/Resume 語意分開；恢復須重新審查；歷史可讀不等於可執行 |
| IC07 | 工程維護者→AC06→AC03 | DEM/OP/AD/TS/RL→候選核對、可信切換/回退、現行發布身分 | 授權管理入口；可信性、相容性、generation；切換不等同 Web 重驗 |
| IC08 | AC02–06→AC07 | 精確 OP、合法 scope、必要參數→原生結果/可分類錯誤 | 不接受任意命令、任意程式或任意目標；適配實作服從契約 |
| IC09 | AC02–07→AC08 | 有界資料/通訊/持久化/安全請求→結果及失敗語意 | 私有資料隔離；工作根 containment；不宣稱跨檔/跨端原子性 |
| IC10 | AC01↔瀏覽器本地持久化／目前 Native 端點 | WorkspaceState 草稿及工作引用保存、讀回 | 不保存憑證或端點效果權威；只支援目前 Native 工作接續 |

**介面與授權邊界：** IC 是邏輯介面，不代表已選定 HTTP 路由，也不新增操作。

AC05 若要產生實際效果，必須同時取得 AC03 對目前能力證據的有效判斷，以及 AC08 提供的獨立授權。讀取歷史紀錄、觀測資源及核對結果，不應只因某個活動發布版本失效就一概停用。實際可使用的操作仍依能力目錄（catalog）及原驗收判準決定。

## 3. 精簡領域資料模型

前一節的 DM 是分析概念；本節 DC01–DC07 則說明實際資料由哪個責任部分管理。兩者不是一對一關係，也不要求每個概念各自建立資料表。

R3 的十一個 DM 是分析時使用的語意分類，不要求十一種獨立儲存物件。實作優先以以下七組資料責任承接；子資訊只有在獨立權威或生命週期確有必要時才分開保存。

| ID | 最小資料責任 | 必要內容 | 權威／使用端 |
|---|---|---|---|
| DC01 EndpointContext | 一次端點識別與環境觀測 | 端點實例識別、作用域、runtime/build、相關配置條件、觀測來源與時間、未知／限制 | AC02；供 AC01/03/04/05 |
| DC02 CapabilityDefinition | 可提供的操作能力 | 穩定 OP ID/版本、輸入輸出、效果、前後條件、錯誤、所需權限 | AC03；供 AC01/05/07 |
| DC03 CapabilityRealization | 能力在特定環境的實現及發布 | AD 身分、適用 profile、套件版本、活動 release/generation、相容限制 | AC06/07；供 AC03 |
| DC04 Evidence | 不可竄改的驗證觀測 | OP/AD/build/release、端點與 scope、相關條件、oracle、結果、來源與時間 | AC03；供 AC05/06 |
| DC05 ResourceObservation | 一次有界資源觀測及其比較 | 端點/scope、查詢、項目識別、內容／版本觀測、完整性、分頁及錯誤；Comparison 優先由觀測推導 | AC04；供 AC01/05 |
| DC06 WorkRecord | 計畫、執行及恢復的端點工作紀錄 | 端點已審查計畫、效果前意圖、逐目標回執、整體結果、核對資訊 | AC05；供 AC01 |
| DC07 WorkspaceState | 使用者工作狀態 | 草稿、選取、觀測引用、比較視角、端點關聯及保存狀態 | AC01；本地或合法工作端點 |

DC06 是同一工作生命週期的聚合，不表示計畫、意圖及回執必須寫在同一資料列或同一檔案；但它們必須能以穩定工作身分關聯。Recovery 不另造一套獨立狀態資料庫：核對結果引用原 WorkRecord，實際恢復建立新的計畫及 WorkRecord。Comparison 是有來源的衍生結果，除非有明確快取需求，不重複保存整份來源快照。Release/generation 是 CapabilityRealization 的版本事實；不另設產品功能。

### 3.1 七組資料責任的保存策略（DC01–07）

- DC01 環境：按需求觀測，不預存全域環境歷史。僅保存真正被證據、計畫或診斷引用的身份及相關條件；當前觀測重新取得，不能以舊摘要替代。
- DC02/03 能力定義與實現：可在同一 catalog/release 表示中共置；OP 版本、AD 實現、活動 release/generation 的身份及變更條件仍獨立。不要為純邏輯型別各建資料庫；同一 OP 仍可由不同 AD 實現。可信發布和回退依原 R13，不能以合併簡化為不驗證的安裝。
- DC04 Evidence：與實現可共置但不可用活動狀態覆寫歷史；有效性由當前關聯條件推導。沒有必要把歷史證據全部傳至工作台，僅供應所需結果及固定引用。未滿足必要獨立性仍未知。
- DC05 資源：Comparison 優先推導，不另保存整份重複快照；已審查計畫、歷史證據或恢復責任所需的不可變觀測、精確摘要及來源不能因省資料消失。若來源已過期/缺失而不能推導，明示未知或重觀測，不偽造舊結果。
- DC06 工作：只用既有工作聚合及子記錄支援計畫、意圖、效果與核對。工作台草稿權威仍是 DC07；DC06 不得將未審查草稿誤當權威 ReviewedPlan。正常資料、必要私有資料及 unresolved 歷史須符合原持久義務；不要求全部事件永久保存，但在可合法回放、必要恢復與未決效果關閉前不可清除關鍵資訊。
- DC07 工作台：保留使用者選取、草稿及目前 Native 端點工作引用；端點回執、能力有效性與當前資源狀態不另建第二份可修改權威。草稿及每筆 PendingWorkRef 以獨立記錄保存，使用穩定 key 與 recordRevision 控制並行更新；WorkspaceSnapshot 是聚合讀取投影，不是整體覆寫單位。瀏覽器本地保存只用於重新載入及短暫網路中斷後接續，不提供離線工作或離線提交。

## 4. 最小契約欄位群

以下列出各種契約至少必須表達的資訊，以及資訊不足時必須拒絕的情況。這是語意要求，不是 JSON key、SQL 欄位、HTTP 路由或序列化格式的定案；只有在實際介面需要時，才選擇具體表示方式。

| 契約 | 最低欄位群 | 必要拒絕條件 |
|---|---|---|
| ReviewedPlan | plan identity/revision、endpoint instance、principal/scope、OP/version、目標、明確效果、前置條件、證據引用、伺服器保存的完整審查內容與結果 | 計畫未由端點權威保存、內容版本不符、目標或作用域改變、審查已失效時不得執行；client digest 不能代替伺服器審查 |
| ExecutionIntent | intent identity、reviewed plan identity/revision、endpoint、principal/scope、idempotency identity、目標集合、建立時間 | 無有效審查、授權、實例、前置條件或必要證據時不得建立可執行意圖 |
| TargetReceipt | intent/target identity、已知效果（applied/not-applied/unknown）、觀測結果、錯誤及來源、時間 | 不可把未知偽裝成失敗或成功；不可只保存總結果而丟失部分目標結果 |
| Reconciliation | 原 intent/receipt 引用、目前觀測、未知範圍、核對結論及依據 | 不可只由目前內容推斷歷史執行者或效果；資訊不足時保持 unknown |
| Evidence | OP/version、AD/build/release generation、endpoint/scope、與該驗證相關的環境條件、oracle、結果、來源及時間 | 無法證明與目前使用情境相符時不得視為有效；歷史證據仍可讀但不因此現行有效 |
| ResourceObservation | endpoint/scope、查詢條件、觀測時間、項目識別、每項觀測結果、整體完整性及分頁狀態 | 不完整清冊不可推定未列項目不存在；不可讀、無權限、錯誤及不存在需可區分 |

## 5. 工作狀態與一致性

本節說明一項工作從草稿、審查、執行意圖到實際效果的生命週期。最重要的區別是：**審查完成不代表已提交；意圖已保存也不代表效果已發生。**

### 5.1 計畫、意圖及效果

#### 5.1.1 計畫的生命週期

`DRAFT → REVIEWED → CONSUMED` 表示同一個計畫版本的狀態變化：

1. **DRAFT（草稿）：** 由 AC01（工作台）持有。每次實質修改都建立新的 `revision`。
2. **REVIEWED（已審查）：** 端點保存完整、不可變的審查版本，包括目標、內容、預期效果、必要條件及授權關聯。
3. **CONSUMED（已提交；審查版本已使用）：** 只有成功提交唯一執行意圖，才會將該審查版本標記為已使用。

`STALE`（已過期）與 `REVOKED`（已撤銷）是拒絕原因，不另外建立工作流程。若保存結果不明，必須先查詢原有身份，不可直接建立另一個意圖。

#### 5.1.2 意圖與實際效果

意圖保存及 `IN_PROGRESS` 都只表示工作進入執行階段，不代表目標已經改變。每個目標分別記錄：

- `APPLIED`：有證據確認預期效果已發生。
- `NOT_APPLIED`：有足夠證據確認預期效果沒有發生。
- `UNKNOWN`：目前無法確認效果。

同時保留已知的非預期效果、證據來源及仍待核對的責任。單純收到錯誤或逾時，不足以判定 `NOT_APPLIED`。工作結束或中斷後，依下表整理整體結果：

| 條件 | 總結 |
|---|---|
| 全部預期效果確認且無未決 | COMPLETED |
| 無預期效果且確認無未決 | FAILED |
| 至少一目標確認完成，其他未完成或未決 | PARTIAL（仍保留未知） |
| 其他含未決效果 | UNKNOWN |

若所有目標都尚未開始，工作仍保留原意圖及執行階段；重新啟動程式後，若沒有可信的活性證據，不可宣稱工作仍在執行。若回執保存失敗，只把無法確認的部分列為未決，不得覆寫已可靠保存的回執。

整體結果必須由逐目標事實及未決責任推導，不另維護一個可能與明細矛盾的狀態旗標。核對時保留歷史紀錄與目前觀測的差異；目前內容相同，不足以證明過去是誰執行了什麼。補救或恢復必須建立新的審查工作。若恢復涉及刪除新增檔案，也必須確認操作合法且沒有衝突。

### 5.1.3 狀態與決策模型（M05、M06）

![M05｜計畫 revision 狀態機](model-plan-state.svg)

*M05｜計畫 revision 狀態機。來源：[models-native-review.dot](models-native-review.dot)，Graphviz DOT；候選模型，非已實作事實。*

![M06｜審查、原子意圖、效果及核對的活動流程](model-execution.svg)

*M06｜審查、原子意圖、效果及核對的活動流程。來源：[models-native-review.dot](models-native-review.dot)，Graphviz DOT；候選模型，非已實作事實。*

狀態機圓點＝起點、雙圈＝該審查 revision 已被提交使用（不是工作已完成）；邊為 event / guard。`contracts.schema.json` 的 `x-whw-review-protocol` 是相應可解析候選狀態模型；edit 轉移是新 revision，舊 revision 不復活。編輯指向新的 DRAFT revision，不改寫舊 review。活動流程菱形為判斷，框為行為，分支標明拒絕與未知；IC05 效果與回執不共交易。

`work-summary.csv` 是 §5.1 終局/中斷後總結的候選決策表。令 n 為目標數（n≥1），a 為確認預期效果的目標數（0≤a≤n），u 為存在未決義務。全部未開始或仍有可靠活性時不套用此表。a=n 且 u=true 的邊界原文未明確區分是否為「其他」目標，候選保守映射 UNKNOWN；不得當作核定規則。資料關聯及狀態約束：

- INV01：對每個 (instance, scope, planId, revision)，取得執行權的 intent 數 ≤ 1。
- INV02：effectAttempt(i,t) ⇒ durable(i) ∧ authorizedNow(i,t) ∧ applicableNow(i,t) ∧ preconditionsNow(i,t)。
- INV03：unknownOutcome(i,t) ⇒ 未經充分核對不得重新取得該效果的執行權。
- INV04：receipt(i,t).intentId = i.intentId，且 t 屬於 i.targets；不可重複或遺漏目標而仍宣告完整回執。
- INV05：summary 從目標事實及未決義務推導；HTTP 狀態不可代替效果。

這些是設計邏輯約束，不能由 JSON Schema 單獨證明；V&V 的並發、原件與失效測試仍必要。

### 5.2 原子邊界、並發及重送

本節中的「原子提交」是指：一組必須同時成立的端點資料更新，不能只成功一部分。端點內部的交易與互斥，不能保證外部資源或其他寫入者也參與同一交易。

**審查版本與唯一執行權**

- 端點保存完整的 `ReviewedPlan` 及其 `revision`。同一審查版本最多只能有一個取得執行權的 `intent`。
- 將審查版本標記為已使用，並建立意圖，必須在同一個可驗證的原子提交中完成；不能拆成兩次獨立寫入，也不能用客戶端 token 代替。
- 若不同意圖同時爭用同一審查版本，只允許其中一個取得權利。同一意圖重送只能查詢既有資料，並重新核對目前讀取授權與身份，不得因查詢再次執行效果。

**意圖、效果與回執**

- 意圖必須先持久保存，之後才可嘗試效果；每個目標的結果分開保存。
- 可進一步在每個目標嘗試前保存標記（可沿用既有 intent／receipt 表達），以區分「尚未嘗試」與「效果未知」。但目前尚未證明標記、適配實作的效果及回執可以原子耦合，因此不能宣稱 exactly-once（恰好一次）。
- 不可在長時間 I/O 期間持有全域工作紀錄帳本（ledger）寫入鎖。唯一執行權與資源衝突控制必須分開處理。

**不同工作同時修改相同資源**

- 不同審查或不同意圖仍可能同時修改同一資源。必須依實際資源作用範圍採用可信的條件更新或有界互斥，並重新核對資源版本及授權。
- WHW 自身的互斥機制不能約束不合作的外部寫入者。若無法可靠控制外部競爭，就拒絕有風險的變更，或明確說明適用限制。
- 交易與互斥只保護 Native 端點自己的權威資料，不涵蓋外部資源或服務；跨資源及跨外部服務不承諾全域交易或原子回滾。

**中斷與重送**

- 若意圖提交前中斷，且已確認沒有持久化紀錄，可重新審查及提交。
- 意圖提交後若中斷，不得因 lease 過期、程序死亡或客戶端重送而自動取得新的效果權。
- 回執缺失一律保留未決責任。只有具證據的核對才能關閉未決狀態；補救必須建立新的審查工作。
- 不能用目前內容吻合冒認歷史執行成功。未決資料及必要恢復引用必須保留；只有在去重身份及未決義務仍受保護時，才可進行有界清理。

相同意圖重送時，先核對內容、身份、作用範圍及目前讀取授權；只查既有回執或未決核對入口，不產生新效果。不同內容若冒用同一身份，必須拒絕。若有證據確認尚未開始，且原契約允許重新執行，仍須保留唯一效果責任並重新檢查所有條件；效果未知時不得盲目重送。

沿用 R4/R5 的一致性裁決：授權、有效證據、端點實例、版本、目標內容及作用範圍，都必須在產生效果前重新核對。唯讀及核對也需要授權；若無法可靠保證必要前置條件，就拒絕有副作用的工作。

## 6. 能力、證據、發布及資源狀態

能力狀態不能只用一個「可用／不可用」欄位概括。至少要分開看以下四件事：

1. **支援條件：** 這個環境是否具備該操作所需條件？
2. **實作存在：** 是否有適用於該環境的適配實作？
3. **驗證證據：** 是否有可追溯的實際驗證結果？
4. **目前適用性：** 這份證據是否仍符合目前端點、版本、作用範圍及操作條件？

使用既有 OP／AD／TS 契約標示必要觀測欄位與適用條件，例如實際執行環境與 SAPI、實際載入的發布版本、作用範圍、資源限制及獨立驗證依據。不新增獨立的全域規則引擎。

證據必須引用當次操作與驗證版本、端點實例、作用範圍、已觀測條件及來源。條件比較只看該操作真正需要的條件，不以整份環境摘要的 hash 代替。必要條件未知，不代表條件相同；缺少必要欄位，也不能用其他操作的 `PASS` 補足。

歷史證據必須保留。目前適用性只判斷為「相符」、「已知不符」或「未知」，不取代原有四態能力語意。否定證據同樣必須符合目前適用範圍；證據失效本身不代表操作失敗。

**最小重驗方式：**

1. 先確認目前授權及操作所需條件。
2. 查找相同 OP、實作、驗證語意及適用範圍的既有證據。
3. 若必要觀測可信且相符，依原驗證契約重用證據。
4. 若條件已知不符或未知，只重新觀測受影響條件；必要時重跑該操作的驗證，不重跑整份目錄。

不同執行環境或不同端點，不能只因名稱相同就共用能力證據。若操作具有明確可移植語意，可以重用測試方法，但不能直接重用原驗證結果。觀測與操作之間可能發生競爭，執行前仍須依風險重新核對。快取、TTL 或證據都不能代替授權。敏感設定只保存必要的非秘密值或受控引用。

`Evidence` 是不可變的歷史觀測。R4 依使用條件推導 `VALID／STALE／INVALID／UNKNOWN`；R8 的「相符／已知不符／未知」則用來比較目前適用性，兩者不是另一套能力狀態。

能力目錄、實作是否存在、環境是否支援、證據結果、目前適用性及執行授權，必須分開處理：

- 確認環境不支援，或在相同條件下有代表性失敗證據，才可判定技術上不可用。
- 已知環境支援但缺少實作時，可標示為待適配。
- 只有在相同條件下有有效成功證據、實作存在且沒有支援矛盾時，才可支持「可用」判定。
- 條件衝突、證據過期或資訊不足時，保留未知。

上述四態技術判準，是整理舊 R8 設計所得的候選。更早的 R3 曾把「未授權」列為第四態；R13 RC2／RC4 則要求把技術能力與執行適用性分開。具體狀態名稱、優先順序及對外呈現仍待審查。未授權不能被當成技術成功或失敗；每次請求仍須另行核對實際授權。

完整目錄驗證與依需求進行局部重驗可以並存。任何有副作用的測試，只能在已授權的隔離測試環境（fixture）中進行。

R13 B 的交付要求下列資料彼此可追溯：

- **DEM（需求／缺口）：** 說明目的、缺口、目標環境及相關證據。
- **OP（操作契約）：** 說明版本、輸入、輸出、預期效果及錯誤。
- **AD（適配實作）：** 說明適用 profile、完整實作身分、依賴及限制。
- **TS（測試）：** 提供獨立可確認的結果、必要反例及安全範圍。
- **RL（發布）：** 以可信身分引用精確的 DEM／OP／AD／TS；完成核對後才可切換活動版本。
- **EV（驗證證據）：** 記錄實際端點、完整 build／release、OP 版本、context／scope／generation、來源及結果。
- **CS：** 原件將它用於以已知契約請求精確目標，並由端點重新裁決；完整名稱尚未定義，因此保留 `CS` 不自行展開。

未知操作只可被發現，不得自動執行。發布描述不能攜帶任意可執行內容，也不能改變授權。若發布遭拒，必須保留原活動版本。安裝、切換或回退都會建立新的 generation，不能讓舊 EV 自動恢復有效。

完整 build 必須涵蓋依賴與 Runtime，或提供等價的可信身分。磁碟上的 hash 與程式實際載入的身分必須分開核對；無法確認時保留未知。不能只靠產品自身回報或套件內容摘要，作為可信發布來源的唯一證據。

ResourceObservation 的整體 COMPLETE/PARTIAL/FAILED 與逐項存在、不可讀、錯誤、未知分離；部分清冊不推定缺失。WorkspaceState 的保存/未保存及匯入來源不等於工作執行狀態。匯入不恢復連線、登入、授權、審查或效果。

### 6.1 能力成長模型（M07）

### M07-A｜能力如何從缺口走到可使用？

能力成長不是寫完適配程式就直接開放。必須先定義操作契約、建立適用實作、完成獨立驗證，再形成可信發布；端點切換活動版本後，還要依目前環境重新判斷適用性。

![M07-A｜能力成長生命週期](model-growth-lifecycle.svg)

*M07-A｜DEM／OP／AD／TS／RL／EV 是工程資料識別；CS 在來源文件中的完整名稱尚未定義，因此不自行展開。*

### M07-B｜有能力、有實作、有證據，仍不等於現在可執行

技術適用性至少要分開看環境條件、實作是否存在、證據是否有效，以及目前條件是否仍符合。每次實際操作還要另外核對使用者授權；歷史 PASS、快取或 TTL 都不能取代授權。

![M07-B｜能力適用性與授權判斷](model-growth-applicability.svg)

*M07-B｜證據失效不等於操作失敗；必要條件未知時，應保留未知。*

原始完整能力成長圖仍保留供追溯：[開啟 M07 原始模型](model-growth.svg) · [Graphviz 原始來源](models-native-review.dot)。

## 7. API 與操作宣告候選

本節說明系統如何描述操作、交換請求與結果，以及哪些條件必須由端點重新核對。以下都是候選規格，不代表正式 HTTP 路由或完整傳輸格式（wire schema）已核定。

### 操作範圍與宣告責任

- 固定核心能力包括環境觀測、能力查詢、工作審查／提交／核對及可信發布；另外只提供已註冊的具名操作。
- IC08／09 是內部介面；IC10 只負責瀏覽器本地工作區保存及目前 Native 工作引用。
- 具名操作不得繞過審查或授權。未知操作必須拒絕；不接受任意命令或任意目的地。
- OP 必須有穩定識別碼及版本，並描述效果、輸入／輸出資料結構、必要條件引用及 TS 驗證引用。AD 綁定實作及程式實際載入身分；EV 依 §6 另外保存證據。
- 操作宣告本身不是執行授權、驗證證據或完整 DSL。前端可以依宣告產生輸入限制，但伺服器仍須重新執行權威驗證；未知版本不能默認轉換。

### 請求、結果與錯誤

控制請求候選欄位為 `operation`、`version`、`instance`、`scope`、`input`。`requestId` 只用來關聯請求，不是授權或冪等身份。

操作處理結果、通訊傳輸結果及實際工作效果必須分開。部分結果要逐目標保存，未知不能被抹去。Schema 只能檢查資料結構，不能證明審查、有效證據或授權。授權與作用範圍由可信端點判定，不信任 client 欄位。

控制資料採最小共用 JSON 格式候選；大型內容使用端點能力所支援的二進位傳輸，並綁定資源、版本、長度、hash 及實際授權。未完成核對前，內容不能進入效果流程。回應不必每次附上完整 catalog；按需求查詢或引用即可。具體路由、HTTP 方法、媒體型別、schema dialect、大小及相容策略仍未核定。

候選錯誤原因包括 `UNSUPPORTED`、`VERSION_MISMATCH`、`STALE_INSTANCE`、`ACCESS_DENIED`、`INVALID_INPUT`、`NOT_FOUND`、`PRECONDITION_UNKNOWN／FAILED`、`STALE_REVIEW`、`CONFLICT`、`OUTCOME_UNKNOWN` 及 `INTERNAL_ERROR`。只有合法且完整的有界觀測能證明 `NOT_FOUND`；未知不能冒充不存在。錯誤碼與 HTTP 狀態不一對一，且不得洩漏私有資訊。

### 審查、提交及恢復邊界

IC04 審查不產生資源效果。IC05 必須綁定端點權威的 review、revision 及 intent；只有 §5 所述原子標記審查已使用並完成持久化後，才可產生效果。逾時後先由 IC06 查詢原身份，不得換新 intent 自動重試。

查詢既有意圖不會恢復寫入授權。結果核對與恢復是兩種不同工作；恢復必須建立新的審查工作。前端只顯示目前 Native 端點事實；作用範圍或登入上下文改變後，舊回應不得更新目前畫面。

回應示意（非已核定傳輸格式）：操作結果、所需資料或可分類錯誤；實際工作效果另由權威逐目標回執供應。完整輸出 Schema 仍待定。

### 7.1 可供機器讀取的契約候選

- `contracts.schema.json`：JSON Schema Draft 2020-12，涵蓋共用引用、環境、能力、資源、比較、審查、意圖、回執、核對、發布及工作區的結構候選。欄位名稱及 enum 是本輪具體化提案；只驗結構，不驗事實、身份、授權或信任鏈。OP 的 input/output schema 仍是物件容器，未定領域的完整個別 schema 保留缺口。
- `openapi.json`：OpenAPI 3.1.0 的 IC01–06 十一個代表候選路由/操作，引用上述 schema，不重複定義；包括 P0 收斂後 IC03 multipart staging 與授權內容讀取兩條路由。route、method、HTTP 錯誤映射、認證 security scheme 仍未採用。無指定伺服器；不是產品可連線 API。IC07 管理發布、IC08/09 內部、IC10 本地／跨端保留邏輯介面；恢復是新審查工作；領域 OP 與 Binary 細節待定。
- `work-summary.csv`：終局決策表，候選歧義明列。能力四態對外名稱及優先次序尚未核定，不自行定成 API enum。

### 7.2 邏輯介面與結構映射

`contracts.schema.json` 的 `x-whw-interfaces` 是 IC01–10 對應 AC、DM、DC 與輸入/輸出型別的可解析索引（非 JSON Schema assertion、非執行路由）。IC01–06 具代表 HTTP 候選；IC07 管理操作不默認公開，IC08/09 內部，IC10 本地或條件式跨端。IC08 的領域輸出由具名 OP 專屬 schema 供應；未選定操作不以空泛通用結果冒認完整。

| 介面 | 請求候選 | 結果候選 |
|---|---|---|
| IC01 | ContextRequest | EndpointContext |
| IC02 | CatalogRequest / VerificationRequest | CapabilityCatalog / Evidence |
| IC03 | ObservationRequest / ComparisonRequest | ResourceObservation / Comparison / BinaryContentRef |
| IC04 | ReviewRequest | ReviewedPlan |
| IC05 | SubmitRequest | WorkLookup |
| IC06 | 原意圖定位 / ReconcileRequest | WorkLookup / Reconciliation |
| IC07 | ReleaseReviewRequest / ReleaseActivationRequest | ReleaseReview / ReleaseOutcome |
| IC08 | ControlRequest | OP 專屬 output / Error |
| IC09 | AuthorizationRequest / ExecutionIntent | AuthorizationAssessment / CommitOutcome |
| IC10 | WorkspaceState | WorkspaceState（僅引用與草稿／選取） |

技術狀態候選 `available/unavailable/adapter_gap/unknown` 與執行適用性 `eligible_read/requires_review/blocked/unknown` 分離；未授權不是技術失敗。此列舉候選不得覆蓋 §6 的歷史歧義，實際優先順序待核定。VerificationRequest 的 fixture 引用不是安全證明，端點須查實際隔離；發布審查與啟用分離：ReleaseReview 只給候選適用性，ReleaseActivationRequest 以權威 reviewRef、預期活動版本及 generation 重核，受控回退也需新的審查；ReleaseOutcome 的 activated 要求 active/loaded/generation 引用，仍須實際觀測。拒絕保留舊活動版本；未知須核對實際 loaded identity，不得盲目切換。WorkspaceState 明確不接收憑證或連線權威；引用內的資料內容仍需驗證。ObservationRequest 的游標必須由由同一 query／snapshot／context 使用；Comparison 的至少兩個不同來源觀測不能單靠結構證實。BinaryContentRef 定義 resource/revision/長度/SHA-256/內容定位候選，hash 字串格式正確不等於內容驗證；實際媒體、串流及容量仍待定。WorkLookup 的 UNRESOLVED 分支表示端點已有原意圖但不足以證實活性或完整回執，不是前端 UNCONFIRMED，也不是失敗。原已記錄回執的逐目標未知繼續留在 RECORDED 分支。

### 7.3 跨物件約束與負例判定

JSON Schema 可拒絕重複字串目標、完全相同逐目標回執、UNKNOWN 卻宣稱沒有未決義務、已知效果卻無觀測引用；仍不能檢查不同回執物件是否引用同一 targetId、是否遺漏預定目標、review/intent/receipt 身分是否一致或歷史事實是否真實。對已有權威資料，候選語意檢查必須滿足 INV01–05：

- INV04：`set(receipt.targets.targetId) = set(intent.targets)` 且回執逐目標 ID 唯一；各 target.intentId、外層 receipt.intentId、instance/scope 與 intent 一致。intent.review 及 principal/targets 與權威 plan 一致。此約束只用於宣稱已記錄的完整目標清冊，不把缺失回執直接當成 NOT_APPLIED；須先補 UNKNOWN 或回報未決。
- INV05：由實際逐目標資料計算 a、n、u，再套用 work-summary.csv。a=n 且 u=true 仍按前述候選 UNKNOWN，待人工裁決；不自動完成。
- INV01/02/03：原子取得唯一執行權、效果前耐久與當前條件、未知不重送，須用實際並發/中斷證據驗證。靜態一致性只能檢查模型與契約對應，不能證明產品實作符合。

## 8. 工作台互動與非同步契約

本節只描述工作台的資訊入口及互動責任，不規定最終視覺樣式，也不新增獨立元件或管理中心。

#### 四個工作入口

- **環境（FR01／02／12；IC01）：** 啟動工作台，查看目前端點、相關環境觀測、限制及診斷；未知與確定不支援必須分開。
- **能力（FR03／08／11；IC02／07）：** 查看操作、實作、證據、適用性及能力缺口。發布或回退依相應權限處理；能力驗證不會授予執行授權。
- **資源（FR04／05／11；IC03／04）：** 依來源瀏覽、分頁、預覽、選取及比較；依工作需要標示來源與目標。服務不必強制呈現為樹狀清單。
- **工作（FR06／07／09／12；IC04–06／10）：** 管理草稿、審查、執行、逐目標回執、核對、歷史及新的恢復計畫。必要的未決工作應能從任何主要入口定位。

入口是資訊分類，不是固定操作順序。使用者可以從資源比較直接準備工作；若發現能力不足，也可以先前往能力入口處理，再返回原工作。

桌面可並排比較；窄螢幕可改為逐面查看，但必須保留來源與目標的區別、選取狀態及確認資訊。鍵盤、焦點、深淺色、文字狀態及失敗提示仍屬 FR09／CK34／35 的既有責任，尚未由本輪視覺設計證實。成功、未知及失敗不能只靠顏色區分。

| 情境 | 客戶端行為及契約 | 必須保留的邊界 |
|---|---|---|
| 初次啟動／工作上下文更新 | IC01 取得實例/作用域/版本與相關觀測，IC02 按需求取能力 | 部署目標固定；作用範圍或登入身份改變時保留可讀草稿，但舊證據與審查不冒認可執行；過期回應依請求所綁上下文／查詢拒絕更新現行畫面 |
| 資源選取及比較 | IC03 有界觀測、分頁、比較；DC07 保存選取/來源引用 | 未完整不推定缺失；查詢改變不沿用游標；比較來源變更標示需重觀測；未選不默認修改或刪除 |
| 準備與審查 | DC07 草稿經 IC04 成為端點權威 ReviewedPlan；顯示明確效果、目標、前置及限制 | 編輯會使對應審查不再適用於新草稿；不能以瀏覽器 digest 代替端點登記；畫面允許不等於執行授權 |
| 執行/網路失聯 | IC05 送既有綁定身份，端點在效果前重核並持久化唯一 intent；失聯以同身份查詢 IC06 | 客戶端不把 HTTP 逾時當未執行、不換新身份自動重送；若連意圖保存亦不明，先查身份；未能證實未生效仍不得盲重送 |
| 結果及恢復 | IC06 歷史回執、當前觀測並列，顯示每一目標及未決效果；恢復作新草稿→IC04/05 | PARTIAL 可有 UNKNOWN；歷史成功不保證現值；已知異常效果另保留核對義務；恢復不覆寫舊事實 |
| 能力成長 | IC02 缺口→IC07 可信候選、驗證及切換→IC02 於實際使用環境重驗 | 不預建插件市場、任意程式安裝、全域求解器；能力成長回到原工作，不復活過期證據 |
| reload／網路中斷 | IC10 保存草稿及 Native 工作引用；恢復連線後向同一端點查詢權威歷史 | 本地保存只供接續；網路中斷期間不可執行端點工作，不把 UI 進度或快取變成授權／效果 |

客戶端只保存 DC07 自己的草稿、選取與目前 Native 端點必要引用；其他狀態是附來源的投影（實例、作用範圍、觀測／契約版本、查詢條件），不另創產品領域狀態機。必要的 loading/empty/error/disconnected 是呈現狀態，不是能力或工作結論。並行請求使用目前登入身份、作用範圍、查詢及視圖 revision 比對；取消網路請求不保證端點取消效果。寫入控制按當前狀態顯示，但真正安全判斷由端點完成。對未決效果保留查詢入口，無權讀取時如實限制。瀏覽器保存不含長期憑證、私有伺服器資料或可執行權威。快取僅在必要引用與有效性成立時重用，不預設背景輪詢、全域同步或網路恢復後自動提交佇列。

目前 Native 部署端點／作用範圍／登入身份改變時，建立新的客戶端 view epoch；查詢按目前視圖及查詢世代接受回應，舊回應不得覆蓋新狀態。分頁追加需另核 cursor、snapshot 與查詢世代。草稿 revision 改變使審查引用失效；審查回應需符合目前 instance、scope、view／草稿版本；能力驗證不授權執行。提交前應有可恢復的原意圖關聯（由本地引用及可信 Native 端點查詢保障）；若無可靠定位方式則不得啟動需此保障的效果。前端阻止重複提交只是 UX，真正的唯一性仍由 §5 端點契約保障。網路中斷顯示 UNCONFIRMED（客戶端觀測，不是伺服器新工作狀態）；恢復後只查原 intent，不得離線建立或盲目重送新意圖。回執依目前 Native 端點的意圖、授權及伺服器版本／因果順序投影；過期結果不可覆蓋新觀測，未知逐目標保存。Reload 從同一可信端點重新查詢，不能把本地快取視為權威；存儲不可用或被清除要可診斷，草稿與已提交工作分開。不預建離線伺服器、中央同步服務或離線執行端點效果。

前端採情境導向、共用 API client 與必要元件，四入口為資訊架構候選，不是強制順序。畫面焦點/查詢、選取/草稿、端點投影、工作引用分開管理；不要求全域狀態框架。窄畫面須保留來源、目標、選取與確認；鍵盤、焦點、深淺色、文字狀態及正常瀏覽器皆為原義務。實際瀏覽器驗證未完成。

### 8.1 工作台低擬真線框（M08）

![M08｜來源、目標、選取與工作摘要的線框候選](model-wireframe.svg)

*M08｜來源、目標、選取與工作摘要的線框候選。來源：[models-native-review.dot](models-native-review.dot)，Graphviz DOT；候選模型，非已實作事實。*

非實際產品畫面，不代表固定版型；僅表達 FR09 資訊責任與工作入口。尚無完整畫面/焦點/窄版 wireframe 及瀏覽器證據。

## 9. 儲存及安全設計落地條件

DC06 將審查版本標記為已使用並建立意圖必須共同原子提交；端點效果與回執不假定共交易。私有檔案或 SQLite 依 SAD §6 選一個可靠實作，無合格保障不開放修改。DC07 保存草稿和工作引用；V01 瀏覽器端首選候選為 IndexedDB 記錄級交易，或其他能提供相同記錄級原子更新與競爭檢查的合法儲存。每筆記錄有獨立 key/recordRevision；不以整體 WorkspaceSnapshot 作 last-write-wins。IC05 前必須完成 PendingWorkRef 交易及讀回核對；失敗即不得提交。不存長期憑證，資料不足明示。瀏覽器端儲存可能遭使用者清除或瀏覽器逐出，不宣稱永久保存；此為需在正式瀏覽器驗證及接受邊界中揭露的限制。認證/授權、私有隔離、合法工作根、可信發布及回退按 SAD §5–6；正式授權配置、wire、後端持久化 schema／鎖策略、身份編碼及可靠外部資源條件更新尚未核定。下游實作須依核可選型補充相應具體規格，並接受 [V&V](verification.md) 的原責任。

### 9.1 DC06 私有檔案實作剖面（候選，首版可實作設計）

**選擇條件**：SAD §6 的 PHP＋私有檔案候選；只在私有隔離、穩定鎖身分、同檔案系統原子替換、所需耐久與資源條件控制可證實時採用。SQLite 不同實作仍須滿足相同 INV01–05，不要求雙寫或預建兩種後端。以下物理名稱是候選，非既有 wire/API 或新產品功能。

| 物理責任 | 權威資料／操作 | 持久性及限制 |
|---|---|---|
| work ledger（DC06） | 不可變 ReviewedPlan、(instance, scope, planId, revision)→intentId 唯一映射、Intent、每目標階段與回執、核對引用 | 同一個 ledger 原子提交必須同時標記 review 已使用並建立 intent；資料格式版本化；重啟先讀與驗證，不可把損壞視為空 ledger |
| 私有內容（DC05/06） | immutable payload、必要恢復內容、長度及 hash、來源與目標版本 | 效果前驗證完整內容及其審查引用；無必要內容/恢復條件不開放依賴該保障的操作；不以 hash 自身證明授權 |
| ledger lock | 穩定獨立鎖檔，所有 ledger writer 使用同一協定 | 排他讀改寫；不可鎖會被 rename 替換的 ledger inode；不在持鎖期間呼叫資源 adapter |
| resource lock | instance/scope/正規化資源身分的同一互斥鍵 | 實際資源別名必須一致；只處理有證實的合作寫入者；無法保證外部並發時拒絕需要該保證的變更 |

**候選提交演算法（分階段說明）：**

1. 解析輸入並執行必要限制檢查。
2. 取得可信的 principal、端點實例及作用範圍，確認實際 OP、版本、必要證據與適用條件。
3. 取得 ledger 鎖並載入完整保存的審查計畫；核對作用範圍、principal、內容及唯一意圖鍵。
4. 若相同意圖已存在且綁定相同，只查詢既有資料；若同一身份綁定不同內容，回報衝突。
5. 只有在審查尚未被使用時，才將審查標記為已使用，並將 intent 及初始 PENDING 集合寫入同一個新 ledger 版本。
6. 使用同目錄暫存檔完整寫入、flush/fsync，再進行原子替換。只有確認所要求的耐久保障後，才回報 committed；結果不確定時只允許查詢原身份。

原子替換檔案內容，不等於目錄項目已具備斷電耐久性。必須依實際檔案系統與部署條件證明，不能宣稱已保證。讀取失敗、無法鎖定、容量不足或資料格式未知，都必須 fail closed；不能把這些情況當成初始化空 ledger 的理由。

**逐目標執行順序：**

1. 取得該目標的 resource lock（資源互斥鎖）。
2. 重新確認目前授權、適用條件、目標身分及版本。
3. 短暫取得 ledger lock，確認原 intent 的執行權、其他未決嘗試及目標仍為 PENDING，並持久保存 ATTEMPTING。
4. 釋放 ledger lock，再呼叫有界的 adapter 操作。
5. 以獨立方式觀測結果。
6. 再取得 ledger lock，保存已知回執或保留未決狀態。
7. 釋放資源鎖。

不得在持有 ledger lock 時等待 resource lock；不得因 lease 過期或程序重新啟動而自動重做原效果。不同審查若修改同一目標，也需要互斥及重新核對前置條件。跨多個資源不宣稱原子。

#### 9.1.1 內部階段及對外投影

| 內部階段／事件 | 下一階段 | 對外／效果規則 |
|---|---|---|
| PENDING／完整檢查通過且 marker 成功保存 | ATTEMPTING | 才可嘗試一次效果；未確認 marker 不執行 |
| PENDING／前置明確不符且未曾嘗試 | NOT_APPLIED | 保存足夠未嘗試及觀測依據；若僅因競爭阻塞，保留 PENDING 待裁決 |
| ATTEMPTING／本次執行及獨立觀測、可靠回執 | APPLIED 或 NOT_APPLIED | 必須有足夠已知效果證據；否則不閉合 |
| ATTEMPTING／程序中斷、回執保存不明 | ATTEMPTING | 持久未知義務，禁止原效果重送及其他會衝突的變更；不因目前 bytes 相同就推定歷史成功 |
| ATTEMPTING／合法核對 | 保留 ATTEMPTING，或以足夠證據閉合 | 核對不是重送；具體核對 oracle 依 OP，保存來源、歷史與現在的區別 |

內部階段不新增 WorkLookup 或 TargetReceipt 的 wire enum。活性可信才 IN_PROGRESS；重啟後若缺活性且回執不完整為 UNRESOLVED，仍可讀已保存逐目標事實；只有可提供完整目標清冊時才產生 RECORDED（未知目標具 UNKNOWN 及未決義務）。PENDING 不自動假定 NOT_APPLIED：只有能證明先 marker 後效果協定成立且該目標未開始才可按新核對保存證據；不得用無回執代替無效果。ATTEMPTING 也不表示目前仍執行。已確定回執不可被較舊觀測覆寫。原 review、intent 與去重映射未安全退役前不可清除；未決義務不得以 TTL 消除。需要回復時建立新的合法審查工作，不能覆寫原事實。此投影保留 §5 及 §7.3 的總結候選，不擅自裁決 a=n 且 u=true。

#### 9.1.2 可行性實證及適用界線

`persistence-probe.py` 以 PHP CLI、固定兩個暫存 fixture、獨立 Python 觀測執行真實鎖、原子替換、程序退出及兩程序競爭；`persistence-evidence.json` 保存 34/34 判斷。實證涵蓋 review/intent 原子提交、相同意圖不重送、提交前後、marker 後及效果後中斷、已保存部分回執、不同 review 同目標、外部變更發生於重核之前。原型只證明有界條件下的機制，不是 PHP HTTP 或完整產品；無實際認證、完整權威綁定、內容 staging/恢復、真正 I/O 失敗注入、斷電/目錄項耐久、外部不合作寫入者原子 CAS、符號連結競爭或正式資源 adapter 證據。原型的 PENDING/ATTEMPTING 為內部 fixture 狀態，不直接輸出 wire receipt。阻塞的 intent 在原型保留 PENDING，不等同可自動恢復；正式實作需具備足夠核對方式。沒有將該原型納入正式產品。

### 9.2 安全與內容傳輸的實作邊界（候選）

**身份及授權**

IC01–07 必須先由可信的伺服器端身份來源建立 principal。只有在身份來源可信、直達路徑隔離可驗證時，才可重用 Hosting 原生認證。不得信任一般 client 自行提供的身份 header 或 `AuthorizationAssessment`。

同源 Cookie 認證必須具備 CSRF 防護。前端 API Client 的同源、子路徑、credentials、redirect 及 CSRF header 使用規則，見 [SDD-FE §15.7](frontend-design.md)。Native 部署仍須驗證 HTTPS、可信身份及作用範圍；同源請求不依賴 CORS。

AC08 對允許、拒絕或未知的判斷由伺服器裁決；`UNKNOWN` 不允許產生效果。審查、提交、逐目標效果及歷史查詢，都必須分別檢查目前適用權限。撤銷權限不會消除尚未處理的工作資料。具體授權策略、credential/session 形式及部署配置，仍須依真實環境選定，不預造 token 方案。

**內容接收及下載**

`BinaryContentRef` 只用來定位內容及檢查完整性。接收內容後，必須在合法的私有範圍暫存，核對長度與摘要，並建立綁定審查計畫的不可變引用。若內容截斷、摘要不符、超額、失效或作用範圍不符，必須拒絕；未驗證內容不可執行或暴露。

下載時重新檢查資源及目前授權。發生錯誤時，不得回傳空檔並冒稱成功。串流、分段及容量仍須依實際環境驗證，不屬本次隔離試驗已證明的範圍。

### 9.3 前端如何使用執行剖面

IC05 transport failure → 前端 UNCONFIRMED，保存原 intent identity；IC06 取得 UNRESOLVED → 顯示已知目標事實及待核對責任，不自動建立新 intent；RECORDED → 以當前可讀回執版本投影；禁止以 PENDING、ATTEMPTING 內部階段推導 UI 進度百分比。具體瀏覽器交互、焦點、畫面及儲存實測仍按 CK34/35，不由此靜態設計取代。

### 9.4 DC07 多工作記錄及並行保存契約（P1-04）

- 記錄 key：`DraftView = draftRef`；`PendingWorkRef = (instance, scope, intentId)`。不同 key 必須能獨立新增/更新，不可因更新一筆工作引用而重寫或清空其他未閉合引用。
- 每筆可變 DC07 記錄帶獨立 `recordRevision`，與 DraftView 的內容 `revision` 分離。寫入使用記錄級 compare-and-set：在同一原子 readwrite transaction 內讀取現值、核對預期 recordRevision、寫入下一版；同 key 的 stale writer 得到 conflict，不可 last-write-wins。不同 key 互不覆蓋。
- `WorkspaceSnapshot` 僅作完整工作區的讀取/匯出投影，不作單次寫入單位；不得以舊快照清空再整體回寫。`localStorage` 不作草稿或 PendingWorkRef 權威存儲。
- V01 首選瀏覽器候選為 IndexedDB。IndexedDB 3.0 定義重疊 object-store scope 的 readwrite transaction 排程；正式程式仍須在交易內實作 recordRevision compare-and-set，並處理 transaction abort、quota、database close 及 schema upgrade。瀏覽器儲存預設可能被逐出或由使用者清除；如需超越瀏覽器端保存邊界，必須另有經核定的可信端點存儲，不在本輪新增服務。參考：[IndexedDB 3.0](https://www.w3.org/TR/IndexedDB/)、[Storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)。
- IC05 dispatch 前，交易必須完成，並讀回核對 `(instance, scope, intentId, planId, planRevision)` 與 recordRevision。交易失敗、配額不足、storage unavailable、CAS conflict 未解或讀回不符，均阻止 IC05。成功提交只代表本次瀏覽器交易完成，不宣稱抵抗使用者清除或所有斷電/逐出情境。
- PendingWorkRef 不得因 Work Locator 計數、快照匯出或其他工作完成而被整批覆蓋/清除；未決工作與既有恢復義務仍須保留。具體瀏覽器持久化與跨分頁實測歸既有 CK34/35，不新增 Check。

來源定位：研究原件 §3–4、§7.2–7.5（總結狀態以 §8.3 修正為準）、§8.2–8.3、§9.2–9.4、§10.1、§11.1/11.3、§12.1–12.2、§13.1、§14、§16.2–16.3；R13 RC4 B。早期四態名稱參考 whw-r8-design.md §5；RC2 語意保留支援/實作/證據/執行條件分離，不將舊原型字串定為 wire。


## 10. 前端詳細設計子規格

AC01 Workbench 的具體畫面組成、元件契約、狀態所有權、非同步回應接受規則、草稿/審查/提交/恢復互動、響應式布局、可及性及前端內部 Schema，統一由 [frontend-design.md](frontend-design.md)（WHW-SDD-FE）維護。該文件深化本節既有責任，不改變 SRS FR01–12、SAD AC01–08、SDD IC01–10 或原 Check。任何前端設計變更按 SDD-FE §13 做影響追溯。

## 11. 前後端契約收斂（1.2-candidate；優先於本文件較早候選敘述）

本節是 SDD §2/§4/§5/§7/§8/§9 的跨層收斂規格；若較早候選文字與本節不一致，以本節為準。未新增 AC、IC、DM、DC、Task 或 Check。

### 11.1 本地來源、比較與內容 staging（P0-01）

1. AC01 只透過使用者明確檔案選取取得本地 File；不掃描未選路徑、不把未選項目推定為刪除。LocalSourceRef 是本次選取的暫時身份，含實際 bytes 的 length/SHA-256 及可用來源描述；名稱、relativePath、大小、mtime 不單獨構成內容身份。DC07 只保存引用與必要 metadata，不保存長期 bytes。未 staging 的來源 reload 後標記 RESELECT_REQUIRED；重新選取後須以 length/SHA-256 核對。
2. IC03 ComparisonRequest 支援兩份端點 observation，或一份端點 observation 加一份以上 LocalContentDescriptor。後者的 SHA-256 是由使用者明確選取之 File bytes 計算的 client comparison hint，不是 endpoint evidence、授權或可執行內容；端點將 LocalContentDescriptor 原值及其 client-claimed provenance 保存在 Comparison 記錄中，只用來產生比較候選，供後續 Review 與 StagedContentRef 逐項核對。若遠端沒有可信 content digest，使用 IC03 BinaryContentRef 讀取授權內容後比較；無法取得則保留 UNKNOWN，不以 size/mtime 推定相同。
3. 使用者確認差異並將 sourceRef 明確映射到 targetRef、納入變更草稿後，才 stage 真正需要新增/替換的內容。AC01 先將 StageRequestRef（stageRequestId/sourceRef/targetRef/expectedLength/expectedSha256/mediaType）保存到 DC07，再呼叫 IC03 `PUT /resources/content/staging/{stageRequestId}`，multipart/form-data metadata 為 ContentStageRequest，content 為原始 bytes。不得用 base64/JSON 包裝 bytes。
4. 端點從實際 bytes 重算 length/SHA-256，核對 instance/scope/target/目前 staging 權限/OP 限制/容量，私有保存後回傳 StagedContentRef。相同 stageRequestId、metadata、bytes 重送回傳同一引用；同 ID 綁定不同來源/目標/bytes 必須 CONFLICT。staging 不修改目標資源。上傳結果未知時只能以相同 stageRequestId/同 bytes 查明，不得另造 ID 複製內容。
5. ReviewRequest 必須明確提交 StagedContentRef；端點核對其 sourceRef/targetRef/hash/length 與原 Comparison、草稿目標和私有 staging 記錄一致，並將 immutable contentRef 綁定 ReviewedPlan。只有 ReviewRequest 引用的內容能被工作使用。staging 未完成、失效、hash 不符或 target 不一致時拒絕 Review/Submit。Work/recovery 尚有未決引用時不可清理 payload。已完成且所有引用責任終結後，依端點配置的保留政策清理 bytes；stageRequestId 的唯一性紀錄/墓碑仍須保留，避免同 ID 在清理後被重新綁定不同內容。未被 Comparison/Review 引用的孤立 staging 可依同一端點保留政策回收；不在規格中虛構固定 TTL。
6. 單次傳輸上限依端點實際能力/Hosting 限制，不虛構固定數字；超額 fail closed。此規格定義有界單次 multipart，不宣稱分段/串流效能已驗證。

### 11.2 Preview 主動內容安全邊界（P0-02）

所有本地與遠端 bytes 均視為不可信。文字以 text node/textContent 呈現，不使用 innerHTML、Markdown/HTML renderer 或自動連結執行。僅經 allowlist 且 bytes signature 核對的 PNG/JPEG/GIF/WebP raster image 可用 `<img>` 顯示；離開視圖/取消選取時 revoke object URL。SVG、HTML、JavaScript、XML、PDF/Office、audio/video、未知或無法確認格式的內容不在 Workbench 同源上下文執行，只顯示 metadata/安全下載。禁止 iframe/object/embed、文件導覽、inline script 或 active preview。Workbench CSP 至少禁止 object/frame，並只為核准 raster image 預覽允許 blob image source；script policy 不得信任使用者內容。IC03 `GET /resources/content/{contentRef}` 重新核對 instance/scope/目前讀取授權，預設 application/octet-stream、Content-Disposition: attachment、X-Content-Type-Options: nosniff。若未來需要主動網頁預覽，須另有隔離 origin、sandbox、CSP、憑證隔離與網路政策，另行審查。

### 11.3 intentId 與 idempotencyIdentity（P0-03）

IC04 建立 ReviewedPlan 時，端點為精確 `(instance, scope, planId, revision)` 預留穩定 intentId 與 server-side idempotencyIdentity，並將 intentId 隨 ReviewedPlan 回傳。這是可查詢身份預留，不建立 ExecutionIntent、不將 review 標記為已使用、不產生效果。AC01 不自行產生或替換 intentId；必須先將 ReviewedPlan.intentId、planId/revision、instance/scope、createdAt 寫入 DC07 PendingWorkRef，保存成功後才可 IC05。idempotencyIdentity 是端點產生的 opaque canonical 去重身份，對應 `(instance, scope, planId, revision)`；不是 client input、credential 或 bearer token。相同 review revision 必須回傳同一 intentId/idempotencyIdentity；同 tuple 配不同 intentId，或同 intentId 配不同 tuple，均拒絕 CONFLICT。ExecutionIntent 帶端點生成的 idempotencyIdentity；SubmitRequest 只帶 endpoint-issued intentId 及原 PlanRef。IC06 以原 intentId 查詢。NOT_FOUND 只有在 ledger 可讀且完整性已確認時才可表示不存在；ledger 讀取/信任失敗不是不存在。逾時後不自動重送，僅查原 intentId。

### 11.4 認證上下文與投影失效（P0-04）

IC01 EndpointContext 必含非秘密 authContextGeneration。當有效 principal 或會影響可見資源/操作/權限的認證上下文改變時，端點必須輪替此 opaque generation；一般 credential refresh 若有效主體與授權上下文未變，可保持 generation。前端 ViewToken 與 ReviewedBinding 綁定 authContextGeneration。登入/登出/主體或有效授權上下文變更時，AC01 立即推進 viewEpoch，清除或標 stale catalog/resource/evidence/ReviewedPlan/WorkLookup 等授權敏感 Remote Projection 及 ReviewedBinding，重新取得 IC01。PendingWorkRef 保留原 instance/scope/intentId，但 IC06 由端點依目前主體重新授權；DC07 不保存 credential、session secret、principal token。