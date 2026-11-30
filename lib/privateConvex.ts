"use client";

import { useQuery as baseQuery, useMutation as baseMutation, useAction as baseAction } from "convex/react";
import { getFunctionName } from "convex/server";
import { useMemo } from "react";
import { useAuthEmail } from "./useAuth";
import { PRIVATE_FUNCTIONS } from "./privateFunctions";

function credentials(reference: Parameters<typeof getFunctionName>[0], args: any, token: string) {
  return PRIVATE_FUNCTIONS.has(getFunctionName(reference)) ? { ...args, token } : args;
}

export const useQuery: typeof baseQuery = ((reference: any, args: any) => {
  const { token, ready } = useAuthEmail();
  const privateQuery = PRIVATE_FUNCTIONS.has(getFunctionName(reference));
  return baseQuery(reference, args === "skip" || (privateQuery && (!ready || !token)) ? "skip" : credentials(reference, args, token));
}) as typeof baseQuery;

export const useMutation: typeof baseMutation = ((reference: any) => {
  const { token } = useAuthEmail();
  const mutation = baseMutation(reference);
  return useMemo(() => {
    function wrap(call: typeof mutation): any {
      return Object.assign((args: any) => call(credentials(reference, args, token)), {
        withOptimisticUpdate: (update: Parameters<typeof mutation.withOptimisticUpdate>[0]) => wrap(call.withOptimisticUpdate(update)),
      });
    }
    return wrap(mutation);
  }, [mutation, reference, token]);
}) as typeof baseMutation;

export const useAction: typeof baseAction = ((reference: any) => {
  const { token } = useAuthEmail();
  const action = baseAction(reference);
  return useMemo(() => (args: any) => action(credentials(reference, args, token)), [action, reference, token]);
}) as typeof baseAction;
