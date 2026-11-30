import nextConfig from "eslint-config-next";
import tseslint from "typescript-eslint";

const eslintConfig = [
  ...nextConfig,
  {
    files: ["**/*.ts", "**/*.tsx"],
    plugins: { "@typescript-eslint": tseslint.plugin },
    // Avisa (sem bloquear) de novos usos de `any`, para a contagem não voltar a crescer.
    rules: { "@typescript-eslint/no-explicit-any": "warn" },
  },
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
      "teste-limpo/**",
      "*.config.*",
    ],
  },
];

export default eslintConfig;
