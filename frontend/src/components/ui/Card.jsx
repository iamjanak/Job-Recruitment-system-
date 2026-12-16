import clsx from 'clsx'

export function Card({ as: Tag = 'section', className, children, padded = true, ...rest }) {
  return <Tag className={clsx('card min-w-0', padded && 'p-4 sm:p-5', className)} {...rest}>{children}</Tag>
}

export function SectionHeader({ title, action, description, as: H = 'h2' }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <H className="h3">{title}</H>
        {description && <p className="caption mt-0.5">{description}</p>}
      </div>
      {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
    </div>
  )
}
