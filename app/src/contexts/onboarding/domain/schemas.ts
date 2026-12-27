import { z } from 'zod'
import { charLength, email, personName, phone, serverTrim } from '@/shared/domain/validation'

export const LEGAL_FORMS = ['SARL', 'SA', 'SAS', 'AE'] as const
export const PLANS = ['starter', 'business', 'enterprise'] as const

/** ICE: Moroccan company identifier, exactly 15 digits. */
export const ice = z
  .string({ error: 'Required' })
  .transform((v) => v.replace(/\s/g, ''))
  .refine((v) => /^\d{15}$/.test(v), 'The ICE has exactly 15 digits')

export const companyStep = z.object({
  companyName: z
    .string({ error: 'Required' })
    .overwrite(serverTrim)
    .refine((v) => charLength(v) >= 2, 'At least 2 characters')
    .refine((v) => charLength(v) <= 120, 'At most 120 characters'),
  ice,
  legalForm: z.enum(LEGAL_FORMS, { error: 'Choose a legal form' }),
})

export const contactStep = z.object({
  contactName: personName,
  email,
  phone,
})

export const planStep = z.object({
  plan: z.enum(PLANS, { error: 'Choose a plan' }),
})

export const consentStep = z.object({
  acceptedTerms: z.literal(true, { error: 'You must accept the terms to continue' }),
})

export const applicationSchema = companyStep.extend(contactStep.shape).extend(planStep.shape).extend(consentStep.shape)
export type ApplicationInput = z.input<typeof applicationSchema>
export type Application = z.output<typeof applicationSchema>
