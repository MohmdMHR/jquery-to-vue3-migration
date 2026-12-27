import { z } from 'zod'
import { charLength, email, personName, phone, serverTrim } from '@/shared/domain/validation'

export const profileSchema = z.object({
  name: personName,
  email,
  phone,
  city: z.string().overwrite(serverTrim).refine((v) => charLength(v) <= 80, 'At most 80 characters').optional().or(z.literal('')),
})

export type ProfileInput = z.input<typeof profileSchema>
export type Profile = z.output<typeof profileSchema>

export interface CustomerProfile {
  id: number
  name: string
  company: string
  email: string
  phone: string
  city: string | null
}
