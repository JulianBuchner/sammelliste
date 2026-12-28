<script setup lang="ts">
/**
 * Sticky header: mark and name, the switches of the page (a second row on phones), and at the right
 * end settings and hub. Same centred column as the page (`.page-centred`).
 */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppName from '@/components/shell/AppName.vue'
import HubLink from '@/components/shell/HubLink.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'
import SettingsDialog from './SettingsDialog.vue'

const route = useRoute()
/** The path of the frame, `/` in an app that is only a one-pager. */
const home = computed(() => route.matched[0]?.path || '/')
const settingsOpen = ref(false)
</script>

<template>
  <header class="app-header">
    <div class="inner">
      <h1 class="name"><AppName :to="home" /></h1>
      <div id="header-switches" class="switches"></div>
      <div class="actions">
        <button
          type="button"
          class="btn btn-icon btn-ghost"
          :aria-label="t('settings.title')"
          :title="t('settings.title')"
          @click="settingsOpen = true"
        >
          <AppIcon name="settings" />
        </button>
        <HubLink class="btn btn-ghost hub" :title="t('nav.hub')">
          <AppIcon name="hub" />
          <span>Hub</span>
        </HubLink>
      </div>
    </div>
  </header>
  <SettingsDialog :open="settingsOpen" @close="settingsOpen = false" />
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: var(--z-header);
  border-bottom: 1px solid var(--border);
  background: color-mix(in oklab, var(--bg) 88%, transparent);
  backdrop-filter: blur(10px);
}

.inner {
  display: grid;
  grid-template:
    'name actions' auto
    'switches switches' auto / minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px var(--space-6);
  max-width: var(--content-max);
  min-height: var(--header-h);
  margin: 0 auto;
  padding: 8px var(--gutter);
}

.name {
  grid-area: name;
  min-width: 0;
}

.switches {
  grid-area: switches;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  min-width: 0;
}

.switches:empty {
  display: none;
}

.actions {
  grid-area: actions;
  display: flex;
  margin-right: calc(-1 * var(--space-3));
  color: var(--text-2);
}

.hub {
  padding: 0 var(--space-3);
}

@media (min-width: 1024px) {
  .inner {
    grid-template: 'name switches actions' auto / auto minmax(0, 1fr) auto;
  }
}
</style>
