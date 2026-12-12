import { existsSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { createFalClient } from '@fal-ai/client'
import { generate, plan } from './generation.mjs'

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { take: { type: 'string', default: 'demo' }, run: { type: 'boolean' } },
  })
  if (positionals.length > 1 || (!positionals.length && values.run))
    throw Error('Specify one target, for example npm run generate -- map:0 --run')
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(values.take)) throw Error('Invalid take name.')
  const tasks = plan(positionals[0] ?? 'all')
  const dir = 'raw/fal/' + values.take
  console.log('Plan • ' + tasks.length + ' tasks • ' + dir)
  for (const t of tasks) console.log(t.id, t.endpoint_id, '→', t.files.join(', '))
  if (!values.run) return console.log('Preview only. Add --run to submit billable fal requests.')
  if (existsSync('.env')) process.loadEnvFile('.env')
  const credentials = process.env.FAL_KEY?.trim()
  if (!credentials) throw Error('Set FAL_KEY in .env or your environment. See .env.example.')
  await generate(tasks, dir, createFalClient({ credentials }))
  console.log('Ready in ' + dir + '. Review the files before packing.')
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
