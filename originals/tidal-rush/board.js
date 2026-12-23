import { dayKey } from './tracks.js'
const api = '/api/tidal-rush'
export async function ranking(submission) {
  if (location.protocol === 'file:') return null
  let url = api,
    options = {}
  if (submission) {
    const day = dayKey()
    if (submission.day !== day) throw Error('expired')
    let token = localStorage.getItem('tidal-player')
    if (!token) {
      token = crypto.randomUUID()
      localStorage.setItem('tidal-player', token)
    }
    options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...submission, token })
    }
  }
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(12000)
  })
  if (!response.ok) throw Error(String(response.status))
  return response.json()
}
