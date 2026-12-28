<script setup lang="ts">
/** One key figure: label, big number, optional explanation. A box of its own in a `.stat-grid`. */
defineProps<{ label: string; value: string; hint?: string }>()
</script>

<template>
  <div class="card stat">
    <span class="muted small">{{ label }}</span>
    <strong class="num">{{ value }}</strong>
    <span v-if="hint" class="muted xsmall">{{ hint }}</span>
  </div>
</template>

<style scoped>
.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.num {
  font-size: var(--fs-3xl);
  line-height: 1.2;
}
</style>
