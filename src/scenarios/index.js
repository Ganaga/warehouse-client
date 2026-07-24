export const SCENARIOS = [
  {
    id: 'livraison-lifecycle',
    label: 'Cycle de vie d\'une livraison',
    description: 'Crée une livraison dans un datastore existant, la ferme, lance les vérifications standard, puis supprime la livraison.',
    params: [
      { id: 'datastoreId', label: 'Datastore', type: 'datastore' },
    ],
    run: async (call, poll, params, onCleanup, upload) => {
      const { datastoreId } = params
      const tag = Date.now()

      const uploadRes = await call('POST', `/datastores/${datastoreId}/uploads`, {
        name: `scenario-${tag}`,
        description: 'Livraison créée par le scénario de test',
        type: 'VECTOR',
        srs: 'EPSG:4326',
      })
      if (!uploadRes.ok) throw new Error('Échec création livraison')
      const uploadId = uploadRes.data._id
      onCleanup(async () => {
        const s = await call('GET', `/datastores/${datastoreId}/uploads/${uploadId}`)
        if (s.ok && s.data?.status === 'CHECKING') {
          const exRes = await call('GET', `/datastores/${datastoreId}/checks/executions?upload=${uploadId}&limit=100`)
          const execs = Array.isArray(exRes.data) ? exRes.data : (exRes.data?.list ?? [])
          for (const ex of execs) {
            await call('DELETE', `/datastores/${datastoreId}/checks/executions/${ex._id}`)
          }
          await poll('GET', `/datastores/${datastoreId}/uploads/${uploadId}`, d => d?.status !== 'CHECKING', { maxAttempts: 30, intervalMs: 2000 })
        }
        await call('DELETE', `/datastores/${datastoreId}/uploads/${uploadId}`)
      })

      const fileRes = await upload(
        `/datastores/${datastoreId}/uploads/${uploadId}/data?path=test.geojson`,
        '{"type":"FeatureCollection","features":[]}',
        'test.geojson',
        'application/geo+json',
      )
      if (!fileRes.ok) throw new Error('Échec dépôt fichier de test')

      const closeRes = await call('POST', `/datastores/${datastoreId}/uploads/${uploadId}/close`)
      if (!closeRes.ok) throw new Error('Échec fermeture livraison')

      await call('POST', `/datastores/${datastoreId}/uploads/${uploadId}/checks`, [])
    },
  },

  {
    id: 'livraison-verification-complete',
    label: 'Vérification complète d\'une livraison',
    description: 'Crée une livraison, la ferme, lance les vérifications, attend la fin de chaque exécution et affiche les résultats. Nettoie tout à la fin.',
    params: [
      { id: 'datastoreId', label: 'Datastore', type: 'datastore' },
    ],
    run: async (call, poll, params, onCleanup, upload) => {
      const { datastoreId } = params
      const tag = Date.now()

      // 1. Créer la livraison
      const uploadRes = await call('POST', `/datastores/${datastoreId}/uploads`, {
        name: `scenario-verif-${tag}`,
        description: 'Test de vérification complète',
        type: 'VECTOR',
        srs: 'EPSG:4326',
      })
      if (!uploadRes.ok) throw new Error('Échec création livraison')
      const uploadId = uploadRes.data._id
      onCleanup(async () => {
        const s = await call('GET', `/datastores/${datastoreId}/uploads/${uploadId}`)
        if (s.ok && s.data?.status === 'CHECKING') {
          const exRes = await call('GET', `/datastores/${datastoreId}/checks/executions?upload=${uploadId}&limit=100`)
          const execs = Array.isArray(exRes.data) ? exRes.data : (exRes.data?.list ?? [])
          for (const ex of execs) {
            await call('DELETE', `/datastores/${datastoreId}/checks/executions/${ex._id}`)
          }
          await poll('GET', `/datastores/${datastoreId}/uploads/${uploadId}`, d => d?.status !== 'CHECKING', { maxAttempts: 30, intervalMs: 2000 })
        }
        await call('DELETE', `/datastores/${datastoreId}/uploads/${uploadId}`)
      })

      // 2. Déposer un fichier de test
      const fileRes = await upload(
        `/datastores/${datastoreId}/uploads/${uploadId}/data?path=test.geojson`,
        '{"type":"FeatureCollection","features":[]}',
        'test.geojson',
        'application/geo+json',
      )
      if (!fileRes.ok) throw new Error('Échec dépôt fichier de test')

      // 3. Fermer la livraison
      const closeRes = await call('POST', `/datastores/${datastoreId}/uploads/${uploadId}/close`)
      if (!closeRes.ok) throw new Error('Échec fermeture livraison')

      // 4. Lister les vérifications disponibles dans le datastore
      const checksAvailableRes = await call('GET', `/datastores/${datastoreId}/checks`)
      if (!checksAvailableRes.ok) throw new Error('Impossible de récupérer les vérifications disponibles')

      // 5. Lancer toutes les vérifications disponibles
      const checkIds = (checksAvailableRes.data ?? []).map(c => c._id)
      const launchRes = await call('POST', `/datastores/${datastoreId}/uploads/${uploadId}/checks`, checkIds)
      if (!launchRes.ok) throw new Error('Échec lancement vérifications')

      // 6. Récupérer les exécutions créées pour cette livraison
      const execsRes = await call('GET', `/datastores/${datastoreId}/checks/executions?upload=${uploadId}&limit=100`)
      if (!execsRes.ok) throw new Error('Impossible de récupérer les exécutions de vérification')
      const executions = Array.isArray(execsRes.data) ? execsRes.data : (execsRes.data?.list ?? [])
      if (!executions.length) throw new Error('Aucune exécution de vérification créée')

      // 7. Attendre la fin de chaque exécution
      const TERMINAL = ['SUCCESS', 'FAILURE']
      for (const exec of executions) {
        await poll(
          'GET',
          `/datastores/${datastoreId}/checks/executions/${exec._id}`,
          d => TERMINAL.includes(d?.status),
          { maxAttempts: 60, intervalMs: 2000 },
        )
      }

      // 8. Bilan final des exécutions
      await call('GET', `/datastores/${datastoreId}/checks/executions?upload=${uploadId}&limit=100`)
    },
  },
]
