// Slither（Terminal Games）克隆 Demo Config：產線 99（發想／克隆）、系列 A
// ⚠️ 克隆示意：pay_table、線表、FG 局數與保底、模式價格、Mystery 占比、Max or Zero 3.87% 取自原廠說明；
//    其餘（蘋果倍數與權重、FG 週期、符號權重）為 demo 假值，RTP 只粗調。
// 只有自然機率（Card System 未實作）：base 放全部內容，tiers 只有一層 base。
//   symbol_codes：0～9 一般符號；C1 Bonus、WW（蛇身，每格都是 Wild）、C2 蘋果
//   pay_table：賠率（× bet），欄位＝3／4／5 連；wild_pay：5 格全為 WW 的賠率；paylines：19 條線（各輪 Row，0＝最上列）
//   apple_count_weights：該次旋轉出現 0、1、2…顆蘋果的權重；apple_value_weights 對應 apple_values
//   fg_profiles：first_min 首局最少蘋果數、every_min 每局最少蘋果數
//   bet_modes：id 依 GameRule規範 §2.3（0 NB、1 EB、2 EB2、3 BF），多出的 Extra Bet 接 5 起；fg_chance＝FG 觸發機率倍數
//   bg.apple_count_weights：2026-12-30 為 Demo 展示調高（[88, 9.5, 2, 0.4, 0.1] → [58, 31, 8.5, 2, 0.5]），5 轉內看得到蛇吃蘋果；不是競品原始數值，RTP 不管
//   max_or_zero.apple_count_weights：由 3.87% 吃滿 25 格反推
window.SLITHER_CONFIG_99A = {
  "config_name": "99A",
  "product_line": "99",
  "series": "A",
  "game_id": "SL-CLONE",
  "default_tier": "base",
  "base": {
    "game_id": "SL-CLONE",
    "display_name": "Slither",
    "game_name_zh": "貪吃蛇",
    "game_type": "Video Slot - 19 Lines / Snake Wild / Growing Multiplier / Free Spins",
    "excel_version": "0.1.0.0",
    "config_code": "99A",
    "rtp_label": "99A",
    "profile": "Natural",
    "reel_num": 5,
    "window_size": 5,
    "base_bet": 1,
    "symbol_codes": [
      "M1",
      "M2",
      "M3",
      "M4",
      "M5",
      "A",
      "K",
      "Q",
      "J",
      "TE",
      "C1",
      "WW",
      "C2"
    ],
    "normal_count": 10,
    "fs_index": 10,
    "wild_index": 11,
    "apple_index": 12,
    "pay_table": [[ 1, 2.5, 8 ], [ 0.75, 1.5, 4.5 ], [ 0.5, 1, 3 ], [ 0.5, 0.75, 1.5 ], [ 0.3, 0.5, 1 ], [ 0.1, 0.3, 0.5 ], [ 0.1, 0.3, 0.5 ], [ 0.1, 0.3, 0.5 ], [ 0.1, 0.3, 0.5 ], [ 0.1, 0.3, 0.5 ]],
    "wild_pay": 32,
    "paylines": [[ 0, 0, 0, 0, 0 ], [ 1, 1, 1, 1, 1 ], [ 2, 2, 2, 2, 2 ], [ 3, 3, 3, 3, 3 ], [ 4, 4, 4, 4, 4 ], [ 0, 1, 0, 1, 0 ], [ 1, 2, 1, 2, 1 ], [ 2, 3, 2, 3, 2 ], [ 3, 4, 3, 4, 3 ], [ 1, 0, 1, 0, 1 ], [ 2, 1, 2, 1, 2 ], [ 3, 2, 3, 2, 3 ], [ 4, 3, 4, 3, 4 ], [ 0, 1, 2, 1, 0 ], [ 1, 2, 3, 2, 1 ], [ 2, 3, 4, 3, 2 ], [ 4, 3, 2, 3, 4 ], [ 3, 2, 1, 2, 3 ], [ 2, 1, 0, 1, 2 ]],
    "apple_values": [2, 3, 5, 10, 25, 50, 100],
    "symbol_weights": [6, 7, 8, 9, 10, 12, 12, 12, 12, 12],
    "fg_odds": {
      "bonus": 500,
      "super": 2200,
      "epic": 40000
    },
    "bg": {
      "apple_count_weights": [58, 31, 8.5, 2, 0.5],
      "apple_value_weights": [60, 27, 10, 2.6, 0.35, 0.04, 0.01],
      "c1_tease_weights": [70, 25, 5]
    },
    "fg_spins": 8,
    "fg_spins_guard": 200,
    "fg_profiles": {
      "bonus": {
        "first_min": 0,
        "every_min": 0,
        "apple_count_weights": [76, 18.5, 4.3, 1, 0.2],
        "apple_value_weights": [56, 28, 12, 3.5, 0.45, 0.04, 0.01],
        "c1_count_weights": [90, 9, 1]
      },
      "super": {
        "first_min": 3,
        "every_min": 0,
        "apple_count_weights": [92, 6.6, 1.1, 0.3, 0],
        "apple_value_weights": [60, 27, 10, 2.6, 0.35, 0.04, 0.01],
        "c1_count_weights": [90, 9, 1]
      },
      "epic": {
        "first_min": 1,
        "every_min": 1,
        "apple_count_weights": [0, 86, 11, 2.6, 0.4],
        "apple_value_weights": [45, 28, 16, 8, 2.4, 0.5, 0.1],
        "c1_count_weights": [90, 9, 1]
      }
    },
    "bet_modes": [
      {
        "key": "normal",
        "id": 0,
        "cost": 1,
        "kind": "NB",
        "label": "Normal Bet",
        "origin": "Base Spin"
      },
      {
        "key": "eb1",
        "id": 1,
        "cost": 3,
        "kind": "EB",
        "label": "Extra Bet",
        "origin": "Ante",
        "fg_chance": 4.5
      },
      {
        "key": "eb2",
        "id": 2,
        "cost": 15,
        "kind": "EB",
        "label": "Extra Bet 2",
        "origin": "Super Ante",
        "fg_chance": 22.5
      },
      {
        "key": "eb3",
        "id": 5,
        "cost": 500,
        "kind": "EB",
        "label": "Extra Bet 3",
        "origin": "Mystery",
        "mystery": {
          "none": 0.4,
          "bonus": 0.25,
          "super": 0.25,
          "epic": 0.1
        }
      },
      {
        "key": "eb4",
        "id": 6,
        "cost": 1000,
        "kind": "EB",
        "label": "Extra Bet 4",
        "origin": "Override",
        "override": {
          "min_apples": 5,
          "apple_count_weights": [0, 0, 0, 0, 0, 60, 25, 10, 5],
          "apple_value_weights": [4, 7, 14, 26, 28, 14, 7]
        }
      },
      {
        "key": "eb5",
        "id": 7,
        "cost": 2000,
        "kind": "EB",
        "label": "Extra Bet 5",
        "origin": "Max or Zero",
        "max_or_zero": {
          "apple_count_weights": [22954, 32359, 24655, 13868, 6164]
        }
      },
      {
        "key": "buy",
        "id": 3,
        "cost": 300,
        "kind": "BF",
        "label": "Buy Feature",
        "origin": "Super"
      }
    ],
    "fg_names": {
      "bonus": "BONUS",
      "super": "SUPER",
      "epic": "EPIC"
    },
    "max_win": 50000,
    "official_rtp": 96.7,
    "bet_options": [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 30, 40, 60, 100, 200, 300, 600, 1000, 1500, 2000, 3000, 5000],
    "initial_balance": 100000
  },
  "tiers": {
    "base": {
      "source": "克隆示意值，無 Source XLSX",
      "jackpot": {"enabled":true,"source":"示意用：參數全部直接沿用 H032 亡靈派對 config（JP0100 第 28 組）；Demo 彩金只是示意，非正式工作簿","names":["GRAND","MAJOR","MINOR","MINI"],"unlock_bet":2,"bet_key":[1,2,75,300],"seed":[1000.0,200.0],"fixed_x":{"1":[50.0,10.0],"2":[50.0,10.0],"75":[75.0,15.0],"300":[300.0,60.0]},"series":{"A":{"inc":[0.0035,0.005],"rtp":{"1":[0.0035,0.005,0.008,0.012],"2":[0.0035,0.005,0.008,0.012],"75":[0.0035,0.005,0.016,0.024],"300":[0.0035,0.005,0.02,0.02]}},"B":{"inc":[0.0035,0.005],"rtp":{"1":[0.01,0.01,0.008,0.012],"2":[0.01,0.01,0.008,0.012],"75":[0.01,0.01,0.008,0.012],"300":[0.01,0.01,0.01,0.01]}},"C":{"inc":[0.0,0.0],"rtp":{"1":[0.0,0.0,0.008,0.012],"2":[0.0,0.0,0.008,0.012],"75":[0.0,0.0,0.016,0.024],"300":[0.0,0.0,0.02,0.02]}}},"threshold":10000000000.0,"scr":{"NB_Newbie":3392220000.0,"NB":3376520000.0,"EB":3850930000.0,"BF":36989800000.0,"SF":36985000000.0},"pick_lots":{"A":{"2":[[0,0,3,2],[0,0,3,1],[0,0,3,2],[0,0,3,2]],"3":[[0,0,2,3],[0,0,1,3],[0,0,2,3],[0,0,2,3]]},"B":{"0":[[3,2,2,2],[3,2,2,1],[3,2,1,2],[3,1,2,2]],"1":[[2,3,2,2],[2,3,2,1],[2,3,1,2],[1,3,2,2]],"2":[[2,2,3,2],[2,2,3,1],[2,1,3,2],[1,2,3,2]],"3":[[2,2,2,3],[2,2,1,3],[2,1,2,3],[1,2,2,3]]}}}
    }
  }
};
