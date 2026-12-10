interface ToggleSwitchProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function ToggleSwitch({
  id,
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: ToggleSwitchProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
        >
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className={`text-[11px] font-mono font-bold w-7 text-right ${
            checked ? 'text-blue-600 dark:text-cyan-300' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          {checked ? 'ON' : 'OFF'}
        </span>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0d1629] disabled:opacity-50 disabled:cursor-not-allowed ${
            checked
              ? 'bg-blue-600 border-blue-500 dark:bg-cyan-500 dark:border-cyan-400 dark:shadow-[0_0_14px_-2px_rgba(34,211,238,0.5)]'
              : 'bg-slate-300 border-slate-400/50 dark:bg-slate-700/90 dark:border-slate-600'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
              checked ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
