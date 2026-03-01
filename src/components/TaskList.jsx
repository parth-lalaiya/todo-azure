import { useState } from 'react';
import { useTodo } from '../store/TodoContext';
import AddTask from './AddTask';
import TaskItem from './TaskItem';
import TaskDetailModal from './TaskDetailModal';
import './TaskList.css';

export default function TaskList() {
  const { state } = useTodo();
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const activeGroup = state.groups.find((g) => g.id === state.activeGroupId);

  let tasks;
  if (state.showArchived) {
    tasks = state.tasks.filter((t) => t.archived);
  } else {
    tasks = state.tasks.filter(
      (t) => t.groupId === state.activeGroupId && !t.archived
    );
  }

  const activeTasks = tasks.filter((t) => !t.completed);
  const completedTasks = tasks.filter((t) => t.completed);

  const today = new Date();
  const greeting = today.getHours() < 12 ? 'Good morning' : today.getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const dateStr = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const selectedTask = state.tasks.find((t) => t.id === selectedTaskId) || null;

  // No active group (none created yet or all archived)
  if (!state.showArchived && !activeGroup && !state.loading) {
    return (
      <main className="task-list-container">
        <div className="task-list-header">
          <h1 className="task-list-title">Welcome</h1>
          <p className="task-list-subtitle">{greeting} — {dateStr}</p>
        </div>
        <div className="task-list-empty">
          <div className="empty-illustration">
            <svg width="120" height="120" viewBox="0 0 120 120" fill="none">
              <circle cx="60" cy="60" r="50" fill="#f3e8ff" />
              <rect x="35" y="30" width="50" height="60" rx="6" fill="#fff" stroke="#8B5CF6" strokeWidth="2" />
              <line x1="45" y1="48" x2="75" y2="48" stroke="#e9d5ff" strokeWidth="2" strokeLinecap="round" />
              <line x1="45" y1="58" x2="70" y2="58" stroke="#e9d5ff" strokeWidth="2" strokeLinecap="round" />
              <line x1="45" y1="68" x2="65" y2="68" stroke="#e9d5ff" strokeWidth="2" strokeLinecap="round" />
              <circle cx="40" cy="48" r="2.5" fill="#8B5CF6" />
              <circle cx="40" cy="58" r="2.5" fill="#8B5CF6" />
              <circle cx="40" cy="68" r="2.5" fill="#8B5CF6" />
            </svg>
          </div>
          <p className="empty-text">Create your first list in the sidebar to get started!</p>
        </div>
      </main>
    );
  }

  return (
    <main className="task-list-container">
      <div className="task-list-header">
        {state.showArchived ? (
          <>
            <h1 className="task-list-title">
              <span className="title-icon">📦</span>
              Archived Tasks
            </h1>
            <p className="task-list-subtitle">{tasks.length} archived task{tasks.length !== 1 ? 's' : ''}</p>
          </>
        ) : (
          <>
            <h1 className="task-list-title">
              <span className="title-icon">{activeGroup?.icon}</span>
              {activeGroup?.name}
            </h1>
            <p className="task-list-subtitle">{greeting} — {dateStr}</p>
          </>
        )}
      </div>

      {state.loading && (
        <div className="loading-banner">Loading from Azure...</div>
      )}

      {!state.showArchived && <AddTask />}

      <div className="task-list">
        {activeTasks.length === 0 && completedTasks.length === 0 && (
          <div className="task-list-empty">
            <div className="empty-illustration">
              <svg width="120" height="120" viewBox="0 0 120 120" fill="none">
                <circle cx="60" cy="60" r="50" fill="#f3e8ff" />
                <rect x="35" y="30" width="50" height="60" rx="6" fill="#fff" stroke="#8B5CF6" strokeWidth="2" />
                <line x1="45" y1="48" x2="75" y2="48" stroke="#e9d5ff" strokeWidth="2" strokeLinecap="round" />
                <line x1="45" y1="58" x2="70" y2="58" stroke="#e9d5ff" strokeWidth="2" strokeLinecap="round" />
                <line x1="45" y1="68" x2="65" y2="68" stroke="#e9d5ff" strokeWidth="2" strokeLinecap="round" />
                <circle cx="40" cy="48" r="2.5" fill="#8B5CF6" />
                <circle cx="40" cy="58" r="2.5" fill="#8B5CF6" />
                <circle cx="40" cy="68" r="2.5" fill="#8B5CF6" />
              </svg>
            </div>
            <p className="empty-text">
              {state.showArchived ? 'No archived tasks' : 'No tasks yet. Add one above!'}
            </p>
          </div>
        )}

        {activeTasks.map((task) => (
          <TaskItem key={task.id} task={task} onOpen={() => setSelectedTaskId(task.id)} />
        ))}

        {completedTasks.length > 0 && (
          <div className="completed-section">
            <h3 className="completed-header">
              Completed
              <span className="completed-count">{completedTasks.length}</span>
            </h3>
            <div className="completed-tasks">
              {completedTasks.map((task) => (
                <TaskItem key={task.id} task={task} onOpen={() => setSelectedTaskId(task.id)} />
              ))}
            </div>
          </div>
        )}
      </div>

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTaskId(null)}
        />
      )}
    </main>
  );
}
