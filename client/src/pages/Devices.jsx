import { useState } from 'react';
import { request } from '../api.js';
import { notify } from '../notifications.js';
import { copyWithNotice } from '../clipboard.js';
import { formatDate, isPast, isRealDate, userLabel } from '../format.js';
import { sortBy, useResource, useSort } from '../hooks.js';
import Icon from '../components/Icon.jsx';
import Link from '../components/Link.jsx';
import Modal from '../components/Modal.jsx';
import Gauge from '../components/Gauge.jsx';
import { Empty, Segmented, SortBar } from '../components/Controls.jsx';

// How often the device list reloads, so the online status stays current
const REFRESH_MS = 30000;

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
];

const SORTS = [
  { value: 'name', label: 'Name' },
  { value: 'user', label: 'User' },
  { value: 'seen', label: 'Last seen' },
  { value: 'expiry', label: 'Expiry' },
  { value: 'id', label: 'ID' },
];

const SORT_VALUES = {
  name: (d) => d.name,
  user: (d) => d.user,
  seen: (d) => d.lastSeenRaw,
  expiry: (d) => d.expiryRaw,
  id: (d) => d.id,
};

/**
 * Flattens a Headscale node into what the list displays and searches.
 * @param node Node from the API.
 * @param prefs Display preferences.
 * @return View model for one device.
 */
function toDevice(node, prefs) {
  const pak = node.preAuthKey || null;
  // Node tags merged with the pre-auth key's ACL tags, without duplicates
  const tags = [...new Set([...(node.tags || []), ...(pak?.aclTags || [])])].map((t) => String(t).replace(/^tag:/, ''));
  return {
    id: node.id,
    name: node.givenName || node.name || '—',
    hostname: node.name || '—',
    user: node.user?.name || node.user?.displayName || '',
    tags,
    ips: node.ipAddresses || [],
    online: Boolean(node.online),
    ephemeral: Boolean(node.ephemeral || pak?.ephemeral),
    lastSeenRaw: node.lastSeen || '',
    lastSeen: formatDate(node.lastSeen, prefs),
    expiryRaw: isRealDate(node.expiry) ? node.expiry : '',
    expiry: isRealDate(node.expiry) ? formatDate(node.expiry, prefs) : 'Never',
    expired: isPast(node.expiry),
    key: pak?.key || '',
  };
}

/**
 * Tells whether a device matches the search text in any field.
 * @param d Device view model.
 * @param query Lower-case search text.
 * @return True when it matches.
 */
function matches(d, query) {
  return [d.id, d.name, d.hostname, d.user, ...d.tags, ...d.ips, d.lastSeen, d.lastSeenRaw, d.expiry, d.expiryRaw, d.key, d.online ? 'online' : 'offline']
    .join(' ')
    .toLowerCase()
    .includes(query);
}

/**
 * IP address that copies itself when clicked.
 * @param ip Address.
 * @return Button.
 */
function IpButton({ ip }) {
  return <button type="button" className="ip inset mono" title={`Copy ${ip}`} onClick={() => copyWithNotice(ip, ip)}>{ip}</button>;
}

/**
 * One device row with an expandable detail panel.
 * @param device Device view model.
 * @param open Whether details are shown.
 * @param onToggle Shows or hides details.
 * @param onRename Opens the rename dialog.
 * @param onDelete Opens the delete dialog.
 * @return Row.
 */
function DeviceRow({ device: d, open, onToggle, onRename, onDelete }) {
  return (
    <article className={'item raised' + (d.online ? '' : ' dim')}>
      <div className="grid cols-devices">
        <span className="well inset"><Icon name="device" /></span>
        <div className="cell">
          <div className="name">{d.name}</div>
          <div className="sub">{d.hostname} · ID {d.id}</div>
        </div>
        <div className="cell extra">
          <div>{d.user ? <Link to={`/users?search=${encodeURIComponent(d.user)}`} className="text-link">{d.user}</Link> : '—'}</div>
          {d.tags.length > 0 && (
            <div className="row tags">{d.tags.map((tag) => <span key={tag} className="chip inset">{tag}</span>)}</div>
          )}
        </div>
        <div className="cell extra ips">
          {d.ips.length ? d.ips.map((ip) => <IpButton key={ip} ip={ip} />) : '—'}
        </div>
        <div className="cell extra">
          <div>{d.lastSeen}</div>
          <div className={'sub' + (d.expired ? ' expired' : '')}>Expiry: {d.expiry}</div>
        </div>
        <div className="status">
          <span className={'chip inset' + (d.online ? ' ok' : '')}>
            <span className={'dot' + (d.online ? '' : ' hollow')} />
            {d.online ? 'Online' : 'Offline'}
          </span>
        </div>
        <button type="button" className={'btn round flat expand' + (open ? ' open' : '')} aria-expanded={open} aria-label={`Details for ${d.name}`} onClick={onToggle}>
          <Icon name="chevron" />
        </button>
      </div>
      {open && (
        <div className="detail inset">
          <div><div className="sub">Ephemeral</div>{d.ephemeral ? 'Yes' : 'No'}</div>
          <div>
            <div className="sub">Pre-auth key</div>
            {d.key ? <Link to={`/preauth?user=${encodeURIComponent(d.user)}`} className="mono">{d.key.substring(0, 8)}…</Link> : '—'}
          </div>
          <span className="spacer" />
          <button type="button" className="btn raised" onClick={onRename}>Rename</button>
          <button type="button" className="btn raised danger" onClick={onDelete}>Delete</button>
        </div>
      )}
    </article>
  );
}

/**
 * Devices page: tailnet summary and the device list.
 * @param params URL query parameters.
 * @param settings Preferences payload.
 * @return Page.
 */
export default function Devices({ params, settings }) {
  const nodes = useResource('/nodes', 'Could not load devices', REFRESH_MS);
  const users = useResource('/users', 'Could not load users');
  const keys = useResource('/preauth', 'Could not load auth keys');
  const sort = useSort(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState(params.get('search') || '');
  const [openId, setOpenId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({ user: '', key: '', name: '' });

  const all = (nodes.data?.nodes || []).map((node) => toDevice(node, settings.prefs));
  const needle = query.trim().toLowerCase();
  const visible = sortBy(
    all.filter((d) => (filter === 'all' || (filter === 'online') === d.online) && (!needle || matches(d, needle))),
    sort,
    SORT_VALUES,
  );
  const userList = users.data?.users || [];
  // The list may still be loading when the dialog opens, so fall back to the first user at render time
  // `form.user` holds the chosen user's ID, but Headscale registers a device by user name
  const regSelected = userList.find((u) => String(u.id) === form.user) || userList[0];
  const regUser = regSelected?.name || '';
  const activeKeys = keys.data?.keys.filter((k) => !isPast(k.expiration) && (k.reusable || !k.used)).length;

  /**
   * Opens a dialog with fresh form values.
   * @param type "register", "rename" or "delete".
   * @param device Target device, if any.
   */
  const openDialog = (type, device) => {
    setForm({ user: '', key: '', name: device?.name || '' });
    setDialog({ type, device });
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
    nodes.reload();
  };

  const close = () => setDialog(null);

  return (
    <div className="cols">
      <aside className="side">
        <section className="card raised">
          <h2>Tailnet</h2>
          <div className="sub">Live node status</div>
          <Gauge online={all.filter((d) => d.online).length} total={all.length} />
        </section>

        <div className="tiles">
          <Link to="/users" className="card raised tile">
            <span className="well inset"><Icon name="user" /></span>
            <span><span className="name">Users</span><span className="sub">{users.data ? `${userList.length} ${userList.length === 1 ? 'account' : 'accounts'}` : '—'}</span></span>
          </Link>
          <Link to="/preauth" className="card raised tile">
            <span className="well inset"><Icon name="key" /></span>
            <span><span className="name">Auth keys</span><span className="sub">{activeKeys === undefined ? '—' : `${activeKeys} active`}</span></span>
          </Link>
        </div>

        <button type="button" className="cta raised" onClick={() => openDialog('register')}>
          <span className="well raised"><Icon name="plus" /></span>
          <span><span className="name">Register device</span><span className="sub">Add a node by its Auth ID</span></span>
        </button>
      </aside>

      <main className="main card raised stack">
        <div className="row">
          <h1>Devices</h1>
          <span className="spacer" />
          <Segmented label="Filter by status" options={FILTERS} value={filter} onChange={setFilter} />
        </div>
        <input className="field inset" type="search" aria-label="Search devices" placeholder="Search devices, users, tags, IPs…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <SortBar options={SORTS} sort={sort} />

        {visible.map((d) => (
          <DeviceRow
            key={d.id}
            device={d}
            open={openId === d.id}
            onToggle={() => setOpenId(openId === d.id ? null : d.id)}
            onRename={() => openDialog('rename', d)}
            onDelete={() => openDialog('delete', d)}
          />
        ))}
        {visible.length === 0 && !nodes.error && (
          <Empty loading={!nodes.data}>{all.length ? 'No devices match. Clear the search or choose All.' : 'No devices registered yet.'}</Empty>
        )}
      </main>

      {dialog?.type === 'register' && (
        <Modal title="Register device" submitLabel="Register" failureTitle="Registration failed" onClose={close} onSubmit={() => change('POST', '/nodes/register', { user: regUser, key: form.key.trim() }, 'Device registered', `The new device belongs to ${regUser}.`)}>
          <label className="label">
            User
            <select className="field inset" value={regSelected ? String(regSelected.id) : ''} onChange={(e) => setForm({ ...form, user: e.target.value })} required>
              {userList.map((u) => <option key={u.id} value={u.id}>{userLabel(u, userList)}</option>)}
            </select>
            {userList.length === 0 && (
              <span className="sub">
                {users.data ? 'No users found. Add one on the Users page first.' : users.error ? 'Users are unavailable.' : 'Loading users…'}
              </span>
            )}
          </label>
          <label className="label">
            Auth ID
            <input className="field inset" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="hskey-authreq-…" required />
            <span className="sub">Shown when the device signs in to Headscale. It starts with hskey-authreq- (Headscale 0.28 shows a 24-character key with no prefix).</span>
          </label>
        </Modal>
      )}

      {dialog?.type === 'rename' && (
        <Modal title="Rename device" submitLabel="Rename" failureTitle="Rename failed" onClose={close} onSubmit={() => change('POST', `/nodes/${dialog.device.id}/rename`, { newName: form.name.trim() }, 'Device renamed', `${dialog.device.name} is now ${form.name.trim()}.`)}>
          <label className="label">
            New name
            {/* The pattern refuses a name made only of spaces, which `required` accepts */}
            <input className="field inset" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} pattern=".*\S.*" title="Enter a name" required />
          </label>
        </Modal>
      )}

      {dialog?.type === 'delete' && (
        <Modal title="Delete device" submitLabel="Delete" tone="danger" failureTitle="Delete failed" onClose={close} onSubmit={() => change('DELETE', `/nodes/${dialog.device.id}`, {}, 'Device deleted', `${dialog.device.name} was removed.`)}>
          <p>Delete <strong>{dialog.device.name}</strong>?</p>
          <p className="sub">This action cannot be undone.</p>
        </Modal>
      )}
    </div>
  );
}
