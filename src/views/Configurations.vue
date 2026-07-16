<template>
  <div class="page">
    <h1 class="fr-h3">Configurations</h1>

    <section class="panel">
      <div class="row">
        <input v-model="filterDatastoreId" placeholder="Filtrer par datastore ID (optionnel)" class="fr-input" />
        <button class="fr-btn fr-btn--secondary" @click="listConfigurations" :disabled="loading">Rafraîchir</button>
        <button class="fr-btn" @click="startCreate">Nouvelle</button>
      </div>
    </section>

    <section v-if="configurations.length || editing !== null" class="panel">
      <h2 class="fr-h6">Configurations existantes</h2>
      <div v-for="cfg in configurations" :key="cfg._id" class="config-item">
        <div class="config-item__header">
          <div class="config-item__info">
            <strong>{{ cfg.name }}</strong>
            <span class="config-item__meta">{{ cfg._id }} · datastore {{ cfg.datastore }}</span>
          </div>
          <div>
            <button class="fr-btn fr-btn--secondary" @click="loadConfiguration(cfg._id, cfg.datastore)">Éditer</button>
            <button
              class="fr-btn fr-btn--secondary"
              :class="{ 'fr-btn--active': offeringsConfigId === cfg._id }"
              @click="toggleOfferings(cfg)"
            >Offerings</button>
            <button class="fr-btn fr-btn--secondary btn-danger" @click="deleteConfiguration(cfg._id, cfg.datastore)">Supprimer</button>
          </div>
        </div>

        <div v-if="editingId === cfg._id" class="config-item__edit">
          <JsonEditor v-model="editing" :rows="20">
            <template #actions="{ parsedJson, isValid }">
              <button class="fr-btn" @click="updateConfiguration(parsedJson)" :disabled="!isValid || loading">
                Mettre à jour (PUT)
              </button>
              <button class="fr-btn fr-btn--secondary" @click="cancelEdit">Annuler</button>
            </template>
          </JsonEditor>
        </div>

        <div v-if="offeringsConfigId === cfg._id" class="config-item__edit">
          <div class="offerings-header">
            <strong>Offerings</strong>
            <button class="fr-btn fr-btn--secondary fr-btn--sm" @click="showOfferingForm = !showOfferingForm">
              {{ showOfferingForm ? 'Annuler' : '+ Ajouter' }}
            </button>
          </div>

          <div v-if="showOfferingForm" class="offering-form">
            <div class="form-grid">
              <label class="fr-label">Endpoint</label>
              <EndpointSelect v-model="newOffering.endpoint" />
              <label class="fr-label">Ouvert</label>
              <label class="fr-checkbox-group">
                <input type="checkbox" v-model="newOffering.open" class="fr-checkbox-group__input" />
                <span class="fr-label">open</span>
              </label>
              <label class="fr-label">Activité publique</label>
              <label class="fr-checkbox-group">
                <input type="checkbox" v-model="newOffering.public_activity" class="fr-checkbox-group__input" />
                <span class="fr-label">public_activity</span>
              </label>
            </div>
            <button class="fr-btn" @click="createOffering" :disabled="!newOffering.endpoint || offeringsLoading">
              Publier (POST)
            </button>
          </div>

          <p v-if="offeringsLoading" class="fr-text--mention-grey">Chargement…</p>
          <p v-else-if="offerings.length === 0" class="fr-text--mention-grey">Aucune offering.</p>
          <div v-else>
            <div v-for="off in offerings" :key="off._id ?? off.id" class="offering-item">
              <div class="offering-item__info">
                <span class="fr-badge">{{ off.type }}</span>
                <span class="fr-badge" :class="off.status === 'PUBLISHED' ? 'fr-badge--success' : 'fr-badge--warning'">
                  {{ off.status }}
                </span>
                <span class="fr-badge" :class="off.open ? 'fr-badge--success' : 'fr-badge--new'">
                  {{ off.open ? 'Ouvert' : 'Fermé' }}
                </span>
                <span class="config-item__meta">{{ off._id ?? off.id }}</span>
                <span v-if="off.endpoint" class="config-item__meta">endpoint : {{ off.endpoint._id ?? off.endpoint.id ?? off.endpoint }}</span>
              </div>
              <div v-if="off.urls?.length" class="offering-urls">
                <span v-for="u in off.urls" :key="u.url" class="config-item__meta">{{ u.url }}</span>
              </div>
              <div class="offering-item__actions">
                <button class="fr-btn fr-btn--secondary fr-btn--sm" @click="syncOffering(off._id ?? off.id)" :disabled="offeringsLoading">
                  Synchroniser (PUT)
                </button>
                <button class="fr-btn fr-btn--secondary btn-danger fr-btn--sm" @click="deleteOffering(off._id ?? off.id)" :disabled="offeringsLoading">
                  Dépublier (DELETE)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="editing !== null && !editingId" class="panel">
      <h2 class="fr-h6">Nouvelle configuration</h2>
      <div class="create-toolbar">
        <input v-model="editingDatastoreId" placeholder="Datastore ID (requis)" class="fr-input" />
        <select v-model="selectedType" @change="applyTemplate" class="fr-select">
          <option value="">— Choisir un type —</option>
          <option v-for="t in CONFIG_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
      <JsonEditor v-model="editing" :rows="20">
        <template #actions="{ parsedJson, isValid }">
          <button class="fr-btn" @click="createConfiguration(parsedJson)" :disabled="!isValid || !editingDatastoreId || loading">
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
import EndpointSelect from '../components/EndpointSelect.vue'
import { CONFIG_TYPES, CONFIG_TEMPLATES } from '../api/configTemplates.js'

const filterDatastoreId = ref('')
const configurations = ref([])
const editing = ref(null)
const editingId = ref(null)
const editingDatastoreId = ref('')
const selectedType = ref('')
const response = ref(null)
const loading = ref(false)

const offeringsConfigId = ref(null)
const offeringsDatastoreId = ref(null)
const offerings = ref([])
const offeringsLoading = ref(false)
const showOfferingForm = ref(false)
const newOffering = ref({ endpoint: '', open: false, public_activity: false })

onMounted(listConfigurations)

async function listConfigurations() {
  loading.value = true
  response.value = null
  const query = filterDatastoreId.value ? `?datastore=${filterDatastoreId.value}&limit=1000` : '?limit=1000'
  const res = await api.get(`/administrator/configurations${query}`)
  loading.value = false
  if (res.ok) {
    configurations.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function loadConfiguration(id, datastoreId) {
  loading.value = true
  const res = await api.get(`/administrator/configurations/${id}`)
  loading.value = false
  if (res.ok) {
    editingId.value = id
    editingDatastoreId.value = datastoreId
    editing.value = res.data
  } else {
    response.value = res
  }
}

function startCreate() {
  editingId.value = null
  editingDatastoreId.value = filterDatastoreId.value
  selectedType.value = ''
  editing.value = {}
}

function applyTemplate() {
  if (selectedType.value && CONFIG_TEMPLATES[selectedType.value]) {
    editing.value = JSON.parse(JSON.stringify(CONFIG_TEMPLATES[selectedType.value]))
  }
}

function cancelEdit() {
  editing.value = null
  editingId.value = null
  editingDatastoreId.value = ''
  selectedType.value = ''
}

async function createConfiguration(body) {
  loading.value = true
  response.value = await api.post(`/datastores/${editingDatastoreId.value}/configurations`, body)
  loading.value = false
  if (response.value.ok) {
    editing.value = null
    await listConfigurations()
  }
}

async function updateConfiguration(body) {
  loading.value = true
  response.value = await api.put(
    `/datastores/${editingDatastoreId.value}/configurations/${editingId.value}`,
    body
  )
  loading.value = false
}

async function deleteConfiguration(id, datastoreId) {
  if (!confirm(`Supprimer la configuration ${id} ?`)) return
  loading.value = true
  response.value = await api.delete(`/datastores/${datastoreId}/configurations/${id}`)
  loading.value = false
  if (response.value.ok) {
    await listConfigurations()
  }
}

async function toggleOfferings(cfg) {
  if (offeringsConfigId.value === cfg._id) {
    offeringsConfigId.value = null
    offerings.value = []
    showOfferingForm.value = false
    return
  }
  editingId.value = null
  offeringsConfigId.value = cfg._id
  offeringsDatastoreId.value = cfg.datastore
  showOfferingForm.value = false
  newOffering.value = { endpoint: '', open: false, public_activity: false }
  await listOfferings(cfg.datastore, cfg._id)
}

async function listOfferings(datastoreId, configId) {
  offeringsLoading.value = true
  const res = await api.get(`/datastores/${datastoreId}/configurations/${configId}/offerings?limit=1000`)
  offeringsLoading.value = false
  if (res.ok) {
    offerings.value = Array.isArray(res.data) ? res.data : (res.data?.list ?? [])
  } else {
    response.value = res
  }
}

async function createOffering() {
  offeringsLoading.value = true
  response.value = await api.post(
    `/datastores/${offeringsDatastoreId.value}/configurations/${offeringsConfigId.value}/offerings`,
    {
      endpoint: newOffering.value.endpoint,
      open: newOffering.value.open,
      public_activity: newOffering.value.public_activity,
    }
  )
  offeringsLoading.value = false
  if (response.value.ok) {
    showOfferingForm.value = false
    newOffering.value = { endpoint: '', open: false, public_activity: false }
    await listOfferings(offeringsDatastoreId.value, offeringsConfigId.value)
  }
}

async function syncOffering(offeringId) {
  offeringsLoading.value = true
  response.value = await api.put(`/datastores/${offeringsDatastoreId.value}/offerings/${offeringId}`)
  offeringsLoading.value = false
  if (response.value.ok) {
    await listOfferings(offeringsDatastoreId.value, offeringsConfigId.value)
  }
}

async function deleteOffering(offeringId) {
  if (!confirm(`Dépublier l'offering ${offeringId} ?`)) return
  offeringsLoading.value = true
  response.value = await api.delete(`/datastores/${offeringsDatastoreId.value}/offerings/${offeringId}`)
  offeringsLoading.value = false
  if (response.value.ok) {
    await listOfferings(offeringsDatastoreId.value, offeringsConfigId.value)
  }
}
</script>
