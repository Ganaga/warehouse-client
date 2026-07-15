<template>
  <div class="page">
    <h1>Datastores</h1>

    <section class="card">
      <div class="row">
        <button @click="listDatastores" :disabled="loading">Rafraîchir</button>
        <button @click="startCreate">Nouveau</button>
      </div>
    </section>

    <section v-if="datastores.length" class="card">
      <h2>Datastores existants</h2>
      <div v-for="ds in datastores" :key="ds._id" class="config-item">
        <div class="config-item__header">
          <span><strong>{{ ds.name }}</strong> ({{ ds._id }})</span>
          <div>
            <button @click="loadDatastore(ds._id)">Éditer</button>
            <button class="btn-danger" @click="deleteDatastore(ds._id)">Supprimer</button>
          </div>
        </div>
      </div>
    </section>

    <section v-if="editing !== null" class="card">
      <h2>{{ editingId ? `Éditer ${editingId}` : 'Nouveau datastore' }}</h2>
      <JsonEditor v-model="editing" :rows="20">
        <template #actions="{ parsedJson, isValid }">
          <button v-if="editingId" @click="updateDatastore(parsedJson)" :disabled="!isValid || loading">
            Mettre à jour (PATCH)
          </button>
          <button v-else @click="createDatastore(parsedJson)" :disabled="!isValid || loading">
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

const datastores = ref([])
const editing = ref(null)
const editingId = ref(null)
const response = ref(null)
const loading = ref(false)

onMounted(listDatastores)

async function listDatastores() {
  loading.value = true
  response.value = null
  const res = await api.get('/administrator/datastores')
  loading.value = false
  if (res.ok) {
    datastores.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function loadDatastore(id) {
  loading.value = true
  const res = await api.get(`/administrator/datastores/${id}`)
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
