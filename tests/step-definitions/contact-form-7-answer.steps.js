'use strict';

// What the form says after a send: whether it was sent, its answer under the form, the error the plugin shows under a
// field, and what it announces to a screen reader.

const { Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const h = require('./contact-form-7-helpers');

/** The form must have been sent in this scenario before its answer is read. */
async function answered(world) {
  if (!world.formSent) {
    throw friendly({ message: 'The form was not sent in this scenario.', hint: 'Send it first: When I send the form.' });
  }
  return h.formState(await h.theForm(world));
}

/**
 * The form was sent (the site took it and sent its mail), or not.
 *
 * Example #1: Then the form should be sent
 * Example #2: And the form should be sent
 * Example #3: Then the form should not be sent
 * Example #4: And the form should not be sent
 * Example #5: But the form should not be sent
 */
Then(/^the form should( not)? be sent$/, async function (notCase) {
  const state = await answered(this);
  const sent = state.status === 'sent';
  if (sent === Boolean(notCase)) {
    throw friendly({
      message: notCase ? 'The form was sent.' : 'The form was not sent.',
      cause: `the form is ${h.STATUS_WORDS[state.status] || state.status}${state.answer ? `, and it says "${h.clean(state.answer)}"` : ''}`,
      hint: notCase ? 'A form is refused when a field has an error or a box of agreement is not ticked.' : 'Read the errors under the fields (Then the "…" field should show the error "…").',
    });
  }
});

/**
 * The answer the form shows under it after a send: the words of the plugin's messages ("Thank you for your message.
 * It has been sent.", "One or more fields have an error. Please check and try again.").
 *
 * Example #1: Then the form should say "Thank you for your message. It has been sent."
 * Example #2: Then the form should say "One or more fields have an error. Please check and try again."
 * Example #3: And the form should say "Thank you for your message."
 * Example #4: Then the form should say "You must accept the terms and conditions before sending your message."
 * Example #5: And the form should say "Thanks, see you at the event."
 */
Then(/^the form should say "([^"]*)"$/, async function (words) {
  await answered(this);
  const form = await h.theForm(this);
  await h.eventually(
    this,
    () => h.formState(form),
    (s) => h.holds(s.answer, words),
    (s) => ({
      message: `The form does not say "${words}".`,
      cause: s ? `it says "${h.clean(s.answer)}" (the form is ${h.STATUS_WORDS[s.status] || s.status})` : 'the form went away',
      hint: 'The answer under a form is one of the messages of the form (its Messages tab in the editor).',
    }),
    5000,
  );
});

/**
 * What the form announces to a screen reader after a send: its answer and the list of field errors, in the plugin's
 * live region (`.screen-reader-response`, role "status").
 *
 * Example #1: Then the form should announce "Thank you for your message. It has been sent."
 * Example #2: Then the form should announce "One or more fields have an error."
 * Example #3: And the form should announce "Please fill out this field."
 * Example #4: And the form should announce "Please enter an email address."
 * Example #5: Then the form should announce "The answer to the quiz is incorrect."
 */
Then(/^the form should announce "([^"]*)"$/, async function (words) {
  const state = await answered(this);
  const live = await (await h.theForm(this)).evaluate((f) => {
    const box = (f.closest('.wpcf7') || f).querySelector('.screen-reader-response [role=status]');
    return box ? box.getAttribute('aria-live') : null;
  });
  if (!live || !h.holds(state.announced, words)) {
    throw friendly({
      message: `The form does not announce "${words}".`,
      cause: live ? `its live region reads "${h.clean(state.announced)}"` : 'it has no live region (role "status")',
      hint: 'The plugin writes its answer and each field error into a region a screen reader reads aloud.',
    });
  }
});

/**
 * The error the plugin shows under a field, or that it shows none.
 *
 * Example #1: Then the "Your email" field should show the error "Please enter an email address."
 * Example #2: Then the "Your name" field should show the error "Please fill out this field."
 * Example #3: And the "What is 2 + 3?" field should show the error "The answer to the quiz is incorrect."
 * Example #4: Then the "Your name" field should not show an error
 * Example #5: And the "Attachment (optional)" field should show the error "The uploaded file is too large."
 */
Then(/^the "([^"]*)" field should (?:show the error "([^"]*)"|(not) show an error)$/, async function (label, words, notCase) {
  const f = await h.field(this, label);
  const error = await h.eventually(
    this,
    () => h.fieldError(f),
    (e) => (notCase ? e === '' : h.holds(e, words)),
    (e) => ({
      message: notCase ? `The "${label}" field shows an error.` : `The "${label}" field does not show the error "${words}".`,
      cause: e ? `it shows "${e}"` : 'it shows no error',
      hint: 'The plugin shows a field\'s error under it, after a send or when the field changes.',
    }),
    notCase ? 2000 : 5000,
  );
  if (!notCase) {
    const described = await f.wrap.locator('[aria-invalid=true]').count();
    if (!described) {
      throw friendly({ message: `The "${label}" field shows "${error}", but is not marked as invalid for a screen reader.`, hint: 'The plugin sets aria-invalid="true" on a field it shows an error for.' });
    }
  }
});

/**
 * How many fields of the form show an error.
 *
 * Example #1: Then the form should show 5 field errors
 * Example #2: Then the form should show 1 field error
 * Example #3: Then the form should show no field errors
 * Example #4: And the form should show 2 field errors
 * Example #5: And the form should show no field errors
 */
Then(/^the form should show (no|\d+) field errors?$/, async function (count) {
  const wanted = count === 'no' ? 0 : Number(count);
  const errors = await h.eventually(
    this,
    () => h.fieldErrors(this),
    (e) => e.length === wanted,
    (e) => ({
      message: `The form shows ${e ? e.length : 'no'} field error${e && e.length === 1 ? '' : 's'}, not ${wanted}.`,
      cause: e && e.length ? `the errors: ${e.map((x) => `${x.field}: "${x.error}"`).join(', ')}` : 'no field shows an error',
      hint: 'Each field the plugin refused shows its error under it.',
    }),
    3000,
  );
  return errors;
});
