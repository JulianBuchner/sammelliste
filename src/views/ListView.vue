<script setup lang="ts">
/** The list: a tap on an entry changes its state, everything else is in the sheet of the entry. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { STATES, type Entry, type EntryState } from '@shared/types'
import EntrySheet from '@/components/EntrySheet.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LoadState from '@/components/ui/LoadState.vue'
import MeterBar from '@/components/ui/MeterBar.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import SkeletonBlock from '@/components/ui/SkeletonBlock.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { t } from '@/i18n'
import { formatNumber } from '@/i18n/format'
import { stateOf, useListStore } from '@/list/store'
import { registerServiceWorker } from '@/serviceWorker'
import { useUiStore } from '@/stores/ui'

/** Fixed colours, always with their own icon. `path` is the word in the address. */
const LOOK = {
  grey: { kind: 'neutral', icon: 'circle', path: 'offen' },
  yellow: { kind: 'warning', icon: 'circle-half', path: 'niemand-da' },
  green: { kind: 'success', icon: 'circle-check', path: 'erledigt' },
} as const

const list = useListStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()

let stop = () => {}
onMounted(() => {
  stop = list.start()
  registerServiceWorker()
})
onBeforeUnmount(() => stop())

/* ---- Which entries ---- */

const show = computed<'all' | EntryState>({
  get: () => STATES.find((state) => LOOK[state].path === route.query.status) ?? 'all',
  set: (value) =>
    void router.replace({ query: value === 'all' ? {} : { status: LOOK[value].path } }),
})
const options = computed(() => [
  { value: 'all' as const, label: t('common.all') },
  ...STATES.map((value) => ({ value, label: t(`state.${value}`) })),
])

/** Touched since the switch was set: they stay, so nothing jumps away under the finger. */
const touched = ref(new Set<number>())
watch(show, () => touched.value.clear())

const shown = computed(() =>
  list.entries.filter(
    (entry) => show.value === 'all' || stateOf(entry) === show.value || touched.value.has(entry.id),
  ),
)
const count = (state: EntryState) => list.entries.filter((e) => stateOf(e) === state).length

function cycle(entry: Entry) {
  touched.value.add(entry.id)
  list.cycle(entry.id)
}

/* ---- New, edit, delete ---- */

const sheet = ref<{ open: boolean; entry: Entry | null }>({ open: false, entry: null })
/** The entry stays while the sheet closes, so its title does not change on the way out. */
const closeSheet = () => (sheet.value = { ...sheet.value, open: false })

function save(name: string) {
  const { entry } = sheet.value
  if (entry) list.rename(entry, name)
  else touched.value.add(list.add(name).id)
  closeSheet()
}

function remove() {
  const { id, name } = sheet.value.entry!
  closeSheet()
  ui.undoToast(t('list.deleted', { name }), list.remove(id), 'deleted')
}
</script>

<template>
  <div class="page page-centred">
    <Teleport v-if="list.entries.length" defer to="#header-switches">
      <SegmentedControl v-model="show" class="switch" :label="t('list.show')" :options="options" />
    </Teleport>

    <LoadState
      :ready="list.known"
      :error="list.error"
      :empty="!list.entries.length"
      @retry="list.sync()"
    >
      <template #loading><SkeletonBlock kind="rows" /></template>
      <template #empty>
        <EmptyState icon="list" :title="t('list.empty')" :text="t('list.emptyText')">
          <button
            type="button"
            class="btn btn-primary"
            @click="sheet = { open: true, entry: null }"
          >
            {{ t('list.new') }}
          </button>
        </EmptyState>
      </template>

      <header class="head">
        <strong class="num">
          {{
            t('list.progress', {
              done: formatNumber(count('green')),
              total: formatNumber(list.entries.length),
            })
          }}
        </strong>
        <div class="row-wrap counts">
          <StatusBadge
            v-for="state in STATES"
            :key="state"
            :kind="LOOK[state].kind"
            :icon="LOOK[state].icon"
          >
            {{ t(`state.${state}`) }} {{ formatNumber(count(state)) }}
          </StatusBadge>
        </div>
        <button
          type="button"
          class="btn btn-primary add"
          @click="sheet = { open: true, entry: null }"
        >
          <AppIcon name="plus" />
          {{ t('list.add') }}
        </button>
        <MeterBar
          class="meter"
          :value="count('green')"
          :max="list.entries.length"
          :label="t('list.progressLabel')"
          kind="success"
        />
        <!-- Keeps its line, so the list does not move under the finger. -->
        <p class="note small" role="status">
          <template v-if="list.failure">
            <AppIcon :name="list.unsent ? 'upload' : 'info'" :size="16" />
            {{ t(list.unsent ? 'list.unsent' : 'list.offline') }}
          </template>
        </p>
      </header>

      <ul v-if="shown.length" class="entries" role="list" :aria-label="t('list.label')">
        <li v-for="entry in shown" :key="entry.id" :class="`is-${stateOf(entry)}`">
          <button type="button" class="toggle" @click="cycle(entry)">
            <AppIcon :name="LOOK[stateOf(entry)].icon" :size="22" />
            <span class="name">{{ entry.name }}</span>
            <span class="state">{{ t(`state.${stateOf(entry)}`) }}</span>
          </button>
          <button
            type="button"
            class="btn btn-icon btn-ghost edit"
            aria-haspopup="dialog"
            :aria-label="t('list.editNamed', { name: entry.name })"
            @click="sheet = { open: true, entry }"
          >
            <AppIcon name="edit" :size="18" />
          </button>
        </li>
      </ul>
      <EmptyState v-else icon="list" :title="t('list.noneInState')">
        <button type="button" class="btn btn-primary" @click="show = 'all'">
          {{ t('list.showAll') }}
        </button>
      </EmptyState>
    </LoadState>

    <EntrySheet
      :open="sheet.open"
      :entry="sheet.entry"
      @close="closeSheet"
      @save="save"
      @remove="remove"
    />
  </div>
</template>

<style scoped>
.page {
  gap: var(--space-2);
}

.head {
  display: grid;
  grid-template:
    'title add' auto
    'counts counts' auto
    'meter meter' auto
    'note note' auto / minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3) var(--space-4);
}

.num {
  grid-area: title;
  font-size: var(--fs-2xl);
}

.counts {
  grid-area: counts;
}

.add {
  grid-area: add;
}

.meter {
  grid-area: meter;
}

.note {
  grid-area: note;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 20px;
  margin-top: calc(-1 * var(--space-2));
  color: var(--warning-ink);
}

/* As many columns as fit, read from top to bottom. */
.entries {
  columns: 320px;
  column-gap: var(--space-7);
}

.entries li {
  position: relative;
  display: flex;
  align-items: center;
  break-inside: avoid;
  border-bottom: 1px solid var(--divider);
}

.toggle {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  min-height: 52px;
  padding: var(--space-2) 0;
  border: 0;
  background: transparent;
  color: var(--muted);
  text-align: left;
}

.toggle .icon {
  flex: none;
}

.name {
  flex: 1;
  min-width: 0;
  color: var(--text);
  overflow-wrap: anywhere;
}

.state {
  flex: none;
  /* As wide as the longest word: a tap must not break the name into a second line. */
  min-width: 76px;
  text-align: right;
  font-size: var(--fs-sm);
}

.is-yellow .toggle {
  color: var(--warning-ink);
}

.is-green .toggle {
  color: var(--success-ink);
}

.is-green .name {
  color: var(--muted);
}

.edit {
  flex: none;
  /* The icon, not its touch area, ends with the line. */
  margin-right: -13px;
  color: var(--muted);
}

.switch {
  flex: 1 1 100%;
}

@media (hover: hover) {
  /* The ground goes on beyond the text at both ends. */
  .entries li:hover::before {
    content: '';
    position: absolute;
    inset: 0 calc(-1 * var(--space-3));
    background: var(--hover);
    pointer-events: none;
  }
}

@media (min-width: 640px) {
  .head {
    grid-template:
      'title counts add' auto
      'meter meter meter' auto
      'note note note' auto / auto minmax(0, 1fr) auto;
  }

  .switch {
    flex: 0 1 460px;
  }
}
</style>
