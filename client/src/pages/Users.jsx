import { useState } from 'react';
import { request } from '../api.js';
import { notify } from '../notifications.js';
import { formatDate } from '../format.js';
import { sortBy, useResource, useSort } from '../hooks.js';
import Link from '../components/Link.jsx';
import Modal from '../components/Modal.jsx';
import { Empty, SortBar } from '../components/Controls.jsx';

// Hyphen is escaped because browsers compile `pattern` with the "v" flag
const NAME_PATTERN = '[a-zA-Z0-9._\\-]+';

const SORTS = [
  { value: 'name', label: 'Username' },
  { value: 'created', label: 'Created' },
  { value: 'id', label: 'ID' },
];

const SORT_VALUES = {
  name: (u) => u.name,
  created: (u) => u.createdAt || '',
  id: (u) => u.id,
};

/**
 * Users page: list, add, rename and delete.
 * @param params URL query parameters.
 * @param settings Preferences payload.
 * @return Page.
 */
export default function Users({ params, settings }) {
  const users = useResource('/users', 'Could not load users');
  const sort = useSort(null);
  const [query, setQuery] = useState(params.get('search') || '');
  const [dialog, setDialog] = useState(null);
  const [name, setName] = useState('');

  const all = users.data?.users || [];
  const needle = query.trim().toLowerCase();
  const visible = sortBy(
    all.filter((u) =>
      !needle || [u.id, u.name, u.displayName, u.email, u.createdAt, formatDate(u.createdAt, settings.prefs)].join(' ').toLowerCase().includes(needle)),
    sort,
    SORT_VALUES,
  );

  /**
   * Opens a dialog with a fresh name field.
   * @param type "add", "rename" or "delete".
   * @param user Target user, if any.
   */
  const openDialog = (type, user) => {
    setName(type === 'rename' ? user.name : '');
    setDialog({ type, user });
  };

  /**
   * Runs a change, then refreshes the list and reports success.
   * @param method HTTP method.
   * @param path API path.
   * @param body Request body.
   * @param title Success headline.
   * @param message Success detail.
   */
  const change = async (method, path, body, title, message) => {
    await request(method, path, body);
    notify.success(title, message);
    users.reload();
  };

  const close = () => setDialog(null);

  const nameField = (label) => (
    <label className="label">
      {label}
      <input className="field inset" value={name} onChange={(e) => setName(e.target.value)} pattern={NAME_PATTERN} required />
      <span className="sub">Letters, numbers, dots, underscores, and hyphens only.</span>
    </label>
  );

  return (
    <main className="main card raised stack">
      <div className="row">
        <h1>Users</h1>
        <span className="spacer" />
        <button type="button" className="btn solid" onClick={() => openDialog('add')}>Add user</button>
      </div>
      <input className="field inset" type="search" aria-label="Search users" placeholder="Search users…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <SortBar options={SORTS} sort={sort} />

      {visible.map((u) => (
        <article key={u.id} className="item raised">
          <div className="grid cols-users">
            <span className="well inset name">{u.name.charAt(0).toUpperCase()}</span>
            <div className="cell">
              <Link to={`/devices?search=${encodeURIComponent(u.name)}`} className="name text-link">{u.name}</Link>
              <div className="sub">ID {u.id}</div>
            </div>
            <div className="cell extra"><div className="sub">Display name</div>{u.displayName || '—'}</div>
            <div className="cell extra"><div className="sub">Email</div>{u.email || '—'}</div>
            <div className="cell extra"><div className="sub">Created</div>{formatDate(u.createdAt, settings.prefs)}</div>
            <div className="row end extra">
              <button type="button" className="btn raised" onClick={() => openDialog('rename', u)}>Rename</button>
              <button type="button" className="btn raised danger" onClick={() => openDialog('delete', u)}>Delete</button>
            </div>
          </div>
        </article>
      ))}
      {visible.length === 0 && !users.error && (
        <Empty loading={!users.data}>{all.length ? 'No users match your search.' : 'No users found.'}</Empty>
      )}

      {dialog?.type === 'add' && (
        <Modal title="Add user" submitLabel="Create user" failureTitle="User not created" onClose={close} onSubmit={() => change('POST', '/users', { name }, 'User created', `${name} was added.`)}>
          {nameField('Username')}
        </Modal>
      )}
      {dialog?.type === 'rename' && (
        <Modal title="Rename user" submitLabel="Rename" failureTitle="Rename failed" onClose={close} onSubmit={() => change('POST', `/users/${dialog.user.id}/rename`, { newName: name }, 'User renamed', `${dialog.user.name} is now ${name}.`)}>
          {nameField('New username')}
        </Modal>
      )}
      {dialog?.type === 'delete' && (
        <Modal title="Delete user" submitLabel="Delete user" tone="danger" failureTitle="Delete failed" onClose={close} onSubmit={() => change('DELETE', `/users/${dialog.user.id}`, {}, 'User deleted', `${dialog.user.name} was removed.`)}>
          <p>Delete user <strong>{dialog.user.name}</strong>?</p>
          <p className="sub">A user that still has devices cannot be deleted: delete or move its devices first.</p>
          <p className="notice inset warn">Headscale 0.28.0 deletes every pre-auth key when a user is deleted, including the keys of other users.</p>
        </Modal>
      )}
    </main>
  );
}
