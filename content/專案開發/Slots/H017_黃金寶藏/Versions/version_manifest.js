window.H017_VERSION_MANIFEST = {
  "current": "2.0.0.0",
  "version_rule": {
    "format": "遊戲參數.卡片權重.SCR.其他文件",
    "retention": "只有第 1、2 碼不同的數學版本分開保留；第 1、2 碼相同時只保留第 3、4 碼最新版本。"
  },
  "versions": [
    {
      "version": "1.0.0.5",
      "math_key": "1.0",
      "date": "2026-02-24",
      "working": false,
      "configs": {},
      "changes": [
        "舊版模型 H017191（A／B 兩套 Overview 與 Multiplier Weight 的舊結構），只封存 Source（Versions/1.0.0.5/Source/01/H017191.xlsx），沒有轉 Config。"
      ]
    },
    {
      "version": "2.0.0.0",
      "math_key": "2.0",
      "date": "2026-05-07",
      "working": true,
      "configs": {
        "A": "config_01A.js"
      },
      "demo_tiers": {
        "A": [
          "92",
          "94"
        ]
      },
      "changes": [
        "線上版本（H017192、H017194）。2026-12-30 依 SVN 模型重建專案：Config、Simulator、game_rule，數值未改。"
      ]
    }
  ]
};
