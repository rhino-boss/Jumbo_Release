// 三色寶石（發想）Demo Config：產線 99（發想）、系列 A（2026-12-01）
// 依 Demogame規範：遊戲名稱、盤面、輪帶、權重、Paytable 與 Feature 參數一律由此取得。發想不調 RTP，數值照來源 Demo「Slot Test」（jiahao-slot-v01）。
// 只有自然機率（Card System 未實作）：base 放全部內容，tiers 只有一層 base；使用時 base 疊上 tiers.base（source 不疊入）。
// 欄位說明：
//   reel_strips：第 1～3 輪輪帶（符號索引；三輪同一條，22 格）
//   stop_weights：第 1～3 輪各停點的停輪權重（1～10，同軸最大÷最小 ≤ 10，不改符號）；2026-12-07 調 Hit Rate 約 12%；2026-12-31 改 Hit Rate 約 75%（特色 5 轉內看得到，舊值見 修改紀錄.md 第 6 項）
//   symbol_codes：0～4 高分 M1～M5、5～7 低分 A／K／Q；icons＝Demo 用的 emoji
//   pay_table：每條線 3 連的賠率（× 押注）＝來源 Demo 的基礎分 base_points ÷ point_per_bet（250 分＝1 倍押注）
//   paylines：9 條線，每條是第 1～3 輪在第幾列（0＝上）
//   mult_reel：第 4 輪（倍數輪）。items＝輪帶（"RESPIN" 為重轉符號）；land_weights＝停在中線的權重（依中線那格的值）；
//     respin_subs＝重轉流程中 RESPIN 格依序換成的倍數
//   respin_colors：倍數輪的 RESPIN 每次停輪隨機帶一種顏色框（權重）：red＝彩金特色、blue＝延展特色、green＝復活特色（第 1～3 輪不再有寶石，2026-12-07 使用者）
//   respin：long_prob＝長流程機率（來源用洗牌袋每 10 次固定 3 次，Demo 改每次獨立抽以便 RNG 重現）；long／short＝重轉次數範圍；featured_prob＝每次重轉每格帶特色框的機率
//   expand：藍框延展特色，每次重轉每格有 prob 機率帶箭頭，方向依 dir 權重（up 朝上／down 朝下／both 雙向）；只看中線那格的箭頭：朝上收中線＋上格、朝下收中線＋下格、雙向 3 格全收（2026-12-08 使用者）
//   revive：綠框復活特色，lives＝額外一命（停到一般格要結算時不結算，再加 extra 範圍的重轉次數）；mult＝整場重轉每次收到的倍數都 ×mult
//   jackpot：OP Jackpot 第 28 組＋SCR，照 H032 亡靈派對 config_01A.js 的 jackpot 原樣（unlock_bet／bet_key／seed／fixed_x／series／scr／pick_lots…）：
//     GRAND／MAJOR＝共用 demogame_common.js 的起始彩池（01 菲律賓 500,000／100,000，設定面板可換組別；config 的 seed 不讀，Demo 不累積），押注未滿 unlock_bet（2）鎖住不可中；
//     MINOR／MINI＝fixed_x[bet_key] × 押注（一般押注 bet_key 1：50x／10x）。Demo 彩金只是示意，批次模擬不含彩金。
//     本作玩法參數：紅框彩金特色中，倍數輪每一格有 symbol_prob 機率帶一個彩金符號（依 weight 抽，鎖住的不抽；2026-12-08 由每格都帶改為機率）；停到哪格就收該彩金符號，同一彩金集滿 need 顆拉下
window.TRI_GEM_CONFIG_99A = {
  "config_name": "99A",
  "product_line": "99",
  "series": "A",
  "game_id": "",
  "description": "三色寶石（發想）Demo Config：產線 99、系列 A。只有自然機率（Card System 未實作），base 放全部內容、tiers 只有一層 base。",
  "default_tier": "base",
  "tier_rule": "不分押注層級：只有自然機率一層 base；只有一般押注。",
  "base": {
    "game_id": "",
    "display_name": "Tri-Color Gems",
    "game_name_zh": "三色寶石",
    "excel_version": "0.1.0.0",
    "config_code": "99A",
    "rtp_label": "Base",
    "game_type": "Video Slot - 9 Lines / Multiplier Reel / Respin",
    "reel_num": 3,
    "window_size": 3,
    "symbol_codes": ["M1", "M2", "M3", "M4", "M5", "A", "K", "Q"],
    "symbol_names_zh": ["石像", "鑽石", "皇冠", "古甕", "寶瓶", "藍晶", "藍寶", "橙晶"],
    "symbol_names_en": ["IDOL", "DIAMOND", "CROWN", "AMPHORA", "URN", "CRYSTAL", "SAPPHIRE", "TOPAZ"],
    "icons": ["🗿", "💎", "👑", "🏺", "⚱️", "💠", "🔷", "🔶"],
    "point_per_bet": 250,
    "base_points": [200, 100, 50, 40, 30, 20, 15, 10],
    "pay_table": [[0.8], [0.4], [0.2], [0.16], [0.12], [0.08], [0.06], [0.04]],
    "paylines": [
      [0, 0, 0], [1, 1, 1], [2, 2, 2],
      [0, 1, 2], [2, 1, 0],
      [0, 1, 0], [2, 1, 2],
      [1, 0, 1], [1, 2, 1]
    ],
    "reel_strips": [
      [7, 6, 5, 7, 4, 6, 7, 2, 5, 7, 6, 1, 3, 7, 5, 4, 6, 0, 7, 6, 5, 2],
      [7, 6, 5, 7, 4, 6, 7, 2, 5, 7, 6, 1, 3, 7, 5, 4, 6, 0, 7, 6, 5, 2],
      [7, 6, 5, 7, 4, 6, 7, 2, 5, 7, 6, 1, 3, 7, 5, 4, 6, 0, 7, 6, 5, 2]
    ],
    "stop_weights": [
      [10, 10, 1, 10, 10, 1, 10, 10, 1, 10, 1, 10, 1, 10, 1, 1, 10, 1, 10, 1, 10, 1],
      [1, 1, 10, 1, 1, 10, 1, 1, 10, 1, 1, 1, 10, 1, 1, 1, 1, 10, 1, 1, 1, 10],
      [10, 10, 1, 10, 10, 1, 10, 10, 1, 10, 1, 10, 1, 10, 1, 1, 10, 1, 10, 1, 10, 1]
    ],
    "mult_reel": {
      "items": ["1x", "100x", "2x", "RESPIN", "5x", "500x", "3x", "10x", "250x", "8x", "RESPIN", "1000x", "20x", "100x", "50x", "250x"],
      "land_weights": {
        "1x": 2, "2x": 2, "3x": 2, "4x": 2, "5x": 2, "8x": 2,
        "10x": 1, "20x": 1, "40x": 1, "50x": 1,
        "100x": 1, "250x": 1, "500x": 1, "1000x": 1,
        "RESPIN": 10
      },
      "respin_subs": ["4x", "40x"]
    },
    "respin_colors": { "red": 1, "blue": 1, "green": 1 },
    "expand": { "prob": 0.175, "dir": { "up": 1, "down": 1, "both": 1 } },
    "revive": { "lives": 1, "mult": 2, "extra": [1, 3] },
    "respin": {
      "long_prob": 0.25,
      "long": [6, 8],
      "short": [2, 5],
      "featured_prob": 0.35,
      "guard": 200
    },
    "jackpot": {
      "enabled": true,
      "source": "OP Jackpot 第 28 組＋SCR，照 H032_亡靈派對 config_01A.js 的 jackpot（2026-12-01 使用者：遊戲發想彩金沿用 H032）；GRAND／MAJOR 起始彩池由共用 demogame_common.js 固定（01 菲律賓 500,000／100,000），不讀 seed",
      "names": [
        "GRAND",
        "MAJOR",
        "MINOR",
        "MINI"
      ],
      "unlock_bet": 2,
      "bet_key": [
        1,
        2,
        75,
        300
      ],
      "seed": [
        1000.0,
        200.0
      ],
      "fixed_x": {
        "1": [
          50.0,
          10.0
        ],
        "2": [
          50.0,
          10.0
        ],
        "75": [
          75.0,
          15.0
        ],
        "300": [
          300.0,
          60.0
        ]
      },
      "series": {
        "A": {
          "inc": [
            0.0035,
            0.005
          ],
          "rtp": {
            "1": [
              0.0035,
              0.005,
              0.008,
              0.012
            ],
            "2": [
              0.0035,
              0.005,
              0.008,
              0.012
            ],
            "75": [
              0.0035,
              0.005,
              0.016,
              0.024
            ],
            "300": [
              0.0035,
              0.005,
              0.02,
              0.02
            ]
          }
        },
        "B": {
          "inc": [
            0.0035,
            0.005
          ],
          "rtp": {
            "1": [
              0.01,
              0.01,
              0.008,
              0.012
            ],
            "2": [
              0.01,
              0.01,
              0.008,
              0.012
            ],
            "75": [
              0.01,
              0.01,
              0.008,
              0.012
            ],
            "300": [
              0.01,
              0.01,
              0.01,
              0.01
            ]
          }
        },
        "C": {
          "inc": [
            0.0,
            0.0
          ],
          "rtp": {
            "1": [
              0.0,
              0.0,
              0.008,
              0.012
            ],
            "2": [
              0.0,
              0.0,
              0.008,
              0.012
            ],
            "75": [
              0.0,
              0.0,
              0.016,
              0.024
            ],
            "300": [
              0.0,
              0.0,
              0.02,
              0.02
            ]
          }
        }
      },
      "threshold": 10000000000.0,
      "scr": {
        "NB_Newbie": 3392220000.0,
        "NB": 3376520000.0,
        "EB": 3850930000.0,
        "BF": 36989800000.0,
        "SF": 36985000000.0
      },
      "pick_lots": {
        "A": {
          "2": [
            [
              0,
              0,
              3,
              2
            ],
            [
              0,
              0,
              3,
              1
            ],
            [
              0,
              0,
              3,
              2
            ],
            [
              0,
              0,
              3,
              2
            ]
          ],
          "3": [
            [
              0,
              0,
              2,
              3
            ],
            [
              0,
              0,
              1,
              3
            ],
            [
              0,
              0,
              2,
              3
            ],
            [
              0,
              0,
              2,
              3
            ]
          ]
        },
        "B": {
          "0": [
            [
              3,
              2,
              2,
              2
            ],
            [
              3,
              2,
              2,
              1
            ],
            [
              3,
              2,
              1,
              2
            ],
            [
              3,
              1,
              2,
              2
            ]
          ],
          "1": [
            [
              2,
              3,
              2,
              2
            ],
            [
              2,
              3,
              2,
              1
            ],
            [
              2,
              3,
              1,
              2
            ],
            [
              1,
              3,
              2,
              2
            ]
          ],
          "2": [
            [
              2,
              2,
              3,
              2
            ],
            [
              2,
              2,
              3,
              1
            ],
            [
              2,
              1,
              3,
              2
            ],
            [
              1,
              2,
              3,
              2
            ]
          ],
          "3": [
            [
              2,
              2,
              2,
              3
            ],
            [
              2,
              2,
              1,
              3
            ],
            [
              2,
              1,
              2,
              3
            ],
            [
              1,
              2,
              2,
              3
            ]
          ]
        }
      },
      "need": 3,
      "symbol_prob": 0.095,
      "order": [
        "GRAND",
        "MAJOR",
        "MINOR",
        "MINI"
      ],
      "weight": {
        "GRAND": 1,
        "MAJOR": 2,
        "MINOR": 3,
        "MINI": 4
      }
    },
    "bet_options": [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 30, 40, 60, 100, 200, 300, 600, 1000, 1500, 2000, 3000, 5000],
    "initial_balance": 100000
  },
  "tiers": {
    "base": {
      "source": "0.1.0.0 初版：規則與數值取自來源 Demo「Slot Test」（jiahao-slot-v01，2026-12-01）；賠率＝基礎分 ÷ 250；押注同 01 地區；彩金照 H032（OP Jackpot 第 28 組，起始彩池由共用模組固定）。未調 RTP。；12/07 調性：Hit Rate 約 12%（第 1～3 輪停輪權重）、純遊戲 RTP 約 96%（倍數輪停輪權重、重轉參數）；12/08 延展特色改箭頭（17.5%，朝上／朝下／雙向），RTP 不變；12/31 特色頻率：重轉約 1/2.6、Hit Rate 約 75%，不管 RTP",
      "game_id": "",
      "excel_version": "0.1.0.0"
    }
  }
};
