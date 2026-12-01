// Strict, testable contracts for immutable native Hermes hosted-room membership.
function normalize(members) {
  if (!Array.isArray(members)) throw new Error("Invalid member list.");
  return [...new Set(members.map(item => {
    const raw = typeof item === "string" ? item : item?.member_id ?? item?.profile;
    const name = String(raw ?? "").trim().toLowerCase();
    if (!name) throw new Error("The room contains a member without a valid identity.");
    return name;
  }))].sort();
}

export function isMembershipChanged(previous, desired) {
  return JSON.stringify(normalize(previous)) !== JSON.stringify(normalize(desired));
}

// groups.list returns next_offset, while groups.log uses has_more.
export async function findNativeRoom(roomId, listPage, { limit = 250, maxPages = 40 } = {}) {
  if (!roomId || typeof listPage !== "function") throw new Error("Invalid group query.");
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) throw new Error("Invalid room limit.");
  if (!Number.isSafeInteger(maxPages) || maxPages < 1) throw new Error("Invalid page limit.");
  let offset = 0;
  const seen = new Set();
  for (let page = 0; page < maxPages; page++) {
    const result = await listPage({ limit, offset });
    if (!Array.isArray(result?.rooms)) throw new Error("Hermes returned an invalid room list.");
    const found = result.rooms.find(room => room?.room_id === roomId);
    if (found) return found;
    if (result.next_offset === null) return null;
    const next = result.next_offset;
    if (!Number.isSafeInteger(next) || next <= offset || seen.has(next)) {
      throw new Error("Could not verify native room pagination.");
    }
    seen.add(next);
    offset = next;
  }
  throw new Error("The room list is too large to verify safely.");
}

export function assertNativeMembershipEditable(previous, desired, existingRoom) {
  if (!isMembershipChanged(previous, desired)) return true;
  if (existingRoom) {
    throw new Error("Hermes has already fixed this room's membership. Create a new group to change members. Your settings were preserved.");
  }
  return true;
}

export function assertNativeRoomMembers(configuredMembers, nativeRoom) {
  if (!nativeRoom?.room_id || !Array.isArray(nativeRoom.members) ||
      isMembershipChanged(configuredMembers, nativeRoom.members)) {
    throw new Error("The native room members differ from the configuration. Create a new group before sending messages.");
  }
  return true;
}
