<template>
  <div class="page">
    <h1>Configurations</h1>

    <section class="card">
      <div class="row">
        <input v-model="filterDatastoreId" placeholder="Filtrer par datastore ID (optionnel)" class="input-id" />
        <button @click="listConfigurations" :disabled="loading">Rafraîchir</button>
        <button @click="startCreate">Nouvelle</button>
      </div>
    </section>

    <section v-if="configurations.length" class="card">
      <h2>Configurations existantes</h2>
      <div v-for="cfg in configurations" :key="cfg._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ cfg.name }}</strong>
            <span class="config-item__meta">{{ cfg._id }} · datastore {{ cfg.datastore }}</span>
          </div>
          <div>
            <button @click="loadConfiguration(cfg._id, cfg.datastore)">Éditer</button>
            <button class="btn-danger" @click="deleteConfiguration(cfg._id, cfg.datastore)">Supprimer</button>
          </div>
        </div>
      </div>
    </section>

    <section v-if="editing !== null" class="card">
      <h2>{{ editingId ? `Éditer ${editingId}` : 'Nouvelle configuration' }}</h2>

      <div v-if="!editingId" class="create-toolbar">
        <input v-model="editingDatastoreId" placeholder="Datastore ID (requis)" class="input-id" />
        <select v-model="selectedType" @change="applyTemplate" class="type-select">
          <option value="">— Choisir un type —</option>
          <option v-for="t in CONFIG_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>

      <JsonEditor v-model="editing" :rows="20">
        <template #actions="{ parsedJson, isValid }">
          <button v-if="editingId" @click="updateConfiguration(parsedJson)" :disabled="!isValid || loading">
            Mettre à jour (PUT)
          </button>
          <button v-else @click="createConfiguration(parsedJson)" :disabled="!isValid || !editingDatastoreId || loading">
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
import { ref, onMounted } from 'vue'
import { api } from '../api/client'
import JsonEditor from '../components/JsonEditor.vue'
import { CONFIG_TYPES, CONFIG_TEMPLATES } from '../api/configTemplates.js'

const filterDatastoreId = ref('')
const configurations = ref([])
const editing = ref(null)
const editingId = ref(null)
const editingDatastoreId = ref('')
const selectedType = ref('')
const response = ref(null)
const loading = ref(false)

onMounted(listConfigurations)

async function listConfigurations() {
  loading.value = true
  response.value = null
  const query = filterDatastoreId.value ? `?datastore=${filterDatastoreId.value}` : ''
  const res = await api.get(`/administrator/configurations${query}`)
  loading.value = false
  if (res.ok) {
    configurations.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function loadConfiguration(id, datastoreId) {
  loading.value = true
  const res = await api.get(`/administrator/configurations/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    editingDatastoreId.value = datastoreId
    editing.value = res.data
  } else {
    response.value = res
  }
}

function startCreate() {
  editingId.value = null
  editingDatastoreId.value = filterDatastoreId.value
  selectedType.value = ''
  editing.value = {}
}

function applyTemplate() {
  if (selectedType.value && CONFIG_TEMPLATES[selectedType.value]) {
    editing.value = JSON.parse(JSON.stringify(CONFIG_TEMPLATES[selectedType.value]))
  }
}

function cancelEdit() {
  editing.value = null
  editingId.value = null
  editingDatastoreId.value = ''
  selectedType.value = ''
}

async function createConfiguration(body) {
  loading.value = true
  response.value = await api.post(`/datastores/${editingDatastoreId.value}/configurations`, body)
  loading.value = false
  if (response.value.ok) {
    editing.value = null
    await listConfigurations()
  }
}

async function updateConfiguration(body) {
  loading.value = true
  response.value = await api.put(
    `/datastores/${editingDatastoreId.value}/configurations/${editingId.value}`,
    body
  )
  loading.value = false
}

async function deleteConfiguration(id, datastoreId) {
  if (!confirm(`Supprimer la configuration ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/datastores/${datastoreId}/configurations/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listConfigurations()
  }
}
</script>
