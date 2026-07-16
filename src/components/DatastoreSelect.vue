<template>
  <select class="fr-select" :value="modelValue" @change="$emit('update:modelValue', $event.target.value)" :disabled="loading">
    <option value="">— Choisir un datastore —</option>
    <option v-for="ds in datastores" :key="ds._id" :value="ds._id">
      {{ ds.name }} — {{ ds._id }}
    </option>
  </select>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api/client'

defineProps({ modelValue: { type: String, default: '' } })
defineEmits(['update:modelValue'])

const datastores = ref([])
const loading = ref(false)

onMounted(async () => {
  loading.value = true
  const res = await api.get('/administrator/datastores?limit=1000')
  loading.value = false
  if (res.ok) {
    datastores.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  }
})
</script>
