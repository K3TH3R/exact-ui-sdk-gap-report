import { finish, refusal } from './harness.mjs';

const control = refusal('control: mapped ARIA attributes, and aria-pressed="mixed"', 'control');
if (!control.ok) throw new Error('the control case should build');
refusal('aria-multiselectable on a listbox', 'multiselectable');
refusal('aria-autocomplete on a combobox input', 'autocomplete');
refusal('aria-posinset and aria-setsize on an option', 'posinset');
refusal('aria-rowcount on a treegrid and aria-rowindex on its row', 'rowcount');
refusal('aria-readonly on a listbox', 'readonly');
refusal('aria-roledescription on a region', 'roledescription');
refusal('aria-checked="mixed" on a checkbox', 'checked-mixed');
refusal('hidden="until-found" on a collapsed panel', 'hidden-until-found');
refusal('beforematch=, the event find in page sends before it reveals such a panel', 'beforematch');
refusal('aria-owns, to give each list the items one parent renders', 'owns');
refusal('a machine-readable date on a time element', 'time-datetime');
finish();
