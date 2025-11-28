// src/utils/helpers.js
/**
 * 通用工具函数
 */

/**
 * 防抖函数
 * @param {Function} func 
 * @param {number} delay 
 * @returns {Function}
 */
export function debounce(func, delay) {
  let timeoutId
  return function (...args) {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => func.apply(this, args), delay)
  }
}

/**
 * 生成唯一ID
 * @param {string} prefix 
 * @returns {string}
 */
export function generateId(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * 格式化日期
 * @param {Date} date 
 * @returns {string}
 */
export function formatDate(date) {
  return date.toISOString().split('T')[0]
}