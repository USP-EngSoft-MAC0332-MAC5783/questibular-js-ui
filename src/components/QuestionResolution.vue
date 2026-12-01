<script setup>
// Botão "Ver resolução" da revisão do simulado. Usado nas duas telas que têm a revisão
// (Início/DashboardView e Meu desempenho/DesempenhoView), por isso fica num componente só.
// A resolução vem do campo `resolucao` do fork enem-api-ia, repassado pelo back-end.
import { computed, ref } from 'vue'
import { formatResolution } from '@/utils/resolutionText'
import 'katex/dist/katex.min.css'

const props = defineProps({
  resolution: {
    type: String,
    default: null,
  },
  // false = sem o botão "Ver resolução", já aberto. Usado no Acervo de questões, onde a
  // resolução aparece junto com o "Mostrar resposta".
  showToggle: {
    type: Boolean,
    default: true,
  },
})

const isOpen = ref(!props.showToggle)
const resolutionHtml = computed(() => (props.resolution ? formatResolution(props.resolution) : ''))
</script>

<template>
  <div class="question-resolution">
    <button v-if="showToggle" type="button" class="question-resolution-toggle" :aria-expanded="isOpen" @click="isOpen = !isOpen">
      {{ isOpen ? 'Ocultar resolução' : 'Ver resolução' }}
    </button>

    <section v-if="isOpen" class="question-resolution-panel">
      <span class="question-resolution-label">
        <i class="bi bi-stars" aria-hidden="true"></i>
        RESOLUÇÃO CRIADA POR IA
      </span>
      <div v-if="resolutionHtml" class="question-resolution-content" v-html="resolutionHtml"></div>
      <p v-else class="question-resolution-empty">(Questão sem resolução)</p>
    </section>
  </div>
</template>

<style scoped>
.question-resolution {
  margin-top: 14px;
}

/* Mesmo formato dos botões "Pontuação" e "Ver revisão" (.desempenho-history-actions button). */
.question-resolution-toggle {
  min-width: 96px;
  padding: 0 10px;
  height: 36px;
  color: var(--qb-blue);
  background: #fff;
  border: 1px solid #dce4ff;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.question-resolution-panel {
  margin-top: 12px;
  padding: 16px;
  border: 1px solid var(--qb-card-border);
  border-radius: 12px;
  background: var(--qb-bg);
}

.question-resolution-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  padding: 4px 9px;
  border-radius: 999px;
  color: var(--qb-blue);
  background: var(--qb-pill-bg);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.question-resolution-content {
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.question-resolution-content :deep(p:last-child) {
  margin-bottom: 0;
}

/* Fórmulas em bloco e tabelas largas rolam na horizontal em vez de estourar o modal. */
.question-resolution-content :deep(.katex-display),
.question-resolution-content :deep(table) {
  display: block;
  overflow-x: auto;
  overflow-y: hidden;
  max-width: 100%;
}

.question-resolution-content :deep(table) {
  border-collapse: collapse;
  margin-bottom: 1rem;
}

.question-resolution-content :deep(th),
.question-resolution-content :deep(td) {
  padding: 4px 10px;
  border: 1px solid var(--qb-card-border);
}

.question-resolution-empty {
  margin: 0;
  color: var(--qb-muted);
}

:root[data-theme='dark'] .question-resolution-toggle {
  background: #11182a;
  border-color: #25304a;
  color: #f4f7ff;
}
</style>
