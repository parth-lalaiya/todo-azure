import { createContext, useContext, useReducer, useEffect, useRef, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { isAzureConfigured } from '../azure/authConfig';
import { fetchTasks, fetchGroups, updateTask as cosmosUpdateTask, updateGroup as cosmosUpdateGroup } from '../azure/cosmosService';
import { initBlobStorage, uploadPhoto, getPhotoUrl } from '../azure/blobService';

const TodoContext = createContext();

const defaultState = {
  groups: [],
  tasks: [],
  collectionId: null,
  activeGroupId: null,
  showArchived: false,
  azureReady: false,
  loading: true,
};

function todoReducer(state, action) {
  switch (action.type) {
    case 'INIT_STATE': {
      const fetchedGroups = action.payload.groups || [];
      const fetchedTasks = action.payload.tasks || [];

      // Merge any groups/tasks the user added locally while the fetch was
      // in progress, so they are not silently discarded.
      const fetchedGroupIds = new Set(fetchedGroups.map((g) => g.id));
      const fetchedTaskIds = new Set(fetchedTasks.map((t) => t.id));
      const localOnlyGroups = state.groups.filter((g) => !fetchedGroupIds.has(g.id));
      const localOnlyTasks = state.tasks.filter((t) => !fetchedTaskIds.has(t.id));

      const groups = [...fetchedGroups, ...localOnlyGroups];
      const tasks = [...fetchedTasks, ...localOnlyTasks];

      // Preserve user's active group selection if it's still valid in the
      // merged list.  Otherwise fall back to the first non-archived group.
      const firstActive = groups.find((g) => !g.archived);
      const keepActive = state.activeGroupId
        && groups.some((g) => g.id === state.activeGroupId && !g.archived);
      return {
        ...state,
        tasks,
        groups,
        collectionId: action.payload.collectionId || state.collectionId,
        activeGroupId: keepActive ? state.activeGroupId : (firstActive ? firstActive.id : null),
        loading: false,
        azureReady: action.payload.azureReady ?? false,
      };
    }

    case 'ADD_TASK': {
      const newTask = {
        id: uuidv4(),
        title: action.payload.title,
        notes: action.payload.notes || '',
        photos: action.payload.photos || [],
        groupId: action.payload.groupId || state.activeGroupId,
        collectionId: action.payload.collectionId || state.collectionId,
        completed: false,
        archived: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return { ...state, tasks: [newTask, ...state.tasks] };
    }

    case 'TOGGLE_TASK': {
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.payload.id
            ? { ...t, completed: !t.completed, updatedAt: new Date().toISOString() }
            : t
        ),
      };
    }

    case 'ARCHIVE_TASK': {
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.payload.id
            ? { ...t, archived: true, updatedAt: new Date().toISOString() }
            : t
        ),
      };
    }

    case 'UNARCHIVE_TASK': {
      return {
        ...state,
        tasks: state.tasks.map((t) => {
          if (t.id !== action.payload.id) return t;
          // Clear archivedByGroup so group-unarchive won't re-touch this task
          const { archivedByGroup, ...rest } = t;
          return { ...rest, archived: false, updatedAt: new Date().toISOString() };
        }),
      };
    }

    case 'UPDATE_TASK': {
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.payload.id
            ? { ...t, ...action.payload.updates, updatedAt: new Date().toISOString() }
            : t
        ),
      };
    }

    case 'ADD_PHOTO_TO_TASK': {
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.payload.taskId
            ? { ...t, photos: [...t.photos, action.payload.photo], updatedAt: new Date().toISOString() }
            : t
        ),
      };
    }

    case 'REMOVE_PHOTO_FROM_TASK': {
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.payload.taskId
            ? {
                ...t,
                photos: t.photos.filter((_, i) => i !== action.payload.photoIndex),
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
      };
    }

    case 'ADD_GROUP': {
      const newGroup = {
        id: uuidv4(),
        name: action.payload.name,
        icon: action.payload.icon || '📁',
        collectionId: action.payload.collectionId || state.collectionId,
        archived: false,
      };
      return {
        ...state,
        groups: [...state.groups, newGroup],
        // Auto-select new group if none is active, and switch away from archive view
        activeGroupId: state.activeGroupId || newGroup.id,
        showArchived: state.activeGroupId ? state.showArchived : false,
      };
    }

    case 'RENAME_GROUP': {
      return {
        ...state,
        groups: state.groups.map((g) =>
          g.id === action.payload.id ? { ...g, name: action.payload.name } : g
        ),
      };
    }

    case 'ARCHIVE_GROUP': {
      const groupId = action.payload.id;
      const updatedGroups = state.groups.map((g) =>
        g.id === groupId ? { ...g, archived: true } : g
      );
      // If viewing this group, switch to first non-archived group
      let newActiveId = state.activeGroupId;
      if (state.activeGroupId === groupId) {
        const firstActive = updatedGroups.find((g) => !g.archived);
        newActiveId = firstActive ? firstActive.id : null;
      }
      return {
        ...state,
        groups: updatedGroups,
        tasks: state.tasks.map((t) => {
          if (t.groupId !== groupId) return t;
          // Only archive non-archived tasks; mark them so unarchive knows which to restore
          if (!t.archived) {
            return { ...t, archived: true, archivedByGroup: groupId, updatedAt: new Date().toISOString() };
          }
          return t;
        }),
        activeGroupId: newActiveId,
      };
    }

    case 'UNARCHIVE_GROUP': {
      const groupId = action.payload.id;
      // Auto-select this group if nothing is active
      const newActiveId = state.activeGroupId || groupId;
      return {
        ...state,
        groups: state.groups.map((g) =>
          g.id === groupId ? { ...g, archived: false } : g
        ),
        // Only restore tasks that were archived BY this group, not individually archived ones
        tasks: state.tasks.map((t) => {
          if (t.groupId === groupId && t.archivedByGroup === groupId) {
            const { archivedByGroup, ...rest } = t;
            return { ...rest, archived: false, updatedAt: new Date().toISOString() };
          }
          return t;
        }),
        activeGroupId: newActiveId,
      };
    }

    case 'SET_ACTIVE_GROUP': {
      return { ...state, activeGroupId: action.payload.id, showArchived: false };
    }

    case 'TOGGLE_SHOW_ARCHIVED': {
      return { ...state, showArchived: !state.showArchived };
    }

    default:
      return state;
  }
}

// ── Azure sync middleware ──
// Serialises all Cosmos writes through a promise chain so concurrent syncs
// can never interleave (which would cause the older write to overwrite the
// newer one).  On unmount the pending debounce is flushed instead of
// cancelled, preventing silent data loss when the user navigates away.

function useAzureSync(state, prevStateRef) {
  const pendingSyncRef = useRef(null);
  const syncChainRef = useRef(Promise.resolve());
  // Stores the latest sync closure so the unmount effect can flush it
  const latestRunSyncRef = useRef(null);

  useEffect(() => {
    if (!state.azureReady || state.loading) return;

    // On first run after init, just establish the baseline — no sync needed
    if (prevStateRef.current === null) {
      prevStateRef.current = state;
      return;
    }

    // Clear any pending debounce timer
    if (pendingSyncRef.current) clearTimeout(pendingSyncRef.current);

    const runSync = () => {
      // Mark as consumed so the unmount effect won't double-fire
      latestRunSyncRef.current = null;

      // Capture the state snapshot this sync cycle will push to Cosmos.
      // The baseline is NOT advanced here — it moves inside the async
      // chain so that failed operations are automatically retried on the
      // next cycle.
      const snapshotState = state;

      // Build the async work for this sync cycle
      const syncChanges = async () => {
        const prev = prevStateRef.current;
        if (prev === snapshotState) return; // No real change

        let hasFailure = false;
        const ops = [];

        // ── Task sync (upsert for both new + changed — idempotent) ──
        for (const task of snapshotState.tasks) {
          const prevTask = prev.tasks.find((t) => t.id === task.id);
          if (!prevTask || prevTask.updatedAt !== task.updatedAt) {
            const { id, title, notes, photos, groupId, collectionId, completed, archived, archivedByGroup, createdAt, updatedAt } = task;
            const payload = { id, title, notes, photos, groupId, collectionId, completed, archived, archivedByGroup, createdAt, updatedAt };
            ops.push(
              cosmosUpdateTask(id, payload).catch((e) => {
                hasFailure = true;
                console.error(`Azure sync error (task ${task.id}):`, e);
              })
            );
          }
        }

        // ── Group sync (upsert for both new + changed — idempotent) ──
        for (const group of snapshotState.groups) {
          const prevGroup = prev.groups.find((g) => g.id === group.id);
          if (
            !prevGroup ||
            prevGroup.name !== group.name ||
            prevGroup.archived !== group.archived ||
            prevGroup.icon !== group.icon
          ) {
            // Build clean payload — strip Cosmos metadata (_rid, _self, etc.)
            const { id, name, icon, collectionId, archived } = group;
            const payload = { id, name, icon, collectionId, archived };
            ops.push(
              cosmosUpdateGroup(group.id, payload).catch((e) => {
                hasFailure = true;
                console.error(`Azure sync error (group ${group.id}):`, e);
              })
            );
          }
        }

        await Promise.all(ops);

        // Only advance the baseline when ALL operations succeeded.
        // If any failed, the baseline stays at prev so the next sync
        // cycle will re-detect and retry the failed items.
        if (!hasFailure) {
          prevStateRef.current = snapshotState;
        }
      };

      // Chain onto the previous sync so Cosmos writes never overlap
      syncChainRef.current = syncChainRef.current
        .then(syncChanges)
        .catch((e) => console.error('Azure sync batch error:', e));
    };

    // Store so the unmount effect can flush if the timer hasn't fired yet
    latestRunSyncRef.current = runSync;

    pendingSyncRef.current = setTimeout(runSync, 500);

    return () => {
      if (pendingSyncRef.current) clearTimeout(pendingSyncRef.current);
    };
  }, [state, prevStateRef]);

  // On unmount, flush any pending sync immediately instead of cancelling it.
  // This prevents data loss when the user navigates away right after an edit.
  useEffect(() => {
    return () => {
      if (pendingSyncRef.current) {
        clearTimeout(pendingSyncRef.current);
        pendingSyncRef.current = null;
      }
      if (latestRunSyncRef.current) {
        latestRunSyncRef.current();
      }
    };
  }, []);
}

export function TodoProvider({ children, collectionId }) {
  const [state, dispatch] = useReducer(todoReducer, { ...defaultState, collectionId });
  const prevStateRef = useRef(null);

  // Initialize from Azure — scoped to collectionId
  useEffect(() => {
    async function init() {
      if (isAzureConfigured()) {
        try {
          // Cosmos/Blob already initialized by CollectionContext
          // Fetch tasks and groups in parallel for faster loading
          const [tasks, groups] = await Promise.all([
            fetchTasks(collectionId).catch((e) => { console.error('Failed to fetch tasks:', e); return []; }),
            fetchGroups(collectionId).catch((e) => { console.error('Failed to fetch groups:', e); return []; }),
          ]);

          dispatch({
            type: 'INIT_STATE',
            payload: { tasks, groups, collectionId, azureReady: true },
          });

          // Set baseline to ONLY the fetched data so that any groups/tasks the
          // user added locally while the fetch was in-flight are detected as
          // "new" by the sync diff and written to Cosmos.  Without this, the
          // baseline would be set to the merged state (which includes local
          // items), and they would never be synced.
          prevStateRef.current = { tasks, groups };

          console.log(`✅ Loaded collection ${collectionId}`);
          return;
        } catch (e) {
          console.warn('⚠️ Azure fetch failed:', e.message);
        }
      }

      dispatch({
        type: 'INIT_STATE',
        payload: { tasks: [], groups: [], collectionId, azureReady: false },
      });
    }

    init();
  }, [collectionId]);

  // Azure background sync (manages its own prev-state tracking via prevStateRef)
  useAzureSync(state, prevStateRef);

  // Helper to upload photo to Blob Storage
  const uploadTaskPhoto = useCallback(async (file, onProgress) => {
    if (state.azureReady) {
      try {
        const result = await uploadPhoto(file, onProgress);
        const url = await getPhotoUrl(result.blobName);
        return { name: result.name, blobName: result.blobName, url };
      } catch (e) {
        console.error('Blob upload failed:', e);
        throw e;
      }
    }
    throw new Error('Azure not ready — cannot upload photos');
  }, [state.azureReady]);

  return (
    <TodoContext.Provider value={{ state, dispatch, uploadTaskPhoto }}>
      {children}
    </TodoContext.Provider>
  );
}

export function useTodo() {
  const context = useContext(TodoContext);
  if (!context) throw new Error('useTodo must be used within TodoProvider');
  return context;
}
