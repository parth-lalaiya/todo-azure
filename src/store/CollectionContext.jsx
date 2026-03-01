import { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import { isAzureConfigured } from '../azure/authConfig';
import { initCosmos, fetchCollections, createCollection as cosmosCreateCollection, updateCollection as cosmosUpdateCollection } from '../azure/cosmosService';
import { initBlobStorage } from '../azure/blobService';

const CollectionContext = createContext();

// ── Simple password hashing (SHA-256) ──
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ── URL slug helpers ──
function toSlug(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function getHashSlug() {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h || null;
}

function setHashSlug(slug) {
  window.location.hash = slug ? `/${slug}` : '';
}

function clearHash() {
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

const defaultState = {
  collections: [],
  activeCollectionId: null,
  azureReady: false,
  loading: true,
};

function collectionReducer(state, action) {
  switch (action.type) {
    case 'INIT': {
      return {
        ...state,
        collections: action.payload.collections || [],
        loading: false,
        azureReady: action.payload.azureReady ?? false,
      };
    }

    case 'ADD_COLLECTION': {
      return {
        ...state,
        collections: [action.payload, ...state.collections],
      };
    }

    case 'ARCHIVE_COLLECTION': {
      if (state.activeCollectionId === action.payload.id) {
        clearHash();
      }
      return {
        ...state,
        collections: state.collections.map((c) =>
          c.id === action.payload.id ? { ...c, archived: true, archivedAt: new Date().toISOString() } : c
        ),
        activeCollectionId: state.activeCollectionId === action.payload.id ? null : state.activeCollectionId,
      };
    }

    case 'UNARCHIVE_COLLECTION': {
      return {
        ...state,
        collections: state.collections.map((c) =>
          c.id === action.payload.id ? { ...c, archived: false, archivedAt: null } : c
        ),
      };
    }

    case 'ENTER_COLLECTION': {
      const col = state.collections.find((c) => c.id === action.payload.id);
      if (!col || col.archived) return state; // prevent entering archived collections
      setHashSlug(col.id);
      return { ...state, activeCollectionId: action.payload.id };
    }

    case 'EXIT_COLLECTION': {
      clearHash();
      return { ...state, activeCollectionId: null };
    }

    default:
      return state;
  }
}

export function CollectionProvider({ children }) {
  const [state, dispatch] = useReducer(collectionReducer, { ...defaultState });

  // Initialize Azure + fetch collections, then restore from URL hash
  useEffect(() => {
    async function init() {
      if (isAzureConfigured()) {
        try {
          initCosmos();
          initBlobStorage();
          let collections = [];
          try { collections = await fetchCollections(); } catch (e) { console.error('Failed to fetch collections:', e); }
          dispatch({ type: 'INIT', payload: { collections, azureReady: true } });
          // Restore active collection from URL hash
          const slug = getHashSlug();
          if (slug) {
            const match = collections.find((c) => c.id === slug && !c.archived);
            if (match) {
              dispatch({ type: 'ENTER_COLLECTION', payload: { id: match.id } });
            } else {
              clearHash(); // stale hash, remove it
            }
          }
          console.log('✅ Collections loaded from Azure');
          return;
        } catch (e) {
          console.warn('⚠️ Azure connection failed:', e.message);
        }
      }
      dispatch({ type: 'INIT', payload: { collections: [], azureReady: false } });
    }
    init();
  }, []);

  // Create a new collection (slug from name = id)
  const addCollection = useCallback(async ({ name, icon, color, password }) => {
    const slug = toSlug(name);
    if (!slug) throw new Error('Invalid collection name');
    // Check for duplicate slug
    if (state.collections.some((c) => c.id === slug)) {
      throw new Error('A collection with this name already exists');
    }
    const passwordHash = await hashPassword(password);
    const collection = {
      id: slug,
      name,
      icon: icon || '📋',
      color: color || '#4A90D9',
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_COLLECTION', payload: collection });
    if (state.azureReady) {
      try { await cosmosCreateCollection(collection); } catch (e) { console.error('Failed to create collection:', e); }
    }
    return collection;
  }, [state.azureReady, state.collections]);

  // Archive collection (soft-delete — data is preserved)
  const archiveCollection = useCallback(async (id) => {
    dispatch({ type: 'ARCHIVE_COLLECTION', payload: { id } });
    if (state.azureReady) {
      try { await cosmosUpdateCollection(id, { archived: true, archivedAt: new Date().toISOString() }); } catch (e) { console.error('Failed to archive collection:', e); }
    }
  }, [state.azureReady]);

  // Unarchive collection
  const unarchiveCollection = useCallback(async (id) => {
    dispatch({ type: 'UNARCHIVE_COLLECTION', payload: { id } });
    if (state.azureReady) {
      try { await cosmosUpdateCollection(id, { archived: false, archivedAt: null }); } catch (e) { console.error('Failed to unarchive collection:', e); }
    }
  }, [state.azureReady]);

  // Verify password
  const verifyPassword = useCallback(async (collectionId, password) => {
    const collection = state.collections.find((c) => c.id === collectionId);
    if (!collection) return false;
    const hash = await hashPassword(password);
    return hash === collection.passwordHash;
  }, [state.collections]);

  // Enter collection (after password verified)
  const enterCollection = useCallback((id) => {
    dispatch({ type: 'ENTER_COLLECTION', payload: { id } });
  }, []);

  // Exit back to collections list
  const exitCollection = useCallback(() => {
    dispatch({ type: 'EXIT_COLLECTION' });
  }, []);

  const activeCollection = state.collections.find((c) => c.id === state.activeCollectionId && !c.archived) || null;

  return (
    <CollectionContext.Provider value={{
      state,
      activeCollection,
      addCollection,
      archiveCollection,
      unarchiveCollection,
      verifyPassword,
      enterCollection,
      exitCollection,
    }}>
      {children}
    </CollectionContext.Provider>
  );
}

export function useCollections() {
  const context = useContext(CollectionContext);
  if (!context) throw new Error('useCollections must be used within CollectionProvider');
  return context;
}
