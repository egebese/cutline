import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { plan, generate } from './generation.mjs'

const quiet = () => {}
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'cutline-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const calls = []
  const image = { url: 'https://example.invalid/asset?private=1' }
  const png = await sharp({ create: { width: 8, height: 8, channels: 4, background: 'red' } })
    .png()
    .toBuffer()
  const client = {
    storage: { upload: async (file) => 'https://example.invalid/' + file.name },
    queue: {
      submit: async (endpoint, { input }) => {
        calls.push(input)
        return { request_id: 'task-' + calls.length }
      },
      subscribeToStatus: async () => {},
      result: async (endpoint) => {
        if (endpoint.endsWith('/dense-perception')) return { data: { image } }
        if (endpoint.endsWith('/layer-decomposition')) return { data: { layers: [image, image, image] } }
        if (endpoint.endsWith('/image-to-3d')) return { data: { model_urls: { glb: { url: 'mesh' } } } }
        return { data: { images: [image] } }
      },
    },
  }
  const get = async (url) => (url === 'mesh' ? Buffer.from('676c5446020000000c000000', 'hex') : png)
  return { dir, calls, client, get }
}

test('21 requests resolve all source references and produce 27 packable files', async (t) => {
  const { dir, calls, client, get } = await fixture(t)
  const tasks = plan('all')
  assert.throws(() => plan('map:9'))
  await generate(tasks, dir, client, get, quiet)
  assert.equal(calls.length, 21)
  assert(!JSON.stringify(calls).includes('$'))
  assert.equal((await readdir(dir)).length, 28) // assets plus local queue state
  assert.equal((await sharp(join(dir, 'plates0-0.jpg')).metadata()).format, 'jpeg')
  assert(!(await readFile(join(dir, 'jobs.json'), 'utf8')).includes('private='))
  await generate(tasks, dir, client, get, quiet)
  assert.equal(calls.length, 21)
})

test('reuses a paid request after failure and uploads a cached plate for later passes', async (t) => {
  const { dir, calls, client, get } = await fixture(t)
  const fail = () => {
    throw Error('never print this credential')
  }
  await assert.rejects(
    generate(plan('plate:1'), dir, client, fail, quiet),
    (e) => !e.message.includes('credential') && e.message.includes('downloading'),
  )
  await generate(plan('plate:1'), dir, client, get, quiet)
  await generate(plan('map:1'), dir, client, get, quiet)
  assert.equal(calls.length, 5)
  assert.equal(calls[1].image_url, 'https://example.invalid/plates1-0.jpg')
  assert.deepEqual(calls[4].image_urls, [calls[1].image_url])
  const changed = plan('map:1')
  changed[0].hash = 'changed'
  await assert.rejects(generate(changed, dir, client, get, quiet), /fresh --take/)
})

test('does not install a foreign format as a GLB', async (t) => {
  const { dir, client, get } = await fixture(t)
  await assert.rejects(
    generate(plan('actor:2'), dir, client, () => get('png'), quiet),
    /models2/,
  )
  assert(!(await readdir(dir)).includes('models2-0.glb'))
})

test('the fal SDK submits, polls and retrieves through an offline transport', async (t) => {
  const { createFalClient } = await import('@fal-ai/client')
  const { dir, get } = await fixture(t)
  const routes = []
  const client = createFalClient({
    credentials: 'offline',
    fetch: async (url, options) => {
      const path = new URL(url).pathname
      routes.push(path)
      if (path.endsWith('/status')) return Response.json({ status: 'COMPLETED', request_id: 'test' })
      if (path.endsWith('/requests/test')) return Response.json({ images: [{ url: 'image' }] })
      assert.equal(JSON.parse(options.body).aspect_ratio, '16:9')
      return Response.json({ request_id: 'test', status: 'IN_QUEUE' })
    },
  })
  await generate(plan('plate:0'), dir, client, get, quiet)
  assert.deepEqual(routes, [
    '/google/nano-banana-3',
    '/google/nano-banana-3/requests/test/status',
    '/google/nano-banana-3/requests/test',
  ])
})
