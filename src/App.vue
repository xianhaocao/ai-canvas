<script setup>
import { ref } from 'vue'
import ImageHistory from './components/ImageHistory.vue'
import PromptEditor from './components/PromptEditor.vue'
import ProgressBar from './components/ProgressBar.vue'
import { useImageHistory } from './composables/useImageHistory'

const { addItem } = useImageHistory()
const promptInput = ref('')
const isGenerating = ref(false)
const previewImage = ref(null)
const showProgress = ref(false)
const tokenLimitExceeded = ref(false)

// 模拟图像生成
const generateImage = async () => {
  if (!promptInput.value.trim() || tokenLimitExceeded.value) return
  
  isGenerating.value = true
  showProgress.value = true
  
  try {
    // 模拟 API 调用延迟（更长时间以展示进度条）
    const totalTime = 3000
    const steps = 10
    const stepTime = totalTime / steps
    
    // 模拟进度更新
    for (let i = 0; i <= steps; i++) {
      await new Promise(resolve => setTimeout(resolve, stepTime))
    }
    
    // 生成随机图像 URL（使用 picsum.photos）
    const width = 512
    const height = 512
    const randomId = Math.floor(Math.random() * 1000)
    const imageUrl = `https://picsum.photos/id/${randomId}/${width}/${height}`
    
    // 添加到历史记录
    await addItem({
      imageUrl: imageUrl,
      prompt: promptInput.value,
      metadata: {
        width,
        height,
        model: 'DALL-E 3',
        timestamp: new Date().toISOString()
      }
    })
    
    // 显示预览
    previewImage.value = imageUrl
    
    // 清空输入
    promptInput.value = ''
  } catch (error) {
    console.error('生成图像失败:', error)
  } finally {
    isGenerating.value = false
    showProgress.value = false
  }
}

// 处理 token 限制
const handleTokenLimitExceeded = (exceeded) => {
  tokenLimitExceeded.value = exceeded
}
</script>

<template>
  <div class="app-container">
    <!-- 顶部导航栏 -->
    <header class="app-header">
      <h1>AI 图像生成器</h1>
    </header>
    
    <!-- 主内容区域 -->
    <main class="app-main">
      <!-- 左侧：图像生成区域 -->
      <section class="generate-section">
        <PromptEditor
          v-model="promptInput"
          :disabled="isGenerating"
          :max-tokens="1000"
          @token-limit-exceeded="handleTokenLimitExceeded"
        />
        
        <button 
          @click="generateImage"
          :disabled="isGenerating || !promptInput.trim() || tokenLimitExceeded"
          class="generate-btn"
        >
          {{ isGenerating ? '生成中...' : '生成图像' }}
        </button>
        
        <!-- 进度条 -->
        <ProgressBar
          :is-active="showProgress"
          :initial-progress="0"
          :total-time-estimate="3000"
          interval="500"
        />
        
        <!-- 预览区域 -->
        <div class="preview-area">
          <h3>预览</h3>
          <div class="preview-container">
            <img
              v-if="previewImage"
              :src="previewImage"
              alt="预览图像"
              class="preview-image"
            />
            <div v-else class="preview-placeholder">
              点击"生成图像"按钮开始创作
            </div>
          </div>
        </div>
      </section>
      
      <!-- 右侧：历史记录面板 -->
      <section class="history-section">
        <ImageHistory />
      </section>
    </main>
  </div>
</template>

<style scoped>
.app-container {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #0f0f0f;
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
    'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue',
    sans-serif;
}

.app-header {
  padding: 16px 24px;
  background: #1a1a1a;
  border-bottom: 1px solid #3a3a3a;
}

.app-header h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.app-main {
  flex: 1;
  display: flex;
  gap: 20px;
  padding: 20px;
  overflow: hidden;
}

.generate-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.input-group {
  display: flex;
  gap: 12px;
}

.input-group textarea {
  flex: 1;
  padding: 12px;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  background: #1a1a1a;
  color: #fff;
  font-size: 14px;
  resize: vertical;
  min-height: 80px;
}

.input-group textarea:focus {
  outline: none;
  border-color: #646cff;
}

.generate-btn {
  padding: 0 24px;
  border: none;
  border-radius: 8px;
  background: #646cff;
  color: white;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  align-self: flex-end;
}

.generate-btn:hover:not(:disabled) {
  background: #535bf2;
  transform: translateY(-1px);
}

.generate-btn:disabled {
  background: #4a4a4a;
  cursor: not-allowed;
}

.preview-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #1a1a1a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  padding: 16px;
  overflow: hidden;
}

.preview-area h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.preview-container {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0f0f0f;
  border-radius: 6px;
  overflow: hidden;
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.preview-placeholder {
  color: #666;
  font-size: 14px;
  text-align: center;
  padding: 40px;
}

.history-section {
  width: 350px;
  height: 100%;
  background: #1a1a1a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  overflow: hidden;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .app-main {
    flex-direction: column;
  }
  
  .history-section {
    width: 100%;
    height: 300px;
  }
}
</style>
