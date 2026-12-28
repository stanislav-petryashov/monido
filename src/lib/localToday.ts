/**
 * Today by the calendar of the person's device, as the UTC midnight the domain's dates are: after midnight in Moscow it is
 * already the new day, while `new Date()` read in UTC still gives yesterday.
 */
export const localToday = (now = new Date()): Date => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
