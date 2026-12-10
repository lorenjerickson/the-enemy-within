/** A fixed UUIDv7 for test fixtures: u(1), u(2)… (identities are UUIDv7 since G1, check 6 S7). */
export const u = (n: number): any => `01938a4e-7c1f-7a3b-9d2e-${n.toString(16).padStart(12, "0")}`;
