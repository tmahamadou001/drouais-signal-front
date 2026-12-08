import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import AuditUserCell from './AuditUserCell.vue'

const cell = (role: string | null, tenantSlug: string | null) =>
  mount(AuditUserCell, { props: { email: 'a@exemple.fr', role, tenantSlug } }).text()

describe('AuditUserCell', () => {
  it('marks what a super admin did inside a commune, and only that', () => {
    expect(cell('super_admin', 'dreux')).toContain('Intervention super admin')
    expect(cell('super_admin', null)).not.toContain('Intervention')
    expect(cell('admin', 'dreux')).not.toContain('Intervention')
  })
})
