/** How much one wallet sync request may carry; shared by the browser that builds it and the route that checks it. */

/** Hint charges per sync request; a device sends more in the next one. */
export const MAX_HINT_INTENTS = 100;
/** Board challenges per sync request. */
export const MAX_CHALLENGE_INTENTS = 20;
/** Pending keys a device may ask about at once. */
export const MAX_PENDING_KEYS = 500;
