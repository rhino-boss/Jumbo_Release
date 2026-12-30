window.H047_VERSION_MANIFEST = {
  "current": "5.2.0.1",
  "version_rule": {
    "format": "遊戲參數.卡片權重.SCR.其他文件",
    "retention": "只有第 1、2 碼不同的數學版本分開保留；第 1、2 碼相同時只保留第 3、4 碼最新版本。"
  },
  "versions": [
    {
      "version": "5.2.0.1",
      "math_key": "5.2",
      "date": "2026-12-30",
      "working": true,
      "sources": {
        "92A": "Source/01/H047192A.xlsx",
        "94A": "Source/01/H047194A.xlsx",
        "92A_600": "Source/01/H047192A_600.xlsx",
        "92B": "Source/01/H047192B.xlsx",
        "94B": "Source/01/H047194B.xlsx",
        "92B_600": "Source/01/H047192B_600.xlsx",
        "120A_Demo": "Source/01/for demo/H0471120A.xlsx"
      },
      "configs": {
        "A": "config_01A.js",
        "B": "config_01B.js",
        "A_Demo": "config_01A_demo.js"
      },
      "demo_tiers": {
        "A": ["92A", "94A", "92A_600"],
        "B": ["92B", "94B", "92B_600"],
        "A_Demo": ["120A"]
      },
      "changes": [
        "線上版本（SVN 模型 5.2.0.1）。2026-12-30 依 SVN 模型重建專案：Config、Simulator、game_rule，數值未改；日期為重建日，模型原始日期不在本機。"
      ]
    }
  ]
};
