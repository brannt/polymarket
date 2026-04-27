"use client";

import { useState, useRef, type KeyboardEvent } from "react";
import type { ScreenerSettingsFormValues } from "../types";
import styles from "./settings-form.module.css";

interface SettingsFormProps {
  initial: ScreenerSettingsFormValues;
}

export function SettingsForm({ initial }: SettingsFormProps) {
  const [values, setValues] = useState<ScreenerSettingsFormValues>(initial);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function setField<K extends keyof ScreenerSettingsFormValues>(
    key: K,
    value: ScreenerSettingsFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function handleNumericChange(
    key: keyof ScreenerSettingsFormValues,
    raw: string,
    nullable: boolean,
  ) {
    if (raw === "" && nullable) {
      setField(key, null as ScreenerSettingsFormValues[typeof key]);
      return;
    }
    const val = Number(raw);
    if (!Number.isNaN(val)) {
      setField(key, val as ScreenerSettingsFormValues[typeof key]);
    }
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/screener", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error?.message ?? "Failed to save settings");
      }
      const updated = await res.json();
      setValues(updated);
      setFeedback({ ok: true, message: "Settings saved" });
    } catch (err) {
      setFeedback({
        ok: false,
        message: err instanceof Error ? err.message : "Save failed",
      });
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setValues(initial);
    setFeedback(null);
  }

  return (
    <div className={styles.form}>
      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Categories</h3>
        <div className={styles.fieldGroup}>
          <div className={styles.field}>
            <label>Included categories</label>
            <TagInput
              tags={values.includedCategories}
              onChange={(tags) => setField("includedCategories", tags)}
              placeholder="Type and press Enter"
            />
            <span className={styles.hint}>
              Only show markets matching these categories
            </span>
          </div>
          <div className={styles.field}>
            <label>Excluded categories</label>
            <TagInput
              tags={values.excludedCategories}
              onChange={(tags) => setField("excludedCategories", tags)}
              placeholder="Type and press Enter"
            />
            <span className={styles.hint}>
              Hide markets in these categories
            </span>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Price Ranges</h3>
        <div className={styles.fieldGroup}>
          <div className={styles.field}>
            <label>NO price min</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={values.preferredNoMin}
              onChange={(e) =>
                handleNumericChange("preferredNoMin", e.target.value, false)
              }
            />
          </div>
          <div className={styles.field}>
            <label>NO price max</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={values.preferredNoMax}
              onChange={(e) =>
                handleNumericChange("preferredNoMax", e.target.value, false)
              }
            />
          </div>
          <div className={styles.field}>
            <label>YES price min</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={values.preferredYesMin}
              onChange={(e) =>
                handleNumericChange("preferredYesMin", e.target.value, false)
              }
            />
          </div>
          <div className={styles.field}>
            <label>YES price max</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={values.preferredYesMax}
              onChange={(e) =>
                handleNumericChange("preferredYesMax", e.target.value, false)
              }
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Thresholds</h3>
        <div className={styles.fieldGroup}>
          <div className={styles.field}>
            <label>Min liquidity ($)</label>
            <input
              type="number"
              step="1000"
              min="0"
              value={values.minLiquidity ?? ""}
              onChange={(e) =>
                handleNumericChange("minLiquidity", e.target.value, true)
              }
              placeholder="No minimum"
            />
          </div>
          <div className={styles.field}>
            <label>Max spread ($)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={values.maxSpread ?? ""}
              onChange={(e) =>
                handleNumericChange("maxSpread", e.target.value, true)
              }
              placeholder="No maximum"
            />
          </div>
          <div className={styles.field}>
            <label>Expiry after</label>
            <input
              type="date"
              value={values.expiryAfter ? values.expiryAfter.slice(0, 10) : ""}
              onChange={(e) =>
                setField(
                  "expiryAfter",
                  e.target.value ? `${e.target.value}T00:00:00Z` : null,
                )
              }
            />
            <span className={styles.hint}>Only show markets expiring after this date</span>
          </div>
          <div className={styles.field}>
            <label>Expiry before</label>
            <input
              type="date"
              value={values.expiryBefore ? values.expiryBefore.slice(0, 10) : ""}
              onChange={(e) =>
                setField(
                  "expiryBefore",
                  e.target.value ? `${e.target.value}T23:59:59Z` : null,
                )
              }
            />
            <span className={styles.hint}>Only show markets expiring before this date</span>
          </div>
        </div>
      </div>

      <div className={styles.actions}>
        <button className="btn" onClick={handleSave} disabled={saving}>
          {saving ? "Saving\u2026" : "Save Settings"}
        </button>
        <button className="btn btn-secondary" onClick={handleReset} disabled={saving}>
          Reset
        </button>
        {feedback && (
          <span className={feedback.ok ? styles.successMsg : styles.errorMsg}>
            {feedback.message}
          </span>
        )}
      </div>
    </div>
  );
}

// --- Tag input subcomponent ---

interface TagInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}

function TagInput({ tags, onChange, placeholder }: TagInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const value = e.currentTarget.value.trim();
    if (e.key === "Enter" && value) {
      e.preventDefault();
      if (!tags.includes(value)) {
        onChange([...tags, value]);
      }
      e.currentTarget.value = "";
    }
    if (e.key === "Backspace" && !value && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  }

  function removeTag(tag: string) {
    onChange(tags.filter((t) => t !== tag));
  }

  return (
    <div
      className={styles.tagInput}
      onClick={() => inputRef.current?.focus()}
    >
      {tags.map((tag) => (
        <span key={tag} className={styles.tag}>
          {tag}
          <button
            type="button"
            className={styles.tagRemove}
            onClick={() => removeTag(tag)}
            aria-label={`Remove ${tag}`}
          >
            &times;
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        type="text"
        className={styles.tagInputInner}
        placeholder={tags.length === 0 ? placeholder : ""}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
