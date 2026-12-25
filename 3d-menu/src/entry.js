import { pages, pageTitle, pageDescription } from './website/config'

// Keep tenant menus, QR table visits and shared offers on the existing app.
const path = location.pathname.toLowerCase().replace(/(?:\/index)?\.html$/, '').replace(/\/+$/, '')
const params = new URLSearchParams(location.search)
const menuLink = ['table', 'tableNumber', 'foodId', 'openSlide', 'notif_cid', 'notif_token', 'share_cid', 'menu']
  .some(key => params.has(key))
const root = document.getElementById('root')

if (Object.hasOwn(pages, path) && !menuLink) {
  document.body.removeAttribute('class')
  document.title = pageTitle(path)
  document.querySelector('meta[name=description]').content = pageDescription(path)
  import('./website/client.jsx').then(({ mount }) => mount(root, path))
} else {
  root.replaceChildren()
  document.querySelectorAll('[data-website]').forEach(el => el.remove())
  document.body.className = 'bg-[#06080D] text-slate-100 antialiased overflow-hidden selection:bg-orange-500/30 selection:text-orange-200'
  document.title = '3D AR Digital Menu'
  document.head.append(document.getElementById('restaurant-fonts').content)
  import('./main.jsx')
}
