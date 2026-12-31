// One photograph per livery, with its own camera framing.
export const paints = [
  { id: 'yellow-red', body: '#ffbb04', trim: '#e4101b', width: 1536, height: 1024 },
  { id: 'blue-yellow', body: '#2573db', trim: '#ffc926', width: 1402, height: 1122 },
  { id: 'magenta-yellow', body: '#a52b68', trim: '#ffda77', width: 1448, height: 1086 },
]

export function busIndex(index: number) {
  return ((index % paints.length) + paints.length) % paints.length
}

export function swipeDirection(dx: number, dy: number) {
  if (Math.abs(dx) < 32 || Math.abs(dx) <= Math.abs(dy)) return 0
  return dx < 0 ? 1 : -1
}
