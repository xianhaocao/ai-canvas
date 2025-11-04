import { defineStore } from 'pinia'
import { useHistoryStore } from './historyStore'

export const useLayerStore = defineStore('layer', {
  state: () => ({
    layers: [],
    selectedLayerId: null,
    nextLayerId: 1,
    canvasWidth: 800,
    canvasHeight: 600
  }),

  getters: {
    visibleLayers: (state) => state.layers.filter(layer => layer.visible),
    selectedLayer: (state) => state.layers.find(layer => layer.id === state.selectedLayerId),
    sortedLayers: (state) => [...state.layers].sort((a, b) => a.zIndex - b.zIndex)
  },

  actions: {
    createLayer(options = {}) {
      const newLayer = {
        id: this.nextLayerId++,
        name: options.name || `图层 ${this.nextLayerId - 1}`,
        visible: options.visible ?? true,
        locked: options.locked ?? false,
        opacity: options.opacity ?? 100,
        blendMode: options.blendMode ?? 'source-over',
        zIndex: options.zIndex ?? this.layers.length,
        canvas: null,
        context: null,
        ...options
      }
      
      // 创建Canvas元素
      const canvas = document.createElement('canvas')
      canvas.width = this.canvasWidth
      canvas.height = this.canvasHeight
      newLayer.canvas = canvas
      newLayer.context = canvas.getContext('2d')
      
      // 初始化白色背景
      if (options.clear !== false) {
        newLayer.context.fillStyle = '#ffffff'
        newLayer.context.fillRect(0, 0, canvas.width, canvas.height)
      }
      
      this.layers.push(newLayer)
      this.selectLayer(newLayer.id)
      
      // 记录历史
      const historyStore = useHistoryStore()
      historyStore.createCreateLayerCommand(newLayer)
      
      return newLayer
    },

    deleteLayer(layerId) {
      const index = this.layers.findIndex(layer => layer.id === layerId)
      if (index !== -1) {
        const layer = this.layers[index]
        this.layers.splice(index, 1)
        // 如果删除的是选中图层，选中下一个或最后一个
        if (this.selectedLayerId === layerId) {
          this.selectedLayerId = this.layers.length > 0 ? this.layers[Math.max(0, index - 1)].id : null
        }
        
        // 记录历史
        const historyStore = useHistoryStore()
        historyStore.createDeleteLayerCommand(layer)
      }
    },

    selectLayer(layerId) {
      this.selectedLayerId = layerId
    },

    toggleLayerVisibility(layerId) {
      const layer = this.layers.find(l => l.id === layerId)
      if (layer) {
        layer.visible = !layer.visible
      }
    },

    toggleLayerLock(layerId) {
      const layer = this.layers.find(l => l.id === layerId)
      if (layer) {
        layer.locked = !layer.locked
      }
    },

    updateLayerOpacity(layerId, opacity) {
      const layer = this.layers.find(l => l.id === layerId)
      if (layer) {
        layer.opacity = Math.max(0, Math.min(100, opacity))
      }
    },

    updateLayerName(layerId, name) {
      const layer = this.layers.find(l => l.id === layerId)
      if (layer && name.trim()) {
        layer.name = name.trim()
      }
    },

    updateLayerBlendMode(layerId, blendMode) {
      const layer = this.layers.find(l => l.id === layerId)
      if (layer) {
        layer.blendMode = blendMode
      }
    },

    reorderLayers(layerId, newIndex) {
      const layer = this.layers.find(l => l.id === layerId)
      if (!layer) return

      const currentIndex = this.layers.indexOf(layer)
      if (currentIndex === newIndex) return

      // 移动图层
      this.layers.splice(currentIndex, 1)
      this.layers.splice(newIndex, 0, layer)

      // 更新zIndex
      this.layers.forEach((l, index) => {
        l.zIndex = index
      })
    },

    mergeLayers(layerIds) {
      if (layerIds.length < 2) return null

      // 按zIndex排序要合并的图层
      const layersToMerge = this.layers
        .filter(layer => layerIds.includes(layer.id))
        .sort((a, b) => a.zIndex - b.zIndex)

      if (layersToMerge.length < 2) return null

      // 创建新图层
      const mergedLayer = this.createLayer({
        name: `合并图层 ${this.nextLayerId - 1}`,
        clear: true
      })

      // 合并所有图层到新图层
      layersToMerge.forEach(layer => {
        mergedLayer.context.globalAlpha = layer.opacity / 100
        mergedLayer.context.globalCompositeOperation = layer.blendMode
        mergedLayer.context.drawImage(layer.canvas, 0, 0)
      })

      // 恢复默认合成模式
      mergedLayer.context.globalAlpha = 1
      mergedLayer.context.globalCompositeOperation = 'source-over'

      // 记录历史
      const historyStore = useHistoryStore()
      historyStore.createMergeLayersCommand(mergedLayer, layersToMerge)

      // 删除被合并的图层
      layersToMerge.forEach(layer => {
        const index = this.layers.findIndex(l => l.id === layer.id)
        if (index !== -1) {
          this.layers.splice(index, 1)
        }
      })

      return mergedLayer
    },

    mergeAllLayers() {
      if (this.layers.length < 2) return null

      const allLayerIds = this.layers.map(layer => layer.id)
      return this.mergeLayers(allLayerIds)
    },

    setCanvasSize(width, height) {
      this.canvasWidth = width
      this.canvasHeight = height

      // 更新所有图层的Canvas大小
      this.layers.forEach(layer => {
        const oldCanvas = layer.canvas
        const oldContext = layer.context

        // 创建新Canvas
        const newCanvas = document.createElement('canvas')
        newCanvas.width = width
        newCanvas.height = height
        const newContext = newCanvas.getContext('2d')

        // 复制旧内容
        newContext.drawImage(oldCanvas, 0, 0)

        // 更新图层
        layer.canvas = newCanvas
        layer.context = newContext
      })
    },

    clearLayer(layerId) {
      const layer = this.layers.find(l => l.id === layerId)
      if (layer) {
        layer.context.clearRect(0, 0, layer.canvas.width, layer.canvas.height)
        layer.context.fillStyle = '#ffffff'
        layer.context.fillRect(0, 0, layer.canvas.width, layer.canvas.height)
      }
    },

    // 从图片URL创建图层
    createLayerFromImage(url) {
      return new Promise((resolve, reject) => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.src = url
        
        img.onload = () => {
          const layer = this.createLayer({
            name: `图像图层 ${this.nextLayerId - 1}`,
            clear: true
          })
          
          // 计算缩放比例以适应画布
          const scale = Math.min(
            this.canvasWidth / img.width,
            this.canvasHeight / img.height,
            1
          )
          
          const x = (this.canvasWidth - img.width * scale) / 2
          const y = (this.canvasHeight - img.height * scale) / 2
          
          layer.context.drawImage(img, x, y, img.width * scale, img.height * scale)
          resolve(layer)
        }
        
        img.onerror = (error) => {
          reject(error)
        }
      })
    }
  }
})