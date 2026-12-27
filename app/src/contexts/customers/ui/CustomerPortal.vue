<script setup lang="ts">
import { quoteStatusTone as tone } from '@/shared/ui/quote-status'
import { nextTick, onMounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { UiAlert, UiBadge, UiButton, UiFormField, UiInput, UiSpinner, UiTabs, useToast } from '@demo/ui'
import Money from '@/shared/ui/Money.vue'
import PortalNotifications from './PortalNotifications.vue'
import { usePortalStore } from '../application/portal.store'

const props = defineProps<{ loginUrl?: string }>()
const store = usePortalStore()

// After "Show more" the button may disappear (last page): move focus to the first new row
// and announce the count, so keyboard and screen-reader users are not dropped on <body> (R14-ux-04).
const quoteRows = ref<HTMLTableSectionElement | null>(null)
const profileForm = ref<HTMLFormElement | null>(null)
const moreAnnouncement = ref('')
async function loadMore() {
  const before = store.quotes.length
  await store.loadMoreQuotes()
  if (store.quotes.length <= before) return
  await nextTick()
  quoteRows.value?.querySelectorAll<HTMLElement>('tr')[before]?.focus()
  moreAnnouncement.value = `Showing ${store.quotes.length} of ${store.quotesPage.total} quotes`
}
const { profile, quotes, quotesPage, loadingMore, loadMoreError, notifications, loading, loadError, saving, saveError, fieldErrors, sessionExpired } = storeToRefs(store)
const toast = useToast()

const tabs = [
  { id: 'profile', label: 'Profile' },
  { id: 'quotes', label: 'My quotes' },
]
const active = ref('profile')
const form = reactive({ name: '', email: '', phone: '', city: '' })

// immediate: a remount with a store that already holds the profile must fill the form (R6-01)
watch(
  profile,
  (p) => {
    if (p) Object.assign(form, { name: p.name, email: p.email, phone: p.phone, city: p.city ?? '' })
  },
  { immediate: true },
)

onMounted(() => void store.load())

async function onSubmit() {
  if (await store.save({ ...form })) toast.success('Profile saved.')
  else {
    // a field error (client or server): move focus to it so screen-reader users hear it (R15-ux-03)
    await nextTick()
    profileForm.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }
}
</script>

<template>
  <section aria-labelledby="portal-title" class="mx-auto flex max-w-3xl flex-col gap-4">
    <h1 id="portal-title" class="text-2xl font-semibold text-ink-900">Customer portal</h1>

    <UiAlert v-if="sessionExpired" tone="warning" title="Please sign in again" live>
      Your session has expired. <a :href="props.loginUrl ?? '/legacy/login'" class="underline">Sign in</a>
    </UiAlert>
    <UiAlert v-else-if="loadError" tone="danger" title="Could not load your account" live>
      {{ loadError }} <UiButton size="sm" variant="secondary" @click="store.load()">Retry</UiButton>
    </UiAlert>
    <UiSpinner v-if="loading" label="Loading your account" />

    <PortalNotifications v-if="profile" :items="notifications" />

    <UiTabs v-if="profile" v-model="active" :tabs="tabs" label="Account sections">
      <template #profile>
        <form ref="profileForm" class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
          <p class="text-sm text-ink-600">Company: {{ profile.company }}</p>
          <UiFormField v-slot="{ id, describedBy, invalid }" label="Full name" required :error="fieldErrors.name">
            <UiInput :id="id" v-model="form.name" autocomplete="name" :described-by="describedBy" :invalid="invalid" required />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" label="Email" required :error="fieldErrors.email">
            <UiInput :id="id" v-model="form.email" type="email" autocomplete="email" :described-by="describedBy" :invalid="invalid" required />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" label="Phone" required hint="Moroccan number, e.g. 06 12 34 56 78" :error="fieldErrors.phone">
            <UiInput :id="id" v-model="form.phone" type="tel" autocomplete="tel" :described-by="describedBy" :invalid="invalid" required />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" label="City" :error="fieldErrors.city">
            <UiInput :id="id" v-model="form.city" autocomplete="address-level2" :described-by="describedBy" :invalid="invalid" />
          </UiFormField>
          <UiAlert v-if="saveError" tone="danger" title="Not saved" live>{{ saveError }}</UiAlert>
          <div><UiButton type="submit" :loading="saving">Save profile</UiButton></div>
        </form>
      </template>
      <template #quotes>
        <p v-if="quotes.length === 0" class="text-ink-600">You have no quotes yet.</p>
        <table v-else class="w-full text-start text-sm">
          <caption class="sr-only">Your quotes</caption>
          <thead><tr><th scope="col" class="py-2">Reference</th><th scope="col">Status</th><th scope="col" class="text-end">Total</th></tr></thead>
          <tbody ref="quoteRows">
            <tr v-for="q in quotes" :key="q.id" tabindex="-1" class="border-t border-border">
              <td class="py-2">{{ q.reference }}</td>
              <td><UiBadge :tone="tone[q.status]">{{ q.status }}</UiBadge></td>
              <td class="text-end"><Money :minor="q.total_minor" /></td>
            </tr>
          </tbody>
        </table>
        <div v-if="quotesPage.current < quotesPage.last" class="mt-3 flex items-center gap-3">
          <UiButton variant="secondary" :loading="loadingMore" @click="loadMore">Show more quotes</UiButton>
          <span class="text-sm text-ink-600">{{ quotes.length }} of {{ quotesPage.total }}</span>
        </div>
        <p class="sr-only" aria-live="polite">{{ moreAnnouncement }}</p>
        <UiAlert v-if="loadMoreError" tone="danger" title="Could not load more quotes" live>{{ loadMoreError }}</UiAlert>
      </template>
    </UiTabs>
  </section>
</template>
