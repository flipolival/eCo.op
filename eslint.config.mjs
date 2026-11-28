import nextConfig from "eslint-config-next";

const eslintConfig = [
  ...nextConfig,
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "build/**",
      "android/**",
      "e2e/**",
      "playwright-report/**",
      "test-results/**",
      "app/build/**",
      "app/src/**",
      "public/**",
      "*.config.*",
    ],
  },
];

export default eslintConfig;
