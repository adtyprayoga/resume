import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

describe('deploy surface', () => {
  it('serves a real robots.txt, not the app shell', () => {
    const robots = read('public/robots.txt')
    expect(robots).toMatch(/^User-agent: \*$/m)
    expect(robots).toMatch(/^Allow: \/$/m)
    expect(robots).not.toContain('<')
  })

  it('describes the page for search results', () => {
    const description = read('index.html').match(/<meta name="description" content="([^"]+)" \/>/)
    expect(description?.[1]?.length ?? 0).toBeGreaterThanOrEqual(50)
    expect(description?.[1]?.length ?? 0).toBeLessThanOrEqual(160)
  })

  for (const config of ['nginx.conf', 'nginx.pdf-import.conf']) {
    it(`${config} returns 404 for missing files instead of index.html`, () => {
      const nginx = read(config)
      expect(nginx).toContain('location ~* \\.[a-z0-9]+$ {\n        try_files $uri =404;\n    }')
      expect(nginx).toContain('location ^~ /.well-known/ {\n        try_files $uri =404;\n    }')
    })

    it(`${config} keeps the immutable asset cache ahead of that rule`, () => {
      expect(read(config)).toContain('location ^~ /assets/')
    })
  }

  it('keeps dotted paths out of the Vercel rewrite', () => {
    const { rewrites } = JSON.parse(read('vercel.json')) as { rewrites: { source: string }[] }
    expect(rewrites[0]!.source).toBe('/((?!assets/|.*\\..*).*)')
  })

  it('keeps API paths out of the static-file rule', () => {
    const nginx = read('nginx.pdf-import.conf')
    expect(nginx).toContain('location ^~ /api/pdf-import/ {')
    expect(nginx).not.toContain('location /api/pdf-import/ {')
  })
})
