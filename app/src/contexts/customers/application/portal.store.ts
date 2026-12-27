import { inject } from 'vue'
import { defineStore } from 'pinia'
import { createPortal } from './portal'
import { PORTAL_GATEWAY, type PortalGateway } from './ports'

export const usePortalStore = defineStore('customers/portal', () => {
  const gateway = inject<PortalGateway>(PORTAL_GATEWAY)
  if (!gateway) throw new Error('PortalGateway not provided')
  return createPortal(gateway)
})
