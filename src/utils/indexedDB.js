// IndexedDB 工具类
class ImageHistoryDB {
  constructor() {
    this.dbName = 'ImageHistoryDB'
    this.storeName = 'imageHistory'
    this.dbVersion = 1
    this.db = null
  }

  // 打开数据库连接
  async open() {
    if (this.db) return this.db

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion)

      // 数据库升级或首次创建
      request.onupgradeneeded = (event) => {
        this.db = event.target.result
        
        // 如果存储对象不存在则创建
        if (!this.db.objectStoreNames.contains(this.storeName)) {
          const store = this.db.createObjectStore(this.storeName, {
            keyPath: 'id',
            autoIncrement: true
          })

          // 创建索引
          store.createIndex('timestamp', 'timestamp', { unique: false })
          store.createIndex('prompt', 'prompt', { unique: false })
          store.createIndex('deleted', 'deleted', { unique: false })
        }
      }

      request.onsuccess = (event) => {
        this.db = event.target.result
        resolve(this.db)
      }

      request.onerror = (event) => {
        console.error('打开 IndexedDB 失败:', event.target.error)
        reject(event.target.error)
      }
    })
  }

  // 获取事务和存储对象
  async getStore(mode = 'readonly') {
    const db = await this.open()
    const transaction = db.transaction([this.storeName], mode)
    return transaction.objectStore(this.storeName)
  }

  // 添加记录
  async addItem(item) {
    const store = await this.getStore('readwrite')
    
    // 确保 item 包含必要的字段
    const newItem = {
      ...item,
      deleted: false,
      timestamp: item.timestamp || new Date().toISOString()
    }

    return new Promise((resolve, reject) => {
      const request = store.add(newItem)
      
      request.onsuccess = (event) => {
        resolve(event.target.result) // 返回新记录的 ID
      }
      
      request.onerror = (event) => {
        console.error('添加记录失败:', event.target.error)
        reject(event.target.error)
      }
    })
  }

  // 获取所有记录（按时间倒序）
  async getAllItems(includeDeleted = false) {
    const store = await this.getStore()
    const index = store.index('timestamp')
    
    return new Promise((resolve, reject) => {
      const request = index.openCursor(null, 'prev') // 按时间倒序
      const items = []
      
      request.onsuccess = (event) => {
        const cursor = event.target.result
        if (cursor) {
          const item = cursor.value
          if (includeDeleted || !item.deleted) {
            items.push(item)
          }
          cursor.continue()
        } else {
          resolve(items)
        }
      }
      
      request.onerror = (event) => {
        console.error('获取记录失败:', event.target.error)
        reject(event.target.error)
      }
    })
  }

  // 根据 ID 获取记录
  async getItemById(id) {
    const store = await this.getStore()
    
    return new Promise((resolve, reject) => {
      const request = store.get(id)
      
      request.onsuccess = (event) => {
        resolve(event.target.result)
      }
      
      request.onerror = (event) => {
        console.error('获取记录失败:', event.target.error)
        reject(event.target.error)
      }
    })
  }

  // 更新记录
  async updateItem(id, updates) {
    const store = await this.getStore('readwrite')
    const item = await this.getItemById(id)
    
    if (!item) {
      throw new Error(`找不到 ID 为 ${id} 的记录`)
    }

    const updatedItem = { ...item, ...updates }
    
    return new Promise((resolve, reject) => {
      const request = store.put(updatedItem)
      
      request.onsuccess = (event) => {
        resolve(updatedItem)
      }
      
      request.onerror = (event) => {
        console.error('更新记录失败:', event.target.error)
        reject(event.target.error)
      }
    })
  }

  // 删除记录（逻辑删除）
  async deleteItem(id) {
    return this.updateItem(id, { deleted: true })
  }

  // 恢复记录
  async restoreItem(id) {
    return this.updateItem(id, { deleted: false })
  }

  // 永久删除记录
  async permanentlyDeleteItem(id) {
    const store = await this.getStore('readwrite')
    
    return new Promise((resolve, reject) => {
      const request = store.delete(id)
      
      request.onsuccess = (event) => {
        resolve()
      }
      
      request.onerror = (event) => {
        console.error('永久删除记录失败:', event.target.error)
        reject(event.target.error)
      }
    })
  }

  // 清空所有记录
  async clearAll() {
    const store = await this.getStore('readwrite')
    
    return new Promise((resolve, reject) => {
      const request = store.clear()
      
      request.onsuccess = (event) => {
        resolve()
      }
      
      request.onerror = (event) => {
        console.error('清空记录失败:', event.target.error)
        reject(event.target.error)
      }
    })
  }

  // 根据关键词搜索（支持 prompt）
  async search(query, includeDeleted = false) {
    if (!query.trim()) {
      return this.getAllItems(includeDeleted)
    }

    const store = await this.getStore()
    const index = store.index('prompt')
    const normalizedQuery = query.toLowerCase().trim()
    
    return new Promise((resolve, reject) => {
      const request = index.openCursor()
      const results = []
      
      request.onsuccess = (event) => {
        const cursor = event.target.result
        if (cursor) {
          const item = cursor.value
          if (
            item.prompt.toLowerCase().includes(normalizedQuery) &&
            (includeDeleted || !item.deleted)
          ) {
            results.push(item)
          }
          cursor.continue()
        } else {
          // 按时间倒序排序
          results.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
          resolve(results)
        }
      }
      
      request.onerror = (event) => {
        console.error('搜索记录失败:', event.target.error)
        reject(event.target.error)
      }
    })
  }

  // 获取记录总数
  async getCount(includeDeleted = false) {
    const store = await this.getStore()
    
    if (!includeDeleted) {
      const index = store.index('deleted')
      return new Promise((resolve, reject) => {
        const request = index.count(IDBKeyRange.only(false))
        request.onsuccess = (event) => resolve(event.target.result)
        request.onerror = (event) => reject(event.target.error)
      })
    }

    return new Promise((resolve, reject) => {
      const request = store.count()
      request.onsuccess = (event) => resolve(event.target.result)
      request.onerror = (event) => reject(event.target.error)
    })
  }
}

// 导出单例实例
const imageHistoryDB = new ImageHistoryDB()
export default imageHistoryDB