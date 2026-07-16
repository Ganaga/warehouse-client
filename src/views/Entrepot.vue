<template>
  <div class="page">
    <h1 class="fr-h3">Entrepôt</h1>

    <section class="panel">
      <div class="row">
        <button class="fr-btn fr-btn--secondary" @click="load" :disabled="loading">Rafraîchir</button>
        <span v-if="loading" class="text-muted">Chargement…</span>
      </div>
    </section>

    <div v-if="error" class="fr-alert fr-alert--error fr-mt-2w">
      <p>{{ error }}</p>
    </div>

    <section v-for="ds in datastores" :key="ds.id" class="panel">
      <div class="entrepot-header" @click="toggle(ds.id)">
        <span>{{ open.has(ds.id) ? '▾' : '▸' }}</span>
        <strong>{{ ds.name }}</strong>
        <span class="config-item__meta">{{ ds.id }}</span>
        <span v-if="ds.loading" class="text-muted" style="margin-left: auto">Chargement…</span>
        <span v-else-if="ds.error" class="fr-error-text" style="margin-left: auto">{{ ds.error }}</span>
      </div>
      <div v-show="open.has(ds.id)" class="entrepot-detail">
        <pre v-if="ds.detail" class="json-pre">{{ JSON.stringify(ds.detail, null, 2) }}</pre>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api/client'

const datastores = ref([])
const open = ref(new Set())
const loading = ref(false)
const error = ref(null)

onMounted(load)

async function load() {
  loading.value = true
  error.value = null
  open.value = new Set()

  const res = await api.get('/administrator/datastores?limit=1000')
  loading.value = false

  if (!res.ok) {
    error.value = `${res.status} — ${JSON.stringify(res.data)}`
    return
  }

  const list = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])

  datastores.value = list.map(ds => ({
    id: ds._id,
    name: ds.name,
    detail: null,
    loading: false,
    error: null,
  }))

  await Promise.all(datastores.value.map(loadDetail))
}

async function loadDetail(ds) {
  ds.loading = true
  const res = await api.get(`/datastores/${ds.id}`)
  ds.loading = false
  if (res.ok) ds.detail = res.data
  else ds.error = `${res.status}`
}

function toggle(id) {
  if (open.value.has(id)) {
    open.value.delete(id)
  } else {
    open.value.add(id)
  }
}
</script>
