<template>
  <div class="page">
    <h1 class="fr-h3">Datastores</h1>

    <section class="panel">
      <div class="row">
        <button class="fr-btn fr-btn--secondary" @click="listDatastores" :disabled="loading">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate">Nouveau</button>
      </div>
    </section>

    <section v-if="datastores.length || editing !== null" class="panel">
      <h2 class="fr-h6">Datastores existants</h2>
      <div v-for="ds in datastores" :key="ds._id" class="config-item">
        <div class="config-item__header">
          <span><strong>{{ ds.name }}</strong> ({{ ds._id }})</span>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadDatastore(ds._id)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteDatastore(ds._id)">Supprimer</button>
          </div>
        </div>
        <div v-if="editingId === ds._id" class="config-item__edit">
          <JsonEditor v-model="editing" :rows="20">
            <template #actions="{ parsedJson, isValid }">
              <button class="fr-btn" @click="updateDatastore(parsedJson)" :disabled="!isValid || loading">
                Mettre à jour (PATCH)
              </button>
              <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
            </template>
          </JsonEditor>
        </div>
      </div>
    </section>

    <section v-if="editing !== null && !editingId" class="panel">
      <h2 class="fr-h6">Nouveau datastore</h2>
      <div class="form-grid fr-mb-2w">
        <label class="fr-label">Communauté <span style="color:var(--error-425-625)">*</span></label>
        <select :value="editing.community" @change="e => onCommunityChange(e.target.value)" class="fr-select">
          <option value="">— Choisir une communauté —</option>
          <option v-for="c in availableCommunities" :key="c._id" :value="c._id">{{ c.name }} ({{ c.technical_name }})</option>
        </select>
        <p v-if="!availableCommunities.length" class="fr-error-text">
          Aucune communauté disponible — <router-link to="/communities">en créer une</router-link> d'abord.
        </p>
      </div>
      <JsonEditor v-model="editing" :rows="20">
        <template #actions="{ parsedJson, isValid }">
          <button class="fr-btn" @click="createDatastore(parsedJson)" :disabled="!isValid || !editing.community || loading">
            Créer (POST)
          </button>
          <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
        </template>
      </JsonEditor>
    </section>

    <div v-if="response" class="fr-alert fr-mt-2w" :class="response.ok ? 'fr-alert--success' : 'fr-alert--error'">
      <h3 class="fr-alert__title">{{ response.status }}</h3>
      <pre class="json-pre">{{ JSON.stringify(response.data, null, 2) }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api/client'
import JsonEditor from '../components/JsonEditor.vue'

const datastores = ref([])
const availableCommunities = ref([])
const editing = ref(null)
const editingId = ref(null)
const response = ref(null)
const loading = ref(false)

onMounted(listDatastores)

async function listDatastores() {
  loading.value = true
  response.value = null
  const res = await api.get('/administrator/datastores?limit=1000')
  loading.value = false
  if (res.ok) {
    datastores.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

function extractId(v) {
  if (!v) return null
  return typeof v === 'string' ? v : (v._id ?? v.id ?? null)
}

function toUpdateDto(ds) {
  const dto = {}
  if ('active' in ds) dto.active = ds.active
  if ('sharings' in ds) dto.sharings = ds.sharings
  if ('metadata_file_identifier_prefix' in ds) dto.metadata_file_identifier_prefix = ds.metadata_file_identifier_prefix
  if ('configuration_layer_name_prefix' in ds) dto.configuration_layer_name_prefix = ds.configuration_layer_name_prefix
  dto.processings = (ds.processings ?? []).map(extractId)
  dto.checks = (ds.checks ?? []).map(extractId)
  dto.endpoints = (ds.endpoints ?? []).map(e => ({ endpoint: extractId(e.endpoint), quota: e.quota }))
  if (ds.storages) {
    dto.storages = {}
    if (ds.storages.data)
      dto.storages.data = ds.storages.data.map(s => ({ storage: extractId(s.storage), quota: s.quota }))
    if (ds.storages.uploads)
      dto.storages.uploads = { storage: extractId(ds.storages.uploads.storage), quota: ds.storages.uploads.quota }
    if (ds.storages.annexes)
      dto.storages.annexes = { storage: extractId(ds.storages.annexes.storage), quota: ds.storages.annexes.quota }
  }
  return dto
}

async function loadDatastore(id) {
  loading.value = true
  const res = await api.get(`/administrator/datastores/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    editing.value = toUpdateDto(res.data)
  } else {
    response.value = res
  }
}

async function startCreate() {
  editingId.value = null
  loading.value = true

  const [commRes, storRes, epRes, procRes, checkRes] = await Promise.all([
    api.get('/administrator/communities?limit=1000'),
    api.get('/administrator/storages?limit=1000'),
    api.get('/administrator/endpoints?limit=1000'),
    api.get('/administrator/processings?limit=1000'),
    api.get('/administrator/checks?limit=1000'),
  ])

  loading.value = false

  const list = (res) => Array.isArray(res.data) ? res.data : (res.data?.list ?? [])

  availableCommunities.value = list(commRes)
  const communityId = availableCommunities.value[0]?._id ?? ''

  const storages = list(storRes)
  const firstStorage = storages[0]?._id ?? null

  editing.value = {
    community: communityId,
    storages: {
      data: [{ quota: 10000000000, storage: firstStorage }],
      uploads: { quota: 10000000000, storage: firstStorage },
      annexes: { quota: 10000000000, storage: firstStorage },
    },
    endpoints: epRes.ok && list(epRes).length
      ? [{ quota: 100, endpoint: list(epRes)[0]._id }]
      : [],
    processings: procRes.ok ? list(procRes).map(p => p._id) : [],
    checks: checkRes.ok ? list(checkRes).map(c => c._id) : [],
    metadata_file_identifier_prefix: '',
    configuration_layer_name_prefix: '',
    sharings: true,
  }
}

function onCommunityChange(id) {
  editing.value = { ...editing.value, community: id }
}

function cancelEdit() {
  editing.value = null
  editingId.value = null
}

async function createDatastore(body) {
  loading.value = true
  response.value = await api.post('/administrator/datastores', body)
  loading.value = false
  if (response.value.ok) {
    editing.value = null
    await listDatastores()
  }
}

async function updateDatastore(body) {
  loading.value = true
  response.value = await api.patch(`/administrator/datastores/${editingId.value}`, body)
  loading.value = false
}

async function deleteDatastore(id) {
  if (!confirm(`Supprimer le datastore ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/administrator/datastores/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listDatastores()
  }
}
</script>
