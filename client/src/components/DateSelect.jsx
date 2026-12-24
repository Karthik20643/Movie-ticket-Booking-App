import { useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatDateParts } from '../lib/format'

const scrollButtonClass = 'shrink-0 cursor-pointer rounded-full bg-white/10 p-2 text-white hover:bg-white/20'

// The parent owns the chosen date, so there is only ever one copy of it.
const DateSelect = ({ dates, value, onChange }) => {
  const listRef = useRef(null)

  const scrollList = (direction) => {
    const list = listRef.current
    list.scrollBy({ left: (list.clientWidth / 2) * direction, behavior: 'smooth' })
  }

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => scrollList(-1)} aria-label="Earlier dates" className={scrollButtonClass}>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <div ref={listRef} role="group" aria-label="Show dates" className="no-scrollbar flex gap-2.5 overflow-x-auto p-1.5">
        {dates.map((date) => {
          const { day, month, weekday } = formatDateParts(date)
          const isSelected = date === value

          return (
            <button
              key={date}
              type="button"
              onClick={() => onChange(date)}
              aria-pressed={isSelected}
              className={`flex min-w-16 shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-3 py-2 transition ${
                isSelected ? 'bg-primary-button text-white' : 'bg-white/5 text-gray-200 hover:bg-white/10'
              }`}
            >
              <span className="text-xs">{weekday}</span>
              <span className="text-lg leading-none font-semibold">{day}</span>
              <span className="text-xs uppercase">{month}</span>
            </button>
          )
        })}
      </div>

      <button type="button" onClick={() => scrollList(1)} aria-label="Later dates" className={scrollButtonClass}>
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  )
}

export default DateSelect
