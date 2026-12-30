import { createRouter } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { installChunkReloadGuard } from "@/lib/chunk-reload";
import { routeTree } from "./routeTree.gen";
import { NotFound } from "@/components/not-found";

installChunkReloadGuard();

export function getRouter() {
  return createRouter({
    routeTree,
    defaultErrorComponent: AppErrorComponent,
    defaultNotFoundComponent: NotFound,
  });
}
