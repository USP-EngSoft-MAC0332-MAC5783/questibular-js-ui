import { describe, expect, it } from 'vitest'
import { formatResolution } from '../src/utils/resolutionText'

// Casos reais encontrados nas resoluções do fork enem-api-ia.
describe('formatação da resolução gerada por IA', () => {
  it('renderiza fórmulas na linha \\(...\\) e em bloco \\[...\\] com KaTeX', () => {
    const html = formatResolution('Área: \\(\\frac{3}{2}\\).\n\n\\[ x = 2 \\cdot 3 \\]')
    expect(html).toContain('class="katex"')
    expect(html).toContain('class="katex-display"')
    expect(html).not.toContain('katex-error')
    // O LaTeX original só aparece na anotação de acessibilidade do KaTeX, nunca solto no texto.
    expect(html.replace(/<annotation[\s\S]*?<\/annotation>/g, '')).not.toContain('\\frac')
  })

  it('não confunde moeda R$ com fórmula, mas aceita $...$ de 2023', () => {
    const html = formatResolution('Custa R$ 20,00 e R$ 30,00. A função $V = 2x$ é linear.')
    expect(html).toContain('R$ 20,00 e R$ 30,00')
    expect(html).toContain('class="katex"')
    expect(html).not.toContain('$V')
  })

  it('escapa o $ de moeda dentro de \\text{} para o KaTeX', () => {
    const html = formatResolution('\\(58\\times4=\\text{R$ }232,00\\)')
    expect(html).not.toContain('katex-error')
  })

  it('mantém "<" de desigualdades dentro da fórmula sem virar HTML', () => {
    const html = formatResolution('Logo \\(1500<X<3000\\).')
    expect(html).not.toContain('katex-error')
    expect(html).toContain('class="katex"')
  })

  it('preserva as quebras \\\\ de matrizes', () => {
    const html = formatResolution('\\[\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}\\]')
    expect(html).not.toContain('katex-error')
  })

  it('converte negrito, listas e tabelas do Markdown', () => {
    const html = formatResolution('**Passo 1**\n\n- item A\n- item B\n\n| a | b |\n|---|---|\n| 1 | 2 |')
    expect(html).toContain('<strong>Passo 1</strong>')
    expect(html).toContain('<li>item A</li>')
    expect(html).toContain('<table>')
  })

  it('escapa HTML vindo do texto', () => {
    const html = formatResolution('<script>alert(1)</script> texto')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script')
  })
})
