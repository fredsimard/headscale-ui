import { useState } from 'react';
import { request } from '../api.js';
import { copyWithNotice } from '../clipboard.js';
import { notify } from '../notifications.js';
import { formatDate, isPast, isRealDate, userLabel } from '../format.js';
import { sortBy, useResource, useSort } from '../hooks.js';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { Empty, Segmented, SortBar } from '../components/Controls.jsx';

const UNITS = [
  { value: 'h', label: 'Hours' },
  { value: 'd', label: 'Days' },
];

const SORTS = [
  { value: 'user', label: 'User' },
  { value: 'expiration', label: 'Expiration' },
  { value: 'created', label: 'Created' },
];

const SORT_VALUES = {
  user: (k) => k.userName,
  expiration: (k) => k.expiration || '',
  created: (k) => k.createdAt || '',
};

/**
 * Shows a newly created key; this is the only time it is available in full.
 * @param value The full key.
 * @param onClose Called when the user confirms.
 * @return Dialog that only its OK button closes.
 */
function NewKeyModal({ value, onClose }) {
  return (
    <Modal title="Pre-auth key created" submitLabel="OK" dismissible={false} onClose={onClose}>
      <p className="notice inset warn">This is the only time the full key will be shown. Copy it now.</p>
      <div className="row nowrap">
        <input className="field inset mono" aria-label="New pre-auth key" value={value} readOnly onFocus={(e) => e.target.select()} />
        <button type="button" className="btn raised" onClick={() => copyWithNotice(value, 'New pre-auth key')}>Copy</button>
      </div>
    </Modal>
  );
}

/**
 * Pre-auth keys page: create form and the list of every user's keys.
 * @param params URL query parameters; `user` preselects the form's user.
 * @param settings Preferences payload.
 * @return Page.
 */
export default function Keys({ params, settings }) {
  const users = useResource('/users', 'Could not load users');
  const keys = useResource('/preauth', 'Could not load pre-auth keys');
  const sort = useSort(null);
  // `user` holds the chosen user's ID; names are not unique in Headscale
  const [form, setForm] = useState({ user: '', value: '24', unit: 'h', reusable: false, ephemeral: false });
  const [busy, setBusy] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [expiring, setExpiring] = useState(null);

  const userList = users.data?.users || [];
  // A user picked in the form wins, then the name given in the URL, then the first user
  const selected = userList.find((u) => String(u.id) === form.user)
    || userList.find((u) => u.name && u.name === params.get('user'))
    || userList[0];
  const visible = sortBy(keys.data?.keys || [], sort, SORT_VALUES);

  /**
   * Creates a key for the selected user.
   * @param event Form submit event.
   */
  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await request('POST', '/preauth', {
        userId: selected.id,
        expiryValue: form.value,
        expiryUnit: form.unit,
        reusable: form.reusable,
        ephemeral: form.ephemeral,
      });
      setNewKey(result.newKey);
      notify.success('Pre-auth key created', `New key for ${userLabel(selected, userList)}.`);
    } catch (err) {
      notify.error('Key not created', err);
    }
    // Refresh either way: a key may exist even when the request reported a failure
    keys.reload();
    setBusy(false);
  };

  /** Expires the key chosen in the confirmation dialog. */
  const expire = async () => {
    await request('POST', `/preauth/${encodeURIComponent(expiring.id)}/expire`);
    notify.success('Key expired', `The key for ${expiring.userName || 'unknown user'} can no longer be used.`);
    keys.reload();
  };

  return (
    <div className="cols">
      <aside className="side">
        <form className="card raised stack" onSubmit={create}>
          <h2>Create key</h2>
          <label className="label">
            User
            <select className="field inset" value={selected ? String(selected.id) : ''} onChange={(e) => setForm({ ...form, user: e.target.value })}>
              {userList.map((u) => <option key={u.id} value={u.id}>{userLabel(u, userList)}</option>)}
            </select>
          </label>
          <div className="label">
            <label htmlFor="expiry">Expiry</label>
            <div className="row nowrap">
              <input id="expiry" className="field inset" type="number" min="1" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required />
              <Segmented label="Expiry unit" options={UNITS} value={form.unit} onChange={(unit) => setForm({ ...form, unit })} />
            </div>
          </div>
          <div>
            {['reusable', 'ephemeral'].map((flag) => (
              <label key={flag} className="check">
                <input type="checkbox" checked={form[flag]} onChange={(e) => setForm({ ...form, [flag]: e.target.checked })} />
                {flag === 'reusable' ? 'Reusable' : 'Ephemeral'}
              </label>
            ))}
          </div>
          <button type="submit" className="btn solid" disabled={busy || !selected}>Create key</button>
        </form>
      </aside>

      <main className="main card raised stack">
        <div>
          <h1>Pre-Auth Keys</h1>
          <div className="sub">All users</div>
        </div>
        <SortBar options={SORTS} sort={sort} />

        {visible.map((k) => {
          const expired = isPast(k.expiration);
          return (
            <article key={k.id} className={'item raised' + (expired ? ' dim' : '')}>
              <div className="grid cols-keys">
                <span className="well inset"><Icon name="key" /></span>
                <div className="cell">
                  <div className="name mono">{k.key ? `${k.key}…` : '—'}</div>
                  <div className="sub">{k.userName || '—'}</div>
                </div>
                <div className="row tags extra">
                  <span className="chip inset">{k.reusable ? 'Reusable' : 'Single use'}</span>
                  {k.ephemeral && <span className="chip inset">Ephemeral</span>}
                  <span className={'chip inset' + (k.used ? ' warn' : '')}>{k.used ? 'Used' : 'Unused'}</span>
                </div>
                <div className="cell extra">
                  <div className={expired ? 'expired' : ''}>
                    {isRealDate(k.expiration) ? `${expired ? 'Expired' : 'Expires'} ${formatDate(k.expiration, settings.prefs)}` : 'No expiry'}
                  </div>
                  <div className="sub">Created {formatDate(k.createdAt, settings.prefs)}</div>
                </div>
                <div className="status">
                  {expired
                    ? <span className="sub key-action">Expired</span>
                    : <button type="button" className="btn raised warn key-action" onClick={() => setExpiring(k)}>Expire</button>}
                </div>
              </div>
            </article>
          );
        })}
        {visible.length === 0 && !keys.error && <Empty loading={!keys.data}>No pre-auth keys found.</Empty>}
      </main>

      {expiring && (
        <Modal title="Expire pre-auth key" submitLabel="Expire" tone="warn" failureTitle="Key not expired" onClose={() => setExpiring(null)} onSubmit={expire}>
          <p>Are you sure you want to expire this key? <strong>This cannot be undone.</strong></p>
          <p className="sub mono">{expiring.key}…</p>
        </Modal>
      )}
      {newKey && <NewKeyModal value={newKey} onClose={() => setNewKey('')} />}
    </div>
  );
}
