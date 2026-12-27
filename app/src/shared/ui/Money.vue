<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '@/shared/domain/money'

const props = defineProps<{ minor: number; strong?: boolean }>()
const text = computed(() => formatMoney(props.minor))
</script>

<template>
  <span class="tabular-nums whitespace-nowrap" :class="strong && 'font-semibold'">{{ text }}</span>
</template>
