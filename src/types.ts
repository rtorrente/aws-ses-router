import type { SESMail } from "aws-lambda";

export interface EmailHandlerContext {
  /** The SES recipient address (lowercased) that matched this handler entry */
  recipient: string;
  /** The SES message ID */
  messageId: string;
  /** The raw SES mail metadata from the event record */
  mail: SESMail;
}

export type EmailHandlerFn = (
  rawEmail: string,
  context: EmailHandlerContext,
) => Promise<void>;

export type HandlerValue = string[] | EmailHandlerFn | null;

export interface HandlerEntry {
  match: string | RegExp;
  handler: HandlerValue;
}

export interface SesHandlerConfig {
  emailBucket: string;
  emailKeyPrefix?: string;
  overrideForwardFrom?: string;
  forwardConfigurationSetName?: string;
  deleteOnSuccess?: boolean;
  handlers: HandlerEntry[];
}
