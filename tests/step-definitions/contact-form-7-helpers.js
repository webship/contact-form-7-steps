'use strict';

// Shared helpers for the step files of the forms: the form a visitor fills in, the mail it sends and the forms'
// administration.
//
// Not a step file: it registers no step definitions and no hooks. It holds the plumbing the step files share, on top
// of the WordPress pack's helpers (the page budget, navigation, the users registry):
//
//   - the form on the page: `.wpcf7 form`, whose `data-status` says where it is ("init", "validating", "submitting",
//     then "sent", "invalid", "unaccepted", "spam", "aborted", "failed", and "resetting" after a sent form is
//     cleared); a send ends with the plugin's own `wpcf7submit` event on the form;
//   - a field of the form by the words a person reads beside it: the label that holds it, the legend of the fieldset
//     around a group of boxes, or the question of a quiz; a field's error is the plugin's `.wpcf7-not-valid-tip`;
//   - the mail catcher (Mailpit) the site's mail goes to, read through its API;
//   - the manager's session of the site, which puts back what a scenario changed in the forms' administration
//     through the plugin's own REST routes (`/contact-form-7/v1/contact-forms`).

const fs = require('fs');
const path = require('path');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const {
  budget,
  settle,
  siteRoot,
  resolveUser,
} = require('@webship-js/wordpress-steps/tests/step-definitions/wordpress-helpers');

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

/** White space collapsed, typographic dashes and quotes made plain, trimmed. */
function clean(text) {
  return String(text === null || text === undefined ? '' : text)
    .replace(/[‒-―−]/g, '-')
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[  ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A list for a failure message: "a", "b" and "c", or (none). */
function listed(items) {
  const all = (items || []).map((i) => `"${clean(i)}"`);
  if (!all.length) return '(none)';
  return all.length > 12 ? `${all.slice(0, 12).join(', ')} and ${all.length - 12} more` : all.join(', ');
}

/** The same text for a person: letter case, white space, dashes and quotes aside. */
function same(a, b) {
  return clean(a).toLowerCase() === clean(b).toLowerCase();
}

/** Whether a text holds another, letter case, white space, dashes and quotes aside. */
function holds(text, part) {
  return clean(text).toLowerCase().includes(clean(part).toLowerCase());
}

/** The items of a list written in a step: "a", "b" and "c" (the quotes of the step already stripped of the ends). */
function items(text) {
  return String(text).split(/"\s*(?:,|and)\s*"/).map((i) => i.replace(/^"|"$/g, '').trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Waiting
// ---------------------------------------------------------------------------

/**
 * Read something of the page again and again until `ok` holds for it, or the wait budget (twice the page budget, at
 * least 10 seconds) is spent; then fail with the message `fail` builds from the last reading.
 */
async function eventually(world, read, ok, fail, timeout) {
  const deadline = Date.now() + (timeout || Math.max(budget(world) * 2, 10000));
  let value;
  for (;;) {
    try {
      value = await read();
    } catch (err) {
      value = undefined;
      if (Date.now() > deadline) throw err;
    }
    if (value !== undefined && ok(value)) return value;
    if (Date.now() > deadline) break;
    await world.page.waitForTimeout(200);
  }
  throw friendly(await fail(value));
}

/** Click a link or a button that loads a page, and wait for that page. */
async function clickAndLoad(world, locator, what) {
  try {
    await Promise.all([
      world.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
      locator.click(),
    ]);
  } catch (err) {
    throw friendly({ message: `Could not ${what}: the site did not answer with a page.`, cause: err, hint: `The browser is at ${world.page.url()}.` });
  }
  await settle(world);
}

// ---------------------------------------------------------------------------
// The form on the page
// ---------------------------------------------------------------------------

/** The settings of `worldParameters.forms`. */
function forms(world) {
  return (world.parameters && world.parameters.forms) || {};
}

/** The form on the page: the first one, or the one a step of the scenario worked with. */
async function theForm(world) {
  const page = world.page;
  const all = page.locator('.wpcf7 form');
  try {
    await all.first().waitFor({ state: 'attached', timeout: Math.max(budget(world) * 2, 10000) });
  } catch (err) {
    throw friendly({
      message: 'There is no form of the plugin on this page.',
      cause: `the page ${page.url()} holds no ".wpcf7 form"`,
      hint: 'Go to the page that shows the form first (When I go to "/contact/"); a form shows where its shortcode or its block is.',
    });
  }
  return all.first();
}

/**
 * Wait until the plugin's script has taken the form over: the wrapper's class turns from "no-js" to "js" and the
 * form says "init" or a result, not "validating" (the plugin checks a field each time one changes).
 */
async function formReady(world, form) {
  await eventually(
    world,
    () => form.evaluate((f) => ({ js: f.closest('.wpcf7').classList.contains('js'), status: f.getAttribute('data-status') })),
    (v) => v.js && !['validating', 'submitting', 'resetting'].includes(v.status),
    (v) => ({
      message: 'The form did not get ready.',
      cause: v ? `its script ${v.js ? 'runs' : 'did not take it over'}, its status is "${v.status}"` : 'the form was not found',
      hint: 'The plugin\'s script (includes/js/index.js) must load on the page: check the browser console.',
    }),
  );
}

/**
 * The fields of the form, each with the words a person reads for it: the label that holds it (its own words, not
 * those of the field inside), the legend of the fieldset of a group of boxes, the question of a quiz, else its name.
 */
async function fieldsOf(form) {
  return form.locator('.wpcf7-form-control-wrap[data-name]').evaluateAll((wraps) => wraps.map((wrap, index) => {
    const tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim();
    const names = [];
    const quiz = wrap.querySelector('.wpcf7-quiz-label');
    if (quiz) names.push(tidy(quiz.textContent));
    const label = wrap.parentElement && wrap.parentElement.closest('label');
    if (label) {
      const copy = label.cloneNode(true);
      copy.querySelectorAll('.wpcf7-form-control-wrap').forEach((w) => w.remove());
      names.push(tidy(copy.textContent));
    }
    const fieldset = wrap.closest('fieldset:not(.hidden-fields-container)');
    if (fieldset) {
      const legend = fieldset.querySelector('legend');
      if (legend) names.push(tidy(legend.textContent));
    }
    const control = wrap.querySelector('input:not([type=hidden]), select, textarea');
    if (control && control.getAttribute('aria-label')) names.push(tidy(control.getAttribute('aria-label')));
    if (control && control.getAttribute('placeholder')) names.push(tidy(control.getAttribute('placeholder')));
    const kind = (() => {
      if (!control) return 'unknown';
      if (control.tagName === 'SELECT') return 'select';
      if (control.tagName === 'TEXTAREA') return 'textarea';
      if (wrap.querySelector('.wpcf7-acceptance')) return 'acceptance';
      return control.type;
    })();
    return { index, name: wrap.dataset.name, names: names.filter(Boolean), kind };
  }));
}

/** A field of the form by its words: exactly first, then the words it starts with. */
async function field(world, label) {
  const form = await theForm(world);
  await formReady(world, form);
  const all = await fieldsOf(form);
  const wanted = clean(label).toLowerCase();
  const strip = (n) => clean(n).toLowerCase().replace(/\s*\*$/, '');
  let hit = all.find((f) => f.names.some((n) => strip(n) === wanted.replace(/\s*\*$/, '')));
  if (!hit) hit = all.find((f) => f.names.some((n) => strip(n).startsWith(wanted)));
  if (!hit) hit = all.find((f) => same(f.name, label));
  if (!hit) {
    throw friendly({
      message: `The form has no field "${label}".`,
      cause: `its fields are ${listed(all.map((f) => f.names[0] || f.name))}`,
      hint: 'A field is named by the words a person reads beside it: its label, the legend of its group of boxes, or its question.',
    });
  }
  const wrap = form.locator(`.wpcf7-form-control-wrap[data-name="${hit.name}"]`).first();
  return { ...hit, label: hit.names[0] || hit.name, wrap, form };
}

/** The error the plugin shows under a field ("Please fill out this field."), or "" when it shows none. */
async function fieldError(entry) {
  const tip = entry.wrap.locator('.wpcf7-not-valid-tip');
  if (!(await tip.count())) return '';
  return clean(await tip.first().textContent());
}

/** Every field error the form shows, by the field's words. */
async function fieldErrors(world) {
  const form = await theForm(world);
  const all = await fieldsOf(form);
  const errors = [];
  for (const f of all) {
    const tip = form.locator(`.wpcf7-form-control-wrap[data-name="${f.name}"] .wpcf7-not-valid-tip`);
    if (await tip.count()) errors.push({ field: f.names[0] || f.name, error: clean(await tip.first().textContent()) });
  }
  return errors;
}

/** What the form says after a send: its status and the words of its answer. */
async function formState(form) {
  return form.evaluate((f) => ({
    status: f.getAttribute('data-status') || '',
    answer: (f.querySelector('.wpcf7-response-output') || {}).textContent || '',
    announced: ((f.closest('.wpcf7') || f).querySelector('.screen-reader-response') || {}).textContent || '',
    sends: (window.__webshipFormSends || 0),
  }));
}

/** The words of a form's status, for messages. */
const STATUS_WORDS = {
  init: 'not sent yet',
  sent: 'sent',
  invalid: 'refused: one or more fields have an error',
  unaccepted: 'refused: a box that must be ticked is not',
  spam: 'refused as spam',
  aborted: 'stopped',
  failed: 'not sent: the mail failed',
  resetting: 'being cleared',
};

/**
 * Press the form's send button and wait for the plugin's answer: its `wpcf7submit` event, then the end of the clearing
 * it does after a sent form ("resetting").
 */
async function sendForm(world, buttonLabel) {
  const form = await theForm(world);
  await formReady(world, form);
  const button = buttonLabel
    ? form.locator('input[type=submit], button[type=submit], button:not([type])').filter({ hasText: buttonLabel }).or(form.locator(`input[type=submit][value="${String(buttonLabel).replace(/"/g, '\\"')}"]`)).first()
    : form.locator('input[type=submit], button[type=submit]').first();
  if (!(await button.count())) {
    throw friendly({
      message: buttonLabel ? `The form has no send button "${buttonLabel}".` : 'The form has no send button.',
      hint: 'The form template needs a [submit] tag.',
    });
  }
  if (await button.isDisabled()) {
    throw friendly({
      message: 'The form cannot be sent: its send button is disabled.',
      cause: 'the plugin disables it while a box that must be ticked (an acceptance) is not ticked',
      hint: 'Tick the box first (When I tick the box "I agree …").',
    });
  }
  await form.evaluate((f) => {
    window.__webshipFormSends = window.__webshipFormSends || 0;
    if (!f.__webshipWatched) {
      f.__webshipWatched = true;
      f.addEventListener('wpcf7submit', () => { window.__webshipFormSends += 1; f.__webshipAnswered = true; });
    }
    f.__webshipAnswered = false;
  });
  await button.click();
  await eventually(
    world,
    () => form.evaluate((f) => ({ answered: f.__webshipAnswered, status: f.getAttribute('data-status') })),
    (v) => v.answered && !['submitting', 'resetting', 'validating'].includes(v.status),
    (v) => ({
      message: 'The form was sent, but the site did not answer.',
      cause: v ? `the form's status is still "${v.status}"` : 'the form went away',
      hint: 'The form posts to the REST API (/wp-json/contact-form-7/v1/…/feedback): check that the REST API answers and the server log.',
    }),
    Math.max(budget(world) * 10, 30000),
  );
  world.formSent = true;
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

/** A file a step attaches: a path, else a file of the project's tests/fixtures/, else one this pack ships. */
function fixture(name) {
  const candidates = [
    path.resolve(process.cwd(), name),
    path.resolve(process.cwd(), 'tests', 'fixtures', name),
    path.resolve(__dirname, '..', 'fixtures', name),
  ];
  const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
  if (!found) {
    throw friendly({
      message: `There is no file "${name}" to attach.`,
      cause: `looked at ${candidates.join(', ')}`,
      hint: 'Put the file in tests/fixtures/ of the project, or give its path from the project folder. This pack ships notes.txt, notes.pdf and notes.csv.',
    });
  }
  return found;
}

// ---------------------------------------------------------------------------
// The mail catcher
// ---------------------------------------------------------------------------

/** The address of the mail catcher's web interface and API (Mailpit). */
function mailUrl(world) {
  const own = world.parameters && world.parameters.mailUrl;
  return String(own || `${siteRoot(world.launchUrl)}:8026`).replace(/\/+$/, '');
}

/** The mail the catcher holds, newest first, each with its subject, addresses, attachments and when it came. */
async function mailbox(world) {
  const url = `${mailUrl(world)}/api/v1/messages?limit=200`;
  let response;
  try {
    response = await world.context.request.get(url, { failOnStatusCode: false });
  } catch (err) {
    throw friendly({
      message: 'The mail catcher did not answer.',
      cause: err,
      hint: `Set worldParameters.mailUrl in cucumber.js to the address of the site's Mailpit (now ${mailUrl(world)}); a DDEV project serves it at port 8026 of the site.`,
    });
  }
  if (response.status() !== 200) {
    throw friendly({
      message: `The mail catcher answered ${response.status()} at ${url}.`,
      hint: 'worldParameters.mailUrl must be the address of a Mailpit (its API is /api/v1/messages).',
    });
  }
  const json = await response.json();
  return (json.messages || []).map((m) => ({
    id: m.ID,
    subject: m.Subject || '',
    to: (m.To || []).map((a) => a.Address),
    from: m.From ? m.From.Address : '',
    fromName: m.From ? m.From.Name : '',
    replyTo: (m.ReplyTo || []).map((a) => a.Address),
    attachments: m.Attachments || 0,
    created: Date.parse(m.Created),
  }));
}

/** One message in full: its text and the names of its attachments. */
async function mailMessage(world, id) {
  const response = await world.context.request.get(`${mailUrl(world)}/api/v1/message/${id}`, { failOnStatusCode: false });
  const json = await response.json();
  return {
    text: json.Text || '',
    html: json.HTML || '',
    attachments: (json.Attachments || []).map((a) => a.FileName),
  };
}

/** An address written in a step: an address, or the handle of an account of the users registry. */
function address(world, text) {
  if (/@/.test(text)) return text;
  const users = (world.parameters && world.parameters.users) || {};
  const entry = users[text];
  if (entry && entry.email) return entry.email;
  throw friendly({
    message: `"${text}" is not an address, nor an account of the users registry with an email.`,
    hint: `Write an address (visitor@example.org) or a handle of worldParameters.users with its email. Known handles: ${Object.keys(users).join(', ') || '(none)'}.`,
  });
}

/** The mail of the scenario (it came after the scenario started) whose subject holds the words, to an address. */
async function mailsOf(world, subject, to) {
  // The mail catcher and the site share the machine's clock.
  const since = world.formScenarioStartedAt || 0;
  const all = await mailbox(world);
  return {
    all: all.filter((m) => m.created >= since),
    hits: all.filter((m) => m.created >= since && holds(m.subject, subject) && (!to || m.to.some((a) => same(a, to)))),
  };
}

/** The newest mail of the scenario with these words in its subject, waited for. */
async function theMail(world, subject) {
  const found = await eventually(
    world,
    () => mailsOf(world, subject),
    (v) => v.hits.length > 0,
    (v) => ({
      message: `No mail "${subject}" came during the scenario.`,
      cause: `the mail of the scenario: ${v ? listed(v.all.map((m) => `${m.subject} (to ${m.to.join(', ')})`)) : '(the catcher did not answer)'}`,
      hint: 'The form sends its mail when it is sent; a mail is named by words of its subject.',
    }),
    Math.max(budget(world) * 5, 15000),
  );
  return found.hits[0];
}

// ---------------------------------------------------------------------------
// The administration
// ---------------------------------------------------------------------------

/** The handle of the account that puts back what a scenario changed in the forms (the site's administrator). */
function manager(world) {
  return forms(world).manager || 'admin';
}

/** Playwright, as webship-js has it. */
function playwrightModule() {
  const from = [path.dirname(require.resolve('webship-js/package.json')), process.cwd()];
  return require(require.resolve('playwright', { paths: from }));
}

/** The transport settings of the suite's browser contexts (playwright.config's HTTPS setting, proxy, certificates). */
function transportOptions() {
  let from = {};
  try {
    const config = require(path.join(process.cwd(), 'playwright.config'));
    from = (config && (config.contextOptions || (config.default && config.default.contextOptions))) || {};
  } catch { /* no configuration: the defaults */ }
  const options = {};
  for (const key of ['ignoreHTTPSErrors', 'proxy', 'clientCertificates']) {
    if (from[key] !== undefined) options[key] = from[key];
  }
  return options;
}

// Per site, for the run: the manager's session of the site (a request context of its own).
const MANAGER_RUNS = new Map();

/** The manager's session of the site for the run: `api(route, options)` for /wp-json. */
async function managerSession(world) {
  const root = siteRoot(world.launchUrl);
  if (MANAGER_RUNS.has(root)) return MANAGER_RUNS.get(root);
  const run = (async () => {
    const { username, password } = resolveUser(world, manager(world));
    const request = await playwrightModule().request.newContext(transportOptions());
    await request.get(`${root}/wp-login.php`, { failOnStatusCode: false });
    await request.post(`${root}/wp-login.php`, { form: { log: username, pwd: password, testcookie: '1' }, failOnStatusCode: false, maxRedirects: 0 });
    const nonce = (await (await request.get(`${root}/wp-admin/admin-ajax.php?action=rest-nonce`, { failOnStatusCode: false })).text()).trim();
    if (!/^[a-f0-9]{6,}$/i.test(nonce)) {
      await request.dispose().catch(() => {});
      throw new Error(`The manager account ("${manager(world)}") could not sign in to the site, so what a scenario changed in the forms is not put back.`);
    }
    const headers = { Accept: 'application/json', 'X-WP-Nonce': nonce };
    const api = async (route, { method = 'GET', data } = {}) => {
      const response = await request.fetch(`${root}/wp-json${route}`, { method, data, headers, failOnStatusCode: false });
      let json = null;
      try { json = JSON.parse(await response.text()); } catch { /* not JSON */ }
      return { status: response.status(), json };
    };
    return { request, api, root };
  })();
  MANAGER_RUNS.set(root, run);
  run.catch(() => MANAGER_RUNS.delete(root));
  return run;
}

async function managerEnd() {
  const runs = [...MANAGER_RUNS.values()];
  MANAGER_RUNS.clear();
  for (const run of runs) {
    try { await (await run).request.dispose(); } catch { /* gone */ }
  }
}

/** Every form of the site, as the manager reads them: id and title. */
async function allForms(world) {
  const session = await managerSession(world);
  const found = [];
  for (let offset = 0; ; offset += 100) {
    const { status, json } = await session.api(`/contact-form-7/v1/contact-forms?per_page=100&offset=${offset}`);
    if (status !== 200 || !Array.isArray(json)) throw new Error(`The forms could not be listed (the REST API answered ${status}).`);
    found.push(...json.map((f) => ({ id: f.id, title: f.title })));
    if (json.length < 100) break;
  }
  return found;
}

/** A job run when the scenario ends, whatever its outcome. */
function afterScenario(world, job) {
  if (!world.formCleanup) world.formCleanup = [];
  world.formCleanup.push(job);
}

/** When the scenario ends, the forms of these titles go (a form a step made, or a copy of one). */
function removeFormsTitled(world, ...titles) {
  const wanted = new Set(titles.map((t) => clean(t).toLowerCase()));
  if (!world.formTitlesToRemove) {
    world.formTitlesToRemove = new Set();
    afterScenario(world, async () => {
      const session = await managerSession(world);
      const gone = [];
      for (const f of await allForms(world)) {
        if (world.formTitlesToRemove.has(clean(f.title).toLowerCase())) {
          const { status } = await session.api(`/contact-form-7/v1/contact-forms/${f.id}`, { method: 'DELETE' });
          if (status !== 200) throw new Error(`The form "${f.title}" (id ${f.id}) could not be deleted (the REST API answered ${status}).`);
          gone.push(f.title);
        }
      }
      return gone;
    });
  }
  for (const t of wanted) world.formTitlesToRemove.add(t);
}

/**
 * Before a step changes a form that was there before the scenario: keep its fields, mail, messages and settings, and
 * put them back when the scenario ends. Once a form a scenario.
 */
async function keepForm(world, id) {
  if (!world.formsKept) world.formsKept = new Set();
  if (world.formsKept.has(String(id))) return;
  world.formsKept.add(String(id));
  const session = await managerSession(world);
  const { status, json } = await session.api(`/contact-form-7/v1/contact-forms/${id}`);
  if (status !== 200 || !json) throw new Error(`The form ${id} could not be read before the scenario changed it (the REST API answered ${status}).`);
  const kept = {
    title: json.title,
    locale: json.locale,
    form: json.properties.form.content,
    mail: json.properties.mail,
    mail_2: json.properties.mail_2,
    messages: json.properties.messages,
    additional_settings: json.properties.additional_settings.content,
    context: 'save',
  };
  afterScenario(world, async () => {
    const back = await session.api(`/contact-form-7/v1/contact-forms/${id}`, { method: 'PUT', data: kept });
    if (back.status === 404) return;
    if (back.status !== 200) throw new Error(`The form "${kept.title}" (id ${id}) could not be put back (the REST API answered ${back.status}).`);
  });
}

/** Keep a form to put back when the scenario ends, unless it is one the scenario made (it is deleted then). */
async function keepFormIfOfSite(world, id) {
  if (world.formsKept && world.formsKept.has(String(id))) return;
  const session = await managerSession(world);
  const { json } = await session.api(`/contact-form-7/v1/contact-forms/${id}`);
  if (json && world.formTitlesToRemove && world.formTitlesToRemove.has(clean(json.title).toLowerCase())) return;
  await keepForm(world, id);
}

/** The id of the form the editor shows (its post_ID field), or "" on a form that was never saved. */
async function editorFormId(world) {
  const value = await world.page.locator('#post_ID').inputValue().catch(() => '');
  return value && value !== '-1' ? value : '';
}

/** The editor of a form must be the page: its title field and its tabs. */
async function editor(world) {
  const page = world.page;
  const box = page.locator('#wpcf7-contact-form-editor');
  try {
    await box.waitFor({ state: 'visible', timeout: Math.max(budget(world) * 2, 10000) });
  } catch (err) {
    const text = clean(await page.locator('#wpbody-content, body').first().textContent().catch(() => ''));
    throw friendly({
      message: 'The form editor is not on the page.',
      cause: `the page ${page.url()} reads "${text.slice(0, 160)}"`,
      hint: 'Open a form first (When I open the form "…", or When I start a new form "…"); an account that may not edit forms gets no editor.',
    });
  }
  return box;
}

module.exports = {
  clean,
  listed,
  same,
  holds,
  items,
  eventually,
  clickAndLoad,
  forms,
  theForm,
  formReady,
  fieldsOf,
  field,
  fieldError,
  fieldErrors,
  formState,
  STATUS_WORDS,
  sendForm,
  fixture,
  mailUrl,
  mailbox,
  mailMessage,
  address,
  mailsOf,
  theMail,
  manager,
  managerSession,
  managerEnd,
  allForms,
  afterScenario,
  removeFormsTitled,
  keepForm,
  keepFormIfOfSite,
  editorFormId,
  editor,
};
