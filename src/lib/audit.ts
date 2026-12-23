/**
 * The audit log: who changed what in the admin, one line per change.
 *
 * It is written with console.info on purpose. The production build strips console.log
 * (see `removeConsole` in next.config.js) and keeps console.info.
 */
export interface AuditEntry {
  userId: string;
  userEmail: string;
  action: string;
  resourceType: "BlogPost" | "Newsletter" | "Project";
  resourceId: string;
  details: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
}

/** Writes one line, "AUDIT {...}". Never throws: logging must not break the request. */
export function audit(entry: AuditEntry): void {
  const timestamp = new Date().toISOString();
  try {
    console.info("AUDIT " + JSON.stringify({ ...entry, timestamp }));
  } catch {
    try {
      // Something in the details cannot be written as JSON: keep the rest of the record.
      console.info(
        "AUDIT " +
          JSON.stringify({
            ...entry,
            details: "could not be written",
            timestamp,
          }),
      );
    } catch (error) {
      console.error("Could not write the audit log:", error);
    }
  }
}
