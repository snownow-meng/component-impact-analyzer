<!-- src/pages/HomePage.vue -->
<template>
  <AppContainer title="首页">
    <div class="home-page">
      <h2>欢迎来到首页</h2>
      <BaseForm
        :fields="formFields"
        submit-text="搜索"
        @submit="handleSearch"
      />
      <div class="actions">
        <BaseButton type="primary" @click="handlePrimaryAction">
          主要操作
        </BaseButton>
        <BaseButton type="secondary" @click="handleSecondaryAction">
          次要操作
        </BaseButton>
      </div>
    </div>
  </AppContainer>
</template>

<script>
import { defineComponent } from 'vue'
import AppContainer from '../components/Layout/Container.vue'
import BaseForm from '../components/Form/Form.vue'
import BaseButton from '../components/Button.vue'

export default defineComponent({
  name: 'HomePage',
  components: {
    AppContainer,
    BaseForm,
    BaseButton
  },
  data() {
    return {
      formFields: [
        {
          name: 'keyword',
          type: 'input',
          label: '搜索关键词',
          placeholder: '请输入关键词...'
        }
      ]
    }
  },
  methods: {
    handleSearch(formData) {
      console.log('搜索:', formData)
    },
    handlePrimaryAction() {
      console.log('主要操作')
    },
    handleSecondaryAction() {
      console.log('次要操作')
    }
  }
})
</script>

<style scoped>
.home-page {
  max-width: 800px;
  margin: 0 auto;
}

.actions {
  margin-top: 24px;
  display: flex;
  gap: 12px;
}
</style>