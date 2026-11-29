import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

describe('PWA install state', () => {
  it('shows the action only after the browser offers installation', async () => {
    const stateModule = await import('./install-app-state').catch(() => ({ installAppReducer: undefined, INITIAL_INSTALL_STATE: undefined }));
    assert.equal(typeof stateModule.installAppReducer, 'function');
    if (!stateModule.installAppReducer || !stateModule.INITIAL_INSTALL_STATE) return;

    assert.equal(stateModule.INITIAL_INSTALL_STATE.visible, false);
    const available = stateModule.installAppReducer(stateModule.INITIAL_INSTALL_STATE, { type: 'prompt-available' });
    assert.deepEqual(available, { visible: true, busy: false });
  });

  it('tracks prompt progress without dropping focus', async () => {
    const stateModule = await import('./install-app-state').catch(() => ({ installAppReducer: undefined, INITIAL_INSTALL_STATE: undefined }));
    if (!stateModule.installAppReducer || !stateModule.INITIAL_INSTALL_STATE) return;
    const available = stateModule.installAppReducer(stateModule.INITIAL_INSTALL_STATE, { type: 'prompt-available' });
    assert.deepEqual(stateModule.installAppReducer(available, { type: 'prompt-started' }), { visible: true, busy: true });
    assert.deepEqual(stateModule.installAppReducer(available, { type: 'error' }), { visible: true, busy: false });
  });

  it('hides after acceptance, cancellation or installation and allows a fresh offer', async () => {
    const stateModule = await import('./install-app-state').catch(() => ({ installAppReducer: undefined, INITIAL_INSTALL_STATE: undefined }));
    if (!stateModule.installAppReducer || !stateModule.INITIAL_INSTALL_STATE) return;
    const available = stateModule.installAppReducer(stateModule.INITIAL_INSTALL_STATE, { type: 'prompt-available' });
    const busy = stateModule.installAppReducer(available, { type: 'prompt-started' });

    for (const type of ['accepted', 'dismissed', 'installed'] as const) {
      const hidden = stateModule.installAppReducer(busy, { type });
      assert.deepEqual(hidden, { visible: false, busy: false });
      assert.equal(stateModule.installAppReducer(hidden, { type: 'prompt-available' }).visible, true);
    }
  });
});
