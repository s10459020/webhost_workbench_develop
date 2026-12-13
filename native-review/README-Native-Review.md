# WHW｜Native 單一部署模式人工審查說明

**日期：** 2026-12-13  
**性質：** 人工審查入口與範圍裁剪說明；不是正式產品規格或版本核可。

## 1. 本次審查要確認的方向

本次提供五份 Native-only 文件副本，供使用者從單一部署前提出發審查 WHW：

- WHW 必須部署在已具備 Web 能力的既有 Hosting 環境。
- 該環境必須能透過 HTTP／HTTPS 提供網頁，並能執行 WHW 所需的後端程式。
- WHW 提供工作台及後端應用能力，不負責建立、安裝、管理或代替 Web Server、Runtime。
- WHW 只有一個 Native 同源部署入口；不提供本機離線伺服器、獨立執行環境或另一個中央 WHW 服務。
- 瀏覽器本地草稿保存只為重新載入及短暫網路中斷後接續，不構成離線工作模式。
- 外部 FTP、資料庫及專業服務仍可按實際需求由 Native 後端透過具名適配器存取；外部資源整合不是另一種 WHW 部署模式。

## 2. 為什麼這是審查副本，而非直接覆寫正式規格

這次 Native-only 方向與既有正式權威存在明確差異：

- R13 RC4 A02 曾核可「一個產品、兩種部署配置」，其中包含 Native 與選配本地工作配置。
- R14 planning.md 曾保留遠期 V05 的獨立／跨端使用方向，並有 P03 相關規劃描述。
- 正式 SRS 原 FR10、相關 P03/V05、既有 Task／Check／依賴及固定交付仍在原權威文件中。

使用者已指示先以 Native-only 方向整理文件供人工審查；因此本輪建立裁剪副本，不默默改寫或刪除上述正式權威與既有義務。Native-only 是否正式取代原兩配置產品方向，以及 FR10／P03／V05 是否取消、重定義或保留為非產品核心，須在人工審查中明確裁決後，才同步修改正式權威文件。

## 3. 本副本包含的文件

1. [requirements.md](requirements.md) — Native 產品需求與 Hosting 前提。
2. [system-architecture.md](system-architecture.md) — 單一 Native 部署、元件責任、信任及外部服務邊界。
3. [detailed-design.md](detailed-design.md) — Native 端點資料、介面、工作狀態及本地草稿接續。
4. [frontend-design.md](frontend-design.md) — 單一 Native 工作台、同源 API 與前端狀態。
5. [verification.md](verification.md) — Native 部署及產品驗證判準。

## 4. 審查時請特別確認

- 「既有 Hosting」最低必要能力是否描述正確：Web Server、後端 Runtime、可用權限、私有資料保存。
- WHW 不負責提供／管理 Web Server 或 Runtime，是否符合產品責任邊界。
- 是否確定不提供離線工作模式；本地草稿保存只作接續。
- 外部 FTP、資料庫及其他服務是否仍作為 Native 後端可選擇的具名資源／服務適配對象。
- 單一 Native 部署是否足以涵蓋預期使用情境；是否有任何必需情境被本次裁剪錯誤排除。
- 原 FR10／P03／V05 的正式義務應如何處理；本副本尚未代替使用者作成取消決定。

## 5. 明確未做的事

本輪不修改正式 SRS／SAD／SDD／SDD-FE／V&V，不修改 `goals.md`、`research.md`、`tasks.md`、`planning.md`、`record.md`、`config.md`，不修改 R13 RC4、R14、Task／Check、依賴、固定 REQUEST、產品實作授權或 GitHub 產品分支。也不重新設計資料模型、API、技術選型或產品功能；只為 Native-only 人工審查收斂範圍與移除多模式敘述。


## 6. 附件與原件位置

本資料夾包含五份 Native 審查文件、M01–M12 視覺模型、Native 版 M03 SVG，以及完整模型來源 `models-native-review.dot`。未複製的 schema、程式、CSV、實驗證據及歷史研究原件仍留在正式 `/WHW/` 權威位置；為避免把與本次審查無關的工程附件混入閱讀包，文件中這些引用以文字檔名保留，不在本副本提供連結。