import { useState } from 'react';
import { request } from '../api.js';
import { notify } from '../notifications.js';

const TIME_FORMATS = [
  { value: '12h', label: '12-hour', example: '2:30 PM' },
  { value: '24h', label: '24-hour', example: '14:30' },
];

const DATE_FORMATS = [
  { value: 'long', label: 'Long', example: 'May 13, 2026, 2:30:15 PM' },
  { value: 'medium', label: 'Medium', example: 'May 13, 2026, 2:30 PM' },
  { value: 'short', label: 'Short', example: '5/13/26, 2:30 PM' },
  { value: 'relative', label: 'Relative', example: '2 days and 3 hours ago' },
];

/**
 * Radio group drawn as cards; the chosen card looks pressed in.
 * @param name Form field name.
 * @param legend Group label.
 * @param options Array of `{ value, label, example }`.
 * @param value Selected value.
 * @param onChange Receives the chosen value.
 * @return Fieldset.
 */
function OptionCards({ name, legend, options, value, onChange }) {
  return (
    <fieldset className="options">
      <legend>{legend}</legend>
      <div className="row">
        {options.map((option) => (
          <label key={option.value} className={'option ' + (value === option.value ? 'inset' : 'raised')}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
            <span className="name">{option.label}</span>
            <span className="sub mono">{option.example}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Preferences page: Headscale public URL and date display.
 * @param settings Preferences payload.
 * @param onSettings Receives the saved payload.
 * @return Page.
 */
export default function Preferences({ settings, onSettings }) {
  const { prefs, serverTz, timezones } = settings;
  const [url, setUrl] = useState(prefs.headscaleFqdn);
  const [display, setDisplay] = useState({ timezone: prefs.timezone, timeFormat: prefs.timeFormat, dateFormat: prefs.dateFormat });

  /**
   * Saves part of the preferences.
   * @param event Form submit event.
   * @param updates Fields to change.
   */
  const save = async (event, updates) => {
    event.preventDefault();
    try {
      onSettings(await request('PUT', '/prefs', updates));
      notify.success('Preferences saved', 'Your changes are in effect.');
    } catch (err) {
      notify.error('Preferences not saved', err);
    }
  };

  return (
    <main className="narrow stack">
      <h1>Preferences</h1>
      <form className="card raised stack start" onSubmit={(e) => save(e, { headscaleFqdn: url })}>
        <h2>Headscale</h2>
        <label className="label">
          Public URL
          <input className="field inset" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://headscale.example.com" />
          <span className="sub">The public FQDN of your Headscale server, used for client configuration links.</span>
        </label>
        <button type="submit" className="btn solid">Save</button>
      </form>

      <form className="card raised stack start" onSubmit={(e) => save(e, display)}>
        <h2>Display</h2>
        <label className="label">
          Time zone
          <select className="field inset" value={display.timezone} onChange={(e) => setDisplay({ ...display, timezone: e.target.value })}>
            {timezones.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
          </select>
          <span className="sub">Server default: {serverTz}</span>
        </label>
        <OptionCards name="timeFormat" legend="Time format" options={TIME_FORMATS} value={display.timeFormat} onChange={(timeFormat) => setDisplay({ ...display, timeFormat })} />
        <OptionCards name="dateFormat" legend="Date format" options={DATE_FORMATS} value={display.dateFormat} onChange={(dateFormat) => setDisplay({ ...display, dateFormat })} />
        <button type="submit" className="btn solid">Save</button>
      </form>
    </main>
  );
}
