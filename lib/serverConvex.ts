import "server-only";
import { ConvexHttpClient as BaseClient } from "convex/browser";
import { getFunctionName } from "convex/server";
import { PRIVATE_FUNCTIONS } from "./privateFunctions";

/** Supply server credentials only to functions that declare them. Never sent to the browser. */
export class ConvexHttpClient extends BaseClient {
  constructor(url: string) {
    super(url);
    return new Proxy(this, {
      get(target, key) {
        const value: any = Reflect.get(target, key, target);
        if (["query", "mutation", "action"].includes(String(key))) {
          return (reference: Parameters<typeof getFunctionName>[0], args: Record<string, unknown> = {}) =>
            value.call(target, reference, PRIVATE_FUNCTIONS.has(getFunctionName(reference))
              ? { ...args, secret: process.env.NOTIFY_SECRET ?? "" } : args);
        }
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  }
}
