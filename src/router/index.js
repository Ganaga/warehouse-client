import { createRouter, createWebHistory } from 'vue-router'
import Datastores from '../views/Datastores.vue'
import Configurations from '../views/Configurations.vue'
import Endpoints from '../views/Endpoints.vue'
import Entrepot from '../views/Entrepot.vue'
import Livraisons from '../views/Livraisons.vue'
import Verifications from '../views/Verifications.vue'
import Executions from '../views/Executions.vue'
import Permissions from '../views/Permissions.vue'
import Storages from '../views/Storages.vue'
import Traitements from '../views/Traitements.vue'
import ExecutionsTraitements from '../views/ExecutionsTraitements.vue'
import LivraisonsAdmin from '../views/LivraisonsAdmin.vue'
import Scenarios from '../views/Scenarios.vue'
import DonneesStockees from '../views/DonneesStockees.vue'
import Communities from '../views/Communities.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/datastores' },
    { path: '/communities', component: Communities },
    { path: '/datastores', component: Datastores },
    { path: '/configurations', component: Configurations },
    { path: '/endpoints', component: Endpoints },
    { path: '/storages', component: Storages },
    { path: '/traitements', component: Traitements },
    { path: '/traitements/executions', component: ExecutionsTraitements },
    { path: '/entrepot', component: Entrepot },
    { path: '/livraisons', component: Livraisons },
    { path: '/verifications', component: Verifications },
    { path: '/executions', component: Executions },
    { path: '/permissions', component: Permissions },
    { path: '/admin/livraisons', component: LivraisonsAdmin },
    { path: '/scenarios', component: Scenarios },
    { path: '/donnees-stockees', component: DonneesStockees },
  ],
})
