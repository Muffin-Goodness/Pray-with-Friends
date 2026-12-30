export type Visibility = "public" | "church" | "group" | "private";

export type Scripture = {
  ref: string;
  text: string;
};

export type User = {
  id: string;
  handle: string;
  name: string;
  bio: string;
  location: string;
  joinedAt: string;
  verified: boolean;
  hue: number;
  extraFollowers: number;
  extraFollowing: number;
  /** Lifetime count of prayers this person has marked "I prayed". */
  prayersPrayed: number;
  photoUrl?: string;
  showPhotoOnPublic?: boolean;
  showFullNameOnPublic?: boolean;
  /** Current daily-prayer streak. A reset clears only this, not bestStreak. */
  currentStreak?: number;
  bestStreak?: number;
  yearRibbons?: { year: number; tier: "blue" | "bronze" | "silver" | "gold" | "purple"; detail: string }[];
  /** When true, new follows must be approved. Missing means public. */
  privateAccount?: boolean;
  /** Who may comment on this person's public prayers. Missing means mutual follows only. */
  commentPolicy?: "everyone" | "mutual";
  /** Kept in data, omitted from feeds, lists, search, and profiles. */
  hidden?: boolean;
};

export type PrayerUpdate = {
  id: string;
  text: string;
  createdAt: string;
  /** Checking this marks the whole prayer answered. At most one update is checked. */
  marksAnswered?: boolean;
};

export type PrayerRevision = {
  text: string;
  at: string;
};

export type Prayer = {
  id: string;
  authorId: string;
  text: string;
  scripture?: Scripture;
  tags: string[];
  createdAt: string;
  replyToId?: string;
  /** Which group's comment thread this reply belongs to. */
  replyGroupId?: string;
  liftOfId?: string;
  communityId?: string;
  /** Every group this prayer belongs to. Falls back to communityId when absent. */
  groupIds?: string[];
  visibility: Visibility;
  /** Also posted to the public feed when the audience is a church or group. */
  alsoPublic?: boolean;
  prayedCount: number;
  /** How many times each user has prayed this request. */
  prayedBy?: Record<string, number>;
  /** When each user last prayed, for the 5-minute cooldown. */
  prayedAt?: Record<string, string>;
  /** Every recorded pray time for a user, oldest first. */
  prayedLog?: Record<string, string[]>;
  starCount: number;
  liftCount: number;
  replyCount: number;
  answered?: boolean;
  /** Celebrations on an answered prayer. */
  heartCount?: number;
  /** The request as first posted, when the prominent text is an answered update. */
  originalText?: string;
  originalCreatedAt?: string;
  /** Poster updates, oldest first. */
  updates?: PrayerUpdate[];
  /** Original text first, then each saved edit. */
  editHistory?: PrayerRevision[];
  /** When the prayer text was last saved from Edit prayer. */
  editedAt?: string;
  /** Urgent pin expires at this time. */
  urgentUntil?: string;
  boostCount?: number;
  /** When the prayer was marked answered. Used for the one-year thanks reminder. */
  answeredAt?: string;
};

export type Community = {
  id: string;
  name: string;
  slug: string;
  description: string;
  hue: number;
  extraMembers: number;
  kind?: "church" | "family" | "mens" | "womens" | "life" | "household" | "other";
};

export type Boost = {
  prayerId: string;
  userId: string;
  createdAt: string;
};

export type SeenAt = {
  home: string;
  groups: Record<string, string>;
  /** When the notifications inbox was last opened. */
  notifications?: string;
};

export type Follow = {
  followerId: string;
  followeeId: string;
};

export type FollowRequest = {
  id: string;
  fromId: string;
  toId: string;
  createdAt: string;
};

export type NotificationType =
  | "prayed"
  | "reply"
  | "follow"
  | "mention"
  | "follow_request"
  | "urgent"
  | "boost"
  | "update"
  | "answered"
  | "anniversary"
  | "digest";

export type Notification = {
  id: string;
  type: NotificationType;
  actorId: string;
  /** Whose inbox this belongs to. Missing means the signed-in user. */
  recipientId?: string;
  prayerId?: string;
  /** Group this note belongs to, for the weekly digest. */
  groupId?: string;
  /** Short line when the note is not a standard "actor did X" sentence. */
  body?: string;
  createdAt: string;
  read: boolean;
};

export type PrayerList = {
  id: string;
  name: string;
  description: string;
  memberIds: string[];
};

/** One hour of a group prayer chain. An empty userId is an open slot. */
export type PrayerChainSlot = {
  hour: number;
  userId: string | null;
};

export type PrayerChain = {
  id: string;
  prayerId: string;
  groupId: string;
  /** YYYY-MM-DD, or "today" so the demo chain always covers the current day. */
  date: string;
  slots: PrayerChainSlot[];
};
