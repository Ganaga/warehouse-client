<template>
  <div class="page">
    <h1 class="fr-h3">Données stockées</h1>

    <section class="panel">
      <div class="row">
        <DatastoreSelect v-model="filterDatastoreId" />
        <button class="fr-btn fr-btn--secondary" @click="listData" :disabled="loading || !filterDatastoreId">Rafraîchir</button>
        <button class="fr-btn" @click="showCreate = !showCreate" :disabled="!filterDatastoreId">
          {{ showCreate ? 'Annuler' : 'Nouveau' }}
        </button>
      </div>
    </section>

    <!-- Création -->
    <section v-if="showCreate && filterDatastoreId" class="panel">
      <h2 class="fr-h6">Nouvelle donnée stockée</h2>
      <div class="form-grid">
        <label class="fr-label">Nom *</label>
        <input v-model="form.name" class="fr-input" placeholder="nom de la donnée" />

        <label class="fr-label">Type *</label>
        <select v-model="form.type" class="fr-select">
          <option value="">— Choisir un type —</option>
          <option v-for="t in STORED_DATA_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>

        <label class="fr-label">UUID du stockage *</label>
        <input v-model="form.storage" class="fr-input" placeholder="UUID du stockage (voir page Stockages)" />

        <label class="fr-label">SRS</label>
        <input v-model="form.srs" class="fr-input" placeholder="EPSG:4326" />

        <label class="fr-label">Description</label>
        <input v-model="form.description" class="fr-input" />
      </div>
      <div class="fr-mt-2w">
        <button class="fr-btn" @click="createData" :disabled="!canCreate || loading">Créer</button>
      </div>
    </section>

    <!-- Message si pas de datastore -->
    <section v-if="!filterDatastoreId" class="panel">
      <p class="text-muted">Sélectionnez un datastore pour afficher les données stockées.</p>
    </section>

    <!-- Liste -->
    <section v-else-if="visibleData.length" class="panel">
      <h2 class="fr-h6">Données stockées</h2>
      <div v-for="sd in visibleData" :key="sd._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ sd.name }}</strong>
            <span class="fr-badge fr-ml-1w">{{ sd.type }}</span>
            <span class="config-item__meta">
              {{ sd._id }}
              <template v-if="sd.status"> · {{ sd.status }}</template>
              <template v-if="sd.srs"> · {{ sd.srs }}</template>
              <template v-if="sd.size"> · {{ formatSize(sd.size) }}</template>
            </span>
          </div>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadData(sd._id)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteData(sd._id)" :disabled="loading">Supprimer</button>
          </div>
        </div>

        <!-- Formulaire d'édition inline -->
        <div v-if="editingId === sd._id" class="config-item__edit">
          <div class="form-grid">
            <label class="fr-label">Nom</label>
            <input v-model="editForm.name" class="fr-input" />

            <label class="fr-label">Description</label>
            <input v-model="editForm.description" class="fr-input" />

            <label class="fr-label">Ouvert</label>
            <select v-model="editForm.open" class="fr-select">
              <option :value="true">Oui</option>
              <option :value="false">Non</option>
            </select>
          </div>
          <div class="row fr-mt-2w">
            <button class="fr-btn" @click="updateData" :disabled="loading">Mettre à jour (PATCH)</button>
            <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
          </div>
        </div>
      </div>
    </section>

    <section v-else-if="filterDatastoreId && !loading" class="panel">
      <p class="text-muted">Aucune donnée stockée.</p>
    </section>

    <!-- Réponse API -->
    <div v-if="response" class="fr-alert fr-mt-2w" :class="response.ok ? 'fr-alert--success' : 'fr-alert--error'">
      <h3 class="fr-alert__title">{{ response.status }}</h3>
      <pre class="json-pre">{{ JSON.stringify(response.data, null, 2) }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { api } from '../api/client'
import DatastoreSelect from '../components/DatastoreSelect.vue'

const STORED_DATA_TYPES = [
  'VECTOR-DB',
  'ARCHIVE',
  'ROK4-PYRAMID-RASTER',
  'ROK4-PYRAMID-VECTOR',
  'GRAPH-DB',
  'GRAPH-OSRM',
  'GRAPH-VALHALLA',
  'INDEX',
  'PYRAMID-3D-COPC',
  'PYRAMID-3D-EPT',
]

const filterDatastoreId = ref('')
const storedData = ref([])
const loading = ref(false)
const response = ref(null)

const showCreate = ref(false)
const form = ref({ name: '', type: '', storage: '', srs: '', description: '' })

const editingId = ref(null)
const editForm = ref({ name: '', description: '', open: false })

const visibleData = computed(() => storedData.value.filter(sd => sd.status !== 'DELETED'))

const canCreate = computed(() =>
  form.value.name && form.value.type && form.value.storage
)

watch(filterDatastoreId, () => {
  storedData.value = []
  editingId.value = null
  showCreate.value = false
  response.value = null
  if (filterDatastoreId.value) listData()
})

async function listData() {
  if (!filterDatastoreId.value) return
  loading.value = true
  response.value = null
  const res = await api.get(`/datastores/${filterDatastoreId.value}/stored_data?limit=1000`)
  loading.value = false
  if (res.ok) {
    storedData.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function createData() {
  loading.value = true
  response.value = null
  const body = {
    datastore: filterDatastoreId.value,
    name: form.value.name,
    type: form.value.type,
    storage: form.value.storage,
  }
  if (form.value.srs) body.srs = form.value.srs
  if (form.value.description) body.description = form.value.description

  const res = await api.post('/technical/stored_data', body)
  loading.value = false
  response.value = res
  if (res.ok) {
    form.value = { name: '', type: '', storage: '', srs: '', description: '' }
    showCreate.value = false
    await listData()
  }
}

async function loadData(id) {
  if (editingId.value === id) { cancelEdit(); return }
  loading.value = true
  const res = await api.get(`/datastores/${filterDatastoreId.value}/stored_data/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    editForm.value = {
      name: res.data.name ?? '',
      description: res.data.description ?? '',
      open: res.data.open ?? false,
    }
  } else {
    response.value = res
  }
}

function cancelEdit() {
  editingId.value = null
}

async function updateData() {
  if (!editingId.value) return
  loading.value = true
  response.value = null
  const body = {
    name: editForm.value.name,
    description: editForm.value.description,
    open: editForm.value.open,
  }
  const res = await api.patch(`/datastores/${filterDatastoreId.value}/stored_data/${editingId.value}`, body)
  loading.value = false
  response.value = res
  if (res.ok) {
    cancelEdit()
    await listData()
  }
}

async function deleteData(id) {
  if (!confirm(`Supprimer la donnée stockée ${id} ?`)) return
  loading.value = true
  response.value = null
  const res = await api.delete(`/datastores/${filterDatastoreId.value}/stored_data/${id}`)
  response.value = res
  if (res.ok) {
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 500))
      const check = await api.get(`/datastores/${filterDatastoreId.value}/stored_data/${id}`)
      if (!check.ok || check.data?.status === 'DELETED') break
    }
    await listData()
  }
  loading.value = false
}

function formatSize(bytes) {
  if (!bytes) return '0 o'
  const units = ['o', 'Ko', 'Mo', 'Go', 'To']
  let i = 0
  let v = bytes
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++ }
  return `${v.toFixed(1)} ${units[i]}`
}
</script>
