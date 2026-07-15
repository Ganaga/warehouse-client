<template>
  <nav class="sidenav">
    <div v-for="group in NAV_GROUPS" :key="group.label" class="sidenav__group">
      <button
        class="sidenav__group-toggle"
        :class="{ 'is-open': openGroups.has(group.label) }"
        @click="toggle(group.label)"
      >
        <span class="sidenav__chevron">{{ openGroups.has(group.label) ? '▾' : '▸' }}</span>
        {{ group.label }}
      </button>
      <div v-show="openGroups.has(group.label)" class="sidenav__links">
        <RouterLink
          v-for="link in group.links"
          :key="link.to"
          :to="link.to"
          class="sidenav__link"
        >
          {{ link.label }}
        </RouterLink>
      </div>
    </div>
  </nav>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { NAV_GROUPS } from '../router/nav.js'

const route = useRoute()

const openGroups = ref(new Set(
  NAV_GROUPS
    .filter(g => g.links.some(l => route.path.startsWith(l.to)))
    .map(g => g.label)
))

if (openGroups.value.size === 0 && NAV_GROUPS.length > 0) {
  openGroups.value.add(NAV_GROUPS[0].label)
}

function toggle(label) {
  if (openGroups.value.has(label)) {
    openGroups.value.delete(label)
  } else {
    openGroups.value.add(label)
  }
}
</script>
