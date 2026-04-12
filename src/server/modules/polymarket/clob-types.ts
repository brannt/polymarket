export interface ClobPriceRequest {
  token_id: string;
  side?: "BUY" | "SELL";
}

export type ClobPriceResponse = Record<string, Record<string, number>>;

export interface ClobSpreadRequest {
  token_id: string;
}

export type ClobSpreadResponse = Record<string, string>;

export interface QuoteMap {
  [tokenId: string]: { buy?: number; sell?: number };
}

export interface SpreadMap {
  [tokenId: string]: number;
}
