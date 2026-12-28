<script setup lang="ts">
/** Search field with its icon, at most 720 px wide. */
import { t } from '@/i18n'
import AppIcon from './AppIcon.vue'

const model = defineModel<string>({ required: true })
defineProps<{ label: string }>()
</script>

<template>
  <div class="search-field" role="search">
    <AppIcon name="search" :size="18" />
    <input
      v-model="model"
      type="search"
      :placeholder="t('common.search')"
      :aria-label="label"
      autocomplete="off"
      enterkeyhint="search"
    />
  </div>
</template>
