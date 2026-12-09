import { SendRawEmailCommand } from "@aws-sdk/client-ses";

import { logger } from "../utils/logger.js";
import { sesClient } from "../utils/sesClient.js";

const HEADERS_TO_REMOVE = [
  "Return-Path",
  "Sender",
  "Message-ID",
  "DKIM-Signature",
  "X-SES-DKIM-SIGNATURE",
  "X-Google-DKIM-Signature",
  "Authentication-Results",
  "Received-SPF",
  "X-Google-Smtp-Source",
  "X-Received",
];

const removeHeader = (headers: string, name: string): string =>
  headers.replace(
    new RegExp(`^${name}:[ \\t]*.*(?:\\r?\\n[ \\t]+.*)*\\r?\\n?`, "gim"),
    "",
  );

// Matches a header and its folded continuation lines.
const headerRegex = (name: string): RegExp =>
  new RegExp(`^${name}:[ \\t]*(.*(?:\\r?\\n[ \\t]+.*)*)`, "im");

const rewriteFrom = (
  originalFrom: string,
  originalRecipient: string,
  overrideForwardFrom?: string,
): string => {
  const from = originalFrom.replace(/[\r\n]+/g, " ").trim();
  const start = from.lastIndexOf("<");
  const end = from.indexOf(">", start);
  const hasBrackets = start !== -1 && end !== -1;
  const name = hasBrackets ? from.slice(0, start).trim() : "";
  const address = hasBrackets ? from.slice(start + 1, end).trim() : from;

  if (overrideForwardFrom) {
    return name
      ? `${name} <${overrideForwardFrom}>`
      : `<${overrideForwardFrom}>`;
  }
  const quoted = address.replace(/["\\]/g, "\\$&");
  return name
    ? `${name} "at ${quoted}" <${originalRecipient}>`
    : `"${quoted}" <${originalRecipient}>`;
};

export const forwardEmail = async ({
  rawEmail,
  recipients,
  originalRecipient,
  overrideForwardFrom,
  forwardConfigurationSetName,
}: {
  rawEmail: string;
  recipients: string[];
  originalRecipient: string;
  overrideForwardFrom?: string;
  forwardConfigurationSetName?: string;
}): Promise<void> => {
  const separatorIndex = rawEmail.search(/\r?\n\r?\n/);
  if (separatorIndex === -1)
    throw new Error("Invalid email: no header/body separator found");

  let headers = rawEmail.slice(0, separatorIndex);
  const body = rawEmail.slice(separatorIndex);

  const originalFrom = (headerRegex("From").exec(headers)?.[1] ?? "")
    .replace(/\r?\n[ \t]+/g, " ")
    .trim();

  headers = HEADERS_TO_REMOVE.reduce(removeHeader, headers);

  const sender = overrideForwardFrom ?? originalRecipient;

  const newFrom = rewriteFrom(
    originalFrom,
    originalRecipient,
    overrideForwardFrom,
  );
  headers = headers.replace(headerRegex("From"), () => `From: ${newFrom}`);
  headers = headers.replace(
    headerRegex("To"),
    () => `To: ${recipients.join(", ")}`,
  );

  if (originalFrom && !/^Reply-To:/im.test(headers)) {
    headers += `\r\nReply-To: ${originalFrom}`;
  }

  if (!/^Auto-Submitted:/im.test(headers)) {
    headers += `\r\nAuto-Submitted: auto-generated`;
  }

  logger.debug(`[forward] Sending to [${recipients.join(", ")}] via ${sender}`);
  await sesClient.send(
    new SendRawEmailCommand({
      Destinations: recipients,
      RawMessage: { Data: Buffer.from(headers + body) },
      Source: sender,
      ...(forwardConfigurationSetName && {
        ConfigurationSetName: forwardConfigurationSetName,
      }),
    }),
  );
  logger.debug(`[forward] Sent to [${recipients.join(", ")}]`);
};
