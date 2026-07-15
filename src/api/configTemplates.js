const BASE = {
  name: 'ma-config',
  layer_name: 'ma_couche',
  metadata: [],
  attribution: null,
}

const BBOX = {
  west: -180, south: -90, east: 180, north: 90,
}

export const CONFIG_TYPES = [
  'WFS',
  'WMS-VECTOR',
  'WMTS-TMS',
  'WMS-RASTER',
  'DOWNLOAD',
  'ITINERARY-ISOCURVE',
  'ALTIMETRY',
  'SEARCH',
  'VECTOR-TMS',
  'API-FEATURES',
]

export const CONFIG_TEMPLATES = {
  'WFS': {
    ...BASE,
    type: 'WFS',
    type_infos: {
      bbox: BBOX,
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
        expose_primary_key: false,
        relations: [{
          native_name: 'nom_table',
          public_name: 'nom_public',
          abstract: 'Description de la couche',
          title: 'Titre de la couche',
          keywords: [],
        }],
      }],
    },
  },

  'WMS-VECTOR': {
    ...BASE,
    type: 'WMS-VECTOR',
    type_infos: {
      bbox: BBOX,
      title: 'Titre du service',
      abstract: 'Description du service',
      keywords: [],
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
        relations: [{
          name: 'nom_table',
          style: '<UUID du fichier de style>',
          ftl: null,
        }],
      }],
    },
  },

  'WMTS-TMS': {
    ...BASE,
    type: 'WMTS-TMS',
    type_infos: {
      bbox: BBOX,
      title: 'Titre du service',
      abstract: 'Description du service',
      keywords: [],
      styles: [],
      getfeatureinfo: null,
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
        bottom_level: '0',
        top_level: '18',
      }],
    },
  },

  'WMS-RASTER': {
    ...BASE,
    type: 'WMS-RASTER',
    type_infos: {
      bbox: BBOX,
      title: 'Titre du service',
      abstract: 'Description du service',
      keywords: [],
      styles: [],
      getfeatureinfo: null,
      interpolation: 'BICUBIC',
      bottom_resolution: null,
      top_resolution: null,
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
        bottom_level: '0',
        top_level: '18',
      }],
    },
  },

  'DOWNLOAD': {
    ...BASE,
    type: 'DOWNLOAD',
    type_infos: {
      title: { fr: 'Titre', en: 'Title' },
      abstract: { fr: 'Description', en: 'Description' },
      keywords: [],
      product_identifier: null,
      namespace: null,
      rights: null,
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
        sub_name: 'sous_nom',
        title: {},
        abstract: {},
        keywords: [],
        format: null,
        zone: null,
        rights: null,
        thematic: null,
        resolution: null,
      }],
    },
  },

  'ITINERARY-ISOCURVE': {
    ...BASE,
    type: 'ITINERARY-ISOCURVE',
    type_infos: {
      bbox: BBOX,
      title: 'Titre du service',
      abstract: 'Description du service',
      keywords: [],
      limits: {
        steps: 16,
        constraints: 3,
        duration: 43200,
        distance: 1000000,
      },
      constraints: null,
      srss: [],
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
        profile: 'car',
        optimization: 'shortest',
        cost_column: null,
        reverse_cost_column: null,
        cost_type: null,
        costing: null,
        attributes: [],
      }],
    },
  },

  'ALTIMETRY': {
    ...BASE,
    type: 'ALTIMETRY',
    type_infos: {
      bbox: BBOX,
      title: 'Titre du service',
      abstract: 'Description du service',
      keywords: [],
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
        title: 'Titre de la couche',
        bbox: null,
        source: { value: 'valeur_source' },
        accuracy: { value: 'valeur_precision' },
      }],
    },
  },

  'SEARCH': {
    ...BASE,
    type: 'SEARCH',
    type_infos: {
      title: 'Titre du service',
      abstract: 'Description du service',
      keywords: [],
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
      }],
    },
  },

  'VECTOR-TMS': {
    ...BASE,
    type: 'VECTOR-TMS',
    type_infos: {
      used_data: [{
        stored_data: '<UUID de la donnée stockée>',
        relations: [{
          native_name: 'nom_table',
          public_name: 'nom_public',
          abstract: 'Description de la couche',
        }],
      }],
    },
  },

  'API-FEATURES': {
    ...BASE,
    type: 'API-FEATURES',
    type_infos: {},
  },
}
