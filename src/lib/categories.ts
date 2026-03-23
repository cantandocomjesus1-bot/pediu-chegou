export const MENU_CATEGORIES = [
  { id: 'pratos_do_dia', label: 'Pratos do dia' },
  { id: 'salgados', label: 'Salgados' },
  { id: 'doces', label: 'Doces' },
  { id: 'sobremesas', label: 'Sobremesas' },
  { id: 'bebidas', label: 'Bebidas' },
  { id: 'lanches', label: 'Lanches' },
  { id: 'especiais', label: 'Especiais (combos)' },
] as const

export function categoryLabel(id: string): string {
  return MENU_CATEGORIES.find((c) => c.id === id)?.label ?? id
}
