import net from "node:net";
import { serviceEnvNames } from "./service-env";

// Tests never inherit real service credentials from the shell.
for (const name of serviceEnvNames()) delete process.env[name];

// Any TCP connection beyond this machine fails, whichever library opens it.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const connect = net.Socket.prototype.connect;

function targetHost(args: unknown[]): string {
  // Node passes its own normalised arguments as a nested array.
  const [first, second] = (Array.isArray(args[0]) ? args[0] : args) as unknown[];
  if (typeof first === "object" && first !== null) {
    const options = first as { host?: string; path?: string };
    return options.path ? "localhost" : (options.host ?? "localhost");
  }
  return typeof second === "string" ? second : "localhost";
}

net.Socket.prototype.connect = function (this: net.Socket, ...args: unknown[]) {
  const host = targetHost(args);
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(`Tests may not connect to ${host}`);
  }
  return Reflect.apply(connect, this, args);
} as typeof connect;
