# realestatemirror-data

[Land Insight](https://github.com/huchengtw/realestatemirror) Chrome 擴充套件使用的實價登錄靜態資料。

GitHub Actions 每月 2、12、22 日下載內政部不動產買賣開放資料（近 4 個民國年的季資料＋本期資料），
保留最近 3 年含建物的成交，依鄉鎮市區切成 JSON，發布到 GitHub Pages：

- `https://huchengtw.github.io/realestatemirror-data/lvr/v1/index.json`：更新時間、資料期別、各縣市的鄉鎮市區
- `https://huchengtw.github.io/realestatemirror-data/lvr/v1/{縣市}/{鄉鎮市區}.json`：該區成交紀錄

`scripts/lvr-build.mjs` 由主程式 repo 的 `extension/scripts/lvr-build.ts` 打包產生（`pnpm lvr:bundle`），
與擴充套件共用門牌解析規則，請勿直接修改。

## 資料來源與授權

- 資料來源：[內政部不動產成交案件實際資訊資料供應系統](https://plvr.land.moi.gov.tw/DownloadOpenData)
- 資料授權：[政府資料開放授權條款－第 1 版](https://data.gov.tw/license)。本站資料經過篩選與格式轉換，
  實際資料以[內政部不動產交易實價查詢服務網](https://lvr.land.moi.gov.tw/)為準。
- `scripts/` 與工作流程設定以 CC0 釋出（見 LICENSE）。
