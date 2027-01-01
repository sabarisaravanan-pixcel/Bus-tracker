// Prototype training rows represent a hypothetical day, not operator measurements.
// Replace with anonymised completed legs [road minutes, km, time of day, observed seconds].
type Sample = [number, number, number, number]
const samples: Sample[] = []
function peak(hour: number) {
  return Math.max(0, 1 - Math.abs(hour - 9) / 2.5, 1 - Math.abs(hour - 18) / 3)
}
for (let hour = 0; hour < 24; hour++)
  for (let mins = 2; mins <= 7; mins++) {
    for (const km of [0.6, 1.1, 1.6, 2.1]) {
      const noise = 0.035 * Math.sin(15 * hour + mins * 7 + km)
      samples.push([mins, km, hour, Math.round(mins * 60 * (0.96 + peak(hour) * 0.23 + noise) + km * 5)])
    }
  }
export function hourIST(now: number) {
  return new Date(now + 19800000).getUTCHours()
}
// Inverse-distance weighted k-nearest neighbours. Congestion and actual stop
// progress are applied separately so the schedule can never mark a stop passed.
export function predict(mins: number, km: number, hour: number, rows = samples) {
  const neighbours = rows
    .map(([m, d, h, secs]) => {
      const hours = Math.abs(h - hour)
      const distance = ((m - mins) * 3) ** 2 + ((d - km) * 1.8) ** 2 + Math.min(hours, 24 - hours) ** 2
      return { secondsPerMinute: secs / m, weight: 1 / (0.2 + distance) }
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 7)
  if (!neighbours.length) return mins * 60
  return Math.round(
    (mins * neighbours.reduce((s, x) => s + x.weight * x.secondsPerMinute, 0)) /
      neighbours.reduce((s, x) => s + x.weight, 0),
  )
}
