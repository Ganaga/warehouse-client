export const NAV_GROUPS = [
  {
    label: 'Accès administrateur',
    links: [
      { to: '/datastores', label: 'Datastores' },
      { to: '/configurations', label: 'Configurations' },
      { to: '/endpoints', label: 'Endpoints' },
    ],
  },
  {
    label: 'Entrepôt',
    links: [
      { to: '/entrepot', label: 'Entrepôt' },
    ],
  },
  {
    label: 'Livraisons et vérifications',
    links: [
      { to: '/livraisons', label: 'Livraisons' },
      { to: '/verifications', label: 'Vérifications' },
      { to: '/executions', label: 'Exécutions' },
    ],
  },
]
