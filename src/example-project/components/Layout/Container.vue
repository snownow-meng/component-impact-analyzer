<!-- src/components/Layout/Container.vue -->
<template>
  <div class="app-container">
    <AppHeader v-if="showHeader" :show-login="showLogin" @login="handleHeaderLogin">
      <template #logo>
        <h1>{{ title }}</h1>
      </template>
    </AppHeader>
    <main class="app-main">
      <slot></slot>
    </main>
    <AppFooter v-if="showFooter" />
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import AppHeader from './Header.vue'
import AppFooter from './Footer.vue'

export default defineComponent({
  name: 'AppContainer',
  components: {
    AppHeader,
    AppFooter
  },
  props: {
    title: {
      type: String,
      default: '我的应用'
    },
    showHeader: {
      type: Boolean,
      default: true
    },
    showFooter: {
      type: Boolean,
      default: true
    },
    showLogin: {
      type: Boolean,
      default: true
    }
  },
  emits: ['headerLogin'],
  methods: {
    handleHeaderLogin() {
      this.$emit('headerLogin')
    }
  }
})
</script>

<style scoped>
.app-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-main {
  flex: 1;
  padding: 24px;
}
</style>