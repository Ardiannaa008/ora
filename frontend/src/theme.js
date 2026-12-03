import { textOn } from './api.js'

// CSS variables for a salon's own colours, used on its booking and manage-booking pages.
export function salonTheme(salon) {
  const primary = salon.primaryColor || '#3D1E4F'
  const accent = salon.accentColor || '#FF6B5B'
  return {
    '--salon-primary': primary,
    '--salon-on-primary': textOn(primary),
    '--salon-accent': accent,
    '--salon-on-accent': textOn(accent),
  }
}
