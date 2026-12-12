import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import recipe from './recipe.json' with { type: 'json' }

export function plan(target) {
  if (target !== 'all' && !/^(map|actor|plate|reference):[012]$/.test(target))
    throw Error('Choose all, map:N, actor:N, plate:N or reference:N with N = 0, 1 or 2.')
  const tasks = []
  function add(group, i) {
    const spec = recipe[group].find((r) => r.index === i)
    const id = group + i
    const ext = group === 'models' ? 'glb' : group === 'plates' ? 'jpg' : 'png'
    const files = Array.from({ length: group === 'layers' ? 3 : 1 }, (_, n) => id + '-' + n + '.' + ext)
    const ref = spec.input.image_url ?? spec.input.image_urls?.[0]
    const parent = ref && tasks.find((r) => ref === '$' + r.group + '/' + r.index + '/images/0/url')
    if (ref && !parent) throw Error('Unresolved recipe reference for ' + id)
    const hash = createHash('sha256')
      .update(JSON.stringify([spec, parent?.hash]))
      .digest('hex')
    tasks.push({ ...spec, group, id, files, parent, hash })
  }
  for (let i = 0; i < 3; i++) {
    if (target === 'all' || target === 'map:' + i || target === 'plate:' + i) {
      add('plates', i)
      if (target !== 'plate:' + i) {
        add('depth', i * 2)
        add('depth', i * 2 + 1)
        add('layers', i)
        add('mat', i)
      }
    }
    if (target === 'all' || target === 'actor:' + i || target === 'reference:' + i) {
      add('cast', i)
      if (target !== 'reference:' + i) add('models', i)
    }
  }
  return tasks
}

function outputs(group, data) {
  if (group === 'models') return [data.model_urls?.glb ?? data.model_mesh]
  if (group === 'layers') return data.layers
  if (group === 'depth') return [data.image]
  return data.images
}

async function download(url) {
  if (new URL(url).protocol !== 'https:') throw Error('Expected an HTTPS asset')
  const response = await fetch(url, { signal: AbortSignal.timeout(120000) })
  if (!response.ok) throw Error('Asset download failed')
  return Buffer.from(await response.arrayBuffer())
}

async function save(path, bytes) {
  const temp = path + '.part'
  if (path.endsWith('.glb')) {
    if (
      bytes.toString('ascii', 0, 4) !== 'glTF' ||
      bytes.readUInt32LE(4) !== 2 ||
      bytes.readUInt32LE(8) !== bytes.length
    )
      throw Error('Invalid GLB')
    await writeFile(temp, bytes)
  } else {
    const image = sharp(bytes)
    const format = path.endsWith('.jpg') ? 'jpeg' : 'png'
    if ((await image.metadata()).format === format) await writeFile(temp, bytes)
    else await image.toFormat(format).toFile(temp)
  }
  await rename(temp, path)
}

// Keep queue IDs locally so an interrupted download never requires a second submission.
export async function generate(tasks, dir, client, getFile = download, log = console.log) {
  await mkdir(dir, { recursive: true })
  const manifest = join(dir, 'jobs.json')
  const jobs = existsSync(manifest) ? JSON.parse(await readFile(manifest, 'utf8')) : {}
  const persist = async () => {
    await writeFile(manifest + '.part', JSON.stringify(jobs, null, 2), { mode: 0o600 })
    await rename(manifest + '.part', manifest)
  }
  const urls = new Map()
  for (const { id, hash } of tasks) {
    if (jobs[id] && jobs[id].hash !== hash)
      throw Error('Recipe changed for ' + id + '. Choose a fresh --take.')
  }
  for (const task of tasks) {
    const { id, parent, group, hash, endpoint_id: endpoint, files } = task
    if (jobs[id]?.done && files.every((file) => existsSync(join(dir, file)))) {
      log('Cached ' + id)
      continue
    }
    let phase = 'preparing input'
    try {
      if (!jobs[id]) {
        const input = structuredClone(task.input)
        if (parent) {
          if (!urls.has(parent.id)) {
            const file = parent.files[0]
            const type = file.endsWith('.jpg') ? 'image/jpeg' : 'image/png'
            const snapshot = new File([await readFile(join(dir, file))], file, { type })
            urls.set(parent.id, await client.storage.upload(snapshot))
          }
          if (input.image_urls) input.image_urls = [urls.get(parent.id)]
          else input.image_url = urls.get(parent.id)
        }
        phase = 'submitting'
        log('Submitting ' + id + ' to ' + endpoint)
        const { request_id: requestId } = await client.queue.submit(endpoint, { input })
        if (!requestId) throw Error('Missing request ID')
        jobs[id] = { hash, requestId }
        await persist()
      }
      phase = 'waiting for the existing job'
      const requestId = jobs[id].requestId
      await client.queue.subscribeToStatus(endpoint, { requestId, pollInterval: 2500 })
      const { data } = await client.queue.result(endpoint, { requestId })
      phase = 'downloading or validating the output'
      const assets = outputs(group, data)
      if (assets?.length !== files.length) throw Error('Unexpected file count')
      for (const [i, file] of files.entries()) {
        await save(join(dir, file), await getFile(assets[i].url))
        log('Saved ' + file)
      }
      urls.set(id, assets[0].url)
      jobs[id].done = true
      await persist()
    } catch (error) {
      // Provider errors may contain signed URLs, request bodies or authorization headers.
      const status = Number.isInteger(error.status) ? ' (HTTP ' + error.status + ')' : ''
      throw Error(id + ' failed while ' + phase + status + '. Check the fal dashboard before retrying.')
    }
  }
}
