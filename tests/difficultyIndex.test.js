import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const getExamResult = vi.hoisted(() => vi.fn())
vi.mock('@/services/exams', () => ({ getExamResult }))

import DifficultyIndex from '../src/components/DifficultyIndex.vue'

const areas = [
  { key: 'math', label: 'Matemática', percentage: 80 },
  { key: 'nature', label: 'Ciências da Natureza', percentage: 30 },
]
const attempts = [{ exam: { id: 'a1' }, report: { finishAt: '2026-11-29T10:00:00Z' } }]

// RouterLink de mentira: mostra o destino num atributo para o teste conferir o link do subtópico.
const RouterLink = { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' }
const mountIndex = props => mount(DifficultyIndex, { props, global: { stubs: { RouterLink } } })

function open(wrapper) {
  wrapper.element.open = true
  return wrapper.trigger('toggle')
}

describe('índice de dificuldades do Meu desempenho', () => {
  it('começa fechado e só busca as revisões quando é aberto', async () => {
    getExamResult.mockResolvedValue({ questions: [], metadata: { hasMore: false } })
    const wrapper = mountIndex({ areas, attempts })
    expect(wrapper.element.open).toBe(false)
    expect(getExamResult).not.toHaveBeenCalled()
    await open(wrapper)
    await flushPromises()
    expect(getExamResult).toHaveBeenCalledWith('a1', 50, 0)
  })

  it('ordena as áreas e mostra os subtópicos com mais erros de cada área', async () => {
    getExamResult.mockResolvedValue({
      questions: [
        { discipline: 'matematica', isCorrect: false, subtopicos: ['MAT_PROBABILIDADE'] },
        { discipline: 'matematica', isCorrect: false, subtopicos: ['MAT_PROBABILIDADE', 'MAT_PORCENTAGEM'] },
        { discipline: 'matematica', isCorrect: true, subtopicos: ['MAT_PROBABILIDADE'] },
        { discipline: 'matematica', isCorrect: true, subtopicos: ['MAT_ESCALAS'] },
        { discipline: 'ciencias-natureza', isCorrect: false, subtopicos: ['FIS_ONDAS'] },
        { discipline: 'matematica', isCorrect: false, subtopicos: null },
      ],
      metadata: { hasMore: false },
    })
    const wrapper = mountIndex({ areas, attempts })
    await open(wrapper)
    await flushPromises()

    const areaItems = wrapper.findAll('.difficulty-index-list > li')
    // Natureza (30%) vem antes de Matemática (80%).
    expect(areaItems[0].get('summary').text()).toContain('Ciências da Natureza')
    expect(areaItems[0].findAll('.difficulty-index-subtopics li').map(item => item.text())).toEqual([
      expect.stringContaining('Ondas'),
    ])

    const mathItems = areaItems[1].findAll('.difficulty-index-subtopics li').map(item => item.text())
    expect(mathItems[0]).toContain('Probabilidade')
    expect(mathItems[0]).toContain('2 erros em 3')
    expect(mathItems[1]).toContain('Porcentagem')
    // Subtópico sem erro não entra, e subtópico de outra área não se mistura.
    expect(mathItems.join(' ')).not.toContain('Escalas')
    expect(mathItems.join(' ')).not.toContain('Ondas')

    // Cada subtópico leva ao Acervo de questões com a área, o subtópico e todos os anos.
    expect(JSON.parse(areaItems[1].get('.difficulty-index-link').attributes('data-to'))).toEqual({
      name: 'question-archive',
      query: { area: 'matematica', subtopico: 'MAT_PROBABILIDADE', ano: 'todos' },
    })
  })

  it('avisa quando a área não teve questões nos últimos simulados', async () => {
    getExamResult.mockResolvedValue({
      questions: [{ discipline: 'matematica', isCorrect: true, subtopicos: ['MAT_ESCALAS'] }],
      metadata: { hasMore: false },
    })
    const wrapper = mountIndex({ areas, attempts })
    await open(wrapper)
    await flushPromises()
    // Natureza não teve questões: sai do topo e aparece como "sem questões" em vez de 0%.
    const [math, nature] = wrapper.findAll('.difficulty-index-list > li')
    expect(nature.get('summary').text()).toContain('sem questões')
    expect(nature.text()).toContain('Nenhuma questão desta área')
    expect(math.text()).toContain('Nenhum erro nos subtópicos desta área')
  })
})
