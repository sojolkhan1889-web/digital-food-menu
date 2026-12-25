import { createRoot, hydrateRoot } from 'react-dom/client'
import Site from './Site'

export function mount(root, path) {
  const site = <Site path={path} />
  if (root.dataset.page === path) hydrateRoot(root, site)
  else createRoot(root).render(site)
}
