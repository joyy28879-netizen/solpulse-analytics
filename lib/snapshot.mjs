/**
 * Deterministic Solana Long-Tail Universe & Snapshot Fallback
 * Authentic Solana Mainnet-Beta SPL token mints across 5 sub-sectors:
 * DeFi, DePIN, LST, Memecoins, and Infra.
 *
 * Used to enrich CoinGecko market data with SPL mint mappings and as a
 * deterministic offline / rate-limit fallback when upstream APIs are unavailable.
 */

export const SECTORS = ["DeFi", "DePIN", "LST", "Memecoins", "Infra"];

export const SOLANA_UNIVERSE = [
  {
    id: "jupiter-exchange-solana",
    symbol: "JUP",
    name: "Jupiter",
    sector: "DeFi",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    decimals: 6,
    priceUsd: 0.94,
    change24h: 6.42,
    change7d: 14.85,
    marketCapUsd: 1_598_000_000,
    fdvUsd: 6_580_000_000,
    volume24hUsd: 218_400_000,
    poolLiquidityUsd: 68_500_000,
    circulatingSupply: 1_700_000_000,
    totalSupply: 7_000_000_000,
    trending: true,
    sparkline7d: [0.81, 0.83, 0.82, 0.86, 0.89, 0.91, 0.94],
    holdersBaseline: {
      top5Pct: 34.2,
      top10Pct: 48.6,
      top20Pct: 61.4,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [11.4, 7.8, 6.2, 4.9, 3.9, 3.4, 3.1, 2.9, 2.6, 2.4]
    }
  },
  {
    id: "raydium",
    symbol: "RAY",
    name: "Raydium",
    sector: "DeFi",
    mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
    decimals: 6,
    priceUsd: 4.82,
    change24h: 8.15,
    change7d: 19.2,
    marketCapUsd: 1_402_000_000,
    fdvUsd: 2_675_000_000,
    volume24hUsd: 289_600_000,
    poolLiquidityUsd: 92_400_000,
    circulatingSupply: 290_871_000,
    totalSupply: 554_999_000,
    trending: true,
    sparkline7d: [4.04, 4.18, 4.12, 4.35, 4.52, 4.61, 4.82],
    holdersBaseline: {
      top5Pct: 29.8,
      top10Pct: 41.2,
      top20Pct: 53.5,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [9.8, 6.9, 5.4, 4.1, 3.6, 2.8, 2.4, 2.2, 2.1, 1.9]
    }
  },
  {
    id: "jito-governance-token",
    symbol: "JTO",
    name: "Jito",
    sector: "DeFi",
    mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
    decimals: 9,
    priceUsd: 3.18,
    change24h: 4.12,
    change7d: 11.4,
    marketCapUsd: 941_000_000,
    fdvUsd: 3_180_000_000,
    volume24hUsd: 124_500_000,
    poolLiquidityUsd: 44_200_000,
    circulatingSupply: 295_912_000,
    totalSupply: 1_000_000_000,
    trending: false,
    sparkline7d: [2.85, 2.91, 2.88, 2.96, 3.04, 3.09, 3.18],
    holdersBaseline: {
      top5Pct: 38.6,
      top10Pct: 52.1,
      top20Pct: 64.9,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [13.2, 8.7, 6.5, 5.4, 4.8, 3.3, 2.9, 2.6, 2.4, 2.3]
    }
  },
  {
    id: "orca",
    symbol: "ORCA",
    name: "Orca",
    sector: "DeFi",
    mint: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",
    decimals: 6,
    priceUsd: 3.64,
    change24h: 3.25,
    change7d: 8.7,
    marketCapUsd: 194_000_000,
    fdvUsd: 364_000_000,
    volume24hUsd: 31_400_000,
    poolLiquidityUsd: 26_800_000,
    circulatingSupply: 53_296_000,
    totalSupply: 100_000_000,
    trending: false,
    sparkline7d: [3.35, 3.41, 3.39, 3.48, 3.51, 3.56, 3.64],
    holdersBaseline: {
      top5Pct: 26.4,
      top10Pct: 37.9,
      top20Pct: 49.2,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [8.4, 6.1, 4.9, 3.8, 3.2, 2.7, 2.4, 2.3, 2.1, 2.0]
    }
  },
  {
    id: "drift-protocol",
    symbol: "DRIFT",
    name: "Drift Protocol",
    sector: "DeFi",
    mint: "DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7",
    decimals: 6,
    priceUsd: 1.42,
    change24h: 11.8,
    change7d: 26.4,
    marketCapUsd: 382_000_000,
    fdvUsd: 1_420_000_000,
    volume24hUsd: 98_200_000,
    poolLiquidityUsd: 19_400_000,
    circulatingSupply: 269_014_000,
    totalSupply: 1_000_000_000,
    trending: true,
    sparkline7d: [1.12, 1.15, 1.19, 1.21, 1.27, 1.33, 1.42],
    holdersBaseline: {
      top5Pct: 44.5,
      top10Pct: 58.9,
      top20Pct: 71.2,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [15.4, 10.1, 7.6, 6.1, 5.3, 3.6, 3.1, 2.8, 2.5, 2.4]
    }
  },
  {
    id: "kamino",
    symbol: "KMNO",
    name: "Kamino",
    sector: "DeFi",
    mint: "KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS",
    decimals: 6,
    priceUsd: 0.148,
    change24h: 5.71,
    change7d: 16.5,
    marketCapUsd: 204_000_000,
    fdvUsd: 1_480_000_000,
    volume24hUsd: 42_100_000,
    poolLiquidityUsd: 16_200_000,
    circulatingSupply: 1_378_378_000,
    totalSupply: 10_000_000_000,
    trending: false,
    sparkline7d: [0.127, 0.129, 0.132, 0.134, 0.139, 0.142, 0.148],
    holdersBaseline: {
      top5Pct: 51.8,
      top10Pct: 66.4,
      top20Pct: 77.8,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [19.2, 11.4, 8.9, 6.8, 5.5, 3.8, 3.2, 2.8, 2.5, 2.3]
    }
  },
  {
    id: "helium",
    symbol: "HNT",
    name: "Helium",
    sector: "DePIN",
    mint: "hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux",
    decimals: 8,
    priceUsd: 6.45,
    change24h: 2.85,
    change7d: 7.9,
    marketCapUsd: 1_128_000_000,
    fdvUsd: 1_438_000_000,
    volume24hUsd: 48_900_000,
    poolLiquidityUsd: 29_500_000,
    circulatingSupply: 174_884_000,
    totalSupply: 223_000_000,
    trending: false,
    sparkline7d: [5.98, 6.06, 6.12, 6.09, 6.24, 6.31, 6.45],
    holdersBaseline: {
      top5Pct: 22.1,
      top10Pct: 33.4,
      top20Pct: 44.6,
      mintAuthorityActive: true,
      freezeAuthorityActive: false,
      topHolders: [7.4, 5.1, 3.9, 3.1, 2.6, 2.5, 2.4, 2.2, 2.1, 2.1]
    }
  },
  {
    id: "render-token",
    symbol: "RENDER",
    name: "Render",
    sector: "DePIN",
    mint: "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof",
    decimals: 8,
    priceUsd: 7.82,
    change24h: 4.94,
    change7d: 13.1,
    marketCapUsd: 4_048_000_000,
    fdvUsd: 4_168_000_000,
    volume24hUsd: 312_000_000,
    poolLiquidityUsd: 54_800_000,
    circulatingSupply: 517_647_000,
    totalSupply: 532_992_000,
    trending: false,
    sparkline7d: [6.91, 7.05, 7.12, 7.28, 7.45, 7.61, 7.82],
    holdersBaseline: {
      top5Pct: 27.5,
      top10Pct: 38.8,
      top20Pct: 50.1,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [8.9, 6.4, 5.1, 3.9, 3.2, 2.8, 2.4, 2.2, 2.0, 1.9]
    }
  },
  {
    id: "io",
    symbol: "IO",
    name: "io.net",
    sector: "DePIN",
    mint: "BZLbGTNCSFfoth2GYDtwr7e4imWzpR5jqcUuGEwr646K",
    decimals: 8,
    priceUsd: 2.34,
    change24h: -2.4,
    change7d: 4.2,
    marketCapUsd: 298_000_000,
    fdvUsd: 1_872_000_000,
    volume24hUsd: 64_500_000,
    poolLiquidityUsd: 11_800_000,
    circulatingSupply: 127_350_000,
    totalSupply: 800_000_000,
    trending: false,
    sparkline7d: [2.25, 2.31, 2.44, 2.49, 2.41, 2.39, 2.34],
    holdersBaseline: {
      top5Pct: 56.2,
      top10Pct: 71.5,
      top20Pct: 82.1,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [21.6, 12.9, 9.2, 7.1, 5.4, 4.1, 3.4, 2.9, 2.6, 2.3]
    }
  },
  {
    id: "nosana",
    symbol: "NOS",
    name: "Nosana",
    sector: "DePIN",
    mint: "nosXBVoaCTtYdLvKY6Csb4AC8JCdQKKAaWYtx2ZMoo7",
    decimals: 6,
    priceUsd: 3.12,
    change24h: 9.45,
    change7d: 21.8,
    marketCapUsd: 260_000_000,
    fdvUsd: 312_000_000,
    volume24hUsd: 28_400_000,
    poolLiquidityUsd: 9_600_000,
    circulatingSupply: 83_333_000,
    totalSupply: 100_000_000,
    trending: false,
    sparkline7d: [2.56, 2.62, 2.71, 2.79, 2.88, 2.96, 3.12],
    holdersBaseline: {
      top5Pct: 33.4,
      top10Pct: 45.7,
      top20Pct: 57.9,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [10.6, 7.8, 6.1, 4.8, 4.1, 3.1, 2.7, 2.4, 2.1, 2.0]
    }
  },
  {
    id: "jito-staked-sol",
    symbol: "JitoSOL",
    name: "Jito Staked SOL",
    sector: "LST",
    mint: "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",
    decimals: 9,
    priceUsd: 216.4,
    change24h: 2.15,
    change7d: 6.4,
    marketCapUsd: 3_140_000_000,
    fdvUsd: 3_140_000_000,
    volume24hUsd: 86_200_000,
    poolLiquidityUsd: 342_000_000,
    circulatingSupply: 14_510_166,
    totalSupply: 14_510_166,
    trending: false,
    sparkline7d: [203.4, 205.8, 207.1, 209.6, 211.2, 213.8, 216.4],
    holdersBaseline: {
      top5Pct: 19.4,
      top10Pct: 28.9,
      top20Pct: 39.2,
      mintAuthorityActive: true,
      freezeAuthorityActive: false,
      topHolders: [6.2, 4.6, 3.4, 2.8, 2.4, 2.2, 2.0, 1.9, 1.8, 1.6]
    }
  },
  {
    id: "msol",
    symbol: "mSOL",
    name: "Marinade Staked SOL",
    sector: "LST",
    mint: "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So",
    decimals: 9,
    priceUsd: 229.8,
    change24h: 2.08,
    change7d: 6.1,
    marketCapUsd: 1_240_000_000,
    fdvUsd: 1_240_000_000,
    volume24hUsd: 38_700_000,
    poolLiquidityUsd: 178_000_000,
    circulatingSupply: 5_395_996,
    totalSupply: 5_395_996,
    trending: false,
    sparkline7d: [216.5, 219.0, 220.4, 222.8, 224.6, 227.1, 229.8],
    holdersBaseline: {
      top5Pct: 21.8,
      top10Pct: 31.6,
      top20Pct: 43.1,
      mintAuthorityActive: true,
      freezeAuthorityActive: false,
      topHolders: [7.1, 5.0, 3.8, 3.1, 2.8, 2.3, 2.1, 1.9, 1.8, 1.7]
    }
  },
  {
    id: "blazestake-staked-sol",
    symbol: "bSOL",
    name: "BlazeStake Staked SOL",
    sector: "LST",
    mint: "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1",
    decimals: 9,
    priceUsd: 212.1,
    change24h: 2.11,
    change7d: 6.2,
    marketCapUsd: 286_000_000,
    fdvUsd: 286_000_000,
    volume24hUsd: 12_900_000,
    poolLiquidityUsd: 49_600_000,
    circulatingSupply: 1_348_420,
    totalSupply: 1_348_420,
    trending: false,
    sparkline7d: [199.7, 201.9, 203.2, 205.5, 207.0, 209.4, 212.1],
    holdersBaseline: {
      top5Pct: 24.7,
      top10Pct: 35.8,
      top20Pct: 47.4,
      mintAuthorityActive: true,
      freezeAuthorityActive: false,
      topHolders: [8.1, 5.6, 4.3, 3.6, 3.1, 2.6, 2.4, 2.2, 2.0, 1.9]
    }
  },
  {
    id: "bonk",
    symbol: "BONK",
    name: "Bonk",
    sector: "Memecoins",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    decimals: 5,
    priceUsd: 0.0000314,
    change24h: 12.6,
    change7d: 28.4,
    marketCapUsd: 2_380_000_000,
    fdvUsd: 2_785_000_000,
    volume24hUsd: 642_000_000,
    poolLiquidityUsd: 84_500_000,
    circulatingSupply: 75_796_178_000_000,
    totalSupply: 88_694_267_000_000,
    trending: true,
    sparkline7d: [0.0000245, 0.0000252, 0.0000264, 0.0000271, 0.0000285, 0.0000297, 0.0000314],
    holdersBaseline: {
      top5Pct: 20.9,
      top10Pct: 31.2,
      top20Pct: 42.6,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [6.8, 4.9, 3.7, 3.0, 2.5, 2.4, 2.2, 2.0, 1.9, 1.8]
    }
  },
  {
    id: "dogwifcoin",
    symbol: "WIF",
    name: "dogwifhat",
    sector: "Memecoins",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    decimals: 6,
    priceUsd: 2.18,
    change24h: 7.35,
    change7d: 18.9,
    marketCapUsd: 2_177_000_000,
    fdvUsd: 2_177_000_000,
    volume24hUsd: 598_000_000,
    poolLiquidityUsd: 61_200_000,
    circulatingSupply: 998_623_000,
    totalSupply: 998_623_000,
    trending: true,
    sparkline7d: [1.83, 1.88, 1.92, 1.95, 2.04, 2.11, 2.18],
    holdersBaseline: {
      top5Pct: 24.3,
      top10Pct: 35.1,
      top20Pct: 46.8,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [7.9, 5.5, 4.2, 3.6, 3.1, 2.5, 2.3, 2.1, 2.0, 1.9]
    }
  },
  {
    id: "popcat",
    symbol: "POPCAT",
    name: "Popcat",
    sector: "Memecoins",
    mint: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
    decimals: 9,
    priceUsd: 1.16,
    change24h: 15.2,
    change7d: 34.1,
    marketCapUsd: 1_136_000_000,
    fdvUsd: 1_136_000_000,
    volume24hUsd: 268_000_000,
    poolLiquidityUsd: 38_400_000,
    circulatingSupply: 979_973_000,
    totalSupply: 979_973_000,
    trending: true,
    sparkline7d: [0.86, 0.90, 0.94, 0.98, 1.03, 1.09, 1.16],
    holdersBaseline: {
      top5Pct: 23.1,
      top10Pct: 34.4,
      top20Pct: 45.2,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [7.2, 5.3, 4.1, 3.5, 3.0, 2.6, 2.4, 2.2, 2.1, 2.0]
    }
  },
  {
    id: "cat-in-a-dogs-world",
    symbol: "MEW",
    name: "cat in a dogs world",
    sector: "Memecoins",
    mint: "MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5",
    decimals: 5,
    priceUsd: 0.0086,
    change24h: -3.8,
    change7d: 5.4,
    marketCapUsd: 764_000_000,
    fdvUsd: 764_000_000,
    volume24hUsd: 118_000_000,
    poolLiquidityUsd: 24_900_000,
    circulatingSupply: 88_888_888_888,
    totalSupply: 88_888_888_888,
    trending: false,
    sparkline7d: [0.0081, 0.0084, 0.0089, 0.0092, 0.0090, 0.0088, 0.0086],
    holdersBaseline: {
      top5Pct: 31.4,
      top10Pct: 43.8,
      top20Pct: 55.1,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [10.4, 7.2, 5.6, 4.4, 3.8, 3.0, 2.6, 2.4, 2.2, 2.2]
    }
  },
  {
    id: "pyth-network",
    symbol: "PYTH",
    name: "Pyth Network",
    sector: "Infra",
    mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
    decimals: 6,
    priceUsd: 0.392,
    change24h: 3.16,
    change7d: 9.8,
    marketCapUsd: 1_421_000_000,
    fdvUsd: 3_920_000_000,
    volume24hUsd: 109_500_000,
    poolLiquidityUsd: 36_400_000,
    circulatingSupply: 3_625_000_000,
    totalSupply: 10_000_000_000,
    trending: false,
    sparkline7d: [0.357, 0.362, 0.368, 0.371, 0.379, 0.384, 0.392],
    holdersBaseline: {
      top5Pct: 46.8,
      top10Pct: 61.2,
      top20Pct: 73.6,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [16.9, 10.6, 7.9, 6.2, 5.2, 3.7, 3.2, 2.8, 2.4, 2.3]
    }
  },
  {
    id: "wormhole",
    symbol: "W",
    name: "Wormhole",
    sector: "Infra",
    mint: "85VBFQZC9TZkfaptBWjvUw7YbZjy52A6mjtPGjstQAmQ",
    decimals: 6,
    priceUsd: 0.284,
    change24h: -1.65,
    change7d: 2.1,
    marketCapUsd: 814_000_000,
    fdvUsd: 2_840_000_000,
    volume24hUsd: 78_200_000,
    poolLiquidityUsd: 22_100_000,
    circulatingSupply: 2_866_197_000,
    totalSupply: 10_000_000_000,
    trending: false,
    sparkline7d: [0.278, 0.281, 0.289, 0.294, 0.291, 0.288, 0.284],
    holdersBaseline: {
      top5Pct: 53.6,
      top10Pct: 68.4,
      top20Pct: 79.5,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [19.8, 12.1, 8.9, 7.1, 5.7, 3.9, 3.2, 2.9, 2.5, 2.3]
    }
  },
  {
    id: "tensor",
    symbol: "TNSR",
    name: "Tensor",
    sector: "Infra",
    mint: "TNSRxcUxoT9xBG3de7PiJyTDYu7kskLqcpddxnEJAS6",
    decimals: 9,
    priceUsd: 0.56,
    change24h: -4.1,
    change7d: -6.8,
    marketCapUsd: 162_000_000,
    fdvUsd: 560_000_000,
    volume24hUsd: 34_800_000,
    poolLiquidityUsd: 7_400_000,
    circulatingSupply: 289_286_000,
    totalSupply: 1_000_000_000,
    trending: false,
    sparkline7d: [0.601, 0.594, 0.588, 0.579, 0.572, 0.568, 0.56],
    holdersBaseline: {
      top5Pct: 59.4,
      top10Pct: 74.2,
      top20Pct: 84.6,
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      topHolders: [23.1, 13.4, 9.6, 7.5, 5.8, 4.1, 3.3, 2.8, 2.4, 2.2]
    }
  }
];

export const SNAPSHOT_TRENDING_POOLS = [
  {
    poolAddress: "58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2",
    name: "SOL / USDC",
    dex: "Raydium CLMM",
    reserveUsd: 142_600_000,
    volume24hUsd: 318_400_000,
    priceChange24h: 2.31,
    category: "trending"
  },
  {
    poolAddress: "C1MgLojNLWBKADvu9BHdtgzz1o7hyRTZ5xT2J2f6Z2p8",
    name: "JUP / SOL",
    dex: "Orca Whirlpool",
    reserveUsd: 24_800_000,
    volume24hUsd: 64_200_000,
    priceChange24h: 6.42,
    category: "trending"
  },
  {
    poolAddress: "EP2ib6dYdEeqD8MfE2ezHCxX3kP3K2eLKbdJH3cQaMpF",
    name: "WIF / SOL",
    dex: "Raydium AMM",
    reserveUsd: 29_400_000,
    volume24hUsd: 112_800_000,
    priceChange24h: 7.35,
    category: "trending"
  },
  {
    poolAddress: "FRhB8L7Y9Qq41qZXYLtC2nw8An1RJfLLxRF2x9RwLLMo",
    name: "POPCAT / SOL",
    dex: "Raydium AMM",
    reserveUsd: 19_200_000,
    volume24hUsd: 88_500_000,
    priceChange24h: 15.2,
    category: "trending"
  },
  {
    poolAddress: "8sLbNZoA1cfnvMJLPfp98ZLAnFSYCFApfJKMbiXNLwxj",
    name: "DRIFT / USDC",
    dex: "Meteora DLMM",
    reserveUsd: 8_950_000,
    volume24hUsd: 34_600_000,
    priceChange24h: 11.8,
    category: "new"
  },
  {
    poolAddress: "2QdhepnKRTLjjSqPL1PtKNwqrUkoLee5Gqs8bvZhRdMv",
    name: "KMNO / SOL",
    dex: "Orca Whirlpool",
    reserveUsd: 6_420_000,
    volume24hUsd: 18_900_000,
    priceChange24h: 5.71,
    category: "new"
  }
];

export function findTokenByMintOrSymbol(query) {
  if (!query) return null;
  const clean = String(query).trim();
  const lower = clean.toLowerCase();
  return (
    SOLANA_UNIVERSE.find(
      (t) =>
        t.mint === clean ||
        t.symbol.toLowerCase() === lower ||
        t.id.toLowerCase() === lower
    ) || null
  );
}
