import { describe, it, expect, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import SuspendDialog from './SuspendDialog.vue'

let wrapper: VueWrapper
afterEach(() => wrapper.unmount())

const open = () => {
  wrapper = mount(SuspendDialog, {
    props: { name: 'Ville de Dreux' },
    global: { stubs: { teleport: true, transition: false, AppIcon: true } },
  })
  return wrapper
}
const button = () => wrapper.findAll('button').find((one) => one.text() === 'Suspendre')!

describe('SuspendDialog', () => {
  it('stays shut until the name is typed exactly', async () => {
    open()
    const input = wrapper.find('[data-testid="suspend-name"]')

    for (const value of ['', 'Dreux', 'ville de dreux']) {
      await input.setValue(value)
      expect(button().attributes('disabled')).toBeDefined()
      await input.trigger('keyup.enter')
    }
    expect(wrapper.emitted('confirm')).toBeUndefined()

    await input.setValue('Ville de Dreux')
    await button().trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
  })
})
