const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function randomOrderNumber(): string {
  let s = ''
  for (let i = 0; i < 6; i++) {
    s += chars[Math.floor(Math.random() * chars.length)]
  }
  return s
}
