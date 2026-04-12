export interface ScreenerSettingsFormValues {
  includedCategories: string[];
  excludedCategories: string[];
  preferredNoMin: number;
  preferredNoMax: number;
  preferredYesMin: number;
  preferredYesMax: number;
  minLiquidity: number | null;
  maxSpread: number | null;
  minHoursToExpiry: number | null;
  maxHoursToExpiry: number | null;
}
