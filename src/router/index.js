import { createRouter, createWebHistory } from 'vue-router'
import Datastores from '../views/Datastores.vue'
import Configurations from '../views/Configurations.vue'
import Endpoints from '../views/Endpoints.vue'
import Entrepot from '../views/Entrepot.vue'
import Livraisons from '../views/Livraisons.vue'
import Verifications from '../views/Verifications.vue'
import Executions from '../views/Executions.vue'
import Permissions from '../views/Permissions.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/datastores' },
    { path: '/datastores', component: Datastores },
    { path: '/configurations', component: Configurations },
    { path: '/endpoints', component: Endpoints },
    { path: '/entrepot', component: Entrepot },
    { path: '/livraisons', component: Livraisons },
    { path: '/verifications', component: Verifications },
    { path: '/executions', component: Executions },
    { path: '/permissions', component: Permissions },
  ],
})
