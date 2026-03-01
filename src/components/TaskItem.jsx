import { useTodo } from '../store/TodoContext';
import './TaskItem.css';

export default function TaskItem({ task, onOpen }) {
  const { state, dispatch } = useTodo();

  const handleToggle = (e) => {
    e.stopPropagation();
    dispatch({ type: 'TOGGLE_TASK', payload: { id: task.id } });
  };

  const handleArchive = (e) => {
    e.stopPropagation();
    dispatch({ type: 'ARCHIVE_TASK', payload: { id: task.id } });
  };

  const handleUnarchive = (e) => {
    e.stopPropagation();
    // Prevent unarchiving a task if its group is archived — task would be invisible
    const group = state.groups.find((g) => g.id === task.groupId);
    if (group?.archived) {
      window.alert(`Restore the list "${group.name}" first to see this task.`);
      return;
    }
    dispatch({ type: 'UNARCHIVE_TASK', payload: { id: task.id } });
  };

  return (
    <div className={`task-item ${task.completed ? 'completed' : ''} ${task.archived ? 'archived' : ''}`}>
      <div className="task-row" onClick={() => onOpen()}>
        <button
          className={`task-checkbox ${task.completed ? 'checked' : ''}`}
          onClick={handleToggle}
          aria-label={task.completed ? 'Mark as incomplete' : 'Mark as complete'}
        >
          {task.completed && (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>

        <div className="task-content">
          <span className="task-title">{task.title}</span>
          <div className="task-meta">
            {task.photos.length > 0 && (
              <span className="task-photo-count">📷 {task.photos.length}</span>
            )}
            {task.notes && <span className="task-has-notes">📝</span>}
          </div>
        </div>

        <div className="task-actions">
          {task.archived ? (
            <button className="btn-unarchive" onClick={handleUnarchive} title="Restore">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </svg>
            </button>
          ) : (
            <button className="btn-archive" onClick={handleArchive} title="Archive">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="21 8 21 21 3 21 3 8" />
                <rect x="1" y="3" width="22" height="5" />
                <line x1="10" y1="12" x2="14" y2="12" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
