"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  compact?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}

export function CustomSelect({
  value,
  options,
  onChange,
  placeholder = "انتخاب کنید…",
  compact = false,
  disabled = false,
  ariaLabel,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) || null;

  return (
    <div
      ref={rootRef}
      className={`cselect${open ? " is-open" : ""}${compact ? " is-compact" : ""}${disabled ? " is-disabled" : ""}`}
    >
      <button
        type="button"
        className="cselect-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`cselect-val${!current ? " is-ph" : ""}`}>
          {current ? current.label : placeholder}
        </span>
        <Icon name="chevD" size={15} cls={`cselect-ico${open ? " is-rot" : ""}`} />
      </button>

      <div className={`cselect-menu${open ? " is-open" : ""}`} role="listbox" aria-hidden={!open}>
        <div className="cselect-list">
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <div
                key={opt.value}
                role="option"
                tabIndex={open ? 0 : -1}
                aria-selected={selected}
                className={`cselect-opt${selected ? " is-on" : ""}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onChange(opt.value);
                    setOpen(false);
                  }
                }}
              >
                <div className="cselect-opt-main">
                  <span>{opt.label}</span>
                  {opt.hint && <small>{opt.hint}</small>}
                </div>
                {selected && <Icon name="check" size={14} cls="cselect-chk" />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
