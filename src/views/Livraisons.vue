<template>
  <div class="page">
    <h1>Livraisons</h1>

    <!-- Barre de contrôle principale -->
    <section class="card">
      <div class="row">
        <input v-model="filterDatastoreId" placeholder="Filtrer par datastore ID (optionnel)" class="input-id" />
        <button @click="listUploads" :disabled="loading">Rafraîchir</button>
        <button @click="startWizard" :disabled="!!wizard">Nouvelle livraison</button>
      </div>
    </section>

    <!-- Wizard de création -->
    <section v-if="wizard" class="card wizard">
      <div class="wizard-steps">
        <span :class="['wizard-step', { active: wizard === 'create', done: wizardStep > 1 }]">1 · Créer</span>
        <span class="wizard-sep">›</span>
        <span :class="['wizard-step', { active: wizard === 'upload', done: wizardStep > 2 }]">2 · Déposer</span>
        <span class="wizard-sep">›</span>
        <span :class="['wizard-step', { active: wizard === 'checks' }]">3 · Vérifier</span>
      </div>

      <!-- Étape 1 : création -->
      <template v-if="wizard === 'create'">
        <h2>Créer la livraison</h2>
        <div class="form-grid">
          <label>Datastore ID *</label>
          <input v-model="form.datastoreId" class="input-id" placeholder="UUID du datastore" />

          <label>Nom *</label>
          <input v-model="form.name" class="input-id" placeholder="nom de la livraison" />

          <label>Description *</label>
          <input v-model="form.description" class="input-id" placeholder="description" />

          <label>Type *</label>
          <select v-model="form.type" class="type-select">
            <option value="">— Choisir —</option>
            <option v-for="t in UPLOAD_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>

          <label>SRS *</label>
          <input v-model="form.srs" class="input-id" placeholder="ex : EPSG:4326" />
        </div>
        <div class="row" style="margin-top: 1rem">
          <button @click="createUpload" :disabled="!canCreate || loading">
            {{ loading ? 'Création…' : 'Créer' }}
          </button>
          <button @click="cancelWizard">Annuler</button>
        </div>
        <p v-if="wizardError" class="text-error">{{ wizardError }}</p>
      </template>

      <!-- Étape 2 : dépôt de fichiers -->
      <template v-if="wizard === 'upload'">
        <h2>Déposer les fichiers</h2>
        <p class="text-muted">Livraison <strong>{{ uploadId }}</strong> créée et ouverte.</p>

        <div class="form-grid">
          <label>Fichiers</label>
          <input type="file" multiple @change="onFilesChange" />
        </div>

        <div v-if="fileEntries.length" class="file-list">
          <div v-for="(entry, i) in fileEntries" :key="i" class="file-entry">
            <span class="file-name">{{ entry.file.name }}</span>
            <span class="file-sep">→</span>
            <input v-model="entry.path" class="input-id file-path" placeholder="chemin dans la livraison" />
            <span v-if="entry.status === 'ok'" class="badge badge-ok">✓</span>
            <span v-else-if="entry.status === 'error'" class="badge badge-error" :title="entry.error">✗</span>
            <span v-else-if="entry.status === 'uploading'" class="text-muted">…</span>
          </div>
        </div>

        <div class="row" style="margin-top: 1rem">
          <button @click="uploadFiles" :disabled="!fileEntries.length || loading">
            {{ loading ? 'Dépôt en cours…' : 'Déposer' }}
          </button>
          <button @click="proceedToChecks" :disabled="loading">Continuer →</button>
          <button @click="cancelWizard">Abandonner</button>
        </div>
        <p v-if="wizardError" class="text-error">{{ wizardError }}</p>
      </template>

      <!-- Étape 3 : vérifications -->
      <template v-if="wizard === 'checks'">
        <h2>Lancer les vérifications</h2>
        <p class="text-muted">Livraison <strong>{{ uploadId }}</strong> prête.</p>
        <p class="text-muted">Les vérifications standard et de type seront lancées automatiquement.</p>
        <div class="row" style="margin-top: 1rem">
          <button @click="closeAndRunChecks" :disabled="loading">
            {{ loading ? 'En cours…' : 'Fermer et lancer les vérifications' }}
          </button>
          <button @click="cancelWizard">Terminer sans vérifier</button>
        </div>
        <div v-if="checksDone" class="badge badge-ok" style="margin-top: 0.75rem; display: inline-block; padding: 0.4rem 0.75rem">
          Vérifications lancées
        </div>
        <p v-if="wizardError" class="text-error">{{ wizardError }}</p>
      </template>
    </section>

    <!-- Liste des livraisons -->
    <section v-if="uploads.length" class="card">
      <h2>Livraisons existantes</h2>
      <div v-for="u in uploads" :key="u._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ u.name }}</strong>
            <span class="config-item__meta">{{ u._id }} · datastore {{ u.datastore }} · {{ u.status }}</span>
          </div>
          <div>
            <button @click="loadUpload(u._id, u.datastore)">Éditer</button>
            <button class="btn-danger" @click="deleteUpload(u._id, u.datastore)">Supprimer</button>
          </div>
        </div>
      </div>
    </section>

    <!-- Édition d'une livraison existante -->
    <section v-if="editing !== null" class="card">
      <h2>Éditer {{ editingId }}</h2>
      <JsonEditor v-model="editing" :rows="12">
        <template #actions="{ parsedJson, isValid }">
          <button @click="updateUpload(parsedJson)" :disabled="!isValid || loading">
            Mettre à jour (PATCH)
          </button>
          <button @click="cancelEdit">Annuler</button>
        </template>
      </JsonEditor>
    </section>

    <!-- Réponse API -->
    <section v-if="response" class="card response" :class="{ error: !response.ok }">
      <strong>{{ response.status }}</strong>
      <pre>{{ JSON.stringify(response.data, null, 2) }}</pre>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { api } from '../api/client'
import JsonEditor from '../components/JsonEditor.vue'

const UPLOAD_TYPES = ['VECTOR', 'RASTER', 'ARCHIVE', 'ROK4-PYRAMID', 'INDEX', 'HISTORIC-IMAGERY', 'POINT-CLOUD', 'PYRAMID-3D']

// liste
const filterDatastoreId = ref('')
const uploads = ref([])
const loading = ref(false)
const response = ref(null)

// édition
const editing = ref(null)
const editingId = ref(null)
const editingDatastoreId = ref('')

// wizard
const wizard = ref(null)          // 'create' | 'upload' | 'checks' | null
const wizardStep = computed(() => ({ create: 1, upload: 2, checks: 3 }[wizard.value] ?? 0))
const wizardError = ref(null)
const uploadId = ref(null)
const checksDone = ref(false)

const form = ref({ datastoreId: '', name: '', description: '', type: '', srs: 'EPSG:4326' })
const fileEntries = ref([])

const canCreate = computed(() =>
  form.value.datastoreId && form.value.name && form.value.description && form.value.type && form.value.srs
)

onMounted(listUploads)

// ─── liste ────────────────────────────────────────────────────────────────────

async function listUploads() {
  loading.value = true
  response.value = null
  const query = filterDatastoreId.value ? `?datastore=${filterDatastoreId.value}` : ''
  const res = await api.get(`/administrator/uploads${query}`)
  loading.value = false
  if (res.ok) uploads.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  else response.value = res
}

// ─── édition ──────────────────────────────────────────────────────────────────

async function loadUpload(id, datastoreId) {
  loading.value = true
  const res = await api.get(`/administrator/uploads/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    editingDatastoreId.value = datastoreId
    editing.value = res.data
  } else {
    response.value = res
  }
}

function cancelEdit() {
  editing.value = null
  editingId.value = null
  editingDatastoreId.value = ''
}

async function updateUpload(body) {
  loading.value = true
  response.value = await api.patch(`/datastores/${editingDatastoreId.value}/uploads/${editingId.value}`, body)
  loading.value = false
}

async function deleteUpload(id, datastoreId) {
  if (!confirm(`Supprimer la livraison ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/datastores/${datastoreId}/uploads/${id}`)
  loading.value = false
  if (response.value.ok) await listUploads()
}

// ─── wizard ───────────────────────────────────────────────────────────────────

function startWizard() {
  form.value = { datastoreId: filterDatastoreId.value, name: '', description: '', type: '', srs: 'EPSG:4326' }
  fileEntries.value = []
  uploadId.value = null
  wizardError.value = null
  checksDone.value = false
  wizard.value = 'create'
}

function cancelWizard() {
  wizard.value = null
  listUploads()
}

async function createUpload() {
  loading.value = true
  wizardError.value = null
  const body = {
    name: form.value.name,
    description: form.value.description,
    type: form.value.type,
    srs: form.value.srs,
  }
  const res = await api.post(`/datastores/${form.value.datastoreId}/uploads`, body)
  if (!res.ok) {
    wizardError.value = `Erreur ${res.status} : ${JSON.stringify(res.data)}`
    loading.value = false
    return
  }
  uploadId.value = res.data._id

  // ouverture immédiate
  const openRes = await api.post(`/datastores/${form.value.datastoreId}/uploads/${uploadId.value}/open`)
  loading.value = false
  if (!openRes.ok) {
    wizardError.value = `Livraison créée mais erreur à l'ouverture ${openRes.status} : ${JSON.stringify(openRes.data)}`
    return
  }
  wizard.value = 'upload'
}

function onFilesChange(e) {
  fileEntries.value = Array.from(e.target.files).map(file => ({
    file,
    path: file.name,
    status: null,
    error: null,
  }))
}

async function uploadFiles() {
  loading.value = true
  wizardError.value = null
  for (const entry of fileEntries.value) {
    entry.status = 'uploading'
    const path = encodeURIComponent(entry.path)
    const res = await api.uploadFile(
      `/datastores/${form.value.datastoreId}/uploads/${uploadId.value}/data?path=${path}`,
      entry.file
    )
    entry.status = res.ok ? 'ok' : 'error'
    if (!res.ok) entry.error = `${res.status} : ${JSON.stringify(res.data)}`
  }
  loading.value = false
}

function proceedToChecks() {
  wizard.value = 'checks'
}

async function closeAndRunChecks() {
  loading.value = true
  wizardError.value = null

  const closeRes = await api.post(`/datastores/${form.value.datastoreId}/uploads/${uploadId.value}/close`)
  if (!closeRes.ok) {
    wizardError.value = `Erreur fermeture ${closeRes.status} : ${JSON.stringify(closeRes.data)}`
    loading.value = false
    return
  }

  const checksRes = await api.post(`/datastores/${form.value.datastoreId}/uploads/${uploadId.value}/checks`, [])
  loading.value = false
  if (!checksRes.ok) {
    wizardError.value = `Erreur lancement vérifications ${checksRes.status} : ${JSON.stringify(checksRes.data)}`
    return
  }
  checksDone.value = true
}
</script>
