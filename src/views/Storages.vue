<template>
  <div class="page">
    <h1 class="fr-h3">Stockages</h1>

    <section class="panel">
      <div class="row">
        <button class="fr-btn fr-btn--secondary" @click="listStorages" :disabled="loading">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate">Nouveau</button>
      </div>
    </section>

    <section v-if="storages.length || editingId !== null" class="panel">
      <h2 class="fr-h6">Stockages existants</h2>
      <div v-for="st in storages" :key="st._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ st.name }}</strong>
            <span class="fr-badge fr-ml-1w">{{ st.type }}</span>
            <span v-for="label in (st.labels ?? [])" :key="label" class="fr-badge fr-badge--info fr-ml-1w">{{ label }}</span>
            <span class="config-item__meta">{{ st._id }}</span>
          </div>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadStorage(st._id)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteStorage(st._id)">Supprimer</button>
          </div>
        </div>

        <div v-if="editingId === st._id" class="config-item__edit">
          <div v-if="editingTypeInfos" class="type-infos-readonly">
            <strong class="fr-label">type_infos (lecture seule)</strong>
            <pre class="json-pre">{{ JSON.stringify(editingTypeInfos, null, 2) }}</pre>
          </div>
          <JsonEditor v-model="editing" :rows="10">
            <template #actions="{ parsedJson, isValid }">
              <button class="fr-btn" @click="updateStorage(parsedJson)" :disabled="!isValid || loading">
                Mettre à jour (PATCH)
              </button>
              <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
            </template>
          </JsonEditor>
        </div>
      </div>
    </section>

    <section v-if="creating" class="panel">
      <h2 class="fr-h6">Nouveau stockage</h2>

      <div class="form-grid">
        <label class="fr-label">Nom</label>
        <input v-model="form.name" class="fr-input" placeholder="Nom du stockage" />

        <label class="fr-label">Type</label>
        <select v-model="form.type" class="fr-select" @change="onTypeChange">
          <option value="">— Choisir un type —</option>
          <option v-for="t in STORAGE_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>

        <label class="fr-label">Labels</label>
        <input v-model="form.labelsRaw" class="fr-input" placeholder="label1, label2 (séparés par virgule)" />
      </div>

      <div v-if="form.type" class="fr-mt-2w">
        <strong class="fr-label">type_infos</strong>
        <JsonEditor v-model="form.typeInfos" :rows="8">
          <template #actions="{ parsedJson, isValid }">
            <button class="fr-btn" @click="createStorage(parsedJson)" :disabled="!isValid || !form.name || !form.type || loading">
              Créer (POST)
            </button>
            <button class="fr-btn fr-btn--secondary" @click="cancelCreate">Annuler</button>
          </template>
        </JsonEditor>
      </div>

      <div v-if="!form.type" class="fr-mt-2w">
        <button class="fr-btn fr-btn--secondary" @click="cancelCreate">Annuler</button>
      </div>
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

const STORAGE_TYPES = ['POSTGRESQL', 'POSTGRESQL-ROUTING', 'S3', 'FILESYSTEM', 'OPENSEARCH']

const TYPE_INFO_TEMPLATES = {
  'POSTGRESQL':         { host: '', port: 5432, databaseName: '', writable: false },
  'POSTGRESQL-ROUTING': { host: '', port: 5432, databaseName: '', writable: false },
  'S3':                 { potName: '' },
  'FILESYSTEM':         { mountName: '' },
  'OPENSEARCH':         { hosts: [{ host: '', port: 9200 }] },
}

const storages = ref([])
const editing = ref(null)
const editingId = ref(null)
const editingType = ref(null)
const editingTypeInfos = ref(null)
const response = ref(null)
const loading = ref(false)

const creating = ref(false)
const form = ref(emptyForm())

function emptyForm() {
  return { name: '', type: '', labelsRaw: '', typeInfos: null }
}

onMounted(listStorages)

async function listStorages() {
  loading.value = true
  response.value = null
  const res = await api.get('/administrator/storages?limit=1000')
  loading.value = false
  if (res.ok) {
    storages.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

function onTypeChange() {
  form.value.typeInfos = TYPE_INFO_TEMPLATES[form.value.type] ?? {}
}

function startCreate() {
  creating.value = true
  editingId.value = null
  editing.value = null
  form.value = emptyForm()
}

function cancelCreate() {
  creating.value = false
  form.value = emptyForm()
}

async function createStorage(typeInfos) {
  const labels = form.value.labelsRaw
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)

  const body = { name: form.value.name, type: form.value.type, type_infos: typeInfos }
  if (labels.length) body.labels = labels

  loading.value = true
  response.value = await api.post('/administrator/storages', body)
  loading.value = false
  if (response.value.ok) {
    cancelCreate()
    await listStorages()
  }
}

async function loadStorage(id) {
  loading.value = true
  creating.value = false
  const res = await api.get(`/administrator/storages/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    editingType.value = res.data.type
    editingTypeInfos.value = res.data.type_infos ?? null
    const patchable = { name: res.data.name, labels: res.data.labels ?? [] }
    if (res.data.type === 'POSTGRESQL' || res.data.type === 'POSTGRESQL-ROUTING') {
      patchable.writable = res.data.type_infos?.writable ?? false
    }
    editing.value = patchable
  } else {
    response.value = res
  }
}

function cancelEdit() {
  editing.value = null
  editingId.value = null
  editingType.value = null
  editingTypeInfos.value = null
}

async function updateStorage(body) {
  loading.value = true
  response.value = await api.patch(`/administrator/storages/${editingId.value}`, body)
  loading.value = false
}

async function deleteStorage(id) {
  if (!confirm(`Supprimer le stockage ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/administrator/storages/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listStorages()
  }
}
</script>

<style scoped>
.type-infos-readonly {
  margin-bottom: 1rem;
}
.type-infos-readonly .json-pre {
  background: var(--background-contrast-grey);
  padding: 0.75rem 1rem;
  border-radius: 4px;
  font-size: 0.85rem;
  margin-top: 0.25rem;
}
</style>
