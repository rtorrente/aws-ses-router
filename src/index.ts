export { createSesLambdaHandler } from "./factory.js";
export { forwardEmail } from "./service/forwardService.js";
export { logger } from "./utils/logger.js";

export type {
  EmailHandlerContext,
  EmailHandlerFn,
  HandlerEntry,
  HandlerValue,
  SesHandlerConfig,
} from "./types.js";
