import { getScreenerSettings } from "@/server/modules/markets/services";
import { SettingsForm } from "@/features/settings/components/settings-form";
import type { ScreenerSettingsFormValues } from "@/features/settings/types";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const settings = getScreenerSettings();

  const formValues: ScreenerSettingsFormValues = {
    includedCategories: settings.includedCategories,
    excludedCategories: settings.excludedCategories,
    preferredNoMin: settings.preferredNoMin,
    preferredNoMax: settings.preferredNoMax,
    preferredYesMin: settings.preferredYesMin,
    preferredYesMax: settings.preferredYesMax,
    minLiquidity: settings.minLiquidity ?? null,
    maxSpread: settings.maxSpread ?? null,
    minHoursToExpiry: settings.minHoursToExpiry ?? null,
    maxHoursToExpiry: settings.maxHoursToExpiry ?? null,
  };

  return (
    <section className="surface stack" style={{ maxWidth: 800 }}>
      <div>
        <span className="pill">Settings</span>
        <h1 style={{ marginTop: "0.5rem" }}>Screener Defaults</h1>
        <p className="muted" style={{ marginTop: "0.25rem" }}>
          These defaults are applied automatically when browsing the markets dashboard.
          Override them per-session using the dashboard filter panel.
        </p>
      </div>
      <SettingsForm initial={formValues} />
    </section>
  );
}
