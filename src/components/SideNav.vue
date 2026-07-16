<template>
  <div class="app-sidemenu">
    <nav class="fr-sidemenu" aria-label="Navigation">
      <div class="fr-sidemenu__inner">
        <div
          v-for="group in NAV_GROUPS"
          :key="group.label"
          class="fr-sidemenu__item"
        >
          <button
            class="fr-sidemenu__btn"
            :aria-expanded="openGroups.has(group.label) ? 'true' : 'false'"
            @click="toggle(group.label)"
          >
            {{ group.label }}
          </button>
          <div v-show="openGroups.has(group.label)">
            <ul class="fr-sidemenu__list">
              <li
                v-for="link in group.links"
                :key="link.to"
                class="fr-sidemenu__item"
              >
                <RouterLink
                  class="fr-sidemenu__link"
                  :to="link.to"
                  :aria-current="route.path === link.to ? 'page' : undefined"
                >
                  {{ link.label }}
                </RouterLink>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </nav>
  </div>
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
