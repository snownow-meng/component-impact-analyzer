<!-- src/components/Form/Form.vue -->
<template>
  <form class="base-form" @submit.prevent="handleSubmit">
    <slot></slot>
    <FormItem
      v-for="field in fields"
      :key="field.name"
      :type="field.type"
      :label="field.label"
      :placeholder="field.placeholder"
      :disabled="field.disabled"
      :value="formData[field.name]"
      :error="errors[field.name]"
      @change="(value) => handleFieldChange(field.name, value)"
    />
    <div class="form-actions">
      <BaseButton type="primary" native-type="submit" :disabled="submitting">
        {{ submitText }}
      </BaseButton>
      <BaseButton type="secondary" @click="handleReset">
        重置
      </BaseButton>
    </div>
  </form>
</template>

<script>
import { defineComponent } from 'vue'
import FormItem from './FormItem.vue'
import BaseButton from '../Button.vue'

export default defineComponent({
  name: 'BaseForm',
  components: {
    FormItem,
    BaseButton
  },
  props: {
    fields: {
      type: Array,
      required: true
    },
    submitText: {
      type: String,
      default: '提交'
    },
    initialData: {
      type: Object,
      default: () => ({})
    }
  },
  emits: ['submit', 'reset'],
  data() {
    return {
      formData: { ...this.initialData },
      errors: {},
      submitting: false
    }
  },
  methods: {
    handleFieldChange(fieldName, value) {
      this.formData[fieldName] = value
      // 清除该字段的错误
      if (this.errors[fieldName]) {
        this.errors[fieldName] = ''
      }
    },
    async handleSubmit() {
      this.submitting = true
      try {
        // 验证逻辑可以在这里实现
        const isValid = await this.validateForm()
        if (isValid) {
          this.$emit('submit', this.formData)
        }
      } finally {
        this.submitting = false
      }
    },
    handleReset() {
      this.formData = { ...this.initialData }
      this.errors = {}
      this.$emit('reset')
    },
    async validateForm() {
      // 简单的验证逻辑
      const errors = {}
      this.fields.forEach(field => {
        if (field.required && !this.formData[field.name]) {
          errors[field.name] = `${field.label}是必填项`
        }
      })
      this.errors = errors
      return Object.keys(errors).length === 0
    }
  }
})
</script>

<style scoped>
.base-form {
  max-width: 500px;
  margin: 0 auto;
}

.form-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}
</style>