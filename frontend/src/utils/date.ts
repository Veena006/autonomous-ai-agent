/** SQLite CURRENT_TIMESTAMP is UTC without a zone marker. Parse it as UTC. */
export function parseSqliteTimestamp(value: string): Date {
  return new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
}

export const formatTimestamp = (value: string) =>
  parseSqliteTimestamp(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
