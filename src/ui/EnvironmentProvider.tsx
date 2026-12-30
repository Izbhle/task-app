import { createContext, useContext, useState, type ReactNode } from "react";
import { type Environment } from "../environment";
import { createStore } from "../data/store";

const Context = createContext<{
  environment: Environment;
  store: ReturnType<typeof createStore>;
} | null>(null);

export function EnvironmentProvider({
  environment,
  children,
}: {
  environment: Environment;
  children: ReactNode;
}) {
  const [store] = useState(() => createStore(Date.now, environment.dbName));
  return (
    <Context.Provider value={{ environment, store }}>
      {children}
    </Context.Provider>
  );
}

export function useEnvironment() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing environment");
  return value;
}
