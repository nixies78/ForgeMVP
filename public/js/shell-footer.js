/**
 * The footer's status line, for the two tool pages that are not the guide.
 *
 * The guide builds this line inside app.js from the data it has already loaded. The randomiser and the chat never
 * load that data, so copying the footer's markup alone would have printed a line that was not true on those pages.
 * This file does what app.js does, and nothing else: it asks the guide's own data module for the same dataset, at
 * the same url, and counts the same four numbers off it - live game types, drafts, devices - so the sentence means
 * exactly what it means on the guide. The counts are not written down anywhere: if the data changes, this changes.
 *
 * The numbers come from loadData() in js/guide/data.js, which is the single reader of data/uefn_device_logic.json -
 * the guide's own parse step, not a second interpretation of the file. One copy of that knowledge, on purpose.
 *
 * There is no Dev mode control here. That button belongs to the guide's own state and toggles what the guide shows;
 * on a page with no walkthrough there is nothing for it to switch, so it is left out rather than shown dead.
 *
 * The status dot is only marked as healthy once the data has actually arrived, which is what makes it a status
 * indicator rather than decoration - the same rule app.js follows.
 */
import { loadData } from './guide/data.js';

const text = document.getElementById('footerStatus');

if (text) {
  try {
    const data = await loadData();
    const live = data.gameTypeKeys.filter((key) => data.gameTypes[key].status === 'live').length;
    const devices = Object.keys(data.deviceLibrary || {}).length;

    text.replaceChildren();
    text.append(
      document.createTextNode(
        `Guide data loaded: ${live} game types ready, ${data.draftCount} draft, ${devices} devices. `
      )
    );

    const health = document.createElement('a');
    health.href = 'healthz';
    health.textContent = 'Server health';
    text.append(health);

    document.getElementById('statusDot')?.classList.add('is-ok');
  } catch (error) {
    /* A status line that can only report success is not a status line. If the data does not load the reader is
     * told so, and the dot stays unlit - which is the whole point of it. */
    text.textContent = 'The guide data could not be loaded.';
  }
}
