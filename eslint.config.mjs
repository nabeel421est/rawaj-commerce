import { FlatCompat } from "@eslint/eslintrc";
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
export default [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // Product images come from arbitrary supplier CDNs; next/image would need every host whitelisted.
      "@next/next/no-img-element": "off",
      // Fonts are loaded in the App Router root layouts, which apply to all pages.
      "@next/next/no-page-custom-font": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  { ignores: [".next/**", "node_modules/**"] },
];
