<script setup lang="ts" generic="T extends { id: number }">
/**
 * Long list in groups, one per day or month. The heading of a group stays at the top while its rows
 * scroll by. The rows are `.list-row` links or blocks; from 1024 px on the page gives them columns.
 *
 *   <GroupedList :groups="groups">
 *     <template #default="{ item }"><RouterLink class="list-row" …>…</RouterLink></template>
 *   </GroupedList>
 */
export interface Group<Item> {
  key: string
  label: string
  /** Sum of the group, at the right end of its heading. */
  note?: string
  items: Item[]
}

defineProps<{ groups: Group<T>[] }>()
</script>

<template>
  <div class="groups">
    <section v-for="group in groups" :key="group.key" :aria-labelledby="`group-${group.key}`">
      <header class="head">
        <h2 :id="`group-${group.key}`">{{ group.label }}</h2>
        <span v-if="group.note" class="muted small tabular">{{ group.note }}</span>
      </header>
      <ul class="list list-divided" role="list">
        <li v-for="item in group.items" :key="item.id"><slot :item="item" /></li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.groups {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

/* Heading and rows go 12 px beyond the text, like the rows of a table. */
.head,
.list :slotted(.list-row) {
  margin-inline: calc(-1 * var(--space-3));
  padding-inline: var(--space-3);
}

.head {
  position: sticky;
  /* Below the header of the frame. Where the frame does not say how high that is, it scrolls away. */
  top: var(--sticky-top, -100px);
  z-index: 1;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  padding-block: var(--space-2);
  background: var(--ground);
}

.head h2 {
  font-size: var(--fs-md);
}

@media (hover: hover) {
  .list :slotted(a.list-row:hover) {
    background: var(--hover);
    color: var(--text);
  }
}
</style>
