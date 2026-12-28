<script setup lang="ts">
/** Placeholder while loading, in the shape of what comes: rows, tiles or boxes. */
import { t } from '@/i18n'

withDefaults(defineProps<{ kind?: 'rows' | 'tiles' | 'boxes'; count?: number }>(), {
  kind: 'rows',
  count: 6,
})

const GRID = { rows: 'stack', tiles: 'tile-grid', boxes: 'box-grid' }
</script>

<template>
  <div :class="GRID[kind]" role="status" :aria-label="t('common.loading')">
    <div v-for="i in count" :key="i" class="skeleton" :class="`is-${kind}`"></div>
  </div>
</template>

<style scoped>
.is-rows {
  height: var(--touch);
  border-radius: var(--radius-sm);
}

.is-tiles {
  aspect-ratio: 3 / 4;
  border-radius: var(--radius-lg);
}

.is-boxes {
  height: 180px;
  border-radius: var(--radius-lg);
}
</style>
