<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useImageHistory } from '../composables/useImageHistory'
import ImagePreview from './ImagePreview.vue'

const { historyItems, currentPage, totalPages, searchQuery, 
        loadHistory, deleteItem, restoreItem, setPage, setSearchQuery } = useImageHistory()

const selectedImage = ref(null)
const isPreviewOpen = ref(false)
const historyGrid = ref(null)
let observer = null

// 每页显示的项目数量
const ITEMS_PER_PAGE = 12

// 计算当前页的项目
const currentItems = computed(() => {
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE
  const end = start + ITEMS_PER_PAGE
  return historyItems.value.slice(start, end)
})

// 懒加载图片
const lazyLoadImages = () => {
  // 如果已经有观察者，先断开
  if (observer) {
    observer.disconnect()
  }

  // 获取所有需要懒加载的图片
  const lazyImages = document.querySelectorAll('.history-image.lazyload')

  if (lazyImages.length === 0) return

  // 创建 Intersection Observer
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const img = entry.target
          const src = img.dataset.src
          
          if (src) {
            img.src = src
            img.onload = () => {
              img.classList.add('loaded')
            }
          }
          
          // 停止观察已加载的图片
          observer.unobserve(img)
        }
      })
    },
    {
      root: historyGrid.value,
      rootMargin: '0px 0px 100px 0px', // 提前 100px 加载
      threshold: 0.1
    }
  )

  // 观察所有懒加载图片
  lazyImages.forEach((img) => observer.observe(img))
}

// 加载历史记录
onMounted(() => {
  loadHistory().then(() => {
    // 等待 DOM 更新后再初始化懒加载
    nextTick(() => {
      lazyLoadImages()
    })
  })
})

// 监听搜索查询变化，重置到第一页
watch(searchQuery, () => {
  setPage(1)
})

// 监听当前页变化，重新初始化懒加载
watch(currentPage, () => {
  nextTick(() => {
    lazyLoadImages()
  })
})

// 监听历史项目变化，重新初始化懒加载
watch(historyItems, () => {
  nextTick(() => {
    lazyLoadImages()
  })
}, { deep: true })

// 打开预览
const openPreview = (item) => {
  selectedImage.value = item
  isPreviewOpen.value = true
}

// 关闭预览
const closePreview = () => {
  isPreviewOpen.value = false
  selectedImage.value = null
}
</script>

<template>
  <div class="image-history">
    <!-- 搜索栏 -->
    <div class="history-header">
      <h3>历史记录</h3>
      <input
        v-model="searchQuery"
        type="text"
        placeholder="搜索 prompt..."
        class="search-input"
      />
    </div>

    <!-- 历史记录网格 -->
    <div class="history-grid">
      <div
        v-for="item in currentItems"
        :key="item.id"
        class="history-item"
        :class="{ deleted: item.deleted }"
      >
        <!-- 懒加载图片 -->
        <img
          :data-src="item.imageUrl"
          :alt="item.prompt"
          class="history-image lazyload"
          @load="$el.classList.add('loaded')"
          @click="openPreview(item)"
        />
        
        <!-- 删除标记 -->
        <div v-if="item.deleted" class="deleted-badge">已删除</div>
        
        <!-- 操作按钮 -->
        <div class="item-actions">
          <button
            v-if="!item.deleted"
            @click.stop="deleteItem(item.id)"
            class="action-btn delete-btn"
            title="删除"
          >
            🗑️
          </button>
          <button
            v-else
            @click.stop="restoreItem(item.id)"
            class="action-btn restore-btn"
            title="恢复"
          >
            ↩️
          </button>
        </div>
        
        <!-- Prompt 文本 -->
        <div class="item-prompt">{{ item.prompt }}</div>
      </div>
    </div>

    <!-- 分页控件 -->
    <div v-if="totalPages.value > 1" class="pagination">
      <button
        @click="setPage(currentPage - 1)"
        :disabled="currentPage === 1"
        class="page-btn"
      >
        上一页
      </button>
      <span class="page-info">
        第 {{ currentPage }} / {{ totalPages }} 页
      </span>
      <button
        @click="setPage(currentPage + 1)"
        :disabled="currentPage === totalPages"
        class="page-btn"
      >
        下一页
      </button>
    </div>

    <!-- 空状态 -->
    <div v-if="historyItems.length === 0" class="empty-state">
      <p>暂无历史记录</p>
    </div>

    <!-- 图片预览组件 -->
    <ImagePreview
      v-if="isPreviewOpen && selectedImage"
      :image="selectedImage"
      @close="closePreview"
    />
  </div>
</template>

<style scoped>
.image-history {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px;
  background: #1a1a1a;
}

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.history-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}

.search-input {
  padding: 8px 12px;
  border: 1px solid #3a3a3a;
  border-radius: 6px;
  background: #0f0f0f;
  color: #fff;
  font-size: 14px;
  width: 200px;
}

.search-input:focus {
  outline: none;
  border-color: #646cff;
}

.history-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 12px;
  overflow-y: auto;
  padding-bottom: 16px;
}

.history-item {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  background: #0f0f0f;
  cursor: pointer;
  transition: all 0.2s;
}

.history-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.history-item.deleted {
  opacity: 0.5;
  filter: grayscale(100%);
}

.history-image {
  width: 100%;
  height: 120px;
  object-fit: cover;
  background: #2a2a2a;
  opacity: 0;
  transition: opacity 0.3s;
}

.history-image.loaded {
  opacity: 1;
}

.deleted-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  background: #ef4444;
  color: white;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.item-actions {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s;
}

.history-item:hover .item-actions {
  opacity: 1;
}

.action-btn {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.7);
  color: white;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}

.action-btn:hover {
  background: rgba(0, 0, 0, 0.9);
}

.delete-btn:hover {
  background: #ef4444;
}

.restore-btn:hover {
  background: #10b981;
}

.item-prompt {
  padding: 8px;
  font-size: 12px;
  color: #999;
  line-height: 1.4;
  height: 40px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  background: #0f0f0f;
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 16px 0 0;
  border-top: 1px solid #3a3a3a;
}

.page-btn {
  padding: 6px 12px;
  border: 1px solid #3a3a3a;
  border-radius: 6px;
  background: #0f0f0f;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.page-btn:hover:not(:disabled) {
  background: #2a2a2a;
  border-color: #646cff;
}

.page-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-info {
  color: #999;
  font-size: 14px;
}

.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  font-size: 14px;
}

/* 滚动条样式 */
.history-grid::-webkit-scrollbar {
  width: 8px;
}

.history-grid::-webkit-scrollbar-track {
  background: #0f0f0f;
}

.history-grid::-webkit-scrollbar-thumb {
  background: #3a3a3a;
  border-radius: 4px;
}

.history-grid::-webkit-scrollbar-thumb:hover {
  background: #4a4a4a;
}
</style>