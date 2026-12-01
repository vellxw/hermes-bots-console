// The public Hermes groups.log API returns cursor (last event delivered),
// latest_seq (newest stored event) and has_more. Never advance to latest_seq
// until those events have actually been read; that silently skips history.
const isSequence = (value) => Number.isSafeInteger(value) && value >= 0;

export async function readNativeGroupLog(requestPage, {
  since = 0, limit = 200, maxPages = 5,
} = {}) {
  if (typeof requestPage !== "function" || !isSequence(since) ||
      !Number.isSafeInteger(limit) || limit < 1 || limit > 500 ||
      !Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 100) {
    throw new Error("Invalid group sync parameters.");
  }
  const events = [];
  let cursor = since;
  for (let index = 0; index < maxPages; index++) {
    const page = await requestPage({since_seq: cursor, limit});
    if (!page || !Array.isArray(page.events) ||
        !isSequence(page.cursor) || !isSequence(page.latest_seq) ||
        typeof page.has_more !== "boolean" ||
        page.cursor < cursor || page.cursor > page.latest_seq ||
        page.has_more !== (page.cursor < page.latest_seq)) {
      throw new Error("Invalid group pagination response.");
    }
    let previous = cursor;
    for (const event of page.events) {
      if (!event || !isSequence(event.seq) || event.seq <= previous ||
          event.seq > page.cursor || !event.event_id) {
        throw new Error("The group log contains out-of-order events.");
      }
      previous = event.seq;
    }
    if (page.events.length ? previous !== page.cursor : page.cursor !== cursor) {
      throw new Error("The group cursor does not match the events received.");
    }
    if (page.has_more && page.cursor === cursor) {
      throw new Error("The group log cursor stopped advancing. Sync stopped to avoid a loop.");
    }
    events.push(...page.events);
    cursor = page.cursor;
    if (!page.has_more) return {events, cursor, has_more:false};
  }
  // The next normal polling tick continues at the actual last-received cursor.
  return {events, cursor, has_more:true};
}
