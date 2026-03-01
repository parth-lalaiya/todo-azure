import { useState, useRef, useEffect } from 'react';
import { useTodo } from '../store/TodoContext';
import { getPhotoSrc } from '../azure/blobService';
import SmartNotes from './SmartNotes';
import './TaskDetailModal.css';

export default function TaskDetailModal({ task, onClose }) {
  const { state, dispatch, uploadTaskPhoto } = useTodo();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editNotes, setEditNotes] = useState(task.notes);
  const [viewingPhoto, setViewingPhoto] = useState(null);
  const [uploading, setUploading] = useState([]); // Array of { id, name, progress }
  const fileInputRef = useRef(null);
  const modalRef = useRef(null);

  // Reset photo viewer if viewed photo was removed
  useEffect(() => {
    if (viewingPhoto !== null && viewingPhoto >= task.photos.length) {
      setViewingPhoto(task.photos.length > 0 ? task.photos.length - 1 : null);
    }
  }, [task.photos.length, viewingPhoto]);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        if (viewingPhoto !== null) setViewingPhoto(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, viewingPhoto]);

  // Close on backdrop click
  const handleBackdropClick = (e) => {
    if (e.target === modalRef.current) onClose();
  };

  const group = state.groups.find((g) => g.id === task.groupId);

  const handleToggle = () => {
    dispatch({ type: 'TOGGLE_TASK', payload: { id: task.id } });
  };

  const handleArchive = () => {
    dispatch({ type: 'ARCHIVE_TASK', payload: { id: task.id } });
    onClose();
  };

  const handleUnarchive = () => {
    // Prevent unarchiving a task if its group is archived — task would be invisible
    if (group?.archived) {
      window.alert(`Restore the list "${group.name}" first to see this task.`);
      return;
    }
    dispatch({ type: 'UNARCHIVE_TASK', payload: { id: task.id } });
  };

  const handleSave = () => {
    dispatch({
      type: 'UPDATE_TASK',
      payload: {
        id: task.id,
        updates: { title: editTitle.trim() || task.title, notes: editNotes.trim() },
      },
    });
    setIsEditing(false);
  };

  const handleAddPhoto = async (e) => {
    const files = Array.from(e.target.files);
    for (const file of files) {
      if (file.type.startsWith('image/')) {
        const uploadId = Date.now() + '-' + file.name;
        setUploading((prev) => [...prev, { id: uploadId, name: file.name, progress: 0 }]);
        try {
          const photo = await uploadTaskPhoto(file, ({ loadedBytes, totalBytes }) => {
            const pct = totalBytes > 0 ? Math.round((loadedBytes / totalBytes) * 100) : 0;
            setUploading((prev) =>
              prev.map((u) => (u.id === uploadId ? { ...u, progress: Math.min(pct, 100) } : u))
            );
          });
          dispatch({
            type: 'ADD_PHOTO_TO_TASK',
            payload: { taskId: task.id, photo },
          });
        } catch (err) {
          console.error('Photo upload failed:', err);
        } finally {
          setUploading((prev) => prev.filter((u) => u.id !== uploadId));
        }
      }
    }
    e.target.value = '';
  };

  const handleRemovePhoto = (index) => {
    dispatch({ type: 'REMOVE_PHOTO_FROM_TASK', payload: { taskId: task.id, photoIndex: index } });
  };

  const formatDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <div className="modal-backdrop" ref={modalRef} onClick={handleBackdropClick}>
      <div className="modal-panel">
        {/* Header */}
        <div className="modal-header">
          <div className="modal-header-left">
            {group && (
              <span className="modal-group-badge">{group.icon} {group.name}</span>
            )}
          </div>
          <button className="modal-close-btn" onClick={onClose} title="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Status & Title */}
          <div className="modal-title-row">
            <button
              className={`modal-checkbox ${task.completed ? 'checked' : ''}`}
              onClick={handleToggle}
              aria-label={task.completed ? 'Mark as incomplete' : 'Mark as complete'}
            >
              {task.completed && (
                <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                  <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>

            {isEditing ? (
              <input
                autoFocus
                className="modal-edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                  if (e.key === 'Escape') setIsEditing(false);
                }}
              />
            ) : (
              <h2
                className={`modal-task-title ${task.completed ? 'completed' : ''}`}
                onClick={() => { if (!task.archived) { setIsEditing(true); setEditTitle(task.title); setEditNotes(task.notes); } }}
              >
                {task.title}
              </h2>
            )}
          </div>

          {/* Notes */}
          <div className="modal-notes-section">
            <h3 className="modal-section-label">Notes</h3>
            {isEditing ? (
              <textarea
                className="modal-edit-notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Add notes..."
                rows={4}
              />
            ) : (
              <SmartNotes
                text={task.notes}
                className={`modal-notes ${!task.notes ? 'empty' : ''}`}
                onClick={() => { if (!task.archived) { setIsEditing(true); setEditTitle(task.title); setEditNotes(task.notes); } }}
              />
            )}
            {isEditing && (
              <div className="modal-edit-actions">
                <button className="btn-modal-save" onClick={handleSave}>Save</button>
                <button className="btn-modal-cancel" onClick={() => setIsEditing(false)}>Cancel</button>
              </div>
            )}
          </div>

          {/* Photos */}
          <div className="modal-photos-section">
            <div className="modal-section-header">
              <h3 className="modal-section-label">
                Photos {task.photos.length > 0 && <span className="photo-count">({task.photos.length})</span>}
              </h3>
              {!task.archived && (
                <>
                  <button className="btn-modal-add-photo" onClick={() => fileInputRef.current?.click()}>
                    + Add Photo
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={handleAddPhoto}
                  />
                </>
              )}
            </div>

            {task.photos.length > 0 ? (
              <div className="modal-photo-grid">
                {task.photos.map((photo, index) => (
                  <div key={index} className="modal-photo-card" onClick={() => setViewingPhoto(index)}>
                    <img src={getPhotoSrc(photo)} alt={photo.name} />
                    {!task.archived && (
                      <button
                        className="modal-photo-remove"
                        onClick={(e) => { e.stopPropagation(); handleRemovePhoto(index); }}
                        title="Remove photo"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
                {uploading.map((u) => (
                  <div key={u.id} className="modal-photo-card uploading-card">
                    <div className="upload-placeholder">
                      <div className="upload-spinner" />
                      <span className="upload-file-name">{u.name.length > 12 ? u.name.slice(0, 12) + '…' : u.name}</span>
                      <div className="upload-progress-bar">
                        <div className="upload-progress-fill" style={{ width: `${u.progress}%` }} />
                      </div>
                      <span className="upload-percent">{u.progress}%</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : uploading.length > 0 ? (
              <div className="modal-photo-grid">
                {uploading.map((u) => (
                  <div key={u.id} className="modal-photo-card uploading-card">
                    <div className="upload-placeholder">
                      <div className="upload-spinner" />
                      <span className="upload-file-name">{u.name.length > 12 ? u.name.slice(0, 12) + '…' : u.name}</span>
                      <div className="upload-progress-bar">
                        <div className="upload-progress-fill" style={{ width: `${u.progress}%` }} />
                      </div>
                      <span className="upload-percent">{u.progress}%</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="modal-no-photos">
                <span className="no-photos-icon">📷</span>
                <span>No photos attached</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <div className="modal-footer-info">
            <span className="modal-date">Created {formatDate(task.createdAt)}</span>
            {task.updatedAt !== task.createdAt && (
              <span className="modal-date">· Updated {formatDate(task.updatedAt)}</span>
            )}
          </div>
          <div className="modal-footer-actions">
            {task.archived ? (
              <button className="btn-modal-unarchive" onClick={handleUnarchive}>
                ↩ Restore
              </button>
            ) : (
              <button className="btn-modal-archive" onClick={handleArchive}>
                <span className="archive-icon">📦</span> Archive
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full-screen photo viewer */}
      {viewingPhoto !== null && (
        <div className="photo-viewer-overlay" onClick={() => setViewingPhoto(null)}>
          <div className="photo-viewer-content" onClick={(e) => e.stopPropagation()}>
            <button className="photo-viewer-close" onClick={() => setViewingPhoto(null)}>✕</button>
            <img
              src={getPhotoSrc(task.photos[viewingPhoto])}
              alt={task.photos[viewingPhoto]?.name}
            />
            <div className="photo-viewer-nav">
              <button
                className="photo-nav-btn"
                disabled={viewingPhoto === 0}
                onClick={() => setViewingPhoto(viewingPhoto - 1)}
              >
                ‹
              </button>
              <span className="photo-viewer-counter">
                {viewingPhoto + 1} / {task.photos.length}
              </span>
              <button
                className="photo-nav-btn"
                disabled={viewingPhoto === task.photos.length - 1}
                onClick={() => setViewingPhoto(viewingPhoto + 1)}
              >
                ›
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
