<template>
  <div class="page">
    <h1 class="fr-h3">Livraisons</h1>

    <!-- Barre de contrôle principale -->
    <section class="panel">
      <div class="row">
        <DatastoreSelect v-model="filterDatastoreId" />
        <button class="fr-btn fr-btn--secondary" @click="listUploads" :disabled="loading || !filterDatastoreId">Rafraîchir</button>
        <button class="fr-btn" @click="startWizard" :disabled="!!wizard || !filterDatastoreId">Nouvelle livraison</button>
      </div>
    </section>

    <!-- Wizard de création -->
    <section v-if="wizard" class="panel wizard">
      <div class="wizard-steps">
        <span :class="['wizard-step', { active: wizard === 'create', done: wizardStep > 1 }]">1 · Créer</span>
        <span class="wizard-sep">›</span>
        <span :class="['wizard-step', { active: wizard === 'upload', done: wizardStep > 2 }]">2 · Déposer</span>
        <span class="wizard-sep">›</span>
        <span :class="['wizard-step', { active: wizard === 'checks' }]">3 · Vérifier</span>
      </div>

      <!-- Étape 1 : création -->
      <template v-if="wizard === 'create'">
        <h2 class="fr-h5">Créer la livraison</h2>
        <div class="form-grid">
          <label>Nom *</label>
          <input v-model="form.name" class="fr-input" placeholder="nom de la livraison" />

          <label>Description *</label>
          <input v-model="form.description" class="fr-input" placeholder="description" />

          <label>Type *</label>
          <select v-model="form.type" class="fr-select">
            <option value="">— Choisir —</option>
            <option v-for="t in UPLOAD_TYPES" :key="t" :value="t">{{ t }}</option>
          </select>

          <label>SRS *</label>
          <input v-model="form.srs" class="fr-input" placeholder="ex : EPSG:4326" />
        </div>
        <div class="row fr-mt-2w">
          <button class="fr-btn" @click="createUpload" :disabled="!canCreate || loading">
            {{ loading ? 'Création…' : 'Créer' }}
          </button>
          <button class="fr-btn fr-btn--secondary" @click="cancelWizard">Annuler</button>
        </div>
        <p v-if="wizardError" class="fr-error-text fr-mt-1w">{{ wizardError }}</p>
      </template>

      <!-- Étape 2 : dépôt de fichiers -->
      <template v-if="wizard === 'upload'">
        <h2 class="fr-h5">Déposer les fichiers</h2>
        <p class="text-muted">Livraison <strong>{{ uploadId }}</strong> créée et ouverte.</p>

        <div class="form-grid">
          <label>Fichiers</label>
          <input type="file" multiple @change="onFilesChange" class="fr-upload" />
        </div>

        <div v-if="fileEntries.length" class="file-list">
          <div v-for="(entry, i) in fileEntries" :key="i" class="file-entry">
            <span class="file-name">{{ entry.file.name }}</span>
            <span class="file-sep">→</span>
            <input v-model="entry.path" class="fr-input file-path" placeholder="chemin dans la livraison" />
            <span v-if="entry.status === 'ok'" class="fr-badge fr-badge--success">✓</span>
            <span v-else-if="entry.status === 'error'" class="fr-badge fr-badge--error" :title="entry.error">✗</span>
            <span v-else-if="entry.status === 'uploading'" class="text-muted">…</span>
          </div>
        </div>

        <div class="row fr-mt-2w">
          <button class="fr-btn" @click="uploadFiles" :disabled="!fileEntries.length || loading">
            {{ loading ? 'Dépôt en cours…' : 'Déposer' }}
          </button>
          <button class="fr-btn fr-btn--secondary" @click="proceedToChecks" :disabled="loading">Continuer →</button>
          <button class="fr-btn fr-btn--secondary" @click="cancelWizard">Abandonner</button>
        </div>
        <p v-if="wizardError" class="fr-error-text fr-mt-1w">{{ wizardError }}</p>
      </template>

      <!-- Étape 3 : vérifications -->
      <template v-if="wizard === 'checks'">
        <h2 class="fr-h5">Lancer les vérifications</h2>
        <p class="text-muted">Livraison <strong>{{ uploadId }}</strong> prête.</p>
        <p class="text-muted">Les vérifications standard et de type seront lancées automatiquement.</p>
        <div class="row fr-mt-2w">
          <button class="fr-btn" @click="closeAndRunChecks" :disabled="loading">
            {{ loading ? 'En cours…' : 'Fermer et lancer les vérifications' }}
          </button>
          <button class="fr-btn fr-btn--secondary" @click="cancelWizard">Terminer sans vérifier</button>
        </div>
        <div v-if="checksDone" class="fr-badge fr-badge--success fr-mt-2w">
          Vérifications lancées
        </div>
        <p v-if="wizardError" class="fr-error-text fr-mt-1w">{{ wizardError }}</p>
      </template>
    </section>

    <!-- Message si pas de datastore sélectionné -->
    <section v-if="!filterDatastoreId" class="panel">
      <p class="text-muted">Sélectionnez un datastore pour afficher les livraisons.</p>
    </section>

    <!-- Liste des livraisons -->
    <section v-else-if="uploads.length" class="panel">
      <h2 class="fr-h6">Livraisons existantes</h2>
      <div v-for="u in uploads" :key="u._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ u.name }}</strong>
            <span class="config-item__meta">{{ u._id }} · {{ u.status }}</span>
          </div>
          <div>
            <button v-if="u.status === 'OPEN'" class="fr-btn fr-btn--secondary" @click="openDepositPanel(u._id, filterDatastoreId)">Déposer des fichiers</button>
            <button v-if="u.status === 'OPEN'" class="fr-btn fr-btn--secondary" @click="closeUpload(u._id, filterDatastoreId)" :disabled="loading">Fermer</button>
            <button class="fr-btn fr-btn--secondary" @click="loadUpload(u._id, filterDatastoreId)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteUpload(u._id, filterDatastoreId)">Supprimer</button>
          </div>
        </div>

        <!-- Arborescence inline -->
        <div class="upload-tree">
          <div v-if="treeMap[u._id] === 'loading'" class="text-muted">Chargement…</div>
          <template v-else>
            <div v-if="!flattenTree(treeMap[u._id]).length" class="text-muted fr-text--sm">Aucun fichier</div>
            <div v-for="f in flattenTree(treeMap[u._id])" :key="f.path" class="tree-file">
              <span class="tree-path">{{ f.path }}</span>
              <span class="tree-size text-muted">{{ formatSize(f.size) }}</span>
              <button class="fr-btn fr-btn--tertiary-no-outline fr-btn--sm btn-danger" @click="deleteFile(u._id, filterDatastoreId, f.path)">Supprimer</button>
            </div>
          </template>
        </div>
      </div>
    </section>

    <!-- Dépôt de fichiers sur une livraison ouverte existante -->
    <section v-if="depositTarget" class="panel">
      <h2 class="fr-h6">Déposer des fichiers — {{ depositTarget.uploadId }}</h2>
      <div class="form-grid">
        <label>Fichiers</label>
        <input type="file" multiple @change="onDepositFilesChange" class="fr-upload" />
      </div>
      <div v-if="depositEntries.length" class="file-list">
        <div v-for="(entry, i) in depositEntries" :key="i" class="file-entry">
          <span class="file-name">{{ entry.file.name }}</span>
          <span class="file-sep">→</span>
          <input v-model="entry.path" class="fr-input file-path" placeholder="chemin dans la livraison" />
          <span v-if="entry.status === 'ok'" class="fr-badge fr-badge--success">✓</span>
          <span v-else-if="entry.status === 'error'" class="fr-badge fr-badge--error" :title="entry.error">✗</span>
          <span v-else-if="entry.status === 'uploading'" class="text-muted">…</span>
        </div>
      </div>
      <div class="row fr-mt-2w">
        <button class="fr-btn" @click="depositFiles" :disabled="!depositEntries.length || loading">
          {{ loading ? 'Dépôt en cours…' : 'Déposer' }}
        </button>
        <button class="fr-btn fr-btn--secondary" @click="depositTarget = null">Fermer le panneau</button>
      </div>
      <p v-if="depositError" class="fr-error-text fr-mt-1w">{{ depositError }}</p>
    </section>

    <!-- Édition d'une livraison existante -->
    <section v-if="editing !== null" class="panel">
      <h2 class="fr-h6">Éditer {{ editingId }}</h2>
      <JsonEditor v-model="editing" :rows="12">
        <template #actions="{ parsedJson, isValid }">
          <button class="fr-btn" @click="updateUpload(parsedJson)" :disabled="!isValid || loading">
            Mettre à jour (PATCH)
          </button>
          <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
        </template>
      </JsonEditor>
    </section>

    <!-- Réponse API -->
    <div v-if="response" class="fr-alert fr-mt-2w" :class="response.ok ? 'fr-alert--success' : 'fr-alert--error'">
      <h3 class="fr-alert__title">{{ response.status }}</h3>
      <pre class="json-pre">{{ JSON.stringify(response.data, null, 2) }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { api } from '../api/client'
import JsonEditor from '../components/JsonEditor.vue'
import DatastoreSelect from '../components/DatastoreSelect.vue'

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
const wizard = ref(null)
const wizardStep = computed(() => ({ create: 1, upload: 2, checks: 3 }[wizard.value] ?? 0))
const wizardError = ref(null)
const uploadId = ref(null)
const checksDone = ref(false)

const form = ref({ name: '', description: '', type: '', srs: 'EPSG:4326' })
const fileEntries = ref([])

const canCreate = computed(() =>
  form.value.name && form.value.description && form.value.type && form.value.srs
)

onMounted(listUploads)

// ─── liste ────────────────────────────────────────────────────────────────────

async function listUploads() {
  if (!filterDatastoreId.value) {
    uploads.value = []
    return
  }
  loading.value = true
  response.value = null
  const res = await api.get(`/datastores/${filterDatastoreId.value}/uploads?limit=1000`)
  loading.value = false
  if (res.ok) {
    uploads.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
    loadAllTrees()
  } else {
    response.value = res
  }
}

// ─── édition ──────────────────────────────────────────────────────────────────

async function loadUpload(id, datastoreId) {
  loading.value = true
  const res = await api.get(`/datastores/${datastoreId}/uploads/${id}`)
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
      const check = await api.get(`/datastores/${datastoreId}/uploads/${id}`)
      if (!check.ok || check.data?.status === 'DELETED') break
    }
    await listUploads()
  }
  loading.value = false
}

// ─── arborescence des fichiers ────────────────────────────────────────────────

const treeMap = ref({})

async function deleteFile(uploadId, datastoreId, path) {
  if (!confirm(`Supprimer le fichier ${path} ?`)) return
  const res = await api.delete(`/datastores/${datastoreId}/uploads/${uploadId}/data?path=${encodeURIComponent(path)}`)
  if (res.ok) {
    const res2 = await api.get(`/datastores/${datastoreId}/uploads/${uploadId}/tree`)
    treeMap.value[uploadId] = res2.ok ? (res2.data ?? []) : []
  } else {
    response.value = res
  }
}

function loadAllTrees() {
  treeMap.value = {}
  for (const u of uploads.value) {
    treeMap.value[u._id] = 'loading'
    api.get(`/datastores/${filterDatastoreId.value}/uploads/${u._id}/tree`)
      .then(res => { treeMap.value[u._id] = res.ok ? (res.data ?? []) : [] })
  }
}

function flattenTree(nodes, prefix = '') {
  if (!Array.isArray(nodes)) return []
  const result = []
  for (const node of nodes) {
    const path = prefix ? `${prefix}/${node.name}` : node.name
    if (node.children?.length) {
      result.push(...flattenTree(node.children, path))
    } else {
      result.push({ path, size: node.size })
    }
  }
  return result
}

function formatSize(bytes) {
  if (bytes == null) return ''
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} Ko`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} Mo`
  return `${(bytes / 1024 ** 3).toFixed(2)} Go`
}

// ─── dépôt sur livraison existante ────────────────────────────────────────────

const depositTarget = ref(null)
const depositEntries = ref([])
const depositError = ref(null)

function openDepositPanel(uploadId, datastoreId) {
  depositTarget.value = { uploadId, datastoreId }
  depositEntries.value = []
  depositError.value = null
}

function onDepositFilesChange(e) {
  depositEntries.value = Array.from(e.target.files).map(file => ({
    file, path: file.name, status: null, error: null,
  }))
}

async function depositFiles() {
  loading.value = true
  depositError.value = null
  const { uploadId, datastoreId } = depositTarget.value
  for (const entry of depositEntries.value) {
    entry.status = 'uploading'
    const path = encodeURIComponent(entry.path)
    const res = await api.uploadFile(`/datastores/${datastoreId}/uploads/${uploadId}/data?path=${path}`, entry.file)
    entry.status = res.ok ? 'ok' : 'error'
    if (!res.ok) entry.error = `${res.status} : ${JSON.stringify(res.data)}`
  }
  loading.value = false
}

async function closeUpload(id, datastoreId) {
  if (!confirm(`Fermer la livraison ${id} ?`)) return
  loading.value = true
  response.value = await api.post(`/datastores/${datastoreId}/uploads/${id}/close`)
  loading.value = false
  if (response.value.ok) await listUploads()
}

// ─── wizard ───────────────────────────────────────────────────────────────────

function startWizard() {
  form.value = { name: '', description: '', type: '', srs: 'EPSG:4326' }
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
  const res = await api.post(`/datastores/${filterDatastoreId.value}/uploads`, body)
  if (!res.ok) {
    wizardError.value = `Erreur ${res.status} : ${JSON.stringify(res.data)}`
    loading.value = false
    return
  }
  uploadId.value = res.data._id

  const openRes = await api.post(`/datastores/${filterDatastoreId.value}/uploads/${uploadId.value}/open`)
  loading.value = false
  if (!openRes.ok && openRes.status !== 409) {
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
      `/datastores/${filterDatastoreId.value}/uploads/${uploadId.value}/data?path=${path}`,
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

  const closeRes = await api.post(`/datastores/${filterDatastoreId.value}/uploads/${uploadId.value}/close`)
  if (!closeRes.ok) {
    wizardError.value = `Erreur fermeture ${closeRes.status} : ${JSON.stringify(closeRes.data)}`
    loading.value = false
    return
  }

  const checksRes = await api.post(`/datastores/${filterDatastoreId.value}/uploads/${uploadId.value}/checks`, [])
  loading.value = false
  if (!checksRes.ok) {
    wizardError.value = `Erreur lancement vérifications ${checksRes.status} : ${JSON.stringify(checksRes.data)}`
    return
  }
  checksDone.value = true
}
</script>

<style scoped>
.upload-tree {
  margin-top: 0.5rem;
  padding: 0.5rem 1rem;
  background: var(--background-alt-grey-main, #f6f6f6);
  border-radius: 4px;
  font-size: 0.85rem;
}
.tree-file {
  display: flex;
  justify-content: space-between;
  padding: 2px 0;
}
.tree-path { font-family: monospace; }
.tree-size { margin-left: 1rem; white-space: nowrap; }
</style>
