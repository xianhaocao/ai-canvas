<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'

// Props
const props = defineProps({
  isActive: {
    type: Boolean,
    default: false
  },
  progressUrl: {
    type: String,
    default: '/api/progress'
  },
  interval: {
    type: Number,
    default: 500
  },
  initialProgress: {
    type: Number,
    default: 0
  },
  totalTimeEstimate: {
    type: Number,
    default: 3000 // 默认3秒
  }
})

// Emits
const emit = defineEmits(['progressUpdate', 'complete', 'error'])

// Refs
const progress = ref(props.initialProgress)
const startTime = ref(null)
const elapsedTime = ref(0)
const remainingTime = ref(props.totalTimeEstimate)
const error = ref(null)
const intervalId = ref(null)

// Computed
const progressPercent = computed(() => {
  return Math.min(Math.max(progress.value, 0), 100)
})

const isComplete = computed(() => {
  return progress.value >= 100
})

const formattedRemainingTime = computed(() => {
  if (remainingTime.value <= 0) return '0s'
  if (remainingTime.value < 1000) return '<1s'
  return `${Math.ceil(remainingTime.value / 1000)}s`
})

// Methods
const startPolling = () => {
  if (intervalId.value) return
  
  progress.value = props.initialProgress
  startTime.value = Date.now()
  error.value = null
  
  intervalId.value = setInterval(async () => {
    try {
      await fetchProgress()
    } catch (err) {
      handleError(err)
    }
  }, props.interval)
}

const stopPolling = () => {
  if (intervalId.value) {
    clearInterval(intervalId.value)
    intervalId.value = null
  }
}

const fetchProgress = async () => {
    try {
      // 模拟 API 响应
      const mockResponse = await mockProgressAPI()
      
      // Update progress
      progress.value = mockResponse.progress || 0
      
      // Calculate times
      elapsedTime.value = Date.now() - startTime.value
      
      // Estimate remaining time
      if (progress.value > 0) {
        const estimatedTotalTime = (elapsedTime.value / progress.value) * 100
        remainingTime.value = Math.max(0, estimatedTotalTime - elapsedTime.value)
      }
      
      // Emit events
      emit('progressUpdate', {
        progress: progress.value,
        elapsedTime: elapsedTime.value,
        remainingTime: remainingTime.value,
        estimatedTotalTime: (elapsedTime.value / progress.value) * 100 || props.totalTimeEstimate
      })
      
      // Check if complete
      if (progress.value >= 100) {
        emit('complete', { progress: 100, elapsedTime: elapsedTime.value })
        stopPolling()
      }
      
    } catch (err) {
      handleError(err)
    }
  }

  // 模拟进度 API
  const mockProgressAPI = async () => {
    return new Promise((resolve) => {
      setTimeout(() => {
        // 计算当前进度
        const elapsed = Date.now() - startTime.value
        const progressPercentage = Math.min(Math.floor((elapsed / props.totalTimeEstimate) * 100), 100)
        
        resolve({
          progress: progressPercentage,
          status: progressPercentage < 100 ? 'generating' : 'complete',
          message: '图像生成中...'
        })
      }, 100)
    })
  }

const handleError = (err) => {
  error.value = err.message
  emit('error', err)
  stopPolling()
}

// Watchers
watch(() => props.isActive, (newVal) => {
  if (newVal) {
    startPolling()
  } else {
    stopPolling()
  }
}, { immediate: true })

// Lifecycle
onMounted(() => {
  if (props.isActive) {
    startPolling()
  }
})

onUnmounted(() => {
  stopPolling()
})
</script>

<template>
  <div class="progress-bar-container" v-if="isActive || progress > 0">
    <div class="progress-header">
      <span class="progress-title">图像生成中</span>
      <span class="progress-percent">{{ progressPercent }}%</span>
    </div>
    
    <div class="progress-bar-wrapper">
      <div class="progress-bar">
        <div 
          class="progress-fill" 
          :style="{ width: `${progressPercent}%` }"
          :class="{ 'progress-complete': isComplete }"
        ></div>
      </div>
      
      <!-- Progress dots animation -->
      <div class="progress-dots" v-if="!isComplete">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </div>
    </div>
    
    <div class="progress-info">
      <span class="remaining-time">
        剩余时间: {{ formattedRemainingTime }}
      </span>
      
      <span class="elapsed-time" v-if="elapsedTime > 0">
        已用时: {{ Math.ceil(elapsedTime / 1000) }}s
      </span>
    </div>
    
    <!-- Error message -->
    <div class="progress-error" v-if="error">
      ❌ {{ error }}
    </div>
  </div>
</template>

<style scoped>
.progress-bar-container {
  width: 100%;
  padding: 16px;
  background: #f9fafb;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.progress-title {
  font-size: 14px;
  font-weight: 600;
  color: #374151;
}

.progress-percent {
  font-size: 16px;
  font-weight: 700;
  color: #2563eb;
}

.progress-bar-wrapper {
  position: relative;
  width: 100%;
  height: 12px;
  background: #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 8px;
}

.progress-bar {
  width: 100%;
  height: 100%;
  position: relative;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #2563eb 0%, #3b82f6 50%, #60a5fa 100%);
  transition: width 0.3s ease;
  position: relative;
  overflow: hidden;
}

.progress-fill::after {
  content: '';
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
  animation: shimmer 2s infinite;
}

.progress-complete {
  background: linear-gradient(90deg, #10b981 0%, #34d399 50%, #6ee7b7 100%);
}

@keyframes shimmer {
  0% { left: -100%; }
  100% { left: 100%; }
}

.progress-dots {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  display: flex;
  gap: 4px;
}

.dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #93c5fd;
  animation: dotPulse 1.5s infinite;
}

.dot:nth-child(2) {
  animation-delay: 0.3s;
}

.dot:nth-child(3) {
  animation-delay: 0.6s;
}

@keyframes dotPulse {
  0%, 100% { opacity: 0.3; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.2); }
}

.progress-info {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #6b7280;
}

.progress-error {
  margin-top: 8px;
  padding: 8px 12px;
  background: #fee2e2;
  color: #991b1b;
  border-radius: 6px;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>