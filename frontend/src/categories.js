// Salon types and suggested services for each type (prices are typical in Kosovo / North
// Macedonia; the owner changes them). The ids must match backend/src/lib/categories.js.

export const CATEGORIES = [
  {
    id: 'hair',
    label: 'Hair salon',
    short: 'Hair',
    services: [
      { name: "Women's haircut & blow-dry", price: 15, duration: 45 },
      { name: 'Blow-dry', price: 8, duration: 30 },
      { name: 'Root colour', price: 25, duration: 90 },
      { name: 'Balayage', price: 60, duration: 180 },
      { name: 'Keratin treatment', price: 50, duration: 120 },
      { name: 'Event hairstyle', price: 25, duration: 60 },
    ],
  },
  {
    id: 'barber',
    label: 'Barber',
    short: 'Barber',
    services: [
      { name: "Men's haircut", price: 7, duration: 30 },
      { name: 'Beard trim', price: 4, duration: 15 },
      { name: 'Haircut & beard', price: 10, duration: 45 },
      { name: "Kids' haircut", price: 5, duration: 20 },
      { name: 'Hot towel shave', price: 8, duration: 30 },
    ],
  },
  {
    id: 'nails',
    label: 'Nail salon',
    short: 'Nails',
    services: [
      { name: 'Manicure', price: 10, duration: 30 },
      { name: 'Gel polish (hands)', price: 15, duration: 45 },
      { name: 'Gel nail extensions', price: 25, duration: 90 },
      { name: 'Pedicure', price: 18, duration: 50 },
      { name: 'Nail art (per set)', price: 5, duration: 15 },
      { name: 'Gel removal', price: 5, duration: 15 },
    ],
  },
  {
    id: 'brows_lashes',
    label: 'Brows & lashes',
    short: 'Brows & lashes',
    services: [
      { name: 'Brow shaping', price: 6, duration: 20 },
      { name: 'Brow lamination', price: 20, duration: 45 },
      { name: 'Brow tint', price: 6, duration: 15 },
      { name: 'Lash lift & tint', price: 25, duration: 60 },
      { name: 'Classic lash extensions', price: 35, duration: 90 },
      { name: 'Volume lash extensions', price: 45, duration: 120 },
    ],
  },
  {
    id: 'makeup',
    label: 'Makeup',
    short: 'Makeup',
    services: [
      { name: 'Day makeup', price: 20, duration: 45 },
      { name: 'Evening / event makeup', price: 30, duration: 60 },
      { name: 'Bridal makeup', price: 80, duration: 90 },
    ],
  },
  {
    id: 'skin',
    label: 'Skin & facials',
    short: 'Skin',
    services: [
      { name: 'Classic facial', price: 30, duration: 60 },
      { name: 'Deep cleansing facial', price: 35, duration: 75 },
      { name: 'Hydrafacial', price: 50, duration: 60 },
    ],
  },
  {
    id: 'waxing',
    label: 'Waxing',
    short: 'Waxing',
    services: [
      { name: 'Full legs wax', price: 15, duration: 40 },
      { name: 'Underarm wax', price: 5, duration: 15 },
      { name: 'Bikini wax', price: 10, duration: 20 },
      { name: 'Upper lip wax', price: 3, duration: 10 },
    ],
  },
]

const byId = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))

export const categoryList = (text) => (text ? text.split(',').map((id) => byId[id]).filter(Boolean) : [])

// "Hair · Nails" for the booking page.
export const categoryLabels = (text) => categoryList(text).map((c) => c.short).join(' · ')
