"use client";

import { useState } from "react";
import styles from "./detail.module.css";

interface RawJsonInspectorProps {
  json: string;
}

export function RawJsonInspector({ json }: RawJsonInspectorProps) {
  const [open, setOpen] = useState(false);

  let formatted: string;
  try {
    formatted = JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    formatted = json;
  }

  return (
    <div className={styles.jsonSection}>
      <button
        className={styles.jsonToggle}
        onClick={() => setOpen(!open)}
      >
        {open ? "\u25BC" : "\u25B6"} Raw JSON
      </button>
      {open && (
        <pre className={styles.jsonContent}>{formatted}</pre>
      )}
    </div>
  );
}
