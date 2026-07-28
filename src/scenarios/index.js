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

      // Mesure initiale du stockage
      await call('GET', `/datastores/${datastoreId}/storages`)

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

      // Arborescence — vérifie présence de test.geojson
      await call('GET', `/datastores/${datastoreId}/uploads/${uploadId}/tree`)
      // Stockage — vérifie augmentation après upload
      await call('GET', `/datastores/${datastoreId}/storages`)

      // Test suppression d'un fichier individuel
      const extraRes = await upload(
        `/datastores/${datastoreId}/uploads/${uploadId}/data?path=extra_to_delete.txt`,
        'fichier de test suppression',
        'extra_to_delete.txt',
        'text/plain',
      )
      if (extraRes.ok) {
        await call('DELETE', `/datastores/${datastoreId}/uploads/${uploadId}/data?path=extra_to_delete.txt`)
        // Arborescence — vérifie absence du fichier supprimé
        await call('GET', `/datastores/${datastoreId}/uploads/${uploadId}/tree`)
      }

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
      const UPLOAD_TYPE = 'VECTOR'

      // 1. Créer la livraison
      const uploadRes = await call('POST', `/datastores/${datastoreId}/uploads`, {
        name: `scenario-verif-${tag}`,
        description: 'Test de vérification complète',
        type: UPLOAD_TYPE,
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

      // 4. Lister uniquement les vérifications compatibles avec le type de la livraison
      const checksAvailableRes = await call('GET', `/datastores/${datastoreId}/checks?default_upload_type=${UPLOAD_TYPE}`)
      if (!checksAvailableRes.ok) throw new Error('Impossible de récupérer les vérifications disponibles')

      // 5. Lancer les vérifications filtrées par type
      const checkIds = (checksAvailableRes.data ?? []).map(c => c._id)
      if (!checkIds.length) throw new Error(`Aucune vérification disponible pour le type ${UPLOAD_TYPE}`)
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

  {
    id: 'statics-lifecycle',
    label: 'Cycle de vie des fichiers statiques',
    description: 'Teste l\'upload, le téléchargement, le remplacement et la suppression de fichiers statiques pour les types GEOSERVER-FTL, GEOSERVER-STYLE et ROK4-STYLE.',
    params: [
      { id: 'datastoreId', label: 'Datastore', type: 'datastore' },
    ],
    run: async (call, poll, params, onCleanup, upload) => {
      const { datastoreId } = params
      const tag = Date.now()

      const results = []
      async function tryStatic(label, fn) {
        try { await fn(); results.push({ label, ok: true }) }
        catch (err) { results.push({ label, ok: false, error: err.message }) }
      }

      // GEOSERVER-FTL : upload → téléchargement → remplacement → téléchargement → suppression
      const FTL_V1 = `<#-- Template FreeMarker scénario v1 -->
Hello \${name}!`
      const FTL_V2 = `<#-- Template FreeMarker scénario v2 -->
Hello \${name} (v2)!`

      await tryStatic('GEOSERVER-FTL', async () => {
        const ftlRes = await upload(
          `/datastores/${datastoreId}/statics`,
          FTL_V1,
          `scenario-template-${tag}.ftl`,
          'text/plain',
          { name: `scenario-ftl-${tag}`, description: 'FTL scénario test', type: 'GEOSERVER-FTL' },
        )
        if (!ftlRes.ok) throw new Error(`Échec upload GEOSERVER-FTL: ${JSON.stringify(ftlRes.data)}`)
        const ftlId = ftlRes.data._id
        onCleanup(() => call('DELETE', `/datastores/${datastoreId}/statics/${ftlId}`))

        const dlRes = await call('GET', `/datastores/${datastoreId}/statics/${ftlId}/file`)
        if (!dlRes.ok) throw new Error(`Échec téléchargement GEOSERVER-FTL: ${JSON.stringify(dlRes.data)}`)

        const replaceRes = await upload(
          `/datastores/${datastoreId}/statics/${ftlId}`,
          FTL_V2,
          `scenario-template-${tag}-v2.ftl`,
          'text/plain',
          {},
          'PUT',
        )
        if (!replaceRes.ok) throw new Error(`Échec remplacement GEOSERVER-FTL: ${JSON.stringify(replaceRes.data)}`)

        const dlV2Res = await call('GET', `/datastores/${datastoreId}/statics/${ftlId}/file`)
        if (!dlV2Res.ok) throw new Error(`Échec téléchargement GEOSERVER-FTL v2: ${JSON.stringify(dlV2Res.data)}`)
      })

      // GEOSERVER-STYLE : upload → suppression
      const SLD_CONTENT = `<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.opengis.net/sld StyledLayerDescriptor.xsd">
  <NamedLayer>
    <Name>scenario-style</Name>
    <UserStyle>
      <Title>Scenario test style</Title>
      <FeatureTypeStyle>
        <Rule>
          <PointSymbolizer>
            <Graphic>
              <Mark>
                <WellKnownName>square</WellKnownName>
                <Fill><CssParameter name="fill">#FF0000</CssParameter></Fill>
              </Mark>
              <Size>6</Size>
            </Graphic>
          </PointSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>`

      await tryStatic('GEOSERVER-STYLE', async () => {
        const styleRes = await upload(
          `/datastores/${datastoreId}/statics`,
          SLD_CONTENT,
          `scenario-style-${tag}.sld`,
          'application/vnd.ogc.sld+xml',
          { name: `scenario-style-${tag}`, description: 'SLD scénario test', type: 'GEOSERVER-STYLE' },
        )
        if (!styleRes.ok) throw new Error(`Échec upload GEOSERVER-STYLE: ${JSON.stringify(styleRes.data)}`)
        const styleId = styleRes.data._id
        onCleanup(() => call('DELETE', `/datastores/${datastoreId}/statics/${styleId}`))
      })

      // ROK4-STYLE : upload → suppression
      const ROK4_STYLE_CONTENT = JSON.stringify({
        identifier: `scenario-rok4-style-${tag}`,
        title: 'Scénario ROK4 Style',
        abstract: 'Style ROK4 créé par le scénario de test',
        palette: [],
      })

      await tryStatic('ROK4-STYLE', async () => {
        const rok4Res = await upload(
          `/datastores/${datastoreId}/statics`,
          ROK4_STYLE_CONTENT,
          `scenario-rok4-style-${tag}.json`,
          'application/json',
          { name: `scenario-rok4style-${tag}`, description: 'ROK4-STYLE scénario test', type: 'ROK4-STYLE' },
        )
        if (!rok4Res.ok) throw new Error(`Échec upload ROK4-STYLE: ${JSON.stringify(rok4Res.data)}`)
        const rok4Id = rok4Res.data._id
        onCleanup(() => call('DELETE', `/datastores/${datastoreId}/statics/${rok4Id}`))
      })

      const ok = results.filter(r => r.ok).map(r => r.label)
      const ko = results.filter(r => !r.ok)
      if (ko.length) {
        throw new Error(
          `${ok.length}/${results.length} types OK (${ok.join(', ')}) — Échecs : ${ko.map(r => `${r.label}: ${r.error}`).join(' | ')}`
        )
      }
    },
  },

  {
    id: 'configuration-publication',
    label: 'Publication d\'une configuration',
    description: 'Crée des données stockées fictives (VECTOR-DB, ROK4-PYRAMID-RASTER, ARCHIVE, GRAPH-OSRM, INDEX) puis teste la création et la publication de chaque type de configuration : WFS, WMS-VECTOR, VECTOR-TMS, WMTS-TMS, WMS-RASTER, ALTIMETRY, DOWNLOAD, ITINERARY-ISOCURVE, SEARCH.',
    params: [
      { id: 'datastoreId', label: 'Datastore', type: 'datastore' },
    ],
    run: async (call, poll, params, onCleanup, upload) => {
      const { datastoreId } = params
      const tag = Date.now()
      // Bbox monde exacte (±180/±90) rejetée par l'API ; on utilise la métropole française.
      const BBOX = { west: -5.5, south: 41.3, east: 9.6, north: 51.5 }

      // 1. Récupérer les storages du datastore
      const dsRes = await call('GET', `/datastores/${datastoreId}`)
      if (!dsRes.ok) throw new Error('Impossible de récupérer le datastore')
      const storagesData = dsRes.data?.storages?.data ?? []
      if (!storagesData.length) throw new Error('Aucun stockage de données disponible dans ce datastore')
      const storageByType = {}
      for (const s of storagesData) {
        const t = s.storage?.type
        if (t && !storageByType[t]) storageByType[t] = s.storage._id
      }
      const anyStorageId = Object.values(storageByType)[0]

      // 1b. Récupérer les endpoints déjà associés à ce datastore via l'API admin.
      // Un endpoint doit figurer dans le tableau ds.endpoints du datastore pour être utilisable
      // dans une offering — c'est ce PATCH /administrator/datastores/{id} qui crée l'association.
      // Les endpoints créés à la volée doivent donc y être ajoutés explicitement.
      const dsAdminRes = await call('GET', `/administrator/datastores/${datastoreId}`, undefined, { account: 'admin' })
      if (!dsAdminRes.ok) throw new Error('Impossible de récupérer le détail admin du datastore')

      function extractEpId(v) {
        if (!v) return null
        return typeof v === 'string' ? v : (v._id ?? v.id ?? null)
      }

      // Tableau mutable reflétant les endpoints actuels du datastore (partagé entre les appels testConfigType)
      const datastoreEndpoints = (dsAdminRes.data?.endpoints ?? []).map(e => ({
        endpoint: extractEpId(e.endpoint),
        quota: e.quota,
      }))

      const endpointByType = {}
      for (const e of (dsAdminRes.data?.endpoints ?? [])) {
        const epObj = e.endpoint
        const epType = typeof epObj === 'object' ? epObj?.type : null
        const epId = extractEpId(epObj)
        if (epType && epId && !endpointByType[epType]) endpointByType[epType] = epId
      }

      // Crée une donnée stockée via l'endpoint technique et enregistre son nettoyage
      async function createStoredData(type, typeInfos, storageId) {
        const res = await call('POST', '/technical/stored_data', {
          datastore: datastoreId,
          name: `scenario-${type.toLowerCase().replace(/-/g, '')}-${tag}`,
          type,
          storage: storageId ?? anyStorageId,
          type_infos: typeInfos,
        })
        if (!res.ok) throw new Error(`Échec création donnée stockée ${type}: ${JSON.stringify(res.data)}`)
        const id = res.data._id
        onCleanup(() => call('DELETE', `/datastores/${datastoreId}/stored_data/${id}`))
        return id
      }

      // Crée config + offering pour un type de configuration donné.
      // Réutilise un endpoint déjà dans le datastore si disponible ; en crée un sinon et l'associe via PATCH.
      async function testConfigType({ configType, endpointType, endpointUrls, buildConfigBody }) {
        let endpointId = endpointByType[endpointType]

        if (!endpointId) {
          const epRes = await call('POST', '/administrator/endpoints', {
            name: `scenario-ep-${configType.toLowerCase()}-${tag}`,
            technical_name: `sc-${configType.toLowerCase()}-${tag}`,
            type: endpointType,
            open: true,
            metadata_fi: '<metadata><title>scenario-test</title></metadata>',
            urls: endpointUrls,
          }, { account: 'admin' })
          if (!epRes.ok) throw new Error(`Échec endpoint ${configType}: ${JSON.stringify(epRes.data)}`)
          endpointId = epRes.data._id ?? epRes.data.id
          if (!endpointId) throw new Error(`Endpoint ${configType} créé sans identifiant: ${JSON.stringify(epRes.data)}`)

          // Associer l'endpoint au datastore (obligatoire avant la création d'une offering)
          datastoreEndpoints.push({ endpoint: endpointId, quota: 100 })
          const patchRes = await call('PATCH', `/administrator/datastores/${datastoreId}`, {
            endpoints: datastoreEndpoints,
          })
          if (!patchRes.ok) throw new Error(`Échec association endpoint ${configType} au datastore: ${JSON.stringify(patchRes.data)}`)

          onCleanup(async () => {
            const idx = datastoreEndpoints.findIndex(e => e.endpoint === endpointId)
            if (idx >= 0) {
              datastoreEndpoints.splice(idx, 1)
              await call('PATCH', `/administrator/datastores/${datastoreId}`, {
                endpoints: datastoreEndpoints,
              })
            }
            await call('DELETE', `/administrator/endpoints/${endpointId}`, undefined, { account: 'admin' })
          })
        }

        const configRes = await call('POST', `/datastores/${datastoreId}/configurations`, buildConfigBody(tag))
        if (!configRes.ok) throw new Error(`Échec config ${configType}: ${JSON.stringify(configRes.data)}`)
        const configId = configRes.data._id ?? configRes.data.id
        onCleanup(() => call('DELETE', `/datastores/${datastoreId}/configurations/${configId}`))

        const offeringRes = await call('POST', `/datastores/${datastoreId}/configurations/${configId}/offerings`, {
          endpoint: endpointId,
          open: true,
          public_activity: false,
          permissions: [],
        })
        if (!offeringRes.ok) throw new Error(`Échec publication ${configType}: ${JSON.stringify(offeringRes.data)}`)
        const offeringId = offeringRes.data._id ?? offeringRes.data.id
        if (!firstOfferingId) {
          firstOfferingId = offeringId
          firstConfigId = configId
          firstConfigEndpointType = endpointType
          firstConfigEndpointUrls = endpointUrls
        }
        onCleanup(async () => {
          await call('PUT', `/datastores/${datastoreId}/offerings/${offeringId}`)
          await call('DELETE', `/datastores/${datastoreId}/offerings/${offeringId}`)
        })
      }

      // Exécute fn et collecte le résultat sans interrompre le scénario
      const results = []
      let firstOfferingId = null
      let firstConfigId = null
      let firstConfigEndpointType = null
      let firstConfigEndpointUrls = null
      async function tryType(label, fn) {
        try { await fn(); results.push({ label, ok: true }) }
        catch (err) { results.push({ label, ok: false, error: err.message }) }
      }

      // 2. VECTOR-DB (POSTGRESQL) — WFS, WMS-VECTOR, VECTOR-TMS
      const RELATION = 'test_table'
      const vectorDbId = await createStoredData('VECTOR-DB', {
        relations: [{ name: RELATION, type: 'TABLE', attributes: { id: 'integer', label: 'text' }, primary_key: ['id'] }],
      }, storageByType['POSTGRESQL'])

      // Upload un style SLD minimal pour WMS-VECTOR (le champ style est @NotNull côté serveur)
      const SLD_CONTENT = `<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.opengis.net/sld StyledLayerDescriptor.xsd">
  <NamedLayer>
    <Name>scenario-style</Name>
    <UserStyle>
      <Title>Scenario test style</Title>
      <FeatureTypeStyle>
        <Rule>
          <PointSymbolizer>
            <Graphic>
              <Mark>
                <WellKnownName>square</WellKnownName>
                <Fill><CssParameter name="fill">#FF0000</CssParameter></Fill>
              </Mark>
              <Size>6</Size>
            </Graphic>
          </PointSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>`
      const styleUploadRes = await upload(
        `/datastores/${datastoreId}/statics`,
        SLD_CONTENT,
        `scenario-style-${tag}.sld`,
        'application/vnd.ogc.sld+xml',
        { name: `scenario-style-${tag}`, type: 'GEOSERVER-STYLE' },
      )
      if (!styleUploadRes.ok) throw new Error(`Échec upload style SLD: ${JSON.stringify(styleUploadRes.data)}`)
      const styleId = styleUploadRes.data._id
      onCleanup(() => call('DELETE', `/datastores/${datastoreId}/statics/${styleId}`))

      await tryType('WFS', () => testConfigType({
        configType: 'WFS',
        endpointType: 'WFS',
        endpointUrls: [{ type: 'WFS', url: 'https://data.geopf.fr/wfs/ows' }],
        buildConfigBody: t => ({
          name: `scenario-config-wfs-${t}`,
          layer_name: `scenario_wfs_${t}`,
          type: 'WFS',
          type_infos: {
            bbox: BBOX,
            used_data: [{
              stored_data: vectorDbId,
              expose_primary_key: false,
              relations: [{ native_name: RELATION, public_name: RELATION, abstract: 'Test scénario', title: 'Scénario WFS', keywords: [] }],
            }],
          },
        }),
      }))

      await tryType('WMS-VECTOR', () => testConfigType({
        configType: 'WMS-VECTOR',
        endpointType: 'WMS-VECTOR',
        endpointUrls: [{ type: 'WMS', url: 'https://data.geopf.fr/wms-v/ows' }],
        buildConfigBody: t => ({
          name: `scenario-config-wmsvector-${t}`,
          layer_name: `scenario_wmsvector_${t}`,
          type: 'WMS-VECTOR',
          type_infos: {
            bbox: BBOX,
            title: 'Scénario WMS-VECTOR',
            abstract: 'Test scénario',
            keywords: [],
            used_data: [{ stored_data: vectorDbId, relations: [{ name: RELATION, style: styleId, ftl: null }] }],
          },
        }),
      }))

      await tryType('VECTOR-TMS', () => testConfigType({
        configType: 'VECTOR-TMS',
        endpointType: 'VECTOR-TMS',
        endpointUrls: [{ type: 'TMS', url: 'https://data.geopf.fr/tms/1.0.0' }],
        buildConfigBody: t => ({
          name: `scenario-config-vectortms-${t}`,
          layer_name: `scenario_vectortms_${t}`,
          type: 'VECTOR-TMS',
          type_infos: {
            used_data: [{
              stored_data: vectorDbId,
              relations: [{ native_name: RELATION, public_name: RELATION, abstract: 'Test scénario' }],
            }],
          },
        }),
      }))

      // 3. ROK4-PYRAMID-RASTER (S3/FILESYSTEM) — WMTS-TMS, WMS-RASTER, ALTIMETRY
      // Attention : WMTS-TMS et WMS-RASTER valident les niveaux contre le TMS "PM" en base.
      // Ces types peuvent échouer si le TMS n'est pas provisionné dans l'environnement.
      const ROK4_LEVELS = ['0', '5', '10', '15', '18']
      const rok4Id = await createStoredData('ROK4-PYRAMID-RASTER', {
        tms: 'PM',
        levels: ROK4_LEVELS,
        channels_format: 'UINT8',
        channels_number: 3,
        compression: 'JPG',
        nodata_value: '255,255,255',
      }, storageByType['S3'] ?? storageByType['FILESYSTEM'])

      await tryType('WMTS-TMS', () => testConfigType({
        configType: 'WMTS-TMS',
        endpointType: 'WMTS-TMS',
        endpointUrls: [
          { type: 'WMTS', url: 'https://data.geopf.fr/wmts' },
          { type: 'TMS', url: 'https://data.geopf.fr/tms/1.0.0' },
        ],
        buildConfigBody: t => ({
          name: `scenario-config-wmtstms-${t}`,
          layer_name: `scenario_wmtstms_${t}`,
          type: 'WMTS-TMS',
          type_infos: {
            bbox: BBOX,
            title: 'Scénario WMTS-TMS',
            abstract: 'Test scénario',
            keywords: [],
            styles: [],
            getfeatureinfo: null,
            // top_level = vue d'ensemble (pixels larges, petit numéro) ; bottom_level = détail max (pixels fins, grand numéro)
            used_data: [{ stored_data: rok4Id, bottom_level: '18', top_level: '0' }],
          },
        }),
      }))

      await tryType('WMS-RASTER', () => testConfigType({
        configType: 'WMS-RASTER',
        endpointType: 'WMS-RASTER',
        endpointUrls: [{ type: 'WMS', url: 'https://data.geopf.fr/wms-r/ows' }],
        buildConfigBody: t => ({
          name: `scenario-config-wmsraster-${t}`,
          layer_name: `scenario_wmsraster_${t}`,
          type: 'WMS-RASTER',
          type_infos: {
            bbox: BBOX,
            title: 'Scénario WMS-RASTER',
            abstract: 'Test scénario',
            keywords: [],
            styles: [],
            getfeatureinfo: null,
            interpolation: 'BICUBIC',
            bottom_resolution: null,
            top_resolution: null,
            used_data: [{ stored_data: rok4Id, bottom_level: '18', top_level: '0' }],
          },
        }),
      }))

      await tryType('ALTIMETRY', () => testConfigType({
        configType: 'ALTIMETRY',
        endpointType: 'ALTIMETRY',
        endpointUrls: [{ type: 'ALTIMETRY', url: 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json' }],
        buildConfigBody: t => ({
          name: `scenario-config-altimetry-${t}`,
          layer_name: `scenario_altimetry_${t}`,
          type: 'ALTIMETRY',
          type_infos: {
            bbox: BBOX,
            title: 'Scénario Altimétrie',
            abstract: 'Test scénario',
            keywords: [],
            used_data: [{
              stored_data: rok4Id,
              title: 'Couche altimétrie scénario',
              // bbox: null provoque une NPE côté serveur (getWest() sur null) — fournir une bbox réelle
              bbox: BBOX,
              source: { value: 'scenario-source' },
              accuracy: { value: 'scenario-accuracy' },
            }],
          },
        }),
      }))

      // 4. ARCHIVE (S3/FILESYSTEM) — DOWNLOAD
      const archiveId = await createStoredData('ARCHIVE', { files_number: 1 },
        storageByType['S3'] ?? storageByType['FILESYSTEM'])

      await tryType('DOWNLOAD', () => testConfigType({
        configType: 'DOWNLOAD',
        endpointType: 'DOWNLOAD',
        endpointUrls: [{ type: 'DOWNLOAD', url: 'https://data.geopf.fr/telechargement/inspire' }],
        buildConfigBody: t => ({
          name: `scenario-config-download-${t}`,
          layer_name: `scenario_download_${t}`,
          type: 'DOWNLOAD',
          type_infos: {
            title: { fr: 'Titre téléchargement scénario', en: 'Scenario download title' },
            abstract: { fr: 'Description téléchargement', en: 'Download description' },
            keywords: [],
            product_identifier: null,
            namespace: null,
            rights: null,
            used_data: [{
              stored_data: archiveId,
              sub_name: 'scenario_archive',
              title: { fr: 'Archive de test', en: 'Test archive' },
              abstract: { fr: 'Archive scénario', en: 'Scenario archive' },
              keywords: [],
              format: null,
              zone: null,
              rights: null,
              thematic: null,
              resolution: null,
            }],
          },
        }),
      }))

      // 5. GRAPH-OSRM (POSTGRESQL-ROUTING) — ITINERARY-ISOCURVE
      // Pour GRAPH-OSRM, `attributes` doit être absent du used_data de la configuration.
      const GRAPH_PROFILE = 'car'
      const GRAPH_OPTIM = 'fastest'
      const graphId = await createStoredData('GRAPH-OSRM', {
        attributes: ['distance', 'duration'],
        modes: [{ profile: GRAPH_PROFILE, optimization: GRAPH_OPTIM, md5: 'scenario-test-md5' }],
      }, storageByType['POSTGRESQL-ROUTING'] ?? anyStorageId)

      await tryType('ITINERARY-ISOCURVE', () => testConfigType({
        configType: 'ITINERARY-ISOCURVE',
        endpointType: 'ITINERARY-ISOCURVE',
        endpointUrls: [
          { type: 'ITINERARY', url: 'https://data.geopf.fr/navigation' },
          { type: 'ISOCURVE', url: 'https://data.geopf.fr/navigation' },
        ],
        buildConfigBody: t => ({
          name: `scenario-config-itinerary-${t}`,
          layer_name: `scenario_itinerary_${t}`,
          type: 'ITINERARY-ISOCURVE',
          type_infos: {
            bbox: BBOX,
            title: 'Scénario Itinéraire',
            abstract: 'Test scénario',
            keywords: [],
            limits: { steps: 16, constraints: 3, duration: 43200, distance: 1000000 },
            constraints: null,
            srss: [],
            used_data: [{
              stored_data: graphId,
              profile: GRAPH_PROFILE,
              optimization: GRAPH_OPTIM,
              cost_column: null,
              reverse_cost_column: null,
              cost_type: null,
              costing: null,
            }],
          },
        }),
      }))

      // 6. INDEX (OPENSEARCH) — SEARCH
      const indexId = await createStoredData('INDEX', {
        fields: { id: 'text', label: 'text' },
        count: 100,
        is_search_layer: false,
      }, storageByType['OPENSEARCH'] ?? anyStorageId)

      await tryType('SEARCH', () => testConfigType({
        configType: 'SEARCH',
        endpointType: 'SEARCH',
        endpointUrls: [{ type: 'SEARCH', url: 'https://data.geopf.fr/geocodage/search' }],
        buildConfigBody: t => ({
          name: `scenario-config-search-${t}`,
          layer_name: `scenario_search_${t}`,
          type: 'SEARCH',
          type_infos: {
            title: 'Scénario Recherche',
            abstract: 'Test scénario',
            keywords: [],
            used_data: [{ stored_data: indexId }],
          },
        }),
      }))

      // 7. Bilan configurations
      await call('GET', `/datastores/${datastoreId}/configurations?limit=100`)

      // 8. Permission CRUD — nécessite une offering sur un endpoint fermé (open: false)
      if (firstConfigId) {
        const usersRes = await call('GET', '/administrator/users?limit=1000')
        const users = Array.isArray(usersRes.data) ? usersRes.data : (usersRes.data?.list ?? [])
        const firstUserId = users[0]?._id ?? users[0]?.id
        if (!firstUserId) throw new Error('Aucun utilisateur disponible pour créer une permission')

        // Endpoint fermé dédié (open: false obligatoire pour pouvoir créer des permissions)
        // Même type que la première config réussie pour que l'offering soit valide
        const permEpRes = await call('POST', '/administrator/endpoints', {
          name: `scenario-ep-perm-${tag}`,
          technical_name: `sc-perm-${tag}`,
          type: firstConfigEndpointType,
          open: false,
          metadata_fi: '<metadata><title>scenario-test</title></metadata>',
          urls: firstConfigEndpointUrls,
        }, { account: 'admin' })
        if (!permEpRes.ok) throw new Error(`Échec endpoint permission: ${JSON.stringify(permEpRes.data)}`)
        const permEpId = permEpRes.data._id ?? permEpRes.data.id
        datastoreEndpoints.push({ endpoint: permEpId, quota: 100 })
        await call('PATCH', `/administrator/datastores/${datastoreId}`, { endpoints: datastoreEndpoints })
        onCleanup(async () => {
          const idx = datastoreEndpoints.findIndex(e => e.endpoint === permEpId)
          if (idx >= 0) {
            datastoreEndpoints.splice(idx, 1)
            await call('PATCH', `/administrator/datastores/${datastoreId}`, { endpoints: datastoreEndpoints })
          }
          await call('DELETE', `/administrator/endpoints/${permEpId}`, undefined, { account: 'admin' })
        })

        // Offering fermée sur la première configuration réussie
        const closedOffRes = await call('POST', `/datastores/${datastoreId}/configurations/${firstConfigId}/offerings`, {
          endpoint: permEpId,
          open: false,
          public_activity: false,
          permissions: [],
        })
        if (!closedOffRes.ok) throw new Error(`Échec offering permission: ${JSON.stringify(closedOffRes.data)}`)
        const closedOffId = closedOffRes.data._id ?? closedOffRes.data.id
        onCleanup(async () => {
          await call('PUT', `/datastores/${datastoreId}/offerings/${closedOffId}`)
          await call('DELETE', `/datastores/${datastoreId}/offerings/${closedOffId}`)
        })

        const permLicence = `scenario-licence-${tag}`
        const permRes = await call('POST', `/datastores/${datastoreId}/permissions`, {
          type: 'ACCOUNT',
          licence: permLicence,
          offerings: [closedOffId],
          only_oauth: false,
          users: [firstUserId],
        })
        if (!permRes.ok) throw new Error(`Échec création permission: ${JSON.stringify(permRes.data)}`)

        // L'API ne retourne pas l'ID en réponse au POST — on relit la liste pour retrouver la permission par sa licence
        const permsListRes = await call('GET', `/datastores/${datastoreId}/permissions?limit=1000`)
        if (!permsListRes.ok) throw new Error(`Impossible de lister les permissions: ${JSON.stringify(permsListRes.data)}`)
        const permsList = Array.isArray(permsListRes.data) ? permsListRes.data : (permsListRes.data?.list ?? [])
        const createdPerm = permsList.find(p => p.licence === permLicence)
        if (!createdPerm?._id) throw new Error(`Permission créée mais introuvable dans la liste (réponse POST: ${JSON.stringify(permRes.data)})`)
        const permId = createdPerm._id
        onCleanup(() => call('DELETE', `/datastores/${datastoreId}/permissions/${permId}`))

        const getPermRes = await call('GET', `/datastores/${datastoreId}/permissions/${permId}`)
        if (!getPermRes.ok) throw new Error(`Échec lecture permission: ${JSON.stringify(getPermRes.data)}`)
        // PATCH n'accepte que les champs éditables avec des IDs (pas les objets imbriqués ni les champs en lecture seule)
        const patchRes = await call('PATCH', `/datastores/${datastoreId}/permissions/${permId}`, {
          licence: 'scenario-licence-modifiée',
          offerings: [closedOffId],
          only_oauth: false,
          users: [firstUserId],
        })
        if (!patchRes.ok) throw new Error(`Échec mise à jour permission: ${JSON.stringify(patchRes.data)}`)
      }

      const ok = results.filter(r => r.ok).map(r => r.label)
      const ko = results.filter(r => !r.ok)
      if (ko.length) {
        throw new Error(
          `${ok.length}/${results.length} types OK (${ok.join(', ')}) — Échecs : ${ko.map(r => `${r.label}: ${r.error}`).join(' | ')}`
        )
      }
    },
  },
]
