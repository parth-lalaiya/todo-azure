import { useState, useRef } from 'react';
import { useTodo } from '../store/TodoContext';
import { getPhotoSrc } from '../azure/blobService';
import './AddTask.css';

export default function AddTask() {
  const { state, dispatch, uploadTaskPhoto } = useTodo();
  const [isExpanded, setIsExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState([]);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Don't render if no active group (prevents creating orphaned tasks)
  if (!state.activeGroupId) return null;

  const handleAddPhoto = (e) => {
    const files = Array.from(e.target.files);
    files.forEach((file) => {
      if (file.type.startsWith('image/')) {
        // Show local preview immediately
        const previewUrl = URL.createObjectURL(file);
        setPhotos((prev) => [...prev, { name: file.name, preview: previewUrl }]);
        setPendingFiles((prev) => [...prev, file]);
      }
    });
    e.target.value = '';
  };

  const removePhoto = (index) => {
    // Revoke object URL to prevent memory leak
    const photo = photos[index];
    if (photo?.preview) URL.revokeObjectURL(photo.preview);
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!title.trim() || uploading) return;
    setUploading(true);
    try {
      // Upload photos with allSettled so one failure doesn't block the task
      const results = await Promise.allSettled(
        pendingFiles.map((file) => uploadTaskPhoto(file))
      );
      const uploadedPhotos = results
        .filter((r) => r.status === 'fulfilled')
        .map((r) => r.value);
      const failedCount = results.filter((r) => r.status === 'rejected').length;

      dispatch({
        type: 'ADD_TASK',
        payload: {
          title: title.trim(),
          notes: notes.trim(),
          photos: uploadedPhotos,
          groupId: state.activeGroupId,
        },
      });
      if (failedCount > 0) {
        console.warn(`${failedCount} photo(s) failed to upload`);
      }
      // Revoke all preview URLs
      photos.forEach((p) => p.preview && URL.revokeObjectURL(p.preview));
      setTitle('');
      setNotes('');
      setPhotos([]);
      setPendingFiles([]);
      setIsExpanded(false);
    } catch (e) {
      console.error('Failed to add task:', e);
    } finally {
      setUploading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!uploading) handleSubmit();
    }
    if (e.key === 'Escape') {
      setIsExpanded(false);
    }
  };

  return (
    <div className={`add-task ${isExpanded ? 'expanded' : ''}`}>
      <div className="add-task-main" onClick={() => !isExpanded && setIsExpanded(true)}>
        <span className="add-task-icon">+</span>
        <input
          className="add-task-input"
          placeholder="Add a task"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onFocus={() => setIsExpanded(true)}
          onKeyDown={handleKeyDown}
        />
      </div>

      {isExpanded && (
        <div className="add-task-details">
          <textarea
            className="add-task-notes"
            placeholder="Add notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />

          {photos.length > 0 && (
            <div className="add-task-photos">
              {photos.map((photo, index) => (
                <div key={index} className="photo-thumbnail">
                  <img src={photo.preview || getPhotoSrc(photo)} alt={photo.name} />
                  <button className="photo-remove" onClick={() => removePhoto(index)}>✕</button>
                </div>
              ))}
            </div>
          )}

          <div className="add-task-actions">
            <button
              className="btn-attach"
              onClick={() => fileInputRef.current?.click()}
              title="Add photo"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
              <span>Photo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={handleAddPhoto}
            />
            <div className="add-task-right-actions">
              <button className="btn-cancel-task" onClick={() => { photos.forEach((p) => p.preview && URL.revokeObjectURL(p.preview)); setIsExpanded(false); setTitle(''); setNotes(''); setPhotos([]); setPendingFiles([]); }}>
                Cancel
              </button>
              <button
                className="btn-add-task"
                onClick={handleSubmit}
                disabled={!title.trim() || uploading}
              >
                {uploading ? 'Adding...' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
