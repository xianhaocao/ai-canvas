import { ref, computed, watch } from 'vue'
import imageHistoryDB from '../utils/indexedDB'

// 每页显示的项目数量
const ITEMS_PER_PAGE = 12

export function useImageHistory() {
  // 状态
  const historyItems = ref([])
  const currentPage = ref(1)
  const searchQuery = ref('')
  const isLoading = ref(false)
  const error = ref(null)

  // 计算属性
  const filteredItems = computed(() => {
    if (!searchQuery.value.trim()) {
      return historyItems.value
    }

    const query = searchQuery.value.toLowerCase().trim()
    return historyItems.value.filter(item =>
      item.prompt.toLowerCase().includes(query)
    )
  })

  const totalPages = computed(() => {
    return Math.ceil(filteredItems.value.length / ITEMS_PER_PAGE) || 1
  })

  // 加载历史记录
  const loadHistory = async () => {
    isLoading.value = true
    error.value = null

    try {
      // 从 IndexedDB 加载所有未删除的记录
      const items = await imageHistoryDB.getAllItems()
      historyItems.value = items
      
      // 如果当前页超过总页数，重置到第一页
      if (currentPage.value > totalPages.value) {
        currentPage.value = Math.max(1, totalPages.value)
      }
    } catch (err) {
      console.error('加载历史记录失败:', err)
      error.value = '加载历史记录失败，请稍后重试'
    } finally {
      isLoading.value = false
    }
  }

  // 添加记录
  const addItem = async (item) => {
    try {
      const id = await imageHistoryDB.addItem(item)
      await loadHistory() // 重新加载以更新列表
      return id
    } catch (err) {
      console.error('添加记录失败:', err)
      error.value = '添加记录失败，请稍后重试'
      throw err
    }
  }

  // 删除记录（逻辑删除）
  const deleteItem = async (id) => {
    try {
      await imageHistoryDB.deleteItem(id)
      await loadHistory() // 重新加载以更新列表
    } catch (err) {
      console.error('删除记录失败:', err)
      error.value = '删除记录失败，请稍后重试'
      throw err
    }
  }

  // 恢复记录
  const restoreItem = async (id) => {
    try {
      await imageHistoryDB.restoreItem(id)
      await loadHistory() // 重新加载以更新列表
    } catch (err) {
      console.error('恢复记录失败:', err)
      error.value = '恢复记录失败，请稍后重试'
      throw err
    }
  }

  // 设置当前页
  const setPage = (page) => {
    if (page < 1) page = 1
    if (page > totalPages.value) page = totalPages.value
    currentPage.value = page
  }

  // 设置搜索查询
  const setSearchQuery = (query) => {
    searchQuery.value = query
  }

  // 初始化时加载历史记录
  // onMounted(loadHistory)

  return {
    // 状态
    historyItems,
    currentPage,
    searchQuery,
    isLoading,
    error,
    totalPages,
    filteredItems,
    
    // 方法
    loadHistory,
    addItem,
    deleteItem,
    restoreItem,
    setPage,
    setSearchQuery
  }
}
