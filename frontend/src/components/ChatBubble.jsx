import clsx from 'clsx'
import { Check, CheckCheck } from 'lucide-react'

export function ChatBubble({ message }) {
  const mine = message.is_mine
  const time = new Date(message.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return (
    <div className={clsx('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={clsx('max-w-[82%] rounded-[18px] px-3.5 py-2.5 text-[15px] leading-[21px] sm:max-w-[70%]', mine ? 'rounded-br-md bg-blue text-white' : 'rounded-bl-md border border-border bg-white text-navy')}>
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p className={clsx('mt-1 flex items-center justify-end gap-1 text-[11px]', mine ? 'text-white/80' : 'text-muted')}>
          {time}
          {mine && (message.read_at ? <CheckCheck className="h-3.5 w-3.5" aria-label="Read" /> : <Check className="h-3.5 w-3.5" aria-label="Sent" />)}
        </p>
      </div>
    </div>
  )
}
