<template>
  <div class="page">
    <h1 class="fr-h3">Traitements</h1>

    <section class="panel">
      <div class="row">
        <button class="fr-btn fr-btn--secondary" @click="listTraitements" :disabled="loading">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate">Nouveau</button>
      </div>
    </section>

    <section v-if="traitements.length || editingId !== null" class="panel">
      <h2 class="fr-h6">Traitements existants</h2>
      <div v-for="tr in traitements" :key="tr._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ tr.name }}</strong>
            <span class="fr-badge fr-ml-1w">{{ tr.priority ?? 'STANDARD' }}</span>
            <span v-if="tr.description" class="config-item__meta">{{ tr.description }}</span>
            <span class="config-item__meta">{{ tr._id }}</span>
          </div>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadTraitement(tr._id)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteTraitement(tr._id)">Supprimer</button>
          </div>
        </div>

        <div v-if="editingId === tr._id" class="config-item__edit">
          <div v-if="editingDetail" class="detail-readonly">
            <strong class="fr-label">Détail (lecture seule)</strong>
            <pre class="json-pre">{{ JSON.stringify(editingDetail, null, 2) }}</pre>
          </div>
          <JsonEditor v-model="editing" :rows="10">
            <template #actions="{ parsedJson, isValid }">
              <button class="fr-btn" @click="updateTraitement(parsedJson)" :disabled="!isValid || loading">
                Mettre à jour (PATCH)
              </button>
              <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
            </template>
          </JsonEditor>
        </div>
      </div>
    </section>

    <section v-if="creating" class="panel">
      <h2 class="fr-h6">Nouveau traitement</h2>
      <JsonEditor v-model="newTraitement" :rows="20">
        <template #actions="{ parsedJson, isValid }">
          <button class="fr-btn" @click="createTraitement(parsedJson)" :disabled="!isValid || loading">
            Créer (POST)
          </button>
          <button class="fr-btn fr-btn--secondary" @click="cancelCreate">Annuler</button>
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

const CREATION_TEMPLATE = {
  name: '',
  description: '',
  orchestrator_job_name: '',
  priority: 'STANDARD',
  input_types: {
    upload: [],
    stored_data: [],
  },
  output_type: {
    stored_data: '',
  },
  parameters: [],
  required_checkings: [],
}

const traitements = ref([])
const editing = ref(null)
const editingId = ref(null)
const editingDetail = ref(null)
const response = ref(null)
const loading = ref(false)

const creating = ref(false)
const newTraitement = ref(null)

onMounted(listTraitements)

async function listTraitements() {
  loading.value = true
  response.value = null
  const res = await api.get('/administrator/processings?limit=1000')
  loading.value = false
  if (res.ok) {
    traitements.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

function startCreate() {
  creating.value = true
  editingId.value = null
  editing.value = null
  newTraitement.value = structuredClone(CREATION_TEMPLATE)
}

function cancelCreate() {
  creating.value = false
  newTraitement.value = null
}

async function createTraitement(body) {
  loading.value = true
  response.value = await api.post('/administrator/processings', body)
  loading.value = false
  if (response.value.ok) {
    cancelCreate()
    await listTraitements()
  }
}

async function loadTraitement(id) {
  loading.value = true
  creating.value = false
  const res = await api.get(`/administrator/processings/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    const { name, description, orchestrator_job_name, priority, input_types, output_type, parameters, required_checkings } = res.data
    editingDetail.value = { input_types, output_type, parameters, required_checkings }
    editing.value = { name, description, orchestrator_job_name, priority }
  } else {
    response.value = res
  }
}

function cancelEdit() {
  editing.value = null
  editingId.value = null
  editingDetail.value = null
}

async function updateTraitement(body) {
  loading.value = true
  response.value = await api.patch(`/administrator/processings/${editingId.value}`, body)
  loading.value = false
}

async function deleteTraitement(id) {
  if (!confirm(`Supprimer le traitement ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/administrator/processings/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listTraitements()
  }
}
</script>

<style scoped>
.detail-readonly {
  margin-bottom: 1rem;
}
.detail-readonly .json-pre {
  background: var(--background-contrast-grey);
  padding: 0.75rem 1rem;
  border-radius: 4px;
  font-size: 0.85rem;
  margin-top: 0.25rem;
}
</style>
