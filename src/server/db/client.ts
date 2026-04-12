export interface DatabaseClientConfig {
  filename: string;
}

export function createDatabaseClient(config: DatabaseClientConfig) {
  return {
    kind: "sqlite",
    filename: config.filename,
  } as const;
}
