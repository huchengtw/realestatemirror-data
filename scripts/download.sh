#!/usr/bin/env bash
# 下載內政部不動產買賣開放資料（*_lvr_land_a.csv）：近 4 個民國年的季資料＋本期資料。
# 用法：scripts/download.sh <輸出目錄>
# 季資料尚未發布或下載失敗時略過，不讓整個流程失敗。
set -euo pipefail
OUT="${1:?output dir}"
BASE="https://plvr.land.moi.gov.tw"
UA="realestatemirror-data (+https://github.com/huchengtw/realestatemirror-data)"
mkdir -p "$OUT"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

ROC_YEAR=$(( $(date -u +%Y) - 1911 ))
for y in $(seq $((ROC_YEAR - 3)) "$ROC_YEAR"); do
  for s in 1 2 3 4; do
    season="${y}S${s}"
    zip="$TMP/$season.zip"
    if curl -fsSL --retry 3 --retry-delay 5 -A "$UA" -o "$zip" \
      "$BASE/DownloadSeason?season=$season&type=zip&fileName=lvr_landcsv.zip" &&
      unzip -tq "$zip" >/dev/null 2>&1; then
      mkdir -p "$OUT/$season"
      unzip -qjoC "$zip" '*_lvr_land_a.csv' -d "$OUT/$season" || true
      echo "$season: $(ls "$OUT/$season" | wc -l) files"
    else
      echo "$season: skipped"
    fi
  done
done

mkdir -p "$OUT/current"
for c in a b c d e f g h i j k m n o p q t u v w x z; do
  curl -fsSL --retry 3 --retry-delay 5 -A "$UA" -o "$OUT/current/${c}_lvr_land_a.csv" \
    "$BASE/Download?fileName=${c}_lvr_land_a.csv" || rm -f "$OUT/current/${c}_lvr_land_a.csv"
done
echo "current: $(ls "$OUT/current" | wc -l) files"
[ "$(ls "$OUT/current" | wc -l)" -gt 0 ] || { echo "current period download failed" >&2; exit 1; }
