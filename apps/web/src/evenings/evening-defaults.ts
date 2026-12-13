export function defaultEveningName(now: Date): string {
  return `Bar du ${now.toLocaleDateString('fr-BE', { weekday: 'long' })}`;
}

export function toLocalIsoDate(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
