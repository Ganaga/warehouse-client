<template>
  <div class="page">
    <h1 class="fr-h3">Endpoints</h1>

    <section class="panel">
      <div class="row">
        <button class="fr-btn fr-btn--secondary" @click="listEndpoints" :disabled="loading">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate">Nouveau</button>
      </div>
    </section>

    <section v-if="endpoints.length || editing !== null" class="panel">
      <h2 class="fr-h6">Endpoints existants</h2>
      <div v-for="ep in endpoints" :key="ep._id" class="config-item">
        <div class="config-item__header">
          <span><strong>{{ ep.name }}</strong> ({{ ep._id }})</span>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadEndpoint(ep._id)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteEndpoint(ep._id)">Supprimer</button>
          </div>
        </div>
        <div v-if="editingId === ep._id" class="config-item__edit">
          <JsonEditor v-model="editing" :rows="20">
            <template #actions="{ parsedJson, isValid }">
              <button class="fr-btn" @click="updateEndpoint(parsedJson)" :disabled="!isValid || loading">
                Mettre à jour (PATCH)
              </button>
              <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
            </template>
          </JsonEditor>
        </div>
      </div>
    </section>

    <section v-if="editing !== null && !editingId" class="panel">
      <h2 class="fr-h6">Nouvel endpoint</h2>
      <JsonEditor v-model="editing" :rows="20">
        <template #actions="{ parsedJson, isValid }">
          <button class="fr-btn" @click="createEndpoint(parsedJson)" :disabled="!isValid || loading">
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

const endpoints = ref([])
const editing = ref(null)
const editingId = ref(null)
const response = ref(null)
const loading = ref(false)

onMounted(listEndpoints)

async function listEndpoints() {
  loading.value = true
  response.value = null
  const res = await api.get('/administrator/endpoints?limit=1000')
  loading.value = false
  if (res.ok) {
    endpoints.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function loadEndpoint(id) {
  loading.value = true
  const res = await api.get(`/administrator/endpoints/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    editing.value = res.data
  } else {
    response.value = res
  }
}

function startCreate() {
  editingId.value = null
  editing.value = {}
}

function cancelEdit() {
  editing.value = null
  editingId.value = null
}

async function createEndpoint(body) {
  loading.value = true
  response.value = await api.post('/administrator/endpoints', body)
  loading.value = false
  if (response.value.ok) {
    editing.value = null
    await listEndpoints()
  }
}

async function updateEndpoint(body) {
  loading.value = true
  response.value = await api.patch(`/administrator/endpoints/${editingId.value}`, body)
  loading.value = false
}

async function deleteEndpoint(id) {
  if (!confirm(`Supprimer l'endpoint ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/administrator/endpoints/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listEndpoints()
  }
}
</script>
