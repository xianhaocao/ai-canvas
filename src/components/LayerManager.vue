<script setup>
import { ref, computed } from 'vue'
import draggable from 'vuedraggable'
import { useLayerStore } from '../stores/layerStore'
import { useHistoryStore } from '../stores/historyStore'

const layerStore = useLayerStore()
const historyStore = useHistoryStore()
const editingLayerId = ref(null)
const editingName = ref('')
const selectedLayerIds = ref([])

const layers = computed(() => layerStore.sortedLayers)
const selectedLayer = computed(() => layerStore.selectedLayer)

const toggleLayerVisibility = (layerId) => {
  const layer = layerStore.layers.find(l => l.id === layerId)
  if (layer) {
    const oldValue = layer.visible
    layerStore.toggleLayerVisibility(layerId)
    historyStore.createUpdateLayerPropertyCommand(layerId, 'visible', oldValue, !oldValue)
  }
}

const toggleLayerLock = (layerId) => {
  const layer = layerStore.layers.find(l => l.id === layerId)
  if (layer) {
    const oldValue = layer.locked
    layerStore.toggleLayerLock(layerId)
    historyStore.createUpdateLayerPropertyCommand(layerId, 'locked', oldValue, !oldValue)
  }
}

const updateLayerOpacity = (layerId, event) => {
  const layer = layerStore.layers.find(l => l.id === layerId)
  if (layer) {
    const oldValue = layer.opacity
    const newValue = parseInt(event.target.value)
    layerStore.updateLayerOpacity(layerId, newValue)
    historyStore.createUpdateLayerPropertyCommand(layerId, 'opacity', oldValue, newValue)
  }
}

const updateLayerName = (layerId) => {
  if (editingName.value.trim()) {
    const layer = layerStore.layers.find(l => l.id === layerId)
    if (layer) {
      const oldValue = layer.name
      layerStore.updateLayerName(layerId, editingName.value)
      historyStore.createUpdateLayerPropertyCommand(layerId, 'name', oldValue, editingName.value)
    }
  }
  editingLayerId.value = null
}

const startEditingName = (layerId, currentName) => {
  editingLayerId.value = layerId
  editingName.value = currentName
}

const updateLayerBlendMode = (layerId, event) => {
  const layer = layerStore.layers.find(l => l.id === layerId)
  if (layer) {
    const oldValue = layer.blendMode
    const newValue = event.target.value
    layerStore.updateLayerBlendMode(layerId, newValue)
    historyStore.createUpdateLayerPropertyCommand(layerId, 'blendMode', oldValue, newValue)
  }
}

const deleteLayer = (layerId) => {
  if (confirm('确定要删除这个图层吗？')) {
    layerStore.deleteLayer(layerId)
    selectedLayerIds.value = selectedLayerIds.value.filter(id => id !== layerId)
  }
}

const addLayer = () => {
  layerStore.createLayer()
}

const mergeSelectedLayers = () => {
  if (selectedLayerIds.value.length < 2) {
    alert('请至少选择两个图层进行合并')
    return
  }
  layerStore.mergeLayers(selectedLayerIds.value)
  selectedLayerIds.value = []
}

const mergeAllLayers = () => {
  if (layers.value.length < 2) {
    alert('至少需要两个图层才能合并所有图层')
    return
  }
  if (confirm('确定要合并所有图层吗？')) {
    layerStore.mergeAllLayers()
    selectedLayerIds.value = []
  }
}

const toggleLayerSelection = (layerId) => {
  const index = selectedLayerIds.value.indexOf(layerId)
  if (index === -1) {
    selectedLayerIds.value.push(layerId)
  } else {
    selectedLayerIds.value.splice(index, 1)
  }
}

const selectAllLayers = () => {
  selectedLayerIds.value = layers.value.map(layer => layer.id)
}

const clearSelection = () => {
  selectedLayerIds.value = []
}

const onDragEnd = () => {
  // 拖拽结束后更新图层顺序
  const layersBefore = [...layerStore.layers]
  layers.value.forEach((layer, index) => {
    layerStore.reorderLayers(layer.id, index)
  })
  const layersAfter = [...layerStore.layers]
  historyStore.createReorderLayersCommand(layersBefore, layersAfter)
}

const blendModes = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity'
]
</script>

<template>
  <div class="layer-manager">
    <div class="layer-manager-header">
      <h3>图层管理</h3>
      <div class="layer-manager-toolbar">
        <button @click="addLayer" class="btn btn-primary" title="添加图层">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          添加图层
        </button>
        <button 
          @click="mergeSelectedLayers" 
          class="btn btn-secondary" 
          :disabled="selectedLayerIds.length < 2"
          title="合并选中图层"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 7v6h6M21 7l-6 6M14 7l-6 6"></path>
          </svg>
          合并选中
        </button>
        <button 
          @click="mergeAllLayers" 
          class="btn btn-secondary" 
          :disabled="layers.length < 2"
          title="合并所有图层"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 7v6h6M21 7l-6 6M14 7l-6 6"></path>
          </svg>
          合并所有
        </button>
        <div class="selection-actions">
          <button @click="selectAllLayers" class="btn btn-small" :disabled="layers.length === 0">全选</button>
          <button @click="clearSelection" class="btn btn-small" :disabled="selectedLayerIds.length === 0">清空</button>
        </div>
      </div>
    </div>

    <div class="layer-list-container">
      <draggable 
        v-model="layers" 
        :group="'layers'" 
        @end="onDragEnd"
        handle=".layer-handle"
        class="layer-list"
      >
        <template #item="{ element: layer }">
          <div 
            class="layer-item"
            :class="{
              'layer-item-selected': layer.id === selectedLayer?.id,
              'layer-item-locked': layer.locked,
              'layer-item-hidden': !layer.visible
            }"
            @click="layerStore.selectLayer(layer.id)"
          >
            <!-- 拖拽手柄 -->
            <div class="layer-handle">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="1"></circle>
                <circle cx="19" cy="12" r="1"></circle>
                <circle cx="5" cy="12" r="1"></circle>
              </svg>
            </div>

            <!-- 选择复选框 -->
            <input 
              type="checkbox" 
              class="layer-select" 
              :checked="selectedLayerIds.includes(layer.id)"
              @change="toggleLayerSelection(layer.id)"
              @click.stop
              :disabled="layer.locked"
            />

            <!-- 显示/隐藏按钮 -->
            <button 
              class="layer-visibility-btn" 
              @click.stop="toggleLayerVisibility(layer.id)"
              :title="layer.visible ? '隐藏图层' : '显示图层'"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path v-if="layer.visible" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle v-if="layer.visible" cx="12" cy="12" r="3"></circle>
                <g v-else>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                  <line x1="23" y1="1" x2="1" y2="23"></line>
                </g>
              </svg>
            </button>

            <!-- 锁定/解锁按钮 -->
            <button 
              class="layer-lock-btn" 
              @click.stop="toggleLayerLock(layer.id)"
              :title="layer.locked ? '解锁图层' : '锁定图层'"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect v-if="!layer.locked" x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path v-if="!layer.locked" d="M7 11V7a5 5 0 0 1 9.9-1"></path>
                <g v-else>
                  <path d="M12 15v2m0 4v.01"></path>
                  <path d="M8 11h8m-4 4h.01"></path>
                </g>
              </svg>
            </button>

            <!-- 图层名称 -->
            <div class="layer-name">
              <input 
                v-if="editingLayerId === layer.id" 
                v-model="editingName" 
                class="layer-name-input"
                @blur="updateLayerName(layer.id)"
                @keyup.enter="updateLayerName(layer.id)"
                @keyup.escape="editingLayerId = null"
                autofocus
              />
              <span 
                v-else 
                @dblclick="startEditingName(layer.id, layer.name)"
                class="layer-name-text"
              >
                {{ layer.name }}
              </span>
            </div>

            <!-- 透明度滑块 -->
            <div class="layer-opacity">
              <input 
                type="range" 
                min="0" 
                max="100" 
                :value="layer.opacity" 
                @input="updateLayerOpacity(layer.id, $event)"
                @click.stop
                :disabled="layer.locked"
                class="opacity-slider"
              />
              <span class="opacity-value">{{ layer.opacity }}%</span>
            </div>

            <!-- 混合模式 -->
            <div class="layer-blend-mode">
              <select 
                :value="layer.blendMode" 
                @change="updateLayerBlendMode(layer.id, $event)"
                @click.stop
                :disabled="layer.locked"
                class="blend-mode-select"
              >
                <option v-for="mode in blendModes" :key="mode" :value="mode">
                  {{ mode }}
                </option>
              </select>
            </div>

            <!-- 删除按钮 -->
            <button 
              class="layer-delete-btn" 
              @click.stop="deleteLayer(layer.id)"
              title="删除图层"
              :disabled="layer.locked"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </template>
      </draggable>

      <div v-if="layers.length === 0" class="no-layers">
        <p>暂无图层</p>
        <button @click="addLayer" class="btn btn-primary">添加第一个图层</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.layer-manager {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f5f5f5;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.layer-manager-header {
  padding: 12px 16px;
  background: white;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.layer-manager-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.layer-manager-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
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
  background: #409eff;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #66b1ff;
}

.btn-secondary {
  background: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #868e96;
}

.btn-small {
  padding: 4px 8px;
  font-size: 12px;
  background: #e9ecef;
  color: #495057;
}

.btn-small:hover:not(:disabled) {
  background: #dee2e6;
}

.selection-actions {
  display: flex;
  gap: 4px;
  border-left: 1px solid #e0e0e0;
  padding-left: 8px;
}

.layer-list-container {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.layer-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.layer-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: white;
  border: 2px solid transparent;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
}

.layer-item:hover {
  background: #fafafa;
  border-color: #e0e0e0;
}

.layer-item-selected {
  border-color: #409eff !important;
  background: #ecf5ff !important;
}

.layer-item-locked {
  opacity: 0.7;
}

.layer-item-hidden {
  opacity: 0.5;
}

.layer-handle {
  cursor: grab;
  padding: 2px;
  color: #909399;
}

.layer-handle:active {
  cursor: grabbing;
}

.layer-select {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.layer-visibility-btn, .layer-lock-btn, .layer-delete-btn {
  background: none;
  border: none;
  padding: 4px;
  cursor: pointer;
  color: #909399;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.2s;
}

.layer-visibility-btn:hover, .layer-lock-btn:hover, .layer-delete-btn:hover {
  background: #f5f5f5;
  color: #606266;
}

.layer-name {
  flex: 1;
  min-width: 0;
}

.layer-name-input {
  width: 100%;
  padding: 4px 6px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  font-size: 14px;
  outline: none;
}

.layer-name-input:focus {
  border-color: #409eff;
}

.layer-name-text {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  color: #303133;
}

.layer-opacity {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 120px;
}

.opacity-slider {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  outline: none;
  -webkit-appearance: none;
  background: #e4e7ed;
}

.opacity-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #409eff;
  cursor: pointer;
}

.opacity-slider::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #409eff;
  cursor: pointer;
  border: none;
}

.opacity-value {
  font-size: 12px;
  color: #909399;
  min-width: 36px;
  text-align: right;
}

.layer-blend-mode {
  min-width: 120px;
}

.blend-mode-select {
  width: 100%;
  padding: 4px 6px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  font-size: 12px;
  outline: none;
  background: white;
  cursor: pointer;
}

.blend-mode-select:focus {
  border-color: #409eff;
}

.no-layers {
  text-align: center;
  padding: 40px 20px;
  color: #909399;
}

.no-layers p {
  margin: 0 0 16px 0;
}
</style>