<template>
  <div class="page">
    <h1 class="fr-h3">Permissions</h1>

    <section class="panel">
      <div class="row">
        <DatastoreSelect v-model="datastoreId" />
        <button class="fr-btn fr-btn--secondary" @click="listPermissions" :disabled="loading || !datastoreId">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate" :disabled="!datastoreId">Nouvelle</button>
      </div>
    </section>

    <section v-if="permissions.length || editingId !== null" class="panel">
      <h2 class="fr-h6">Permissions existantes</h2>
      <div v-for="perm in permissions" :key="perm._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ perm.licence }}</strong>
            <span class="fr-badge fr-ml-1w">{{ perm.beneficiary?.type ?? '?' }}</span>
            <span v-if="perm.only_oauth" class="fr-badge fr-badge--info fr-ml-1w">OAuth only</span>
            <span class="config-item__meta">{{ perm._id }}</span>
            <span v-if="perm.end_date" class="config-item__meta">Expire : {{ perm.end_date }}</span>
            <span v-if="perm.beneficiary" class="config-item__meta">
              Bénéficiaire :
              {{ perm.beneficiary.last_name ? `${perm.beneficiary.first_name} ${perm.beneficiary.last_name}` : (perm.beneficiary.name ?? perm.beneficiary._id) }}
            </span>
            <span class="config-item__meta">{{ perm.offerings?.length ?? 0 }} offre(s)</span>
          </div>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadPermission(perm._id)">Éditer</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deletePermission(perm._id)">Supprimer</button>
          </div>
        </div>

        <div v-if="editingId === perm._id" class="config-item__edit">
          <JsonEditor v-model="editing" :rows="14">
            <template #actions="{ parsedJson, isValid }">
              <button class="fr-btn" @click="updatePermission(parsedJson)" :disabled="!isValid || loading">
                Mettre à jour (PATCH)
              </button>
              <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
            </template>
          </JsonEditor>
        </div>
      </div>
    </section>

    <section v-if="creating" class="panel">
      <h2 class="fr-h6">Nouvelle permission</h2>

      <div class="form-grid">
        <label class="fr-label">Type</label>
        <select v-model="form.type" class="fr-select">
          <option value="">— Choisir —</option>
          <option value="ACCOUNT">ACCOUNT (utilisateurs)</option>
          <option value="COMMUNITY">COMMUNITY (communautés)</option>
        </select>

        <label class="fr-label">Licence</label>
        <input v-model="form.licence" class="fr-input" placeholder="Licence" />

        <label class="fr-label">Date de fin</label>
        <input v-model="form.end_date" type="datetime-local" class="fr-input" />

        <label class="fr-label">OAuth seulement</label>
        <label class="fr-checkbox-group">
          <input type="checkbox" v-model="form.only_oauth" class="fr-checkbox-group__input" />
          <span class="fr-label">only_oauth</span>
        </label>
      </div>

      <div class="picker-section">
        <strong class="fr-label">Offerings</strong>
        <div class="picker-row">
          <select v-model="form.selectedOffering" class="fr-select" :disabled="formOfferings.length === 0">
            <option value="">— Choisir une offering —</option>
            <option v-for="o in formOfferings" :key="o._id" :value="o._id">
              {{ o.type }} — {{ o.layer_name }} ({{ o._id }})
            </option>
          </select>
          <button class="fr-btn fr-btn--secondary" @click="addItem('offerings', 'selectedOffering')" :disabled="!form.selectedOffering">
            + Ajouter
          </button>
        </div>
        <p v-if="formOfferings.length === 0" class="fr-text--mention-grey">Aucune offering disponible pour ce datastore.</p>
        <div class="tag-list">
          <span v-for="id in form.offerings" :key="id" class="fr-tag">
            {{ offeringLabel(id) }}
            <button class="fr-tag__dismiss" @click="removeItem('offerings', id)">×</button>
          </span>
        </div>
      </div>

      <div v-if="form.type === 'ACCOUNT'" class="picker-section">
        <strong class="fr-label">Utilisateurs</strong>
        <div class="picker-row">
          <select v-model="form.selectedUser" class="fr-select">
            <option value="">— Choisir un utilisateur —</option>
            <option v-for="u in formUsers" :key="u._id" :value="u._id">
              {{ u.first_name }} {{ u.last_name }} ({{ u._id }})
            </option>
          </select>
          <button class="fr-btn fr-btn--secondary" @click="addItem('users', 'selectedUser')" :disabled="!form.selectedUser">
            + Ajouter
          </button>
        </div>
        <div class="tag-list">
          <span v-for="id in form.users" :key="id" class="fr-tag">
            {{ userLabel(id) }}
            <button class="fr-tag__dismiss" @click="removeItem('users', id)">×</button>
          </span>
        </div>
      </div>

      <div v-if="form.type === 'COMMUNITY'" class="picker-section">
        <strong class="fr-label">Communautés</strong>
        <div class="picker-row">
          <select v-model="form.selectedCommunity" class="fr-select">
            <option value="">— Choisir une communauté —</option>
            <option v-for="c in formCommunities" :key="c._id" :value="c._id">
              {{ c.name }} ({{ c._id }})
            </option>
          </select>
          <button class="fr-btn fr-btn--secondary" @click="addItem('communities', 'selectedCommunity')" :disabled="!form.selectedCommunity">
            + Ajouter
          </button>
        </div>
        <div class="tag-list">
          <span v-for="id in form.communities" :key="id" class="fr-tag">
            {{ communityLabel(id) }}
            <button class="fr-tag__dismiss" @click="removeItem('communities', id)">×</button>
          </span>
        </div>
      </div>

      <div class="fr-mt-2w">
        <button class="fr-btn" @click="createPermission" :disabled="!canCreate || loading">Créer (POST)</button>
        <button class="fr-btn fr-btn--secondary fr-ml-1w" @click="cancelCreate">Annuler</button>
      </div>
    </section>

    <div v-if="response" class="fr-alert fr-mt-2w" :class="response.ok ? 'fr-alert--success' : 'fr-alert--error'">
      <h3 class="fr-alert__title">{{ response.status }}</h3>
      <pre class="json-pre">{{ JSON.stringify(response.data, null, 2) }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { api } from '../api/client'
import JsonEditor from '../components/JsonEditor.vue'
import DatastoreSelect from '../components/DatastoreSelect.vue'

const datastoreId = ref('')
const permissions = ref([])
const editing = ref(null)
const editingId = ref(null)
const response = ref(null)
const loading = ref(false)

const creating = ref(false)
const form = ref(emptyForm())
const formOfferings = ref([])
const formUsers = ref([])
const formCommunities = ref([])

function emptyForm() {
  return {
    type: '',
    licence: '',
    end_date: '',
    only_oauth: false,
    offerings: [],
    users: [],
    communities: [],
    selectedOffering: '',
    selectedUser: '',
    selectedCommunity: '',
  }
}

const canCreate = computed(() => {
  const f = form.value
  const hasOffering = f.offerings.length > 0 || !!f.selectedOffering
  if (!f.type || !f.licence || !hasOffering) return false
  if (f.type === 'ACCOUNT') return f.users.length > 0 || !!f.selectedUser
  if (f.type === 'COMMUNITY') return f.communities.length > 0 || !!f.selectedCommunity
  return false
})

function offeringLabel(id) {
  const o = formOfferings.value.find(x => x._id === id)
  return o ? `${o.type} — ${o.layer_name}` : id
}

function userLabel(id) {
  const u = formUsers.value.find(x => x._id === id)
  return u ? `${u.first_name} ${u.last_name}` : id
}

function communityLabel(id) {
  const c = formCommunities.value.find(x => x._id === id)
  return c ? c.name : id
}

function addItem(listKey, selectKey) {
  const id = form.value[selectKey]
  if (id && !form.value[listKey].includes(id)) {
    form.value[listKey].push(id)
  }
  form.value[selectKey] = ''
}

function removeItem(listKey, id) {
  form.value[listKey] = form.value[listKey].filter(x => x !== id)
}

async function startCreate() {
  creating.value = true
  editingId.value = null
  editing.value = null
  form.value = emptyForm()

  const [offRes, usersRes, commRes] = await Promise.all([
    api.get(`/datastores/${datastoreId.value}/offerings?limit=1000`),
    api.get('/administrator/users?limit=1000'),
    api.get('/administrator/communities?limit=1000'),
  ])
  if (offRes.ok) formOfferings.value = Array.isArray(offRes.data) ? offRes.data : (offRes.data?.list ?? [])
  if (usersRes.ok) formUsers.value = Array.isArray(usersRes.data) ? usersRes.data : (usersRes.data?.list ?? [])
  if (commRes.ok) formCommunities.value = Array.isArray(commRes.data) ? commRes.data : (commRes.data?.list ?? [])
}

function cancelCreate() {
  creating.value = false
  form.value = emptyForm()
}

async function createPermission() {
  const f = form.value
  if (f.selectedOffering && !f.offerings.includes(f.selectedOffering)) f.offerings.push(f.selectedOffering)
  if (f.selectedUser && !f.users.includes(f.selectedUser)) f.users.push(f.selectedUser)
  if (f.selectedCommunity && !f.communities.includes(f.selectedCommunity)) f.communities.push(f.selectedCommunity)

  const body = {
    type: f.type,
    licence: f.licence,
    offerings: f.offerings,
    only_oauth: f.only_oauth,
  }
  if (f.end_date) body.end_date = f.end_date
  if (f.type === 'ACCOUNT') body.users = f.users
  if (f.type === 'COMMUNITY') body.communities = f.communities

  loading.value = true
  response.value = await api.post(`/datastores/${datastoreId.value}/permissions`, body)
  loading.value = false
  if (response.value.ok) {
    cancelCreate()
    await listPermissions()
  }
}

async function listPermissions() {
  if (!datastoreId.value) return
  loading.value = true
  response.value = null
  const res = await api.get(`/datastores/${datastoreId.value}/permissions?limit=1000`)
  loading.value = false
  if (res.ok) {
    permissions.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function loadPermission(id) {
  loading.value = true
  creating.value = false
  const res = await api.get(`/datastores/${datastoreId.value}/permissions/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    editing.value = res.data
  } else {
    response.value = res
  }
}

function cancelEdit() {
  editing.value = null
  editingId.value = null
}

async function updatePermission(body) {
  loading.value = true
  response.value = await api.patch(`/datastores/${datastoreId.value}/permissions/${editingId.value}`, body)
  loading.value = false
}

async function deletePermission(id) {
  if (!confirm(`Supprimer la permission ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/datastores/${datastoreId.value}/permissions/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listPermissions()
  }
}
</script>

<style scoped>
.picker-section {
  margin-top: 1.5rem;
}
.picker-row {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-top: 0.5rem;
}
.picker-row .fr-select {
  flex: 1;
}
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
.fr-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  background: var(--background-contrast-grey);
  padding: 0.2rem 0.6rem;
  border-radius: 2rem;
  font-size: 0.85rem;
}
.fr-tag__dismiss {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1rem;
  line-height: 1;
  padding: 0 0.1rem;
  color: var(--text-default-grey);
}
.fr-tag__dismiss:hover {
  color: var(--text-default-error);
}
</style>
