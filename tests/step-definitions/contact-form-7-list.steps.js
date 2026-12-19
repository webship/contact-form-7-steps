'use strict';

// The list of forms in the administration ("Contact Forms"): the forms it lists, the mark of a form with
// configuration errors, its search, a copy made from a row ("Duplicate"), the forms deleted with the bulk action, and
// what an account that may not edit forms is offered there.

const { When, Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const { navigate } = require('@webship-js/wordpress-steps/tests/step-definitions/wordpress-helpers');
const { FORM_ADMIN_SCREENS } = require('./contact-form-7-defaults');
const h = require('./contact-form-7-helpers');

/** The list of forms must be the page: open it when the page is another. */
async function theList(world) {
  const page = world.page;
  if (!/[?&]page=wpcf7(&|$)/.test(page.url()) || (await page.locator('#wpcf7-contact-form-editor').count())) {
    await navigate(world, FORM_ADMIN_SCREENS['contact forms']);
  }
  const table = page.locator('table.wp-list-table');
  try {
    await table.waitFor({ state: 'visible', timeout: 10000 });
  } catch (err) {
    const text = h.clean(await page.locator('body').textContent().catch(() => ''));
    throw friendly({ message: 'The list of forms is not on the page.', cause: `the page ${page.url()} reads "${text.slice(0, 160)}"`, hint: 'Log in first as an account that may read the forms (an author or above).' });
  }
  return table;
}

/** The rows of the list, each with its title and its text. */
async function rowsOf(table) {
  return table.locator('tbody tr').evaluateAll((rows) => rows.map((r) => ({
    title: (r.querySelector('.row-title') || r.querySelector('td.title strong') || {}).textContent || '',
    text: r.textContent.replace(/\s+/g, ' ').trim(),
    noItems: r.classList.contains('no-items'),
  }))).then((rows) => rows.filter((r) => !r.noItems).map((r) => ({ ...r, title: h.clean(r.title) })));
}

/**
 * The list of forms lists a form, by its title, or not.
 *
 * Example #1: Then the list of forms should include "Contact form 1"
 * Example #2: Then the list of forms should include "Webship event registration"
 * Example #3: And the list of forms should include "Webship test form_copy"
 * Example #4: Then the list of forms should not include "Webship test form"
 * Example #5: And the list of forms should not include "Contact form 1"
 */
Then(/^the list of forms should( not)? include "([^"]*)"$/, async function (notCase, title) {
  const table = await theList(this);
  const rows = await rowsOf(table);
  const found = rows.some((r) => h.same(r.title, title));
  if (found === Boolean(notCase)) {
    throw friendly({ message: notCase ? `The list of forms includes "${title}".` : `The list of forms does not include "${title}".`, cause: `it lists ${h.listed(rows.map((r) => r.title))}`, hint: 'A form is named by its title; a search narrows the list.' });
  }
});

/**
 * The list marks a form whose configuration has errors ("has config errors" beside its title), or not.
 *
 * Example #1: Then the form "Webship test form" should be marked with configuration errors
 * Example #2: Then the form "Contact form 1" should not be marked with configuration errors
 * Example #3: And the form "Webship event registration" should not be marked with configuration errors
 * Example #4: And the form "Webship test quote request" should be marked with configuration errors
 * Example #5: But the form "Webship test form" should not be marked with configuration errors
 */
Then(/^the form "([^"]*)" should( not)? be marked with configuration errors$/, async function (title, notCase) {
  const table = await theList(this);
  const rows = await rowsOf(table);
  const row = rows.find((r) => h.same(r.title, title));
  if (!row) {
    throw friendly({ message: `The list of forms does not include "${title}".`, cause: `it lists ${h.listed(rows.map((r) => r.title))}`, hint: 'A form is named by its title.' });
  }
  const marked = /has config errors/i.test(row.text);
  if (marked === Boolean(notCase)) {
    throw friendly({ message: notCase ? `The form "${title}" is marked with configuration errors.` : `The form "${title}" is not marked with configuration errors.`, cause: `its row reads "${row.text.slice(0, 160)}"`, hint: 'The list marks a form the plugin found configuration errors in when it was saved.' });
  }
});

/**
 * Search the list of forms with its search box, and wait for the list it answers with.
 *
 * Example #1: When I search the forms for "registration"
 * Example #2: When I search the forms for "Contact"
 * Example #3: And I search the forms for "Webship test form"
 * Example #4: When I search the forms for "no form has this title"
 * Example #5: And I search the forms for "event"
 */
When(/^I search the forms for "([^"]*)"$/, async function (words) {
  await theList(this);
  await this.page.locator('#wpcf7-contact-search-input').fill(words);
  await h.clickAndLoad(this, this.page.locator('#search-submit'), `search the forms for "${words}"`);
  await theList(this);
});

/**
 * Copy a form from its row of the list ("Duplicate"). The copy, "<title>_copy", is deleted when the scenario ends.
 *
 * Example #1: When I copy the form "Contact form 1" from the list
 * Example #2: When I copy the form "Webship event registration" from the list
 * Example #3: And I copy the form "Webship test form" from the list
 * Example #4: When I copy the form "Contact form 1" from the list
 * Example #5: And I copy the form "Webship event registration" from the list
 */
When(/^I copy the form "([^"]*)" from the list$/, async function (title) {
  const table = await theList(this);
  const rows = table.locator('tbody tr');
  const all = await rowsOf(table);
  const index = all.findIndex((r) => h.same(r.title, title));
  if (index < 0) throw friendly({ message: `The list of forms has no form "${title}".`, cause: `it lists ${h.listed(all.map((r) => r.title))}`, hint: 'A form is named by its title.' });
  const row = rows.nth(index);
  const link = row.locator('.row-actions .copy a');
  if (!(await link.count())) throw friendly({ message: `The row of "${title}" offers no "Duplicate".`, hint: 'Only an account that may edit forms can copy one.' });
  h.removeFormsTitled(this, `${title}_copy`);
  // The row's links show when the pointer is over the row, as for a person.
  await row.hover();
  await h.clickAndLoad(this, link, `copy the form "${title}"`);
  const notice = h.clean(await this.page.locator('#wpbody-content .notice, #wpbody-content .updated').first().textContent().catch(() => ''));
  if (!/Contact form created/i.test(notice)) throw friendly({ message: `The form "${title}" was not copied.`, cause: notice ? `the screen says "${notice}"` : 'the screen shows no notice', hint: 'Only an account that may edit forms can copy one.' });
});

/**
 * Delete forms with the list's bulk action: their boxes ticked, "Delete" chosen and applied.
 *
 * Example #1: When I delete the forms "Webship test form" from the list
 * Example #2: When I delete the forms "Webship test form", "Webship test form_copy" from the list
 * Example #3: And I delete the forms "Webship test quote request" from the list
 * Example #4: When I delete the forms "Contact form 1_copy" from the list
 * Example #5: And I delete the forms "Webship test form_copy" from the list
 */
When(/^I delete the forms "(.*)" from the list$/, async function (list) {
  const titles = h.items(list);
  const table = await theList(this);
  const rows = table.locator('tbody tr');
  const all = await rowsOf(table);
  for (const title of titles) {
    const index = all.findIndex((r) => h.same(r.title, title));
    if (index < 0) throw friendly({ message: `The list of forms has no form "${title}".`, cause: `it lists ${h.listed(all.map((r) => r.title))}`, hint: 'A form is named by its title.' });
    const box = rows.nth(index).locator('.check-column input[type=checkbox]');
    if (!(await box.count())) throw friendly({ message: `The row of "${title}" has no box to tick.`, hint: 'Only an account that may delete forms gets the bulk actions.' });
    await box.check();
  }
  await this.page.selectOption('#bulk-action-selector-top', 'delete');
  await h.clickAndLoad(this, this.page.locator('#doaction'), `delete ${h.listed(titles)}`);
  const notice = h.clean(await this.page.locator('#wpbody-content .notice, #wpbody-content .updated').first().textContent().catch(() => ''));
  if (!/deleted/i.test(notice)) throw friendly({ message: `The forms ${h.listed(titles)} were not deleted.`, cause: notice ? `the screen says "${notice}"` : 'the screen shows no notice', hint: 'Only an account that may delete forms can.' });
});

/**
 * What the list offers an account: "Add Contact Form", and a row's "Duplicate" and box for the bulk actions. An
 * author reads the list and none of these.
 *
 * Example #1: Then the list of forms should offer to add a form
 * Example #2: Then the list of forms should not offer to add a form
 * Example #3: And the list of forms should offer to copy "Contact form 1"
 * Example #4: And the list of forms should not offer to copy "Contact form 1"
 * Example #5: But the list of forms should not offer to add a form
 */
Then(/^the list of forms should( not)? offer to (?:add a form|copy "([^"]*)")$/, async function (notCase, title) {
  const what = title ? `copy "${title}"` : 'add a form';
  const table = await theList(this);
  let offered;
  if (title) {
    const all = await rowsOf(table);
    const index = all.findIndex((r) => h.same(r.title, title));
    if (index < 0) throw friendly({ message: `The list of forms has no form "${title}".`, cause: `it lists ${h.listed(all.map((r) => r.title))}`, hint: 'A form is named by its title.' });
    offered = (await table.locator('tbody tr').nth(index).locator('.row-actions .copy a').count()) > 0;
  } else {
    offered = (await this.page.locator('.wrap .page-title-action', { hasText: /Add/ }).count()) > 0;
  }
  if (offered === Boolean(notCase)) {
    throw friendly({ message: notCase ? `The list of forms offers to ${what}.` : `The list of forms does not offer to ${what}.`, hint: 'Editors and administrators add and copy forms; authors only read the list.' });
  }
});
