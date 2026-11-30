import { describe, expect, it } from 'vitest'
import { questionSubtopics, subtopicLabel } from '../src/utils/subtopics'

describe('subtópicos do fork enem-api-ia', () => {
  it('traduz o ID para o nome legível', () => {
    expect(subtopicLabel('MAT_TRIGONOMETRIA_TRIANGULO')).toBe('Trigonometria no triângulo')
    expect(subtopicLabel('HIS_BRASIL_ERA_VARGAS')).toBe('Era Vargas')
  })

  it('formata um ID que ainda não está na lista em vez de sumir com ele', () => {
    expect(subtopicLabel('MAT_NOVO_ASSUNTO')).toBe('Novo assunto')
  })

  it('devolve lista vazia para questão sem classificação e remove repetidos', () => {
    expect(questionSubtopics({ subtopicos: null })).toEqual([])
    expect(questionSubtopics({})).toEqual([])
    expect(questionSubtopics({ subtopicos: ['MAT_ESCALAS', 'MAT_ESCALAS'] })).toEqual(['MAT_ESCALAS'])
  })
})
