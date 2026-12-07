async function startTour(editor = false) {
  document.querySelector('main').replaceChildren(document.querySelector('#tour').content.cloneNode(true))
  const { start } = await import('./v2/game.js')
  start(editor)
}
if (location.hash.startsWith('#1.')) {
  await import('./game.js')
  const edit = document.querySelector('#edit')
  const pt = new URLSearchParams(location.search).get('lang') === 'pt'
  edit.textContent = pt ? 'Criar mesa V2' : 'Build a V2 table'
  edit.onclick = () => startTour(true)
} else {
  await startTour()
}
window.addEventListener('hashchange', () => location.reload())
