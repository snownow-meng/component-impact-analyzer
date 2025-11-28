<!-- src/components/Input.vue -->
<template>
  <div class="input-wrapper">
    <label v-if="label" :for="id" class="input-label">{{ label }}</label>
    <input
      :id="id"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      class="input-field"
      @input="handleInput"
      @blur="handleBlur"
    />
    <BaseButton v-if="showClear && modelValue" @click="handleClear" class="clear-btn">
      清除
    </BaseButton>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import BaseButton from './Button.vue'

export default defineComponent({
  name: 'BaseInput',
  components: {
    BaseButton
  },
  props: {
    modelValue: {
      type: [String, Number],
      default: ''
    },
    type: {
      type: String,
      default: 'text'
    },
    label: String,
    placeholder: String,
    disabled: Boolean,
    showClear: Boolean
  },
  emits: ['update:modelValue', 'blur', 'clear'],
  data() {
    return {
      id: `input_${Math.random().toString(36).substr(2, 9)}`
    }
  },
  methods: {
    handleInput(event) {
      this.$emit('update:modelValue', event.target.value)
    },
    handleBlur(event) {
      this.$emit('blur', event)
    },
    handleClear() {
      this.$emit('update:modelValue', '')
      this.$emit('clear')
    }
  }
})
</script>

<style scoped>
.input-wrapper {
  position: relative;
  margin-bottom: 16px;
}

.input-label {
  display: block;
  margin-bottom: 4px;
  font-weight: bold;
}

.input-field {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
}
</style>