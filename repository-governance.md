# WHW｜Repository、文件權威與發布入口盤點

**版本：** 1.1  
**日期：** 2026-12-13  
**性質：** 現況盤點與工作路由整理；不取代既有產品決策、R14 成果基準、Task／Check、固定交付或實作授權。

## 1. 結論先行

WHW 的正式產品方向已由使用者核可的 R13 RC4 定義；目前專案階段則是架構工程與整體人工大審查準備。兩者不可混為一談：

- **產品方向權威：** Library `/WHW/r13-adopt/architecture.md`。
- **目前工程文件權威：** Library `/WHW/engineering-baseline.md` 導航，及 SRS、SAD、SDD、SDD-FE、V&V 原件。
- **目前專案／成果／任務狀態：** Library 的 `goals.md`、`research.md`、`tasks.md`、`planning.md`、`record.md`、`config.md`。
- **程式碼及工程交付位置：** GitHub `s10459020/webhost_workbench_develop` 的專用分支。
- **SHV：** 原始歷史工具來源，不是 WHW 現行產品工程主體。
- **GitHub Pages：** 只能是經核准的公開展示輸出，不是產品規格或程式碼權威。

目前尚無一條已建立並獲採用的 WHW 產品整合分支。GitHub `main` 仍是原始 SHV 時期的快照，不能因它是 default branch 就當成現行 WHW 架構。

## 2. SHV 與 WHW 的關係

兩個 Repository 的 main HEAD 分別為：

- `s10459020/SHV`：`850562ba5785aa6fa465b7ef069b25db78528cfb`
- `s10459020/webhost_workbench_develop`：`df3fcd1d09ecadf3e422960d460bbe56b0ed77c5`

在上述兩個固定 HEAD，以下七個代表檔案的 Git Blob SHA 完全相同：

- `index.html`
- `manager/index.html`
- `manager/api/router.php`
- `manager/js/api.js`
- `manager/explorer.html`
- `manager/info.html`
- `manager/preview.html`

這證明兩個 main 分支保留相同的代表性舊工具內容；**不代表兩個 Repository 的全部檔案完全相同**。

WHW 後續透過 R8、R9、R11、R12、R13 的獨立分支發展新架構。新產品方向不是舊 `manager/` 工具的簡單改名或逐頁移植，而是從環境探索、能力建構及工作環境整合重新建立產品責任、契約與工作閉環。

## 3. 正式資訊權威與存放責任

| 資訊類型                                          | 權威位置                                                                                        | 更新原則                                                    |
|:--------------------------------------------------|:------------------------------------------------------------------------------------------------|:------------------------------------------------------------|
| Goal、成果定義、權重、Task、Check、依賴及正式狀態 | Library `/WHW/goals.md`、`research.md`、`tasks.md`、`record.md`                                 | 原位更新正式權威；不以 Git 分支名稱或工程工作量推定成果認列 |
| 產品方向                                          | Library `/WHW/r13-adopt/architecture.md`                                                        | R13 RC4 已核可；設計深化不得默默改寫產品方向                |
| 專案規劃、授權與協作規則                          | Library `/WHW/planning.md`、`config.md`                                                         | 保留使用者已核可基準；新想法不自動取代既有計畫              |
| 工程文件入口                                      | Library `/WHW/engineering-baseline.md`                                                          | 導航及權威索引，不重複定義下游規格                          |
| 需求                                              | Library `/WHW/requirements.md`（SRS）                                                           | 產品目的、範圍、行為、品質及使用情境                        |
| 架構                                              | Library `/WHW/system-architecture.md`（SAD）                                                    | 邏輯責任、部署視圖、信任邊界、決策候選及風險                |
| 詳細設計                                          | Library `/WHW/detailed-design.md`（SDD）、`frontend-design.md`（SDD-FE）                        | 資料、狀態、介面、端點、前端互動與持久化契約                |
| 驗證設計與驗收責任                                | Library `/WHW/verification.md`（V&V）                                                           | 原 Check 追溯、場景、獨立判準、證據適用性及未執行原因       |
| 架構審查與靜態驗證                                | Library `/WHW/architecture-review-v1.md`、`architecture-review-v2.md`、schema、模型及驗證結果   | 審查紀錄與設計證據；靜態 PASS 不等於產品驗收                |
| 歷史研究                                          | Library `/WHW/research-architecture-r3-r12.md`、`research-engineering-intake.md` 及歷史子資料夾 | 歷史引用及證據來源，不作第二套現行設計                      |
| 原始碼、測試、建置及固定工程交付                  | GitHub `webhost_workbench_develop` 專用分支                                                     | 依固定 REQUEST／ACTIVE／INDEX 及交付範圍更新                |
| 公開展示                                          | 經核准的 Pages 靜態輸出                                                                         | 僅發布安全、經審查的展示成品；不作正式規格或工程證據權威    |

Library 與 GitHub 的責任不同：Library 保存正式專案規劃、產品／工程文件及正式裁決；GitHub 保存實際工程原件、固定版本、測試及交付證據。不要把兩者做成互相競爭的重複權威。

## 4. 目前專案階段與實作邊界

2026-12-12 的正式規劃已將專案優先階段調整為：

1.  完善需求、全域架構、技術契約、資料與狀態、工作台、部署及必要可行性實證。
2.  形成完整、可直接審閱的工程設計基準。
3.  由使用者進行整體人工大審查。
4.  大審查通過且取得明確實作授權後，才開始正式產品實作；若未通過則回到設計修訂。

因此：

- R13 RC4 產品方向仍有效，但不代表整體架構大審查已通過。
- R14 的 G03、3A／5TG、4 Task／11 Check、3 條依賴及所有驗收義務保持。
- 正式產品實作目前暫停。
- C02 固定 REQUEST 保留，但其產品修正／整合啟動暫停；不得重派、改寫固定 REQUEST、擅自合併或以 READY_NOT_STARTED 推定已有啟動授權。
- Codex 可按具體設計缺口進行必要原件分析、隔離測試、可丟棄 PoC、原型及技術比較；這些成果不是正式產品基準，不自動合併或發布。

## 5. GitHub Repository 現況

查核時的 Repository 狀態：

| 項目                 | 實際狀態                              |
|:---------------------|:--------------------------------------|
| Repository           | `s10459020/webhost_workbench_develop` |
| Visibility           | Public                                |
| Default branch       | `main`                                |
| Branch 數            | 18                                    |
| Pull Request         | 0                                     |
| 已建立的正式整合分支 | 尚無                                  |
| 現行產品發布分支     | 尚無已核定者                          |

Public Repository 的分支也可被外部瀏覽；不能只檢查 main 的公開內容。所有交付分支、研究證據及工程文件都應按公開資訊風險處理，不得放入憑證、秘密或不應公開的使用者資料。

### 5.1 分支分類

| 分支                                                     | 分類／用途              | 當前定位                                                           |
|:---------------------------------------------------------|:------------------------|:-------------------------------------------------------------------|
| `main`                                                   | 原始 SHV 快照           | Default branch，但不是現行 WHW 架構權威                            |
| `whw-r8-t03`、`whw-r8-t04`、`whw-r8-t09`、`whw-r8-t10`   | R8 工程切片             | 歷史工程與證據                                                     |
| `whw-r9-development`                                     | R9 開發支援             | 歷史工程切片                                                       |
| `whw-r11-clean`                                          | R11 乾淨重建／v0.1 工程 | 固定歷史基線；與 `handoff/whw-v01-local-r1` 同一 HEAD              |
| `handoff/whw-v01-local-r1`                               | V01 本機交付入口        | 歷史固定交付，不是現行整合分支                                     |
| `whw-r11-v02`                                            | R11 v0.2 工程           | 固定歷史工程基線                                                   |
| `research/whw-r12-capability`、`research/whw-r12-growth` | R12 能力研究            | 研究分支，需按 Library 正式驗收狀態引用                            |
| `handoff/whw-r12-t06`                                    | R12 T06 交付            | 獨立交付／證據，不代表已整合                                       |
| `research/whw-v01-build-guard`                           | V01 建置保護研究        | 可選研究資產，不是產品分支                                         |
| `handoff/whw-r13-preview-01`                             | R13 Preview             | 獨立 Preview 交付；驗收及 Pages 發布未完成                         |
| `handoff/whw-r13-native-b01`                             | Native B01              | 已完成但有阻塞，獨立驗收 CHANGES_REQUIRED                          |
| `handoff/whw-r13-native-b01-c01`                         | Native C01 修正         | 已回傳但有阻塞，獨立驗收 CHANGES_REQUIRED                          |
| `handoff/whw-r13-native-b01-c02`                         | Native C02 修正         | 固定交付已建立，INDEX 為 READY_NOT_STARTED；目前依專案規劃暫停啟動 |
| `gh-pages`                                               | 審查網站靜態輸出        | 僅保存經選擇的公開審查頁面與資產；不是產品整合或產品發布分支 |

`handoff/*` 是特定交付的工作與回傳位置，不是產品整合分支。`research/*` 是研究資產，不代表已採用。歷史分支即使含有可執行程式，也不能自動成為目前產品基準。

### 5.2 目前最重要的分支風險

- `main` 仍是舊 `manager/` 工具快照；不可直接把它當作現行 WHW 發布來源。
- GitHub R13 Native C02 分支中的 `README.md` 及 `docs/architecture.md` 仍標示 R11 clean architecture generation；它們不能取代 Library 的 R13 RC4 正式產品架構及現行 SRS/SAD/SDD/V&V。
- 目前 0 個 PR，沒有正式整合分支或已核定的產品發布分支；R13 Preview 與 Native 交付不能因為存在於同一 Repository 就視為已整合。
- `gh-pages` 是新增的第 18 個分支，僅保存 WHW 架構審查網站靜態輸出；不得把它視為產品程式、產品整合分支或產品發布分支。
- C02 分支目前的交付索引與專案正式規劃必須一起讀取：GitHub INDEX 的 READY_NOT_STARTED 是交付紀錄；Library 規劃另明示 C02 暫停。兩者不構成啟動授權。

## 6. 檔案更新應放在哪裡

| 變更內容                                       | 正確更新位置                                            | 不應做的事                                                  |
|:-----------------------------------------------|:--------------------------------------------------------|:------------------------------------------------------------|
| 需求、產品方向、架構設計、資料／狀態／介面契約 | Library `/WHW/` 對應工程原件                            | 不只改對話摘要或舊 GitHub `docs/architecture.md`            |
| Task、Check、成果、依賴、正式裁決              | Library 對應權威文件                                    | 不以 GitHub commit 或 branch ahead 數認列                   |
| 固定工程任務內容                               | 對應 GitHub `handoffs/<delivery>/REQUEST.md` 的固定提交 | 不在執行中改寫固定 REQUEST                                  |
| 交付接單、階段進度與回傳定位                   | 同一交付分支的 `ACTIVE.md`／`INDEX.json`                | 不另開重複交付、不覆蓋既有有效回執                          |
| 實際程式、測試、建置與工程證據                 | 專用 GitHub 工程／交付分支                              | 不寫入 main、不跨交付分支混合提交                           |
| 研究原型及可丟棄實驗                           | 明確隔離的 research／prototype 位置                     | 不把 PoC 默認成產品程式                                     |
| 公開說明網站                                   | 經核准的獨立靜態輸出                                    | 不直接發布 Library 全部文件、私有交接、研究資料或 repo root |

## 7. 建議的後續 Git 分支策略（尚未建立或核定）

目前不應為了讓分支看起來整齊而立即建立新分支、搬移程式或合併歷史。建議在整體人工大審查及實作授權後，才建立明確的產品整合入口：

1.  **Product integration branch：** 從人工審查核可的產品設計及實作基線建立，作為唯一整合目標；名稱與初始 commit 尚待裁決。
2.  **Implementation branches：** 由明確 Task／工程切片建立，依核可設計實作；交付分支只承擔自己的 REQUEST。
3.  **Research branches：** 保存隔離研究與 PoC，只有經評估有實際價值的內容才承接。
4.  **Handoff branches：** 保留固定 REQUEST、ACTIVE、INDEX、階段證據與研究端讀回／驗收，不當成永久產品分支。
5.  **Release／Pages output：** 由經驗收的產品來源產生可重現成品；公開展示使用獨立、經清理的靜態輸出，不暴露研究與私有工程文件。

在建立整合分支前，需先決定其基線如何承接 R11/R13 的有效資產、哪些歷史工程僅作參考，以及現有 R13 交付的驗收結果。不得因歷史投入成本而倒推採用。

## 8. GitHub Pages 與公開文件

R13 Preview 交付與目前 `gh-pages` 審查網站是兩件不同的事。R13 Preview 的驗收／發布義務仍依其固定交付紀錄處理；本節只盤點 `gh-pages` 上的 WHW 架構審查網站。

2026-12-13 GitHub 讀回結果：

- `gh-pages` 分支存在；本輪網站驗收起始 HEAD 為 `cc942217c6ab026f41ddb96241841b7969f9f1a5`，提交時間為 2026-12-13 04:32:07 UTC。
- 分支根目錄有 `.nojekyll`；未找到 `CNAME`，亦未找到 Repository 內的 `.github/workflows/pages.yml`。
- 五份核心 Markdown 文件與 Library 正式原件逐份比對，內容在忽略尾端換行差異後一致；12 個模型 SVG 與 `models.dot` 亦與 Library 一致。
- 這證明 Repository 中存在完整的靜態網站輸出與對應文件資產，不證明 GitHub Pages 已設定或已成功部署。
- 本次未能讀回 Repository Settings → Pages 的 publishing source、deployment status、HTTPS 設定及實際 live URL；因此 Pages 狀態列為 **UNVERIFIED**，不沿用「已發布」或「尚未發布」的舊結論。
- 若設定為一般 GitHub.com Project Site，預期網址格式為 `https://<owner>.github.io/<repository>/`；本 Repository 的候選網址為 `https://s10459020.github.io/webhost_workbench_develop/`，但尚未確認可訪問。GitHub Pages 可使用分支／資料夾或 Actions 作為 publishing source，需以 Repository Pages 設定及部署紀錄為準（[GitHub Pages publishing source 說明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)）。

因此，本次不修改 Pages 設定、部署來源、Repository visibility、權限或 DNS，也不宣稱網站已公開部署。分支原件公開可瀏覽，與 Pages live deployment 是不同狀態。

若後續確認 Pages 已啟用或決定啟用，仍須遵守：

- 只發布明確核准的公開文件與安全靜態成品。
- 不把 Library `/WHW/` 全量複製到公開網站。
- 不公開 REQUEST 中的內部工作資訊、未審查研究、環境資料或私人證據。
- 不修改既有 Pages、部署來源、Repository visibility 或權限，除非另有明確授權。
- Pages 內容是衍生展示，不得反向取代 Library 或固定 Git 原件。

## 9. 本次整理的效力

本文件更新 2026-12-13 可驗證的 Repository 分支與審查網站靜態輸出現況，並明確將 Pages live deployment 標示為 UNVERIFIED；不變更 R13 RC4、R14、G03、3A／5TG、Task／Check、依賴、固定 REQUEST、正式實作暫停、Repository 權限或發布授權。

若後續人工大審查核可架構並授權實作，再依實際決策建立產品整合分支及公開文件輸出；在此之前保留既有分支，不重置、不合併、不重派。