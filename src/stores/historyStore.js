import { defineStore } from 'pinia'
import { useLayerStore } from './layerStore'

// 命令基类
class Command {
  constructor() {
    this.id = Date.now() + Math.random()
    this.timestamp = new Date()
    this.description = ''
  }
  
  execute() {}
  undo() {}
}

// 绘制命令
class DrawCommand extends Command {
  constructor(layerId, beforeState, afterState) {
    super()
    this.layerId = layerId
    this.beforeState = beforeState
    this.afterState = afterState
    this.description = '绘制'
  }
  
  execute() {
    const layerStore = useLayerStore()
    const layer = layerStore.layers.find(l => l.id === this.layerId)
    if (layer) {
      this.restoreState(layer, this.afterState)
    }
  }
  
  undo() {
    const layerStore = useLayerStore()
    const layer = layerStore.layers.find(l => l.id === this.layerId)
    if (layer) {
      this.restoreState(layer, this.beforeState)
    }
  }
  
  restoreState(layer, state) {
    // 恢复图层状态
    layer.canvas.width = state.width
    layer.canvas.height = state.height
    const context = layer.canvas.getContext('2d')
    const image = new Image()
    image.onload = () => {
      context.clearRect(0, 0, layer.canvas.width, layer.canvas.height)
      context.drawImage(image, 0, 0)
      layerStore.renderAllLayers()
    }
    image.src = state.dataURL
  }
}

// 创建图层命令
class CreateLayerCommand extends Command {
  constructor(layerId, layerData) {
    super()
    this.layerId = layerId
    this.layerData = layerData
    this.description = '创建图层'
  }
  
  execute() {
    const layerStore = useLayerStore()
    layerStore.layers.push(this.layerData)
  }
  
  undo() {
    const layerStore = useLayerStore()
    const index = layerStore.layers.findIndex(l => l.id === this.layerId)
    if (index !== -1) {
      layerStore.layers.splice(index, 1)
    }
  }
}

// 删除图层命令
class DeleteLayerCommand extends Command {
  constructor(layerId, layerData) {
    super()
    this.layerId = layerId
    this.layerData = layerData
    this.description = '删除图层'
  }
  
  execute() {
    const layerStore = useLayerStore()
    const index = layerStore.layers.findIndex(l => l.id === this.layerId)
    if (index !== -1) {
      layerStore.layers.splice(index, 1)
    }
  }
  
  undo() {
    const layerStore = useLayerStore()
    layerStore.layers.push(this.layerData)
  }
}

// 合并图层命令
class MergeLayersCommand extends Command {
  constructor(mergedLayerId, mergedLayerData, layersToMerge) {
    super()
    this.mergedLayerId = mergedLayerId
    this.mergedLayerData = mergedLayerData
    this.layersToMerge = layersToMerge
    this.description = '合并图层'
  }
  
  execute() {
    const layerStore = useLayerStore()
    // 添加合并后的图层
    layerStore.layers.push(this.mergedLayerData)
    // 删除被合并的图层
    this.layersToMerge.forEach(layer => {
      const index = layerStore.layers.findIndex(l => l.id === layer.id)
      if (index !== -1) {
        layerStore.layers.splice(index, 1)
      }
    })
  }
  
  undo() {
    const layerStore = useLayerStore()
    // 删除合并后的图层
    const index = layerStore.layers.findIndex(l => l.id === this.mergedLayerId)
    if (index !== -1) {
      layerStore.layers.splice(index, 1)
    }
    // 恢复被合并的图层
    this.layersToMerge.forEach(layer => {
      layerStore.layers.push(layer)
    })
  }
}

// 更新图层属性命令
class UpdateLayerPropertyCommand extends Command {
  constructor(layerId, property, oldValue, newValue) {
    super()
    this.layerId = layerId
    this.property = property
    this.oldValue = oldValue
    this.newValue = newValue
    this.description = `更新图层${this.getPropertyName()}`
  }
  
  execute() {
    const layerStore = useLayerStore()
    const layer = layerStore.layers.find(l => l.id === this.layerId)
    if (layer) {
      layer[this.property] = this.newValue
    }
  }
  
  undo() {
    const layerStore = useLayerStore()
    const layer = layerStore.layers.find(l => l.id === this.layerId)
    if (layer) {
      layer[this.property] = this.oldValue
    }
  }
  
  getPropertyName() {
    switch (this.property) {
      case 'visible': return '可见性'
      case 'locked': return '锁定状态'
      case 'opacity': return '透明度'
      case 'name': return '名称'
      case 'blendMode': return '混合模式'
      default: return this.property
    }
  }
}

// 重排图层命令
class ReorderLayersCommand extends Command {
  constructor(layersBefore, layersAfter) {
    super()
    this.layersBefore = layersBefore
    this.layersAfter = layersAfter
    this.description = '重排图层'
  }
  
  execute() {
    const layerStore = useLayerStore()
    layerStore.layers = this.layersAfter
    // 更新zIndex
    layerStore.layers.forEach((l, index) => {
      l.zIndex = index
    })
  }
  
  undo() {
    const layerStore = useLayerStore()
    layerStore.layers = this.layersBefore
    // 更新zIndex
    layerStore.layers.forEach((l, index) => {
      l.zIndex = index
    })
  }
}

export const useHistoryStore = defineStore('history', {
  state: () => ({
    historyStack: [],
    redoStack: [],
    maxHistorySize: 50, // 最大历史记录数量
    currentCommandId: null
  }),
  
  getters: {
    canUndo: (state) => state.historyStack.length > 0,
    canRedo: (state) => state.redoStack.length > 0,
    historyCount: (state) => state.historyStack.length,
    redoCount: (state) => state.redoStack.length
  },
  
  actions: {
    // 执行命令并添加到历史记录
    executeCommand(command) {
      command.execute()
      this.historyStack.push(command)
      this.redoStack = [] // 清除重做栈
      
      // 如果超过最大历史记录数量，移除最旧的
      if (this.historyStack.length > this.maxHistorySize) {
        this.historyStack.shift()
      }
      
      this.currentCommandId = command.id
    },
    
    // 撤销
    undo() {
      if (!this.canUndo) return null
      
      const command = this.historyStack.pop()
      command.undo()
      this.redoStack.push(command)
      
      this.currentCommandId = this.historyStack[this.historyStack.length - 1]?.id || null
      return command
    },
    
    // 重做
    redo() {
      if (!this.canRedo) return null
      
      const command = this.redoStack.pop()
      command.execute()
      this.historyStack.push(command)
      
      this.currentCommandId = command.id
      return command
    },
    
    // 清除历史记录
    clearHistory() {
      this.historyStack = []
      this.redoStack = []
      this.currentCommandId = null
    },
    
    // 创建绘制命令并执行
    createDrawCommand(layerId) {
      const layerStore = useLayerStore()
      const layer = layerStore.layers.find(l => l.id === layerId)
      if (!layer) return null
      
      // 保存当前状态作为'之前'状态
      const beforeState = this.saveLayerState(layer)
      
      // 返回一个函数，用于在绘制完成后调用，保存'之后'状态
      return () => {
        const afterState = this.saveLayerState(layer)
        const command = new DrawCommand(layerId, beforeState, afterState)
        this.executeCommand(command)
        return command
      }
    },
    
    // 创建图层命令
    createCreateLayerCommand(layer) {
      const layerData = this.cloneLayer(layer)
      const command = new CreateLayerCommand(layer.id, layerData)
      this.executeCommand(command)
      return command
    },
    
    // 创建删除图层命令
    createDeleteLayerCommand(layer) {
      const layerData = this.cloneLayer(layer)
      const command = new DeleteLayerCommand(layer.id, layerData)
      this.executeCommand(command)
      return command
    },
    
    // 创建合并图层命令
    createMergeLayersCommand(mergedLayer, layersToMerge) {
      const mergedLayerData = this.cloneLayer(mergedLayer)
      const layersToMergeData = layersToMerge.map(layer => this.cloneLayer(layer))
      const command = new MergeLayersCommand(mergedLayer.id, mergedLayerData, layersToMergeData)
      this.executeCommand(command)
      return command
    },
    
    // 创建更新图层属性命令
    createUpdateLayerPropertyCommand(layerId, property, oldValue, newValue) {
      const command = new UpdateLayerPropertyCommand(layerId, property, oldValue, newValue)
      this.executeCommand(command)
      return command
    },
    
    // 创建重排图层命令
    createReorderLayersCommand(layersBefore, layersAfter) {
      const command = new ReorderLayersCommand(layersBefore, layersAfter)
      this.executeCommand(command)
      return command
    },
    
    // 保存图层状态
    saveLayerState(layer) {
      return {
        width: layer.canvas.width,
        height: layer.canvas.height,
        dataURL: layer.canvas.toDataURL()
      }
    },
    
    // 克隆图层（用于命令存储）
    cloneLayer(layer) {
      return {
        id: layer.id,
        name: layer.name,
        visible: layer.visible,
        locked: layer.locked,
        opacity: layer.opacity,
        blendMode: layer.blendMode,
        zIndex: layer.zIndex,
        canvas: layer.canvas,
        context: layer.context
      }
    },
    
    // 获取历史记录列表（用于预览）
    getHistoryList() {
      return this.historyStack.map(command => ({
        id: command.id,
        timestamp: command.timestamp,
        description: command.description,
        layerId: command.layerId
      })).reverse() // 最新的在前面
    }
  }
})