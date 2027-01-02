type Props = {
  label: string;
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
  testId: string;
};

export function MultiSelect({ label, options, value, onChange, testId }: Props) {
  const summary = value.length === 0 ? "All" : value.length === 1 ? value[0] : `${value.length} selected`;

  const toggle = (option: string) => {
    onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option]);
  };

  return (
    <details className="field picker" data-testid={testId}>
      <summary>
        <span className="field-label">{label}</span>
        <span className="picker-value">{summary}</span>
      </summary>
      <fieldset>
        <legend className="sr-only">{label}</legend>
        <label className="picker-option">
          <input type="checkbox" checked={value.length === 0} onChange={() => onChange([])} />
          <span>All</span>
        </label>
        {options.map((option) => (
          <label key={option} className="picker-option">
            <input
              type="checkbox"
              checked={value.includes(option)}
              onChange={() => toggle(option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </fieldset>
    </details>
  );
}
