<template>
  <div class="page">
    <h1>Endpoints</h1>

    <section class="card">
      <div class="row">
        <button @click="listEndpoints" :disabled="loading">Lister</button>
        <button @click="startCreate">Nouveau</button>
      </div>
    </section>

    <section v-if="endpoints.length" class="card">
      <h2>Endpoints existants</h2>
      <div v-for="ep in endpoints" :key="ep._id" class="config-item">
        <div class="config-item__header">
          <span><strong>{{ ep.name }}</strong> ({{ ep._id }})</span>
          <div>
            <button @click="loadEndpoint(ep._id)">Éditer</button>
            <button class="btn-danger" @click="deleteEndpoint(ep._id)">Supprimer</button>
          </div>
        </div>
      </div>
    </section>

    <section v-if="editing !== null" class="card">
      <h2>{{ editingId ? `Éditer ${editingId}` : 'Nouvel endpoint' }}</h2>
      <JsonEditor v-model="editing" :rows="20">
        <template #actions="{ parsedJson, isValid }">
          <button v-if="editingId" @click="updateEndpoint(parsedJson)" :disabled="!isValid || loading">
            Mettre à jour (PATCH)
          </button>
          <button v-else @click="createEndpoint(parsedJson)" :disabled="!isValid || loading">
            Créer (POST)
          </button>
          <button @click="cancelEdit">Annuler</button>
        </template>
      </JsonEditor>
    </section>

    <section v-if="response" class="card response" :class="{ error: !response.ok }">
      <strong>{{ response.status }}</strong>
      <pre>{{ JSON.stringify(response.data, null, 2) }}</pre>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { api } from '../api/client'
import JsonEditor from '../components/JsonEditor.vue'

const endpoints = ref([])
const editing = ref(null)
const editingId = ref(null)
const response = ref(null)
const loading = ref(false)

async function listEndpoints() {
  loading.value = true
  response.value = null
  const res = await api.get('/administrator/endpoints')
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
