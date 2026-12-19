'use strict';

// The form a visitor fills in: its fields, by the words a person reads beside them, the boxes, the quiz, an
// attachment, and the send, which waits for the plugin's own answer (its `wpcf7submit` event and the form's
// `data-status`).

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const h = require('./contact-form-7-helpers');

/**
 * Type a value in a field of the form: a line of text, an email, a phone number, an address, a number, a date
 * (YYYY-MM-DD) or a message. The field is named by its label.
 *
 * Example #1: When I enter "Visitor Test" in the "Your name" field
 * Example #2: When I enter "visitor@example.org" in the "Your email" field
 * Example #3: And I enter "2" in the "Number of seats" field
 * Example #4: And I enter "2027-03-15" in the "Preferred date" field
 * Example #5: And I enter "See you there." in the "Your message (optional)" field
 */
When(/^I enter "([^"]*)" in the "([^"]*)" field$/, async function (value, label) {
  const f = await h.field(this, label);
  if (!['text', 'email', 'tel', 'url', 'number', 'date', 'textarea', 'search', 'password'].includes(f.kind)) {
    throw friendly({
      message: `The field "${label}" is not one to type in: it is a ${f.kind}.`,
      hint: f.kind === 'select' || f.kind === 'radio' ? `Choose a value instead: When I choose "…" in the "${label}" field.` : `Tick a box instead: When I tick "…" in the "${label}" field.`,
    });
  }
  const control = f.wrap.locator('input:not([type=hidden]), textarea').first();
  await control.fill(value);
  // The plugin checks a field when it changes (and the browser fires "change" when it loses the focus).
  await control.dispatchEvent('change');
});

/**
 * Choose a value of a drop-down menu or of a group of radio buttons, by the words a person reads.
 *
 * Example #1: When I choose "Evening" in the "Session" field
 * Example #2: When I choose "Phone" in the "How should we contact you?" field
 * Example #3: And I choose "Morning" in the "Session" field
 * Example #4: And I choose "Email" in the "How should we contact you?" field
 * Example #5: When I choose "Afternoon" in the "Session" field
 */
When(/^I choose "([^"]*)" in the "([^"]*)" field$/, async function (value, label) {
  const f = await h.field(this, label);
  if (f.kind === 'select') {
    const select = f.wrap.locator('select').first();
    const options = await select.locator('option').allTextContents();
    const match = options.find((o) => h.same(o, value));
    if (!match) {
      throw friendly({ message: `The "${label}" field offers no "${value}".`, cause: `it offers ${h.listed(options)}`, hint: 'An option is named by the words it shows.' });
    }
    await select.selectOption({ label: match.trim() });
    return;
  }
  if (f.kind === 'radio') {
    const labels = f.wrap.locator('.wpcf7-list-item');
    const all = (await labels.allTextContents()).map(h.clean);
    const index = all.findIndex((t) => h.same(t, value));
    if (index < 0) {
      throw friendly({ message: `The "${label}" field offers no "${value}".`, cause: `it offers ${h.listed(all)}`, hint: 'A radio button is named by the words beside it.' });
    }
    await labels.nth(index).locator('input').check();
    return;
  }
  throw friendly({ message: `The field "${label}" is not one to choose in: it is a ${f.kind}.`, hint: 'Choose in a drop-down menu or a group of radio buttons.' });
});

/**
 * Tick or untick a box of a group of checkboxes, by the words beside it.
 *
 * Example #1: When I tick "Building" in the "Topics" field
 * Example #2: When I tick "Testing" in the "Topics" field
 * Example #3: And I tick "Hosting" in the "Topics" field
 * Example #4: When I untick "Building" in the "Topics" field
 * Example #5: And I untick "Testing" in the "Topics" field
 */
When(/^I (tick|untick) "([^"]*)" in the "([^"]*)" field$/, async function (action, value, label) {
  const f = await h.field(this, label);
  const boxes = f.wrap.locator('.wpcf7-list-item');
  const all = (await boxes.allTextContents()).map(h.clean);
  const index = all.findIndex((t) => h.same(t, value));
  if (f.kind !== 'checkbox' || index < 0) {
    throw friendly({
      message: `The "${label}" field has no box "${value}".`,
      cause: f.kind === 'checkbox' ? `its boxes are ${h.listed(all)}` : `it is a ${f.kind}`,
      hint: 'A box is named by the words beside it; for the single box of an agreement use: When I tick the box "I agree …".',
    });
  }
  const box = boxes.nth(index).locator('input');
  if (action === 'tick') await box.check(); else await box.uncheck();
});

/**
 * Tick or untick the single box of an agreement (an acceptance), by the first words beside it. Until it is ticked,
 * the plugin keeps the send button disabled.
 *
 * Example #1: When I tick the box "I agree that the organisers keep my details for this event."
 * Example #2: When I tick the box "I agree"
 * Example #3: And I tick the box "I agree that the organisers"
 * Example #4: When I untick the box "I agree"
 * Example #5: And I untick the box "I agree that the organisers keep my details for this event."
 */
When(/^I (tick|untick) the box "([^"]*)"$/, async function (action, words) {
  const form = await h.theForm(this);
  await h.formReady(this, form);
  const boxes = form.locator('.wpcf7-acceptance .wpcf7-list-item');
  const all = (await boxes.allTextContents()).map(h.clean);
  let index = all.findIndex((t) => h.same(t, words));
  if (index < 0) index = all.findIndex((t) => h.clean(t).toLowerCase().startsWith(h.clean(words).toLowerCase()));
  if (index < 0) {
    throw friendly({ message: `The form has no box "${words}" to agree to.`, cause: `its boxes of agreement read ${h.listed(all)}`, hint: 'The box of an agreement is named by the words beside it, or their beginning.' });
  }
  const box = boxes.nth(index).locator('input');
  if (action === 'tick') await box.check(); else await box.uncheck();
});

/**
 * Answer the quiz of the form, named by its question.
 *
 * Example #1: When I answer the quiz "What is 2 + 3?" with "5"
 * Example #2: When I answer the quiz "What is 2 + 3?" with "4"
 * Example #3: And I answer the quiz "What is 2 + 3?" with "five"
 * Example #4: And I answer the quiz "What is 2 + 3?" with ""
 * Example #5: When I answer the quiz "What is 2 + 3" with "5"
 */
When(/^I answer the quiz "([^"]*)" with "([^"]*)"$/, async function (question, answer) {
  const f = await h.field(this, question);
  const input = f.wrap.locator('input.wpcf7-quiz');
  if (!(await input.count())) {
    throw friendly({ message: `The field "${question}" is not a quiz.`, cause: `it is a ${f.kind}`, hint: 'A quiz is named by its question.' });
  }
  await input.fill(answer);
  await input.dispatchEvent('change');
});

/**
 * Attach a file to a file field: a file of the project's tests/fixtures/ (or a path from the project folder), or a
 * made-up text file of a size, to try the field's limit. This pack ships notes.txt, notes.pdf and notes.csv.
 *
 * Example #1: When I attach "notes.txt" to the "Attachment (optional)" field
 * Example #2: When I attach "notes.pdf" to the "Attachment (optional)" field
 * Example #3: When I attach "notes.csv" to the "Attachment (optional)" field
 * Example #4: When I attach a file of 2 MB to the "Attachment (optional)" field
 * Example #5: And I attach a file of 10 KB to the "Attachment (optional)" field
 */
When(/^I attach (?:"([^"]*)"|a file of (\d+) (KB|MB)) to the "([^"]*)" field$/, async function (name, size, unit, label) {
  const f = await h.field(this, label);
  if (f.kind !== 'file') {
    throw friendly({ message: `The field "${label}" takes no file.`, cause: `it is a ${f.kind}`, hint: 'Attach a file to a field the form shows as a file chooser.' });
  }
  const input = f.wrap.locator('input[type=file]');
  if (name) {
    await input.setInputFiles(h.fixture(name));
  } else {
    const bytes = Number(size) * (unit === 'MB' ? 1024 * 1024 : 1024);
    await input.setInputFiles({ name: `file-of-${size}-${unit.toLowerCase()}.txt`, mimeType: 'text/plain', buffer: Buffer.alloc(bytes, 'a') });
  }
  await input.dispatchEvent('change');
});

/**
 * Press the form's send button (whatever its label, or the one named) and wait for the site's answer: the plugin's
 * own event when it has answered, then the clearing it does after a sent form.
 *
 * Example #1: When I send the form
 * Example #2: When I send the form with "Register"
 * Example #3: And I send the form
 * Example #4: And I send the form with "Submit"
 * Example #5: When I send the form with "Send"
 */
When(/^I send the form(?: with "([^"]*)")?$/, async function (button) {
  await h.sendForm(this, button);
});

/**
 * The form shows these fields, by the words a person reads beside them, in this order or not.
 *
 * Example #1: Then the form should show the fields "Your name", "Your email", "Subject"
 * Example #2: Then the form should show the fields "Your name", "Your email", "Subject", "Your message (optional)" in this order
 * Example #3: And the form should show the fields "Session", "Topics"
 * Example #4: Then the form should show the fields "What is 2 + 3?"
 * Example #5: And the form should show the fields "Phone", "Website", "Number of seats" in this order
 */
Then(/^the form should show the fields "(.*)"( in this order)?$/, async function (list, ordered) {
  const wanted = h.items(list);
  const form = await h.theForm(this);
  await h.formReady(this, form);
  const all = await h.fieldsOf(form);
  const found = wanted.map((w) => all.findIndex((f) => f.names.some((n) => h.same(n, w))));
  const missing = wanted.filter((w, i) => found[i] < 0);
  if (missing.length) {
    throw friendly({ message: `The form does not show the fields ${h.listed(missing)}.`, cause: `its fields are ${h.listed(all.map((f) => f.names[0] || f.name))}`, hint: 'A field is named by its label, the legend of its group of boxes, or its question.' });
  }
  if (ordered && found.some((v, i) => i > 0 && v < found[i - 1])) {
    throw friendly({ message: `The form does not show ${h.listed(wanted)} in this order.`, cause: `its fields are ${h.listed(all.map((f) => f.names[0] || f.name))}`, hint: 'The order is the one of the form template.' });
  }
});

/**
 * A field of the form must be filled in (the plugin marks it with aria-required), or not.
 *
 * Example #1: Then the "Your name" field should be required
 * Example #2: Then the "Your email" field should be required
 * Example #3: And the "Session" field should be required
 * Example #4: Then the "Phone" field should not be required
 * Example #5: And the "Your message (optional)" field should not be required
 */
Then(/^the "([^"]*)" field should( not)? be required$/, async function (label, notCase) {
  const f = await h.field(this, label);
  const required = await f.wrap.locator('[aria-required=true]').count() > 0;
  if (required === Boolean(notCase)) {
    throw friendly({ message: `The "${label}" field is ${required ? '' : 'not '}required.`, hint: 'A required field is written with a star in the form template ([text* …]).' });
  }
});

/**
 * A drop-down menu or a group of boxes offers these values, all of them and in this order. The empty first item of a
 * menu counts only when the step names it.
 *
 * Example #1: Then the "Session" field should offer "Morning", "Afternoon", "Evening"
 * Example #2: Then the "Topics" field should offer "Testing", "Building", "Hosting"
 * Example #3: And the "How should we contact you?" field should offer "Email", "Phone"
 * Example #4: Then the "Session" field should offer "—Please choose an option—", "Morning", "Afternoon", "Evening"
 * Example #5: But the "Session" field should offer "Morning", "Afternoon", "Evening"
 */
Then(/^the "([^"]*)" field should offer "(.*)"$/, async function (label, list) {
  const wanted = h.items(list);
  const f = await h.field(this, label);
  let offered = f.kind === 'select'
    ? await f.wrap.locator('option').allTextContents()
    : await f.wrap.locator('.wpcf7-list-item').allTextContents();
  offered = offered.map(h.clean);
  // The empty first item of a menu ("—Please choose an option—") counts only when the step names it.
  const shown = f.kind === 'select' && !wanted.some((w) => h.same(w, offered[0])) ? offered.filter((o, i) => !(i === 0 && /^[-—]/.test(o))) : offered;
  const ok = wanted.length === shown.length && wanted.every((w, i) => h.same(w, shown[i]));
  if (!ok) {
    throw friendly({ message: `The "${label}" field does not offer ${h.listed(wanted)} in this order.`, cause: `it offers ${h.listed(offered)}`, hint: 'The values are the ones of the form template, in its order.' });
  }
});

/**
 * Whether the form can be sent: the plugin disables its send button while a box of agreement is not ticked.
 *
 * Example #1: Then I should not be able to send the form
 * Example #2: Then I should be able to send the form
 * Example #3: And I should not be able to send the form
 * Example #4: And I should be able to send the form
 * Example #5: But I should not be able to send the form
 */
Then(/^I should( not)? be able to send the form$/, async function (notCase) {
  const form = await h.theForm(this);
  await h.formReady(this, form);
  const button = form.locator('input[type=submit], button[type=submit]').first();
  await h.eventually(
    this,
    () => button.isDisabled(),
    (disabled) => disabled === Boolean(notCase),
    (disabled) => ({
      message: notCase ? 'The form can be sent: its send button is enabled.' : 'The form cannot be sent: its send button is disabled.',
      cause: `the send button is ${disabled ? 'disabled' : 'enabled'}`,
      hint: 'The plugin disables the send button until every box of agreement is ticked.',
    }),
    5000,
  );
});

/**
 * After a form was sent, the plugin clears it: every field is back to what it showed first (empty, or its default
 * value), every box back as it was.
 *
 * Example #1: Then the form should be cleared
 * Example #2: And the form should be cleared
 * Example #3: Then the form should not be cleared
 * Example #4: And the form should not be cleared
 * Example #5: But the form should not be cleared
 */
Then(/^the form should( not)? be cleared$/, async function (notCase) {
  const form = await h.theForm(this);
  const changed = await form.evaluate((f) => [...f.querySelectorAll('input:not([type=hidden]):not([type=submit]), textarea, select')].filter((c) => {
    if (c.type === 'checkbox' || c.type === 'radio') return c.checked !== c.defaultChecked;
    if (c.tagName === 'SELECT') {
      // A menu without a default option shows its first one.
      const first = [...c.options].findIndex((o) => o.defaultSelected);
      return c.multiple ? [...c.options].some((o) => o.selected !== o.defaultSelected) : c.selectedIndex !== (first < 0 ? 0 : first);
    }
    if (c.type === 'file') return c.files && c.files.length > 0;
    return c.value !== c.defaultValue;
  }).map((c) => c.name));
  if (notCase ? !changed.length : changed.length) {
    throw friendly({
      message: notCase ? 'The form was cleared: every field is back to what it showed first.' : 'The form was not cleared.',
      cause: changed.length ? `these fields still hold what was typed or chosen: ${h.listed(changed)}` : 'no field holds what was typed',
      hint: 'The plugin clears a form only once it is sent; a refused form keeps what was typed.',
    });
  }
});
