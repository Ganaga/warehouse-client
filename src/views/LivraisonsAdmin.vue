<template>
  <div class="page">
    <h1 class="fr-h3">Livraisons (admin)</h1>

    <section class="panel">
      <div class="row">
        <DatastoreSelect v-model="filterDatastoreId" />
        <button class="fr-btn fr-btn--secondary" @click="listUploads" :disabled="loading">Rafraîchir</button>
      </div>
    </section>

    <section v-if="uploads.length" class="panel">
      <h2 class="fr-h6">Livraisons</h2>
      <div v-for="u in uploads" :key="u._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ u.name }}</strong>
            <span class="config-item__meta">
              {{ u._id }} · datastore {{ u.datastore }} · {{ u.status }}
            </span>
          </div>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadUpload(u._id)">Détails</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteUpload(u._id, u.datastore)" :disabled="loading">Supprimer</button>
          </div>
        </div>
      </div>
    </section>

    <section v-else-if="!loading" class="panel">
      <p class="text-muted">Aucune livraison.</p>
    </section>

    <!-- Détail -->
    <section v-if="detail !== null" class="panel">
      <h2 class="fr-h6">Détail — {{ detailId }}</h2>
      <pre class="json-pre">{{ JSON.stringify(detail, null, 2) }}</pre>
      <button class="fr-btn fr-btn--secondary fr-mt-2w" @click="detail = null">Fermer</button>
    </section>

    <!-- Réponse API -->
    <div v-if="response" class="fr-alert fr-mt-2w" :class="response.ok ? 'fr-alert--success' : 'fr-alert--error'">
      <h3 class="fr-alert__title">{{ response.status }}</h3>
      <pre class="json-pre">{{ JSON.stringify(response.data, null, 2) }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api/client'
import DatastoreSelect from '../components/DatastoreSelect.vue'

const filterDatastoreId = ref('')
const uploads = ref([])
const loading = ref(false)
const response = ref(null)

const detail = ref(null)
const detailId = ref(null)

onMounted(listUploads)

async function listUploads() {
  loading.value = true
  response.value = null
  const query = filterDatastoreId.value ? `?datastore=${filterDatastoreId.value}&limit=1000` : '?limit=1000'
  const res = await api.get(`/administrator/uploads${query}`)
  loading.value = false
  if (res.ok) {
    uploads.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function deleteUpload(id, datastoreId) {
  if (!confirm(`Supprimer définitivement la livraison ${id} ?`)) return
  loading.value = true

  const upload = uploads.value.find(u => u._id === id)
  if (upload?.status === 'CHECKING') {
    const exRes = await api.get(`/datastores/${datastoreId}/checks/executions?upload=${id}&limit=1000`)
    if (exRes.ok) {
      const executions = Array.isArray(exRes.data) ? exRes.data : (exRes.data?.list ?? [])
      for (const ex of executions) {
        await api.delete(`/datastores/${datastoreId}/checks/executions/${ex._id}`)
      }
    }
    await api.post(`/datastores/${datastoreId}/uploads/${id}/close`)
  } else if (upload?.status === 'OPEN') {
    const closeRes = await api.post(`/datastores/${datastoreId}/uploads/${id}/close`)
    if (!closeRes.ok) {
      response.value = closeRes
      loading.value = false
      return
    }
  }

  response.value = await api.delete(`/datastores/${datastoreId}/uploads/${id}`)
  if (response.value.ok) {
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 500))
      const check = await api.get(`/administrator/uploads/${id}`)
      if (!check.ok || check.data?.status === 'DELETED') break
    }
    await listUploads()
  }
  loading.value = false
}

async function loadUpload(id) {
  loading.value = true
  const res = await api.get(`/administrator/uploads/${id}`)
  loading.value = false
  if (res.ok) {
    detailId.value = id
    detail.value = res.data
  } else {
    response.value = res
  }
}
</script>
