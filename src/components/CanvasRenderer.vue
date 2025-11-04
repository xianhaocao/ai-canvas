<script setup>
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { useLayerStore } from '../stores/layerStore'
import { useHistoryStore } from '../stores/historyStore'

const emit = defineEmits(['export-image'])

const layerStore = useLayerStore()
const historyStore = useHistoryStore()

const canvasRef = ref(null)
const isDrawing = ref(false)
const lastX = ref(0)
const lastY = ref(0)
const drawingMode = ref('brush')
const saveHistory = ref(null) // 用于保存绘图历史的回调函数
const brushSize = ref(5)
const brushColor = ref('#000000')
const fillColor = ref('#ffffff')
const toolOptions = ref({
  brushSize: 5,
  brushColor: '#000000',
  fillColor: '#ffffff',
  lineWidth: 2,
  lineColor: '#000000',
  shape: 'rectangle'
})

const selectedLayer = computed(() => layerStore.selectedLayer)
const visibleLayers = computed(() => layerStore.visibleLayers)
const canvasWidth = computed(() => layerStore.canvasWidth)
const canvasHeight = computed(() => layerStore.canvasHeight)

let mainContext = null

// 初始化画布
const initCanvas = () => {
  if (!canvasRef.value) return
  
  mainContext = canvasRef.value.getContext('2d')
  mainContext.canvas.width = canvasWidth.value
  mainContext.canvas.height = canvasHeight.value
  
  // 初始化白色背景
  mainContext.fillStyle = '#ffffff'
  mainContext.fillRect(0, 0, canvasWidth.value, canvasHeight.value)
  
  // 如果没有图层，创建第一个图层
  if (layerStore.layers.length === 0) {
    layerStore.createLayer()
  }
  
  renderAllLayers()
}

// 渲染所有可见图层
const renderAllLayers = () => {
  if (!mainContext) return
  
  // 清空主画布
  mainContext.clearRect(0, 0, canvasWidth.value, canvasHeight.value)
  
  // 按zIndex顺序渲染所有可见图层
  visibleLayers.value.forEach(layer => {
    if (layer.canvas) {
      mainContext.globalAlpha = layer.opacity / 100
      mainContext.globalCompositeOperation = layer.blendMode
      mainContext.drawImage(layer.canvas, 0, 0)
    }
  })
  
  // 恢复默认设置
  mainContext.globalAlpha = 1
  mainContext.globalCompositeOperation = 'source-over'
}

// 开始绘图
const startDrawing = (e) => {
  if (!selectedLayer.value || selectedLayer.value.locked) return
  
  isDrawing.value = true
  const layerContext = selectedLayer.value.context
  
  // 获取鼠标在画布上的坐标
  const rect = canvasRef.value.getBoundingClientRect()
  const scaleX = canvasRef.value.width / rect.width
  const scaleY = canvasRef.value.height / rect.height
  
  const x = (e.clientX - rect.left) * scaleX
  const y = (e.clientY - rect.top) * scaleY
  
  lastX.value = x
  lastY.value = y
  
  // 开始路径
  layerContext.beginPath()
  layerContext.moveTo(x, y)
  
  // 根据绘图模式设置不同的初始状态
  if (drawingMode.value === 'brush' || drawingMode.value === 'eraser') {
    layerContext.lineWidth = toolOptions.value.brushSize
    layerContext.lineCap = 'round'
    layerContext.lineJoin = 'round'
    layerContext.strokeStyle = drawingMode.value === 'eraser' ? '#ffffff' : toolOptions.value.brushColor
  } else if (drawingMode.value === 'line') {
    layerContext.lineWidth = toolOptions.value.lineWidth
    layerContext.strokeStyle = toolOptions.value.lineColor
  } else if (drawingMode.value === 'rectangle' || drawingMode.value === 'circle' || drawingMode.value === 'ellipse') {
    // 形状工具只需要记录起点
  }
  
  // 创建绘图历史记录命令
  saveHistory.value = historyStore.createDrawCommand(selectedLayer.value.id)
}

// 绘制中
const draw = (e) => {
  if (!isDrawing.value || !selectedLayer.value || selectedLayer.value.locked) return
  
  const layerContext = selectedLayer.value.context
  const rect = canvasRef.value.getBoundingClientRect()
  const scaleX = canvasRef.value.width / rect.width
  const scaleY = canvasRef.value.height / rect.height
  
  const x = (e.clientX - rect.left) * scaleX
  const y = (e.clientY - rect.top) * scaleY
  
  if (drawingMode.value === 'brush' || drawingMode.value === 'eraser') {
    // 画笔/橡皮擦模式
    layerContext.lineTo(x, y)
    layerContext.stroke()
    
    lastX.value = x
    lastY.value = y
  } else if (drawingMode.value === 'line') {
    // 直线模式：每次重绘从起点到当前点
    layerContext.clearRect(0, 0, canvasWidth.value, canvasHeight.value)
    layerContext.beginPath()
    layerContext.moveTo(lastX.value, lastY.value)
    layerContext.lineTo(x, y)
    layerContext.stroke()
  } else if (drawingMode.value === 'rectangle') {
    // 矩形模式
    layerContext.clearRect(0, 0, canvasWidth.value, canvasHeight.value)
    const width = x - lastX.value
    const height = y - lastY.value
    layerContext.strokeRect(lastX.value, lastY.value, width, height)
  } else if (drawingMode.value === 'circle') {
    // 圆形模式
    layerContext.clearRect(0, 0, canvasWidth.value, canvasHeight.value)
    const radius = Math.sqrt(Math.pow(x - lastX.value, 2) + Math.pow(y - lastY.value, 2))
    layerContext.beginPath()
    layerContext.arc(lastX.value, lastY.value, radius, 0, Math.PI * 2)
    layerContext.stroke()
  } else if (drawingMode.value === 'ellipse') {
    // 椭圆模式
    layerContext.clearRect(0, 0, canvasWidth.value, canvasHeight.value)
    const width = Math.abs(x - lastX.value)
    const height = Math.abs(y - lastY.value)
    layerContext.beginPath()
    layerContext.ellipse(lastX.value, lastY.value, width, height, 0, 0, Math.PI * 2)
    layerContext.stroke()
  }
  
  // 实时渲染到主画布
  renderAllLayers()
}

// 结束绘图
const stopDrawing = () => {
  if (!isDrawing.value || !selectedLayer.value) return
  
  isDrawing.value = false
  const layerContext = selectedLayer.value.context
  
  // 如果是形状工具，需要完成绘制
  if (drawingMode.value === 'rectangle' || drawingMode.value === 'circle' || drawingMode.value === 'ellipse') {
    // 形状已经在draw阶段绘制完成
  } else if (drawingMode.value === 'line') {
    // 直线已经在draw阶段绘制完成
  }
  
  layerContext.closePath()
  renderAllLayers()
  
  // 保存绘图历史记录
  if (saveHistory.value) {
    saveHistory.value()
    saveHistory.value = null
  }
}

// 添加图像到当前图层
const addImageToLayer = async (url) => {
  if (!selectedLayer.value) return
  
  try {
    // 创建绘图历史记录命令
    const saveHistory = historyStore.createDrawCommand(selectedLayer.value.id)
    
    const img = new Image()
    img.crossOrigin = 'anonymous'
    
    await new Promise((resolve, reject) => {
      img.onload = resolve
      img.onerror = reject
      img.src = url
    })
    
    const layerContext = selectedLayer.value.context
    const layerCanvas = selectedLayer.value.canvas
    
    // 计算缩放比例以适应画布
    const scale = Math.min(
      layerCanvas.width / img.width,
      layerCanvas.height / img.height,
      1
    )
    
    const x = (layerCanvas.width - img.width * scale) / 2
    const y = (layerCanvas.height - img.height * scale) / 2
    
    // 清空图层并绘制图像
    layerContext.clearRect(0, 0, layerCanvas.width, layerCanvas.height)
    layerContext.drawImage(img, x, y, img.width * scale, img.height * scale)
    
    renderAllLayers()
    saveHistory() // 保存历史记录
    return true
  } catch (error) {
    console.error('添加图像失败:', error)
    return false
  }
}

// 清空当前图层
const clearCurrentLayer = () => {
  if (!selectedLayer.value) return
  
  if (confirm('确定要清空当前图层吗？')) {
    // 创建绘图历史记录命令
    const saveHistory = historyStore.createDrawCommand(selectedLayer.value.id)
    layerStore.clearLayer(selectedLayer.value.id)
    renderAllLayers()
    saveHistory() // 保存历史记录
  }
}

// 从当前图层创建新图像
const createImageFromCurrentLayer = () => {
  if (!selectedLayer.value) return null
  
  const dataURL = selectedLayer.value.canvas.toDataURL()
  return dataURL
}

// 导出合并后的图像
const exportMergedImage = () => {
  // 创建临时画布
  const tempCanvas = document.createElement('canvas')
  tempCanvas.width = canvasWidth.value
  tempCanvas.height = canvasHeight.value
  const tempContext = tempCanvas.getContext('2d')
  
  // 绘制所有可见图层
  visibleLayers.value.forEach(layer => {
    if (layer.canvas) {
      tempContext.globalAlpha = layer.opacity / 100
      tempContext.globalCompositeOperation = layer.blendMode
      tempContext.drawImage(layer.canvas, 0, 0)
    }
  })
  
  // 恢复默认设置
  tempContext.globalAlpha = 1
  tempContext.globalCompositeOperation = 'source-over'
  
  // 返回DataURL
  return tempCanvas.toDataURL('image/png')
}

// 监听图层变化
watch(
  () => [...layerStore.layers],
  () => {
    renderAllLayers()
  },
  { deep: true }
)

// 监听选中图层变化
watch(
  () => layerStore.selectedLayerId,
  () => {
    renderAllLayers()
  }
)

// 监听画布大小变化
watch([canvasWidth, canvasHeight], () => {
  if (mainContext) {
    mainContext.canvas.width = canvasWidth.value
    mainContext.canvas.height = canvasHeight.value
    renderAllLayers()
  }
})

// 鼠标事件
const handleMouseDown = (e) => {
  if (e.button !== 0) return // 只处理左键
  startDrawing(e)
}

const handleMouseMove = (e) => {
  draw(e)
}

const handleMouseUp = () => {
  stopDrawing()
}

const handleMouseLeave = () => {
  stopDrawing()
}

// 触摸事件
const handleTouchStart = (e) => {
  if (e.touches.length !== 1) return
  const touch = e.touches[0]
  startDrawing(touch)
}

const handleTouchMove = (e) => {
  e.preventDefault()
  if (e.touches.length !== 1) return
  const touch = e.touches[0]
  draw(touch)
}

const handleTouchEnd = () => {
  stopDrawing()
}

// 注册事件
onMounted(() => {
  initCanvas()
  
  // 鼠标事件
  canvasRef.value.addEventListener('mousedown', handleMouseDown)
  canvasRef.value.addEventListener('mousemove', handleMouseMove)
  canvasRef.value.addEventListener('mouseup', handleMouseUp)
  canvasRef.value.addEventListener('mouseleave', handleMouseLeave)
  
  // 触摸事件
  canvasRef.value.addEventListener('touchstart', handleTouchStart)
  canvasRef.value.addEventListener('touchmove', handleTouchMove, { passive: false })
  canvasRef.value.addEventListener('touchend', handleTouchEnd)
})

// 移除事件
onUnmounted(() => {
  if (canvasRef.value) {
    canvasRef.value.removeEventListener('mousedown', handleMouseDown)
    canvasRef.value.removeEventListener('mousemove', handleMouseMove)
    canvasRef.value.removeEventListener('mouseup', handleMouseUp)
    canvasRef.value.removeEventListener('mouseleave', handleMouseLeave)
    
    canvasRef.value.removeEventListener('touchstart', handleTouchStart)
    canvasRef.value.removeEventListener('touchmove', handleTouchMove)
    canvasRef.value.removeEventListener('touchend', handleTouchEnd)
  }
})

// 暴露方法
defineExpose({
  addImageToLayer,
  clearCurrentLayer,
  createImageFromCurrentLayer,
  exportMergedImage,
  renderAllLayers
})
</script>

<template>
  <div class="canvas-renderer">
    <!-- 绘图工具栏 -->
    <div class="drawing-toolbar">
      <div class="toolbar-section">
        <h4>绘图工具</h4>
        <div class="tool-buttons">
          <button 
            class="tool-btn" 
            :class="{ 'tool-btn-active': drawingMode === 'brush' }"
            @click="drawingMode = 'brush'"
            title="画笔工具"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 20a9.04 9.04 0 0 0 8.71-6.74L21 11a3 3 0 0 0-2.24-2.92l-6.21-.88a3 3 0 0 0-2.62 1.67L9 12v3H3v-3L2.22 8.95A3 3 0 0 0 0 5.95l6.34 1.83a3 3 0 0 0 2.62-1.67l6.21-.88A3 3 0 0 0 21 11l-.29 2.26A9.04 9.04 0 0 0 12 20z"></path>
            </svg>
            <span>画笔</span>
          </button>
          
          <button 
            class="tool-btn" 
            :class="{ 'tool-btn-active': drawingMode === 'eraser' }"
            @click="drawingMode = 'eraser'"
            title="橡皮擦工具"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21.172 2l-9.172 9M11 11V2l9.172 9M11 11h7M4 4l17 17"></path>
            </svg>
            <span>橡皮擦</span>
          </button>
          
          <button 
            class="tool-btn" 
            :class="{ 'tool-btn-active': drawingMode === 'line' }"
            @click="drawingMode = 'line'"
            title="直线工具"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
            </svg>
            <span>直线</span>
          </button>
          
          <button 
            class="tool-btn" 
            :class="{ 'tool-btn-active': drawingMode === 'rectangle' }"
            @click="drawingMode = 'rectangle'"
            title="矩形工具"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            </svg>
            <span>矩形</span>
          </button>
          
          <button 
            class="tool-btn" 
            :class="{ 'tool-btn-active': drawingMode === 'circle' }"
            @click="drawingMode = 'circle'"
            title="圆形工具"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
            </svg>
            <span>圆形</span>
          </button>
          
          <button 
            class="tool-btn" 
            :class="{ 'tool-btn-active': drawingMode === 'ellipse' }"
            @click="drawingMode = 'ellipse'"
            title="椭圆工具"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <ellipse cx="12" cy="12" rx="8" ry="5"></ellipse>
            </svg>
            <span>椭圆</span>
          </button>
        </div>
      </div>
      
      <!-- 画笔设置 -->
      <div class="toolbar-section" v-if="drawingMode === 'brush' || drawingMode === 'eraser'">
        <h4>画笔设置</h4>
        <div class="tool-controls">
          <div class="control-group">
            <label>大小: {{ toolOptions.brushSize }}px</label>
            <input 
              type="range" 
              min="1" 
              max="50" 
              v-model.number="toolOptions.brushSize"
              class="control-slider"
            />
          </div>
          
          <div class="control-group" v-if="drawingMode === 'brush'">
            <label>颜色:</label>
            <input 
              type="color" 
              v-model="toolOptions.brushColor"
              class="control-color"
            />
          </div>
        </div>
      </div>
      
      <!-- 形状设置 -->
      <div class="toolbar-section" v-if="drawingMode === 'line' || drawingMode === 'rectangle' || drawingMode === 'circle' || drawingMode === 'ellipse'">
        <h4>形状设置</h4>
        <div class="tool-controls">
          <div class="control-group">
            <label>线条宽度: {{ toolOptions.lineWidth }}px</label>
            <input 
              type="range" 
              min="1" 
              max="20" 
              v-model.number="toolOptions.lineWidth"
              class="control-slider"
            />
          </div>
          
          <div class="control-group">
            <label>线条颜色:</label>
            <input 
              type="color" 
              v-model="toolOptions.lineColor"
              class="control-color"
            />
          </div>
        </div>
      </div>
      
      <!-- 画布操作 -->
      <div class="toolbar-section">
        <h4>画布操作</h4>
        <div class="canvas-actions">
          <button 
            class="btn btn-secondary" 
            @click="clearCurrentLayer"
            :disabled="!selectedLayer"
            title="清空当前图层"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
            清空图层
          </button>
          
          <button 
            class="btn btn-primary" 
            @click="emit('export-image')"
            title="导出图像"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            导出
          </button>
        </div>
      </div>
    </div>
    
    <!-- Canvas 区域 -->
    <div class="canvas-container">
      <canvas 
        ref="canvasRef" 
        :width="canvasWidth" 
        :height="canvasHeight"
        class="main-canvas"
      ></canvas>
      
      <!-- 绘图状态指示器 -->
      <div v-if="isDrawing" class="drawing-indicator">
        <span>{{ drawingMode }} 绘制中...</span>
      </div>
      
      <!-- 选中图层指示器 -->
      <div v-if="selectedLayer" class="layer-indicator">
        <span>当前图层: {{ selectedLayer.name }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.canvas-renderer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #1a1a1a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  overflow: hidden;
}

/* 绘图工具栏 */
.drawing-toolbar {
  padding: 12px;
  background: #141414;
  border-bottom: 1px solid #3a3a3a;
  overflow-y: auto;
  max-height: 200px;
}

.toolbar-section {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #3a3a3a;
}

.toolbar-section:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.toolbar-section h4 {
  margin: 0 0 10px 0;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

/* 工具按钮 */
.tool-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tool-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  background: #2a2a2a;
  border: 2px solid #4a4a4a;
  border-radius: 6px;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
  min-width: 70px;
}

.tool-btn:hover {
  background: #3a3a3a;
  border-color: #646cff;
  transform: translateY(-1px);
}

.tool-btn-active {
  background: #646cff !important;
  border-color: #646cff !important;
  box-shadow: 0 2px 8px rgba(100, 108, 255, 0.3);
}

.tool-btn svg {
  width: 18px;
  height: 18px;
}

/* 工具控制面板 */
.tool-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.control-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.control-group label {
  font-size: 12px;
  color: #ccc;
  font-weight: 500;
}

.control-slider {
  width: 100%;
  height: 4px;
  border-radius: 2px;
  outline: none;
  -webkit-appearance: none;
  background: #3a3a3a;
}

.control-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #646cff;
  cursor: pointer;
  border: 2px solid #1a1a1a;
}

.control-slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #646cff;
  cursor: pointer;
  border: 2px solid #1a1a1a;
}

.control-color {
  width: 40px;
  height: 30px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  background: transparent;
  padding: 2px;
}

.control-color::-webkit-color-swatch-wrapper {
  padding: 0;
}

.control-color::-webkit-color-swatch {
  border: none;
  border-radius: 3px;
}

/* 画布操作按钮 */
.canvas-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  justify-content: center;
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

/* Canvas 区域 */
.canvas-container {
  flex: 1;
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  background: #f0f0f0;
  overflow: hidden;
}

.main-canvas {
  background: white;
  border: 1px solid #e0e0e0;
  cursor: crosshair;
  display: block;
  max-width: 100%;
  max-height: 100%;
}

.drawing-indicator {
  position: absolute;
  top: 12px;
  left: 12px;
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 14px;
  z-index: 10;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.layer-indicator {
  position: absolute;
  bottom: 12px;
  left: 12px;
  background: rgba(0, 0, 0, 0.8);
  color: #fff;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 14px;
  z-index: 10;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

/* 响应式设计 */
@media (max-width: 768px) {
  .drawing-toolbar {
    max-height: 150px;
  }
  
  .tool-buttons {
    justify-content: center;
  }
  
  .tool-btn {
    min-width: 60px;
    padding: 6px 8px;
    font-size: 11px;
  }
  
  .tool-btn svg {
    width: 16px;
    height: 16px;
  }
}
</style>