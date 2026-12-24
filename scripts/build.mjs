// The only build download is the pinned instrument bank. Runtime assets are entirely local.
import { build } from 'esbuild'
import { copyFile, readFile, writeFile, mkdir, access } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const bank = 'assets/GeneralUser-GS.sf2'
const source =
  'https://raw.githubusercontent.com/mrbumpy409/GeneralUser-GS/684543d5e5efaef08d02be50dcda8d552478fa60/GeneralUser-GS.sf2'
try {
  await access(bank)
} catch {
  const res = await fetch(source)
  if (!res.ok) throw Error('Bank download failed')
  await writeFile(bank, Buffer.from(await res.arrayBuffer()))
}
if (
  createHash('sha256')
    .update(await readFile(bank))
    .digest('hex') !== '9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe'
)
  throw Error('Check the local bank against its pinned version')
await mkdir('dist', { recursive: true })
const opts = {
  bundle: true,
  target: 'chrome135',
  minify: true,
  legalComments: 'eof',
  define: { 'process.env.NODE_ENV': '"production"' },
}
await Promise.all([
  build({
    ...opts,
    entryPoints: ['src/app.tsx'],
    outfile: 'dist/app.js',
    jsx: 'automatic',
    external: ['bravura.woff2'],
  }),
  build({ ...opts, entryPoints: ['src/worklet.ts'], outfile: 'dist/worklet.js' }),
  copyFile(bank, 'dist/studio.sf2'),
  copyFile('src/index.html', 'dist/index.html'),
  copyFile('node_modules/@vexflow-fonts/bravura/bravura.woff2', 'dist/bravura.woff2'),
])
let notices = await readFile('assets/GeneralUser-LICENSE.txt', 'utf8')
for (const name of [
  'spessasynth_core',
  'midi-file',
  'vexflow',
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  '@vexflow-fonts/bravura',
]) {
  const file = name === 'midi-file' ? 'LICENSE.md' : name.startsWith('@') ? 'LICENSE.txt' : 'LICENSE'
  notices += '\n\n' + name + '\n' + (await readFile('node_modules/' + name + '/' + file, 'utf8'))
}
await writeFile('dist/Notices.txt', notices)
