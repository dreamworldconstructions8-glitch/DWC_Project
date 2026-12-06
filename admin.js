(() => {
  const loginForm = document.querySelector('#login-form');
  const projectForm = document.querySelector('#project-form');
  const tools = document.querySelector('#project-tools');
  const message = document.querySelector('#admin-message');
  const list = document.querySelector('#admin-project-list');
  let config = null;
  let accessToken = '';
  const show = text => { message.textContent = text; message.style.display = 'block'; };
  const api = async (path, options = {}) => {
    const headers = new Headers(options.headers || {});
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    const response = await fetch(path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Request failed.');
    return data;
  };
  async function loadRecent() {
    const data = await api('/api/projects');
    list.replaceChildren(...(data.projects || []).slice(0, 10).map(project => {
      const item = document.createElement('li'); item.textContent = `${project.title} · ${project.category}`; return item;
    }));
  }
  fetch('/api/admin/config').then(r => r.json()).then(data => {
    config = data;
    if (!data.configured) show('Project uploads are not configured yet. Add the Supabase settings from .env.example and follow README.md.');
  }).catch(() => show('Could not load admin configuration. Start the website server and try again.'));
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!config?.configured) return show('Project uploads need Supabase configuration first.');
    const fields = new FormData(loginForm);
    try {
      const response = await fetch(`${config.url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: config.anonKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }) });
      const data = await response.json();
      if (!response.ok || !data.access_token) throw new Error('Sign-in failed. Check your admin email and password.');
      accessToken = data.access_token;
      await loadRecent();
      loginForm.hidden = true; tools.hidden = false; message.style.display = 'none';
    } catch (error) { show(error.message); }
  });
  projectForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = projectForm.querySelector('button[type="submit"]'); button.disabled = true; button.textContent = 'Uploading…';
    try {
      await api('/api/admin/projects', { method: 'POST', body: new FormData(projectForm) });
      projectForm.reset(); await loadRecent(); show('Project published. It will appear in the Projects gallery.');
    } catch (error) { show(error.message); }
    finally { button.disabled = false; button.textContent = 'Upload project'; }
  });
  document.querySelector('#logout').addEventListener('click', () => { accessToken = ''; loginForm.reset(); loginForm.hidden = false; tools.hidden = true; message.style.display = 'none'; });
})();
