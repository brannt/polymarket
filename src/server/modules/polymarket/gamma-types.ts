export interface GammaTag {
  id: string;
  label: string;
  slug: string;
}

export interface GammaCategory {
  id: string;
  label: string;
  slug: string;
}

export interface GammaMarket {
  id: string;
  question?: string;
  conditionId?: string;
  slug?: string;
  endDate?: string;
  endDateIso?: string;
  category?: string | null;
  liquidity?: string;
  liquidityNum?: number;
  description?: string;
  outcomes?: string; // JSON-encoded string array e.g. '["Yes","No"]'
  outcomePrices?: string; // JSON-encoded string array e.g. '["0.12","0.88"]'
  volume?: string;
  volumeNum?: number;
  active?: boolean;
  closed?: boolean;
  marketMakerAddress?: string;
  enableOrderBook?: boolean;
  acceptingOrders?: boolean;
  clobTokenIds?: string; // JSON-encoded string array e.g. '["tok_yes","tok_no"]'
  bestBid?: number;
  bestAsk?: number;
  spread?: number;
  spreadsMainLine?: string;
  lastTradePrice?: number;
  oneDayPriceChange?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface GammaEvent {
  id: string;
  ticker?: string;
  slug?: string;
  title?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  active?: boolean;
  closed?: boolean;
  archived?: boolean;
  featured?: boolean;
  restricted?: boolean;
  liquidity?: number;
  volume?: number;
  category?: string;
  negRisk?: boolean;
  negRiskMarketID?: string;
  enableOrderBook?: boolean;
  commentCount?: number;
  markets?: GammaMarket[];
  tags?: GammaTag[];
  categories?: GammaCategory[];
}
