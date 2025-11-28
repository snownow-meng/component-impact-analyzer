<!-- src/pages/ProfilePage.vue -->
<template>
  <AppContainer title="个人资料">
    <div class="profile-page">
      <BaseForm
        :fields="profileFields"
        :initial-data="userData"
        submit-text="保存修改"
        @submit="handleSave"
      />
      <div class="danger-zone">
        <h3>危险操作</h3>
        <BaseButton type="danger" @click="handleDeleteAccount">
          删除账户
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
  name: 'ProfilePage',
  components: {
    AppContainer,
    BaseForm,
    BaseButton
  },
  data() {
    return {
      userData: {
        name: '张三',
        email: 'zhangsan@example.com',
        phone: '13800138000'
      },
      profileFields: [
        {
          name: 'name',
          type: 'input',
          label: '姓名',
          required: true
        },
        {
          name: 'email',
          type: 'input',
          label: '邮箱',
          required: true
        },
        {
          name: 'phone',
          type: 'input',
          label: '手机号'
        }
      ]
    }
  },
  methods: {
    handleSave(formData) {
      console.log('保存资料:', formData)
    },
    handleDeleteAccount() {
      if (confirm('确定要删除账户吗？此操作不可恢复。')) {
        console.log('删除账户')
      }
    }
  }
})
</script>

<style scoped>
.profile-page {
  max-width: 600px;
  margin: 0 auto;
}

.danger-zone {
  margin-top: 40px;
  padding: 20px;
  border: 1px solid #ffccc7;
  border-radius: 6px;
  background-color: #fff2f0;
}
</style>