<!-- src/components/Layout/Footer.vue -->
<template>
  <footer class="app-footer">
    <div class="footer-content">
      <p>&copy; 2024 我的应用. 保留所有权利.</p>
      <BaseButton type="secondary" @click="handleFeedback">
        反馈
      </BaseButton>
    </div>
  </footer>
</template>

<script>
import { defineComponent } from 'vue'
import BaseButton from '../Button.vue'

export default defineComponent({
  name: 'AppFooter',
  components: {
    BaseButton
  },
  emits: ['feedback'],
  methods: {
    handleFeedback() {
      this.$emit('feedback')
    }
  }
})
</script>

<style scoped>
.app-footer {
  background-color: #f5f5f5;
  padding: 16px 24px;
  border-top: 1px solid #e8e8e8;
}

.footer-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  max-width: 1200px;
  margin: 0 auto;
}
</style>