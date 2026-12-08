/**
 * Le QR code rendu par l'API, prêt pour une balise `<img>`.
 *
 * Il arrive en SVG brut. L'afficher par `<img>` plutôt que par `v-html` : une image
 * n'exécute rien, quoi qu'elle contienne.
 */
export function qrImageSource(qrCode: string): string {
  if (qrCode.startsWith('data:')) return qrCode
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrCode)}`
}
