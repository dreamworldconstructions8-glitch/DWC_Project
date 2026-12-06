(() => {
  const grid = document.querySelector('#project-grid');
  if (!grid) return;
  fetch('/api/projects').then(response => response.ok ? response.json() : Promise.reject())
    .then(({ projects = [] }) => projects.forEach(project => {
      const card = document.createElement('article'); card.className = 'project-card';
      const image = document.createElement('img'); image.src = project.image_url; image.alt = project.title; image.loading = 'lazy';
      const copy = document.createElement('div'); copy.className = 'project-copy';
      const category = document.createElement('small'); category.textContent = project.category;
      const title = document.createElement('h3'); title.textContent = project.title;
      const description = document.createElement('p'); description.textContent = project.description;
      copy.append(category, title, description); card.append(image, copy); grid.insertBefore(card, grid.firstChild);
    }))
    .catch(() => {});
})();
