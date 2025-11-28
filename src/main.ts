// src/main.js
import { createApp } from 'vue'
import App from './App.vue'
import Button from './components/Button.vue'
import Input from './components/Input.vue'

// 导入全局样式
import './styles/components.css'

// 创建 Vue 应用
const app = createApp(App)

// 注册全局组件（可选）
app.component('BaseButton', Button)
app.component('BaseInput', Input)

app.mount('#app')