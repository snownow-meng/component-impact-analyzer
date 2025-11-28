// src/utils/validators.js
/**
 * 表单验证工具函数
 */

/**
 * 验证邮箱格式
 * @param {string} email 
 * @returns {boolean}
 */
export function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

/**
 * 验证手机号格式
 * @param {string} phone 
 * @returns {boolean}
 */
export function validatePhone(phone) {
  const phoneRegex = /^1[3-9]\d{9}$/
  return phoneRegex.test(phone)
}

/**
 * 验证密码强度
 * @param {string} password 
 * @returns {object}
 */
export function validatePassword(password) {
  const validations = {
    hasMinLength: password.length >= 8,
    hasUpperCase: /[A-Z]/.test(password),
    hasLowerCase: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecialChar: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
  }
  
  const score = Object.values(validations).filter(Boolean).length
  const isStrong = score >= 4
  
  return {
    ...validations,
    score,
    isStrong
  }
}