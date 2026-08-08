import './styles.css';
import { bindEvents } from './interactions';
import { bindIoPanel } from './ioPanel';
import { render } from './render/panels';
import { restore } from './storage';
import { store } from './store';

bindEvents();
bindIoPanel();
render();

// Restore any saved plan, then re-render with auto-save enabled.
void (async () => {
  await restore();
  store.loading = false;
  render();
})();
