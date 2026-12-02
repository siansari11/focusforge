/**
 * Categorical palette for projects, tags and chart series.
 *
 * Eight colour-vision-deficiency-checked hues in a fixed order, with separate
 * steps for light and dark surfaces. Projects keep their slot (`colorIndex`)
 * forever, so a project's colour never changes when others are added or
 * filtered out. Swap these two arrays to re-brand the app.
 */
const LIGHT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
const DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
const OTHER = { light: '#a3a3a3', dark: '#6b6b6b' }

export const PALETTE_SIZE = LIGHT.length

export function currentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/** Colour for a palette slot; negative = the neutral "Other" grey. */
export function seriesColor(index: number, theme: 'light' | 'dark' = currentTheme()): string {
  if (index < 0) return OTHER[theme]
  const list = theme === 'dark' ? DARK : LIGHT
  return list[index % list.length]
}

/** Ink for text drawn on top of a series fill (yellow needs dark ink). */
export function inkOn(index: number): string {
  return index % PALETTE_SIZE === 3 ? '#0b0b0b' : '#ffffff'
}
