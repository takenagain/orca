import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { devNull } from 'node:os'
import { posix } from 'node:path'

const policy = JSON.parse(readFileSync('.github/self-hosted-workflows.json', 'utf8'))
const parse = globalThis.Bun?.YAML?.parse
if (!parse) {
  throw new Error('Run the workflow policy audit with the pinned Bun runtime.')
}
if (!/^[a-f0-9]{40}$/.test(policy.actionCommit)) {
  throw new Error('Action commit must be a full SHA.')
}
const git = (...args) => execFileSync('git', args, { maxBuffer: 64 * 1024 * 1024 })
try {
  git('cat-file', '-e', policy.actionCommit)
} catch {
  execFileSync(
    'git',
    [
      'fetch',
      '--no-tags',
      '--depth=1',
      'https://github.com/takenagain/orca.git',
      policy.actionCommit
    ],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        GIT_CONFIG_GLOBAL: devNull,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_CONFIG_COUNT: '0',
        GIT_TERMINAL_PROMPT: '0'
      }
    }
  )
}
if (git('cat-file', '-t', policy.actionCommit).toString().trim() !== 'commit') {
  throw new Error('Action pin must identify a commit.')
}
const readProvider = (file) => git('show', `${policy.actionCommit}:${file}`)
const upstream = JSON.parse(readProvider('.github/actions/vendor/upstream.json').toString())

const workflowDirectory = '.github/workflows'
const workflows = readdirSync(workflowDirectory).filter((file) => /\.ya?ml$/.test(file))
const pending = []
const events = {}
for (const file of workflows) {
  const path = posix.join(workflowDirectory, file)
  const data = parse(readFileSync(path, 'utf8'))
  events[file] = data.on
  if (Object.hasOwn(policy.retired, file)) {
    if (
      Object.keys(data.on).some((event) => !['workflow_call', 'workflow_dispatch'].includes(event))
    ) {
      throw new Error(`${file}: retired workflow still has automatic triggers`)
    }
    for (const [id, job] of Object.entries(data.jobs)) {
      if (!String(job.if).includes("github.repository == 'stablyai/orca'")) {
        throw new Error(`${file}:${id}: retired job lacks the upstream repository guard`)
      }
    }
  } else {
    pending.push({ file: path, provider: false, key: path })
  }
}
for (const file of Object.keys(policy.retired)) {
  if (!workflows.includes(file)) {
    throw new Error(`Unknown retired workflow: ${file}`)
  }
}

const graph = {}
for (let index = 0; index < pending.length; index += 1) {
  const { file, provider, key } = pending[index]
  if (Object.hasOwn(graph, key)) {
    continue
  }
  const read = provider ? readProvider : readFileSync
  const data = parse(read(file).toString())
  const references = new Set()
  const visit = (value) => {
    if (!value || typeof value !== 'object') {
      return
    }
    if (typeof value.uses === 'string') {
      references.add(value.uses)
    }
    for (const child of Object.values(value)) {
      visit(child)
    }
  }
  visit(data)
  graph[key] = [...references].sort()
  for (const reference of references) {
    let target
    let remote = false
    if (reference.startsWith('./.github/')) {
      target = posix.normalize(reference.slice(2))
      if (target.startsWith(`${workflowDirectory}/`)) {
        if (Object.hasOwn(policy.retired, target.slice(workflowDirectory.length + 1))) {
          throw new Error(`${file}: active workflow calls retired workflow ${target}`)
        }
      } else if (target.startsWith('.github/actions/')) {
        target = posix.join(target, 'action.yml')
      } else {
        throw new Error(`${file}: unsupported relative action ${reference}`)
      }
    } else {
      remote = true
      const match = /^takenagain\/orca\/(\.github\/actions\/vendor\/[^@]+)@([a-f0-9]{40})$/.exec(
        reference
      )
      if (!match || match[2] !== policy.actionCommit) {
        throw new Error(`${file}: action must use the reviewed fork commit: ${reference}`)
      }
      target = posix.join(match[1], 'action.yml')
      const copy = upstream.find((entry) => target.startsWith(`${entry.path}/`))
      if (!copy || !Object.hasOwn(copy.files, target.slice(copy.path.length + 1))) {
        throw new Error(`${file}: action has no reviewed upstream provenance: ${reference}`)
      }
    }
    if (!remote && !existsSync(target)) {
      throw new Error(`${file}: missing dependency ${target}`)
    }
    pending.push({ file: target, provider: remote, key: remote ? reference : target })
  }
  if (data.runs && data.runs.using !== 'composite') {
    if (data.runs.using !== 'node24') {
      throw new Error(`${file}: unreviewed action runtime`)
    }
    for (const stage of ['pre', 'main', 'post']) {
      if (data.runs[stage]) {
        read(posix.join(posix.dirname(file), data.runs[stage]))
      }
    }
  }
}

for (const copy of upstream) {
  if (!/^[a-f0-9]{40}$/.test(copy.commit)) {
    throw new Error(`${copy.path}: missing upstream SHA`)
  }
  if (!Object.keys(copy.files).some((file) => file.startsWith('LICENSE'))) {
    throw new Error(`${copy.path}: missing license`)
  }
  for (const [file, expected] of Object.entries(copy.files)) {
    const actual = createHash('sha256')
      .update(readProvider(posix.join(copy.path, file)))
      .digest('hex')
    if (actual !== expected) {
      throw new Error(`${copy.path}/${file}: upstream bytes changed`)
    }
  }
}

if (process.argv[2]) {
  writeFileSync(process.argv[2], `${JSON.stringify({ events, graph }, null, 2)}\n`)
}
console.log(
  `Verified ${Object.keys(graph).length} workflow/action nodes and ${upstream.length} upstream distributions at fork commit ${policy.actionCommit}; all executable action edges are fork-owned and SHA-pinned.`
)
