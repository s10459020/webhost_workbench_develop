# WHW｜前端詳細設計與互動規格（SDD-FE）

Native 人工審查版 · 2026-12-13 · 由 SDD-FE v7 範圍裁剪；非正式權威

> **Native 人工審查版｜範圍限定副本**
> 本文件只供審查單一 Native 部署方向；不是正式規格替代品。原正式文件、R13 RC4、R14、Goal／Target／Task／Check／依賴及固定交付均未在本副本中修改。Native-only 方向尚待整體人工審查及正式裁決。


> **這份文件回答：** 使用者如何透過工作台理解環境、查看能力、觀測資源、準備及審查變更，並追蹤工作結果。
>
> **文件位置：** 本文件是 SDD 的前端子規格，不是獨立系統架構。前端不得取代端點的授權、實際效果、工作紀錄或恢復裁決。

**文件識別：** WHW-SDD-FE  
**工程責任：** SE-I05 詳細設計的前端子規格  
**上游：** [SRS](requirements.md) FR01–FR09 與 FR12 的 Native 相關責任；[SAD](system-architecture.md) AC01–08；[SDD](detailed-design.md) DM/DC/IC，尤其 IC01–06、IC10、DC07、§5、§8–9；[V&V](verification.md) CK34/CK35。  
**共通術語：** Environment、Endpoint、Scope、Capability、Evidence、Review、Intent、Receipt 等名詞，依 [SRS 共通術語與閱讀約定](requirements.md) 使用。程式欄位、狀態值及 FE-C／FE-T 識別碼保留原始名稱。

**狀態：** 設計候選，尚未核定、未實作、未完成瀏覽器驗收。不得將本文件或其靜態模型視為產品畫面、框架選型或正式授權。

## 1. 目的與範圍

本文件把 SDD §8 的前端責任進一步整理成：介面結構、元件責任、狀態由誰保存、互動如何轉移、非同步回應何時可接受、畫面如何適應不同尺寸，以及可及性要求。

本設計只涵蓋 AC01 Workbench（工作台）的前端責任。

本 Native 工作台固定連接部署時指定的單一端點，以及該端點明確提供的合法作用範圍。工作台需要透過網路連回既有 Hosting 的同源 API；瀏覽器本地草稿保存只供重新載入後接續，不構成離線工作能力。FE-T01 只驗證作用範圍、登入身份或查詢上下文改變後舊畫面資料是否失效。

本設計不取代端點的認證、授權、資源效果、工作紀錄、證據有效性或恢復裁決；不定義新的產品功能、Task、Check、HTTP 路由、後端 wire schema 或技術框架。

設計目的不是把每個 API 各做成一個頁面，而是讓使用者依目前工作情境完成必要步驟：理解環境、確認能力、觀測資源、準備工作、審查變更及追蹤結果。環境、能力、資源、工作四個入口只是資訊分類，不是強制線性流程，也不是四套獨立應用。

## 2. 設計原則與權威邊界

本節先確定前端可以保存及呈現什麼，以及哪些事情必須由端點裁決。前端顯示的資料，不會因為出現在畫面上就成為權威事實。

| 原則 | 前端責任 | 不得推導 |
|---|---|---|
| 情境導向 | 讓使用者從目前工作對象進入所需觀測、比較或工作 | 不得要求所有使用者依固定頁籤順序操作 |
| 端點權威 | 顯示有來源、實例、作用範圍、版本及時間的端點投影 | 不得把快取或本地狀態當成端點現況、授權或效果 |
| 草稿與效果分離 | 保存使用者草稿、選取及工作引用 | 不得把草稿等同已審查計畫或已提交工作 |
| 未知可見 | 將未知、部分、逾時、拒絕及已知失敗分開呈現 | 不得以空白、零筆或紅/綠顏色代替語意 |
| 可恢復接續 | 提交前保留可查詢原工作的定位資訊；重載後查詢原工作 | 不得因逾時、重新載入或取消請求而自動建立新意圖 |
| 最小充分互動 | 使用原生 HTML 控制項及必要共用元件 | 不預建全域狀態管理服務、通用表單引擎、延後提交佇列或 Micro Frontend |
| 來源/目標明確 | 所有比較、選取及變更摘要清楚標示來源、目標與端點 | 不得把同名資源視為同一資源或把未選項目視為刪除目標 |

**權威分層：**

- **前端本地權威（DC07）：** 使用者編輯中的草稿、選取、比較視角、端點工作引用及其本地保存狀態。
- **端點權威（DC01–06）：** 實際端點身分、環境觀測、能力目錄與證據、資源觀測、ReviewedPlan、Intent、TargetReceipt、WorkReceipt、Reconciliation。
- **前端投影：** 上述端點資料在指定 instance/scope/查詢/觀測快照/revision 下的顯示副本；必須帶來源及適用條件，不能回寫成另一個權威。

## 3. 工作台資訊架構與畫面組成

工作台由共用外殼（Shell）及四個主要工作入口組成。以下 FE-C01–FE-C12 是責任識別碼，不表示必須實作成十二個獨立程式類別。

### 3.1 共用 Shell

| 區域 | 職責 | 內容及行為 | 權威來源 |
|---|---|---|---|
| App Header | 識別產品與目前工作環境 | 產品識別、目前 Native 部署／instance、scope、連線／觀測狀態 | IC01 投影；instance/scope 以端點回應為準 |
| Primary Navigation | 切換主要工作情境 | 環境、能力、資源、工作四個入口；保留目前 endpoint context | 本地 View State |
| Main Region | 呈現當前工作內容 | 當前入口的標題、內容、操作及結果 | 各入口契約 |
| Work Locator | 跨入口定位本工作區已知工作 | 顯示 DC07 已保存的工作引用數、各引用最新可得的查詢狀態及原工作查詢入口；不推算端點/全裝置未決總數 | DC07 已保存引用＋各引用的 IC06 查詢結果 |
| Status Region | 傳達非同步結果及阻塞原因 | 載入、已更新、部分、未知、錯誤、拒絕等可讀訊息 | 對應請求的結果 |

Shell 不增加獨立管理中心或另一個全域工作資料庫。Work Locator 是跨入口的定位能力，不代表新產品模組或端點效果總表。

### 3.2 四個主要工作入口

| 入口 | 主要內容 | 可直接進入的工作 | 主要介面 |
|---|---|---|---|
| 環境 Environment | 端點摘要、Runtime/build、作用範圍、已觀測限制、未知條件、診斷 | 按需求觀測、查看部署/環境限制、跳轉到相關能力或資源 | IC01，必要時 IC02 |
| 能力 Capability | OP 目錄、實作/版本、適用條件、EV、能力缺口 | 查看能力、按需驗證/重驗、能力成長入口、回到原草稿 | IC02、IC07 |
| 資源 Resources | 有界清冊、分頁、預覽、選取、來源/目標比較 | 選取資源、建立比較、從差異準備草稿 | IC03、IC04 |
| 工作 Work | 草稿、ReviewedPlan、提交、工作定位、逐目標回執、核對及恢復 | 審查、提交、查詢原意圖、核對未知、建立新恢復工作 | IC04、IC05、IC06、IC10 |

入口不等於固定流程。例：使用者可從資源比較直接建立草稿；若缺能力，可暫時前往能力入口驗證，再返回原草稿。返回時必須重核端點、作用範圍、草稿 revision、來源觀測及審查有效性。

### 3.3 主要元件契約

| 元件識別 | 元件 | 輸入 | 使用者操作 | 輸出/副作用 | 權威及失效行為 |
|---|---|---|---|---|---|
| FE-C01 | EndpointContextBar | 目前 Native 部署的 endpoint identity、EndpointContext 投影 | 查看目前端點與 scope；僅在目前端點明確供應且授權的 scope 內切換（若有） | 更新 View Epoch、觸發必要重新觀測 | 部署目標固定；scope／登入上下文改變後舊投影失效，草稿保留原工作身分 |
| FE-C02 | PrimaryNavigation | active section、pending work references | 切換環境/能力/資源/工作 | 更新 active view | 不得清除草稿或未決工作引用 |
| FE-C03 | ObservationPanel | queryRef、ViewToken、觀測快照/分頁游標 | 查詢、刷新、下一頁 | ResourceObservation/EndpointContext/CapabilityCatalog 投影 | 回應必須符合 endpoint、scope、epoch、generation、觀測快照 |
| FE-C04 | ResourceList | ResourceObservation | 檢視、排序、選取 | selectionRefs、source/target refs | 以 resource identity 區分同名項；部分清冊明示 |
| FE-C05 | ComparisonPanel | 至少兩個有來源的 observation refs | 比較、查看差異/未知 | Comparison 投影、草稿準備輸入 | 來源或條件過期時標示 過期 並要求重觀測 |
| FE-C06 | CapabilityPanel | catalog、assessment、evidence 投影 | 查看、按需驗證、返回原工作 | VerificationRequest、EV 投影 | 驗證不授權；能力狀態與執行適用性分開 |
| FE-C07 | DraftEditor | Draft revision、selection、comparison、operation | 編輯目標/效果/前置、保存草稿 | 新 Draft revision | 實質修改使舊 ReviewedPlan 不再適用 |
| FE-C08 | ReviewPanel | Draft revision、端點 Review result | 檢視完整目標/效果/前置/限制，要求審查 | ReviewedPlan 投影 或拒絕 | 審查回應必須綁定原 endpoint/scope/revision；不能以 client digest 代替 |
| FE-C09 | SubmitConfirmation | 有效 ReviewedPlan、目前授權／條件投影 | 最終確認提交 | 保存原 intent lookup reference 後送 IC05 | 本地定位保存失敗則不得送出；前端不能自行裁決授權 |
| FE-C10 | WorkLocator/WorkDetail | PendingWorkRef、WorkLookup、WorkReceipt | 查原意圖、查看逐目標結果、要求核對 | IC06 查詢/核對請求 | 不盲重送；UNCONFIRMED 與 UNRESOLVED 分開 |
| FE-C11 | RecoveryDraft | Reconciliation、目前資源觀測 | 建立新恢復草稿 | 新 Draft revision | 不覆寫歷史意圖/回執；恢復必須重新審查 |
| FE-C12 | Message/Status | request status、error、unknowns | 閱讀/關閉非阻塞訊息 | 無端點效果 | 必須有文字及語意標籤，不只用顏色或圖示 |

以上是前端責任契約，不代表必須建立十二個獨立程式類別；可合併為少量頁面元件，只要責任、資料權威及失效行為清楚。

### 3.4 M09｜工作台元件與資訊組成

M09｜工作台由共用標頭、四個主要入口、內容區、工作定位與狀態訊息組成。四個入口依工作情境分組，不要求使用者依固定順序操作。

![M09｜工作台外殼與四個主要入口](model-workbench-shell.svg)

*M09｜Work Locator 只呈現本地已保存的工作引用及各引用最新可得的查詢狀態，不是端點完整工作總表。*

原始元件關係圖仍保留供追溯：[開啟 M09 原始模型](model-workbench.svg)。

## 4. 前端狀態模型與資料契約

本節區分畫面暫存狀態、使用者工作資料，以及端點回傳的顯示副本。`revision`、`recordRevision`、`viewEpoch` 與 `generation` 各有不同用途，不能互相代替。

| 前端專用名詞 | 白話說明 | 不可混淆之處 |
|---|---|---|
| View State | 目前畫面顯示及互動位置 | 不保存端點權威或授權結果。 |
| Workspace State | 使用者草稿、選取、比較及工作引用 | 不代表工作已送出或已產生效果。 |
| Remote Projection | 端點資料在特定上下文中的顯示副本 | 必須保留來源及適用條件，不是新的權威。 |
| ViewToken | 識別一個畫面查詢所屬的端點、範圍及世代 | 用來拒絕過期回應，不授予權限。 |
| viewEpoch | 畫面上下文世代；切換後即更新 | 即使 A→B→A 回到原端點，也不能沿用舊世代。 |
| queryGeneration | 同一查詢通道的查詢代次 | 新查詢會使舊查詢回應失效。 |
| revision | 草稿內容版本 | 內容修改會使舊審查不再適用。 |
| recordRevision | 本地保存紀錄的競爭控制版本 | 用來避免過期寫入覆蓋新資料，不代表草稿內容版本。 |
| PendingWorkRef | 查詢端點既有工作的定位引用 | 不是工作回執，也不是工作台持有的完整端點紀錄。 |
| UNCONFIRMED | 前端尚未確認送出結果 | 不等於端點的 UNRESOLVED。 |
| UNRESOLVED | 端點找到原意圖，但仍無法證明活性或完整回執 | 不等於失敗，也不能自動重送。 |

### 4.1 狀態所有權

前端資料分成四組：

- **View State（畫面狀態）：** 目前顯示哪個入口、焦點位置、查詢輸入、排序、展開區塊及畫面世代。
- **Workspace State（工作區狀態）：** 使用者草稿、選取、比較引用、工作引用及保存狀態，由 DC07 管理。
- **Remote Projection（端點資料投影）：** 端點回傳的環境、能力、資源、審查計畫及工作結果之顯示副本。
- **Submission Recovery Ref（提交恢復引用）：** 端點簽發的 intentId 與端點、作用範圍、計畫版本等定位資料，供失聯或重新載入後查詢原工作。

以下表格列出各組資料的保存邊界。

| 狀態群 | 內容 | 保存策略 | 不能包含 |
|---|---|---|---|
| View State | activeSection、focus target、query input、sort、expanded panels、viewEpoch | 記憶體；必要偏好可保存 | 端點權威或授權結果 |
| Workspace State | draft refs/revisions、selection refs、comparison refs、work refs、保存狀態 | DC07 以獨立記錄保存；草稿與每筆工作引用各自有穩定 key/revision | 長期憑證、伺服器私有資料、已生效權限 |
| Remote Projection | EndpointContext、catalog、ResourceObservation、ReviewedPlan、WorkLookup/Receipt | 可短暫快取但必須帶 instance/scope/version/time/查詢 identity | 無來源的通用快取 |
| Submission Recovery Ref | IC04-issued intentId、instance、scope、plan/revision、建立時間、客戶端提交狀態 | 送出前必須以可靠方式保存；不自行產生或替換 | credential、session secret、授權 token |

DC07 的工作引用是多筆獨立記錄，不是單一可覆寫的整體快照。Work Locator 的數字只計算目前工作區已保存的 PendingWorkRef；每筆狀態只依其最新可得 IC06 結果呈現。未查詢、查詢失敗或授權上下文已變更時顯示待查/未知，不推導端點不存在其他工作。

### 4.2 ViewToken 與非同步回應接受規則

每次請求都必須綁定當時的端點實例、作用範圍、畫面世代、畫面通道、查詢世代及查詢引用：`instance`、`scope`、`viewEpoch`、`channel`、`queryGeneration`、`queryRef`。分頁請求還要綁定觀測快照與游標：`snapshotRef`、`cursor`。

只有以下條件全部成立，前端才可把回應套用到目前畫面：

1. instance 與 scope 仍為當前選取；
2. viewEpoch 與發出請求時相同（A→B→A 也會變更）；
3. 該 channel 的 queryGeneration 仍為最新；
4. queryRef 與目前查詢條件相同；
5. 分頁追加時 snapshotRef/分頁游標 與目前清冊一致，且頁面尚未追加過。

取消 `fetch`／`abort` 只代表瀏覽器停止等待，不代表端點已取消工作或效果。過期回應可以保留作診斷，但不能覆蓋目前畫面，也不能冒充目前觀測。

### 4.3 查詢與分頁狀態

| 狀態 | 進入條件 | 顯示方式 | 後續允許行為 |
|---|---|---|---|
| IDLE | 尚未查詢 | 提示可按需求觀測 | 開始查詢 |
| LOADING | 當前 查詢 發出 | 進度文字/骨架，不清除已知來源資訊 | 可取消本地等待或切換工作；不宣稱伺服器取消 |
| READY | 完整回應 | 清冊/資料及來源時間 | 選取、比較、下一頁 |
| PARTIAL | 部分清冊或部分資料 | 顯示部分標記、錯誤及未知數/範圍 | 可檢視已知項、重試失敗分段、繼續分頁；不得推斷缺項不存在 |
| FAILED | 查詢明確失敗 | 原因、受影響範圍及安全下一步 | 修正條件後重新查詢 |
| SUPERSEDED | 作用範圍、身份或查詢條件改變使舊查詢失效 | 通常不顯示為錯誤；必要時診斷 | 不接受舊結果 |

分頁追加需符合同一 queryRef、snapshotRef、分頁游標、generation。查詢條件變更必須重新開始清冊，不得將舊游標 接到新查詢。

### 4.4 草稿與審查狀態

| 前端狀態 | 定義 | 允許操作 | 轉移/失效 |
|---|---|---|---|
| EMPTY | 尚無草稿 | 從資源/比較/工作入口建立 | 建立 → EDITING |
| EDITING | 本地 Draft revision 正在編輯 | 編輯、保存、要求審查 | 實質編輯增加 revision；舊 review 不再適用 |
| REVIEWING | 對特定 revision 發出 IC04 | 等待/取消本地等待 | 回應只接受同 endpoint/scope/epoch/revision；過期回應忽略 |
| REVIEWED | 端點回傳與目前 revision 綁定的 ReviewedPlan | 查看完整效果/目標/前置/限制、提交 | context、授權、資源版本或草稿變更可使其 過期 |
| STALE | 已審查內容不再符合當前草稿/端點/條件 | 重觀測、重新審查 | 不可提交 |
| REJECTED | 端點拒絕審查並提供可分類原因 | 修正條件/草稿後重新審查 | 不可提交 |

草稿在切換端點後可保留，但必須標記其原 endpoint/scope；不得自動改綁新端點。返回時只有在所有來源與前置仍有效時才可沿用；否則需重新觀測/審查。

### 4.5 提交與工作查詢狀態

前端提交狀態與伺服器 WorkLookup 狀態不可合併：

| 前端狀態 | 意義 | UI 行為 |
|---|---|---|
| NOT_SUBMITTED | 尚未發送 | 顯示有效 ReviewedPlan 與確認操作 |
| REF_PERSISTED | 原意圖定位資訊已可靠保存 | 可發送 IC05 |
| DISPATCHING | 正在等待提交結果 | 禁止第二次新意圖提交；可離開頁面但保留定位 |
| UNCONFIRMED | 客戶端未能確認提交結果（逾時/斷線/回應遺失） | 顯示結果未知；只能查原 intent identity，不自動重送 |
| LOOKUP_REQUIRED | 已返回工作區或重載，需定位原工作 | 執行 IC06 查詢 |

伺服器查詢結果：

| WorkLookup | UI 呈現 | 不得推導 |
|---|---|---|
| IN_PROGRESS | 有可信活性依據的工作正在進行，呈現已知階段/目標事實 | 不得由客戶端動畫或計時器虛構百分比 |
| RECORDED | 顯示 WorkReceipt、逐目標 APPLIED/NOT_APPLIED/UNKNOWN 及 summary | PARTIAL 不能隱藏 UNKNOWN；歷史成功不代表目前資源仍相同 |
| UNRESOLVED | 原 intent 存在，但無法證明活性或取得完整回執；顯示核對責任 | 不等於失敗，不得自動重送或自動恢復；端點若尚無法列出逐目標事實，前端允許只呈現工作層級未決 |

### 4.6 M10｜前端狀態所有權與轉移

M10 原始狀態圖資訊量較高，以下拆成三個閱讀視角。三張圖分別回答畫面查詢、草稿審查，以及提交後工作查詢的問題。

#### M10-A｜畫面與查詢狀態

每個非同步回應都要綁定目前端點、作用範圍、畫面世代及查詢代次。即使使用者從 A 切到 B 再切回 A，也不能沿用第一次 A 的舊回應。

![M10-A｜畫面與查詢狀態](model-frontend-view-query.svg)

#### M10-B｜草稿與審查狀態

草稿內容一旦改變，舊 ReviewedPlan 就不再適用；端點或登入上下文改變時，舊遠端投影也必須失效。這些狀態分別處理，不可用一個版本號混在一起。

![M10-B｜草稿與審查狀態](model-frontend-draft-review.svg)

#### M10-C｜提交與工作查詢狀態

提交前先保存端點簽發的 PendingWorkRef 並讀回核對。若回應遺失，前端只標示尚未確認，再以同一 intentId 查詢原工作；必要補救則建立新的恢復工作。

![M10-C｜提交與工作查詢狀態](model-frontend-submit-lookup.svg)

原始完整狀態圖仍保留供追溯：[開啟 M10 原始模型](model-frontend-state.svg)。

### 4.7 DC07 記錄保存與並行寫入

本節處理多筆草稿或工作引用同時保存時的資料覆蓋風險。`recordRevision` 是保存紀錄的競爭控制版本；草稿本身的 `revision` 則表示內容版本，兩者不可混用。

- `DraftView` 以 `draftRef` 為記錄 key；`PendingWorkRef` 以 `(endpoint.instance, endpoint.scope, intentId)` 為記錄 key。不同工作引用不得共用可互相覆蓋的單一欄位或整體快照寫入。
- 每筆可變記錄有獨立 `recordRevision`，與草稿語意上的 `revision` 分離。更新須在單一原子寫入交易內讀取目前版本、核對呼叫端預期版本，再寫入 `recordRevision + 1`；相同 key 的過期寫入回報 `SAVE_CONFLICT`，不得 last-write-wins。
- 不同 key 的新增/更新不得刪除或覆蓋其他記錄。衝突時重新讀取該筆記錄；只有能證明修改互不重疊時才可合併，否則保留雙方資訊並要求使用者處理，不以舊快照覆蓋新狀態。
- `WorkspaceSnapshot` 是讀取/匯出用的聚合投影，不是持久化交易單位；禁止以舊快照清空後重寫整個 workspace。`localStorage` 不作草稿或工作引用的權威記錄庫。
- V01 瀏覽器端首選候選為 IndexedDB 的 `readwrite` transaction 與記錄級 key；此為技術候選，仍須在正式瀏覽器矩陣驗證。IndexedDB 的交易完成不代表永不被瀏覽器清除或逐出；不得宣稱絕對耐久。
- IC05 前，必須確認 PendingWorkRef 的交易已完成，並讀回核對同一 endpoint、scope、intentId、planId、planRevision 及 recordRevision。交易中止、配額不足、儲存不可用、衝突未解或讀回不符，一律不得送出。資料日後遭使用者清除/瀏覽器逐出屬已知邊界，恢復時如實呈現引用遺失，不偽造工作狀態。

## 5. 核心互動流程

以下流程描述資料與權威如何流動，不要求畫面必須照固定頁面順序操作。所有「返回原工作」的情境，都必須保留原草稿與工作引用，並重新檢查相關條件。

### 5.1 首次啟動與工作上下文更新

1. 由合法 Native 入口載入 Workbench；目前 endpoint 由此部署綁定，先顯示尚未觀測/初始化狀態，不冒認已連線。
2. 取得 IC01 EndpointContext；檢查 instance、scope、runtime/build、觀測時間及 unknown conditions。
3. 依當前工作需求取得能力或資源資料，不要求啟動時掃描完整環境。
4. 若端點明確供應多個合法 scope，scope 切換時增加 viewEpoch，清除或標記舊 Remote Projection；DC07 草稿與 work refs 保留原 endpoint/scope 身分。
5. endpoint A→B→A 僅作隔離測試中的 context 變更，不是 V01 使用者功能；舊 context 回應不得更新目前畫面。

### 5.2 資源觀測、分頁與比較

1. 使用者明確指定查詢範圍/條件，產生 queryRef 及 generation。
2. IC03 回傳有界 ResourceObservation，呈現 completeness、來源、snapshotRef、分頁游標、錯誤及未知。
3. 下一頁只接受同 查詢/觀測快照/generation 的 分頁游標；過期頁面不得追加。
4. 選取項目以資源 identity + instance + scope 為 key，不以顯示名稱作 key。
5. 比較至少兩份有來源觀測；來源過期或 context 改變時標記 過期，要求重觀測。
6. 使用者明確選取目標與效果後建立 Draft；未選項目不自動納入更新或刪除。

### 5.3 能力驗證中途返回原工作

1. Draft 保留穩定 draftRef、revision、endpoint/scope 及來源引用。
2. 使用者從目前工作進入 Capability 查看缺口或按需驗證。
3. Capability 操作只新增/更新相應 EV 投影，不改變原 Draft 或自動取得授權。
4. 返回原工作時重新檢查 draft revision、view context、source observation、capability evidence applicability。
5. 若相關條件改變，標記 STALE 並要求局部重觀測/重新審查；不得丟棄原草稿。

### 5.4 審查與提交

1. 使用者在 DraftEditor 明確選擇目標與效果，查看來源、目標、內容版本、前置條件及限制。
2. IC04 建立端點權威 ReviewedPlan；前端只在 response binding 完全符合當前 endpoint/scope/epoch/draft revision 時接受。
3. 提交確認畫面/區域完整呈現實際將發生的效果、目標數、不可逆/刪除項（若存在）、前置條件及拒絕風險；不使用只顯示「確定？」的空泛確認。
4. 使用 IC04 ReviewedPlan 已簽發的 intentId，將 `PendingWorkRef` 可靠保存至 DC07，並確認保存成功後才送出 IC05；AC01 不自行產生或替換。
5. 若定位保存失敗，不發送 IC05，顯示「尚未提交」及保存錯誤。
6. 若 IC05 回應遺失，標記 UNCONFIRMED，保留原 identity；不得自動產生新 identity 或盲重送。

### 5.5 查詢、核對與恢復

1. Reload/重啟後先恢復 DC07 的工作引用；草稿與已提交工作分開呈現。
2. 使用原 instance/scope/intent identity 呼叫 IC06；不得從本地快取推導伺服器工作狀態。
3. IN_PROGRESS、RECORDED、UNRESOLVED 依 §4.5 分別呈現。
4. RECORDED 顯示逐目標事實及 summary；UNRESOLVED 顯示已知事實、未知範圍及待核對項。若端點只提供原 intent 而未提供可確認的逐目標事實，前端顯示工作層級未決，不自行補造 target facts。
5. Reconciliation 需要額外當前觀測時，顯示歷史事實與目前觀測兩個時間面向，不合併成單一「成功/失敗」。
6. RecoveryDraft 必須建立新 revision/plan/intent，並重新審查；原工作歷史只追加核對引用，不覆寫。

### 5.6 M11｜提交與恢復互動序列

![M11｜提交前保存定位、端點效果、失聯後原身份查詢](model-submit-reconcile.svg)

M11 表達的是訊息/權威順序。前端儲存與端點持久化不是同一交易；失聯後必須查原 identity。

## 6. 視覺與響應式佈局規格

本節只規定不同畫面尺寸下必須保留的資訊與操作能力，不指定品牌色、字型、最終視覺設計或前端框架。

### 6.1 Wide layout

- Header 持續顯示產品、endpoint/instance/scope 及連線/觀測狀態。
- Primary Navigation 保持可辨識，不將四入口做成必須按順序完成的步驟條。
- Resources 可並排呈現來源、目標與差異；工作摘要應與目前選取/比較保持關聯。
- 詳細內容可採主內容＋輔助資訊區；未決工作入口在所有主要入口可定位。
- 固定/黏著區域不得遮住鍵盤焦點或重要內容。

### 6.2 Narrow layout

- 來源與目標改為分段/堆疊面板，標題與端點身份持續可見；不得把來源/目標合併成無法辨識的一欄。
- 資源清冊可改為單欄項目卡或具標題的逐列詳情；不要求使用者橫向捲動整個頁面才能完成主要操作。
- 比較差異採逐項檢視，保留每項來源、目標、差異、未知及選取狀態。
- 工作摘要與確認操作可移至內容末端或可收合區；不得遮蔽焦點或在捲動時造成誤觸。
- 選取、草稿、來源/目標及未決工作引用跨版面轉換保持一致。

### 6.3 響應式規則

不在未取得真實使用樣本前指定 CSS framework 或固定 breakpoint。以可用空間及內容完整性切換布局。設計驗證至少包含 320 CSS px 寬度的 reflow、200% 文字放大/縮放情境及桌面/手機代表尺寸；必要的二維資料（如複雜比較表）需提供可理解的替代呈現，不得使主要工作流程整頁水平溢出。

### 6.4 M12｜Wide 與 Narrow 工作台線框

![M12｜桌面並列來源/目標與窄畫面堆疊式工作台](model-responsive-wireframe.svg)

M12 為結構線框，不指定品牌色、字型、圖示、最終尺寸或視覺風格。其目的只在確保來源/目標、選取、差異及工作確認在不同寬度下仍清楚。

## 7. 可及性與原生互動語意

本節規定使用者如何透過鍵盤、輔助技術及不同顯示尺寸操作工作台。它不宣稱已完成符合性測試。

本節採 [WCAG 2.2](https://www.w3.org/TR/WCAG22/) AA 作為**設計目標候選**，不宣稱 WHW 已符合 WCAG，也不新增或改寫 SRS 品質需求。最終符合範圍由人工審查裁決。

| 領域 | 設計規則 | 參考 |
|---|---|---|
| 語意結構 | 使用 header/nav/main/section/aside 等原生結構；每個主要 view 有階層正確的標題 | HTML Living Standard；WAI-ARIA APG |
| 控制項 | 導覽用 link；會執行動作的操作用 button；輸入用 label 關聯原生 form controls | HTML Living Standard |
| 鍵盤 | 所有功能可用鍵盤；Tab 順序符合視覺/工作順序；不製造 keyboard trap；複合元件才採 APG 對應鍵盤模式 | WCAG 2.2 2.1.1、2.1.2；WAI-ARIA APG |
| 焦點 | 焦點可見；切換主要 view 後將焦點移至主標題/主內容入口或保留合理位置；動態更新不無故搶焦點 | WCAG 2.2 2.4.7、2.4.11 |
| 縮放/重排 | 主要內容在 320 CSS px 寬度重排；文字放大不裁切主要操作 | WCAG 2.2 1.4.10 |
| 對比與狀態 | 一般文字對比至少 4.5:1（大型文字按標準例外）；控制元件/圖形資訊適用非文字對比要求；成功、未知、失敗、部分結果同時使用文字/圖示/結構，不只依賴顏色 | WCAG 2.2 1.4.3、1.4.11、1.4.1 |
| 目標尺寸 | 指標操作目標至少符合 24×24 CSS px 或標準例外；關鍵行動可採更大尺寸 | WCAG 2.2 2.5.8 |
| 狀態訊息 | 非阻塞結果以可被輔助技術感知的 status/live region 呈現；阻塞錯誤有清楚文字及可定位摘要；避免重複播報 | WCAG 2.2 4.1.3；WAI-ARIA APG |
| 資料表 | 真正表格使用 table/th/scope；不要僅為視覺格線自造 ARIA grid；若使用 grid，必須完整實作其鍵盤模型 | WAI-ARIA APG |
| 對話框 | 優先使用頁內審查區/確認步驟；若必要採 modal dialog，需可鍵盤進出、關閉、焦點管理及清楚標題 | WAI-ARIA APG dialog pattern |

避免無必要的自訂 tree、menu、grid、tab widget。資源列表只有在真實階層且有對應操作時才採 tree pattern；否則用清單/表格。ARIA 用於補充原生語意，不替代原生 HTML 控制項與鍵盤行為。

## 8. 錯誤、未知與狀態訊息契約

畫面狀態必須反映目前可確認的事實。特別是前端的 `UNCONFIRMED` 與端點的 `UNRESOLVED` 不可合併：前者表示瀏覽器尚未確認送出結果；後者表示端點找到原意圖，但無法證明工作仍在執行或取得完整回執。

| 分類 | 意義 | 必須顯示 | 安全下一步 |
|---|---|---|---|
| LOADING | 請求尚未得到結果 | 正在觀測/查詢的對象與範圍 | 等待、切換或取消本地等待 |
| EMPTY | 查詢完成且結果為零 | 查詢範圍、來源、完整性 | 調整查詢；不可將部分清冊顯示為空 |
| PARTIAL | 部分項目已知、部分未取得 | 已知範圍、未取得範圍、原因 | 檢視已知項或針對失敗範圍重查 |
| UNKNOWN | 證據不足以裁決 | 哪一項未知、原因/缺少證據 | 取得必要觀測或保留未知 |
| STALE | 先前結果不再適用 | 過期的端點/版本/查詢/草稿 revision | 重觀測或重新審查 |
| DENIED | 權限或政策拒絕 | 被拒絕的操作與可提供的原因 | 請求合法權限或改用允許操作；不建議繞過 |
| UNSUPPORTED | 能力/操作未提供 | OP/服務及當前限制 | 查看能力缺口或選擇其他合法方法 |
| FAILED | 有證據確認操作失敗且無未決效果 | 已知失敗目標、錯誤及證據 | 修正條件或建立新工作 |
| UNCONFIRMED | 前端未確認 IC05 是否成功 | 原 intent reference 及「結果尚未確認」 | 查原意圖；不可盲重送 |
| UNRESOLVED | 端點找到原意圖但無法證明活性/完整回執 | 已知目標事實、未決範圍、核對需求 | 核對原工作；不可自動恢復 |

每個狀態訊息應回答：**發生在哪個對象/端點、已知什麼、未知什麼、是否有資源效果、下一個安全操作是什麼。** 不可只顯示「發生錯誤」或「請重試」。

## 9. 前端形式化契約

本節列出可由 Schema 檢查的前端資料結構。Schema 通過不代表端點授權、真實效果或非同步時序已經正確。

前端專屬結構定義見 `frontend-contracts.schema.json`，涵蓋 ViewToken、QueryTicket、PageBinding、DraftView、ReviewedBinding、PendingWorkRef、WorkProjection 及 UIMessage。它們是 AC01 內部狀態/傳輸引用，不取代既有 `contracts.schema.json` 的端點權威契約。

| 契約 | 核心約束 |
|---|---|
| ViewToken | instance/scope/epoch/channel/generation/queryRef 必須齊備 |
| PageBinding | queryRef/snapshotRef/分頁游標/generation 必須一致 |
| DraftView | draftRef/recordRevision/revision/endpoint/scope/selection refs；recordRevision 控制儲存競爭，revision 表示草稿內容變更 |
| ReviewedBinding | 必須指向同 draft revision/endpoint/scope；STALE 不可提交 |
| PendingWorkRef | 送出前可靠保存；recordRevision 獨立遞增；intent/plan/endpoint identity 固定；不得包含 credential |
| WorkspaceSnapshot | schemaVersion 2；僅聚合讀取/匯出，不是 DC07 原子寫入單位 |
| WorkProjection | IN_PROGRESS/RECORDED/UNRESOLVED 依 discriminated union；UNRESOLVED 可只有工作層級資訊，不強迫枚舉未知目標；不把 UNCONFIRMED 當端點狀態 |
| UIMessage | severity/code/text/subject/nextSafeAction；不允許只提供顏色或空文字 |

JSON Schema 能檢查結構與列舉；epoch/generation 的最新性、端點權威、回執真實性、授權及副作用仍須由前端執行邏輯、端點與正式驗證共同保證。

## 10. 前端設計驗證與 CK34/CK35 對應

FE-T01–FE-T12 是既有 CK34／CK35 的設計級案例拆分，不是新增 Check。所有案例在正常瀏覽器及真實 Native 產品驗證前，都維持 `NOT_RUN`。

| 測試案例 | 原 Check | 驗證內容 | 獨立判準 |
|---|---|---|---|
| FE-T01 | CK34 | 隔離測試注入 scope／登入身份上下文變更及舊回應亂序 | 舊 epoch 回應不得覆蓋目前 context；測試注入不擴張 Native 產品的單一端點範圍 |
| FE-T02 | CK34 | 同端點不同 scope/查詢、登入主體切換、Native API 子路徑/同源憑證/CSRF 邊界 | authContextGeneration 改變即失效授權敏感投影；API 不得向其他來源網站洩漏憑證，cookie auth 的 unsafe request 有 CSRF 保護 |
| FE-T03 | CK34 | 分頁游標與觀測快照過期 | 不得將舊游標 追加到新查詢／觀測快照 |
| FE-T04 | CK34 | 草稿 revision、審查回應亂序 | 編輯後舊 review 不可提交；過期 review response 被拒 |
| FE-T05 | CK34 | 能力驗證後返回原工作 | 草稿/選取保留；證據與條件重核；必要時標 過期 |
| FE-T06 | CK34 | IC04 簽發 intentId 後，DC07 交易失敗/配額不足/讀回不符 | IC05 不得送出；不得自行換發 intentId；UI 顯示尚未提交及保存失敗 |
| FE-T07 | CK34 | IC05 逾時/重新載入、同一 PendingWorkRef 跨分頁競爭更新 | 保留 IC04 簽發原 intentId；過期 recordRevision 寫入衝突，不覆蓋較新記錄；只查原工作 |
| FE-T08 | CK34 | IN_PROGRESS/RECORDED/UNRESOLVED/UNCONFIRMED、Work Locator 多筆引用 | 前端與端點狀態不混淆；只計算 DC07 已保存引用，不宣稱端點全域工作總數 |
| FE-T09 | CK34 | 鍵盤完整操作及焦點移轉 | 所有功能可鍵盤操作、無 trap、焦點可見且不被遮蔽 |
| FE-T10 | CK34 | 320 CSS px、200% zoom、桌面/手機 | 主要任務重排、來源/目標清楚、無整頁水平溢出 |
| FE-T11 | CK34 | 狀態訊息及輔助技術 | status/error 有語意、名稱、文字及適當 live announcement |
| FE-T12 | CK35 | 真本地選取、multipart staging、內容摘要錯誤、HTML/SVG 主動內容及合成 Preview | 僅明確選取差異可 staging；端點重算 hash；未選不刪除；主動內容不在同源執行 |

驗證證據仍依原 CK34/CK35 要求保存正常瀏覽器、console/network、截圖、鍵盤、深淺色、桌面/手機及獨立實際資源 oracle。Node 14/14 模型證據僅支援 R10 的狀態邏輯，不代替任何 FE-T 測試。

## 11. 未決設計決策

本節列出目前仍未核定的技術與互動選擇。列為候選不代表已採用；列為未決也不表示可以由前端自行補定。

| 決策 | 現況 | 裁決前不可假定 |
|---|---|---|
| 前端框架/建置工具 | 未選 | 不得默認 React/Vue/Svelte 或特定 bundler |
| API Client 傳輸 | Native 同源、部署子路徑 base path、同源認證資料、cookie auth 的 CSRF 規則已定義 | 實際認證方式與 token 供應機制未選；不可接受任意 API URL 或跨來源憑證 |
| Native 端點範圍 | 固定使用目前部署綁定的單一 Native 端點 | 部署目標固定；scope／身份改變仍須使舊上下文失效 |
| 實際路由 | 未選 | 四入口不等於 URL route/固定頁籤實作 |
| DC07 儲存技術 | IndexedDB 記錄級交易為 V01 首選候選；recordRevision/CAS 與交易後讀回已定義 | 瀏覽器支援矩陣、實際 transaction durability、配額/逐出及正式實作仍待驗；不宣稱永不遺失 |
| 正式瀏覽器支援矩陣 | 未定 | 不得自訂最低版本 |
| 視覺設計系統 | 未定 | 本文件線框不指定品牌色/字體/最終尺寸 |
| WCAG 2.2 AA | 設計目標候選 | 未經整體核可與測試，不宣稱符合 |
| 實際窄版/觸控操作 | 尚未瀏覽器實測 | 靜態線框不等於可用性驗證 |
| Modal/dialog 使用 | 優先頁內確認 | 不為了視覺而預設 modal |

## 12. 標準與方法來源

- WCAG 2.2：本設計的可及性目標候選，尤其鍵盤、焦點、reflow、目標尺寸、對比及狀態訊息。
- [WAI-ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)：用於必要複合元件的語意與鍵盤互動；優先原生 HTML，不因 ARIA 可用就自造 widget。
- [WHATWG HTML Living Standard](https://html.spec.whatwg.org/multipage/interaction.html)：原生導覽、表單、焦點與互動基礎。
- [Indexed Database API 3.0](https://www.w3.org/TR/IndexedDB/)：記錄級 readwrite transaction 與重疊 transaction scope 的排程語意；本設計仍以 recordRevision compare-and-set 防止過期寫入。
- [MDN Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)：瀏覽器儲存預設可能屬 best-effort，可能被逐出或由使用者清除；不得將 IndexedDB 宣稱為永久保存。
- 本文件不聲稱完整 WCAG 符合性或正式 UI 測試通過；規範引用只定義設計方向及後續驗證項目。

## 13. 變更與追溯

任何前端設計變更至少檢查：SRS FR09/相關 FR、SDD IC/DC/狀態語意、SAD AC01/部署與安全邊界、V&V CK34/CK35、`frontend-contracts.schema.json`、M09–M12。若只改布局不改資料權威，可局部更新本文件模型；若改變草稿/提交/恢復語意，必須同步更新 SDD §5/§8/§9、端點契約及驗證規格。不得以改圖或改文案改變既有 Check 義務。


## 14. 靜態規格驗證原件

- `frontend-contracts.schema.json`：前端內部狀態及投影契約。
- `frontend-model-map.json`：M09–M12 與元件/契約/測試案例的模型索引。
- `validate-frontend.py`：JSON Schema、正負樣本、端點/epoch/查詢/revision 綁定、圖形引用、SVG XML、FE-T01–12 與原測試案例保留的靜態檢查。
- `frontend-validation.json`：實際執行結果。

本輪 P1 修訂後的靜態檢查結果以 `frontend-validation.json` 為準；檢查只證明文件/schema/模型及契約模型一致。這不包含瀏覽器執行、DOM/鍵盤/螢幕閱讀器、實際 local persistence、真 HTTP 或產品效果；FE-T01–12 仍 NOT_RUN，依原 CK34/CK35 執行。

## 15. 前後端契約收斂（SDD-FE 1.2-candidate；優先於較早候選敘述）

本節是較新的跨層收斂內容。若本文件前面較早的候選文字與本節不同，依本節為準；本節不新增 FE-C、FE-T 或正式 Check。

### 15.1 本地來源與內容生命週期

- LocalSourceRef 僅由使用者明確檔案選取建立；不掃描未選檔案。保存來源中繼資料與實際 bytes 的 length/SHA-256，不保存長期 bytes。SELECTED 必須有可用 SHA-256；無法讀取則標 UNREADABLE，不得 stage。
- 本地 digest 只供 read-only 比較；不是 endpoint evidence。IC03 可比較兩份遠端 observation，或一份遠端 observation 加 LocalContentDescriptor。只有使用者確認差異並將來源映射至 targetRef、納入 Draft 後，才傳輸該檔案 bytes。
- stage 前先將 StageRequestRef（stageRequestId、sourceRef、targetRef、expectedLength、expectedSha256、mediaType、clientState）保存至 DC07。IC03 使用 multipart PUT 傳原始 bytes。端點重算 hash/length，成功後回傳 StagedContentRef；同 ID 同內容冪等，不同內容衝突。StageRequestRef 在成功後轉為 StagedContentBinding。
- ReviewRequest/ReviewedPlan 必須綁定與 Comparison/target 相符的 StagedContentRef。未 staging 的本地檔案重新載入後須重新選取並核對；已 staging 的 bytes 由端點私有保存，DC07 只保留引用。

### 15.2 Preview 惰性呈現

本地與遠端內容一律視為不可信。文字只用 `textContent`／text node 呈現；不使用 `innerHTML` 或 Markdown／HTML renderer。僅經 allowlist 與 bytes signature 核對的 PNG/JPEG/GIF/WebP 可用 `<img>` 呈現並在離開視圖時 revoke object URL。SVG/HTML/JavaScript/XML/PDF/Office/audio/video/未知內容只顯示中繼資料或安全下載，不在 Workbench 同源執行；禁止 iframe/object/embed、文件導覽及 active preview。Workbench CSP 至少禁止 object/frame，並只為核准 raster image 預覽允許 blob image source；script policy 不得信任使用者內容。未來若要主動網頁預覽，必須另有隔離來源網站（origin）、sandbox、CSP、憑證隔離及網路政策並重新審查。

### 15.3 Review-issued intent identity

ReviewedPlan 必含 IC04 端點預留的 intentId。AC01 不自行產生或替換；PendingWorkRef 在 送出前保存此值。保存失敗不呼叫 IC05。逾時／重新載入只查同一 intentId，不自動重送。相同 plan revision 的 intent 唯一性由端點保障。

### 15.4 Auth context generation

ViewToken 與 ReviewedBinding 必須綁定 IC01 回傳的 authContextGeneration。端點有效身份主體／授權上下文改變時輪替 generation；AC01 即時推進 viewEpoch、清除或標示為過期的授權敏感 Remote Projection 及 ReviewedBinding，重新取得 IC01。PendingWorkRef 保留原身份，查詢由端點依目前登入主體重新授權。DC07 不保存 credential/session secret/身份主體 token。

### 15.5 既有 FE 測試案例對應

不新增 FE-C、FE-T 或 Check ID。P0 反例併入 FE-T01/02（auth generation）、FE-T06/07（review-issued intentId 與唯一性）、FE-T12（本地來源、staging、hash mismatch、Preview 主動內容）；全部維持 NOT_RUN，依 CK34/CK35 真實瀏覽器及獨立 oracle 驗證。

### 15.6 Work Locator 範圍（P1-01）

Work Locator 的計數域是目前 DC07 中已成功保存的 PendingWorkRef 記錄。顯示文字應明確稱為「本工作區已保存的工作引用」，不得標示為「端點待處理總數」「全域未決工作數」或推測未被保存的工作。每筆引用的狀態只取自其最新可得 IC06 結果及本地 lookup 狀態；未查詢、查詢失敗、authContextGeneration 改變或引用缺失時顯示待查/未知。計數與狀態投影不建立新的工作清冊 API，也不推斷不存在的工作。

### 15.7 API Client 安全傳輸（P1-02）

本節規定 Native 工作台如何安全地呼叫同一部署中的 API；它不選定實際認證產品。

- Native API Client 只呼叫目前 Workbench 的同源 API。`apiBasePath` 必須由可信 Native bootstrap/configuration 供應，包含實際安裝子路徑；不得硬編碼網站根目錄或固定 `/api`，不得接受使用者輸入的任意 URL。每個解析後的 API URL 均須驗證 來源網站（origin） 與設定的 API path containment。
- Native fetch 使用 `credentials: same-origin`；不得以 `include` 將 cookie 傳往其他來源網站。API request 使用 `redirect: error`，不跟隨跨來源網站重新導向；不把 cookie、Authorization 或 CSRF token 放入 URL、查詢、referrer 或一般持久化資料。
- 若實際採 cookie 認證，所有會改變狀態的請求（非 GET/HEAD/OPTIONS）須由可信同源機制取得 session-bound CSRF token，並依端點配置放入指定 header；token 不保存於 DC07/localStorage、不經 URL 傳送。缺 token 或 token 取得失敗時拒絕送出，不降級為無 CSRF 請求。非 cookie 認證是否仍需其他 CSRF 控制依正式認證設計裁決。
- Native 同源路徑不依賴 CORS。HTTPS、可信登入身份與 scope 仍須分別驗證；CORS 不是授權機制。此處只定義前端使用邊界，不預先核定認證產品或 token 格式。

### 15.8 Native 單一端點範圍（P1-03）

Native 工作台固定綁定目前部署端點。使用者可查看 instance／作用範圍，僅在同一端點明確供應且授權的 scope 內切換。部署目標不由使用者切換。FE-T01 驗證 scope／身份上下文改變時舊畫面資料失效；既有 CK34／FE-T01 的上下文失效測試責任保留。

### 15.9 DC07 多工作記錄與保存（P1-04）

本節確保多筆工作引用可以各自保存與更新，避免一筆舊快照覆蓋其他工作或遺失未決工作。

- `DraftView` 以 `draftRef`、`PendingWorkRef` 以 `(instance, scope, intentId)` 作穩定記錄 key；每筆記錄具有獨立 `recordRevision`。`recordRevision` 是持久化競爭控制版本，不取代 DraftView 的語意 `revision` 或 ReviewedPlan revision。
- 更新在單一原子 readwrite transaction 內執行 compare-and-set：讀取目前記錄、核對預期 `recordRevision`，成功後寫入下一版。相同 key 的過期更新回報衝突；不同 key 的寫入不得互相覆蓋。不可採整體 WorkspaceSnapshot last-write-wins。
- `WorkspaceSnapshot` 僅為讀取/匯出聚合，不是持久化寫入單位。V01 首選候選為 IndexedDB；`localStorage` 不作工作引用/草稿權威庫。具體 IndexedDB schema 與瀏覽器支援矩陣待正式實作/審查。
- IC05 前須確認交易完成，並讀回核對 endpoint／scope／intentId／planId／planRevision。任何交易失敗、配額不足、不可用、版本衝突或讀回不符，均不得送出。IndexedDB 預設資料可能被瀏覽器逐出或由使用者清除；不宣稱永久保存，若引用遺失須明示未知，不推定工作未發生。

### 15.10 P1 既有 FE 測試映射

不新增 FE-C、FE-T 或 Check ID：P1-01 併入 FE-T08；P1-02 併入 FE-T02；P1-03 併入 FE-T01；P1-04 併入 FE-T06/07。全部仍屬 CK34/CK35 的既有設計級案例，產品測試狀態維持 NOT_RUN。
