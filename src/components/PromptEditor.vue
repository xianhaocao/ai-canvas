<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'

// Props
const props = defineProps({
  modelValue: {
    type: String,
    default: ''
  },
  maxTokens: {
    type: Number,
    default: 1000
  },
  disabled: {
    type: Boolean,
    default: false
  }
})

// Emits
const emit = defineEmits(['update:modelValue', 'tokenLimitExceeded'])

// Ref
const textareaRef = ref(null)
const showSuggestions = ref(false)
const cursorPosition = ref(0)
const highlightedText = ref('')
const suggestionIndex = ref(-1)

// Keywords for highlighting and autocomplete
const keywords = [
  '抽象', '写实', '科幻', '梦幻', '古风', '现代', '未来', '复古',
  '风景', '人物', '动物', '建筑', '自然', '城市', '乡村', '宇宙',
  '色彩丰富', '黑白', '素描', '油画', '水彩', '卡通', '3D', '像素',
  '高清', '模糊', '特写', '广角', '夜景', '白天', '阳光', '雨天',
  '春天', '夏天', '秋天', '冬天', '早晨', '傍晚', '夜晚', '黎明'
]

// Computed
const tokenCount = computed(() => {
  // Simple token count: split by whitespace and punctuation
  if (!props.modelValue) return 0
  return props.modelValue.trim().split(/\s+|[,.;!?]/).filter(Boolean).length
})

const isTokenLimitExceeded = computed(() => {
  return tokenCount.value > props.maxTokens
})

// Methods
const handleInput = (e) => {
  const value = e.target.value
  emit('update:modelValue', value)
  updateHighlightedText(value)
  checkTokenLimit()
}

const handleKeydown = (e) => {
  if (e.key === 'Tab' && showSuggestions.value && suggestionIndex.value >= 0) {
    e.preventDefault()
    insertSuggestion()
    return
  }

  if (e.key === 'ArrowDown' && showSuggestions.value) {
    e.preventDefault()
    suggestionIndex.value = (suggestionIndex.value + 1) % filteredSuggestions.value.length
    return
  }

  if (e.key === 'ArrowUp' && showSuggestions.value) {
    e.preventDefault()
    suggestionIndex.value = (suggestionIndex.value - 1 + filteredSuggestions.value.length) % filteredSuggestions.value.length
    return
  }

  if (e.key === 'Escape') {
    showSuggestions.value = false
    return
  }

  // Check for word completion trigger
  if (e.key.match(/[a-zA-Z0-9_]/)) {
    setTimeout(() => {
      updateSuggestions()
    }, 0)
  } else {
    showSuggestions.value = false
  }
}

const handleBlur = () => {
  setTimeout(() => {
    showSuggestions.value = false
  }, 200)
}

const updateHighlightedText = (text) => {
  if (!text) {
    highlightedText.value = ''
    return
  }

  // Highlight keywords
  let highlighted = text
  keywords.forEach(keyword => {
    const regex = new RegExp(`\\b${keyword}\\b`, 'gi')
    highlighted = highlighted.replace(regex, `<span class="keyword-highlight">${keyword}</span>`)
  })
  highlightedText.value = highlighted
}

const updateSuggestions = () => {
  const text = props.modelValue
  if (!text || !textareaRef.value) return

  const caretPosition = textareaRef.value.selectionStart
  const textBeforeCaret = text.substring(0, caretPosition)
  const lastWord = textBeforeCaret.split(/\s+/).pop()

  if (lastWord && lastWord.length > 1) {
    showSuggestions.value = true
  } else {
    showSuggestions.value = false
  }
}

const filteredSuggestions = computed(() => {
  if (!showSuggestions.value || !textareaRef.value) return []

  const text = props.modelValue
  const caretPosition = textareaRef.value.selectionStart
  const textBeforeCaret = text.substring(0, caretPosition)
  const lastWord = textBeforeCaret.split(/\s+/).pop()

  if (!lastWord || lastWord.length < 2) return []

  return keywords.filter(keyword => 
    keyword.toLowerCase().startsWith(lastWord.toLowerCase()) &&
    !textBeforeCaret.toLowerCase().includes(keyword.toLowerCase())
  ).slice(0, 5)
})

const insertSuggestion = () => {
  if (!textareaRef.value || suggestionIndex.value < 0 || suggestionIndex.value >= filteredSuggestions.value.length) return

  const text = props.modelValue
  const caretPosition = textareaRef.value.selectionStart
  const textBeforeCaret = text.substring(0, caretPosition)
  const textAfterCaret = text.substring(caretPosition)
  const wordsBeforeCaret = textBeforeCaret.split(/\s+/)
  wordsBeforeCaret.pop() // Remove the last incomplete word
  wordsBeforeCaret.push(filteredSuggestions.value[suggestionIndex.value]) // Add the suggestion
  const newText = wordsBeforeCaret.join(' ') + ' ' + textAfterCaret

  emit('update:modelValue', newText)
  showSuggestions.value = false
  suggestionIndex.value = -1

  // Set cursor position after the inserted suggestion
  setTimeout(() => {
    if (textareaRef.value) {
      const newPosition = wordsBeforeCaret.join(' ').length + 1
      textareaRef.value.selectionStart = newPosition
      textareaRef.value.selectionEnd = newPosition
    }
  }, 0)
}

const checkTokenLimit = () => {
  emit('tokenLimitExceeded', isTokenLimitExceeded.value)
}

// Watchers
watch(() => props.modelValue, (newValue) => {
  updateHighlightedText(newValue)
  checkTokenLimit()
}, { immediate: true })

// Lifecycle
onMounted(() => {
  updateHighlightedText(props.modelValue)
})
</script>

<template>
  <div class="prompt-editor-container">
    <div class="editor-header">
      <div class="token-counter">
        <span :class="{ 'token-limit-exceeded': isTokenLimitExceeded }">
          {{ tokenCount }} / {{ maxTokens }} tokens
        </span>
      </div>
    </div>
    
    <div class="editor-wrapper">
      <div class="highlight-layer" v-html="highlightedText"></div>
      <textarea
        ref="textareaRef"
        :value="modelValue"
        @input="handleInput"
        @keydown="handleKeydown"
        @blur="handleBlur"
        @focus="updateSuggestions"
        :disabled="disabled"
        placeholder="输入您的图像描述..."
        rows="6"
        spellcheck="false"
      ></textarea>
    </div>

    <!-- Autocomplete suggestions -->
    <div v-if="showSuggestions && filteredSuggestions.length > 0" class="suggestions-dropdown">
      <div
        v-for="(suggestion, index) in filteredSuggestions"
        :key="suggestion"
        :class="{ 'suggestion-item': true, 'active': index === suggestionIndex }"
        @click="insertSuggestion"
      >
        {{ suggestion }}
      </div>
    </div>

    <!-- Token limit warning -->
    <div v-if="isTokenLimitExceeded" class="token-warning">
      ⚠️ Token 数量超过限制！
    </div>
  </div>
</template>

<style scoped>
.prompt-editor-container {
  position: relative;
  width: 100%;
}

.editor-header {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.token-counter {
  font-size: 12px;
  color: #666;
  padding: 2px 6px;
  border-radius: 4px;
  background: #f5f5f5;
}

.token-limit-exceeded {
  color: #ef4444;
  font-weight: bold;
  background: #fee2e2;
}

.editor-wrapper {
  position: relative;
  width: 100%;
}

.highlight-layer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  padding: 10px;
  font-family: inherit;
  font-size: 14px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-wrap: break-word;
  pointer-events: none;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: transparent;
  overflow: hidden;
  z-index: 1;
}

.keyword-highlight {
  color: #2563eb;
  font-weight: bold;
  background: #dbeafe;
  padding: 1px 3px;
  border-radius: 3px;
}

textarea {
  position: relative;
  width: 100%;
  padding: 10px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  resize: vertical;
  background: transparent;
  color: transparent;
  caret-color: #374151;
  z-index: 2;
  min-height: 120px;
}

textarea:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

textarea:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.suggestions-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  margin-top: 2px;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
  z-index: 10;
  max-height: 200px;
  overflow-y: auto;
}

.suggestion-item {
  padding: 8px 12px;
  cursor: pointer;
  font-size: 14px;
  color: #374151;
  transition: background-color 0.1s ease;
}

.suggestion-item:hover {
  background-color: #f3f4f6;
}

.suggestion-item.active {
  background-color: #dbeafe;
  color: #2563eb;
}

.token-warning {
  margin-top: 8px;
  padding: 8px 12px;
  background-color: #fee2e2;
  color: #991b1b;
  border-radius: 6px;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>