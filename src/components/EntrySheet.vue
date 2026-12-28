<script setup lang="ts">
/** The form of the list: a new entry, or the name of one that is there. */
import { computed, ref, watch } from 'vue'
import { LIMITS, type Entry, type FieldError } from '@shared/types'
import AppIcon from '@/components/ui/AppIcon.vue'
import FormField from '@/components/ui/FormField.vue'
import FormSheet from '@/components/ui/FormSheet.vue'
import { t } from '@/i18n'

const props = defineProps<{
  open: boolean
  /** null = a new one */
  entry: Entry | null
}>()
const emit = defineEmits<{ close: []; save: [name: string]; remove: [] }>()

const name = ref('')
const errors = ref<Record<string, FieldError>>({})
const dirty = computed(() => name.value !== (props.entry?.name ?? ''))

watch(
  () => props.open,
  (open) => {
    if (!open) return
    name.value = props.entry?.name ?? ''
    errors.value = {}
  },
)

function save() {
  const text = name.value.trim()
  if (text) emit('save', text)
  else errors.value = { name: 'required' }
}
</script>

<template>
  <FormSheet
    :open="open"
    :title="t(entry ? 'list.edit' : 'list.new')"
    :dirty="dirty"
    :errors="errors"
    @close="emit('close')"
    @save="save"
  >
    <FormField v-slot="f" class="is-wide" :label="t('list.name')" :error="errors.name">
      <input
        v-bind="f"
        v-model="name"
        class="input"
        autofocus
        autocomplete="off"
        enterkeyhint="done"
        :maxlength="LIMITS.name"
        :placeholder="t('list.namePlaceholder')"
      />
    </FormField>
    <template v-if="entry" #danger>
      <button type="button" class="btn btn-danger-ghost" @click="emit('remove')">
        <AppIcon name="trash" />
        {{ t('common.delete') }}
      </button>
    </template>
  </FormSheet>
</template>
