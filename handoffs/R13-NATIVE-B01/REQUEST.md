# WHW-R13-NATIVE-B01 — 集中工程交付
基準 07d90aa7a6e654ce8bb7e9b4726b19a25135deae（Preview 修正回傳，未核可）；獨立分支 handoff/whw-r13-native-b01；本目錄 ARCHITECTURE.md 是核可 R13 架構。先查現有 head、INDEX.json、固定 request 版本與 attempt；首次實際接單先發布 START_ACK 並讀回，包含 delivery_id、request_commit（本 REQUEST 的固定提交）、run_id、時間/時區或 unknown、execution_state、後續回傳定位。後續每個 E 階段提交實際原件與證據，更新 INDEX，含 status PASS/PARTIAL/FAIL/BLOCKED/NOT_RUN、實作提交、證據路徑、環境、缺口及可獨立供應；不要把索引自身的尚未知 commit 當固定身份。普通缺陷自行修正、保留失敗證據，遇局部阻塞繼續獨立階段；不得等 ChatGPT 逐階段確認。不得重置、merge、修改原 Preview 分支、既有產品、VHC/SHV、Pages 或 repo 可見性。只在本分支 native/r13、preview/r13（必要修正）、handoffs/R13-NATIVE-B01 及本批必要建置入口內工作。

## E01 — 資產與 Preview 補正
R6 研究原件來源 /WHW/r13-p02-r6；交付目錄 research-r6 中可取實際核心、API、test_http.py、sign.php、adapter-v1/v2.php。先核對 carrier.sha256 並重跑 34 項 HTTP 研究測試（PHP CLI、單固定資源、fixture token；非正式產品）。R5 48 項回歸及 R1–R3 保存於 Library，未隨附者記缺口，不重造歷史證據。R11 基準 0069946be278a380915a5d31f429f9bc80fb856b，R12-T06 / CAP-R1 各 PARTIAL，按用途選擇承接，非前置。逐項記重用、重構、隔離、不用及理由。Preview 追加反例見 preview-recheck.mjs，先跑固定版本再修正；五失敗：雙向部分清冊缺項、create 的 recovery delete 無內容、匯入頂層 generation 與 identity 不一致、plan 內 workId 與 identity 不一致、未獨立驗證直接發布且 consumer ready。補充相互一致性/缺欄/錯型/跨 scope/來源、合法 delete recovery 與無授權刪除、實際兩端點部分/未知、多服務非兩端點。原 29 項自報回歸及 F01–F08 原需求不可降標；完整 build、瀏覽器真實流程、保存/重載、鍵盤/手機/桌面、網路、截圖逐項記證。只在本分支承接修正，原 Preview 固定回傳保留。

## E02 — 真實 Native 核心
先選可取得 PHP profile（實際記錄 SAPI/OS/版本/限制），不固定為唯一 Runtime。自足同源子路徑入口、無專屬 router 必要、公開資產與私有工作/套件/信任來源分離；預設安全唯讀。需求導向 Info、完整當前 operation registry（每項有明確可測/未驗/不適用/缺條件/失效狀態），安全 fixture 驗證、component/operation/applicability 與授權分離。實作真實多資源清冊/partial、read/preview/fingerprint、固定 scope、變更計畫、前置版本/內容/發布/身份重查、選擇性新增/修改、結果核對、持久回執、未知義務發現/核對/結案、回復為新工作；未選及目標獨有不變，禁止任意路徑/命令/代理。對應 R1–R6 的中斷、重送、歷史回執、同內容不同世代、外部寫入限制、發布故障隔離。可信能力發布至少一項真實已知操作適配及完整 build/依賴身份、可信來源、套件安裝/受控切換/回退與重驗；發布不授權、不繼承舊證據；不需要通用套件平台或遠端程式安裝。正式身份與範圍保護、HTTP 請求/回應 schema、媒體與錯誤、大小限制、認證/授權/CSRF 等按選定 profile 實際證明；測試 token 不作正式認證。不得將 CLI 或 mock 冒認共享主機。

## E03 — 完整產品介面
承接 Preview 有效來源，不強制共用全部 UI，Native 無額外客戶端且無 Standalone 必要依賴；環境摘要→Tests→資源瀏覽/預覽/文字草稿→比較→選擇性審查→實際更新→結果/回復/工作延續。真實端點、scope、證據與目前可用性明示；不隱性 fallback；部分結果、未確認義務、導航/工作分離。Standalone 真本地工作可獨立使用，不能以合成 Native 當真實。新能力缺口→受控工程發布→重驗→既有消費；專業 UI 按實際用途，不預建通用 IDE。正常實際瀏覽器、獨立原始檔與端點磁碟確認，桌面/手機、鍵盤、深淺色、失敗/reload。

## E04 — 部署及驗收
完整組包清冊與 digest、可重現 clean build、子路徑、實際選定 Hosting Profile preflight、安裝/操作/移除、私有資料及認證保護、實際 API 覆蓋與資源工作、異常/回復及真瀏覽器；報告實際限制及 NOT_RUN。必要時先交隔離自足候選，不稱公開/多人/正式宿主可用。實測 CK15/16/20/22/28/07/18/23/24/25/26 相關當前產品證據、對照 TG09/02/03/10/06；不自行認列或改權重。T06 同口徑成本先保留測試入口；第二真 runtime、Connected、Pages、正式主機、完整金鑰生態不是本批硬前置。缺任何必要產品標準保持 PARTIAL。禁止正式站部署及改動 repo 可見性。每階段提交後繼續下一個可做部分；最終 INDEX + summary + 原始測試結果、版本、清冊、限制，供 ChatGPT 獨立驗收。
