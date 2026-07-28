<template>
  <div class="page">
    <h1 class="fr-h3">Scénarios</h1>

    <div class="scenarios-layout">
      <!-- Liste des scénarios -->
      <section class="panel scenarios-list">
        <h2 class="fr-h6">Scénarios disponibles</h2>
        <div
          v-for="s in SCENARIOS"
          :key="s.id"
          :class="['scenario-item', { active: selected?.id === s.id }]"
          @click="select(s)"
        >
          <strong>{{ s.label }}</strong>
          <p class="text-muted">{{ s.description }}</p>
        </div>
      </section>

      <!-- Panneau d'exécution -->
      <div class="scenarios-run">
        <section v-if="selected" class="panel">
          <h2 class="fr-h6">{{ selected.label }}</h2>

          <!-- Paramètres -->
          <div v-if="selected.params?.length" class="form-grid fr-mb-2w">
            <template v-for="p in selected.params" :key="p.id">
              <label>{{ p.label }} *</label>
              <DatastoreSelect v-if="p.type === 'datastore'" v-model="paramValues[p.id]" />
              <input v-else v-model="paramValues[p.id]" class="fr-input" />
            </template>
          </div>

          <div class="row">
            <button class="fr-btn" @click="run" :disabled="running || !paramsReady">
              {{ running ? 'En cours…' : 'Lancer' }}
            </button>
            <button v-if="running" class="fr-btn fr-btn--secondary" @click="abort">Arrêter</button>
            <button v-if="logs.length" class="fr-btn fr-btn--secondary" @click="logs = []">Effacer</button>
          </div>
        </section>

        <section v-else class="panel">
          <p class="text-muted">Sélectionnez un scénario pour le lancer.</p>
        </section>

        <!-- Terminal -->
        <section v-if="logs.length" class="panel terminal-panel">
          <div class="terminal" ref="terminalEl">
            <div v-for="(entry, i) in logs" :key="i" :class="['terminal-line', entry.type]">
              <!-- Requête -->
              <template v-if="entry.type === 'request'">
                <span v-if="entry.label" class="term-label">{{ entry.label }}</span>
                <span class="term-arrow">→</span>
                <span class="term-method">{{ entry.method }}</span>
                <span class="term-path">{{ entry.path }}</span>
                <span v-if="entry.body" class="term-body">{{ JSON.stringify(entry.body) }}</span>
                <span v-if="entry.pending" class="term-pending">…</span>
                <template v-else>
                  <span :class="['term-status', entry.ok ? 'ok' : 'err']">← {{ entry.status }}</span>
                  <span class="term-response">{{ JSON.stringify(entry.data) }}</span>
                </template>
              </template>
              <!-- Poll -->
              <template v-else-if="entry.type === 'poll'">
                <span class="term-arrow">⟳</span>
                <span class="term-method">{{ entry.method }}</span>
                <span class="term-path">{{ entry.path }}</span>
                <span v-if="!entry.status" class="term-pending">attente…</span>
                <template v-else>
                  <span class="term-pending">[{{ entry.attempt }}/{{ entry.maxAttempts }}]</span>
                  <span :class="['term-status', entry.ok ? 'ok' : 'err']">← {{ entry.status }}</span>
                  <span class="term-response">{{ entry.data?.status }}</span>
                </template>
              </template>
              <!-- Info -->
              <template v-else-if="entry.type === 'info'">
                <span class="term-info">— {{ entry.message }}</span>
              </template>
              <!-- Message de fin -->
              <template v-else-if="entry.type === 'success'">
                <span class="term-success">✓ {{ entry.message }}</span>
              </template>
              <template v-else-if="entry.type === 'error'">
                <span class="term-error">✗ {{ entry.message }}</span>
              </template>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { api } from '../api/client'
import { identity, ACCOUNTS } from '../auth/identity'
import { SCENARIOS } from '../scenarios/index.js'
import DatastoreSelect from '../components/DatastoreSelect.vue'

const SCENARIO_ACCOUNT = ACCOUNTS.find(a => a.label === 'exploit')

const UUID = /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g
const CALL_LABELS = {
  'GET /datastores/{id}':                                    'Lecture datastore',
  'GET /administrator/datastores/{id}':                      'Détail admin datastore',
  'PATCH /administrator/datastores/{id}':                    'Association endpoint↔datastore',
  'POST /technical/stored_data':                             'Création donnée stockée',
  'DELETE /datastores/{id}/stored_data/{id}':                'Suppression donnée stockée',
  'GET /administrator/endpoints':                            'Lecture endpoints',
  'GET /administrator/users':                               'Lecture utilisateurs',
  'GET /datastores/{id}/permissions':                       'Lecture permissions',
  'POST /datastores/{id}/permissions':                      'Création permission',
  'GET /datastores/{id}/permissions/{id}':                  'Lecture permission',
  'PATCH /datastores/{id}/permissions/{id}':                'Mise à jour permission',
  'DELETE /datastores/{id}/permissions/{id}':               'Suppression permission',
  'POST /administrator/endpoints':                           'Création endpoint',
  'DELETE /administrator/endpoints/{id}':                    'Suppression endpoint',
  'POST /datastores/{id}/configurations':                    'Création configuration',
  'DELETE /datastores/{id}/configurations/{id}':             'Suppression configuration',
  'GET /datastores/{id}/configurations':                     'Lecture configurations',
  'POST /datastores/{id}/configurations/{id}/offerings':     'Création offering',
  'PUT /datastores/{id}/offerings/{id}':                     'Publication offering',
  'DELETE /datastores/{id}/offerings/{id}':                  'Dépublication offering',
  'POST /datastores/{id}/statics':                           'Upload fichier statique',
  'PUT /datastores/{id}/statics/{id}':                       'Remplacement statique',
  'GET /datastores/{id}/statics/{id}/file':                  'Téléchargement statique',
  'DELETE /datastores/{id}/statics/{id}':                    'Suppression statique',
  'GET /datastores/{id}/storages':                           'Lecture stockages',
  'POST /datastores/{id}/uploads':                           'Création livraison',
  'POST /datastores/{id}/uploads/{id}/data':                 'Dépôt fichier',
  'GET /datastores/{id}/uploads/{id}/tree':                  'Arborescence livraison',
  'DELETE /datastores/{id}/uploads/{id}/data':               'Suppression fichier livraison',
  'POST /datastores/{id}/uploads/{id}/close':                'Fermeture livraison',
  'POST /datastores/{id}/uploads/{id}/checks':               'Lancement vérifications',
  'DELETE /datastores/{id}/uploads/{id}':                    'Suppression livraison',
  'GET /datastores/{id}/checks':                             'Lecture vérifications',
  'GET /datastores/{id}/checks/executions':                  'Lecture exécutions',
  'GET /datastores/{id}/checks/executions/{id}':             'Lecture exécution',
  'DELETE /datastores/{id}/checks/executions/{id}':          'Suppression exécution',
}

function describeCall(method, path) {
  const normalized = path.replace(/\?.*$/, '').replace(UUID, '/{id}')
  return CALL_LABELS[`${method} ${normalized}`] ?? null
}

const selected = ref(null)
const paramValues = ref({})
const logs = ref([])
const running = ref(false)
const aborted = ref(false)
const terminalEl = ref(null)

const paramsReady = computed(() => {
  if (!selected.value?.params?.length) return true
  return selected.value.params.every(p => paramValues.value[p.id])
})

function select(scenario) {
  selected.value = scenario
  paramValues.value = {}
  logs.value = []
}

function abort() {
  aborted.value = true
}

async function scrollToBottom() {
  await nextTick()
  if (terminalEl.value) {
    terminalEl.value.scrollTop = terminalEl.value.scrollHeight
  }
}

async function run() {
  if (!selected.value || running.value) return
  logs.value = []
  running.value = true
  aborted.value = false

  const prevAccountId = identity.accountId
  identity.accountId = SCENARIO_ACCOUNT.id

  const cleanupFns = []
  function onCleanup(fn) { cleanupFns.push(fn) }

  async function call(method, path, body, options = {}) {
    if (aborted.value) throw new Error('Scénario interrompu')

    if (options.account) {
      const override = ACCOUNTS.find(a => a.label === options.account)
      if (override) identity.accountId = override.id
    } else {
      identity.accountId = SCENARIO_ACCOUNT.id
    }

    const entry = { type: 'request', label: describeCall(method, path), method, path, body: body ?? null, status: null, data: null, ok: false, pending: true }
    logs.value.push(entry)
    await scrollToBottom()

    const res = await api[method.toLowerCase()](path, body)
    entry.status = res.status
    entry.data = res.data
    entry.ok = res.ok
    entry.pending = false
    await scrollToBottom()

    return res
  }

  async function upload(path, content, filename, mimeType = 'application/octet-stream', extraFields = {}, method = 'POST') {
    if (aborted.value) throw new Error('Scénario interrompu')
    identity.accountId = SCENARIO_ACCOUNT.id

    const file = new File([new Blob([content], { type: mimeType })], filename, { type: mimeType })
    const entry = { type: 'request', label: describeCall(method, path), method: `${method} (file)`, path, body: `[${filename}]`, status: null, data: null, ok: false, pending: true }
    logs.value.push(entry)
    await scrollToBottom()

    const res = await api.uploadFile(path, file, extraFields, method)
    entry.status = res.status
    entry.data = res.data
    entry.ok = res.ok
    entry.pending = false
    await scrollToBottom()

    return res
  }

  async function poll(method, path, until, { maxAttempts = 30, intervalMs = 2000 } = {}) {
    if (aborted.value) throw new Error('Scénario interrompu')

    const entry = { type: 'poll', method, path, attempt: 0, maxAttempts, status: null, data: null, ok: false }
    logs.value.push(entry)
    await scrollToBottom()

    for (let i = 1; i <= maxAttempts; i++) {
      await new Promise(r => setTimeout(r, intervalMs))
      if (aborted.value) throw new Error('Scénario interrompu')

      identity.accountId = SCENARIO_ACCOUNT.id
      const res = await api[method.toLowerCase()](path)
      entry.attempt = i
      entry.status = res.status
      entry.data = res.data
      entry.ok = res.ok
      await scrollToBottom()

      if (until(res.data)) return res
    }
    throw new Error(`Timeout : condition non atteinte après ${maxAttempts} tentatives (${path})`)
  }

  try {
    await selected.value.run(call, poll, paramValues.value, onCleanup, upload)
    logs.value.push({ type: 'success', message: 'Scénario terminé avec succès' })
  } catch (e) {
    logs.value.push({ type: 'error', message: e.message })
  } finally {
    if (cleanupFns.length) {
      logs.value.push({ type: 'info', message: 'Nettoyage…' })
      await scrollToBottom()
      for (const fn of cleanupFns.reverse()) {
        try { await fn() } catch { /* ignoré */ }
      }
    }
    identity.accountId = prevAccountId
    running.value = false
    await scrollToBottom()
  }
}
</script>

<style scoped>
.scenarios-layout {
  display: flex;
  gap: 1.5rem;
  align-items: flex-start;
}

.scenarios-list {
  width: 280px;
  flex-shrink: 0;
}

.scenarios-run {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.scenario-item {
  padding: 0.75rem;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid transparent;
  margin-bottom: 0.5rem;
}

.scenario-item:hover {
  background: var(--background-alt-grey-main, #f6f6f6);
}

.scenario-item.active {
  border-color: var(--border-action-high-blue-france, #000091);
  background: var(--background-alt-blue-france, #f0f0ff);
}

.scenario-item p {
  margin: 0.25rem 0 0;
  font-size: 0.85rem;
}

.terminal-panel {
  padding: 0;
  overflow: hidden;
}

.terminal {
  background: #1e1e1e;
  color: #d4d4d4;
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.82rem;
  line-height: 1.6;
  padding: 1rem;
  max-height: 500px;
  overflow-y: auto;
  border-radius: 4px;
}

.terminal-line {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: baseline;
  padding: 1px 0;
}

.term-label { color: #dcdcaa; font-weight: bold; min-width: 14rem; }
.term-arrow { color: #569cd6; }
.term-method { color: #9cdcfe; font-weight: bold; min-width: 3.5rem; }
.term-path { color: #ce9178; }
.term-body { color: #808080; }
.term-pending { color: #808080; font-style: italic; }
.term-status.ok { color: #4ec9b0; font-weight: bold; }
.term-status.err { color: #f44747; font-weight: bold; }
.term-response { color: #808080; word-break: break-all; }
.term-info { color: #808080; font-style: italic; }
.term-success { color: #4ec9b0; font-weight: bold; }
.term-error { color: #f44747; font-weight: bold; }
</style>
