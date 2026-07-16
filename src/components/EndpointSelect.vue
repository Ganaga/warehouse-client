<template>
  <select class="fr-select" :value="modelValue" @change="$emit('update:modelValue', $event.target.value)" :disabled="loading">
    <option value="">— Choisir un endpoint —</option>
    <option v-for="ep in endpoints" :key="ep._id" :value="ep._id">
      {{ ep.name }}{{ ep.type ? ` (${ep.type})` : '' }} — {{ ep._id }}
    </option>
  </select>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api/client'

defineProps({ modelValue: { type: String, default: '' } })
defineEmits(['update:modelValue'])

const endpoints = ref([])
const loading = ref(false)

onMounted(async () => {
  loading.value = true
  const res = await api.get('/administrator/endpoints?limit=1000')
  loading.value = false
  if (res.ok) {
    endpoints.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  }
})
</script>
