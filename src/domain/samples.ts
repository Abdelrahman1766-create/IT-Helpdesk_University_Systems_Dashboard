import type { TicketExchange } from '../types/dataExchange'

export const sampleExchange = (now = new Date().toISOString()): TicketExchange => ({
  kind: 'helpdesk-tickets', schemaVersion: 1, exportedAt: now, dataset: 'live',
  workspace: { templateId: 'it-services', organizationName: 'Fictional Example Organization', workspaceName: 'Support' },
  options: { includeNotes: true, excludePersonal: false }, categories: [{ id: 'hardware' }], departments: [{ id: 'engineering' }],
  tickets: [{
    id: '60000000-0000-4000-8000-000000000001', reference: 'EXAMPLE-001', origin: 'user',
    requesterName: 'Fictional Test User', department: 'Engineering / التطوير', departmentId: 'engineering',
    title: 'Monitor signal / مشكلة شاشة / Écran / Экран', category: 'hardware', priority: 'medium', status: 'open',
    description: 'The external monitor reports "No signal", after reconnecting.\nÉcran noir / شاشة سوداء / Чёрный экран. 🔧',
    createdAt: now, updatedAt: now,
    notes: [{ id: '60000000-0000-4000-8000-000000000002', author: 'Fictional Support Operator', text: 'Cable tested; next step: compare the docking station firmware.', createdAt: now }],
  }],
})
