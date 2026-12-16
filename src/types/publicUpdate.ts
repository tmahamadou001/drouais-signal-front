/** A town hall's public update on a report (migration 056). Author fields reach the team only. */
export interface PublicUpdate {
  id: string
  body: string
  createdAt: string
  editedAt: string | null
  authorId?: string | null
  authorName?: string | null
}

export const PUBLIC_UPDATE_MAX_LENGTH = 500
export const PUBLIC_UPDATE_MAX_VISIBLE = 10

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/u
const PHONE = /(?<![\d-])(?:(?:\+|00)33[\s.-]?(?:\(0\)[\s.-]?)?|0)[1-9](?:[\s.-]?\d{2}){4}(?!\d)/

/** Mirror of the server's `lib/personalData.ts`, to warn before sending; the server decides. */
export const containsPersonalData = (text: string) => EMAIL.test(text) || PHONE.test(text)
