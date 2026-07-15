import { reactive } from 'vue'

export const ACCOUNTS = [
  { id: 'd6382611-13eb-4a18-8d04-9b7604a031cc', label: 'exploit' },
  { id: 'aa012611-13eb-4a18-8d04-9b7604a031cc', label: 'admin' },
  { id: 'aa022611-13eb-4a18-8d04-9b7604a031cc', label: 'supervisor' },
  { id: 'aa032611-13eb-4a18-8d04-9b7604a031cc', label: 'technical' },
]

export const identity = reactive({
  accountId: ACCOUNTS[1].id,
})
