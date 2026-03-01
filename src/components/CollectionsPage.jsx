import { useState, useCallback } from 'react';
import { useCollections } from '../store/CollectionContext';
import './CollectionsPage.css';

const COLORS = ['#4A90D9', '#E24D4D', '#50B83C', '#F5A623', '#9B59B6', '#1ABC9C', '#E67E22', '#34495E'];
const ICONS = ['📋', '🏠', '💼', '🎯', '🛒', '❤️', '⭐', '🎓', '🏋️', '🎉', '✈️', '🎵', '📷', '🍕', '💡', '🔑'];
const PIN_LENGTH = 4;

export default function CollectionsPage() {
  const { state, addCollection, verifyPassword, enterCollection, removeCollection } = useCollections();
  const [showCreate, setShowCreate] = useState(false);
  const [unlockingId, setUnlockingId] = useState(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinShake, setPinShake] = useState(false);

  // Create form state
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('📋');
  const [newColor, setNewColor] = useState('#4A90D9');
  const [newPin, setNewPin] = useState('');
  const [newConfirm, setNewConfirm] = useState('');
  const [createError, setCreateError] = useState('');

  const handleCreate = async () => {
    if (!newName.trim()) { setCreateError('Name is required'); return; }
    if (!newPin) { setCreateError('PIN is required'); return; }
    if (!/^\d{4}$/.test(newPin)) { setCreateError('PIN must be exactly 4 digits'); return; }
    if (newPin !== newConfirm) { setCreateError('PINs do not match'); return; }
    setCreateError('');
    try {
      await addCollection({ name: newName.trim(), icon: newIcon, color: newColor, password: newPin });
      setShowCreate(false);
      setNewName(''); setNewIcon('📋'); setNewColor('#4A90D9'); setNewPin(''); setNewConfirm('');
    } catch (e) {
      setCreateError(e.message);
    }
  };

  // Keypad handler for unlock
  const handleKeypadPress = useCallback(async (digit) => {
    if (digit === 'clear') {
      setPin('');
      setPinError('');
      return;
    }
    if (digit === 'back') {
      setPin((p) => p.slice(0, -1));
      setPinError('');
      return;
    }
    const next = pin + digit;
    if (next.length > PIN_LENGTH) return;
    setPin(next);
    setPinError('');

    // Auto-submit at exactly 4 digits
    if (next.length === PIN_LENGTH) {
      const valid = await verifyPassword(unlockingId, next);
      if (valid) {
        enterCollection(unlockingId);
        setUnlockingId(null);
        setPin('');
        setPinError('');
      } else {
        setPinError('Wrong PIN');
        setPinShake(true);
        setTimeout(() => { setPinShake(false); setPin(''); }, 500);
      }
    }
  }, [pin, unlockingId, verifyPassword, enterCollection]);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    const col = state.collections.find((c) => c.id === id);
    if (window.confirm(`Delete "${col?.name}"? All tasks and groups inside will become orphaned.`)) {
      await removeCollection(id);
    }
  };

  if (state.loading) {
    return (
      <div className="collections-page">
        <div className="collections-loading">
          <div className="loading-spinner" />
          <p>Connecting to Azure...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="collections-page">
      {/* Header */}
      <div className="collections-header">
        <div className="collections-header-content">
          <div className="collections-logo">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="3" width="8" height="8" rx="1.5" fill="#4A90D9" />
              <rect x="13" y="3" width="8" height="8" rx="1.5" fill="#4A90D9" opacity="0.7" />
              <rect x="3" y="13" width="8" height="8" rx="1.5" fill="#4A90D9" opacity="0.7" />
              <rect x="13" y="13" width="8" height="8" rx="1.5" fill="#4A90D9" opacity="0.4" />
            </svg>
            <h1>My Collections</h1>
          </div>
          <p className="collections-subtitle">Select a collection to get started</p>
        </div>
      </div>

      {/* Grid */}
      <div className="collections-grid">
        {state.collections.map((col) => (
          <div
            key={col.id}
            className="collection-card"
            style={{ '--card-color': col.color }}
            onClick={() => { setUnlockingId(col.id); setPin(''); setPinError(''); }}
          >
            <div className="card-color-bar" />
            <div className="card-body">
              <span className="card-icon">{col.icon}</span>
              <h3 className="card-name">{col.name}</h3>
            </div>
            <div className="card-footer">
              <span className="card-lock">🔒</span>
              <button className="card-btn card-btn-delete" onClick={(e) => handleDelete(e, col.id)} title="Delete">🗑️</button>
            </div>
          </div>
        ))}

        {/* New collection card */}
        <div className="collection-card new-card" onClick={() => setShowCreate(true)}>
          <span className="new-icon">+</span>
          <h3 className="card-name">New Collection</h3>
        </div>
      </div>

      {/* PIN unlock modal */}
      {unlockingId && (
        <div className="modal-overlay" onClick={() => { setUnlockingId(null); setPin(''); setPinError(''); }}>
          <div className="modal-box modal-pin" onClick={(e) => e.stopPropagation()}>
            <h2>
              {state.collections.find((c) => c.id === unlockingId)?.icon}{' '}
              {state.collections.find((c) => c.id === unlockingId)?.name}
            </h2>
            <p className="modal-label" style={{ textAlign: 'center', margin: 0 }}>Enter PIN to unlock</p>

            {/* PIN dots */}
            <div className={`pin-dots ${pinShake ? 'shake' : ''}`}>
              {Array.from({ length: PIN_LENGTH }).map((_, i) => (
                <div key={i} className={`pin-dot ${i < pin.length ? 'filled' : ''}`} />
              ))}
            </div>

            {pinError && <p className="modal-error" style={{ textAlign: 'center' }}>{pinError}</p>}

            {/* Keypad */}
            <div className="keypad">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button key={d} className="keypad-btn" onClick={() => handleKeypadPress(String(d))}>{d}</button>
              ))}
              <button className="keypad-btn keypad-fn" onClick={() => handleKeypadPress('clear')}>C</button>
              <button className="keypad-btn" onClick={() => handleKeypadPress('0')}>0</button>
              <button className="keypad-btn keypad-fn" onClick={() => handleKeypadPress('back')}>⌫</button>
            </div>

            <div className="modal-actions" style={{ justifyContent: 'center', marginTop: 0 }}>
              <button className="btn-secondary" onClick={() => { setUnlockingId(null); setPin(''); }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Create collection modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-box modal-create" onClick={(e) => e.stopPropagation()}>
            <h2>Create Collection</h2>

            <label className="modal-label">Name</label>
            <input
              autoFocus
              className="modal-input"
              placeholder="e.g. Wedding, Work, Travel"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            />

            <label className="modal-label">Icon</label>
            <div className="picker-grid">
              {ICONS.map((icon) => (
                <button
                  key={icon}
                  className={`picker-btn ${newIcon === icon ? 'selected' : ''}`}
                  onClick={() => setNewIcon(icon)}
                >
                  {icon}
                </button>
              ))}
            </div>

            <label className="modal-label">Color</label>
            <div className="picker-grid">
              {COLORS.map((color) => (
                <button
                  key={color}
                  className={`picker-btn color-btn ${newColor === color ? 'selected' : ''}`}
                  style={{ background: color }}
                  onClick={() => setNewColor(color)}
                />
              ))}
            </div>

            <label className="modal-label">PIN (4 digits)</label>
            <input
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              className="modal-input"
              placeholder="e.g. 1234"
              maxLength={4}
              value={newPin}
              onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setNewPin(v); }}
            />

            <label className="modal-label">Confirm PIN</label>
            <input
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              className="modal-input"
              placeholder="Repeat PIN"
              maxLength={4}
              value={newConfirm}
              onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setNewConfirm(v); }}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            />

            {createError && <p className="modal-error">{createError}</p>}

            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleCreate}>Create</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
