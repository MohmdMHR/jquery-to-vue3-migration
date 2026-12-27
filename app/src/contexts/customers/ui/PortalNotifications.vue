<script setup lang="ts">
import { quoteStatusTone as tone } from '@/shared/ui/quote-status'
import { UiBadge } from '@demo/ui'
import { formatBusinessDate } from '@/shared/domain/business-time'
import type { PortalNotification } from '../application/ports'

// One component replaces the two drifting copies of the legacy widget (L-032). Text only, never HTML (L-036).
defineProps<{ items: PortalNotification[] }>()
const label = { draft: 'is a draft', sent: 'was sent to you', accepted: 'is accepted' } as const
</script>

<template>
  <section aria-labelledby="notif-title" class="rounded-lg border border-border p-4">
    <h2 id="notif-title" class="mb-2 font-semibold text-ink-900">Recent activity</h2>
    <p v-if="items.length === 0" class="text-sm text-ink-600">Nothing new.</p>
    <ul v-else class="flex flex-col gap-2 text-sm">
      <li v-for="n in items" :key="n.id" class="flex items-center gap-2">
        <UiBadge :tone="tone[n.status]">{{ n.status }}</UiBadge>
        <span>Quote {{ n.quote_reference }} {{ label[n.status] }}</span>
        <time class="ms-auto text-ink-600" :datetime="n.updated_at">{{ formatBusinessDate(n.updated_at) }}</time>
      </li>
    </ul>
  </section>
</template>
