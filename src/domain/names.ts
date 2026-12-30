/** The longest name of a record (an account, a loan, a property, a goal, a category, a source, a member): every name field caps at it, and the server refuses a longer new or changed name. A longer name stored earlier stays valid. */
export const NAME_MAX = 60

/** The owner of what the family holds jointly: stored in the `member` column like a person, never split between people */
export const SHARED_MEMBER = 'Shared'
/** Who can own a record: the members and, in a family of two or more, the family jointly */
export const ownerOptions = (members: string[]): string[] =>
  members.length > 1 && !members.includes(SHARED_MEMBER) ? [...members, SHARED_MEMBER] : members
