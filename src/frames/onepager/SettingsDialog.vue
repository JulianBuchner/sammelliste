<script setup lang="ts">
/** The settings of a one-pager: a dialog, on phones a sheet from below. */
import AppSettings from '@/components/settings/AppSettings.vue'
import BaseSheet from '@/components/ui/BaseSheet.vue'
import { t } from '@/i18n'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <BaseSheet :open="open" :title="t('settings.title')" @close="emit('close')">
    <AppSettings />
    <!-- Settings of the app itself follow here, one <SettingRow> each. -->
  </BaseSheet>
</template>
