import { mount } from 'svelte';
import '$theme/layout.css';
import Layout from '../../routes/layout.svelte';

// The same interface as the popup, in a full tab (`chrome-extension://<id>/app.html`).
const app = mount(Layout, { target: document.getElementById('app')!, props: { mode: 'page' } });

export default app;
