'use strict';

// The editor of a form in the administration: a new form, a form of the site opened, a field added with the field
// generators (the buttons above the form template), the template itself, the two mails, the messages, the save, the
// configuration errors the plugin finds, the shortcode, a copy and a deletion.
//
// What a scenario makes or changes comes back when it ends: a form it started or copied is deleted, a form of the
// site it opened gets its fields, mail and messages back (through the plugin's REST routes, as the manager).

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const { navigate, settle, restRequest } = require('@webship-js/wordpress-steps/tests/step-definitions/wordpress-helpers');
const { FORM_ADMIN_SCREENS } = require('./contact-form-7-defaults');
const h = require('./contact-form-7-helpers');

/** The field of the mail panel by its label, in the first mail or the second. */
async function mailField(world, label, second) {
  const box = (await h.editor(world)).locator(second ? '#wpcf7-mail-2' : '#wpcf7-mail');
  const labels = box.locator('label');
  const all = (await labels.allTextContents()).map(h.clean);
  const index = all.findIndex((t) => h.same(t, label));
  if (index < 0) {
    throw friendly({ message: `The ${second ? 'second ' : ''}mail has no "${label}".`, cause: `it has ${h.listed(all)}`, hint: 'The fields of a mail are "To", "From", "Subject", "Additional headers", "Message body" and "File attachments".' });
  }
  const id = await labels.nth(index).getAttribute('for');
  return world.page.locator(`[id="${id}"]`);
}

/** The field of the messages panel by its description ("Sender's message was sent successfully"). */
async function messageField(world, description) {
  const box = (await h.editor(world)).locator('#messages-panel');
  const labels = box.locator('label');
  const all = (await labels.allTextContents()).map(h.clean);
  const index = all.findIndex((t) => h.same(t, description));
  if (index < 0) {
    throw friendly({ message: `The messages of the form have no "${description}".`, cause: `they have ${h.listed(all.slice(0, 12))}…`, hint: 'A message is named by the description above its field in the Messages tab.' });
  }
  const id = await labels.nth(index).getAttribute('for');
  return world.page.locator(`[id="${id}"]`);
}

/** Open a tab of the editor (Form, Mail, Messages, Additional Settings) and wait until its panel shows. */
async function openTab(world, name) {
  const box = await h.editor(world);
  const tabs = box.locator('#contact-form-editor-tabs [role=tab]');
  // A tab with configuration errors carries a "!" mark after its name.
  const all = (await tabs.allTextContents()).map((t) => h.clean(t).replace(/\s*!+$/, ''));
  const index = all.findIndex((t) => h.same(t, name));
  if (index < 0) {
    throw friendly({ message: `The form editor has no tab "${name}".`, cause: `its tabs are ${h.listed(all)}`, hint: 'The tabs are the ones above the editor.' });
  }
  const tab = tabs.nth(index);
  await tab.click();
  const panel = world.page.locator(`[id="${await tab.getAttribute('aria-controls')}"]`);
  await panel.waitFor({ state: 'visible', timeout: 10000 });
  return panel;
}

/** Type in a field the way a person does: the plugin's editor reads changes from "change" and "keyup". */
async function typeIn(locator, value) {
  await locator.fill(value);
  await locator.dispatchEvent('change');
}

/**
 * Start a new form: the "Add Contact Form" screen, with the form's title typed. The plugin fills the template with
 * its own first fields. The form, once saved, is deleted when the scenario ends.
 *
 * Example #1: When I start a new form "Webship test form"
 * Example #2: When I start a new form "Webship test quote request"
 * Example #3: And I start a new form "Webship test newsletter"
 * Example #4: When I start a new form "Webship test survey"
 * Example #5: And I start a new form "Webship test callback"
 */
When(/^I start a new form "([^"]*)"$/, async function (title) {
  h.removeFormsTitled(this, title, `${title}_copy`);
  await navigate(this, FORM_ADMIN_SCREENS['add contact form']);
  const box = await h.editor(this);
  await typeIn(box.locator('#title'), title);
});

/**
 * Open a form of the site in its editor, from the list of forms. What the scenario changes in it comes back when it
 * ends.
 *
 * Example #1: When I open the form "Contact form 1"
 * Example #2: When I open the form "Webship event registration"
 * Example #3: And I open the form "Webship test form"
 * Example #4: When I open the form "Contact form 1"
 * Example #5: And I open the form "Webship event registration"
 */
When(/^I open the form "([^"]*)"$/, async function (title) {
  await navigate(this, FORM_ADMIN_SCREENS['contact forms']);
  const rows = this.page.locator('table.wp-list-table tbody tr');
  const titles = (await rows.locator('.row-title').allTextContents()).map(h.clean);
  const index = titles.findIndex((t) => h.same(t, title));
  if (index < 0) {
    throw friendly({ message: `The list of forms has no form "${title}".`, cause: `it lists ${h.listed(titles)}`, hint: 'A form is named by its title.' });
  }
  const link = rows.nth(index).locator('.row-title');
  const id = new URL(await link.getAttribute('href'), this.launchUrl).searchParams.get('post');
  // A form of the site gets its fields, mail and messages back when the scenario ends.
  if (id) await h.keepFormIfOfSite(this, id);
  await h.clickAndLoad(this, link, `open the form "${title}"`);
  await h.editor(this);
});

/**
 * Add a field to the form template with the plugin's field generator: the button of its kind above the template
 * ("text", "email", "URL", "tel", "number", "date", "text area", "drop-down menu", "checkboxes", "radio buttons",
 * "acceptance", "quiz", "file"), its name, whether it is required, and its values: the items of a menu or a group of
 * boxes, the words of an agreement, "question|answer" for a quiz, the default value of a field to type in. The field
 * goes in before the send button.
 *
 * Example #1: When I add a "text" field named "your-company" to the form
 * Example #2: When I add a required "email" field named "your-work-email" to the form
 * Example #3: And I add a required "drop-down menu" field named "your-plan" to the form with the values "Basic", "Pro"
 * Example #4: And I add a required "acceptance" field named "your-terms" to the form with the values "I accept the terms."
 * Example #5: And I add a "quiz" field named "your-check" to the form with the values "What is 1 + 1?|2"
 */
When(/^I add an? (required )?"([^"]*)" field named "([^"]*)" to the form(?: with the values "(.*)")?$/, async function (required, kind, name, values) {
  const box = await h.editor(this);
  await openTab(this, 'Form');
  const buttons = box.locator('#tag-generator-list button');
  const kinds = (await buttons.allTextContents()).map(h.clean);
  const index = kinds.findIndex((k) => h.same(k, kind));
  if (index < 0) {
    throw friendly({ message: `The form editor has no field generator "${kind}".`, cause: `it offers ${h.listed(kinds)}`, hint: 'A kind of field is named by its button above the form template.' });
  }
  await buttons.nth(index).click();
  const dialog = this.page.locator('dialog[open]');
  await dialog.waitFor({ state: 'visible', timeout: 10000 });
  const part = (p) => dialog.locator(`[data-tag-part="${p}"]`);
  if (await part('name').count()) await typeIn(part('name').first(), name);
  if (required) {
    if (await part('type-suffix').count()) {
      await part('type-suffix').first().check();
    } else if (await dialog.locator('[data-tag-option="optional"]').count()) {
      // An agreement is optional unless the box says otherwise.
      await dialog.locator('[data-tag-option="optional"]').uncheck();
    } else {
      await dialog.getByRole('button', { name: 'Close' }).click();
      throw friendly({ message: `A "${kind}" field cannot be made required.`, hint: 'Leave out "required" for this kind of field.' });
    }
    await part('name').first().dispatchEvent('change');
  }
  if (values !== undefined) {
    const list = h.items(values);
    if (await part('content').count()) {
      await typeIn(part('content').first(), list.join(' '));
    } else if (await dialog.locator('textarea[data-tag-part="value"]').count()) {
      await typeIn(dialog.locator('textarea[data-tag-part="value"]').first(), list.join('\n'));
    } else if (await part('value').count()) {
      await typeIn(part('value').first(), list[0]);
    }
  }
  const tag = await part('tag').inputValue();
  // The plugin puts the tag where the cursor of the template is: before the send button, as a person would.
  const template = box.locator('#wpcf7-form');
  const before = await template.inputValue();
  await template.evaluate((t) => {
    const at = t.value.search(/\[submit\b/);
    const offset = at < 0 ? t.value.length : at;
    t.focus();
    t.setSelectionRange(offset, offset);
  });
  await dialog.getByRole('button', { name: 'Insert Tag' }).click();
  await h.eventually(
    this,
    () => template.inputValue(),
    (v) => v !== before && v.includes(tag),
    () => ({ message: `The field "${name}" did not go into the form template.`, cause: `the generator made "${tag}"`, hint: 'The generator inserts its tag when "Insert Tag" is pressed.' }),
    5000,
  );
});

/**
 * Write the whole form template, as a person types it in the Form tab.
 *
 * Example #1: When I write the form template:
 * Example #2: And I write the form template:
 * Example #3: When I write the form template:
 * Example #4: And I write the form template:
 * Example #5: Then I write the form template:
 */
When(/^I write the form template:$/, async function (template) {
  const box = await h.editor(this);
  await openTab(this, 'Form');
  await typeIn(box.locator('#wpcf7-form'), template);
});

/**
 * The form template holds a field of this name (its tag, [email* your-work-email]), required or not, or none.
 *
 * Example #1: Then the form template should have the field "your-company"
 * Example #2: Then the form template should have the required field "your-work-email"
 * Example #3: And the form template should have the required field "your-plan"
 * Example #4: Then the form template should not have the field "your-company"
 * Example #5: And the form template should have the field "your-check"
 */
Then(/^the form template should( not)? have the (required )?field "([^"]*)"$/, async function (notCase, required, name) {
  const box = await h.editor(this);
  const template = await box.locator('#wpcf7-form').inputValue();
  const tags = [...template.matchAll(/\[([a-z_]+)(\*?)\s+([A-Za-z][A-Za-z0-9_-]*)/g)].map((m) => ({ type: m[1], required: m[2] === '*' || (m[1] === 'acceptance' && !/\boptional\b/.test(template.slice(m.index, template.indexOf(']', m.index)))), name: m[3] }));
  const hit = tags.find((t) => t.name === name);
  const ok = notCase ? !hit : hit && (!required || hit.required);
  if (!ok) {
    throw friendly({
      message: notCase ? `The form template has the field "${name}".` : `The form template does not have the ${required ? 'required ' : ''}field "${name}".`,
      cause: `its fields are ${h.listed(tags.map((t) => `${t.name} (${t.type}${t.required ? ', required' : ''})`))}`,
      hint: 'A field is a tag of the template: [type name …], with a star after the type when it is required.',
    });
  }
});

/**
 * Open a tab of the form editor.
 *
 * Example #1: When I open the "Mail" tab of the form
 * Example #2: When I open the "Messages" tab of the form
 * Example #3: And I open the "Form" tab of the form
 * Example #4: And I open the "Additional Settings" tab of the form
 * Example #5: When I open the "Mail" tab of the form
 */
When(/^I open the "([^"]*)" tab of the form$/, async function (name) {
  await openTab(this, name);
});

/**
 * Set a field of the form's mail, or of its second mail (the one often used as an answer to the sender): "To",
 * "From", "Subject", "Additional headers", "Message body", "File attachments".
 *
 * Example #1: When I set the "To" of the mail to "[_site_admin_email]"
 * Example #2: When I set the "Subject" of the mail to "New request: [your-subject]"
 * Example #3: And I set the "Additional headers" of the mail to "Reply-To: [your-work-email]"
 * Example #4: And I set the "To" of the second mail to "[your-work-email]"
 * Example #5: And I set the "Subject" of the second mail to "We received your request"
 */
When(/^I set the "([^"]*)" of the (second )?mail to "([^"]*)"$/, async function (label, second, value) {
  await openTab(this, 'Mail');
  await typeIn(await mailField(this, label, Boolean(second)), value);
});

/**
 * Turn the second mail of the form on or off ("Use Mail (2)").
 *
 * Example #1: When I turn on the second mail
 * Example #2: When I turn off the second mail
 * Example #3: And I turn on the second mail
 * Example #4: And I turn off the second mail
 * Example #5: Then I turn on the second mail
 */
When(/^I turn (on|off) the second mail$/, async function (state) {
  const panel = await openTab(this, 'Mail');
  const box = panel.locator('#wpcf7-mail-2-active');
  if (state === 'on') await box.check(); else await box.uncheck();
  await box.dispatchEvent('change');
});

/**
 * A field of the form's mail, or of its second mail, holds a value.
 *
 * Example #1: Then the "To" of the mail should be "[_site_admin_email]"
 * Example #2: Then the "Subject" of the mail should be "New request: [your-subject]"
 * Example #3: And the "To" of the second mail should be "[your-work-email]"
 * Example #4: And the "From" of the mail should be "[_site_title] <noreply@example.org>"
 * Example #5: Then the "Subject" of the second mail should be "We received your request"
 */
Then(/^the "([^"]*)" of the (second )?mail should be "([^"]*)"$/, async function (label, second, value) {
  await openTab(this, 'Mail');
  const actual = await (await mailField(this, label, Boolean(second))).inputValue();
  if (h.clean(actual) !== h.clean(value)) {
    throw friendly({ message: `The "${label}" of the ${second ? 'second ' : ''}mail is not "${value}".`, cause: `it is "${actual}"`, hint: 'The value is compared whole, white space aside.' });
  }
});

/**
 * Set one of the form's messages, named by the description above its field in the Messages tab.
 *
 * Example #1: When I set the message "Sender's message was sent successfully" to "Thanks, we will call you back."
 * Example #2: When I set the message "There is a field that the sender must fill in" to "This one is needed."
 * Example #3: And I set the message "Validation errors occurred" to "Please look at the fields again."
 * Example #4: And I set the message "Email address that the sender entered is invalid" to "That is not an address."
 * Example #5: When I set the message "There are terms that the sender must accept" to "Please accept the terms."
 */
When(/^I set the message "([^"]*)" to "([^"]*)"$/, async function (description, value) {
  await openTab(this, 'Messages');
  await typeIn(await messageField(this, description), value);
});

/**
 * One of the form's messages holds a value.
 *
 * Example #1: Then the message "Sender's message was sent successfully" should be "Thank you for your message. It has been sent."
 * Example #2: Then the message "There is a field that the sender must fill in" should be "Please fill out this field."
 * Example #3: And the message "Validation errors occurred" should be "One or more fields have an error. Please check and try again."
 * Example #4: And the message "Sender's message was sent successfully" should be "Thanks, we will call you back."
 * Example #5: Then the message "Email address that the sender entered is invalid" should be "Please enter an email address."
 */
Then(/^the message "([^"]*)" should be "([^"]*)"$/, async function (description, value) {
  await openTab(this, 'Messages');
  const actual = await (await messageField(this, description)).inputValue();
  if (h.clean(actual) !== h.clean(value)) {
    throw friendly({ message: `The message "${description}" is not "${value}".`, cause: `it is "${actual}"`, hint: 'The value is compared whole, white space aside.' });
  }
});

/**
 * Save the form with the editor's "Save" button, and wait for the page the site answers with.
 *
 * Example #1: When I save the form
 * Example #2: And I save the form
 * Example #3: Then I save the form
 * Example #4: When I save the form
 * Example #5: And I save the form
 */
When(/^I save the form$/, async function () {
  const box = await h.editor(this);
  const id = await h.editorFormId(this);
  if (id) await h.keepFormIfOfSite(this, id);
  await h.clickAndLoad(this, box.locator('#publishing-action button[name="wpcf7-save"]'), 'save the form');
  const notice = h.clean(await this.page.locator('#wpbody-content .notice, #wpbody-content .updated').first().textContent().catch(() => ''));
  if (!/Contact form (created|saved)/i.test(notice)) {
    throw friendly({ message: 'The form was not saved.', cause: notice ? `the screen says "${notice}"` : 'the screen shows no notice', hint: 'An account that may not edit forms cannot save one.' });
  }
});

/**
 * The configuration errors the plugin found in the saved form (an address it cannot use, a mail-tag of no field): how
 * many there are, in every tab.
 *
 * Example #1: Then the form should have no configuration errors
 * Example #2: Then the form should have 1 configuration error
 * Example #3: And the form should have 2 configuration errors
 * Example #4: And the form should have no configuration errors
 * Example #5: Then the form should have 3 configuration errors
 */
Then(/^the form should have (no|\d+) configuration errors?$/, async function (count) {
  const box = await h.editor(this);
  const wanted = count === 'no' ? 0 : Number(count);
  const errors = (await box.locator('ul.config-error li').allTextContents()).map(h.clean);
  if (errors.length !== wanted) {
    throw friendly({
      message: `The form has ${errors.length} configuration error${errors.length === 1 ? '' : 's'}, not ${wanted}.`,
      cause: errors.length ? `the errors: ${h.listed(errors)}` : 'the editor shows none',
      hint: 'The plugin checks a form when it is saved; its errors show under the fields of each tab.',
    });
  }
});

/**
 * The configuration error the plugin shows under a field of the mail, of the second mail, or of the form template.
 *
 * Example #1: Then the "To" of the mail should show the configuration error "Invalid mailbox syntax is used."
 * Example #2: Then the "Additional headers" of the mail should show the configuration error "Invalid mailbox syntax is used in the Reply-To field."
 * Example #3: And the "To" of the second mail should show the configuration error "Invalid mailbox syntax is used."
 * Example #4: And the "From" of the mail should show the configuration error "Sender email address does not belong to the site domain."
 * Example #5: Then the "Subject" of the mail should show the configuration error "There is a possible empty field."
 */
Then(/^the "([^"]*)" of the (second )?mail should show the configuration error "([^"]*)"$/, async function (label, second, words) {
  await openTab(this, 'Mail');
  const input = await mailField(this, label, Boolean(second));
  const described = await input.getAttribute('aria-describedby');
  const errors = described ? (await this.page.locator(`[id="${described}"] li`).allTextContents()).map(h.clean) : [];
  if (!errors.some((e) => h.holds(e, words)) || (await input.getAttribute('aria-invalid')) !== 'true') {
    throw friendly({
      message: `The "${label}" of the ${second ? 'second ' : ''}mail does not show the configuration error "${words}".`,
      cause: errors.length ? `it shows ${h.listed(errors)}` : 'it shows no configuration error',
      hint: 'The plugin checks a form when it is saved, and marks each field it found an error in.',
    });
  }
});

/**
 * The editor of a saved form shows the shortcode that puts the form on a page, with its title.
 *
 * Example #1: Then the editor should show the shortcode of the form
 * Example #2: And the editor should show the shortcode of the form
 * Example #3: Then the editor should not show the shortcode of the form
 * Example #4: And the editor should not show the shortcode of the form
 * Example #5: But the editor should show the shortcode of the form
 */
Then(/^the editor should( not)? show the shortcode of the form$/, async function (notCase) {
  const box = await h.editor(this);
  const title = await box.locator('#title').inputValue().catch(() => '');
  const field = box.locator('#wpcf7-shortcode');
  const value = (await field.count()) ? await field.inputValue() : '';
  const ok = /^\[[a-z0-9-]+ id="[0-9a-f]+" title="/.test(value) && value.includes(title);
  if (ok === Boolean(notCase)) {
    throw friendly({
      message: notCase ? 'The editor shows the shortcode of the form.' : 'The editor does not show the shortcode of the form.',
      cause: value ? `it shows "${value}"` : 'it shows no shortcode',
      hint: 'A form gets its shortcode once it is saved.',
    });
  }
});

/**
 * Copy the form of the editor ("Duplicate"), or delete it ("Delete", answered yes). A copy is named "<title>_copy" and
 * is deleted when the scenario ends.
 *
 * Example #1: When I copy the form
 * Example #2: When I delete the form
 * Example #3: And I copy the form
 * Example #4: And I delete the form
 * Example #5: Then I delete the form
 */
When(/^I (copy|delete) the form$/, async function (action) {
  const box = await h.editor(this);
  const title = await box.locator('#title').inputValue();
  const id = await h.editorFormId(this);
  if (!id) throw friendly({ message: `The form "${title}" cannot be ${action === 'copy' ? 'copied' : 'deleted'}: it was never saved.`, hint: 'Save it first: When I save the form.' });
  const link = box.locator('#submitdiv').getByText(action === 'copy' ? 'Duplicate' : 'Delete', { exact: true });
  if (!(await link.count())) {
    throw friendly({ message: `The editor offers no "${action === 'copy' ? 'Duplicate' : 'Delete'}".`, hint: 'An account that may not edit the form cannot copy or delete it.' });
  }
  if (action === 'copy') {
    h.removeFormsTitled(this, `${title}_copy`);
  } else {
    await h.keepFormIfOfSite(this, id);
    this.page.once('dialog', (dialog) => dialog.accept());
  }
  await h.clickAndLoad(this, link.first(), `${action} the form "${title}"`);
  const notice = h.clean(await this.page.locator('#wpbody-content .notice, #wpbody-content .updated').first().textContent().catch(() => ''));
  const wanted = action === 'copy' ? /Contact form created/i : /Contact form deleted/i;
  if (!wanted.test(notice)) {
    throw friendly({ message: `The form "${title}" was not ${action === 'copy' ? 'copied' : 'deleted'}.`, cause: notice ? `the screen says "${notice}"` : 'the screen shows no notice', hint: 'Only an account that may edit forms can do this.' });
  }
});

/**
 * An account that may not edit forms opens one: the editor says so and offers no "Save".
 *
 * Example #1: Then I should not be able to edit the form
 * Example #2: Then I should be able to edit the form
 * Example #3: And I should not be able to edit the form
 * Example #4: And I should be able to edit the form
 * Example #5: But I should not be able to edit the form
 */
Then(/^I should( not)? be able to edit the form$/, async function (notCase) {
  const box = await h.editor(this);
  const save = await box.locator('button[name="wpcf7-save"]').count();
  const text = h.clean(await box.textContent());
  const refused = !save && /not allowed to edit this contact form/i.test(text);
  if (refused !== Boolean(notCase)) {
    throw friendly({
      message: notCase ? 'The form can be edited: the editor offers "Save".' : 'The form cannot be edited.',
      cause: refused ? 'the editor says "You are not allowed to edit this contact form."' : 'the editor offers "Save"',
      hint: 'Editors and administrators edit forms; authors and contributors only read them.',
    });
  }
});

/**
 * Put a form on a new page of the site (its shortcode in the page's content, published), and go to that page. The
 * page is deleted when the scenario ends. The account logged in must be allowed to publish pages.
 *
 * Example #1: When I put the form "Webship test form" on a new page "Webship test page"
 * Example #2: When I put the form "Webship test quote request" on a new page "Webship test quote"
 * Example #3: And I put the form "Contact form 1" on a new page "Webship test contact"
 * Example #4: And I put the form "Webship test newsletter" on a new page "Webship test newsletter page"
 * Example #5: When I put the form "Webship event registration" on a new page "Webship test registration"
 */
When(/^I put the form "([^"]*)" on a new page "([^"]*)"$/, async function (formTitle, pageTitle) {
  const found = (await h.allForms(this)).filter((f) => h.same(f.title, formTitle));
  if (!found.length) {
    throw friendly({ message: `There is no form "${formTitle}" on the site.`, hint: 'Save the form first; a form is named by its title.' });
  }
  const session = await h.managerSession(this);
  const shortcode = `[contact-form-7 id="${found[0].id}" title="${formTitle}"]`;
  const created = await restRequest(this, '/wp/v2/pages', { method: 'POST', data: { title: pageTitle, status: 'publish', content: `<!-- wp:shortcode -->\n${shortcode}\n<!-- /wp:shortcode -->` } });
  if (created.status !== 201 || !created.json) {
    throw friendly({ message: `The page "${pageTitle}" could not be made.`, cause: `the site answered ${created.status}`, hint: 'Log in first as an account that may publish pages (an editor or an administrator).' });
  }
  const pageId = created.json.id;
  h.afterScenario(this, async () => {
    const { status } = await session.api(`/wp/v2/pages/${pageId}?force=true`, { method: 'DELETE' });
    if (status !== 200 && status !== 404) throw new Error(`The page "${pageTitle}" (id ${pageId}) could not be deleted (the REST API answered ${status}).`);
  });
  await navigate(this, created.json.link);
  await settle(this);
  await h.formReady(this, await h.theForm(this));
});
