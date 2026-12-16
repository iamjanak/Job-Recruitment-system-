import { formatMoney } from '../../lib/format'

/** Minimum-salary slider for filters. */
export function SalarySlider({ value, onChange, max = 300000, step = 5000, label = 'Minimum monthly salary' }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <label htmlFor="salary-range" className="text-[14px] font-medium text-navy">{label}</label>
        <span className="text-[14px] font-semibold tabular-nums text-blue">{value ? `${formatMoney(value)}+` : 'Any'}</span>
      </div>
      <input
        id="salary-range"
        type="range"
        min={0}
        max={max}
        step={step}
        value={value || 0}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-blue"
        aria-valuetext={value ? `${formatMoney(value)} or more` : 'Any salary'}
      />
      <div className="mt-1 flex justify-between caption"><span>Any</span><span>{formatMoney(max)}+</span></div>
    </div>
  )
}
