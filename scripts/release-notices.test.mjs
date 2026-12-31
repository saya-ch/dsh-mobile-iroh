import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { packageLicenseFiles, releaseNotices, releaseTargets, verifyLicenseSource } from './release-notices.mjs'
import { createHash } from 'node:crypto'

test('release notices cover all supported Host and Android targets including both macOS architectures', () => {
  assert.deepEqual(releaseTargets, [
    ['x86_64-pc-windows-msvc', 'dsh-mobile-iroh-host'],
    ['x86_64-unknown-linux-gnu', 'dsh-mobile-iroh-host'],
    ['x86_64-apple-darwin', 'dsh-mobile-iroh-host'],
    ['aarch64-apple-darwin', 'dsh-mobile-iroh-host'],
    ['aarch64-linux-android', 'dsh-mobile-iroh-android-transport'],
    ['x86_64-linux-android', 'dsh-mobile-iroh-android-transport'],
  ])
})

test('release notices bundle pinned upstream declarations together with pinned license terms and reject unpinned terms', async t => {
  const root = await mkdtemp(join(tmpdir(), 'iroh-release-notices-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const crateDir = join(root, 'crate-a')
  await mkdir(join(root, 'scripts'), { recursive: true })
  await mkdir(crateDir, { recursive: true })
  await writeFile(join(root, 'Cargo.lock'), 'version = 4\n')
  await writeFile(join(crateDir, 'Cargo.toml'), '[package]\nname = "crate-a"\nversion = "0.1.0"\n')

  const declaration = Buffer.from('Upstream license declaration linking to full terms. '.repeat(4))
  const terms = Buffer.from('Full canonical license terms text. '.repeat(5))
  const declarationUrl = 'https://raw.githubusercontent.com/example/repo/' + 'a'.repeat(40) + '/LICENSE.md'
  const termsUrl = 'https://www.apache.org/licenses/LICENSE-2.0'
  const pins = {
    'crate-a@0.1.0': {
      url: declarationUrl,
      sha256: createHash('sha256').update(declaration).digest('hex'),
      terms: {
        url: termsUrl,
        sha256: createHash('sha256').update(terms).digest('hex'),
        selection: 'Apache-2.0 option declared upstream.',
      },
    },
  }
  await writeFile(join(root, 'scripts/release-license-sources.json'), JSON.stringify(pins, null, 2))
  const metadata = {
    packages: [{
      name: 'crate-a', version: '0.1.0', source: 'registry+test',
      manifest_path: join(crateDir, 'Cargo.toml'), license_file: null,
      authors: ['Example Author'],
    }],
  }
  const inventory = [{
    name: 'crate-a', version: '0.1.0', source: 'registry+test',
    licenseExpression: 'Apache-2.0 OR MIT', repository: 'https://github.com/example/repo',
  }]
  const responses = new Map([[declarationUrl, declaration], [termsUrl, terms]])
  const fetchedUrls = []
  const fetchText = async url => {
    fetchedUrls.push(url)
    const body = responses.get(url)
    return body ? { ok: true, arrayBuffer: async () => body } : { ok: false }
  }

  const summary = await releaseNotices(root, metadata, inventory, { fetchText })
  assert.equal(summary.packages, 1)
  assert.equal(summary.licenseFiles, 2)
  assert.deepEqual(fetchedUrls, [declarationUrl, termsUrl])

  const notices = await readFile(join(root, 'native/THIRD_PARTY_NOTICES.txt'), 'utf8')
  assert.match(notices, /^THIRD-PARTY SOFTWARE NOTICES\n/)
  assert.match(notices, /macOS x64 and arm64 Hosts/)
  assert.match(notices, /--- upstream-license ---/)
  assert.match(notices, /--- license-terms ---/)
  assert.match(notices, /Apache-2\.0 option declared upstream\./)

  const deps = JSON.parse(await readFile(join(root, 'native/dependencies.json'), 'utf8'))
  assert.deepEqual(deps.packages[0].licenses.map(item => item.file), ['upstream-license', 'license-terms'])

  pins['crate-a@0.1.0'].terms.url = 'https://raw.githubusercontent.com/example/repo/main/MIT.txt'
  await writeFile(join(root, 'scripts/release-license-sources.json'), JSON.stringify(pins, null, 2))
  await assert.rejects(releaseNotices(root, metadata, inventory, { fetchText }), /release_license_text_missing:crate-a@0\.1\.0/)
})

test('release notices include original license directories and declared files, never source code', async t => {
  const root = await mkdtemp(join(tmpdir(), 'iroh-license-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'LICENSES'))
  await writeFile(join(root, 'LICENSES', 'MIT.txt'), 'Original MIT license\n')
  await writeFile(join(root, 'NOTICE'), 'Original copyright\n')
  await writeFile(join(root, 'LEGAL.txt'), 'Declared legal text\n')
  await writeFile(join(root, 'lib.rs'), 'not a license')
  const files = await packageLicenseFiles(root, 'LEGAL.txt')
  assert.deepEqual(files.map(file => file.file).sort(), ['LEGAL.txt', 'LICENSES/MIT.txt', 'NOTICE'])
  assert(files.every(file => /^[a-f0-9]{64}$/u.test(file.sha256)))
  await assert.rejects(packageLicenseFiles(root, '../outside-license'), /path_escape/)
})

test('a changed upstream legal text cannot replace the reviewed digest', () => {
  const bytes = Buffer.from('Known legal text. '.repeat(20))
  const pin = { sha256: createHash('sha256').update(bytes).digest('hex') }
  assert.equal(verifyLicenseSource(bytes, pin), bytes.toString())
  assert.throws(() => verifyLicenseSource(Buffer.from('Changed legal text. '.repeat(20)), pin), /source_hash/)
})
