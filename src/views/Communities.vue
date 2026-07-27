<template>
  <div class="page">
    <h1 class="fr-h3">Communautés</h1>

    <section class="panel">
      <div class="row">
        <button class="fr-btn fr-btn--secondary" @click="listCommunities" :disabled="loading">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate">Nouvelle</button>
      </div>
    </section>

    <section v-if="communities.length || creating" class="panel">
      <h2 class="fr-h6">Communautés existantes</h2>
      <div v-for="c in communities" :key="c._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ c.name }}</strong>
            <span class="fr-badge fr-ml-1w">{{ c.technical_name }}</span>
            <span v-if="c.public" class="fr-badge fr-badge--success fr-ml-1w">public</span>
            <span class="config-item__meta">{{ c._id }}</span>
          </div>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="startEdit(c)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteCommunity(c._id)">Supprimer</button>
          </div>
        </div>

        <div v-if="editingId === c._id" class="config-item__edit">
          <div class="form-grid">
            <label class="fr-label">Nom</label>
            <input v-model="form.name" class="fr-input" />

            <label class="fr-label">Description</label>
            <input v-model="form.description" class="fr-input" />

            <label class="fr-label">Contact</label>
            <input v-model="form.contact" class="fr-input" />

            <label class="fr-label">Superviseur</label>
            <select v-model="form.supervisor" class="fr-select">
              <option value="">— Choisir un utilisateur —</option>
              <option v-for="u in users" :key="u._id" :value="u._id">{{ u.email ?? u.last_name ?? u._id }}</option>
            </select>

            <label class="fr-label">Public</label>
            <input type="checkbox" v-model="form.public" />
          </div>
          <div class="fr-mt-2w row">
            <button class="fr-btn" @click="updateCommunity" :disabled="loading">Mettre à jour (PATCH)</button>
            <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
          </div>
        </div>
      </div>
    </section>

    <section v-if="creating" class="panel">
      <h2 class="fr-h6">Nouvelle communauté</h2>
      <div class="form-grid">
        <label class="fr-label">Nom <span class="required">*</span></label>
        <input v-model="form.name" class="fr-input" placeholder="Nom de la communauté" />

        <label class="fr-label">Nom technique <span class="required">*</span></label>
        <input v-model="form.technical_name" class="fr-input" placeholder="max 30 car., [A-Za-z0-9_\-\.]" />

        <label class="fr-label">Superviseur <span class="required">*</span></label>
        <select v-model="form.supervisor" class="fr-select">
          <option value="">— Choisir un utilisateur —</option>
          <option v-for="u in users" :key="u._id" :value="u._id">{{ u.email ?? u.last_name ?? u._id }}</option>
        </select>

        <label class="fr-label">Description</label>
        <input v-model="form.description" class="fr-input" placeholder="Description (optionnel)" />

        <label class="fr-label">Contact</label>
        <input v-model="form.contact" class="fr-input" placeholder="Contact (optionnel)" />

        <label class="fr-label">Public</label>
        <input type="checkbox" v-model="form.public" />
      </div>
      <div class="fr-mt-2w row">
        <button class="fr-btn" @click="createCommunity" :disabled="!canCreate || loading">Créer (POST)</button>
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
import { ref, computed, onMounted } from 'vue'
import { api } from '../api/client'

const communities = ref([])
const users = ref([])
const response = ref(null)
const loading = ref(false)
const creating = ref(false)
const editingId = ref(null)

const form = ref(emptyForm())

function emptyForm() {
  return { name: '', technical_name: '', supervisor: '', description: '', contact: '', public: false }
}

const canCreate = computed(() =>
  form.value.name.trim() && form.value.technical_name.trim() && form.value.supervisor
)

onMounted(async () => {
  await Promise.all([listCommunities(), loadUsers()])
})

async function listCommunities() {
  loading.value = true
  response.value = null
  const res = await api.get('/administrator/communities?limit=1000')
  loading.value = false
  if (res.ok) {
    communities.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function loadUsers() {
  const res = await api.get('/administrator/users?limit=1000')
  if (res.ok) {
    users.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  }
}

function startCreate() {
  creating.value = true
  editingId.value = null
  form.value = emptyForm()
}

function cancelCreate() {
  creating.value = false
  form.value = emptyForm()
}

async function createCommunity() {
  const body = { name: form.value.name.trim(), technical_name: form.value.technical_name.trim(), supervisor: form.value.supervisor }
  if (form.value.description.trim()) body.description = form.value.description.trim()
  if (form.value.contact.trim()) body.contact = form.value.contact.trim()
  body.public = form.value.public

  loading.value = true
  response.value = await api.post('/administrator/communities', body)
  loading.value = false
  if (response.value.ok) {
    cancelCreate()
    await listCommunities()
  }
}

function startEdit(c) {
  creating.value = false
  editingId.value = c._id
  form.value = {
    name: c.name ?? '',
    technical_name: c.technical_name ?? '',
    supervisor: c.supervisor?._id ?? c.supervisor ?? '',
    description: c.description ?? '',
    contact: c.contact ?? '',
    public: c.public ?? false,
  }
}

function cancelEdit() {
  editingId.value = null
  form.value = emptyForm()
}

async function updateCommunity() {
  const body = {}
  if (form.value.name.trim()) body.name = form.value.name.trim()
  if (form.value.description.trim()) body.description = form.value.description.trim()
  if (form.value.contact.trim()) body.contact = form.value.contact.trim()
  if (form.value.supervisor) body.supervisor = form.value.supervisor
  body.public = form.value.public

  loading.value = true
  response.value = await api.patch(`/administrator/communities/${editingId.value}`, body)
  loading.value = false
  if (response.value.ok) {
    cancelEdit()
    await listCommunities()
  }
}

async function deleteCommunity(id) {
  if (!confirm(`Supprimer la communauté ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/administrator/communities/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listCommunities()
  }
}
</script>

<style scoped>
.required { color: var(--error-425-625); }
</style>
