<template>
  <div class="json-editor">
    <div class="json-editor__toolbar">
      <span>{{ label }}</span>
      <span v-if="parseError" class="fr-error-text">JSON invalide</span>
    </div>
    <textarea
      v-model="rawJson"
      class="fr-input json-editor__textarea"
      :rows="rows"
      spellcheck="false"
      @input="onInput"
    />
    <div class="json-editor__actions">
      <slot name="actions" :parsedJson="parsedJson" :isValid="!parseError" />
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  label: { type: String, default: '' },
  modelValue: { type: [Object, Array, null], default: null },
  rows: { type: Number, default: 12 },
})

const emit = defineEmits(['update:modelValue'])

const rawJson = ref(props.modelValue !== null ? JSON.stringify(props.modelValue, null, 2) : '')
const parseError = ref(false)
const parsedJson = ref(props.modelValue)
let ignoreNextWatch = false

watch(() => props.modelValue, (val) => {
  if (ignoreNextWatch) {
    ignoreNextWatch = false
    return
  }
  rawJson.value = val !== null ? JSON.stringify(val, null, 2) : ''
  parsedJson.value = val
  parseError.value = false
})

function onInput() {
  try {
    parsedJson.value = JSON.parse(rawJson.value)
    parseError.value = false
    ignoreNextWatch = true
    emit('update:modelValue', parsedJson.value)
  } catch {
    parseError.value = true
  }
}
</script>
