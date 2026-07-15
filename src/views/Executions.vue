<template>
  <div class="page">
    <h1>Exécutions de vérification</h1>

    <section class="card">
      <div class="row">
        <input v-model="datastoreId" placeholder="ID du datastore" class="input-id" />
        <button @click="listExecutions" :disabled="!datastoreId || loading">Rafraîchir</button>
      </div>
    </section>

    <section v-if="executions.length" class="card">
      <h2>Exécutions</h2>
      <div v-for="ex in executions" :key="ex._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ ex.status }}</strong>
            <span class="config-item__meta">{{ ex._id }}</span>
          </div>
          <div>
            <button @click="loadExecution(ex._id)">Détail</button>
            <button @click="loadLogs(ex._id)">Logs</button>
            <button class="btn-danger" @click="cancelExecution(ex._id)">Annuler</button>
          </div>
        </div>
      </div>
    </section>

    <section v-if="detail !== null" class="card">
      <h2>Détail — {{ detailId }}</h2>
      <pre class="json-pre">{{ JSON.stringify(detail, null, 2) }}</pre>
    </section>

    <section v-if="logs !== null" class="card">
      <h2>Logs — {{ logsId }}</h2>
      <pre class="json-pre">{{ typeof logs === 'string' ? logs : JSON.stringify(logs, null, 2) }}</pre>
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

const datastoreId = ref('')
const executions = ref([])
const detail = ref(null)
const detailId = ref(null)
const logs = ref(null)
const logsId = ref(null)
const response = ref(null)
const loading = ref(false)

async function listExecutions() {
  loading.value = true
  response.value = null
  detail.value = null
  logs.value = null
  const res = await api.get(`/datastores/${datastoreId.value}/checks/executions`)
  loading.value = false
  if (res.ok) {
    executions.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function loadExecution(id) {
  loading.value = true
  logs.value = null
  const res = await api.get(`/datastores/${datastoreId.value}/checks/executions/${id}`)
  loading.value = false
  if (res.ok) {
    detailId.value = id
    detail.value = res.data
  } else {
    response.value = res
  }
}

async function loadLogs(id) {
  loading.value = true
  detail.value = null
  const res = await api.get(`/datastores/${datastoreId.value}/checks/executions/${id}/logs`)
  loading.value = false
  if (res.ok) {
    logsId.value = id
    logs.value = res.data
  } else {
    response.value = res
  }
}

async function cancelExecution(id) {
  if (!confirm(`Annuler l'exécution ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/datastores/${datastoreId.value}/checks/executions/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listExecutions()
  }
}
</script>
