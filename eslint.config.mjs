import nextConfig from "eslint-config-next";

const eslintConfig = [
  ...nextConfig,
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "build/**",
      "android/**",
      "app/build/**",
      "app/src/**",
      "public/**",
      "*.config.*",
    ],
  },
];

export default eslintConfig;
