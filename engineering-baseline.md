# WHW｜軟體工程文件入口與資訊權威

文件規範化版 7 · 2026-12-13。依 SoftwareEngineering SE-I01–10 及使用者指定的文件審查方式整理。此為工程導航，不重複定義產品規格或完成狀態。當前為架構工程／文件人工大審查準備；文件重構不代表設計核可、產品驗收或實作授權。正式實作及 C02 暫停。R13 RC4 產品方向、R14 3A/5TG、4 Task/11 Check、3 依賴及全部義務保持，當前新產品成果認列 0%。Repository 與審查網站狀態依 2026-12-13 GitHub 讀回更新；Pages 實際部署仍未確認。

## 1. 現行工程原件

| 工程層                | 原件                                                                                                | 工程資訊責任                                                           | 當前狀態                                            |
|-----------------------|-----------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|-----------------------------------------------------|
| I01/02 產品情境及需求 | [requirements.md](requirements.md)（SRS）                                                           | 產品目的、範圍、行為、品質、使用情境與接受來源                         | 原 R1 需求整合；具體需求排序/容量仍未知             |
| I03/04 架構與決策     | [system-architecture.md](system-architecture.md)（SAD）                                             | 邏輯責任、部署視圖、信任邊界、選型候選及風險                           | 待人工審查；具體選型未核定                          |
| I05 詳細設計          | [detailed-design.md](detailed-design.md)（SDD）；[frontend-design.md](frontend-design.md)（SDD-FE） | 領域/資料/端點狀態、IC/OP、前端畫面/互動/狀態/可及性、持久化與安全契約 | 語意候選；框架/路由未定，DC07 記錄級保存語意已收斂、IndexedDB 為候選，瀏覽器驗證未完成 |
| I07 驗證              | [verification.md](verification.md)（V&V）                                                           | 原驗收責任、FR/CK 追溯、驗證場景/獨立判準、證據適用性                  | 驗證設計；正式產品未驗收                            |
| I06 實作              | GitHub `s10459020/webhost_workbench_develop`，固定原件及 `r13-adopt/delivery.md`                    | 原始碼、依賴、建置及配置                                               | 歷史工程可選研究證據，正式實作未授權                |
| I08/09 部署/維護      | SAD §5–6、V&V CK29/33/09                                                                            | 目前設計及驗收責任；實際部署/維護文件在真實工程形成                    | 不虛構安裝指令、運行、發布或退役事實                |
| I10 工程知識          | 本入口、上述原件、研究及固定交付                                                                    | 權威定位與資訊傳遞                                                     | 本輪整合                                            |

Context 置於 SRS §1，決策與風險置於 SAD，不為 I01–10 一對一增加空文件或重複 ADR。審查直接閱讀 SRS、SAD、SDD、V&V 原件；可批註或指定文件/章節/ID 修改，不要求逐輪問答或個別核可。意見回到相應文件及真正受影響下游；整體人工大審查通過且明確實作授權才開始產品工程。對話不是權威規格。

## 2. 權威與資訊承接

`goals.md` G03 → SRS → SAD → SDD → 待授權的正式實作；V&V 由需求、設計及原驗收義務供應，驗證實際固定產品。`r13-adopt/architecture.md` R13 RC4 A/B/C 為原核可產品方向，SAD/SDD 的深化為待審候選；`research.md`、`tasks.md` 為現行正式成果及 Check 註冊，`planning.md` 為工程規劃及授權邊界，`record.md` 為實際成果與裁決。文件重構不修改這些產品權威，不可用設計候選取代已核可標準。原有 ID FR01–12、AC01–08、DM01–11、DC01–07、IC01–10 及 DEM/OP/AD/TS/RL/EV/CS 保留。候選決策由 SAD 單一維護，詳細契約在 SDD，驗證計畫與證據索引在 V&V；後續修改保留追溯，不在導航重述設計。

## 3. 歷史與證據

- [research-architecture-r3-r12.md](research-architecture-r3-r12.md)：原 `system-architecture.md` v9 全文、逐位元組保留；§1–16 原定位仍可在此查閱，僅研究/歷史來源。其較早 C02 可執行敘述不適用。
- [research-engineering-intake.md](research-engineering-intake.md)：原 `engineering-baseline.md` v10 全文，歷史 I01–10 接入與 R3–12 研究索引；非現行權威。
- 各輪 probe/evidence、R13 原採用文件、固定 Git 原件、歷史驗收皆原位保留；V&V §5 列代表證據與限制。

## 4. 審查及待決事項

本次重構是文件責任分離、有效語意整合、歷史原件保存，不增加新功能或 Task，不核定候選選型，不重跑產品。實際首版 Hosting、PHP 版本、前端框架、wire/schema、認證/持久化具體方案、容量與效能、正常瀏覽器及真實產品驗收仍未充分。SAD/SDD/V&V 對應章節揭露；請直接於工程原件提出修改，整體審查未核可前維持正式實作暫停。固定 C02 `9959940ad9c06b46b4073e112b0f663295c0b5de` 不重派，歷史義務保留。

## 5. 前後端整合架構審查（歷史版本）

[architecture-review-v1.md](architecture-review-v1.md) 記錄 2026-12-12 實作前架構整合審查。結論：主體架構一致，但有 4 項 P0 跨層缺口及 4 項 P1 收斂事項；實作準備度 NOT READY FOR IMPLEMENTATION。審查不取代人工大審查，不變更 G03、R13 RC4、R14、Task/Check、依賴、成果認列或 C02 暫停。v1 初審當時前端靜態驗證為 85/85；其後由 v2 收斂並重新驗證 117/117。瀏覽器及產品測試仍 NOT_RUN/BLOCKED。

## 6. 文件規範化版 3 的標準參考與原件

以公開標準範圍進行必要裁剪，不聲稱認證或逐條合規。ISO/IEC/IEEE [15289:2019](https://www.iso.org/standard/74909.html)（資訊項目）、[29148:2018](https://www.iso.org/standard/72089.html)（需求）、[42010:2022](https://www.iso.org/standard/74393.html)（架構視點/模型）、IEEE [1016-2009](https://standards.ieee.org/ieee/1016/4502/)（已 inactive-reserved，僅歷史設計參考）、IEEE [1012-2024](https://standards.ieee.org/ieee/1012/7324/) 與 ISO/IEC/IEEE [29119-3:2021](https://www.iso.org/standard/79429.html)（V&V、測試文件）；[JSON Schema 2020-12](https://json-schema.org/draft/2020-12/) 與 [OpenAPI 3.1](https://spec.openapis.org/oas/) 為契約文法。圖形採 Graphviz DOT、明示模型種類及符號，借鑑 UML 狀態/活動/領域概念，不聲稱符合 OMG UML 2.5.1 metamodel 或 XMI。完整付費標準條文未取得，僅公開範圍對照。

模型來源 [models.dot](models.dot) 為十二個命名 digraph，對應 M01–M12；12 個 SVG 是可重建呈現，不單獨裁決設計。2026-12-13 已逐一比對 Library 與 `gh-pages` 的 12 個 SVG，內容一致；`models.dot` 亦一致。機器規格及決策表由 SDD §5/7 維護；驗證案例與檢查原件由 V&V §4/7 維護。具體候選及未決不升級為產品核可。若模型與文字有實質差異，先定位原核可權威與待審設計，不讓圖或 schema 默默取代；同步受影響模型與原件，重跑必要靜態檢查。未新增 Task、Check、正式實作或發布授權。

規範化版 3：SDD §7.2–7.3 承接 10 個 IC 的可解析映射、IC01–06 代表 HTTP 候選、跨物件關聯約束；V&V §7.1 承接靜態反例。候選 route、四態命名、a=n 且未決的總結、具體領域操作、認證、儲存及可信發布方式仍待審定；不因靜態驗證核可。

規範化版 4：SDD §9.1–9.3 為 DC06 私有檔案實作剖面、目標階段、鎖/原子提交/核對及安全、前端消費候選；V&V §7.2 與 persistence-probe.py / persistence-evidence.json 保存 PHP CLI 隔離實證。SAD §6 選型仍有條件，未核定正式儲存、認證或 HTTP。審查以文件原件為準，R14/全部 Check/C02 暫停不變。

規範化版 5：新增 [frontend-design.md](frontend-design.md) 作為 SDD 前端子規格；M09–M12 與 `frontend-contracts.schema.json` 表達 AC01 元件、狀態及互動契約；`validate-frontend.py` / `frontend-validation.json` 保存規格靜態檢查。WCAG 2.2 AA 僅為可及性設計目標候選，未宣稱符合；FE-T01–12 納入既有 CK34/CK35 的設計級細化，不新增 Check。實際瀏覽器測試仍 NOT_RUN/BLOCKED；前端框架/路由未核定，DC07 記錄級保存語意已收斂，IndexedDB 僅為 V01 首選候選。

前端模型原始來源仍集中於 [models.dot](models.dot)，M09–M12 SVG 為可重建呈現；前端內部契約見 [frontend-contracts.schema.json](frontend-contracts.schema.json)，其狀態與跨物件最新性另由 `frontend-design.md` 規則及驗證程式檢查。

## 7. 前端互動與可及性參考

SDD-FE 以 [WCAG 2.2](https://www.w3.org/TR/WCAG22/) AA 作為設計目標候選，使用 [WAI-ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/) 作為必要複合元件的互動指引，並以 [WHATWG HTML Living Standard](https://html.spec.whatwg.org/multipage/interaction.html) 作為原生焦點/互動語意參考。此為設計參考與待測目標，不是已完成符合性聲明；實際適用準則及驗證結果由 SDD-FE §7、V&V §8 維護。

## 8. 前後端整合架構審查與 P1 收斂

[architecture-review-v2.md](architecture-review-v2.md) 記錄 P0-01～P0-04 設計契約收斂；[architecture-review-v3.md](architecture-review-v3.md) 記錄 P1-01～P1-04 跨層設計收斂及文件同步。P0/P1 設計問題均已在候選工程原件層收斂；靜態驗證以 `frontend-validation.json` 與 `spec-validation.json` 最新讀回為準。整體人工大審查仍待使用者進行；產品/瀏覽器/HTTP/IndexedDB/CSRF 驗證仍 NOT_RUN。正式實作與 C02 維持暫停；不變更 G03、R13 RC4、R14、Task/Check、依賴、成果認列或任何原驗收義務。

## 9. Repository、分支與發布權威

完整現況及分支用途見 [repository-governance.md](repository-governance.md)。核心定位：

- Library `/WHW/` 是正式專案規劃、產品方向、工程文件及正式裁決的權威；本文件是導航。
- GitHub `s10459020/webhost_workbench_develop` 保存程式碼、固定工程交付、測試及證據；`main` 仍是 SHV 時期快照，不是現行 WHW 架構或發布來源。
- `handoff/*` 只對應各自固定交付；`research/*` 保存研究資產；`gh-pages` 保存獨立審查網站靜態輸出，不是產品整合或發布分支。
- 2026-12-13 讀回 Repository 共 18 個分支、0 個 Pull Request；仍無正式產品整合分支或核定產品發布分支。
- `gh-pages` 本輪網站驗收的起始 HEAD 為 `cc942217c6ab026f41ddb96241841b7969f9f1a5`（2026-12-13 04:32:07 UTC）。五份核心文件與 Library 內容一致（僅有尾端換行差異），12 個 SVG 與 `models.dot` 亦與 Library 一致。
- `gh-pages` 有 `.nojekyll`，未找到 `CNAME` 或 Repository 內的 Pages workflow；但 GitHub Pages 可透過 Repository 設定指定分支來源，因此這些檔案狀態不足以判定 Pages 已啟用或未啟用。實際 Pages 設定、部署狀態及可訪問網址尚未確認。
- R13 RC4 產品方向有效，但目前仍在架構工程及人工大審查準備；正式產品實作與 C02 啟動暫停。

本節及 repository-governance.md 僅整理資訊權威與路由，不變更產品決策、Task／Check、固定交付、實作、Repository 權限、Pages 設定或發布授權。

## 10. 審查網站靜態同步與驗收邊界

- `gh-pages` 目前包含 `index.html`、`document.html`、`reading-guide.html`、`terminology.html`、`models.html`、`evidence.html` 與 `site.css`。
- 五份核心 Markdown 文件已逐份比對 Library 正式原件；忽略尾端換行差異後內容一致。Markdown 表格使用 GFM 表格語法，CSS 設有容器橫向捲動；文件圖片引用均指向已存在的 SVG。
- M01–M12 模型頁映射 12 個 SVG；12 個 SVG 均有 SVG 根節點、結尾標籤、viewBox 與文字內容，未發現 script 或外部資源引用；與 Library 對照內容一致。
- 文件頁使用 Marked 15.0.7 與 DOMPurify 3.2.6 的 jsDelivr CDN 載入 Markdown。若 CDN 無法載入，原件渲染仍可能失敗；目前沒有瀏覽器實機證據可判定 CDN 載入、表格排版、SVG 視覺、下載及窄螢幕行為均正常。
- 部分文件引用的研究原件、測試程式及機器契約未納入公開網站白名單，閱讀器會停用這些未公開參照；此不等於原件不存在，也不應擅自將全部 Library 資產公開。
- 本次只完成 Git 原件、檔案存在性、內容同步及靜態結構核對；瀏覽器實際渲染、Pages 部署與公開 URL 驗收仍未完成。

網站是經選擇的審查投影，不是 Library 權威、產品部署或產品驗收證據。