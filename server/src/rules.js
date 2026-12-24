// Business rules, in one place.
export const HOLD_MINUTES = 10
export const MAX_SEATS_PER_BOOKING = 10
export const CANCEL_CUTOFF_HOURS = 2
export const CURRENCY = 'INR'
export const THEATRE_TIME_ZONE = 'Asia/Kolkata'

// Each number is a block of seats; an aisle separates the blocks.
export const LAYOUTS = {
  standard: [
    { label: 'A', sections: [2, 3, 2] },
    { label: 'B', sections: [2, 3, 2] },
    { label: 'C', sections: [3, 4, 3] },
    { label: 'D', sections: [3, 4, 3] },
    { label: 'E', sections: [4, 4, 4] },
    { label: 'F', sections: [4, 5, 4] },
    { label: 'G', sections: [4, 5, 4] },
    { label: 'H', sections: [4, 5, 4] },
  ],
}

export function seatsIn(layoutName) {
  return LAYOUTS[layoutName].flatMap(({ label, sections }) => {
    const total = sections.reduce((sum, count) => sum + count, 0)
    return Array.from({ length: total }, (_, i) => `${label}${i + 1}`)
  })
}
