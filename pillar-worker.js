// 이 워커는 한 장만 처리한다. 호출자가 성공, 취소, 실패 시 워커와 WASM 메모리를 해제한다.
async function unpack(file) {
  const response = await fetch(file, { redirect: 'error' })
  if (!response.ok || !response.body) throw Error()
  return new Response(
    response.body.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
}

self.onmessage = async ({ data: { pixels, width, height } }) => {
  try {
    importScripts('./tesseract-core-lstm.js')
    const [core, model] = await Promise.all([
      unpack('./pillar-core.bin').then((wasmBinary) =>
        self.TesseractCore({
          wasmBinary,
          TesseractProgress: () => {},
          print: () => {},
          printErr: () => {},
        }),
      ),
      unpack('./pillar-eng.bin'),
    ])
    core.FS.writeFile('/eng.traineddata', new Uint8Array(model))
    const api = new core.TessBaseAPI()
    if (api.Init('/', 'eng', 1) !== 0) throw Error()
    api.SetVariable(
      'tessedit_char_whitelist',
      'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ',
    )
    const address = core._malloc(pixels.length)
    if (!address) throw Error()
    core.HEAPU8.set(pixels, address)
    api.SetImage(address, width, height, 1, width)
    api.SetSourceResolution(150)
    // 희소한 표지판을 먼저 찾고, 근접 촬영한 단일 문구도 읽는다.
    let candidates = []
    for (const mode of [11, 7]) {
      api.SetPageSegMode(mode)
      candidates = pillarCodes(api.GetUTF8Text())
      if (candidates.length) break
    }
    self.postMessage(candidates)
  } catch {
    self.postMessage(null)
  }
}

function pillarCodes(raw) {
  const found = new Set()
  const text = raw
    .toUpperCase()
    .replace(/\b([A-Z]{1,2})[ \t]+-?[ \t]*(\d{1,4})\b/g, '$1$2')
  for (const token of text.split(/\s+/)) {
    if (
      /^(?:[A-Z]{1,2}-?\d{1,4}[A-Z]?|\d{1,3}[A-Z]-?\d{1,4}|\d{2,4})$/.test(
        token,
      )
    ) {
      found.add(token)
      // 두 번째 글자가 O인 구역명과 0으로 시작하는 번호를 함께 제안한다.
      if (/^[A-Z]O\d{1,3}$/.test(token))
        found.add(token[0] + (token[2] === '0' ? '' : '0') + token.slice(2))
    }
  }

  return [...found].slice(0, 5)
}
