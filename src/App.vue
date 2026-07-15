<template>
  <NavBar />
  <div class="layout">
    <SideNav />
    <main class="main-content">
      <RouterView />
    </main>
  </div>
</template>

<script setup>
import NavBar from './components/NavBar.vue'
import SideNav from './components/SideNav.vue'
</script>
