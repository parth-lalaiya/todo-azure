import { useState, useCallback, useEffect, lazy, Suspense } from 'react'
import { CollectionProvider, useCollections } from './store/CollectionContext'
import { TodoProvider } from './store/TodoContext'
import CollectionsPage from './components/CollectionsPage'
import './App.css'

// Lazy-load components only needed after entering a collection
const Sidebar = lazy(() => import('./components/Sidebar'))
const TaskList = lazy(() => import('./components/TaskList'))

function AppContent() {
  const { activeCollection } = useCollections();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const toggleSidebar = useCallback(() => setSidebarOpen((v) => !v), []);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  // Auto-open sidebar whenever a collection becomes active
  useEffect(() => {
    if (activeCollection) {
      setSidebarOpen(true);
    }
  }, [activeCollection?.id]);

  if (!activeCollection) {
    return <CollectionsPage />;
  }

  return (
    <TodoProvider collectionId={activeCollection.id} key={activeCollection.id}>
      <div className="app-layout">
        {/* Mobile hamburger */}
        <button className="mobile-menu-btn" onClick={toggleSidebar} aria-label="Toggle menu">
          <span className="hamburger-line" />
          <span className="hamburger-line" />
          <span className="hamburger-line" />
        </button>

        {/* Sidebar overlay backdrop (mobile) */}
        {sidebarOpen && <div className="sidebar-backdrop" onClick={closeSidebar} />}

        <Suspense fallback={null}>
          <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />
          <TaskList />
        </Suspense>
      </div>
    </TodoProvider>
  );
}

function App() {
  return (
    <CollectionProvider>
      <AppContent />
    </CollectionProvider>
  )
}

export default App

