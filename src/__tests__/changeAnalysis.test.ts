import { analyzePatch } from '../patchAnalyzer';

describe('analyzePatch', () => {
  test('detects added and removed lines and types', () => {
    const patch = `diff --git a/Button.vue b/Button.vue
index 123..456 100644
--- a/Button.vue
+++ b/Button.vue
@@ -10,6 +10,9 @@
-<template>
-  <button class="btn old">Old</button>
-</template>
+<template>
+  <button class="btn new">New</button>
+  <MyComponent />
+</template>
@@ -20,3 +23,4 @@
-import something from 'lib'
+import something from 'lib'
+import added from 'x'
+/* comment added */
`;
    const ca = analyzePatch(patch, 'start', '/path/Button.vue', 'Button.vue');
    expect(ca.addedLines).toBeGreaterThanOrEqual(4);
    expect(ca.removedLines).toBeGreaterThanOrEqual(3);
    // class usage and component tags should be detected
    expect(ca.classUsageAdded).toBeGreaterThanOrEqual(1);
    expect(ca.componentTagsAdded).toBeGreaterThanOrEqual(1);
    // imports
    expect(ca.importsAdded).toBeGreaterThanOrEqual(1);
  });

  test('classifies style vs types correctly', () => {
    const patch = `@@ -1,3 +1,3 @@
-  color: blue;
+  color: red;
-  interface Foo { x: number }
+  interface Foo { x: string }
`;
    const ca = analyzePatch(patch);
    // style lines should be counted as style
    expect(ca.addedByType['style'] || 0).toBeGreaterThanOrEqual(1);
    // types should be counted in types
    expect(ca.addedByType['types'] || 0).toBeGreaterThanOrEqual(1);
  });

  test('handles multiple hunks and blank lines', () => {
    const patch = `@@ -1,2 +1,2 @@\n-foo\n+bar\n@@ -10,3 +10,4 @@\n-\n+\n+newLine\n`;
    const ca = analyzePatch(patch);
    expect(ca.hunks.length).toBe(2);
    expect(ca.totalChangedLines).toBeGreaterThanOrEqual(3);
  });

  test('detects functions added/removed', () => {
    const patch = `@@ -1,3 +1,4 @@\n-function old() { return 1 }\n+function old() { return 2 }\n+const fn = () => {}\n`;
    const ca = analyzePatch(patch);
    expect(ca.functionsAdded).toBeGreaterThanOrEqual(1);
    expect(ca.functionsRemoved).toBeGreaterThanOrEqual(1);
  });

  test('props detection for Vue patterns', () => {
    const patch = `@@ -1,2 +1,3 @@\n+props: { title: String },\n+defineProps({ foo: String })\n`;
    const ca = analyzePatch(patch);
    expect(ca.propsAdded).toBeGreaterThanOrEqual(1);
  });
});
