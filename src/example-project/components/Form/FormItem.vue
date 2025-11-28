<!-- src/components/Form/FormItem.vue -->
<template>
  <div class="form-item">
    <BaseInput
      v-if="type === 'input'"
      :model-value="value"
      :label="label"
      :placeholder="placeholder"
      :disabled="disabled"
      @update:model-value="handleChange"
    />
    <BaseButton
      v-else-if="type === 'button'"
      :type="buttonType"
      :disabled="disabled"
      @click="handleClick"
    >
      {{ label }}
    </BaseButton>
    <div v-if="error" class="error-message">{{ error }}</div>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import BaseInput from '../Input.vue'
import BaseButton from '../Button.vue'

export default defineComponent({
  name: 'FormItem',
  components: {
    BaseInput,
    BaseButton
  },
  props: {
    type: {
      type: String,
      required: true,
      validator: (value) => ['input', 'button'].includes(value)
    },
    value: [String, Number],
    label: String,
    placeholder: String,
    disabled: Boolean,
    error: String,
    buttonType: {
      type: String,
      default: 'primary'
    }
  },
  emits: ['change', 'click'],
  methods: {
    handleChange(value) {
      this.$emit('change', value)
    },
    handleClick(event) {
      this.$emit('click', event)
    }
  }
})
</script>

<style scoped>
.form-item {
  margin-bottom: 20px;
}

.error-message {
  color: #ff4d4f;
  font-size: 12px;
  margin-top: 4px;
}
</style>