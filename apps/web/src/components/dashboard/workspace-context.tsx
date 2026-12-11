"use client";

import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

const WorkspaceContext =
  createContext<string | null>(null);

export function WorkspaceProvider({
  ownerId,
  children,
}: {
  ownerId: string;
  children: ReactNode;
}) {
  return (
    <WorkspaceContext.Provider value={ownerId}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaceOwner() {
  const ownerId = useContext(WorkspaceContext);

  if (!ownerId) {
    throw new Error("Workspace sem usuario.");
  }

  return ownerId;
}