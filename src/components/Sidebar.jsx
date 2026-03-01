import { useState } from 'react';
import { useTodo } from '../store/TodoContext';
import { useCollections } from '../store/CollectionContext';
import './Sidebar.css';

const GROUP_ICONS = ['📋', '📁', '🏠', '💼', '🎯', '🛒', '❤️', '⭐', '🎓', '🏋️'];

export default function Sidebar({ isOpen, onClose }) {
  const { state, dispatch } = useTodo();
  const { activeCollection, exitCollection } = useCollections();
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('📁');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [showArchivedGroups, setShowArchivedGroups] = useState(false);

  const handleAddGroup = () => {
    if (newName.trim()) {
      dispatch({ type: 'ADD_GROUP', payload: { name: newName.trim(), icon: selectedIcon } });
      setNewName('');
      setSelectedIcon('📁');
      setIsAdding(false);
    }
  };

  const handleRename = (id) => {
    if (editName.trim()) {
      dispatch({ type: 'RENAME_GROUP', payload: { id, name: editName.trim() } });
    }
    // Always exit edit mode (restores original name if input was empty)
    setEditingId(null);
    setEditName('');
  };

  const handleArchiveGroup = (e, groupId) => {
    e.stopPropagation();
    const group = state.groups.find((g) => g.id === groupId);
    const taskCount = state.tasks.filter((t) => t.groupId === groupId && !t.archived).length;
    const msg = taskCount > 0
      ? `Archive "${group?.name}"? This will also archive ${taskCount} task${taskCount !== 1 ? 's' : ''} in this list.`
      : `Archive "${group?.name}"?`;
    if (window.confirm(msg)) {
      dispatch({ type: 'ARCHIVE_GROUP', payload: { id: groupId } });
    }
  };

  const handleUnarchiveGroup = (e, groupId) => {
    e.stopPropagation();
    dispatch({ type: 'UNARCHIVE_GROUP', payload: { id: groupId } });
  };

  const getTaskCount = (groupId) => {
    return state.tasks.filter((t) => t.groupId === groupId && !t.archived).length;
  };

  const activeGroups = state.groups.filter((g) => !g.archived);
  const archivedGroups = state.groups.filter((g) => g.archived);

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      <div className="sidebar-header">
        <button className="btn-back-collections" onClick={() => { exitCollection(); onClose?.(); }} title="Back to Collections">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Collections
        </button>
        <div className="sidebar-logo">
          <span className="sidebar-collection-icon">{activeCollection?.icon}</span>
          <span>{activeCollection?.name || 'To Do'}</span>
        </div>
        <button className="btn-close-sidebar" onClick={onClose} aria-label="Close sidebar">✕</button>
      </div>

      <nav className="sidebar-nav">
        <ul className="group-list">
          {activeGroups.map((group) => (
            <li
              key={group.id}
              className={`group-item ${state.activeGroupId === group.id ? 'active' : ''}`}
              onClick={() => { dispatch({ type: 'SET_ACTIVE_GROUP', payload: { id: group.id } }); onClose?.(); }}
            >
              {editingId === group.id ? (
                <div className="group-edit" onClick={(e) => e.stopPropagation()}>
                  <input
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRename(group.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    onBlur={() => handleRename(group.id)}
                  />
                </div>
              ) : (
                <>
                  <span className="group-icon">{group.icon}</span>
                  <span
                    className="group-name"
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingId(group.id);
                      setEditName(group.name);
                    }}
                  >
                    {group.name}
                  </span>
                  <span className="group-count">{getTaskCount(group.id) || ''}</span>
                  <button className="btn-archive-group" onClick={(e) => handleArchiveGroup(e, group.id)} title="Archive list">
                    📦
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </nav>

      {isAdding ? (
        <div className="add-group-form">
          <div className="icon-picker">
            {GROUP_ICONS.map((icon) => (
              <button
                key={icon}
                className={`icon-btn ${selectedIcon === icon ? 'selected' : ''}`}
                onClick={() => setSelectedIcon(icon)}
              >
                {icon}
              </button>
            ))}
          </div>
          <div className="add-group-input-row">
            <input
              autoFocus
              placeholder="Group name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddGroup();
                if (e.key === 'Escape') setIsAdding(false);
              }}
            />
            <button className="btn-confirm" onClick={handleAddGroup}>✓</button>
            <button className="btn-cancel" onClick={() => setIsAdding(false)}>✕</button>
          </div>
        </div>
      ) : (
        <button className="add-group-btn" onClick={() => setIsAdding(true)}>
          <span className="plus-icon">+</span>
          <span>New group</span>
        </button>
      )}

      <div className="sidebar-footer">
        <button
          className={`archive-toggle ${state.showArchived ? 'active' : ''}`}
          onClick={() => { dispatch({ type: 'TOGGLE_SHOW_ARCHIVED' }); onClose?.(); }}
        >
          <span className="archive-icon">📦</span>
          <span>Archived Tasks</span>
        </button>

        {archivedGroups.length > 0 && (
          <>
            <button
              className={`archive-toggle ${showArchivedGroups ? 'active' : ''}`}
              onClick={() => setShowArchivedGroups(!showArchivedGroups)}
            >
              <span className="archive-icon">📁</span>
              <span>Archived Lists ({archivedGroups.length})</span>
              <span className="toggle-chevron">{showArchivedGroups ? '▾' : '▸'}</span>
            </button>
            {showArchivedGroups && (
              <ul className="archived-group-list">
                {archivedGroups.map((group) => (
                  <li key={group.id} className="group-item archived-group-item">
                    <span className="group-icon">{group.icon}</span>
                    <span className="group-name">{group.name}</span>
                    <button
                      className="btn-unarchive-group"
                      onClick={(e) => handleUnarchiveGroup(e, group.id)}
                      title="Restore list"
                    >
                      ↩
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
