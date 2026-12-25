import type { TestProject } from "vitest/node";
import { startReplicaSet } from "../../scripts/local-database";

declare module "vitest" {
  interface ProvidedContext {
    mongoAddress: string;
  }
}

/** One throwaway MongoDB for the integration run. Nothing is kept on disk. */
export default async function setup(project: TestProject) {
  const server = await startReplicaSet(false);
  project.provide("mongoAddress", server.getUri());
  return async () => {
    await server.stop();
  };
}
