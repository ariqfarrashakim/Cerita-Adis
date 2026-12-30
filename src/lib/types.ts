export const SUPER_USER_EMAIL = "ariqfarrashakim@gmail.com";

export type UserRole = "super_user" | "member" | "blocked";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  createdAt?: TimestampLike;
  lastLoginAt?: TimestampLike;
}

export const DEFAULT_CHILD_FULL_NAME = "Aghnia Adisty Farrasya";
export const DEFAULT_CHILD_NICKNAME = "Adis";
export const DEFAULT_CHILD_BIRTH_DATE = "2025-05-16";
export const DEFAULT_CHILD_PHOTO = "/assets/aistudio/WhatsApp_Image_2026-12-14_at_10.43.32_AM_0f16ecbf.jpeg";
export const DEFAULT_CHILD_LOGO = "/assets/aistudio/f8440f80-6935-476d-8c61-710a2e4935ed_48d22601.webp";

export interface ChildSettings {
  childName: string;
  birthDate: string; // YYYY-MM-DD
}

export type PhotoSource = "none" | "storage" | "inline" | "link";

export interface TimestampLike {
  seconds?: number;
  nanoseconds?: number;
}

export interface CapsuleItem {
  id: string;
  ownerUid: string;
  childName: string;
  birthDate: string;
  memberUids: string[];
  memberEmails: string[];
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface StoryItem {
  id: string;
  capsuleId?: string;
  date: string;
  title: string;
  story: string;
  tag: string;
  placeName?: string;
  city?: string;
  address?: string;
  placeId?: string;
  lat?: number | null;
  lng?: number | null;
  photoUrl?: string;
  photoUrls?: string[];
  photoUrlRaw?: string;
  photoPath?: string;
  photoSource?: PhotoSource;
  photoCompressedKb?: string;
  videoUrl?: string;
  videoPath?: string;
  videoSource?: PhotoSource;
  videoDurationSec?: number | null;
  videoCompressedKb?: string;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
  updatedByName?: string;
}

export interface TimelineEntry {
  key: string;
  source: "story" | "place";
  id: string;
  capsuleId?: string;
  date: string;
  title: string;
  body: string;
  placeName?: string;
  city?: string;
  address?: string;
  placeId?: string;
  lat?: number | null;
  lng?: number | null;
  photoUrl?: string;
  photoUrls: string[];
  videoUrl?: string;
  videoSource?: PhotoSource;
  videoDurationSec?: number | null;
  createdByName?: string;
  createdAt?: TimestampLike;
  rawStory?: StoryItem;
  rawPlace?: PlaceItem;
}

export interface PlaceItem {
  id: string;
  capsuleId?: string;
  name: string;
  city: string;
  address?: string;
  placeId?: string;
  lat?: number | null;
  lng?: number | null;
  date: string;
  category: string;
  note?: string;
  photoUrl?: string;
  photoUrlRaw?: string;
  photoPath?: string;
  photoSource?: PhotoSource;
  photoCompressedKb?: string;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
  updatedByName?: string;
}

export interface GrowthItem {
  id: string;
  capsuleId?: string;
  date: string;
  heightCm: number | null;
  weightKg: number | null;
  note?: string;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
  updatedByName?: string;
}

export interface CommentItem {
  id: string;
  capsuleId?: string;
  entrySource: "story" | "place";
  entryId: string;
  text: string;
  createdByUid: string;
  createdByName: string;
  createdByPhoto: string;
  createdAt?: TimestampLike;
}

export interface CompressedPhotoResult {
  blob: Blob;
  previewUrl: string;
  mimeType: string;
  ext: string;
  originalSize: number;
  compressedSize: number;
  originalDims: string;
  compressedDims: string;
}

export interface CompressedVideoResult {
  blob: Blob;
  previewUrl: string;
  mimeType: string;
  ext: string;
  originalSize: number;
  compressedSize: number;
  durationSec: number;
  originalDims: string;
  compressedDims: string;
}

export type ActiveTab = "timeline" | "map" | "growth" | "settings";
export type SyncStatus = "online" | "syncing" | "error" | "offline";

export const STORY_TAGS = ["Milestone", "Lucu", "Liburan", "Kesehatan"] as const;

export const PLACE_CATEGORIES = [
  "Taman/Outdoor",
  "Mall/Playground",
  "Rumah Keluarga",
  "Luar Kota",
  "Klinik/RS",
  "Kuliner",
] as const;

export const LIMITS = {
  childNameMax: 60,
  titleMax: 160,
  storyMax: 5000,
  placeNameMax: 160,
  cityMax: 100,
  addressMax: 300,
  placeIdMax: 200,
  noteMax: 2000,
  growthNoteMax: 500,
  commentMax: 1000,
  authorNameMax: 120,
  urlMax: 2048,
  maxMembers: 10,
  maxPhotosPerStory: 6,
  maxVideoDurationSec: 30,
  maxInlineVideoChars: 700000,
} as const;
