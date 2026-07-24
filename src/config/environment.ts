const nodeEnvironment = process.env.NODE_ENV ?? "development";

export const environment = Object.freeze({
  nodeEnvironment,
  isDevelopment: nodeEnvironment === "development",
  isProduction: nodeEnvironment === "production",
  isTest: nodeEnvironment === "test",
});
