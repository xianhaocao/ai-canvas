<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useHistoryStore } from '../stores/historyStore'
import { useLayerStore } from '../stores/layerStore'

const historyStore = useHistoryStore()
const layerStore = useLayerStore()

const isExpanded = ref(true)
const historyList = computed(() => historyStore.getHistoryList())
const canUndo = computed(() => historyStore.canUndo)
const canRedo = computed(() => historyStore.canRedo)

// 撤销操作
const handleUndo = () => {
  historyStore.undo()
  layerStore.renderAllLayers()
}

// 重做操作
const handleRedo = () => {
  historyStore.redo()
  layerStore.renderAllLayers()
}

// 清除历史记录
const handleClearHistory = () => {
  if (confirm('确定要清除所有历史记录吗？')) {
    historyStore.clearHistory()
  }
}

// 格式化时间
const formatTime = (timestamp) => {
  const date = new Date(timestamp)
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const seconds = date.getSeconds().toString().padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}

// 获取图层名称
const getLayerName = (layerId) => {
  const layer = layerStore.layers.find(l => l.id === layerId)
  return layer ? layer.name : '未知图层'
}

// 键盘快捷键
const handleKeyDown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    e.preventDefault()
    handleUndo()
  } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
    e.preventDefault()
    handleRedo()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <div class="history-panel">
    <!-- 标题栏 -->
    <div class="panel-header" @click="isExpanded = !isExpanded">
      <div class="panel-title">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
        </svg>
        历史记录
      </div>
      <div class="panel-controls">
        <button 
          class="btn btn-icon" 
          @click.stop="handleUndo" 
          :disabled="!canUndo"
          title="撤销 (Ctrl+Z)"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="1 4 1 10 7 10"></polyline>
            <polyline points="23 20 23 14 17 14"></polyline>
            <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" fill="none" stroke="currentColor" stroke-width="2"></path>
          </svg>
        </button>
        
        <button 
          class="btn btn-icon" 
          @click.stop="handleRedo" 
          :disabled="!canRedo"
          title="重做 (Ctrl+Y)"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="23 4 23 10 17 10"></polyline>
            <polyline points="1 20 1 14 7 14"></polyline>
            <path d="M3.51 9A9 9 0 0 1 20.49 15L24 10m-22 4l4.64 4.36A9 9 0 0 0 20.49 9" fill="none" stroke="currentColor" stroke-width="2"></path>
          </svg>
        </button>
        
        <button 
          class="btn btn-icon" 
          @click.stop="handleClearHistory"
          :disabled="historyList.length === 0"
          title="清除历史"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
      <div class="panel-toggle">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" :rotate="isExpanded ? 180 : 0">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>
    </div>
    
    <!-- 历史记录列表 -->
    <div class="history-list" v-show="isExpanded">
      <div class="history-empty" v-if="historyList.length === 0">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <span>暂无历史记录</span>
      </div>
      
      <div class="history-item" v-for="item in historyList" :key="item.id">
        <div class="history-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <path d="M12 6v6l4 2"></path>
          </svg>
        </div>
        <div class="history-info">
          <div class="history-description">
            <span class="action-type">{{ item.description }}</span>
            <span class="layer-info" v-if="item.layerId">
              - {{ getLayerName(item.layerId) }}
            </span>
          </div>
          <div class="history-time">
            {{ formatTime(item.timestamp) }}
          </div>
        </div>
      </div>
    </div>
    
    <!-- 状态提示 -->
    <div class="history-status" v-show="isExpanded">
      <span v-if="historyList.length > 0">
        共 {{ historyList.length }} 条记录
      </span>
    </div>
  </div>
</template>

<style scoped>
.history-panel {
  background: #1a1a1a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* 标题栏 */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: #141414;
  border-bottom: 1px solid #3a3a3a;
  cursor: pointer;
  transition: all 0.2s;
}

.panel-header:hover {
  background: #1e1e1e;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.panel-controls {
  display: flex;
  gap: 4px;
}

.btn-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #2a2a2a;
  border: 1px solid #4a4a4a;
  border-radius: 4px;
  color: #fff;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-icon:hover:not(:disabled) {
  background: #3a3a3a;
  border-color: #646cff;
  transform: translateY(-1px);
}

.btn-icon:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.panel-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  transition: transform 0.3s ease;
}

.panel-toggle svg {
  transition: transform 0.3s ease;
}

/* 历史记录列表 */
.history-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.history-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  color: #666;
  text-align: center;
  gap: 12px;
}

.history-empty svg {
  opacity: 0.5;
}

.history-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  border-left: 3px solid transparent;
}

.history-item:hover {
  background: rgba(100, 108, 255, 0.1);
  border-left-color: #646cff;
}

.history-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: #2a2a2a;
  border-radius: 4px;
  flex-shrink: 0;
  margin-top: 2px;
}

.history-info {
  flex: 1;
  min-width: 0;
}

.history-description {
  font-size: 13px;
  color: #fff;
  margin-bottom: 4px;
  word-break: break-all;
}

.action-type {
  font-weight: 500;
}

.layer-info {
  font-size: 12px;
  color: #999;
}

.history-time {
  font-size: 11px;
  color: #666;
}

/* 状态提示 */
.history-status {
  padding: 8px 12px;
  font-size: 12px;
  color: #666;
  border-top: 1px solid #3a3a3a;
  background: #141414;
}

/* 滚动条样式 */
.history-list::-webkit-scrollbar {
  width: 6px;
}

.history-list::-webkit-scrollbar-track {
  background: #1a1a1a;
}

.history-list::-webkit-scrollbar-thumb {
  background: #3a3a3a;
  border-radius: 3px;
}

.history-list::-webkit-scrollbar-thumb:hover {
  background: #4a4a4a;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .history-panel {
    height: auto;
  }
  
  .history-list {
    max-height: 200px;
  }
}
</style>