<template>
  <div class="page">
    <h1 class="fr-h3">Exécutions de traitements</h1>

    <section class="panel">
      <div class="row">
        <DatastoreSelect v-model="datastoreId" />
        <button class="fr-btn fr-btn--secondary" @click="listExecutions" :disabled="loading || !datastoreId">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate" :disabled="!datastoreId">Nouvelle exécution</button>
      </div>
    </section>

    <!-- Formulaire nouvelle exécution -->
    <section v-if="creating" class="panel">
      <h2 class="fr-h6">Nouvelle exécution</h2>

      <div class="form-grid">
        <label class="fr-label">Traitement</label>
        <select v-model="selectedProcessingId" class="fr-select" @change="onProcessingChange" :disabled="loadingDetail">
          <option value="">— Choisir un traitement —</option>
          <option v-for="p in processings" :key="p._id" :value="p._id">{{ p.name }}</option>
        </select>
      </div>

      <div v-if="processingDetail" class="fr-mt-2w">
        <div v-if="processingDetail.parameters?.length" class="params-guide">
          <strong class="fr-label">Paramètres</strong>
          <table class="params-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Description</th>
                <th>Obligatoire</th>
                <th>Défaut</th>
                <th>Contraintes</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in processingDetail.parameters" :key="p.name">
                <td><code>{{ p.name }}</code></td>
                <td>{{ p.description ?? '—' }}</td>
                <td>{{ p.mandatory ? '✓' : '' }}</td>
                <td><code v-if="p.default_value != null">{{ JSON.stringify(p.default_value) }}</code><span v-else>—</span></td>
                <td><code v-if="p.constraints">{{ JSON.stringify(p.constraints) }}</code><span v-else>—</span></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="fr-mt-2w">
          <strong class="fr-label">Body de l'exécution</strong>
          <JsonEditor v-model="executionBody" :rows="18">
            <template #actions="{ parsedJson, isValid }">
              <button class="fr-btn" @click="createAndLaunch(parsedJson)" :disabled="!isValid || loading">
                Créer et lancer
              </button>
              <button class="fr-btn fr-btn--secondary" @click="createOnly(parsedJson)" :disabled="!isValid || loading">
                Créer seulement
              </button>
              <button class="fr-btn fr-btn--secondary" @click="cancelCreate">Annuler</button>
            </template>
          </JsonEditor>
        </div>
      </div>

      <div v-if="!processingDetail" class="fr-mt-2w">
        <button class="fr-btn fr-btn--secondary" @click="cancelCreate">Annuler</button>
      </div>
    </section>

    <!-- Liste des exécutions -->
    <section v-if="executions.length" class="panel">
      <h2 class="fr-h6">Exécutions</h2>
      <div v-for="ex in executions" :key="ex._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ ex.processing?.name ?? ex.processing?._id }}</strong>
            <span class="fr-badge fr-ml-1w" :class="statusClass(ex.status)">{{ ex.status }}</span>
            <span v-if="ex.launch" class="config-item__meta">Lancée : {{ formatDate(ex.launch) }}</span>
            <span v-if="ex.finish" class="config-item__meta">Terminée : {{ formatDate(ex.finish) }}</span>
            <span class="config-item__meta">{{ ex._id }}</span>
          </div>
          <div class="btn-group">
            <button class="fr-btn fr-btn--secondary" @click="toggleLogs(ex._id)">Logs</button>
            <button
              v-if="ex.status === 'CREATED'"
              class="fr-btn fr-btn--secondary"
              @click="launchExecution(ex._id)"
              :disabled="loading"
            >Lancer</button>
            <button
              v-if="['WAITING', 'PROGRESS'].includes(ex.status)"
              class="fr-btn fr-btn--secondary btn-danger"
              @click="abortExecution(ex._id)"
              :disabled="loading"
            >Annuler</button>
            <button
              v-if="ex.status === 'CREATED'"
              class="fr-btn fr-btn--secondary btn-danger"
              @click="deleteExecution(ex._id)"
              :disabled="loading"
            >Supprimer</button>
          </div>
        </div>

        <div v-if="logsOpen[ex._id]" class="logs-panel">
          <div v-if="logsLoading[ex._id]" class="config-item__meta">Chargement…</div>
          <pre v-else-if="logs[ex._id]?.length" class="logs-pre">{{ logs[ex._id].join('\n') }}</pre>
          <div v-else class="config-item__meta">Aucun log disponible.</div>
        </div>
      </div>
    </section>

    <div v-if="response" class="fr-alert fr-mt-2w" :class="response.ok ? 'fr-alert--success' : 'fr-alert--error'">
      <h3 class="fr-alert__title">{{ response.status }}</h3>
      <pre class="json-pre">{{ JSON.stringify(response.data, null, 2) }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { api } from '../api/client'
import DatastoreSelect from '../components/DatastoreSelect.vue'
import JsonEditor from '../components/JsonEditor.vue'

const datastoreId = ref('')
const executions = ref([])
const processings = ref([])
const processingDetail = ref(null)
const selectedProcessingId = ref('')
const executionBody = ref(null)
const response = ref(null)
const loading = ref(false)
const loadingDetail = ref(false)
const creating = ref(false)

const logsOpen = reactive({})
const logsLoading = reactive({})
const logs = reactive({})

async function listExecutions() {
  if (!datastoreId.value) return
  loading.value = true
  response.value = null
  const res = await api.get(`/datastores/${datastoreId.value}/processings/executions?limit=100`)
  loading.value = false
  if (res.ok) {
    executions.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function startCreate() {
  creating.value = true
  selectedProcessingId.value = ''
  processingDetail.value = null
  executionBody.value = null

  const res = await api.get(`/datastores/${datastoreId.value}/processings?limit=1000`)
  if (res.ok) {
    processings.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  }
}

function cancelCreate() {
  creating.value = false
  processingDetail.value = null
  selectedProcessingId.value = ''
  executionBody.value = null
}

async function onProcessingChange() {
  if (!selectedProcessingId.value) { processingDetail.value = null; return }
  loadingDetail.value = true
  const res = await api.get(`/datastores/${datastoreId.value}/processings/${selectedProcessingId.value}`)
  loadingDetail.value = false
  if (res.ok) {
    processingDetail.value = res.data
    executionBody.value = buildTemplate(res.data)
  }
}

function buildTemplate(detail) {
  const body = {
    processing: detail._id,
    inputs: {},
    output: {},
    parameters: {},
  }

  if (detail.input_types?.upload?.length) body.inputs.upload = []
  if (detail.input_types?.stored_data?.length) body.inputs.stored_data = []

  if (detail.output_type?.upload) {
    body.output = { upload: { name: '' } }
  } else if (detail.output_type?.stored_data) {
    body.output = { stored_data: { name: '', storage_type: '' } }
  }

  for (const p of (detail.parameters ?? [])) {
    body.parameters[p.name] = p.default_value ?? null
  }

  return body
}

async function createOnly(body) {
  loading.value = true
  response.value = await api.post(`/datastores/${datastoreId.value}/processings/executions`, body)
  loading.value = false
  if (response.value.ok) {
    cancelCreate()
    await listExecutions()
  }
}

async function createAndLaunch(body) {
  loading.value = true
  const createRes = await api.post(`/datastores/${datastoreId.value}/processings/executions`, body)
  if (!createRes.ok) {
    response.value = createRes
    loading.value = false
    return
  }
  const execId = createRes.data?._id
  const launchRes = await api.post(`/datastores/${datastoreId.value}/processings/executions/${execId}/launch`)
  response.value = launchRes
  loading.value = false
  cancelCreate()
  await listExecutions()
}

async function launchExecution(id) {
  loading.value = true
  response.value = await api.post(`/datastores/${datastoreId.value}/processings/executions/${id}/launch`)
  loading.value = false
  if (response.value.ok) await listExecutions()
}

async function abortExecution(id) {
  if (!confirm(`Annuler l'exécution ${id} ?`)) return
  loading.value = true
  response.value = await api.post(`/datastores/${datastoreId.value}/processings/executions/${id}/abort`)
  loading.value = false
  if (response.value.ok) await listExecutions()
}

async function deleteExecution(id) {
  if (!confirm(`Supprimer l'exécution ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/datastores/${datastoreId.value}/processings/executions/${id}`)
  loading.value = false
  if (response.value.ok) await listExecutions()
}

async function toggleLogs(id) {
  if (logsOpen[id]) { logsOpen[id] = false; return }
  logsOpen[id] = true
  if (logs[id]) return
  logsLoading[id] = true
  const res = await api.get(`/datastores/${datastoreId.value}/processings/executions/${id}/logs?size=200`)
  logsLoading[id] = false
  logs[id] = res.ok ? (Array.isArray(res.data) ? res.data : (res.data?.list ?? [])) : [`Erreur ${res.status}`]
}

function statusClass(status) {
  return {
    CREATED:  '',
    WAITING:  'fr-badge--info',
    PROGRESS: 'fr-badge--new',
    SUCCESS:  'fr-badge--success',
    FAILURE:  'fr-badge--error',
    ABORTED:  '',
  }[status] ?? ''
}

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleString('fr-FR') : ''
}
</script>

<style scoped>
.params-guide {
  overflow-x: auto;
}
.params-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
  margin-top: 0.5rem;
}
.params-table th,
.params-table td {
  border: 1px solid var(--border-default-grey);
  padding: 0.4rem 0.6rem;
  text-align: left;
  vertical-align: top;
}
.params-table th {
  background: var(--background-contrast-grey);
  font-weight: 600;
}
.btn-group {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.logs-panel {
  margin-top: 0.75rem;
  padding: 0.75rem;
  background: var(--background-contrast-grey);
  border-radius: 4px;
}
.logs-pre {
  margin: 0;
  font-size: 0.8rem;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 400px;
  overflow-y: auto;
}
</style>
