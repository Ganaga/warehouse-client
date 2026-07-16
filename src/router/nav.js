export const NAV_GROUPS = [
  {
    label: 'Entrepôt',
    links: [
      { to: '/entrepot', label: 'Entrepôt' },
    ],
  },
  {
    label: 'Gestion des permissions',
    links: [
      { to: '/permissions', label: 'Permissions' },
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
  {
    label: 'Accès administrateur',
    links: [
      { to: '/datastores', label: 'Datastores' },
      { to: '/configurations', label: 'Configurations' },
      { to: '/endpoints', label: 'Endpoints' },
    ],
  },
]
