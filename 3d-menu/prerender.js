import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { readFile, writeFile } from 'node:fs/promises'
import { pages, pageTitle, pageDescription } from './src/website/config.js'

// Deliver readable product and policy pages even to clients without JavaScript.
// Tenant routes keep the original empty shell and load only the restaurant app.
const shell = await readFile('dist/index.html', 'utf8')
const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8'))
const styles = manifest['src/website/client.jsx'].css
  .map(file => `<link rel="stylesheet" href="/${file}" data-website>`).join('\n')
await writeFile('dist/restaurant-app.html', shell)
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
})
try {
  const { default: Site } = await vite.ssrLoadModule('/src/website/Site.jsx')
  for (const path of Object.keys(pages)) {
    const content = renderToString(createElement(Site, { path }))
    const html = shell
      .replace(/<title>.*?<\/title>/, `<title>${pageTitle(path).replaceAll('&', '&amp;')}</title>`)
      .replace('name="description" content=""', `name="description" content="${pageDescription(path).replaceAll('&', '&amp;')}"`)
      .replace('</head>', styles + '\n</head>')
      .replace('<div id="root"></div>', () => `<div id="root" data-page="${path}">${content}</div>`)
    await writeFile('dist' + (path || '/index') + '.html', html)
  }
  console.log('Rendered ' + Object.keys(pages).length + ' public pages')
} finally {
  await vite.close()
}
