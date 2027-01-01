import { useEffect, useId, useRef, useState } from "react";

type Props = {
  label: string;
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
  testId: string;
};

export function MultiSelect({ label, options, value, onChange, testId }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const summary =
    value.length === 0 ? "All" : value.length === 1 ? value[0] : `${value.length} selected`;

  const toggle = (option: string) => {
    onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option]);
  };

  return (
    <div className="field" ref={rootRef}>
      <span className="field-label">{label}</span>
      <button
        type="button"
        className="select-button"
        data-testid={testId}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{summary}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open ? (
        <div className="select-menu" id={listId} role="listbox" aria-multiselectable="true">
          <button type="button" className="select-clear" onClick={() => onChange([])}>
            All {label.toLowerCase()}
          </button>
          {options.map((option) => (
            <label key={option} className="select-option">
              <input
                type="checkbox"
                checked={value.includes(option)}
                onChange={() => toggle(option)}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}
