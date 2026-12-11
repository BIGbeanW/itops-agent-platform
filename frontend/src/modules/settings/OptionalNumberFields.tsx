export function OptionalNumberFields({
  hint,
  fields,
  values,
  onChange,
}: {
  hint: string;
  fields: { key: string; label: string }[];
  values: Record<string, unknown>;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <div className="pt-2 border-t border-border">
      <h4 className="text-sm font-medium text-text-primary mb-1">告警阈值</h4>
      <p className="text-xs text-text-tertiary mb-3">{hint}</p>
      <div className="grid gap-3 md:grid-cols-2">
        {fields.map((field) => (
          <label key={field.key} className="block text-sm text-text-secondary">
            {field.label}
            <input
              type="number"
              value={typeof values[field.key] === 'string' || typeof values[field.key] === 'number' ? String(values[field.key] ?? '') : ''}
              onChange={(e) => onChange(field.key, e.target.value)}
              placeholder="跟随全局"
              className="mt-1 w-full px-3 py-2 bg-background border border-border rounded-lg text-text-primary"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
