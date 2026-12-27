<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { UiAlert, UiButton, UiCombobox, UiFormField, UiSelect, UiInput, type UiComboboxOption, type UiSelectOption } from '@demo/ui'
import Money from '@/shared/ui/Money.vue'
import PercentInput from '@/shared/ui/PercentInput.vue'
import { useQuoteBuilderStore } from '../application/quote-builder.store'
import { LIMITS } from '../domain/totals'
import type { CustomerSummary } from '../application/ports'

const store = useQuoteBuilderStore()
const { lines, customer, customerOptions, customerLoading, customerError, products, productsError, totals, saving, saveError, saved, savedStale, quoteDiscountBps, problems, fieldErrors } = storeToRefs(store)
const triedToSave = ref(false)

onMounted(() => {
  void store.loadProducts()
  if (store.lines.length === 0) store.addLine()
})

const customerChoices = computed<UiComboboxOption<number>[]>(() =>
  customerOptions.value.map((c) => ({ value: c.id, label: c.name, description: c.company })),
)

const customerModel = computed({
  get: () => customer.value?.id ?? null,
  set: (id: number | null) => {
    const c: CustomerSummary | null = customerOptions.value.find((o) => o.id === id) ?? null
    store.selectCustomer(c)
  },
})

const productChoices = computed<UiSelectOption<number>[]>(() =>
  products.value.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` })),
)

function vatLabel(bps: number) {
  return `${bps / 100}%`
}

/** Inputs give strings; the domain gets integers or a clear error. */
function setQuantity(uid: number, raw: string | number) {
  const text = String(raw).trim()
  const n = Number(text)
  store.updateLine(uid, { quantity: text === '' || !Number.isFinite(n) ? Number.NaN : n })
}
/** Server 422 messages, mapped onto the fields they belong to (R3-03). */
function serverError(field: string): string | null {
  return fieldErrors.value[field]?.[0] ?? null
}
function lineServerError(index: number): string | null {
  const prefix = `lines.${index}.`
  const key = Object.keys(fieldErrors.value).find((k) => k.startsWith(prefix))
  return key ? (fieldErrors.value[key]?.[0] ?? null) : null
}
// messages without a field on screen go in the alert; the others are shown on their field
const serverMessages = computed(() => [
  ...new Set(Object.entries(fieldErrors.value).filter(([k]) => k !== 'customer_id' && !/^lines\.\d+\./.test(k)).flatMap(([, v]) => v)),
])

/** Removing a line must not drop keyboard focus to <body> (R3-09): focus the next line, else the previous, else "Add line". */
const addLineButton = ref<InstanceType<typeof UiButton> | null>(null)
async function removeLine(index: number, uid: number) {
  store.removeLine(uid)
  await nextTick()
  const selects = document.querySelectorAll<HTMLSelectElement>('[data-line-product]')
  const target = selects[Math.min(index, selects.length - 1)]
  if (target) target.focus()
  else (addLineButton.value?.$el as HTMLElement | undefined)?.focus()
}

async function onSave() {
  triedToSave.value = true
  await store.save() // success is announced once, by the live "Saved" alert
}

const addDisabled = computed(() => lines.value.length >= LIMITS.maxLines)
</script>

<template>
  <section aria-labelledby="qb-title" class="mx-auto flex max-w-5xl flex-col gap-6">
    <header class="flex flex-wrap items-baseline justify-between gap-2">
      <h1 id="qb-title" class="text-2xl font-semibold text-ink-900">New quote</h1>
      <p class="text-sm text-ink-600">Prices and VAT come from the catalogue. The server recalculates every total.</p>
    </header>

    <UiAlert v-if="productsError" tone="danger" title="Catalogue unavailable" live>
      {{ productsError }}
      <UiButton size="sm" variant="secondary" class="ms-2" @click="store.loadProducts()">Retry</UiButton>
    </UiAlert>

    <UiFormField v-slot="{ id, describedBy, invalid }" label="Customer" required :error="triedToSave && !customer ? 'Choose a customer.' : (serverError('customer_id') ?? customerError)">
      <UiCombobox
        :id="id"
        v-model="customerModel"
        :options="customerChoices"
        :loading="customerLoading"
        :described-by="describedBy"
        :invalid="invalid"
        :selected-label="customer?.name"
        placeholder="Search by name or company"
        empty-text="No matching customer"
        @search="store.searchCustomers"
      />
    </UiFormField>

    <fieldset class="flex flex-col gap-3">
      <legend class="mb-2 text-lg font-semibold text-ink-900">Lines</legend>
      <ol class="flex flex-col gap-3" aria-label="Quote lines">
        <li v-for="(line, i) in lines" :key="line.uid" class="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface p-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end">
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="`Product, line ${i + 1}`" :error="triedToSave && line.productId === null ? 'Choose a product.' : lineServerError(i)">
            <UiSelect :id="id" data-line-product :model-value="line.productId" :options="productChoices" placeholder="Choose a product" :described-by="describedBy" :invalid="invalid" @update:model-value="(v) => store.updateLine(line.uid, { productId: v })" />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="`Quantity, line ${i + 1}`" hint="1 to 9999" :error="Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 9999 ? null : 'Whole number from 1 to 9999'">
            <UiInput :id="id" type="number" inputmode="numeric" min="1" max="9999" step="1" :model-value="Number.isFinite(line.quantity) ? String(line.quantity) : ''" :described-by="describedBy" :invalid="invalid" @update:model-value="(v) => setQuantity(line.uid, v)" />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="`Discount %, line ${i + 1}`" :error="line.discountBps >= 0 && line.discountBps <= 10000 ? null : '0 to 100%, up to 2 decimals'">
            <PercentInput :id="id" :model-value="line.discountBps" :described-by="describedBy" :invalid="invalid" @update:model-value="(v) => store.updateLine(line.uid, { discountBps: v })" />
          </UiFormField>
          <div class="flex flex-col text-sm">
            <span class="text-ink-600">Net (VAT {{ line.productId !== null ? vatLabel(store.productsById.get(line.productId)?.vat_rate_bps ?? 0) : '–' }})</span>
            <Money v-if="store.lineTotalsByUid.get(line.uid)" :minor="store.lineTotalsByUid.get(line.uid)?.afterLineDiscount ?? 0" />
            <span v-else aria-hidden="true">–</span>
          </div>
          <UiButton variant="ghost" size="sm" :aria-label="`Remove line ${i + 1}`" @click="removeLine(i, line.uid)">Remove</UiButton>
        </li>
      </ol>
      <div>
        <UiButton ref="addLineButton" variant="secondary" :disabled="addDisabled" @click="store.addLine()">Add line</UiButton>
        <span v-if="addDisabled" class="ms-2 text-sm text-ink-600">Maximum {{ LIMITS.maxLines }} lines.</span>
      </div>
    </fieldset>

    <div class="grid gap-6 md:grid-cols-2">
      <UiFormField v-slot="{ id, describedBy, invalid }" label="Quote discount %" hint="Applied to the net amount, before VAT" :error="quoteDiscountBps >= 0 && quoteDiscountBps <= 10000 ? null : '0 to 100%, up to 2 decimals'">
        <PercentInput :id="id" :model-value="quoteDiscountBps" :described-by="describedBy" :invalid="invalid" @update:model-value="store.setQuoteDiscount" />
      </UiFormField>

      <div aria-live="polite" class="rounded-lg border border-border bg-surface-muted p-4">
        <h2 class="mb-2 font-semibold text-ink-900">Totals</h2>
        <dl v-if="totals.ok" class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <dt>Subtotal</dt><dd><Money :minor="totals.value.subtotal" /></dd>
          <dt>Quote discount</dt><dd><Money :minor="-totals.value.quoteDiscount" /></dd>
          <template v-for="g in totals.value.vatGroups" :key="g.rateBps">
            <dt>VAT {{ vatLabel(g.rateBps) }} on <Money :minor="g.taxable" /></dt><dd><Money :minor="g.vat" /></dd>
          </template>
          <dt class="font-semibold">Total</dt><dd><Money :minor="totals.value.total" strong /></dd>
        </dl>
        <p v-else class="text-sm text-danger-700">{{ totals.message }}</p>
      </div>
    </div>

    <UiAlert v-if="saveError" tone="danger" title="The quote was not saved" live>
      {{ saveError }}
      <ul v-if="serverMessages.length" class="mt-1 list-disc ps-5"><li v-for="m in serverMessages" :key="m">{{ m }}</li></ul>
    </UiAlert>
    <UiAlert v-else-if="triedToSave && problems.length" tone="warning" title="Before saving" live>
      <ul class="list-disc ps-5"><li v-for="p in problems" :key="p">{{ p }}</li></ul>
    </UiAlert>
    <UiAlert v-if="savedStale" tone="warning" title="Saved without your last change" live>
      Quote {{ savedStale.reference }} was saved as it was when you clicked Save. Save again to create a quote that includes your change.
    </UiAlert>
    <UiAlert v-if="saved" tone="success" title="Saved" live>Quote {{ saved.reference }} saved, total <Money :minor="saved.total_minor" />.</UiAlert>

    <div class="flex gap-3">
      <UiButton :loading="saving" @click="onSave">Save quote</UiButton>
      <UiButton variant="ghost" :disabled="saving" @click="store.reset(); store.addLine(); triedToSave = false">Start over</UiButton>
    </div>
  </section>
</template>
