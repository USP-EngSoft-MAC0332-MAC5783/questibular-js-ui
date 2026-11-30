<script setup>
// Índice "Onde você tem mais dificuldade", dentro do card "Desempenho por área" (Meu desempenho).
// É um <details>: começa fechado toda vez que a aba é aberta e não precisa de estado para abrir.
// - Áreas: as mesmas porcentagens do card, ordenadas da mais difícil para a mais fácil.
// - Cada área também abre (outro <details>) e mostra os subtópicos com mais erros naquela área
//   (campo `subtopicos` do fork enem-api-ia) nos últimos simulados.
//   As revisões só são buscadas quando o índice é aberto, para não gerar várias chamadas à API do
//   ENEM ao entrar na aba (ela limita 10 requisições a cada 10 s).
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router' // subtópico clicável -> Acervo de questões já filtrado
import { getExamResult } from '@/services/exams'
import { subtopicLabel } from '@/utils/subtopics'

const MAX_ATTEMPTS = 5
const MAX_SUBTOPICS = 5 // por área

// Chave da área no resumo do simulado (areaResults) -> `discipline` das questões da revisão.
const AREA_DISCIPLINES = {
  math: 'matematica',
  nature: 'ciencias-natureza',
  humanities: 'ciencias-humanas',
  languages: 'linguagens',
}
const PAGE_SIZE = 50

const props = defineProps({
  // Mesmo formato de `areaResults` da tela: [{ key, label, percentage }]
  areas: {
    type: Array,
    default: () => [],
  },
  // Mesmo formato de `history` da tela: [{ exam: { id }, report: { finishAt } }]
  attempts: {
    type: Array,
    default: () => [],
  },
})

const isLoading = ref(false)
const isLoaded = ref(false)
const errorMessage = ref('')
// Por `discipline`: { questions: nº de questões da área, subtopics: [{ id, label, total, wrong }] }
const statsByDiscipline = ref({})

// O resumo do simulado conta como 0% uma área que não teve questões. Depois de carregar as
// revisões, essas áreas vão para o fim da lista e aparecem como "sem questões".
const sortedAreas = computed(() =>
  [...props.areas].sort((a, b) =>
    Number(!hasQuestions(a)) - Number(!hasQuestions(b)) || a.percentage - b.percentage
  )
)

const recentAttempts = computed(() =>
  [...props.attempts]
    .filter(item => item?.exam?.id)
    .sort((a, b) => Date.parse(b.report?.finishAt ?? 0) - Date.parse(a.report?.finishAt ?? 0))
    .slice(0, MAX_ATTEMPTS)
)

function formatPercentage(value) {
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)}%`
}

function isWrong(question) {
  if (typeof question.isCorrect === 'boolean') return !question.isCorrect
  const selected = typeof question.selectedAlternative === 'string'
    ? question.selectedAlternative
    : question.selectedAlternative?.letter
  return String(selected ?? '').trim().toUpperCase() !== String(question.correctAlternative ?? '').toUpperCase()
}

async function loadAttemptQuestions(attemptId) {
  const questions = []
  let offset = 0
  while (true) {
    const response = await getExamResult(attemptId, PAGE_SIZE, offset)
    const page = response?.questions ?? []
    questions.push(...page)
    if (!response?.metadata?.hasMore || page.length === 0) return questions
    offset += page.length
  }
}

async function loadSubtopicStats() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const byDiscipline = new Map()
    // Um simulado por vez, para não estourar o limite de requisições da API do ENEM.
    for (const attempt of recentAttempts.value) {
      for (const question of await loadAttemptQuestions(attempt.exam.id)) {
        const area = byDiscipline.get(question.discipline) ?? { questions: 0, stats: new Map() }
        area.questions += 1
        byDiscipline.set(question.discipline, area)
        const subtopics = Array.isArray(question.subtopicos) ? new Set(question.subtopicos) : []
        for (const id of subtopics) {
          const stat = area.stats.get(id) ?? { id, label: subtopicLabel(id), total: 0, wrong: 0 }
          stat.total += 1
          if (isWrong(question)) stat.wrong += 1
          area.stats.set(id, stat)
        }
      }
    }
    statsByDiscipline.value = Object.fromEntries([...byDiscipline].map(([discipline, area]) => [
      discipline,
      {
        questions: area.questions,
        subtopics: [...area.stats.values()]
          .filter(stat => stat.wrong > 0)
          .sort((a, b) => b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total || a.label.localeCompare(b.label, 'pt-BR'))
          .slice(0, MAX_SUBTOPICS),
      },
    ]))
    isLoaded.value = true
  } catch (error) {
    errorMessage.value = error.message || 'Não foi possível carregar os subtópicos.'
  } finally {
    isLoading.value = false
  }
}

function areaStats(area) {
  return statsByDiscipline.value[AREA_DISCIPLINES[area.key]] ?? { questions: 0, subtopics: [] }
}

function hasQuestions(area) {
  return !isLoaded.value || areaStats(area).questions > 0
}

// Link do subtópico para o Acervo de questões: mesma área, o subtópico e "Todos os anos".
function archiveLink(area, stat) {
  return {
    name: 'question-archive',
    query: { area: AREA_DISCIPLINES[area.key], subtopico: stat.id, ano: 'todos' },
  }
}

function handleToggle(event) {
  if (event.target.open && !isLoaded.value && !isLoading.value && recentAttempts.value.length) {
    loadSubtopicStats()
  }
}
</script>

<template>
  <details class="difficulty-index" @toggle="handleToggle">
    <summary>
      <span>Onde você tem mais dificuldade</span>
      <i class="bi bi-chevron-down" aria-hidden="true"></i>
    </summary>

    <div class="difficulty-index-body">
      <h3>Áreas, da mais difícil para a mais fácil</h3>
      <p class="difficulty-index-hint">Clique em uma área para ver os subtópicos com mais erros.</p>
      <ol v-if="sortedAreas.length" class="difficulty-index-list">
        <li v-for="area in sortedAreas" :key="area.key">
          <details class="difficulty-index-area">
            <summary>
              <span>{{ area.label }}</span>
              <strong>{{ hasQuestions(area) ? `${formatPercentage(area.percentage)} de acerto` : 'sem questões' }}</strong>
              <i class="bi bi-chevron-down" aria-hidden="true"></i>
            </summary>

            <p v-if="isLoading" class="difficulty-index-muted" role="status">Analisando seus últimos simulados...</p>
            <div v-else-if="errorMessage" class="difficulty-index-muted" role="alert">
              <p>{{ errorMessage }}</p>
              <button type="button" class="difficulty-index-retry" @click="loadSubtopicStats">Tentar novamente</button>
            </div>
            <ol v-else-if="areaStats(area).subtopics.length" class="difficulty-index-subtopics">
              <li v-for="stat in areaStats(area).subtopics" :key="stat.id">
                <!-- Antes: <span>{{ stat.label }}</span> -->
                <RouterLink :to="archiveLink(area, stat)" class="difficulty-index-link">{{ stat.label }}</RouterLink>
                <strong>{{ stat.wrong }} {{ stat.wrong === 1 ? 'erro' : 'erros' }} em {{ stat.total }}</strong>
              </li>
            </ol>
            <p v-else-if="isLoaded && !areaStats(area).questions" class="difficulty-index-muted">
              Nenhuma questão desta área nos seus últimos simulados.
            </p>
            <p v-else-if="isLoaded" class="difficulty-index-muted">
              Nenhum erro nos subtópicos desta área.
            </p>
          </details>
        </li>
      </ol>
      <p v-else class="difficulty-index-muted">Nenhuma área foi calculada.</p>

      <p v-if="recentAttempts.length" class="difficulty-index-note">
        Com base {{ recentAttempts.length === 1 ? 'no último simulado' : `nos últimos ${recentAttempts.length} simulados` }}.
        Subtópicos classificados por IA.
      </p>
    </div>
  </details>
</template>

<style scoped>
.difficulty-index {
  margin-top: 18px;
  border-top: 1px solid var(--qb-card-border);
}

.difficulty-index > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  color: var(--qb-blue);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  list-style: none;
}

.difficulty-index summary::-webkit-details-marker {
  display: none;
}

.difficulty-index > summary i {
  transition: transform 150ms ease;
}

.difficulty-index[open] > summary i,
.difficulty-index-area[open] > summary i {
  transform: rotate(180deg);
}

.difficulty-index-body h3 {
  margin: 16px 0 8px;
  color: var(--qb-muted);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.difficulty-index-list {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
}

.difficulty-index-list li {
  padding: 5px 0;
}

.difficulty-index-list li::marker {
  color: var(--qb-muted);
}

.difficulty-index-list li > * {
  vertical-align: middle;
}

.difficulty-index-list span {
  margin-right: 8px;
}

.difficulty-index-list strong {
  color: var(--qb-muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.difficulty-index-hint {
  margin: -4px 0 8px;
  color: var(--qb-muted);
  font-size: 12px;
}

/* Cada área abre e mostra os seus subtópicos com mais erros. */
.difficulty-index-area summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  padding: 0;
  color: var(--qb-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  list-style: none;
}

.difficulty-index-area summary i {
  margin-left: auto;
  transition: transform 150ms ease;
  color: var(--qb-blue);
  font-size: 11px;
}

.difficulty-index-area[open] {
  padding-bottom: 6px;
}

.difficulty-index-subtopics {
  margin: 8px 0 0;
  padding: 8px 10px 8px 28px;
  font-size: 12px;
  background: var(--qb-bg);
  border: 1px solid var(--qb-card-border);
  border-radius: 10px;
}

.difficulty-index-subtopics li {
  padding: 3px 0;
}

.difficulty-index-subtopics span {
  margin-right: 8px;
}

.difficulty-index-link {
  margin-right: 8px;
  color: var(--qb-blue);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.difficulty-index-subtopics strong {
  color: var(--qb-muted);
  font-weight: 600;
  white-space: nowrap;
}

.difficulty-index-area > .difficulty-index-muted {
  margin-top: 6px;
  font-size: 12px;
}

.difficulty-index-muted,
.difficulty-index-muted p {
  margin: 0;
  color: var(--qb-muted);
  font-size: 13px;
}

.difficulty-index-retry {
  margin-top: 6px;
  padding: 0;
  color: var(--qb-blue);
  background: none;
  border: 0;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.difficulty-index-note {
  margin: 14px 0 0;
  color: var(--qb-muted);
  font-size: 11px;
}

@media (prefers-reduced-motion: reduce) {
  .difficulty-index > summary i,
  .difficulty-index-area summary i {
    transition: none;
  }
}
</style>
