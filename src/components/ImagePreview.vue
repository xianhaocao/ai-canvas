<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  image: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['close'])

// 格式化时间戳
const formattedTime = computed(() => {
  const date = new Date(props.image.timestamp)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
})

// 关闭预览
const handleClose = () => {
  emit('close')
}

// 点击背景关闭
const handleBackgroundClick = (e) => {
  if (e.target === e.currentTarget) {
    handleClose()
  }
}
</script>

<template>
  <div class="image-preview-overlay" @click="handleBackgroundClick">
    <div class="image-preview-container">
      <!-- 关闭按钮 -->
      <button class="close-btn" @click="handleClose">
        ✕
      </button>

      <!-- 图片展示区 -->
      <div class="image-display">
        <img
          :src="image.imageUrl"
          :alt="image.prompt"
          class="preview-image"
          @load="$el.classList.add('loaded')"
        />
      </div>

      <!-- 图片信息区 -->
      <div class="image-info">
        <h3>图片信息</h3>
        
        <div class="info-section">
          <div class="info-label">Prompt:</div>
          <div class="info-value">{{ image.prompt }}</div>
        </div>

        <div class="info-section">
          <div class="info-label">生成时间:</div>
          <div class="info-value">{{ formattedTime }}</div>
        </div>

        <div class="info-section">
          <div class="info-label">模型:</div>
          <div class="info-value">{{ image.metadata?.model || '未知' }}</div>
        </div>

        <div class="info-section">
          <div class="info-label">尺寸:</div>
          <div class="info-value">
            {{ image.metadata?.width || '未知' }} × {{ image.metadata?.height || '未知' }}
          </div>
        </div>

        <div class="info-section">
          <div class="info-label">状态:</div>
          <div class="info-value">
            <span v-if="image.deleted" class="status-badge deleted">已删除</span>
            <span v-else class="status-badge active">正常</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.image-preview-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.3s;
}

.image-preview-container {
  position: relative;
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.close-btn {
  position: absolute;
  top: -40px;
  right: 0;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  color: white;
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.2);
  transform: rotate(90deg);
}

.image-display {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  overflow: hidden;
  min-height: 400px;
}

.preview-image {
  max-width: 100%;
  max-height: 60vh;
  object-fit: contain;
  opacity: 0;
  transition: opacity 0.3s;
}

.preview-image.loaded {
  opacity: 1;
}

.image-info {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  padding: 16px;
  max-width: 800px;
  max-height: 30vh;
  overflow-y: auto;
}

.image-info h3 {
  margin: 0 0 16px 0;
  font-size: 18px;
  font-weight: 600;
  color: #fff;
}

.info-section {
  display: flex;
  margin-bottom: 12px;
  gap: 16px;
}

.info-label {
  width: 80px;
  font-weight: 600;
  color: #999;
  font-size: 14px;
  flex-shrink: 0;
}

.info-value {
  flex: 1;
  color: #fff;
  font-size: 14px;
  line-height: 1.6;
  word-break: break-word;
}

.status-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.status-badge.active {
  background: #10b981;
  color: white;
}

.status-badge.deleted {
  background: #ef4444;
  color: white;
}

/* 滚动条样式 */
.image-info::-webkit-scrollbar {
  width: 6px;
}

.image-info::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.05);
}

.image-info::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
}

.image-info::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.3);
}

/* 动画 */
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* 响应式设计 */
@media (max-width: 768px) {
  .image-preview-container {
    max-width: 95vw;
    max-height: 95vh;
  }

  .close-btn {
    top: -32px;
    width: 32px;
    height: 32px;
    font-size: 18px;
  }

  .image-display {
    min-height: 300px;
  }

  .preview-image {
    max-height: 50vh;
  }

  .image-info {
    max-height: 40vh;
  }
}
</style>