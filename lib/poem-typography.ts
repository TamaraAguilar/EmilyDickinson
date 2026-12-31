export function displayPoemText(text: string): string {
  return text.replace(/-{2,}/g, '—');
}
