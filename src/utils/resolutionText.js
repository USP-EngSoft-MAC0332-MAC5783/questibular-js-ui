// Formata a resolução gerada por IA (campo `resolucao` do fork enem-api-ia) para exibir na revisão.
//
// O texto vem em Markdown com fórmulas LaTeX em \(...\) (na linha) e \[...\] ou $$...$$ (em bloco).
// As fórmulas são separadas ANTES do Markdown, porque o Markdown estragaria o LaTeX: comeria as
// barras de \\ (quebra de linha em matrizes) e leria "<" de desigualdades como início de tag HTML.
// Algumas resoluções de 2023 usam $...$ na linha. Para não confundir com moeda ("R$ 20,00"),
// o $ de abertura não pode vir colado em letra, número ou barra.
import katex from 'katex'
import { Marked } from 'marked'

const FORMULA =
  /\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$|\\\(([\s\S]+?)\\\)|(?<![\p{L}\d\\$])\$(?!\$)([^$\n]+?)(?<!\\)\$(?!\d)/gu

const markdown = new Marked({
  gfm: true,
  // Respeita quebras de linha simples: várias resoluções separam a linha final
  // "Alternativa escolhida: X." com um único \n.
  breaks: true,
  async: false,
  renderer: {
    // Só mantém links http(s); qualquer outro vira texto simples.
    link({ href, text }) {
      return /^https?:\/\//i.test(href)
        ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`
        : text
    },
  },
})

function renderFormula(tex, displayMode) {
  // Dentro da fórmula, "$" de moeda (ex.: \text{R$ }) precisa ser escapado para o KaTeX.
  const escapedTex = tex.replace(/(?<!\\)\$/g, '\\$')
  return katex.renderToString(escapedTex, { displayMode, throwOnError: false, strict: false })
}

export function formatResolution(value) {
  const formulas = []
  const text = String(value ?? '').replace(FORMULA, (_, block, dollarBlock, inline, dollarInline) => {
    const isBlock = block !== undefined || dollarBlock !== undefined
    const html = renderFormula(block ?? dollarBlock ?? inline ?? dollarInline, isBlock)
    return `QBFORMULA${formulas.push(html) - 1}QB`
  })

  // Escapa HTML do texto (o Markdown não gera tags a partir de "&lt;").
  const safeText = text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

  return markdown
    .parse(safeText)
    .replace(/QBFORMULA(\d+)QB/g, (_, index) => formulas[Number(index)] ?? '')
}
