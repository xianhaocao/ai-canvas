<script setup>
import { ref, onMounted } from 'vue'
import ImageHistory from './components/ImageHistory.vue'
import PromptEditor from './components/PromptEditor.vue'
import ProgressBar from './components/ProgressBar.vue'
import LayerManager from './components/LayerManager.vue'
import CanvasRenderer from './components/CanvasRenderer.vue'
import { useImageHistory } from './composables/useImageHistory'
import { useLayerStore } from './stores/layerStore'

const { addItem } = useImageHistory()
const layerStore = useLayerStore()

const canvasRendererRef = ref(null)
const promptInput = ref('')
const isGenerating = ref(false)
const previewImage = ref(null)
const showProgress = ref(false)
const tokenLimitExceeded = ref(false)
const workspaceMode = ref('edit') // 'edit' 或 'generate'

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
    const width = 800
    const height = 600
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

// 将生成的图像添加到图层
const addGeneratedImageToLayer = async () => {
  if (!previewImage.value || !canvasRendererRef.value) return
  
  const success = await canvasRendererRef.value.addImageToLayer(previewImage.value)
  if (success) {
    previewImage.value = null
    workspaceMode.value = 'edit'
  }
}

// 处理 token 限制
const handleTokenLimitExceeded = (exceeded) => {
  tokenLimitExceeded.value = exceeded
}

// 导出合并后的图像
const exportImage = () => {
  if (!canvasRendererRef.value) return
  
  const dataURL = canvasRendererRef.value.exportMergedImage()
  const link = document.createElement('a')
  link.download = `canvas-${Date.now()}.png`
  link.href = dataURL
  link.click()
}

// 清空所有图层
const clearAllLayers = () => {
  if (confirm('确定要清空所有图层吗？')) {
    layerStore.layers.forEach(layer => {
      layerStore.deleteLayer(layer.id)
    })
    layerStore.createLayer()
  }
}

onMounted(() => {
  // 初始化时创建第一个图层
  if (layerStore.layers.length === 0) {
    layerStore.createLayer()
  }
})
</script>

<template>
  <div class="app-container">
    <!-- 顶部导航栏 -->
    <header class="app-header">
      <h1>AI Canvas - 多层图像编辑器</h1>
      <div class="header-actions">
        <button 
          @click="workspaceMode = 'generate'"
          class="btn btn-secondary"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="5"></circle>
            <line x1="12" y1="1" x2="12" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line>
            <line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
          </svg>
          AI 生成
        </button>
        <button 
          @click="exportImage"
          class="btn btn-primary"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          导出图像
        </button>
        <button 
          @click="clearAllLayers"
          class="btn btn-danger"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
          清空画布
        </button>
      </div>
    </header>
    
    <!-- 主内容区域 -->
    <main class="app-main">
      <!-- Canvas 编辑区域 -->
      <section 
        class="canvas-section"
        v-if="workspaceMode === 'edit'"
      >
        <CanvasRenderer ref="canvasRendererRef" />
      </section>
      
      <!-- AI 生成区域 -->
      <section 
        class="generate-section"
        v-else
      >
        <PromptEditor
          v-model="promptInput"
          :disabled="isGenerating"
          :max-tokens="1000"
          @token-limit-exceeded="handleTokenLimitExceeded"
        />
        
        <div class="generate-buttons">
          <button 
            @click="generateImage"
            :disabled="isGenerating || !promptInput.trim() || tokenLimitExceeded"
            class="btn btn-primary"
          >
            {{ isGenerating ? '生成中...' : '生成图像' }}
          </button>
          <button 
            @click="addGeneratedImageToLayer"
            :disabled="!previewImage"
            class="btn btn-secondary"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            添加到图层
          </button>
        </div>
        
        <!-- 进度条 -->
        <ProgressBar
          :is-active="showProgress"
          :initial-progress="0"
          :total-time-estimate="3000"
          interval="500"
        />
        
        <!-- 预览区域 -->
        <div class="preview-area">
          <h3>AI 生成预览</h3>
          <div class="preview-container">
            <img
              v-if="previewImage"
              :src="previewImage"
              alt="预览图像"
              class="preview-image"
            />
            <div v-else class="preview-placeholder">
              输入提示词，点击"生成图像"按钮
            </div>
          </div>
        </div>
      </section>
      
      <!-- 右侧：图层管理面板 -->
      <section class="layer-section">
        <LayerManager />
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
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.app-header h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: #646cff;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #535bf2;
}

.btn-secondary {
  background: #4a4a4a;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #5a5a5a;
}

.btn-danger {
  background: #ef4444;
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background: #dc2626;
}

.app-main {
  flex: 1;
  display: flex;
  gap: 20px;
  padding: 20px;
  overflow: hidden;
}

/* Canvas 编辑区域 */
.canvas-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

/* AI 生成区域 */
.generate-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.generate-buttons {
  display: flex;
  gap: 12px;
  align-items: center;
}

.generate-buttons .btn {
  flex: 1;
  justify-content: center;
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

/* 图层管理区域 */
.layer-section {
  width: 350px;
  height: 100%;
  background: #1a1a1a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* 历史记录区域 */
.history-section {
  width: 300px;
  height: 100%;
  background: #1a1a1a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  overflow: hidden;
}

/* 响应式设计 */
@media (max-width: 1400px) {
  .history-section {
    width: 250px;
  }
  
  .layer-section {
    width: 300px;
  }
}

@media (max-width: 1200px) {
  .app-main {
    flex-direction: column;
  }
  
  .canvas-section,
  .generate-section {
    height: 500px;
  }
  
  .layer-section,
  .history-section {
    width: 100%;
    height: 300px;
  }
}

@media (max-width: 768px) {
  .app-header {
    flex-direction: column;
    gap: 12px;
    align-items: stretch;
  }
  
  .header-actions {
    justify-content: center;
  }
  
  .generate-buttons {
    flex-direction: column;
  }
}
</style>
