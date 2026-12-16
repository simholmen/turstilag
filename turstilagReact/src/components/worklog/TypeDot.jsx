import { TYPES, pointIcon, subtypesLabel } from '../../models/worklog'

// Colored circle with the work type's icon, or its subtype's, used in lists, chips and the legend
export default function TypeDot({ type, subtypes, size = 20, className = '' }) {
  const t = TYPES[type] || TYPES.annet
  return (
    <span
      className={`wl-dot ${className}`}
      style={{ width: size, height: size, background: t.color }}
      title={subtypesLabel(type, subtypes) || t.label}
    >
      <span className="wl-ico" style={{ width: Math.round(size * 0.55), height: Math.round(size * 0.55) }} dangerouslySetInnerHTML={{ __html: pointIcon(type, subtypes) }} />
    </span>
  )
}
