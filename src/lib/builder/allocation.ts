/**
 * Brokerage seat slot allocation — pure logic, no database access.
 *
 * Glenn's model (Jan 1, 2027): any multi-slot pack (Trio 3, Five 5,
 * Team 10, Brokerage 25) can be split across the brokerage's agents in
 * any split that sums to no more than the pack size — e.g. a Five Pack
 * split 1 / 1 / 3. Unallocated slots stay the owner's to assign (or use
 * themselves). A Single (1 slot) has nothing to split.
 *
 * Rules enforced here and used by the seats API, the dashboard and the
 * submission route:
 * - an allocation is a whole number of slots, 0 or more;
 * - the sum of seat allocations never exceeds the pack size;
 * - an allocation never drops below the tours that seat already has
 *   live (their used count);
 * - a pack change that would shrink the pack below the allocated sum
 *   is BLOCKED (the safe option — reallocate first, then change packs);
 * - a seat can submit only while its own used count is below its
 *   allocation — enforced server-side at submission time.
 */

export interface SeatAllocationRow {
  seatId: number;
  /** Slots assigned to this seat (0 until the owner allocates). */
  allocated: number;
  /** Live (active) tours this seat currently holds against its slots. */
  used: number;
}

export function allocationTotals(
  packSlots: number,
  rows: SeatAllocationRow[],
): { allocatedTotal: number; unallocated: number } {
  const allocatedTotal = rows.reduce((sum, r) => sum + Math.max(0, r.allocated), 0);
  return {
    allocatedTotal,
    unallocated: Math.max(0, packSlots - allocatedTotal),
  };
}

export function validateAllocationChange(input: {
  packSlots: number;
  seats: SeatAllocationRow[];
  seatId: number;
  next: number;
}): { ok: true } | { ok: false; error: string } {
  const { packSlots, seats, seatId, next } = input;
  if (!Number.isInteger(next) || next < 0) {
    return { ok: false, error: "Allocations are whole numbers of slots, 0 or more." };
  }
  const seat = seats.find((s) => s.seatId === seatId);
  if (!seat) {
    return { ok: false, error: "That agent isn't one of your seats." };
  }
  if (next < seat.used) {
    return {
      ok: false,
      error: `That agent already has ${seat.used} tour${seat.used === 1 ? "" : "s"} using slots — their allocation can't go below that.`,
    };
  }
  const others = seats
    .filter((s) => s.seatId !== seatId)
    .reduce((sum, s) => sum + Math.max(0, s.allocated), 0);
  if (others + next > packSlots) {
    return {
      ok: false,
      error: `That adds up to ${others + next} slots, more than the pack's ${packSlots}. Lower another agent's allocation first.`,
    };
  }
  return { ok: true };
}

/**
 * Pack changes: shrinking a pack below the sum already allocated to
 * agents is blocked outright. The owner reallocates first, then the
 * pack change can go through. Returns an error string, or null when
 * the change is safe.
 */
export function packShrinkError(input: {
  newPackSlots: number;
  allocatedTotal: number;
}): string | null {
  if (input.newPackSlots < input.allocatedTotal) {
    return (
      `This pack has ${input.newPackSlots} slots, but ${input.allocatedTotal} are already allocated to agents. ` +
      "Reallocate the team's slots first, then change the pack."
    );
  }
  return null;
}

/**
 * Server-side submission gate for a seat: returns a plain-English
 * error when the seat is at (or over) its allocation, else null.
 */
export function seatSubmitError(input: { allocated: number; used: number }): string | null {
  const allocated = Math.max(0, input.allocated);
  if (input.used < allocated) return null;
  if (allocated === 0) {
    return "Your brokerage hasn't allocated you any tour slots yet — ask your brokerage owner to assign you slots from the team's pack.";
  }
  return `You've used all ${allocated} of your allocated slot${allocated === 1 ? "" : "s"}. Ask your brokerage owner for more, or mark one of your tours sold.`;
}

/**
 * The "X of Y slots" reading for a dashboard header. A seat reads
 * against its own allocation; everyone else reads against the pack
 * (family-wide usage, the long-standing slotUsage semantics).
 */
export function slotReading(input: {
  isSeat: boolean;
  familyUsed: number;
  packSlots: number;
  seatUsed: number;
  seatAllocated: number;
}): { used: number; total: number } {
  if (input.isSeat) {
    return { used: input.seatUsed, total: Math.max(0, input.seatAllocated) };
  }
  return { used: input.familyUsed, total: input.packSlots };
}
