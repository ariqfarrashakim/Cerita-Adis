import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import {
  User,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from "firebase/storage";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Film,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Shield,
  Slash,
  Sparkles,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { CommentsSection } from "./components/CommentsSection";
import { EntryModal, EntrySavePayload } from "./components/EntryModal";
import { GrowthModal, GrowthSavePayload } from "./components/GrowthModal";
import { GrowthView } from "./components/GrowthView";
import { MobileInstagramFeed } from "./components/MobileInstagramFeed";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { PlacesMapView } from "./components/PlacesMapView";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { StoryShareModal } from "./components/StoryShareModal";
import { CollageMode, TimelineCollageModal } from "./components/TimelineCollageModal";
import { isNativeApp, openInAppBrowser, registerNativeBackHandler } from "./lib/nativeBridge";
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  storage,
} from "./lib/firebaseClient";
import {
  ActiveTab,
  CapsuleItem,
  ChildSettings,
  CommentItem,
  DEFAULT_CHILD_BIRTH_DATE,
  DEFAULT_CHILD_FULL_NAME,
  DEFAULT_CHILD_LOGO,
  DEFAULT_CHILD_NICKNAME,
  DEFAULT_CHILD_PHOTO,
  GrowthItem,
  LIMITS,
  PlaceItem,
  SUPER_USER_EMAIL,
  StoryItem,
  SyncStatus,
  TimelineEntry,
  UserProfile,
  UserRole,
} from "./lib/types";
import {
  blobToDataUrl,
  calculateAgeLabel,
  calculateDetailedAge,
  convertDriveUrl,
  formatDateIndo,
  formatDuration,
  formatTimestamp,
  friendlyAuthError,
  friendlyStorageError,
  safeImageSrc,
  safeUrl,
  safeVideoSrc,
  todayISO,
} from "./lib/utils";

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "") as string;
const LIVE_WEB_APP_URL = (
  import.meta.env.VITE_APP_URL ||
  "https://ais-pre-3aqo5bbvswgxbokwhrk5nu-125647240787.asia-southeast1.run.app"
) as string;

interface ToastItem {
  id: number;
  message: string;
  tone: "info" | "error";
}

interface ConfirmState {
  title: string;
  message: string;
  confirmText: string;
  onConfirm: () => Promise<void>;
}

interface LightboxState {
  items: string[];
  index: number;
  title: string;
  subtitle: string;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [guestPasswordInput, setGuestPasswordInput] = useState("");
  const [showGuestPassword, setShowGuestPassword] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [emailPasswordInput, setEmailPasswordInput] = useState("");
  const [showEmailPassword, setShowEmailPassword] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailResetBusy, setEmailResetBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const guestSigningInRef = useRef(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [capsulesLoading, setCapsulesLoading] = useState(false);
  const [capsules, setCapsules] = useState<CapsuleItem[]>([]);
  const [activeCapsuleId, setActiveCapsuleId] = useState<string | null>(null);

  const [setupChildName, setSetupChildName] = useState(DEFAULT_CHILD_NICKNAME);
  const [setupBirthDate, setSetupBirthDate] = useState(DEFAULT_CHILD_BIRTH_DATE);
  const [setupBusy, setSetupBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("timeline");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("offline");
  const [syncMessage, setSyncMessage] = useState("Offline");
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const [stories, setStories] = useState<StoryItem[]>([]);
  const [places, setPlaces] = useState<PlaceItem[]>([]);
  const [growthRecords, setGrowthRecords] = useState<GrowthItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  const [draftChildName, setDraftChildName] = useState(DEFAULT_CHILD_NICKNAME);
  const [draftBirthDate, setDraftBirthDate] = useState(DEFAULT_CHILD_BIRTH_DATE);
  const migratedBirthDateRef = useRef<Set<string>>(new Set());
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [guestEnabledDraft, setGuestEnabledDraft] = useState(false);
  const [guestPasscodeDraft, setGuestPasscodeDraft] = useState("");
  const [showOwnerGuestPass, setShowOwnerGuestPass] = useState(false);
  const [guestConfigSaving, setGuestConfigSaving] = useState(false);
  const [guestConfigSaved, setGuestConfigSaved] = useState(false);

  const [timelineSearch, setTimelineSearch] = useState("");
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});
  const [mapCityFilter, setMapCityFilter] = useState("Semua");
  const [mapSearch, setMapSearch] = useState("");
  const [focusedEntryKey, setFocusedEntryKey] = useState<string | null>(null);
  const mapTopRef = useRef<HTMLDivElement | null>(null);

  const [entryModal, setEntryModal] = useState<{
    type: "story" | "place";
    item: StoryItem | PlaceItem | null;
    defaultShowLocation?: boolean;
  } | null>(null);
  const [growthModal, setGrowthModal] = useState<{
    open: boolean;
    item: GrowthItem | null;
  } | null>(null);
  const [shareEntry, setShareEntry] = useState<TimelineEntry | null>(null);
  const [collageModal, setCollageModal] = useState<{
    mode: CollageMode;
    monthKey?: string;
  } | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const isGuest = Boolean(user?.isAnonymous);

  const isSuperUser = Boolean(
    !isGuest && user?.email && user.email.toLowerCase() === SUPER_USER_EMAIL.toLowerCase()
  );

  const activeCapsule = useMemo(
    () => capsules.find((c) => c.id === activeCapsuleId) || capsules[0] || null,
    [activeCapsuleId, capsules]
  );

  const childSettings: ChildSettings = useMemo(
    () => ({
      childName: activeCapsule?.childName || DEFAULT_CHILD_NICKNAME,
      birthDate: activeCapsule?.birthDate || DEFAULT_CHILD_BIRTH_DATE,
    }),
    [activeCapsule]
  );

  const isAdis = childSettings.childName.trim().toLowerCase() === DEFAULT_CHILD_NICKNAME.toLowerCase();

  const canManageCapsule = Boolean(
    !isGuest && (isSuperUser || (activeCapsule && user && activeCapsule.ownerUid === user.uid))
  );

  const canEditCapsule = Boolean(
    !isGuest &&
      (isSuperUser ||
        (activeCapsule &&
          user &&
          (activeCapsule.ownerUid === user.uid ||
            activeCapsule.memberUids.includes(user.uid) ||
            (user.email &&
              activeCapsule.memberEmails.includes(user.email.trim().toLowerCase())))))
  );

  const pushToast = useCallback((message: string, tone: "info" | "error" = "info") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const markOnline = useCallback((msg = "Tersinkron") => {
    setSyncStatus("online");
    setSyncMessage(msg);
    setLastSyncedAt(new Date());
  }, []);

  // Maps quota listener
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener("gmp-quota-exceeded", onQuota);
    return () => window.removeEventListener("gmp-quota-exceeded", onQuota);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setUserProfile(null);
        setCapsules([]);
        setActiveCapsuleId(null);
        setStories([]);
        setPlaces([]);
        setGrowthRecords([]);
        setComments([]);
        setOpenComments({});
        setAllUsers([]);
        setSyncStatus("offline");
        setSyncMessage("Offline");
      }
    });
    return unsub;
  }, []);

  // Upsert user directory profile on login
  const syncUserProfile = useCallback(async (fbUser: User): Promise<UserProfile | null> => {
    if (!fbUser.email) return null;
    const emailLower = fbUser.email.trim().toLowerCase();
    const superFlag = emailLower === SUPER_USER_EMAIL.toLowerCase();
    const uRef = doc(db, "users", fbUser.uid);
    const displayName = (fbUser.displayName || emailLower.split("@")[0] || "User").slice(
      0,
      LIMITS.authorNameMax
    );
    const photoURL = safeUrl(fbUser.photoURL || "");

    try {
      const snap = await getDoc(uRef);
      if (!snap.exists()) {
        const role: UserRole = superFlag ? "super_user" : "member";
        await setDoc(uRef, {
          uid: fbUser.uid,
          email: emailLower,
          displayName,
          photoURL,
          role,
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        });
        return { uid: fbUser.uid, email: emailLower, displayName, photoURL, role };
      } else {
        const existing = snap.data() as UserProfile;
        await updateDoc(uRef, {
          displayName,
          photoURL,
          lastLoginAt: serverTimestamp(),
        });
        return { ...existing, displayName, photoURL };
      }
    } catch (err) {
      console.error("Failed syncing user profile:", err);
      return null;
    }
  }, []);

  // Load user's accessible private capsules (super user sees all)
  const loadCapsulesForUser = useCallback(
    async (fbUser: User) => {
      if (fbUser.isAnonymous) {
        if (guestSigningInRef.current) return;
        setCapsulesLoading(true);
        setSyncStatus("syncing");
        setSyncMessage("Memuat...");
        try {
          const dirSnap = await getDoc(doc(db, "guestDirectory", "default"));
          if (!dirSnap.exists() || dirSnap.data()?.enabled !== true) {
            setAuthError("Akses tamu sedang ditutup oleh pemilik diary.");
            await signOut(auth);
            return;
          }
          const dir = dirSnap.data() as {
            capsuleId: string;
            childName?: string;
            birthDate?: string;
          };
          // Probe read access to verify guest session passcode is still valid
          await getDocs(query(collection(db, "capsules", dir.capsuleId, "stories"), limit(1)));
          const guestCap: CapsuleItem = {
            id: dir.capsuleId,
            ownerUid: "",
            childName: dir.childName || DEFAULT_CHILD_NICKNAME,
            birthDate: dir.birthDate || DEFAULT_CHILD_BIRTH_DATE,
            memberUids: [],
            memberEmails: [],
          };
          setUserProfile(null);
          setCapsules([guestCap]);
          setActiveCapsuleId(dir.capsuleId);
          setActiveTab((prev) => (prev === "settings" ? "timeline" : prev));
          markOnline("Mode tamu");
        } catch {
          setAuthError("Sesi tamu telah berakhir. Silakan masukkan password terbaru.");
          await signOut(auth);
        } finally {
          setCapsulesLoading(false);
        }
        return;
      }

      const emailLower = (fbUser.email || "").trim().toLowerCase();
      const superFlag = emailLower === SUPER_USER_EMAIL.toLowerCase();
      setCapsulesLoading(true);
      setSyncStatus("syncing");
      setSyncMessage("Memuat...");
      try {
        const profile = await syncUserProfile(fbUser);
        setUserProfile(profile);
        if (profile?.role === "blocked" && !superFlag) {
          setCapsules([]);
          setActiveCapsuleId(null);
          setSyncStatus("error");
          setSyncMessage("Akses ditutup");
          return;
        }

        const allSnap = await getDocs(query(collection(db, "capsules"), limit(15)));
        const list: CapsuleItem[] = [];
        for (const d of allSnap.docs) {
          const data = { id: d.id, ...(d.data() as Omit<CapsuleItem, "id">) };
          list.push(data);
          // Auto-attach UID for invited editors when they log in
          if (
            emailLower &&
            data.memberEmails.includes(emailLower) &&
            !data.memberUids.includes(fbUser.uid) &&
            data.memberUids.length < LIMITS.maxMembers
          ) {
            try {
              await updateDoc(doc(db, "capsules", d.id), {
                memberUids: arrayUnion(fbUser.uid),
                updatedAt: serverTimestamp(),
              });
              data.memberUids = [...data.memberUids, fbUser.uid];
            } catch (err) {
              console.error("Failed auto-joining capsule:", err);
            }
          }
        }

        // Auto-create Adis's shared journal if Super User opens an empty database
        if (list.length === 0 && superFlag && emailLower) {
          const docRef = await addDoc(collection(db, "capsules"), {
            ownerUid: fbUser.uid,
            childName: DEFAULT_CHILD_NICKNAME,
            birthDate: DEFAULT_CHILD_BIRTH_DATE,
            memberUids: [fbUser.uid],
            memberEmails: [emailLower],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          list.push({
            id: docRef.id,
            ownerUid: fbUser.uid,
            childName: DEFAULT_CHILD_NICKNAME,
            birthDate: DEFAULT_CHILD_BIRTH_DATE,
            memberUids: [fbUser.uid],
            memberEmails: [emailLower],
          });
        }

        // Sort capsules so canonical Adis capsule comes first (earliest created, super user email preferred)
        list.sort((a, b) => {
          const aHasSuper = a.memberEmails.includes(SUPER_USER_EMAIL.toLowerCase()) ? 0 : 1;
          const bHasSuper = b.memberEmails.includes(SUPER_USER_EMAIL.toLowerCase()) ? 0 : 1;
          if (aHasSuper !== bHasSuper) return aHasSuper - bHasSuper;
          return (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0);
        });

        // Clean up completely empty duplicate capsules when Super User opens the app
        let finalCapsules = list;
        if (superFlag && list.length > 1) {
          const kept: CapsuleItem[] = [list[0]];
          for (let i = 1; i < list.length; i++) {
            const dup = list[i];
            try {
              const [sSnap, pSnap, gSnap] = await Promise.all([
                getDocs(query(collection(db, "capsules", dup.id, "stories"), limit(1))),
                getDocs(query(collection(db, "capsules", dup.id, "places"), limit(1))),
                getDocs(query(collection(db, "capsules", dup.id, "growth"), limit(1))),
              ]);
              if (sSnap.empty && pSnap.empty && gSnap.empty) {
                await deleteDoc(doc(db, "capsules", dup.id));
              } else {
                kept.push(dup);
              }
            } catch {
              kept.push(dup);
            }
          }
          finalCapsules = kept;
        }

        setCapsules(finalCapsules);
        setActiveCapsuleId(finalCapsules[0]?.id || null);
        markOnline();
      } catch (err) {
        setSyncStatus("error");
        setSyncMessage("Gagal memuat");
        handleFirestoreError(err, OperationType.LIST, "capsules");
      } finally {
        setCapsulesLoading(false);
      }
    },
    [markOnline, syncUserProfile]
  );

  useEffect(() => {
    if (!authReady || !user) return;
    if (user.isAnonymous && guestSigningInRef.current) return;
    if (!user.isAnonymous && !user.emailVerified) return;
    void loadCapsulesForUser(user).catch(() => {
      pushToast("Gagal memuat data.", "error");
    });
  }, [authReady, user, loadCapsulesForUser, pushToast]);

  // Load owner-only guest access configuration
  useEffect(() => {
    if (!authReady || !user || !activeCapsuleId || !canManageCapsule) {
      setGuestConfigSaved(false);
      return;
    }
    let cancelled = false;
    void getDoc(doc(db, "capsules", activeCapsuleId, "private", "guestConfig"))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as { enabled?: boolean; passcode?: string };
          setGuestEnabledDraft(Boolean(data.enabled));
          setGuestPasscodeDraft(typeof data.passcode === "string" ? data.passcode : "");
          setGuestConfigSaved(Boolean(data.enabled));
        } else {
          setGuestEnabledDraft(false);
          setGuestPasscodeDraft("");
          setGuestConfigSaved(false);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [activeCapsuleId, authReady, canManageCapsule, user]);

  // Super user live user directory listener
  useEffect(() => {
    if (!authReady || !user || !isSuperUser) {
      setAllUsers([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, "users"), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as UserProfile)
          .sort((a, b) => (b.lastLoginAt?.seconds || 0) - (a.lastLoginAt?.seconds || 0));
        setAllUsers(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, "users");
        } catch {
          // logged
        }
      }
    );
    return unsub;
  }, [authReady, isSuperUser, user]);

  useEffect(() => {
    if (!activeCapsule) return;
    setDraftChildName(activeCapsule.childName);
    setDraftBirthDate(activeCapsule.birthDate);
    // One-time update from old placeholder date (2025-12-01) to Adis's real birth date (2025-05-16)
    if (
      canManageCapsule &&
      activeCapsule.childName.trim().toLowerCase() === DEFAULT_CHILD_NICKNAME.toLowerCase() &&
      activeCapsule.birthDate === "2025-12-01" &&
      !migratedBirthDateRef.current.has(activeCapsule.id)
    ) {
      migratedBirthDateRef.current.add(activeCapsule.id);
      void updateDoc(doc(db, "capsules", activeCapsule.id), {
        birthDate: DEFAULT_CHILD_BIRTH_DATE,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        console.error("Failed updating Adis birth date:", err);
      });
    }
  }, [activeCapsule, canManageCapsule]);

  const capsuleIdsKey = useMemo(
    () => capsules.map((c) => c.id).sort().join("|"),
    [capsules]
  );

  // Real-time merged listeners across active (and any non-empty duplicate) Adis capsules
  useEffect(() => {
    if (!authReady || !user || !activeCapsuleId) return;

    const targetIds = capsuleIdsKey ? capsuleIdsKey.split("|") : [activeCapsuleId];
    setLoadingData(true);
    setSyncStatus("syncing");
    setSyncMessage("Sinkron...");

    const sortByDateDesc = <T extends { date?: string; createdAt?: { seconds?: number } }>(
      list: T[]
    ) =>
      [...list].sort((a, b) => {
        const cmp = String(b.date || "").localeCompare(String(a.date || ""));
        if (cmp !== 0) return cmp;
        return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      });

    const storiesByCap = new Map<string, StoryItem[]>();
    const placesByCap = new Map<string, PlaceItem[]>();
    const growthByCap = new Map<string, GrowthItem[]>();
    const commentsByCap = new Map<string, CommentItem[]>();
    const unsubs: Array<() => void> = [];

    if (!user.isAnonymous) {
      unsubs.push(
        onSnapshot(
          doc(db, "capsules", activeCapsuleId),
          (snap) => {
            if (!snap.exists()) return;
            const updated = { id: snap.id, ...(snap.data() as Omit<CapsuleItem, "id">) };
            setCapsules((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            markOnline();
          },
          (err) => {
            setSyncStatus("error");
            setSyncMessage("Error");
            try {
              handleFirestoreError(err, OperationType.GET, `capsules/${activeCapsuleId}`);
            } catch {
              // logged
            }
          }
        )
      );
    }

    targetIds.forEach((cid) => {
      const capPath = `capsules/${cid}`;

      unsubs.push(
        onSnapshot(
          query(collection(db, "capsules", cid, "stories"), orderBy("date", "desc"), limit(100)),
          (snap) => {
            storiesByCap.set(
              cid,
              snap.docs.map((d) => ({
                id: d.id,
                capsuleId: cid,
                ...(d.data() as Omit<StoryItem, "id">),
              }))
            );
            const merged = [...storiesByCap.values()].flat();
            setStories(sortByDateDesc(merged));
            setLoadingData(false);
            markOnline();
          },
          (err) => {
            setLoadingData(false);
            const code = (err as { code?: string })?.code || "";
            if (user.isAnonymous && code === "permission-denied") {
              setAuthError("Akses tamu telah diperbarui oleh pemilik. Silakan masuk kembali.");
              void signOut(auth);
              return;
            }
            setSyncStatus("error");
            setSyncMessage("Error");
            try {
              handleFirestoreError(err, OperationType.LIST, `${capPath}/stories`);
            } catch {
              // logged
            }
          }
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, "capsules", cid, "places"), orderBy("date", "desc"), limit(100)),
          (snap) => {
            placesByCap.set(
              cid,
              snap.docs.map((d) => ({
                id: d.id,
                capsuleId: cid,
                ...(d.data() as Omit<PlaceItem, "id">),
              }))
            );
            const merged = [...placesByCap.values()].flat();
            setPlaces(sortByDateDesc(merged));
            markOnline();
          },
          (err) => {
            setSyncStatus("error");
            setSyncMessage("Error");
            try {
              handleFirestoreError(err, OperationType.LIST, `${capPath}/places`);
            } catch {
              // logged
            }
          }
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, "capsules", cid, "growth"), orderBy("date", "desc"), limit(200)),
          (snap) => {
            growthByCap.set(
              cid,
              snap.docs.map((d) => ({
                id: d.id,
                capsuleId: cid,
                ...(d.data() as Omit<GrowthItem, "id">),
              }))
            );
            const merged = [...growthByCap.values()].flat();
            setGrowthRecords(sortByDateDesc(merged));
            markOnline();
          },
          (err) => {
            setSyncStatus("error");
            setSyncMessage("Error");
            try {
              handleFirestoreError(err, OperationType.LIST, `${capPath}/growth`);
            } catch {
              // logged
            }
          }
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, "capsules", cid, "comments"), orderBy("createdAt", "asc"), limit(300)),
          (snap) => {
            commentsByCap.set(
              cid,
              snap.docs.map((d) => ({
                id: d.id,
                capsuleId: cid,
                ...(d.data() as Omit<CommentItem, "id">),
              }))
            );
            const merged = [...commentsByCap.values()]
              .flat()
              .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
            setComments(merged);
            markOnline();
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, `${capPath}/comments`);
            } catch {
              // logged
            }
          }
        )
      );
    });

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [activeCapsuleId, authReady, capsuleIdsKey, markOnline, user]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightbox) setLightbox(null);
        else if (shareEntry) setShareEntry(null);
        else if (confirmState) setConfirmState(null);
        else if (growthModal) setGrowthModal(null);
        else if (entryModal) setEntryModal(null);
      } else if (lightbox && lightbox.items.length > 1) {
        if (e.key === "ArrowRight") {
          setLightbox((prev) =>
            prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
          );
        } else if (e.key === "ArrowLeft") {
          setLightbox((prev) =>
            prev
              ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length }
              : null
          );
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmState, entryModal, growthModal, lightbox, shareEntry]);

  // Android hardware back button handling (closes modals/tabs before exiting app)
  useEffect(() => {
    return registerNativeBackHandler(() => {
      if (lightbox) {
        setLightbox(null);
        return true;
      }
      if (collageModal) {
        setCollageModal(null);
        return true;
      }
      if (shareEntry) {
        setShareEntry(null);
        return true;
      }
      if (confirmState) {
        setConfirmState(null);
        return true;
      }
      if (entryModal) {
        setEntryModal(null);
        return true;
      }
      if (growthModal?.open) {
        setGrowthModal(null);
        return true;
      }
      if (activeTab !== "timeline") {
        setActiveTab("timeline");
        return true;
      }
      return false;
    });
  }, [activeTab, collageModal, confirmState, entryModal, growthModal, lightbox, shareEntry]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError("");
    setEmailNotice("");
    try {
      if (isNativeApp()) {
        await openInAppBrowser(LIVE_WEB_APP_URL);
        pushToast("Membuka Cerita Adis di Chrome agar login Google tidak diblokir.");
        return;
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(friendlyAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = emailInput.trim().toLowerCase();
    if (!cleanedEmail || !emailPasswordInput) {
      setAuthError("Isi email dan password terlebih dahulu.");
      return;
    }
    setEmailBusy(true);
    setAuthError("");
    setEmailNotice("");
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanedEmail, emailPasswordInput);
      setEmailPasswordInput("");
      setShowEmailForm(false);
      if (!cred.user.emailVerified) {
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // User can resend manually from the verification screen
        }
      }
    } catch (err) {
      setAuthError(friendlyAuthError(err));
    } finally {
      setEmailBusy(false);
    }
  };

  const handleEmailPasswordReset = async () => {
    const cleanedEmail = emailInput.trim().toLowerCase();
    if (!cleanedEmail) {
      setAuthError("Masukkan email terlebih dahulu untuk mengirim link atur/lupa password.");
      return;
    }
    setEmailResetBusy(true);
    setAuthError("");
    setEmailNotice("");
    try {
      await sendPasswordResetEmail(auth, cleanedEmail);
      setEmailNotice(`Link atur/reset password sudah dikirim ke ${cleanedEmail}. Cek kotak masuk atau spam.`);
    } catch (err) {
      setAuthError(friendlyAuthError(err));
    } finally {
      setEmailResetBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setVerifyBusy(true);
    try {
      await sendEmailVerification(auth.currentUser);
      pushToast(`Link verifikasi dikirim ke ${auth.currentUser.email}.`);
    } catch {
      pushToast("Gagal mengirim ulang. Tunggu sebentar lalu coba lagi.", "error");
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setVerifyBusy(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshed = auth.currentUser;
      if (refreshed.emailVerified) {
        setUser(refreshed);
        await loadCapsulesForUser(refreshed);
        pushToast("Email terverifikasi! Selamat datang.");
      } else {
        pushToast("Email belum terverifikasi. Klik link di inbox dulu ya.", "error");
      }
    } catch {
      pushToast("Gagal memeriksa status verifikasi.", "error");
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleGuestSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = guestPasswordInput.trim();
    if (cleaned.length < 4) {
      setAuthError("Masukkan password tamu minimal 4 karakter.");
      return;
    }
    setGuestBusy(true);
    setAuthError("");
    guestSigningInRef.current = true;
    try {
      const cred = await signInAnonymously(auth);
      const dirSnap = await getDoc(doc(db, "guestDirectory", "default"));
      if (!dirSnap.exists() || dirSnap.data()?.enabled !== true) {
        await signOut(auth);
        setAuthError("Akses tamu belum diaktifkan atau sedang ditutup oleh pemilik diary.");
        return;
      }
      const dir = dirSnap.data() as {
        capsuleId: string;
        childName?: string;
        birthDate?: string;
      };
      try {
        await setDoc(doc(db, "capsules", dir.capsuleId, "guestSessions", cred.user.uid), {
          passcode: cleaned,
          createdAt: serverTimestamp(),
        });
      } catch (writeErr) {
        await signOut(auth);
        const code = (writeErr as { code?: string })?.code || "";
        if (code === "permission-denied") {
          setAuthError("Password tamu salah. Silakan coba lagi.");
        } else {
          setAuthError("Gagal masuk sebagai tamu. Coba beberapa saat lagi.");
        }
        return;
      }

      setGuestPasswordInput("");
      setShowGuestForm(false);
      const guestCap: CapsuleItem = {
        id: dir.capsuleId,
        ownerUid: "",
        childName: dir.childName || DEFAULT_CHILD_NICKNAME,
        birthDate: dir.birthDate || DEFAULT_CHILD_BIRTH_DATE,
        memberUids: [],
        memberEmails: [],
      };
      setUserProfile(null);
      setCapsules([guestCap]);
      setActiveCapsuleId(dir.capsuleId);
      setActiveTab("timeline");
      markOnline("Mode tamu");
      pushToast("Masuk sebagai tamu (hanya baca).");
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/operation-not-allowed" || code === "auth/admin-restricted-operation") {
        setAuthError(
          "Login tamu belum diaktifkan di Firebase Console (Authentication → Sign-in method → aktifkan Anonymous)."
        );
      } else {
        setAuthError("Gagal masuk sebagai tamu. Silakan coba lagi.");
      }
      if (auth.currentUser?.isAnonymous) {
        await signOut(auth);
      }
    } finally {
      guestSigningInRef.current = false;
      setGuestBusy(false);
    }
  };

  const handleCreateFirstCapsule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;
    setSetupBusy(true);
    try {
      const childName = setupChildName.trim().slice(0, LIMITS.childNameMax) || "Adis";
      const emailLower = user.email.trim().toLowerCase();
      const docRef = await addDoc(collection(db, "capsules"), {
        ownerUid: user.uid,
        childName,
        birthDate: setupBirthDate,
        memberUids: [user.uid],
        memberEmails: [emailLower],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created: CapsuleItem = {
        id: docRef.id,
        ownerUid: user.uid,
        childName,
        birthDate: setupBirthDate,
        memberUids: [user.uid],
        memberEmails: [emailLower],
      };
      setCapsules([created]);
      setActiveCapsuleId(docRef.id);
      setActiveTab("timeline");
      pushToast(`Diary ${childName} siap.`);
    } catch (err) {
      pushToast("Gagal membuat jurnal.", "error");
      handleFirestoreError(err, OperationType.CREATE, "capsules");
    } finally {
      setSetupBusy(false);
    }
  };

  const handleManualRefresh = async () => {
    if (!user) return;
    await loadCapsulesForUser(user);
    pushToast("Diperbarui.");
  };

  const handleSaveEntry = async (payload: EntrySavePayload) => {
    if (!user || !activeCapsule) throw new Error("Belum masuk.");

    const existing =
      payload.id && payload.type === "story"
        ? stories.find((s) => s.id === payload.id)
        : payload.id
          ? places.find((p) => p.id === payload.id)
          : undefined;

    let photoUrl = payload.removeExistingPhoto ? "" : existing?.photoUrl || "";
    let photoUrlRaw = payload.removeExistingPhoto ? "" : existing?.photoUrlRaw || "";
    let photoPath = payload.removeExistingPhoto ? "" : existing?.photoPath || "";
    let photoSource = payload.removeExistingPhoto ? "none" : existing?.photoSource || "none";
    let photoCompressedKb = payload.removeExistingPhoto ? "" : existing?.photoCompressedKb || "";
    let oldPathToDelete = payload.removeExistingPhoto ? payload.oldPhotoPath : "";

    let photoUrlsField: string[] | undefined;

    const existingStory = payload.type === "story" ? (existing as StoryItem | undefined) : undefined;
    let videoUrl = payload.removeExistingVideo ? "" : existingStory?.videoUrl || "";
    let videoPath = payload.removeExistingVideo ? "" : existingStory?.videoPath || "";
    let videoSource = payload.removeExistingVideo ? "none" : existingStory?.videoSource || "none";
    let videoDurationSec: number | null = payload.removeExistingVideo
      ? null
      : typeof existingStory?.videoDurationSec === "number"
        ? existingStory.videoDurationSec
        : null;
    let videoCompressedKb = payload.removeExistingVideo
      ? ""
      : existingStory?.videoCompressedKb || "";
    let oldVideoPathToDelete = payload.removeExistingVideo ? payload.oldVideoPath || "" : "";

    if (payload.type === "story") {
      const finalUrls: string[] = [];
      let totalInlineChars = 0;
      let usedStorage = false;
      let usedInline = false;
      let usedLink = false;

      for (const existingUrl of payload.keptPhotoUrls || []) {
        const safe = safeImageSrc(existingUrl);
        if (!safe) continue;
        finalUrls.push(safe);
        if (safe.startsWith("data:")) {
          totalInlineChars += safe.length;
          usedInline = true;
        } else if (safe.includes("firebasestorage")) {
          usedStorage = true;
        } else {
          usedLink = true;
        }
      }

      for (const comp of payload.newUploads || []) {
        if (finalUrls.length >= LIMITS.maxPhotosPerStory) break;
        const path = `capsules/${activeCapsule.id}/stories/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${comp.ext}`;
        try {
          const sRef = storageRef(storage, path);
          await uploadBytes(sRef, comp.blob, { contentType: comp.mimeType });
          const dlUrl = await getDownloadURL(sRef);
          finalUrls.push(dlUrl.slice(0, LIMITS.urlMax));
          usedStorage = true;
        } catch (err) {
          const code = (err as { code?: string })?.code || "";
          const storageUnavailable =
            code === "storage/unauthorized" ||
            code === "storage/unknown" ||
            code === "storage/bucket-not-found" ||
            code === "storage/retry-limit-exceeded" ||
            code === "storage/canceled";
          if (!storageUnavailable) {
            throw new Error(friendlyStorageError(err));
          }
          const dataUrl = await blobToDataUrl(comp.blob);
          if (dataUrl.length > 350000) {
            throw new Error("Ukuran salah satu foto terlalu besar. Coba pilih foto lain.");
          }
          totalInlineChars += dataUrl.length;
          if (totalInlineChars > 860000) {
            throw new Error(
              "Total ukuran foto melebihi batas satu cerita. Kurangi jumlah foto atau gunakan Link Drive."
            );
          }
          finalUrls.push(dataUrl);
          usedInline = true;
        }
      }

      for (const linkUrl of payload.newLinks || []) {
        if (finalUrls.length >= LIMITS.maxPhotosPerStory) break;
        const safe = safeImageSrc(linkUrl);
        if (!safe) continue;
        finalUrls.push(safe.slice(0, LIMITS.urlMax));
        usedLink = true;
      }

      photoUrlsField = finalUrls;
      photoUrl = finalUrls[0] || "";
      photoUrlRaw = photoUrl.startsWith("http") ? photoUrl.slice(0, LIMITS.urlMax) : "";
      photoPath = finalUrls.length === 0 ? "" : existing?.photoPath || "";
      photoSource =
        finalUrls.length === 0
          ? "none"
          : usedStorage
            ? "storage"
            : usedInline
              ? "inline"
              : usedLink
                ? "link"
                : "none";
      photoCompressedKb = existing?.photoCompressedKb || "";
      if (finalUrls.length === 0 && payload.oldPhotoPath) {
        oldPathToDelete = payload.oldPhotoPath;
      }

      // Handle short video (< 30s, auto-compressed)
      if (payload.newVideo) {
        const v = payload.newVideo;
        const vPath = `capsules/${activeCapsule.id}/stories/video-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${v.ext}`;
        try {
          const vRef = storageRef(storage, vPath);
          await uploadBytes(vRef, v.blob, { contentType: v.mimeType });
          const dlUrl = await getDownloadURL(vRef);
          if (payload.oldVideoPath) oldVideoPathToDelete = payload.oldVideoPath;
          videoUrl = dlUrl.slice(0, LIMITS.urlMax);
          videoPath = vPath;
          videoSource = "storage";
          videoDurationSec = Math.min(LIMITS.maxVideoDurationSec, Math.max(0, Number(v.durationSec.toFixed(1))));
          videoCompressedKb = (v.compressedSize / 1024).toFixed(1);
        } catch (err) {
          const code = (err as { code?: string })?.code || "";
          const storageUnavailable =
            code === "storage/unauthorized" ||
            code === "storage/unknown" ||
            code === "storage/bucket-not-found" ||
            code === "storage/retry-limit-exceeded" ||
            code === "storage/canceled";
          if (!storageUnavailable) {
            throw new Error(friendlyStorageError(err));
          }
          const dataUrl = await blobToDataUrl(v.blob);
          if (
            dataUrl.length > LIMITS.maxInlineVideoChars ||
            totalInlineChars + dataUrl.length > 920000
          ) {
            throw new Error(
              "Video terkompresi masih terlalu besar untuk disimpan langsung bersama foto. Coba potong video lebih pendek (sekitar 5–15 detik) atau kurangi jumlah foto."
            );
          }
          if (payload.oldVideoPath) oldVideoPathToDelete = payload.oldVideoPath;
          videoUrl = dataUrl;
          videoPath = "";
          videoSource = "inline";
          videoDurationSec = Math.min(LIMITS.maxVideoDurationSec, Math.max(0, Number(v.durationSec.toFixed(1))));
          videoCompressedKb = (v.compressedSize / 1024).toFixed(1);
        }
      }
    } else if (payload.photoMode === "none" && !payload.id) {
      photoUrl = "";
      photoUrlRaw = "";
      photoPath = "";
      photoSource = "none";
      photoCompressedKb = "";
    } else if (payload.photoMode === "link") {
      const converted = convertDriveUrl(payload.linkRaw);
      if (payload.oldPhotoPath) oldPathToDelete = payload.oldPhotoPath;
      photoUrl = converted.slice(0, LIMITS.urlMax);
      photoUrlRaw = payload.linkRaw.slice(0, LIMITS.urlMax);
      photoPath = "";
      photoSource = "link";
      photoCompressedKb = "";
    } else if (payload.photoMode === "storage" && payload.compressed) {
      const folder = "places";
      const path = `capsules/${activeCapsule.id}/${folder}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${payload.compressed.ext}`;
      try {
        const sRef = storageRef(storage, path);
        await uploadBytes(sRef, payload.compressed.blob, {
          contentType: payload.compressed.mimeType,
        });
        const dlUrl = await getDownloadURL(sRef);
        if (payload.oldPhotoPath) oldPathToDelete = payload.oldPhotoPath;
        photoUrl = dlUrl.slice(0, LIMITS.urlMax);
        photoUrlRaw = dlUrl.slice(0, LIMITS.urlMax);
        photoPath = path;
        photoSource = "storage";
        photoCompressedKb = (payload.compressed.compressedSize / 1024).toFixed(1);
      } catch (err) {
        const code = (err as { code?: string })?.code || "";
        const storageUnavailable =
          code === "storage/unauthorized" ||
          code === "storage/unknown" ||
          code === "storage/bucket-not-found" ||
          code === "storage/retry-limit-exceeded" ||
          code === "storage/canceled";
        if (!storageUnavailable) {
          throw new Error(friendlyStorageError(err));
        }
        const dataUrl = await blobToDataUrl(payload.compressed.blob);
        if (dataUrl.length > 350000) {
          throw new Error("Ukuran foto terlalu besar. Coba pilih foto lain.");
        }
        if (payload.oldPhotoPath) oldPathToDelete = payload.oldPhotoPath;
        photoUrl = dataUrl;
        photoUrlRaw = "";
        photoPath = "";
        photoSource = "inline";
        photoCompressedKb = (payload.compressed.compressedSize / 1024).toFixed(1);
      }
    }

    const colName = payload.type === "story" ? "stories" : "places";
    const targetCapsuleId = existing?.capsuleId || activeCapsule.id;
    const colPath = `capsules/${targetCapsuleId}/${colName}`;
    const displayName = (user.displayName || user.email?.split("@")[0] || "Ayah & Mama").slice(
      0,
      LIMITS.authorNameMax
    );

    const commonFields: Record<string, unknown> = {
      ...payload.fields,
      photoUrl,
      ...(payload.type === "story"
        ? {
            photoUrls: photoUrlsField || [],
            videoUrl,
            videoPath,
            videoSource,
            videoDurationSec,
            videoCompressedKb,
          }
        : {}),
      photoUrlRaw,
      photoPath,
      photoSource,
      photoCompressedKb,
      updatedAt: serverTimestamp(),
      updatedByName: displayName,
    };

    try {
      if (payload.id) {
        await updateDoc(doc(db, "capsules", targetCapsuleId, colName, payload.id), commonFields);
      } else {
        await addDoc(collection(db, "capsules", targetCapsuleId, colName), {
          ...commonFields,
          createdByUid: user.uid,
          createdByName: displayName,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(
        err,
        payload.id ? OperationType.UPDATE : OperationType.CREATE,
        payload.id ? `${colPath}/${payload.id}` : colPath
      );
    }

    if (oldPathToDelete) {
      try {
        await deleteObject(storageRef(storage, oldPathToDelete));
      } catch {
        // ignore missing object
      }
    }

    if (oldVideoPathToDelete) {
      try {
        await deleteObject(storageRef(storage, oldVideoPathToDelete));
      } catch {
        // ignore missing object
      }
    }

    pushToast("Tersimpan.");
  };

  const requestDelete = (colName: "stories" | "places", item: StoryItem | PlaceItem) => {
    if (!activeCapsule) return;
    const targetCapsuleId = item.capsuleId || activeCapsule.id;
    const label = colName === "stories" ? (item as StoryItem).title : (item as PlaceItem).name;
    setConfirmState({
      title: `Hapus "${label}"?`,
      message: "Data akan dihapus permanen.",
      confirmText: "Hapus",
      onConfirm: async () => {
        const path = `capsules/${targetCapsuleId}/${colName}/${item.id}`;
        try {
          await deleteDoc(doc(db, "capsules", targetCapsuleId, colName, item.id));
          if (item.photoPath) {
            try {
              await deleteObject(storageRef(storage, item.photoPath));
            } catch {
              // ignore
            }
          }
          const vPath = colName === "stories" ? (item as StoryItem).videoPath : "";
          if (vPath) {
            try {
              await deleteObject(storageRef(storage, vPath));
            } catch {
              // ignore
            }
          }
          pushToast("Terhapus.");
        } catch (err) {
          pushToast("Gagal menghapus.", "error");
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      },
    });
  };

  const handleSaveGrowth = async (payload: GrowthSavePayload) => {
    if (!user || !activeCapsule) throw new Error("Belum masuk.");
    const targetCapsuleId = payload.capsuleId || activeCapsule.id;
    const colPath = `capsules/${targetCapsuleId}/growth`;
    const displayName = (user.displayName || user.email?.split("@")[0] || "Ayah & Mama").slice(
      0,
      LIMITS.authorNameMax
    );

    const commonFields = {
      date: payload.date,
      heightCm: payload.heightCm,
      weightKg: payload.weightKg,
      note: payload.note,
      updatedAt: serverTimestamp(),
      updatedByName: displayName,
    };

    try {
      if (payload.id) {
        await updateDoc(doc(db, "capsules", targetCapsuleId, "growth", payload.id), commonFields);
      } else {
        await addDoc(collection(db, "capsules", targetCapsuleId, "growth"), {
          ...commonFields,
          createdByUid: user.uid,
          createdByName: displayName,
          createdAt: serverTimestamp(),
        });
      }
      pushToast("Tersimpan.");
    } catch (err) {
      handleFirestoreError(
        err,
        payload.id ? OperationType.UPDATE : OperationType.CREATE,
        payload.id ? `${colPath}/${payload.id}` : colPath
      );
    }
  };

  const requestDeleteGrowth = (item: GrowthItem) => {
    if (!activeCapsule) return;
    const targetCapsuleId = item.capsuleId || activeCapsule.id;
    setConfirmState({
      title: `Hapus catatan ${formatDateIndo(item.date)}?`,
      message: "Data akan dihapus permanen.",
      confirmText: "Hapus",
      onConfirm: async () => {
        const path = `capsules/${targetCapsuleId}/growth/${item.id}`;
        try {
          await deleteDoc(doc(db, "capsules", targetCapsuleId, "growth", item.id));
          pushToast("Terhapus.");
        } catch (err) {
          pushToast("Gagal menghapus.", "error");
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      },
    });
  };

  const handleAddComment = async (entry: TimelineEntry, text: string) => {
    if (!user || !activeCapsule) return;
    const targetCapsuleId = entry.capsuleId || activeCapsule.id;
    const displayName = (user.displayName || user.email?.split("@")[0] || "Keluarga").slice(
      0,
      LIMITS.authorNameMax
    );
    const photoURL = safeUrl(user.photoURL || "");
    const colPath = `capsules/${targetCapsuleId}/comments`;
    try {
      await addDoc(collection(db, "capsules", targetCapsuleId, "comments"), {
        entrySource: entry.source,
        entryId: entry.id,
        text: text.trim().slice(0, LIMITS.commentMax),
        createdByUid: user.uid,
        createdByName: displayName,
        createdByPhoto: photoURL,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      pushToast("Gagal mengirim komentar.", "error");
      handleFirestoreError(err, OperationType.CREATE, colPath);
    }
  };

  const requestDeleteComment = (comment: CommentItem) => {
    if (!activeCapsule) return;
    const targetCapsuleId = comment.capsuleId || activeCapsule.id;
    setConfirmState({
      title: "Hapus komentar?",
      message: `"${comment.text.slice(0, 80)}${comment.text.length > 80 ? "..." : ""}"`,
      confirmText: "Hapus",
      onConfirm: async () => {
        const path = `capsules/${targetCapsuleId}/comments/${comment.id}`;
        try {
          await deleteDoc(doc(db, "capsules", targetCapsuleId, "comments", comment.id));
          pushToast("Komentar dihapus.");
        } catch (err) {
          pushToast("Gagal menghapus komentar.", "error");
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      },
    });
  };

  const commentsByEntryKey = useMemo(() => {
    const map = new Map<string, CommentItem[]>();
    for (const c of comments) {
      const k = `${c.entrySource}-${c.capsuleId || "main"}-${c.entryId}`;
      const existing = map.get(k);
      if (existing) existing.push(c);
      else map.set(k, [c]);
    }
    return map;
  }, [comments]);

  const handleSaveChildSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCapsule || !canManageCapsule) return;
    try {
      const nextName = draftChildName.trim().slice(0, LIMITS.childNameMax) || "Adis";
      await updateDoc(doc(db, "capsules", activeCapsule.id), {
        childName: nextName,
        birthDate: draftBirthDate,
        updatedAt: serverTimestamp(),
      });
      if (guestConfigSaved) {
        try {
          await setDoc(doc(db, "guestDirectory", "default"), {
            capsuleId: activeCapsule.id,
            childName: nextName,
            birthDate: draftBirthDate,
            enabled: guestEnabledDraft,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore if directory unavailable
        }
      }
      pushToast("Tersimpan.");
    } catch (err) {
      pushToast("Gagal menyimpan.", "error");
      handleFirestoreError(err, OperationType.UPDATE, `capsules/${activeCapsule.id}`);
    }
  };

  const handleSaveGuestConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCapsule || !canManageCapsule) return;
    const cleaned = guestPasscodeDraft.trim();
    if (guestEnabledDraft && cleaned.length < 4) {
      pushToast("Password tamu minimal 4 karakter.", "error");
      return;
    }
    if (cleaned.length > 64) {
      pushToast("Password tamu maksimal 64 karakter.", "error");
      return;
    }
    setGuestConfigSaving(true);
    try {
      await setDoc(doc(db, "capsules", activeCapsule.id, "private", "guestConfig"), {
        enabled: guestEnabledDraft,
        passcode: cleaned,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, "guestDirectory", "default"), {
        capsuleId: activeCapsule.id,
        childName: activeCapsule.childName,
        birthDate: activeCapsule.birthDate,
        enabled: guestEnabledDraft,
        updatedAt: serverTimestamp(),
      });
      setGuestConfigSaved(guestEnabledDraft);
      pushToast(
        guestEnabledDraft ? "Akses tamu aktif & tersimpan." : "Akses tamu dinonaktifkan."
      );
    } catch (err) {
      pushToast("Gagal menyimpan pengaturan tamu.", "error");
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `capsules/${activeCapsule.id}/private/guestConfig`
      );
    } finally {
      setGuestConfigSaving(false);
    }
  };

  const addEmailToCapsule = async (rawEmail: string) => {
    if (!activeCapsule || !canManageCapsule) return;
    const email = rawEmail.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      pushToast("Email tidak valid.", "error");
      return;
    }
    if (activeCapsule.memberEmails.includes(email)) {
      pushToast("Sudah terdaftar.");
      return;
    }
    if (activeCapsule.memberEmails.length >= LIMITS.maxMembers) {
      pushToast(`Maksimal ${LIMITS.maxMembers} email.`, "error");
      return;
    }
    await updateDoc(doc(db, "capsules", activeCapsule.id), {
      memberEmails: [...activeCapsule.memberEmails, email],
      updatedAt: serverTimestamp(),
    });
    pushToast(`${email} ditambahkan.`);
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteBusy(true);
    try {
      await addEmailToCapsule(inviteEmail);
      setInviteEmail("");
    } catch (err) {
      pushToast("Gagal menambah email.", "error");
      if (activeCapsule) {
        handleFirestoreError(err, OperationType.UPDATE, `capsules/${activeCapsule.id}`);
      }
    } finally {
      setInviteBusy(false);
    }
  };

  const handleRemoveMemberEmail = (emailToRemove: string) => {
    if (!activeCapsule || !canManageCapsule) return;
    if (emailToRemove === SUPER_USER_EMAIL.toLowerCase()) return;
    if (emailToRemove === user?.email?.toLowerCase()) return;
    setConfirmState({
      title: `Cabut akses ${emailToRemove}?`,
      message: "Tidak bisa membuka jurnal lagi sampai diundang kembali.",
      confirmText: "Cabut",
      onConfirm: async () => {
        try {
          const nextEmails = activeCapsule.memberEmails.filter((em) => em !== emailToRemove);
          await updateDoc(doc(db, "capsules", activeCapsule.id), {
            memberEmails: nextEmails,
            memberUids: [activeCapsule.ownerUid],
            updatedAt: serverTimestamp(),
          });
          pushToast("Akses dicabut.");
        } catch (err) {
          pushToast("Gagal mencabut akses.", "error");
          handleFirestoreError(err, OperationType.UPDATE, `capsules/${activeCapsule.id}`);
        }
      },
    });
  };

  const handleToggleUserRole = async (target: UserProfile, nextRole: UserRole) => {
    if (!isSuperUser || target.email.toLowerCase() === SUPER_USER_EMAIL.toLowerCase()) return;
    try {
      await updateDoc(doc(db, "users", target.uid), { role: nextRole });
      if (nextRole === "blocked" && activeCapsule?.memberEmails.includes(target.email)) {
        const nextEmails = activeCapsule.memberEmails.filter((em) => em !== target.email);
        await updateDoc(doc(db, "capsules", activeCapsule.id), {
          memberEmails: nextEmails,
          memberUids: activeCapsule.memberUids.filter((u) => u !== target.uid),
          updatedAt: serverTimestamp(),
        });
      }
      pushToast(nextRole === "blocked" ? "User diblokir." : "User diaktifkan.");
    } catch (err) {
      pushToast("Gagal memperbarui user.", "error");
      handleFirestoreError(err, OperationType.UPDATE, `users/${target.uid}`);
    }
  };

  const buildTimelineEntries = useCallback(
    (storyList: StoryItem[], placeList: PlaceItem[]): TimelineEntry[] => {
      const fromStories: TimelineEntry[] = storyList.map((s) => {
        const safeList = (Array.isArray(s.photoUrls) ? s.photoUrls : [])
          .map((u) => safeImageSrc(u))
          .filter(Boolean);
        const fallbackSingle = safeImageSrc(s.photoUrl);
        const urls = safeList.length > 0 ? safeList : fallbackSingle ? [fallbackSingle] : [];
        return {
          key: `story-${s.capsuleId || "main"}-${s.id}`,
          source: "story",
          id: s.id,
          capsuleId: s.capsuleId,
          date: s.date,
          title: s.title,
          body: s.story,
          placeName: s.placeName,
          city: s.city,
          address: s.address,
          placeId: s.placeId,
          lat: s.lat ?? null,
          lng: s.lng ?? null,
          photoUrl: urls[0] || "",
          photoUrls: urls,
          videoUrl: safeVideoSrc(s.videoUrl),
          videoSource: s.videoSource,
          videoDurationSec: typeof s.videoDurationSec === "number" ? s.videoDurationSec : null,
          createdByName: s.createdByName,
          createdAt: s.createdAt,
          rawStory: s,
        };
      });
      const fromPlaces: TimelineEntry[] = placeList.map((p) => {
        const single = safeImageSrc(p.photoUrl);
        return {
          key: `place-${p.capsuleId || "main"}-${p.id}`,
          source: "place",
          id: p.id,
          capsuleId: p.capsuleId,
          date: p.date,
          title: p.name,
          body: p.note || "",
          placeName: p.name,
          city: p.city,
          address: p.address,
          placeId: p.placeId,
          lat: p.lat ?? null,
          lng: p.lng ?? null,
          photoUrl: single,
          photoUrls: single ? [single] : [],
          createdByName: p.createdByName,
          createdAt: p.createdAt,
          rawPlace: p,
        };
      });
      return [...fromStories, ...fromPlaces].sort((a, b) => {
        const cmp = String(b.date || "").localeCompare(String(a.date || ""));
        if (cmp !== 0) return cmp;
        return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      });
    },
    []
  );

  const timelineEntries = useMemo<TimelineEntry[]>(
    () => buildTimelineEntries(stories, places),
    [buildTimelineEntries, places, stories]
  );

  const filteredTimeline = useMemo(() => {
    const q = timelineSearch.trim().toLowerCase();
    if (!q) return timelineEntries;
    return timelineEntries.filter((entry) =>
      [entry.title, entry.body, entry.placeName, entry.city, entry.address]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [timelineEntries, timelineSearch]);

  const monthGroups = useMemo(() => {
    const map = new Map<string, TimelineEntry[]>();
    for (const entry of filteredTimeline) {
      const mKey =
        entry.date && /^\d{4}-\d{2}/.test(entry.date) ? entry.date.slice(0, 7) : "lainnya";
      const list = map.get(mKey);
      if (list) list.push(entry);
      else map.set(mKey, [entry]);
    }
    return [...map.entries()].map(([key, entries]) => {
      let label = "Lainnya";
      if (/^\d{4}-\d{2}$/.test(key)) {
        const [y, m] = key.split("-").map(Number);
        const dt = new Date(y, m - 1, 1);
        if (!Number.isNaN(dt.getTime())) {
          label = dt.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
        }
      }
      const previewPhotos: string[] = [];
      for (const e of entries) {
        if (previewPhotos.length >= 3) break;
        if (e.photoUrls[0]) previewPhotos.push(e.photoUrls[0]);
      }
      return { key, label, entries, previewPhotos };
    });
  }, [filteredTimeline]);

  const isSearchingTimeline = timelineSearch.trim().length > 0;
  const isMonthExpanded = useCallback(
    (monthKey: string, idx: number) => {
      if (isSearchingTimeline) return true;
      if (Object.prototype.hasOwnProperty.call(expandedMonths, monthKey)) {
        return expandedMonths[monthKey];
      }
      return idx === 0;
    },
    [expandedMonths, isSearchingTimeline]
  );

  const allMonthsExpanded = useMemo(
    () => monthGroups.length > 0 && monthGroups.every((g, idx) => isMonthExpanded(g.key, idx)),
    [isMonthExpanded, monthGroups]
  );

  const toggleAllMonths = () => {
    const nextState: Record<string, boolean> = {};
    const targetOpen = !allMonthsExpanded;
    for (const g of monthGroups) {
      nextState[g.key] = targetOpen;
    }
    setExpandedMonths(nextState);
  };

  const locatedEntries = useMemo(
    () =>
      timelineEntries.filter(
        (e) =>
          Boolean(e.placeName?.trim()) ||
          Boolean(e.city?.trim()) ||
          (typeof e.lat === "number" &&
            Number.isFinite(e.lat) &&
            typeof e.lng === "number" &&
            Number.isFinite(e.lng))
      ),
    [timelineEntries]
  );

  const pinnedCount = useMemo(
    () =>
      locatedEntries.filter(
        (e) =>
          typeof e.lat === "number" &&
          Number.isFinite(e.lat) &&
          typeof e.lng === "number" &&
          Number.isFinite(e.lng)
      ).length,
    [locatedEntries]
  );

  const locatedCities = useMemo(
    () =>
      [
        ...new Set(locatedEntries.map((p) => String(p.city || "").trim()).filter(Boolean)),
      ].sort((a, b) => a.localeCompare(b)),
    [locatedEntries]
  );

  const filteredMapEntries = useMemo(() => {
    const q = mapSearch.trim().toLowerCase();
    return locatedEntries.filter((item) => {
      const cityOk =
        mapCityFilter === "Semua" || String(item.city || "").trim() === mapCityFilter;
      const qOk =
        !q ||
        [item.title, item.placeName, item.city, item.body]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(q));
      return cityOk && qOk;
    });
  }, [locatedEntries, mapCityFilter, mapSearch]);

  const handleEditEntry = useCallback((entry: TimelineEntry) => {
    if (entry.source === "story" && entry.rawStory) {
      setEntryModal({ type: "story", item: entry.rawStory });
    } else if (entry.source === "place" && entry.rawPlace) {
      setEntryModal({ type: "place", item: entry.rawPlace });
    }
  }, []);

  const handleDeleteEntry = (entry: TimelineEntry) => {
    if (entry.source === "story" && entry.rawStory) {
      requestDelete("stories", entry.rawStory);
    } else if (entry.source === "place" && entry.rawPlace) {
      requestDelete("places", entry.rawPlace);
    }
  };

  const jumpToMapEntry = (entryKey: string) => {
    setFocusedEntryKey(entryKey);
    setMapCityFilter("Semua");
    setMapSearch("");
    setActiveTab("map");
    window.setTimeout(() => {
      mapTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  const currentDetailedAge = calculateDetailedAge(childSettings.birthDate, todayISO());
  const currentAge = currentDetailedAge?.short || "";
  const draftAge = calculateAgeLabel(draftBirthDate, todayISO());

  const headerCtaLabel = !user
    ? "Masuk"
    : !activeCapsule || !canEditCapsule
      ? "Segarkan"
      : activeTab === "growth"
        ? "+ Catat"
        : activeTab === "timeline" || activeTab === "map"
          ? "+ Tulis"
          : "Segarkan";

  const handleHeaderCta = () => {
    if (!user) {
      void handleGoogleSignIn();
    } else if (!activeCapsule || !canEditCapsule) {
      void handleManualRefresh();
    } else if (activeTab === "growth") {
      setGrowthModal({ open: true, item: null });
    } else if (activeTab === "map") {
      setEntryModal({ type: "story", item: null, defaultShowLocation: true });
    } else if (activeTab === "timeline") {
      setEntryModal({ type: "story", item: null });
    } else {
      void handleManualRefresh();
    }
  };

  const SyncBadge = () => {
    const colorClass =
      syncStatus === "online"
        ? "text-sage"
        : syncStatus === "syncing"
          ? "text-amber"
          : syncStatus === "error"
            ? "text-danger"
            : "text-ink-muted";
    const Icon =
      syncStatus === "online"
        ? CheckCircle2
        : syncStatus === "syncing"
          ? RefreshCw
          : syncStatus === "error"
            ? AlertCircle
            : Slash;
    return (
      <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${colorClass}`}>
        <Icon className={`w-4 h-4 shrink-0 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
        <span>{syncMessage}</span>
      </span>
    );
  };

  const renderWorkspaceHeader = (
    title: string,
    subtitle?: React.ReactNode,
    avatarSrc?: string
  ) => (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-line mb-6">
      <div className="flex items-center gap-3.5">
        {avatarSrc && !brokenImages[avatarSrc] && (
          <button
            type="button"
            onClick={() =>
              setLightbox({
                items: [avatarSrc],
                index: 0,
                title: DEFAULT_CHILD_FULL_NAME,
                subtitle: `${formatDateIndo(childSettings.birthDate)}${
                  currentAge ? ` · ${currentAge}` : ""
                }`,
              })
            }
            aria-label={`Foto ${childSettings.childName}`}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border border-line-strong bg-surface-subtle shrink-0 shadow-xs hover:ring-2 hover:ring-sage/40 transition-all"
          >
            <img
              src={avatarSrc}
              alt={DEFAULT_CHILD_FULL_NAME}
              onError={() =>
                setBrokenImages((prev) => ({ ...prev, [avatarSrc]: true }))
              }
              className="w-full h-full object-cover object-[47%_54%]"
            />
          </button>
        )}
        <div>
          <h1 className="font-editorial text-[clamp(1.85rem,3vw,2.4rem)] font-semibold tracking-tight leading-[1.15] text-ink">
            {title}
          </h1>
          {subtitle && (
            <div className="mt-1 text-sm text-ink-muted flex flex-wrap items-center gap-2">
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2.5 flex-wrap">
        <SyncBadge />
        <button
          type="button"
          onClick={() => void handleManualRefresh()}
          className="h-9 px-3 rounded-lg border border-line-strong bg-white text-[13px] font-semibold text-ink hover:bg-surface-subtle transition-colors whitespace-nowrap"
        >
          Segarkan
        </button>
      </div>
    </div>
  );

  const isBlocked = Boolean(userProfile?.role === "blocked" && !isSuperUser);

  const renderCollapsibleTimeline = () => {
    const settings = childSettings;
    const totalCount = timelineEntries.length;
    const busyLoading = loadingData;

    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
          <div className="flex items-center gap-2 flex-wrap">
            {monthGroups.length >= 2 && (
              <button
                type="button"
                onClick={toggleAllMonths}
                className="h-9 px-3.5 rounded-full border border-blush-border bg-white text-[12.5px] font-medium text-ink-muted hover:text-blush-ink hover:border-blush-accent hover:bg-blush-soft transition-colors inline-flex items-center gap-1.5"
              >
                {allMonthsExpanded ? (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-blush-accent" />
                    <span>Tutup semua</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5 text-sage" />
                    <span>Buka semua</span>
                  </>
                )}
              </button>
            )}
            {totalCount > 0 && !isNativeApp() && (
              <button
                type="button"
                onClick={() =>
                  setCollageModal({
                    mode: monthGroups.length >= 2 ? "all" : "month",
                    monthKey: monthGroups[0]?.key,
                  })
                }
                className="h-9 px-3.5 rounded-full border border-blush-border bg-blush-soft text-[12.5px] font-semibold text-blush-ink hover:bg-blush hover:border-blush-accent transition-colors inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-blush-accent" />
                <span>Kolase Story</span>
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-[290px]">
            <Search className="w-4 h-4 text-ink-soft absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={timelineSearch}
              onChange={(e) => setTimelineSearch(e.target.value)}
              placeholder="Cari diary atau lokasi..."
              className="w-full h-[40px] rounded-full border border-blush-border bg-white pl-10 pr-4 text-sm text-ink focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
            />
          </div>
        </div>

        {busyLoading ? (
          <div className="py-16 text-center text-sm text-ink-muted">Memuat...</div>
        ) : filteredTimeline.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-blush-border bg-white py-14 px-6 text-center">
            <p className="text-sm text-ink-muted mb-4">
              {totalCount === 0 ? "Belum ada catatan diary." : "Tidak ada hasil."}
            </p>
            {totalCount === 0 ? (
              canEditCapsule ? (
                <button
                  type="button"
                  onClick={() => setEntryModal({ type: "story", item: null })}
                  className="h-10 px-4 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover"
                >
                  Tulis Diary Pertama
                </button>
              ) : null
            ) : (
              <button
                type="button"
                onClick={() => setTimelineSearch("")}
                className="h-10 px-4 rounded-lg border border-line-strong bg-white text-sm font-semibold text-ink hover:bg-surface-subtle"
              >
                Reset
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {monthGroups.map((group, groupIdx) => {
              const expanded = isMonthExpanded(group.key, groupIdx);
              const groupAge = group.entries[0]?.date
                ? calculateAgeLabel(settings.birthDate, group.entries[0].date)
                : "";
              return (
                <div key={group.key} className="flex flex-col gap-4">
                  {/* Collapsible Month Header */}
                  <div
                    className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border transition-all ${
                      expanded
                        ? "bg-blush-soft/85 border-blush-border text-ink"
                        : "bg-white border-line hover:border-blush-border hover:bg-blush-soft/45 text-ink"
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() =>
                        setExpandedMonths((prev) => ({ ...prev, [group.key]: !expanded }))
                      }
                      className="flex-1 flex items-center justify-between gap-3 min-w-0 text-left py-0.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-white border border-blush-border flex items-center justify-center shrink-0 text-blush-ink">
                          {expanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <span className="font-editorial text-[17px] font-semibold tracking-tight truncate">
                          {group.label}
                        </span>
                        <span className="text-xs font-medium text-ink-muted tabular-nums shrink-0">
                          · {group.entries.length} catatan
                        </span>
                        {groupAge && (
                          <span className="hidden sm:inline text-xs font-medium text-sage shrink-0">
                            · {groupAge}
                          </span>
                        )}
                      </div>

                      {!expanded && group.previewPhotos.length > 0 && (
                        <div className="flex items-center -space-x-2 shrink-0" aria-hidden="true">
                          {group.previewPhotos.map((src, pIdx) => (
                            <img
                              key={`${group.key}-prev-${pIdx}`}
                              src={src}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-md object-cover border-2 border-white shadow-xs"
                            />
                          ))}
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setCollageModal({ mode: "month", monthKey: group.key })}
                      title={`Buat Kolase Story ${group.label}`}
                      className="h-7 px-2.5 rounded-full bg-white border border-blush-border text-[11px] font-semibold text-blush-ink hover:bg-blush hover:border-blush-accent transition-colors inline-flex items-center gap-1 shrink-0"
                    >
                      <Sparkles className="w-3 h-3 text-blush-accent" />
                      <span className="hidden sm:inline">Story</span>
                    </button>
                  </div>

                  {/* Month Timeline Entries */}
                  {expanded && (
                    <div className="relative pl-5 sm:pl-8 border-l border-blush-border ml-2.5 sm:ml-3 flex flex-col gap-7 pt-1 pb-2">
                      {group.entries.map((entry) => {
                        const photo = safeImageSrc(entry.photoUrl);
                        const videoSrc = safeVideoSrc(entry.videoUrl);
                        const imgBroken = photo ? brokenImages[photo] : false;
                        const age = calculateAgeLabel(settings.birthDate, entry.date);
                        const locationText = [
                          entry.placeName && entry.placeName !== entry.title ? entry.placeName : "",
                          entry.city || "",
                        ]
                          .filter(Boolean)
                          .join(" · ");
                        const hasPin =
                          typeof entry.lat === "number" &&
                          Number.isFinite(entry.lat) &&
                          typeof entry.lng === "number" &&
                          Number.isFinite(entry.lng);
                        const displayLocation =
                          locationText ||
                          (entry.placeName ? entry.placeName : "") ||
                          (hasPin ? "Lihat di peta" : "");

                        const renderLocationChip = () => {
                          if (!displayLocation) return null;
                          if (hasPin && MAPS_API_KEY) {
                            return (
                              <button
                                type="button"
                                onClick={() => jumpToMapEntry(entry.key)}
                                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-sage hover:text-sage-hover hover:underline mb-2.5 text-left"
                              >
                                <MapPin className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[320px]">{displayLocation}</span>
                              </button>
                            );
                          }
                          return (
                            <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted mb-2.5">
                              <MapPin className="w-3.5 h-3.5 text-sage shrink-0" />
                              <span className="truncate max-w-[320px]">{displayLocation}</span>
                            </div>
                          );
                        };

                        const entryComments = commentsByEntryKey.get(entry.key) || [];
                        const commentsOpen = Boolean(openComments[entry.key]);
                        const toggleComments = () => {
                          setOpenComments((prev) => ({
                            ...prev,
                            [entry.key]: !prev[entry.key],
                          }));
                        };

                        const renderVideoBlock = () => {
                          if (!videoSrc) return null;
                          return (
                            <div className="mt-3 rounded-xl overflow-hidden border border-blush-border/70 bg-[#131A17] relative">
                              <video
                                src={videoSrc}
                                controls
                                playsInline
                                preload="metadata"
                                className="w-full max-h-[340px] object-contain"
                              />
                              {entry.videoDurationSec ? (
                                <span className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 text-[11px] font-medium text-white tabular-nums">
                                  <Film className="w-3 h-3" />
                                  {formatDuration(entry.videoDurationSec)}
                                </span>
                              ) : null}
                            </div>
                          );
                        };

                        const renderCardActions = () => (
                          <div className="pt-3.5 border-t border-blush-border/50 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
                            <div className="flex items-center gap-1 -ml-2">
                              <button
                                type="button"
                                onClick={toggleComments}
                                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md font-medium transition-colors ${
                                  commentsOpen || entryComments.length > 0
                                    ? "text-blush-ink hover:bg-blush/70"
                                    : "text-ink-muted hover:bg-blush-soft hover:text-blush-ink"
                                }`}
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span className="tabular-nums">
                                  {entryComments.length > 0
                                    ? `${entryComments.length} komentar`
                                    : "Komentar"}
                                </span>
                              </button>
                              {!isNativeApp() && (
                                <button
                                  type="button"
                                  onClick={() => setShareEntry(entry)}
                                  title="Bagikan ke Instagram Story"
                                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md font-medium text-ink-muted hover:bg-sage-tint/70 hover:text-sage transition-colors"
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                  <span>Bagikan</span>
                                </button>
                              )}
                            </div>
                            {canEditCapsule && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditEntry(entry)}
                                  className="h-8 px-3 rounded-md text-xs font-semibold text-ink-muted hover:bg-surface-subtle hover:text-ink"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEntry(entry)}
                                  className="h-8 px-3 rounded-md text-xs font-semibold text-danger hover:bg-danger-tint"
                                >
                                  Hapus
                                </button>
                              </div>
                            )}
                          </div>
                        );

                        return (
                          <div key={entry.key} className="relative">
                            {/* Timeline node dot */}
                            <span
                              aria-hidden="true"
                              className="w-3 h-3 rounded-full bg-blush-accent ring-[5px] ring-canvas absolute -left-[26.5px] sm:-left-[38.5px] top-1.5"
                            />

                            {/* Date & exact child age stamp */}
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mb-2.5">
                              <span className="font-editorial text-[16px] font-semibold text-ink tabular-nums">
                                {formatDateIndo(entry.date)}
                              </span>
                              {age && (
                                <span className="text-[13px] font-semibold text-sage">
                                  {settings.childName} {age}
                                </span>
                              )}
                            </div>

                            {entry.photoUrls.length > 0 ? (
                              <article className="bg-white border border-line rounded-2xl overflow-hidden shadow-[0_8px_28px_-20px_rgba(29,36,33,0.16)] grid grid-cols-1 sm:grid-cols-[270px_1fr] md:grid-cols-[295px_1fr] transition-shadow hover:shadow-[0_14px_34px_-20px_rgba(29,36,33,0.22)]">
                                {entry.photoUrls.length === 1 ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightbox({
                                        items: entry.photoUrls,
                                        index: 0,
                                        title: entry.title,
                                        subtitle: `${formatDateIndo(entry.date)}${
                                          age ? ` · ${settings.childName} ${age}` : ""
                                        }`,
                                      })
                                    }
                                    className="relative bg-surface-subtle aspect-[4/3] sm:aspect-auto sm:h-full sm:min-h-[240px] sm:max-h-[340px] overflow-hidden text-left group"
                                  >
                                    {!imgBroken ? (
                                      <img
                                        src={entry.photoUrls[0]}
                                        alt={entry.title}
                                        loading="lazy"
                                        referrerPolicy="no-referrer"
                                        onError={() =>
                                          setBrokenImages((prev) => ({
                                            ...prev,
                                            [entry.photoUrls[0]]: true,
                                          }))
                                        }
                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center p-4 text-xs text-ink-soft">
                                        Foto gagal dimuat
                                      </div>
                                    )}
                                  </button>
                                ) : (
                                  <div
                                    className={`grid gap-1 bg-white sm:h-full sm:min-h-[240px] sm:max-h-[340px] ${
                                      entry.photoUrls.length === 2
                                        ? "grid-cols-2 aspect-[4/3] sm:aspect-auto"
                                        : "grid-cols-2 grid-rows-2 aspect-[4/3] sm:aspect-auto"
                                    }`}
                                  >
                                    {entry.photoUrls.slice(0, 4).map((src, idx) => {
                                      const broken = brokenImages[src];
                                      const extraCount = entry.photoUrls.length - 4;
                                      const spanRow = entry.photoUrls.length === 3 && idx === 0;
                                      return (
                                        <button
                                          key={`${entry.key}-ph-${idx}`}
                                          type="button"
                                          onClick={() =>
                                            setLightbox({
                                              items: entry.photoUrls,
                                              index: idx,
                                              title: entry.title,
                                              subtitle: `${formatDateIndo(entry.date)}${
                                                age ? ` · ${settings.childName} ${age}` : ""
                                              }`,
                                            })
                                          }
                                          className={`relative bg-surface-subtle overflow-hidden group ${
                                            spanRow ? "row-span-2" : ""
                                          }`}
                                        >
                                          {!broken ? (
                                            <img
                                              src={src}
                                              alt={`${entry.title} ${idx + 1}`}
                                              loading="lazy"
                                              referrerPolicy="no-referrer"
                                              onError={() =>
                                                setBrokenImages((prev) => ({ ...prev, [src]: true }))
                                              }
                                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                                            />
                                          ) : (
                                            <div className="w-full h-full flex items-center justify-center p-2 text-[11px] text-ink-soft">
                                              Gagal
                                            </div>
                                          )}
                                          {idx === 3 && extraCount > 0 && (
                                            <div className="absolute inset-0 bg-[#131A17]/55 text-white flex items-center justify-center font-editorial text-2xl font-semibold tabular-nums">
                                              +{extraCount}
                                            </div>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                                <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                                  <div>
                                    <h2 className="font-editorial text-[clamp(1.28rem,2.2vw,1.55rem)] font-semibold tracking-tight leading-snug text-ink mb-2">
                                      {entry.title}
                                    </h2>
                                    {renderLocationChip()}
                                    {entry.body && (
                                      <p className="text-[14.5px] leading-[1.72] text-[#2F3834] whitespace-pre-wrap max-w-[54ch]">
                                        {entry.body}
                                      </p>
                                    )}
                                    {renderVideoBlock()}
                                  </div>

                                  {renderCardActions()}
                                </div>

                                {user && commentsOpen && (
                                  <div className="col-span-full">
                                    <CommentsSection
                                      comments={entryComments}
                                      currentUserUid={user.uid}
                                      canModerate={canEditCapsule}
                                      readOnly={isGuest}
                                      onAdd={(text) => handleAddComment(entry, text)}
                                      onDelete={requestDeleteComment}
                                    />
                                  </div>
                                )}
                              </article>
                            ) : (
                              <article className="bg-white border border-line border-l-[3px] border-l-blush-accent rounded-2xl overflow-hidden shadow-[0_6px_22px_-18px_rgba(29,36,33,0.14)]">
                                <div className="p-5 sm:p-6">
                                  <h2 className="font-editorial italic text-[clamp(1.28rem,2.2vw,1.55rem)] font-semibold tracking-tight leading-snug text-ink mb-2">
                                    {entry.title}
                                  </h2>
                                  {renderLocationChip()}
                                  {entry.body && (
                                    <p className="text-[14.5px] leading-[1.76] text-[#2F3834] whitespace-pre-wrap max-w-[60ch]">
                                      {entry.body}
                                    </p>
                                  )}
                                  {renderVideoBlock()}
                                  <div className="mt-4">{renderCardActions()}</div>
                                </div>

                                {user && commentsOpen && (
                                  <CommentsSection
                                    comments={entryComments}
                                    currentUserUid={user.uid}
                                    canModerate={canEditCapsule}
                                    readOnly={isGuest}
                                    onAdd={(text) => handleAddComment(entry, text)}
                                    onDelete={requestDeleteComment}
                                  />
                                )}
                              </article>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </>
    );
  };

  const content = (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <OfflineIndicator />
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{" "}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{" "}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Desktop Top Bar (mobile uses compact profile header & bottom dock) */}
      {user && (
        <header className="hidden md:block sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-blush-border/70 pt-[env(safe-area-inset-top,0px)]">
          <div className="max-w-[1120px] mx-auto h-[60px] px-5 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setActiveTab("timeline")}
              className="inline-flex items-center gap-2 font-editorial text-[1.15rem] font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 group"
            >
              <img
                src={DEFAULT_CHILD_LOGO}
                alt={`Logo Cerita ${childSettings.childName}`}
                className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_1px_2px_rgba(29,36,33,0.12)] transition-transform group-hover:scale-105"
              />
              <span>Cerita {childSettings.childName}</span>
            </button>

            <div className="hidden md:block" />

            <div className="shrink-0 flex items-center gap-2">
              {!isNativeApp() && <PWAInstallButton variant="compact" />}
              {isGuest ? (
                <span className="h-8 px-3 rounded-full bg-blush border border-blush-border text-[12px] font-semibold text-blush-ink inline-flex items-center">
                  Tamu
                </span>
              ) : (
                <button
                  type="button"
                  disabled={authBusy || isBlocked}
                  onClick={handleHeaderCta}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-sage text-[13px] font-semibold text-white hover:bg-sage-hover transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {headerCtaLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => void signOut(auth)}
                title="Keluar"
                aria-label="Keluar"
                className="h-9 px-3 rounded-lg border border-line-strong bg-white text-[13px] font-medium text-ink-muted hover:text-danger hover:border-[#F2CCCC] hover:bg-danger-tint transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </header>
      )}

      <main
        className={
          !user && authReady
            ? "flex-1 w-full bg-[radial-gradient(ellipse_at_top_left,#F9E9EF_0%,#FCF8F9_46%,transparent_72%),radial-gradient(ellipse_at_top_right,#EAF1ED_0%,#FCF8F9_58%,#FFFFFF_100%)] flex items-center justify-center px-5 py-6 sm:py-12 min-h-[100dvh]"
            : activeTab === "timeline"
              ? "flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-5 pt-0 md:pt-7 pb-28"
              : "flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-5 pt-[calc(18px+env(safe-area-inset-top,0px))] md:pt-7 pb-28"
        }
      >
        {!authReady ? (
          <div className="py-20 text-center text-sm text-ink-muted">Memuat...</div>
        ) : !user ? (
          /* Keepsake Cover Welcome Screen (login required) */
          <section className="w-full max-w-[960px] grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-16 items-center">
            <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-6 lg:gap-8">
              <div className="flex flex-col items-center lg:items-start">
                <img
                  src={DEFAULT_CHILD_LOGO}
                  alt="Logo Cerita Adis"
                  className="w-20 h-20 sm:w-24 sm:h-24 object-contain mb-3 drop-shadow-[0_6px_14px_rgba(29,36,33,0.14)]"
                />
                <h1 className="font-editorial text-[clamp(2.8rem,6vw,4.35rem)] font-semibold leading-[1.0] tracking-[-0.03em] text-ink">
                  Cerita
                  <span className="block italic text-blush-ink font-medium mt-1">
                    Adis
                  </span>
                </h1>
                <p className="mt-4 text-[15px] text-ink-muted tracking-wide">
                  Diary harian {DEFAULT_CHILD_FULL_NAME}
                </p>
              </div>

              {currentDetailedAge && !currentDetailedAge.isBeforeBirth && (
                <div className="flex flex-col items-center lg:items-start gap-2.5 w-full max-w-[360px]">
                  <div className="grid grid-cols-3 w-full border-y border-line py-4 tabular-nums">
                    <div className="flex flex-col items-center lg:items-start pr-4">
                      <span className="font-editorial text-[2rem] leading-none font-semibold text-ink">
                        {currentDetailedAge.years}
                      </span>
                      <span className="text-[11px] uppercase tracking-[0.14em] text-ink-soft mt-1.5">
                        tahun
                      </span>
                    </div>
                    <div className="flex flex-col items-center lg:items-start px-4 border-x border-line">
                      <span className="font-editorial text-[2rem] leading-none font-semibold text-ink">
                        {currentDetailedAge.months}
                      </span>
                      <span className="text-[11px] uppercase tracking-[0.14em] text-ink-soft mt-1.5">
                        bulan
                      </span>
                    </div>
                    <div className="flex flex-col items-center lg:items-start pl-4">
                      <span className="font-editorial text-[2rem] leading-none font-semibold text-ink">
                        {currentDetailedAge.days}
                      </span>
                      <span className="text-[11px] uppercase tracking-[0.14em] text-ink-soft mt-1.5">
                        hari
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {authError && (
                <div className="w-full max-w-[320px] rounded-xl border border-[#F2CCCC] bg-danger-tint px-4 py-3 text-sm text-danger">
                  {authError}
                </div>
              )}

              {emailNotice && (
                <div className="w-full max-w-[320px] rounded-xl border border-sage-border bg-sage-tint px-4 py-3 text-xs text-sage-hover leading-relaxed">
                  {emailNotice}
                </div>
              )}

              <div className="w-full max-w-[300px] flex flex-col gap-2.5">
                {!showEmailForm ? (
                  <button
                    type="button"
                    disabled={authBusy || guestBusy || emailBusy}
                    onClick={() => {
                      setShowEmailForm(true);
                      setShowGuestForm(false);
                      setAuthError("");
                      setEmailNotice("");
                    }}
                    className="h-12 w-full px-5 rounded-full border border-sage-border bg-sage text-[14.5px] font-semibold text-white shadow-[0_8px_24px_-12px_rgba(70,107,91,0.42)] hover:bg-sage-hover transition-all inline-flex items-center justify-center gap-2.5 disabled:opacity-60"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>Masuk dengan Email</span>
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => void handleEmailSignIn(e)}
                    className="w-full rounded-2xl border border-sage-border bg-white/95 p-3.5 shadow-[0_8px_24px_-16px_rgba(38,24,30,0.2)] flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-sage inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" />
                        Masuk dengan Email
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowEmailForm(false);
                          setEmailPasswordInput("");
                        }}
                        className="text-[11px] text-ink-soft hover:text-ink"
                      >
                        Batal
                      </button>
                    </div>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="Email akun (mis. email pemilik)"
                      autoFocus
                      className="w-full h-10 rounded-xl border border-line-strong bg-white px-3.5 text-sm text-ink placeholder:text-ink-soft focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                    />
                    <div className="relative">
                      <input
                        type={showEmailPassword ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        value={emailPasswordInput}
                        onChange={(e) => setEmailPasswordInput(e.target.value)}
                        placeholder="Password"
                        className="w-full h-10 rounded-xl border border-line-strong bg-white pl-3.5 pr-10 text-sm text-ink placeholder:text-ink-soft focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEmailPassword((v) => !v)}
                        aria-label={showEmailPassword ? "Sembunyikan password" : "Tampilkan password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink p-1"
                      >
                        {showEmailPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={emailBusy || !emailInput.trim() || !emailPasswordInput}
                      className="h-10 w-full rounded-xl bg-sage text-white text-sm font-semibold hover:bg-sage-hover transition-colors disabled:opacity-50"
                    >
                      {emailBusy ? "Memeriksa..." : "Masuk"}
                    </button>
                    <button
                      type="button"
                      disabled={emailResetBusy}
                      onClick={() => void handleEmailPasswordReset()}
                      className="text-[11.5px] font-medium text-sage hover:underline text-center disabled:opacity-50"
                    >
                      {emailResetBusy ? "Mengirim..." : "Lupa / Atur Password lewat Email"}
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  disabled={authBusy || guestBusy || emailBusy}
                  onClick={() => void handleGoogleSignIn()}
                  className="h-11 w-full px-5 rounded-full border border-line-strong bg-white text-[14px] font-semibold text-ink shadow-[0_6px_18px_-12px_rgba(29,36,33,0.16)] hover:border-sage transition-all inline-flex items-center justify-center gap-2.5 disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>{authBusy ? "Membuka..." : "Masuk dengan Google"}</span>
                </button>

                <div className="flex items-center gap-3 px-2 text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                  <span className="flex-1 h-px bg-blush-border" />
                  <span>atau</span>
                  <span className="flex-1 h-px bg-blush-border" />
                </div>

                {!showGuestForm ? (
                  <button
                    type="button"
                    disabled={authBusy || guestBusy || emailBusy}
                    onClick={() => {
                      setShowGuestForm(true);
                      setShowEmailForm(false);
                      setAuthError("");
                      setEmailNotice("");
                    }}
                    className="h-11 w-full px-5 rounded-full border border-blush-border bg-blush-soft/85 text-[14px] font-semibold text-blush-ink hover:bg-blush hover:border-blush-accent transition-all inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4 text-blush-accent" />
                    <span>Masuk sebagai Tamu</span>
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => void handleGuestSignIn(e)}
                    className="w-full rounded-2xl border border-blush-border bg-white/90 p-3.5 shadow-[0_8px_24px_-16px_rgba(38,24,30,0.2)] flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blush-ink inline-flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-blush-accent" />
                        Masuk sebagai Tamu
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowGuestForm(false);
                          setGuestPasswordInput("");
                        }}
                        className="text-[11px] text-ink-soft hover:text-ink"
                      >
                        Batal
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showGuestPassword ? "text" : "password"}
                        required
                        minLength={4}
                        maxLength={64}
                        value={guestPasswordInput}
                        onChange={(e) => setGuestPasswordInput(e.target.value)}
                        placeholder="Masukkan password tamu"
                        autoFocus
                        className="w-full h-10 rounded-xl border border-blush-border bg-blush-soft/35 pl-3.5 pr-10 text-sm text-ink placeholder:text-ink-soft focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGuestPassword((v) => !v)}
                        aria-label={showGuestPassword ? "Sembunyikan password" : "Tampilkan password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft hover:text-blush-ink p-1"
                      >
                        {showGuestPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={guestBusy || guestPasswordInput.trim().length < 4}
                      className="h-10 w-full rounded-xl bg-blush-accent text-white text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-50"
                    >
                      {guestBusy ? "Memeriksa..." : "Masuk"}
                    </button>
                    <p className="text-[11px] text-ink-soft text-center leading-snug">
                      Akses tamu hanya untuk membaca diary.
                    </p>
                  </form>
                )}

                {!isNativeApp() && (
                  <div className="flex justify-center lg:justify-start pt-1">
                    <PWAInstallButton variant="pill" />
                  </div>
                )}
              </div>
            </div>

            <div className="hidden lg:block relative w-full max-w-[380px] mx-auto lg:ml-auto lg:mr-2 py-3">
              {/* Soft stacked keepsake card behind */}
              <div
                aria-hidden="true"
                className="absolute inset-x-3 inset-y-4 rounded-[8px] bg-blush border border-blush-border -rotate-[3deg] shadow-sm"
              />
              {/* Main polaroid print */}
              <figure className="relative bg-white p-3 pb-10 rounded-[8px] border border-line shadow-[0_24px_60px_-22px_rgba(29,36,33,0.22)] lg:rotate-[1.8deg] hover:rotate-0 transition-transform duration-500">
                <div className="rounded-[4px] overflow-hidden bg-surface-subtle aspect-[4/5]">
                  {!brokenImages[DEFAULT_CHILD_PHOTO] && (
                    <img
                      src={DEFAULT_CHILD_PHOTO}
                      alt={DEFAULT_CHILD_FULL_NAME}
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [DEFAULT_CHILD_PHOTO]: true }))
                      }
                      className="w-full h-full object-cover object-[50%_58%]"
                    />
                  )}
                </div>
                <figcaption className="mt-4 text-center font-editorial italic text-[15px] text-blush-ink tracking-tight tabular-nums">
                  {currentDetailedAge?.dayCount
                    ? `Hari ke-${currentDetailedAge.dayCount}`
                    : DEFAULT_CHILD_NICKNAME}
                </figcaption>
              </figure>
            </div>
          </section>
        ) : !isGuest && !user.emailVerified ? (
          <section className="max-w-[440px] mx-auto mt-12 bg-white border border-blush-border rounded-2xl p-7 text-center shadow-xs flex flex-col items-center gap-4">
            <span className="w-12 h-12 rounded-full bg-blush-soft border border-blush-border flex items-center justify-center text-blush-ink">
              <Mail className="w-6 h-6" />
            </span>
            <div>
              <h1 className="font-editorial text-2xl font-semibold text-ink mb-1.5">
                Verifikasi Email Dulu
              </h1>
              <p className="text-sm text-ink-muted leading-relaxed">
                Kami perlu memastikan email{" "}
                <strong className="text-ink">{user.email}</strong> benar milikmu sebelum membuka
                hak edit diary. Cek kotak masuk atau folder spam, klik link verifikasi, lalu tekan
                tombol di bawah.
              </p>
            </div>
            <div className="flex flex-col w-full gap-2.5">
              <button
                type="button"
                disabled={verifyBusy}
                onClick={() => void handleRefreshVerification()}
                className="h-11 w-full rounded-xl bg-sage text-sm font-semibold text-white hover:bg-sage-hover disabled:opacity-60"
              >
                {verifyBusy ? "Memeriksa..." : "Saya sudah verifikasi"}
              </button>
              <button
                type="button"
                disabled={verifyBusy}
                onClick={() => void handleResendVerification()}
                className="h-10 w-full rounded-xl border border-blush-border bg-blush-soft text-sm font-semibold text-blush-ink hover:bg-blush disabled:opacity-60"
              >
                Kirim ulang link verifikasi
              </button>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="h-9 text-xs font-semibold text-ink-muted hover:text-danger"
              >
                Keluar
              </button>
            </div>
          </section>
        ) : isBlocked ? (
          <section className="max-w-[440px] mx-auto mt-12 bg-white border border-line rounded-2xl p-8 text-center">
            <h1 className="font-editorial text-2xl font-semibold text-ink mb-2">
              Akses ditutup
            </h1>
            <p className="text-sm text-ink-muted mb-6">{user.email}</p>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="h-10 px-5 rounded-lg border border-line-strong bg-white text-sm font-semibold text-ink hover:bg-surface-subtle"
            >
              Keluar
            </button>
          </section>
        ) : capsulesLoading ? (
          <div className="py-20 text-center text-sm text-ink-muted">Memuat...</div>
        ) : !activeCapsule ? (
          <section className="max-w-[460px] mx-auto mt-12 bg-white border border-line rounded-2xl p-8 text-center shadow-xs">
            <h1 className="font-editorial text-[24px] font-semibold text-ink mb-2">
              Cerita {DEFAULT_CHILD_NICKNAME}
            </h1>
            <p className="text-sm text-ink-muted mb-6">
              {isSuperUser ? "Menyiapkan jurnal Adis..." : "Belum ada cerita."}
            </p>
            {isSuperUser ? (
              <button
                type="button"
                disabled={setupBusy}
                onClick={(e) => void handleCreateFirstCapsule(e)}
                className="h-10 px-5 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover disabled:opacity-60"
              >
                {setupBusy ? "Menyiapkan..." : "Buka Jurnal Adis"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleManualRefresh()}
                className="h-10 px-5 rounded-lg border border-line-strong bg-white text-sm font-semibold text-ink hover:bg-surface-subtle"
              >
                Segarkan
              </button>
            )}
          </section>
        ) : activeTab === "timeline" ? (
          <>
            {/* Instagram-style Mobile Timeline */}
            <div className="md:hidden">
              <MobileInstagramFeed
                entries={filteredTimeline}
                monthGroups={monthGroups}
                allEntriesCount={timelineEntries.length}
                loading={loadingData}
                childSettings={childSettings}
                isAdis={isAdis}
                canEdit={canEditCapsule}
                isGuest={isGuest}
                mapsEnabled={Boolean(MAPS_API_KEY)}
                searchValue={timelineSearch}
                onSearchChange={setTimelineSearch}
                currentUserUid={user.uid}
                commentsByEntryKey={commentsByEntryKey}
                openComments={openComments}
                onToggleComments={(entryKey) =>
                  setOpenComments((prev) => ({ ...prev, [entryKey]: !prev[entryKey] }))
                }
                onAddComment={handleAddComment}
                onDeleteComment={requestDeleteComment}
                onEditEntry={handleEditEntry}
                onDeleteEntry={handleDeleteEntry}
                onCreateStory={() => setEntryModal({ type: "story", item: null })}
                onJumpToMap={jumpToMapEntry}
                onOpenLightbox={(payload) => setLightbox(payload)}
                brokenImages={brokenImages}
                onImageError={(src) =>
                  setBrokenImages((prev) => ({ ...prev, [src]: true }))
                }
              />
            </div>

            {/* Desktop Editorial Timeline */}
            <section className="hidden md:block max-w-[780px] mx-auto">
              {renderWorkspaceHeader(
                `Cerita ${childSettings.childName}`,
                <>
                  {isAdis && <span>{DEFAULT_CHILD_FULL_NAME}</span>}
                  {isAdis && (
                    <span aria-hidden="true" className="text-line-strong">
                      ·
                    </span>
                  )}
                  {currentAge && (
                    <span className="font-medium text-sage">{currentAge}</span>
                  )}
                  <span aria-hidden="true" className="text-line-strong">
                    ·
                  </span>
                  <span className="tabular-nums">{timelineEntries.length} catatan</span>
                  {locatedEntries.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-line-strong">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab("map")}
                        className="inline-flex items-center gap-1 font-medium text-sage hover:underline tabular-nums"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        {locatedEntries.length} lokasi
                      </button>
                    </>
                  )}
                </>,
                isAdis ? DEFAULT_CHILD_PHOTO : undefined
              )}

              {renderCollapsibleTimeline()}
            </section>
          </>
        ) : activeTab === "map" ? (
          <section>
            {renderWorkspaceHeader(
              `Peta ${childSettings.childName}`,
              <>
                <span className="tabular-nums">{pinnedCount} titik di peta</span>
                {locatedCities.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-line-strong">
                      ·
                    </span>
                    <span className="tabular-nums">{locatedCities.length} kota</span>
                  </>
                )}
              </>,
              isAdis ? DEFAULT_CHILD_PHOTO : undefined
            )}

            <div ref={mapTopRef}>
              {MAPS_API_KEY && (
                <PlacesMapView
                  entries={filteredMapEntries}
                  childSettings={childSettings}
                  focusedEntryKey={focusedEntryKey}
                  canEdit={canEditCapsule}
                  onEditEntry={handleEditEntry}
                />
              )}
            </div>

            {locatedEntries.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3.5 mb-5">
                <div>
                  {locatedCities.length > 0 && (
                    <select
                      value={mapCityFilter}
                      onChange={(e) => setMapCityFilter(e.target.value)}
                      className="h-[38px] min-w-[152px] rounded-full border border-blush-border bg-white px-4 text-[13px] text-ink focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
                    >
                      <option value="Semua">Semua Kota</option>
                      {locatedCities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="relative flex-1 sm:flex-none min-w-[220px] sm:w-[270px]">
                  <Search className="w-4 h-4 text-ink-soft absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={mapSearch}
                    onChange={(e) => setMapSearch(e.target.value)}
                    placeholder="Cari tempat atau kota..."
                    className="w-full h-[38px] rounded-full border border-blush-border bg-white pl-10 pr-4 text-sm text-ink focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
                  />
                </div>
              </div>
            )}

            {filteredMapEntries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line-strong bg-white py-14 px-6 text-center">
                <p className="text-sm text-ink-muted mb-4">
                  {locatedEntries.length === 0
                    ? "Belum ada cerita yang diberi lokasi."
                    : "Tidak ada hasil."}
                </p>
                {locatedEntries.length === 0 ? (
                  canEditCapsule ? (
                    <button
                      type="button"
                      onClick={() =>
                        setEntryModal({ type: "story", item: null, defaultShowLocation: true })
                      }
                      className="h-10 px-4 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover"
                    >
                      Tulis Cerita + Lokasi
                    </button>
                  ) : null
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMapCityFilter("Semua");
                      setMapSearch("");
                    }}
                    className="h-10 px-4 rounded-lg border border-line-strong bg-white text-sm font-semibold text-ink hover:bg-surface-subtle"
                  >
                    Reset
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-white border border-blush-border/80 rounded-2xl divide-y divide-blush-border/60 overflow-hidden shadow-[0_1px_2px_rgba(29,36,33,0.03)]">
                {filteredMapEntries.map((entry) => {
                  const hasPin =
                    typeof entry.lat === "number" &&
                    Number.isFinite(entry.lat) &&
                    typeof entry.lng === "number" &&
                    Number.isFinite(entry.lng);
                  const placeTitle = entry.placeName || entry.city || "Lokasi";
                  const isFocused = focusedEntryKey === entry.key;

                  return (
                    <div
                      key={entry.key}
                      className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                        isFocused ? "bg-blush-soft/80" : "hover:bg-blush-soft/40"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (hasPin && MAPS_API_KEY) {
                            setFocusedEntryKey(entry.key);
                            mapTopRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            });
                          }
                        }}
                        className={`flex items-center gap-3 min-w-0 flex-1 text-left ${
                          hasPin && MAPS_API_KEY ? "cursor-pointer" : "cursor-default"
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                            isFocused
                              ? "bg-blush border-blush-accent text-blush-ink"
                              : "bg-sage-tint/80 border-sage-border text-sage"
                          }`}
                        >
                          <MapPin className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-ink truncate">
                            {placeTitle}
                          </div>
                          <div className="text-xs text-ink-muted truncate tabular-nums">
                            {[
                              entry.city && entry.city !== placeTitle ? entry.city : "",
                              formatDateIndo(entry.date),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                      </button>

                      {hasPin && MAPS_API_KEY && (
                        <button
                          type="button"
                          onClick={() => {
                            setFocusedEntryKey(entry.key);
                            mapTopRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            });
                          }}
                          className="h-8 px-3 rounded-full border border-blush-border bg-white text-[12px] font-semibold text-blush-ink hover:bg-blush-soft transition-colors whitespace-nowrap shrink-0"
                        >
                          Lihat pin
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : activeTab === "growth" ? (
          <section>
            {renderWorkspaceHeader(
              `Tumbuh ${childSettings.childName}`,
              <>
                {currentAge && <span className="font-medium text-sage">{currentAge}</span>}
                <span aria-hidden="true" className="text-line-strong">
                  ·
                </span>
                <span className="tabular-nums">{growthRecords.length} catatan</span>
              </>,
              isAdis ? DEFAULT_CHILD_PHOTO : undefined
            )}
            <GrowthView
              records={growthRecords}
              childSettings={childSettings}
              canEdit={canEditCapsule}
              onAdd={() => setGrowthModal({ open: true, item: null })}
              onEdit={(item) => setGrowthModal({ open: true, item })}
              onDelete={requestDeleteGrowth}
            />
          </section>
        ) : (
          <section className="max-w-[720px] mx-auto">
            {renderWorkspaceHeader("Keluarga")}

            <div className="flex flex-col gap-5">
              {/* Pasang sebagai Aplikasi (hidden inside native APK) */}
              {!isNativeApp() && <PWAInstallButton variant="card" />}

              {/* Profil Anak */}
              <div className="bg-white border border-line rounded-2xl p-6">
                <div className="flex items-center gap-4 mb-5">
                  {isAdis && !brokenImages[DEFAULT_CHILD_PHOTO] && (
                    <img
                      src={DEFAULT_CHILD_PHOTO}
                      alt={DEFAULT_CHILD_FULL_NAME}
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [DEFAULT_CHILD_PHOTO]: true,
                        }))
                      }
                      className="w-16 h-16 rounded-full object-cover object-[47%_54%] border border-line-strong shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <h2 className="font-editorial text-[21px] font-semibold leading-snug">
                      {isAdis ? DEFAULT_CHILD_FULL_NAME : "Profil Anak"}
                    </h2>
                    <p className="text-sm text-ink-muted">
                      {formatDateIndo(childSettings.birthDate)}
                      {currentDetailedAge ? (
                        <span className="text-sage font-medium">
                          {" "}
                          · {currentDetailedAge.full}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>
                <form onSubmit={handleSaveChildSettings} className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="set-child-name" className="text-[13px] font-semibold text-ink">
                        Nama Panggilan
                      </label>
                      <input
                        id="set-child-name"
                        required
                        disabled={!canManageCapsule}
                        maxLength={LIMITS.childNameMax}
                        value={draftChildName}
                        onChange={(e) => setDraftChildName(e.target.value)}
                        className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint disabled:bg-surface-subtle"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="set-birth-date" className="text-[13px] font-semibold text-ink">
                        Tanggal Lahir
                      </label>
                      <input
                        id="set-birth-date"
                        type="date"
                        required
                        disabled={!canManageCapsule}
                        value={draftBirthDate}
                        onChange={(e) => setDraftBirthDate(e.target.value)}
                        className="h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint disabled:bg-surface-subtle"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[13px] font-medium text-sage">{draftAge}</span>
                    {canManageCapsule && (
                      <button
                        type="submit"
                        className="h-10 px-4 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover"
                      >
                        Simpan
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Akses Edit (Owner / Super User only) */}
              {canManageCapsule && (
                <div className="bg-white border border-line rounded-2xl p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-5 h-5 text-sage" />
                    <h2 className="font-editorial text-[21px] font-semibold">Editor</h2>
                  </div>

                  <ul className="divide-y divide-line border border-line rounded-xl mb-4">
                    {activeCapsule.memberEmails.map((em) => {
                      const isSelf = em === user.email?.toLowerCase();
                      const isSuper = em === SUPER_USER_EMAIL.toLowerCase();
                      return (
                        <li
                          key={em}
                          className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
                        >
                          <span className="truncate text-ink">{em}</span>
                          {isSuper ? (
                            <span className="text-xs text-sage font-semibold shrink-0">
                              Super User
                            </span>
                          ) : isSelf ? (
                            <span className="text-xs text-ink-soft shrink-0">Kamu</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRemoveMemberEmail(em)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Cabut
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  <form onSubmit={handleInviteMember} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="Email Google"
                      className="flex-1 h-[42px] rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
                    />
                    <button
                      type="submit"
                      disabled={inviteBusy}
                      className="h-[42px] px-4 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Tambah</span>
                    </button>
                  </form>
                </div>
              )}

              {/* Akses Tamu (Owner / Super User only) */}
              {canManageCapsule && (
                <div className="bg-white border border-blush-border rounded-2xl p-6">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-5 h-5 text-blush-accent" />
                      <h2 className="font-editorial text-[21px] font-semibold">Akses Tamu</h2>
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                        guestConfigSaved
                          ? "bg-sage-tint text-sage"
                          : "bg-surface-subtle text-ink-muted"
                      }`}
                    >
                      {guestConfigSaved ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed mb-4">
                    Izinkan keluarga atau teman melihat diary secara{" "}
                    <span className="font-semibold text-ink">baca saja</span> tanpa login Google
                    menggunakan password khusus.
                  </p>

                  <form onSubmit={(e) => void handleSaveGuestConfig(e)} className="flex flex-col gap-4">
                    <label className="flex items-center gap-2.5 text-sm font-medium text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={guestEnabledDraft}
                        onChange={(e) => setGuestEnabledDraft(e.target.checked)}
                        className="rounded border-blush-border text-blush-accent focus:ring-blush"
                      />
                      <span>Aktifkan login tamu dengan password</span>
                    </label>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="guest-passcode" className="text-[13px] font-semibold text-ink">
                        Password Tamu
                      </label>
                      <div className="relative">
                        <input
                          id="guest-passcode"
                          type={showOwnerGuestPass ? "text" : "password"}
                          maxLength={64}
                          required={guestEnabledDraft}
                          minLength={guestEnabledDraft ? 4 : undefined}
                          value={guestPasscodeDraft}
                          onChange={(e) => setGuestPasscodeDraft(e.target.value)}
                          placeholder="Minimal 4 karakter"
                          className="w-full h-[42px] rounded-lg border border-blush-border bg-blush-soft/30 pl-3 pr-10 text-sm text-ink focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOwnerGuestPass((v) => !v)}
                          aria-label={showOwnerGuestPass ? "Sembunyikan password" : "Tampilkan password"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft hover:text-blush-ink p-1"
                        >
                          {showOwnerGuestPass ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[11.5px] text-ink-soft max-w-[360px]">
                        Mengganti password atau mematikan fitur akan otomatis mengeluarkan sesi tamu lama.
                      </p>
                      <button
                        type="submit"
                        disabled={guestConfigSaving}
                        className="h-10 px-4 rounded-lg bg-sage text-sm font-semibold text-white hover:bg-sage-hover disabled:opacity-60"
                      >
                        {guestConfigSaving ? "Menyimpan..." : "Simpan Akses Tamu"}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Super User Management Panel */}
              {isSuperUser && (
                <div className="bg-white border border-line rounded-2xl p-6">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                      <Shield className="w-5 h-5 text-sage" />
                      <h2 className="font-editorial text-[21px] font-semibold">Manajemen User</h2>
                    </div>
                    <span className="text-xs text-ink-muted tabular-nums">
                      {allUsers.length} akun
                    </span>
                  </div>

                  {allUsers.length === 0 ? (
                    <p className="text-sm text-ink-muted">Belum ada akun lain.</p>
                  ) : (
                    <ul className="divide-y divide-line border border-line rounded-xl">
                      {allUsers.map((u) => {
                        const isTargetSuper = u.email.toLowerCase() === SUPER_USER_EMAIL.toLowerCase();
                        const inCapsule = activeCapsule.memberEmails.includes(u.email.toLowerCase());
                        return (
                          <li
                            key={u.uid}
                            className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-ink truncate">
                                {u.displayName || u.email}
                              </div>
                              <div className="text-xs text-ink-muted truncate">
                                {u.email}
                                <span aria-hidden="true"> · </span>
                                <span
                                  className={
                                    u.role === "blocked" ? "text-danger font-medium" : "text-sage"
                                  }
                                >
                                  {isTargetSuper
                                    ? "Super User"
                                    : u.role === "blocked"
                                      ? "Diblokir"
                                      : inCapsule
                                        ? "Editor"
                                        : "Lihat saja"}
                                </span>
                              </div>
                            </div>

                            {!isTargetSuper && (
                              <div className="flex items-center gap-2 shrink-0">
                                {!inCapsule && u.role !== "blocked" ? (
                                  <button
                                    type="button"
                                    onClick={() => void addEmailToCapsule(u.email)}
                                    className="h-8 px-2.5 rounded-md border border-sage-border bg-sage-tint text-xs font-semibold text-sage-hover hover:bg-sage hover:text-white transition-colors"
                                  >
                                    Beri Akses Edit
                                  </button>
                                ) : inCapsule ? (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMemberEmail(u.email.toLowerCase())}
                                    className="h-8 px-2.5 rounded-md text-xs font-semibold text-ink-muted hover:bg-surface-subtle"
                                  >
                                    Cabut Edit
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleUserRole(
                                      u,
                                      u.role === "blocked" ? "member" : "blocked"
                                    )
                                  }
                                  className={`h-8 px-2.5 rounded-md text-xs font-semibold transition-colors ${
                                    u.role === "blocked"
                                      ? "border border-line-strong bg-white text-ink hover:bg-surface-subtle"
                                      : "text-danger hover:bg-danger-tint"
                                  }`}
                                >
                                  {u.role === "blocked" ? "Aktifkan" : "Blokir"}
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* Akun Saya */}
              <div className="bg-white border border-line rounded-2xl p-6">
                <h2 className="font-editorial text-[21px] font-semibold mb-4">Akun</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-y-2 gap-x-4 text-sm mb-5">
                  <dt className="text-ink-muted">Nama</dt>
                  <dd className="font-medium">{user.displayName || "-"}</dd>
                  <dt className="text-ink-muted">Email</dt>
                  <dd className="font-medium break-all">{user.email || "-"}</dd>
                  <dt className="text-ink-muted">Status</dt>
                  <dd className="font-medium text-sage">
                    {isSuperUser ? "Super User" : "Anggota"}
                  </dd>
                  <dt className="text-ink-muted">Sinkron</dt>
                  <dd className="font-medium tabular-nums">{formatTimestamp(lastSyncedAt)}</dd>
                </dl>
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="h-10 px-4 rounded-lg text-sm font-semibold text-danger hover:bg-danger-tint transition-colors"
                >
                  Keluar
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {user && (
        <footer className="hidden md:flex max-w-[1120px] w-full mx-auto px-5 pt-5 pb-10 border-t border-blush-border/70 text-xs text-ink-soft flex-wrap justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <img
              src={DEFAULT_CHILD_LOGO}
              alt={`Logo Cerita ${childSettings.childName}`}
              className="w-6 h-6 object-contain shrink-0"
            />
            <span>Cerita {childSettings.childName}</span>
          </span>
        </footer>
      )}

      {/* Centered Floating Glass Bottom Navigation (Mobile & Desktop) */}
      {user && activeCapsule && !isBlocked && (
        <nav
          aria-label="Navigasi"
          className={`fixed bottom-[calc(14px+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-[400px] lg:w-[30vw] lg:min-w-[340px] lg:max-w-[460px] rounded-full bg-white/65 backdrop-blur-xl backdrop-saturate-150 border border-white/80 ring-1 ring-blush-border/60 shadow-[0_14px_38px_-12px_rgba(38,24,30,0.22),inset_0_1px_0_rgba(255,255,255,0.88)] p-1.5 grid gap-1 ${
            isGuest ? "grid-cols-4 md:grid-cols-3" : "grid-cols-5 md:grid-cols-4"
          }`}
        >
          {(isGuest
            ? ([
                ["timeline", "Linimasa", BookOpen],
                ["map", "Peta", MapPin],
                ["growth", "Tumbuh", TrendingUp],
              ] as const)
            : ([
                ["timeline", "Linimasa", BookOpen],
                ["map", "Peta", MapPin],
                ["growth", "Tumbuh", TrendingUp],
                ["settings", "Keluarga", Settings],
              ] as const)
          ).map(([tabKey, label, Icon]) => {
            const isActive = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                aria-current={isActive ? "page" : undefined}
                className={`h-[46px] rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[10.5px] transition-all duration-200 ${
                  isActive
                    ? "bg-blush/85 text-blush-ink font-semibold shadow-[0_2px_10px_-4px_rgba(154,77,101,0.35),inset_0_1px_0_rgba(255,255,255,0.8)]"
                    : "text-ink-muted hover:text-blush-ink hover:bg-white/50 font-medium"
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] transition-transform ${isActive ? "scale-105" : ""}`}
                  strokeWidth={isActive ? 2.2 : 1.85}
                />
                <span className="leading-none truncate max-w-full px-0.5">{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void signOut(auth)}
            aria-label="Keluar"
            title="Keluar"
            className="md:hidden h-[46px] rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[10.5px] font-medium text-ink-muted hover:text-danger hover:bg-danger-tint/70 transition-all duration-200"
          >
            <LogOut className="w-[18px] h-[18px]" strokeWidth={1.85} />
            <span className="leading-none">Keluar</span>
          </button>
        </nav>
      )}

      {/* Story / Place Modal */}
      {entryModal && (
        <EntryModal
          type={entryModal.type}
          item={entryModal.item}
          childSettings={childSettings}
          mapsEnabled={Boolean(MAPS_API_KEY)}
          defaultShowLocation={entryModal.defaultShowLocation}
          onClose={() => setEntryModal(null)}
          onSave={handleSaveEntry}
        />
      )}

      {/* Growth Modal */}
      {growthModal?.open && (
        <GrowthModal
          item={growthModal.item}
          childSettings={childSettings}
          onClose={() => setGrowthModal(null)}
          onSave={handleSaveGrowth}
        />
      )}

      {/* Instagram Story Share Modal */}
      {shareEntry && (
        <StoryShareModal
          entry={shareEntry}
          childSettings={childSettings}
          onClose={() => setShareEntry(null)}
          onToast={pushToast}
        />
      )}

      {/* Timeline Collage Story Modal */}
      {collageModal && (
        <TimelineCollageModal
          entries={timelineEntries}
          childSettings={childSettings}
          initialMode={collageModal.mode}
          initialMonthKey={collageModal.monthKey}
          onClose={() => setCollageModal(null)}
          onToast={pushToast}
        />
      )}

      {/* Confirm Modal */}
      {confirmState && (
        <div
          className="fixed inset-0 z-50 bg-[#131A17]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !confirmBusy) setConfirmState(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-[400px] bg-white rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-line">
              <h2 className="font-editorial text-[20px] font-semibold text-ink">
                {confirmState.title}
              </h2>
            </div>
            <div className="px-6 py-5 text-sm text-ink-muted">{confirmState.message}</div>
            <div className="px-6 py-3.5 border-t border-line flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="h-10 px-4 rounded-lg border border-line-strong bg-white text-sm font-semibold text-ink hover:bg-surface-subtle"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => {
                  setConfirmBusy(true);
                  void confirmState.onConfirm().finally(() => {
                    setConfirmBusy(false);
                    setConfirmState(null);
                  });
                }}
                className="h-10 px-4 rounded-lg bg-danger text-sm font-semibold text-white hover:bg-[#963131] disabled:opacity-60"
              >
                {confirmBusy ? "..." : confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightbox(null);
          }}
          className="fixed inset-0 z-[70] bg-[#0F1412]/92 flex flex-col items-center justify-center p-5"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Tutup"
            className="fixed top-4 right-4 w-11 h-11 rounded-full border border-white/30 bg-white/10 text-white flex items-center justify-center hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>

          {lightbox.items.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={() =>
                  setLightbox((prev) =>
                    prev
                      ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length }
                      : null
                  )
                }
                className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full border border-white/25 bg-white/10 text-white flex items-center justify-center hover:bg-white/20"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={() =>
                  setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
                  )
                }
                className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full border border-white/25 bg-white/10 text-white flex items-center justify-center hover:bg-white/20"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <img
            src={lightbox.items[lightbox.index] || lightbox.items[0]}
            alt={lightbox.title}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[78vh] rounded-lg object-contain"
          />
          <div className="mt-3.5 text-sm text-[#E7EFEA] text-center max-w-[60ch]">
            <strong>{lightbox.title}</strong>
            {lightbox.subtitle ? ` · ${lightbox.subtitle}` : ""}
            {lightbox.items.length > 1 && (
              <span className="ml-2 text-xs text-white/70 tabular-nums">
                ({lightbox.index + 1}/{lightbox.items.length})
              </span>
            )}
          </div>
        </div>
      )}

      {/* Toast */}
      <div
        aria-live="polite"
        className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[80] flex flex-col gap-2 w-[min(92vw,360px)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-[10px] text-[13px] font-medium text-white shadow-lg text-center ${
              t.tone === "error" ? "bg-danger" : "bg-ink"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );

  if (MAPS_API_KEY) {
    return (
      <APIProvider
        apiKey={MAPS_API_KEY}
        language="id"
        region="ID"
        libraries={["marker", "places"]}
      >
        {content}
      </APIProvider>
    );
  }
  return content;
}
