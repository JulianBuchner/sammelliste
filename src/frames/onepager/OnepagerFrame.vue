<script setup lang="ts">
/**
 * Frame of a one-pager: header and the page below it. The page teleports its own switches into the
 * header: `<Teleport defer to="#header-switches">`.
 */
import AppHeader from './AppHeader.vue'
</script>

<template>
  <AppHeader />
  <main id="main" tabindex="-1">
    <RouterView />
  </main>
</template>

<style scoped>
main {
  outline: none;
}
</style>
