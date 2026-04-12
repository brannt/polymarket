"use client";

import { useState, useRef } from "react";
import type { ManualStatus, MarketReview, MarketSource } from "../types";
import { MANUAL_STATUS_OPTIONS, SUGGESTED_TAGS } from "../types";
import styles from "./detail.module.css";

interface ReviewPanelProps {
  marketId: string;
  source: MarketSource;
  review: MarketReview;
  onReviewChange: (updated: Partial<MarketReview>) => void;
}

export function ReviewPanel({
  marketId,
  source,
  review,
  onReviewChange,
}: ReviewPanelProps) {
  const [notes, setNotes] = useState(review.notes);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>(null);

  async function patchReview(patch: Record<string, unknown>) {
    try {
      const res = await fetch(`/api/markets/${marketId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...patch, source }),
      });
      if (!res.ok) throw new Error("Failed to save");
      return true;
    } catch {
      return false;
    }
  }

  async function handleStatusChange(value: string) {
    const manualStatus = value as ManualStatus;
    onReviewChange({ manualStatus });
    await patchReview({ manualStatus });
  }

  async function handleNotesSave() {
    setSaving(true);
    setSaved(false);
    const ok = await patchReview({ notes });
    if (ok) {
      onReviewChange({ notes });
      setSaved(true);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => setSaved(false), 2000);
    }
    setSaving(false);
  }

  async function addTag(tag: string) {
    const trimmed = tag.trim().toLowerCase();
    if (!trimmed || review.userTags.includes(trimmed)) return;
    const newTags = [...review.userTags, trimmed];
    onReviewChange({ userTags: newTags });
    await patchReview({ userTags: newTags });
  }

  async function removeTag(tag: string) {
    const newTags = review.userTags.filter((t) => t !== tag);
    onReviewChange({ userTags: newTags });
    await patchReview({ userTags: newTags });
  }

  function handleTagKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && tagInput.trim()) {
      e.preventDefault();
      addTag(tagInput);
      setTagInput("");
    }
  }

  const unusedSuggested = SUGGESTED_TAGS.filter(
    (t) => !review.userTags.includes(t),
  );

  return (
    <div className={`surface ${styles.reviewPanel}`}>
      <div className={styles.reviewField}>
        <label>Manual Status</label>
        <select
          value={review.manualStatus}
          onChange={(e) => handleStatusChange(e.target.value)}
        >
          {MANUAL_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.reviewField}>
        <label>Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add personal notes about this market..."
          rows={5}
        />
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.3rem" }}>
          <button
            className="btn btn-sm"
            onClick={handleNotesSave}
            disabled={saving || notes === review.notes}
          >
            {saving ? "Saving\u2026" : "Save Notes"}
          </button>
          {saved && <span className={styles.saved}>Saved</span>}
        </div>
      </div>

      <div className={styles.reviewField}>
        <label>Tags</label>
        <div className={styles.userTags}>
          {review.userTags.map((tag) => (
            <span key={tag} className={styles.userTag}>
              {tag}
              <button onClick={() => removeTag(tag)} title="Remove tag">
                &times;
              </button>
            </span>
          ))}
          {review.userTags.length === 0 && (
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              No tags yet
            </span>
          )}
        </div>
        <div className={styles.tagAddRow}>
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            placeholder="Add tag..."
          />
          <button
            className="btn btn-sm btn-secondary"
            onClick={() => {
              if (tagInput.trim()) {
                addTag(tagInput);
                setTagInput("");
              }
            }}
            disabled={!tagInput.trim()}
          >
            Add
          </button>
        </div>
        {unusedSuggested.length > 0 && (
          <div className={styles.suggestedTags}>
            {unusedSuggested.map((tag) => (
              <button
                key={tag}
                className={styles.suggestedTag}
                onClick={() => addTag(tag)}
              >
                + {tag}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
