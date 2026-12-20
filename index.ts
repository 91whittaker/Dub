import { Container, getContainer } from "@cloudflare/containers";

// One named container instance serves every request, because Dub keeps
// job state in memory and must not be spread across instances.
export class DubContainer extends Container {
  defaultPort = 8000;
  sleepAfter = "15m";
  envVars = { DUB_TRUST_PROXY: "1" };
}

export default {
  async fetch(request: Request, env: { DUB: DurableObjectNamespace<DubContainer> }): Promise<Response> {
    return getContainer(env.DUB).fetch(request);
  },
};
