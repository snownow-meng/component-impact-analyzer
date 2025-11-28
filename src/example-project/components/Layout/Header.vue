<!-- src/components/Layout/Header.vue -->
<template>
  <header class="app-header">
    <div class="header-content">
      <slot name="logo"></slot>
      <nav class="header-nav">
        <slot name="navigation"></slot>
      </nav>
      <div class="header-actions">
        <BaseButton v-if="showLogin" @click="handleLogin">
          登录
        </BaseButton>
        <slot name="actions"></slot>
      </div>
    </div>
  </header>
</template>

<script>
import { defineComponent } from 'vue'
import BaseButton from '../Button.vue'

export default defineComponent({
  name: 'AppHeader',
  components: {
    BaseButton
  },
  props: {
    showLogin: {
      type: Boolean,
      default: true
    }
  },
  emits: ['login'],
  methods: {
    handleLogin() {
      this.$emit('login')
    }
  }
})
</script>

<style scoped>
.app-header {
  background-color: #fff;
  border-bottom: 1px solid #e8e8e8;
  padding: 0 24px;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 64px;
}

.header-nav {
  flex: 1;
  margin: 0 24px;
}

.header-actions {
  display: flex;
  gap: 8px;
}
</style>