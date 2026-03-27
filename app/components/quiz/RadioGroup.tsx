"use client";

import styles from "./quiz.module.css";

interface RadioOption {
  value: string;
  label: string;
  description?: string;
}

interface RadioGroupProps {
  options: RadioOption[];
  selected: string;
  onChange: (value: string) => void;
  name: string;
}

export default function RadioGroup({ options, selected, onChange, name }: RadioGroupProps) {
  return (
    <div className={styles["radio-group"]}>
      {options.map((opt) => (
        <label
          key={opt.value}
          className={`${styles["radio-option"]} ${selected === opt.value ? styles["radio-option-active"] : ""}`}
        >
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={selected === opt.value}
            onChange={() => onChange(opt.value)}
            className={styles["radio-input"]}
          />
          <span className={styles["radio-label"]}>{opt.label}</span>
          {opt.description && (
            <span className={styles["radio-description"]}>{opt.description}</span>
          )}
        </label>
      ))}
    </div>
  );
}
