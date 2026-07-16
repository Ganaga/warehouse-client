<template>
  <div class="page">
    <h1 class="fr-h3">Vérifications</h1>

    <section class="panel">
      <div class="row">
        <button class="fr-btn fr-btn--secondary" @click="listChecks" :disabled="loading">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate">Nouvelle</button>
      </div>
    </section>

    <section v-if="checks.length" class="panel">
      <h2 class="fr-h6">Vérifications existantes</h2>
      <div v-for="c in checks" :key="c._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ c.name }}</strong>
            <span class="config-item__meta">{{ c._id }}</span>
          </div>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadCheck(c._id)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteCheck(c._id)">Supprimer</button>
          </div>
        </div>
      </div>
    </section>

    <section v-if="editing !== null" class="panel">
      <h2 class="fr-h6">{{ editingId ? `Éditer ${editingId}` : 'Nouvelle vérification' }}</h2>
      <JsonEditor v-model="editing" :rows="16">
        <template #actions="{ parsedJson, isValid }">
          <button v-if="editingId" class="fr-btn" @click="updateCheck(parsedJson)" :disabled="!isValid || loading">
            Mettre à jour (PATCH)
          </button>
          <button v-else class="fr-btn" @click="createCheck(parsedJson)" :disabled="!isValid || loading">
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

const checks = ref([])
const editing = ref(null)
const editingId = ref(null)
const response = ref(null)
const loading = ref(false)

onMounted(listChecks)

async function listChecks() {
  loading.value = true
  response.value = null
  const res = await api.get('/administrator/checks?limit=1000')
  loading.value = false
  if (res.ok) {
    checks.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function loadCheck(id) {
  loading.value = true
  const res = await api.get(`/administrator/checks/${id}`)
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

async function createCheck(body) {
  loading.value = true
  response.value = await api.post('/administrator/checks', body)
  loading.value = false
  if (response.value.ok) {
    editing.value = null
    await listChecks()
  }
}

async function updateCheck(body) {
  loading.value = true
  response.value = await api.patch(`/administrator/checks/${editingId.value}`, body)
  loading.value = false
}

async function deleteCheck(id) {
  if (!confirm(`Supprimer la vérification ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/administrator/checks/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listChecks()
  }
}
</script>
