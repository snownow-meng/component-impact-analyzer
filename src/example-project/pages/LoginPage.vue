<!-- src/pages/LoginPage.vue -->
<template>
  <AppContainer :show-header="false" :show-footer="false">
    <div class="login-page">
      <div class="login-form">
        <h2>用户登录</h2>
        <BaseForm
          :fields="loginFields"
          submit-text="登录"
          @submit="handleLogin"
        />
        <div class="login-actions">
          <BaseButton type="secondary" @click="handleRegister">
            注册新账户
          </BaseButton>
        </div>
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
  name: 'LoginPage',
  components: {
    AppContainer,
    BaseForm,
    BaseButton
  },
  data() {
    return {
      loginFields: [
        {
          name: 'username',
          type: 'input',
          label: '用户名',
          placeholder: '请输入用户名',
          required: true
        },
        {
          name: 'password',
          type: 'input',
          label: '密码',
          placeholder: '请输入密码',
          required: true
        }
      ]
    }
  },
  methods: {
    handleLogin(formData) {
      console.log('登录:', formData)
    },
    handleRegister() {
      console.log('跳转到注册页面')
    }
  }
})
</script>

<style scoped>
.login-page {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background-color: #f0f2f5;
}

.login-form {
  background: white;
  padding: 40px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  width: 400px;
}

.login-actions {
  margin-top: 16px;
  text-align: center;
}
</style>