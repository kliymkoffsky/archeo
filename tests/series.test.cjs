const assert = require('node:assert/strict')
const fs = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { test } = require('node:test')
const { createHash } = require('node:crypto')
const sharp = require('sharp')
const { load, overlay, oblique, ribbon } = require('../render.cjs')

const root = join(__dirname, '..')
const ryn = join(root, 'entries', '001-castrum-ryn')
const size = 1600
const modes = ['fusion', 'relief', 'detail', 'angle']
const hash = data => createHash('sha256').update(data).digest('hex')
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const forbiddenSvg = /<(?:text|textPath|tspan|foreignObject|filter|feDropShadow|linearGradient|radialGradient)\b|(?:drop-shadow|(?:linear|radial|conic)-gradient)\s*\(|(?:box|text)-shadow\s*:/i

for (const [slug, asset] of [
  ['001-castrum-ryn', 'building-castle.svg'],
  ['002-dzwonowo', 'building-store.svg'],
]) {
  const dir = join(root, 'entries', slug)
  const manifestFile = join(dir, 'series', 'manifest.json')

  test(`${slug}: four current 1600px JPEGs with coral and cream anchors`, async () => {
    const manifest = readJson(manifestFile)
    assert.deepEqual(manifest.source, readJson(join(dir, 'source.json')).series)
    assert.deepEqual(manifest.scene, readJson(join(dir, 'scene.json')))
    assert.equal(manifest.scene.gridHash, hash(fs.readFileSync(join(dir, 'inputs', 'elevation.f32'))))
    assert.equal(manifest.scene.orthoHash, hash(fs.readFileSync(join(dir, 'inputs', 'ortho.png'))))
    assert.equal(manifest.symbol, hash(fs.readFileSync(join(root, 'assets', asset), 'utf8').trim()))
    assert.equal(manifest.renderer, hash(fs.readFileSync(join(root, 'render.cjs'))))
    assert.deepEqual(manifest.pixels, [size, size])
    assert.deepEqual(manifest.files.map(({ file }) => file), [
      '01-fusion.jpg', '02-relief.jpg', '03-detail.jpg', '04-angle.jpg',
    ])

    for (const { file, pin, sha256 } of manifest.files) {
      const jpeg = fs.readFileSync(join(dir, 'series', file))
      assert.equal(hash(jpeg), sha256, `${file} hash`)
      const { info, data } = await sharp(jpeg).raw().toBuffer({ resolveWithObject: true })
      assert.deepEqual([info.width, info.height, info.channels], [size, size, 3], file)
      const [x, y] = pin.map(Math.round)
      assertPixelNear(data, x, y, [255, 249, 220], `${file} cream centre`)
      assertPixelNear(data, x + 9, y, [255, 73, 43], `${file} coral surround`)
    }
  })

  test(`${slug}: overhead registration, plain SVG marks and full-frame oblique terrain`, async () => {
    const manifest = readJson(manifestFile)
    const [fusion, relief] = manifest.files
    assert.deepEqual(fusion.pin, relief.pin)
    assert.equal(fusion.overlayHash, relief.overlayHash)

    const scene = await load(dir)
    const angle = oblique(scene)
    assert.equal(manifest.angle.verticalExaggeration, scene.s.verticalExaggeration)
    const [x, y] = scene.s.pin
    const [screenX] = angle.project(x, y)
    assert(angle.project(x + 1, y)[0] > screenX && angle.project(x, y + 1)[0] < screenX)
    assertFullFrame(angle.pixels)

    for (const [i, mode] of modes.entries()) {
      const { file, pin, overlayHash } = manifest.files[i]
      const [cx, cy, width] = scene.s.views[mode === 'detail' ? 'detail' : 'context']
      const step = width / size
      const project = mode === 'angle' ? angle.project : (x, y) => [
        size / 2 + (x - cx) / step, size / 2 + (y - cy) / step,
      ]
      const marks = mode === 'angle' ? angle.marks : overlay(scene, project, mode)
      assert.deepEqual(project(...scene.s.pin), pin, `${file} projected anchor`)
      assert.equal(hash(marks), overlayHash, `${file} overlay hash`)
      const svg = marks.toString()
      assert.doesNotMatch(svg, forbiddenSvg, `${file} has text, a shadow or a gradient`)
      assert(svg.includes(scene.symbol), `${file} is missing the site icon`)
    }
  })
}

function assertPixelNear(data, x, y, expected, label) {
  /*
   * Sample inside the solid fills so JPEG rounding is the only tolerance.
   */

  assert(x >= 0 && x < size && y >= 0 && y < size, `${label} outside the frame`)
  const offset = (y * size + x) * 3
  const pixel = data.subarray(offset, offset + 3)
  assert(pixel.every((value, i) => Math.abs(value - expected[i]) <= 18), `${label}: RGB ${pixel.join(', ')}`)
}

function assertFullFrame(pixels) {
  /*
   * The angle buffer starts at zero and the terrain palette never paints true
   * black in either fixture. Check the raw surface before the marks hide gaps.
   */

  assert.equal(pixels.length, size * size * 3)
  const blank = pixels.findIndex((value, i) => i % 3 === 0 && (value | pixels[i + 1] | pixels[i + 2]) === 0)
  assert.equal(blank, -1, `Unpainted terrain at ${blank / 3 % size}, ${Math.floor(blank / 3 / size)}`)
}

test('Ryn: the measured section runs 80 m east and matches the raw profile', async () => {
  const { s, z } = await load(ryn)
  const { start, end, rawMetres } = readJson(join(ryn, 'source.json')).series.measurement
  assert.deepEqual(s.section, [start, end])
  assert.deepEqual(start, s.pin)
  assert.deepEqual(end, [start[0] + 80, start[1]])
  assert.deepEqual(rawMetres, [102.76, 89.98])
  assert.deepEqual(s.section.map(point => Number(z(...point).toFixed(2))), rawMetres)
  assert(fs.readFileSync(join(ryn, 'tweet.txt'), 'utf8').trim().length <= 280)
})

test('A ribbon joins through a corner without stepping or losing the rounded edge', () => {
  const sample = ribbon([[6, 12], [12, 12], [12, 18]], 3)
  const epsilon = 0.0001
  for (const [x, y, expectedDistance, expectedPosition] of [
    [12 - epsilon, 12, 0, 6 - epsilon],
    [12, 12, 0, 6],
    [12, 12 + epsilon, 0, 6 + epsilon],
    [12 - epsilon, 11, 1, 6 - epsilon],
    [12, 11, 1, 6],
    [12 + epsilon, 11, Math.hypot(epsilon, 1), 6],
    [13.25, 10.75, Math.hypot(1.25, 1.25), 6],
  ]) {
    const hit = sample(x, y)
    assert(hit, `Missing ribbon at ${x}, ${y}`)
    const [distance, position, period] = hit
    assert(Math.abs(distance - expectedDistance) < 1e-9, `Ribbon distance at ${x}, ${y}`)
    assert(Math.abs(position - expectedPosition) < 1e-9, `Ribbon position at ${x}, ${y}`)
    assert.equal(period, 10)
  }
  assert.equal(sample(14.2, 9.8), null)
})

test('A closed ribbon fits whole dash periods around its length', () => {
  const sample = ribbon([[12, 12], [18, 12], [18, 18], [12, 18], [12, 12]], 3, true)
  const [distance, position, period] = sample(12, 13)
  assert.equal(distance, 0)
  assert.equal(position, 23)
  assert(period > 0 && Number.isInteger(24 / period))
  assert.deepEqual(sample(13, 12), [0, 1, period])
})

test('Loading rejects a scene with an unsupported terrain cell size', async t => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'archeo-scene-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.symlinkSync(join(ryn, 'inputs'), join(dir, 'inputs'), 'dir')
  const scene = readJson(join(ryn, 'scene.json'))
  fs.writeFileSync(join(dir, 'scene.json'), JSON.stringify({ ...scene, metresPerCell: 2 }))
  await assert.rejects(load(dir), { code: 'ERR_ASSERTION' })
})
