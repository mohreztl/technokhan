export interface InstallAppState {
  visible: boolean;
  busy: boolean;
}

export type InstallAppEvent =
  | { type: 'prompt-available' }
  | { type: 'prompt-started' }
  | { type: 'accepted' }
  | { type: 'dismissed' }
  | { type: 'installed' }
  | { type: 'error' };

export const INITIAL_INSTALL_STATE: InstallAppState = { visible: false, busy: false };

export function installAppReducer(state: InstallAppState, event: InstallAppEvent): InstallAppState {
  switch (event.type) {
    case 'prompt-available':
      return { visible: true, busy: false };
    case 'prompt-started':
      return state.visible ? { visible: true, busy: true } : state;
    case 'accepted':
    case 'dismissed':
    case 'installed':
      return { visible: false, busy: false };
    case 'error':
      return state.visible ? { visible: true, busy: false } : state;
  }
}
