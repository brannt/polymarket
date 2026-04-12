export interface MarketProvider {
  fetchMarkets(): Promise<unknown[]>;
}
