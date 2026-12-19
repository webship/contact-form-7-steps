<p align="center"><img src="https://raw.githubusercontent.com/webship/contact-form-7-steps/2.0.x/assets/logo.svg" alt="Contact Form 7 logo" width="96"></p>

# contact-form-7-steps

[![Test](https://github.com/webship/contact-form-7-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/contact-form-7-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/contact-form-7-steps) · [GitHub](https://github.com/webship/contact-form-7-steps) · [Issues](https://github.com/webship/contact-form-7-steps/issues) · [Releases](https://github.com/webship/contact-form-7-steps/releases) · [Docs](https://webship.co/docs/webship-js/2.0.x/contact-form-7-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing the forms of a WordPress site made with Contact Form 7, with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js.

`@webship-js/contact-form-7-steps` is an extension of [`@webship-js/wordpress-steps`](https://github.com/webship/wordpress-steps).
It depends on that pack and loads it, so a forms project installs this one pack and has both. The WordPress pack gives
the login by a handle of the users registry, the administration screens, menus and notices and the rest of the site.
This pack adds the forms:

- **the form a visitor fills in**: its fields, named by the words a person reads beside them (a label, the legend of a
  group of boxes, the question of a quiz), typed in, chosen, ticked, a file attached, the box of agreement, the quiz,
  and the send, which waits for the plugin's own answer;
- **the answer**: sent or not, the words under the form, what it announces to a screen reader, the error under each
  field and how many fields show one;
- **the mail it sends**, read in the local mail catcher (Mailpit): who it reaches, what it reads, who it comes from and
  replies to, the file it carries, and that a refused form sends none;
- **building a form in the administration**: a new form, a field added with the field generators, the template, the two
  mails, the messages, the save, the configuration errors the plugin finds, the shortcode, a copy and a deletion, and
  the form put on a new page;
- **the list of forms**: what it lists, the mark of a form with configuration errors, its search, a copy, the bulk
  delete, and what an author is refused.

No step phrase names the platform: a scenario reads `When I enter "Visitor Test" in the "Your name" field` and `Then a
mail "registration" should reach "administrator@example.com"`.

CI builds a real site with [DDEV](https://ddev.com) on the runner: the latest WordPress with the latest Contact Form 7
from the plugin directory, the accounts of the suite and two forms with their pages. It does this on a block theme
(Node.js 24) and on a classic theme (Node.js 26), and on every push and pull request it runs the whole suite twice,
comparing what the site holds before and after each run, then the assertions that must fail. See
[The test site](#the-test-site) and [`.github/workflows/test.yml`](.github/workflows/test.yml).

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, python3, and Node.js 24 or later with npm. PHP, WP-CLI,
the database and the mail catcher run in DDEV's containers.

**1. The site.** The pack's own build script (the one CI runs) makes the site in a DDEV project of type `wordpress`.
It installs the latest WordPress, Contact Form 7 from the plugin directory, the theme WordPress installs with, the three
accounts of [Test users](#test-users) and the test forms (see [The test site](#the-test-site)). It takes about two
minutes.

```bash
git clone https://github.com/webship/contact-form-7-steps.git
SITE_DIR="$PWD/forms-site" contact-form-7-steps/.github/scripts/build-ddev-site.sh
```

The forms answer at `https://contactform7steps.ddev.site/event-registration/` and `https://contactform7steps.ddev.site/contact/`,
and the site's mail at `https://contactform7steps.ddev.site:8026`. The accounts are `administrator`, `editor` and
`author`, each with the password `dD.123123ddd` (step 3 names them).

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its Contact Form 7
plugin builds the same site instead. The plugin works on top of the WordPress plugin, in a sites folder of the
workspace: `dev/` here, the one `--with-needs` adds to a new workspace; `test/`, `sandboxes/` and `demos/` work the
same.

```bash
bash core/scripts/plugins.sh --require contact-form-7 --with-needs
bash core/scripts/plugins.sh --activate contact-form-7 --with-needs
bash core/scripts/plugins.sh --install contact-form-7
bash dev/cmd-contact-form-7-project.sh cf7site --install --add-users --sample-forms
```

Those forms answer at `https://cf7site.ddev.site/event-registration/`, and the mail at `https://cf7site.ddev.site:8026`.
`--sample-forms` adds the two forms and their pages the features name. Its accounts are the plugin's: the same three,
with the workspace's shared password `dD.123123ddd`.

**2. A test project.**

```bash
mkdir forms-tests && cd forms-tests
npm init -y
npm install --save-dev webship-js @webship-js/contact-form-7-steps
npx init-webship-js
```

`npx init-webship-js` writes `cucumber.js`, `playwright.config.ts`, the `tests/` folders with a first feature and the
`npm test` scripts, and installs Chromium. npm may run it already when it installs webship-js; a second run changes
nothing. npm installs `@webship-js/wordpress-steps` along with the pack.

**3. `cucumber.js`.** Replace the file with the wiring of the pack:

- the step files of webship-js and of the pack (which loads the WordPress pack's itself);
- the tags that keep the assertions that must fail out of a normal run;
- the address of the site and of its mail catcher, and the account that puts back what a scenario changed;
- the accounts (the JSON of [Test users](#test-users)).

The first lines are the starter's own: a feature named on the command line runs alone.

```javascript
// A feature file or a scenario (file:line) named on the command line runs alone:
// cucumber-js 12 would add it to the paths below, so `paths` is left empty then.
const OPTIONS_WITH_A_VALUE = new Set([
  '-c', '--config', '-f', '--format', '--format-options', '--i18n-keywords',
  '-i', '--import', '-l', '--loader', '--language', '--name', '--order',
  '-p', '--profile', '--parallel', '--plugin', '--plugin-options',
  '-r', '--require', '--require-module', '--retry', '--retry-tag-filter',
  '--shard', '-t', '--tags', '--world-parameters',
]);

function commandLinePaths() {
  if (!/cucumber(-js|\.js)?$/.test(String(process.argv[1] || ''))) return [];
  const args = process.argv.slice(2);
  const paths = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i].startsWith('-')) {
      if (OPTIONS_WITH_A_VALUE.has(args[i])) i += 1;
    } else {
      paths.push(args[i]);
    }
  }
  return paths;
}

const launchUrl = (process.env.LAUNCH_URL || 'https://contactform7steps.ddev.site').replace(/\/+$/, '');

module.exports = {
  default: {
    requireModule: ['tsx/cjs'],
    require: [
      'node_modules/webship-js/tests/step-definitions/**/*.js',
      'node_modules/@webship-js/contact-form-7-steps/tests/step-definitions/**/*.js',
      'tests/step-definitions/**/*.js',
    ],
    paths: commandLinePaths().length ? [] : ['tests/features/**/*.feature'],
    // Work in progress and the assertions that must fail stay out of a normal run.
    tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
    format: ['@cucumber/pretty-formatter', 'json:tests/reports/cucumber_report.json'],
    worldParameters: {
      launchUrl,
      // The site's mail catcher (Mailpit): a DDEV project serves it at port 8026 of the site.
      mailUrl: process.env.MAIL_URL || `${launchUrl}:8026`,
      // The account that puts back what a scenario changed in the forms (an administrator of the site).
      forms: { manager: 'admin' },
      // The waits webship-js adds around each page, scenario and step (milliseconds).
      minWaitTime: { page: 3000, before_scenario: 0, after_scenario: 0, before_step: 0, after_step: 0 },
      // "admin" is the handle the WordPress pack's features give the administrator.
      users: {
        admin: { username: 'administrator', password: 'dD.123123ddd', email: 'administrator@example.com', name: 'Administrator Test' },
        editor: { username: 'editor', password: 'dD.123123ddd', email: 'editor@example.com', name: 'Editor Test' },
        author: { username: 'author', password: 'dD.123123ddd', email: 'author@example.com', name: 'Author Test' },
      },
    },
  },
};
```

On a site from the Webship Workspace (step 1) the accounts are the same; its address goes in `LAUNCH_URL` (step 5), and
the mail catcher's follows it.

**4. A first feature**, `tests/features/first-run.feature`:

```gherkin
Feature: First run
  Scenario: A visitor is told what is missing
    Given I am an anonymous user
    And I am on "/event-registration/"
    When I tick the box "I agree"
    And I send the form
    Then the form should not be sent
    And the "Your name" field should show the error "Please fill out this field."

  Scenario: A visitor sends the contact form, and the administrator gets it
    Given I am an anonymous user
    And I am on "/contact/"
    When I enter "Visitor Test" in the "Your name" field
    And I enter "visitor@example.org" in the "Your email" field
    And I enter "Webship first run" in the "Subject" field
    And I send the form
    Then the form should be sent
    And a mail "Webship first run" should reach "administrator@example.com"
```

**5. Run it.** Set `LAUNCH_URL` to the address of the site: `https://contactform7steps.ddev.site` for the build
script's site, `https://cf7site.ddev.site` for the Workspace's.

```bash
LAUNCH_URL=https://contactform7steps.ddev.site npm test
```

A green first run prints every step, then the summary (the starter feature of `npx init-webship-js` and the two
scenarios above, passed) and the HTML report it wrote:

```
3 scenarios (3 passed)
16 steps (16 passed)
```

From there, copy the features of [`tests/features/`](tests/features/). They also ship in the package, under
`node_modules/@webship-js/contact-form-7-steps/tests/features/`, with the files they attach
(`tests/fixtures/`: `notes.txt`, `notes.pdf`, `notes.csv`, found there when the project has none of its own), and
together they use every step of the pack. They run on the build script's site and on the Workspace's as they are.

### What the suite tests

The features of this repository run every step of the pack against the test site, twice in a row in CI on every
change, then the assertions that must fail:

- **`the-form.feature`**: the fields of the event registration form, the required ones and the values they offer; the
  send button disabled until the box of agreement is ticked; an empty form refused, with the error of each required
  field and what a screen reader hears; values of the wrong kind refused (an email, a phone number, an address, a
  number too large, a wrong quiz answer); a file of the wrong kind and one too large refused; a complete form sent,
  said so, and cleared.
- **`mail.feature`**: a sent form mails the administrator (what was sent, the sender, the answer address, the file) and
  answers the visitor; a refused form sends no mail; the plugin's own first form mails the administrator.
- **`form-editor.feature`**: an editor builds a form with the field generators, sets its mail and a message, saves it,
  puts it on a page, and a visitor sends it and gets the new message, and the mail its new subject; the configuration
  errors of a form found and fixed; the second mail turned on and off and a message changed on a form of the site, then
  found back as it was; a form copied and deleted from its editor.
- **`forms-list.feature`**: the list of forms and its search; a copy made from the list and deleted with the bulk
  action; an author reads the list and may change nothing; an editor may not reach the integrations, the administrator
  may.

Every scenario puts back what it changes when it ends, through the plugin's own REST routes as the site's
administrator: a form it made or copied is deleted, a page it made is deleted, a form of the site it changed gets its
fields, its mails, its messages and its settings back. The suite never creates or deletes an account. It leaves the
site as it found it, and CI checks this with the site's counts.

Not tested:

- the integrations with outside services (spam filters, CAPTCHAs, mailing lists, payments): they need an account at
  each service;
- the spam check against the site's disallowed words, and the "Submission was referred to as spam" answer;
- a form without its script (the browser sends it as a plain form then);
- the plugin's block in the block editor (the pages of the test site carry the shortcode in a shortcode block);
- the configuration errors under the form template and the messages (the steps read the mails' fields);
- languages other than English (the steps read the site's words: "Please fill out this field.", "Contact form saved.").

## Requirements

- Node.js 24 or later
- A webship-js 2.0 test project (webship-js 2.0.21 or later)
- A site on WordPress with Contact Form 7 (6.x), a page that shows each form the features name, accounts on it for the
  suite, and a mail catcher with the Mailpit API for the mail steps

## Install

```bash
npm install --save-dev webship-js @webship-js/contact-form-7-steps
```

npm installs `@webship-js/wordpress-steps` with it. List only this pack's step files in `cucumber.js`, since it loads
the WordPress pack's itself. A project that also lists the WordPress pack's glob is fine while npm installed one copy of
it (Node loads a file once). A second, nested copy (the project pins another release line of it) registers every
WordPress step twice, so drop that glob then.

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the [`@webship.co/workspace-contact-form-7`](https://webship.co/docs/webship-workspace/1.0.x/plugins/contact-form-7) plugin builds a site and wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-contact-form-7#install).

## What is included

| File | Covers |
| --- | --- |
| `contact-form-7-form.steps.js` | The form a visitor fills in: a field typed in, chosen in, ticked, a file attached, the box of agreement, the quiz, the send; the fields the form shows, a required field, the values a field offers, whether the form can be sent, the form cleared after a send. |
| `contact-form-7-answer.steps.js` | What the form says after a send: sent or not, its answer, what it announces to a screen reader, the error under a field, the count of field errors. |
| `contact-form-7-mail.steps.js` | The mail of the scenario in the mail catcher: a mail that reached an address (or none), its text, its sender and answer address, its files. |
| `contact-form-7-editor.steps.js` | The form editor: a new form, a form of the site opened, a field added with a field generator, the template, a tab, the fields of the two mails, the second mail turned on or off, the messages, the save, the configuration errors, the shortcode, a copy and a deletion, an account that may not edit, the form put on a new page. |
| `contact-form-7-list.steps.js` | The list of forms: a form it lists, the mark of configuration errors, its search, a copy from a row, the bulk delete, what it offers the account. |
| `contact-form-7-defaults.js` | Loads the WordPress pack's steps, adds the forms' screens to its named administration screens ("Contact Forms", "Add Contact Form", "Contact Dashboard", "Integration"), notes when a scenario started (the mail steps read only the mail after it) and runs, when it ends, what its steps asked to put back. It registers no step. |
| `contact-form-7-helpers.js` | Shared plumbing: the form on the page and its fields by their words, the send and its wait, the mail catcher, the manager's session of the site and the restores. It registers no step. |

Text, links, buttons, the status code of a page and the accessibility audit are webship-js's own steps (`I should see
"..."`, `I go to "..."`). The login by a handle, the administration screens and notices are the WordPress pack's
(`Given I am a logged in user with the "editor" user`, `Given I am on the "Contact Forms" admin screen`, `Then I should
see a success notice "Contact form saved."`).

## How the steps find things and wait

- **By what a person reads.** A field is named by its label (the words of the `<label>` around it), the legend of the
  fieldset of a group of boxes or radio buttons, the question of a quiz, else its name in the template
  (`your-work-email`); an exact match first, then the words it starts with. A box, a radio button or a menu item is
  named by its words, a form by its title, a mail by words of its subject, a message by the description above it in
  the editor.
- **One form a page.** The steps work with the first form of the plugin on the page.
- **No fixed sleeps.** The steps wait on the plugin's own signals:
  - a form is ready when the plugin's script has taken it over (its wrapper's class turns from `no-js` to `js`) and it
    is not checking a field (`data-status` "validating");
  - a send waits for the plugin's `wpcf7submit` event on the form, then for the form to leave "submitting" and the
    "resetting" it does after a sent form; its status (`data-status`: "sent", "invalid", "unaccepted", "spam",
    "failed") says what came of it;
  - a field's error is the plugin's own tip under it, with `aria-invalid` on the field;
  - a field generator of the editor inserts its tag when its dialog closes: the step waits for the tag in the template;
  - a mail is waited for in the mail catcher until it comes (up to 15 seconds).
- **What a scenario changes comes back.** Before a step changes a form of the site (it opens it in the editor), the
  manager's session reads the form through the plugin's REST route, and when the scenario ends it puts it back (its
  fields, mails, messages and settings). A form the scenario started or copied, and a page it made, are deleted.
- **Failures say what was found.** `The "Your name" field does not show the error "Please enter an email address."
  Why: it shows "Please fill out this field."`, with a hint on where to look.

## Users and roles

The accounts this suite signs in as, each with a real role of WordPress; the plugin gives its rights by them.

| User | Role | What they can do with the forms |
| --- | --- | --- |
| `admin` | administrator | Every form, and the integrations |
| `editor` | editor | Adds, edits, copies and deletes forms |
| `author` | author | Reads the list of forms and a form's editor, changes nothing |

The rights as the plugin documents them: https://contactform7.com/restricting-access-to-the-administration-panel/

## Accounts

The suite never creates or deletes an account. Accounts are configuration: list the ones the site has in
`worldParameters.users`, by a handle the scenarios use, each with its `username` and `password`, and its `email` (the
mail steps take a handle for an address):

```javascript
users: {
  admin: { username: 'administrator', password: process.env.WP_ADMIN_PASSWORD, email: 'administrator@example.com', name: 'Administrator Test' },
  editor: { username: 'editor', password: process.env.WP_EDITOR_PASSWORD, email: 'editor@example.com', name: 'Editor Test' },
},
```

The restores need one more thing: `worldParameters.forms.manager`, the handle of an account that may edit and delete
every form and page (the site's administrator; `admin` by default).

## Test users

The accounts this repository's suite logs in as, exactly as `cucumber.js` lists them in `worldParameters.users` (the
default values; the `WP_<HANDLE>_USER`, `WP_<HANDLE>_PASSWORD`, `WP_<HANDLE>_EMAIL` and `WP_<HANDLE>_NAME` variables
replace them). The build script makes them; the Workspace's Contact Form 7 plugin makes the same three.

```json
{
  "admin": { "username": "administrator", "password": "dD.123123ddd", "email": "administrator@example.com", "name": "Administrator Test" },
  "editor": { "username": "editor", "password": "dD.123123ddd", "email": "editor@example.com", "name": "Editor Test" },
  "author": { "username": "author", "password": "dD.123123ddd", "email": "author@example.com", "name": "Author Test" }
}
```

They are accounts of a throwaway test site, with a placeholder password, not accounts of any real one.

## The test site

[`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) builds the site the suite of this repository
runs against, in a DDEV project of type `wordpress` with PHP 8.4 and Node.js 24. `WORDPRESS_VERSION`,
`CONTACT_FORM_7_VERSION`, `PHP_VERSION`, `THEME`, `SITE_TITLE` and `MEMORY_LIMIT` change it. The build makes:

- the latest WordPress ("Webship Events"), with pretty addresses, and the theme it installs with (a block theme), or the
  classic theme `THEME` names;
- Contact Form 7 from the plugin directory;
- the three accounts of [Test users](#test-users);
- the test forms, written by [`site/form-site.php`](site/form-site.php) with the plugin's own functions:

| What | The test content |
| --- | --- |
| "Contact form 1" on the page "Contact" (`/contact/`) | The plugin's own first form: "Your name", "Your email", "Subject" (required) and "Your message (optional)", "Submit"; its mail to `administrator@example.com` (the suite's administrator, whatever address the site's installer has), its sender an address of the site's domain |
| "Webship event registration" on the page "Event registration" (`/event-registration/`) | "Your name" and "Your email" (required), "Phone", "Website", "Number of seats" (required, 1 to 5), "Preferred date", "Session" (a required menu: Morning, Afternoon, Evening), "How should we contact you?" (radio buttons: Email, Phone), "Topics" (boxes: Testing, Building, Hosting), "Subject" (required), "Your message (optional)" (at most 500 characters), "Attachment (optional)" (a .txt or .pdf file of at most 1 MB), the quiz "What is 2 + 3?" (5), a box of agreement, "Register" |
| The mails of the registration | To `administrator@example.com`: "Webship Events registration: "<subject>"", every field, Reply-To the visitor, the file attached; the second mail to the visitor: "Your registration on Webship Events", Reply-To `administrator@example.com`. They name the event, not the site's title, so they read the same on any site built with these forms |

The site's mail goes to the project's Mailpit (`https://contactform7steps.ddev.site:8026`).

CI builds it twice, see [`.github/workflows/test.yml`](.github/workflows/test.yml): on the block theme WordPress
installs with, PHP 8.4 and Node.js 24 (with the assertions that must fail), and on a classic theme (Twenty Twenty-One),
PHP 8.3 (the oldest PHP the plugin accepts) and Node.js 26. Each lane runs the suite twice and compares what the site holds before the first run and after
each run (`COUNTS_ONLY=1`): the forms and a fingerprint of each one's fields, mails and messages, the pages that show a
form, the pages by status, and the accounts' roles.

After a run that was stopped half way, `RESET_ONLY=1 SITE_DIR="$PWD/forms-site"
contact-form-7-steps/.github/scripts/build-ddev-site.sh` puts the forms back as the build left them: the forms named
"Webship test …" go, and the build's two forms get their fields, mails and messages back. A page named "Webship test …"
left by a stopped run goes with `ddev wp post delete --force` in the project.

## Steps

One example of each step; the JSDoc block above each definition holds five.

### `contact-form-7-form.steps.js` (12)

- `When I enter "Visitor Test" in the "Your name" field`
- `When I choose "Evening" in the "Session" field`
- `When I tick "Building" in the "Topics" field`
- `When I tick the box "I agree that the organisers keep my details for this event."`
- `When I answer the quiz "What is 2 + 3?" with "5"`
- `When I attach "notes.txt" to the "Attachment (optional)" field`
- `When I send the form`
- `Then the form should show the fields "Your name", "Your email", "Subject"`
- `Then the "Your name" field should be required`
- `Then the "Session" field should offer "Morning", "Afternoon", "Evening"`
- `Then I should not be able to send the form`
- `Then the form should be cleared`

### `contact-form-7-answer.steps.js` (5)

- `Then the form should be sent`
- `Then the form should say "Thank you for your message. It has been sent."`
- `Then the form should announce "Thank you for your message. It has been sent."`
- `Then the "Your email" field should show the error "Please enter an email address."`
- `Then the form should show 5 field errors`

### `contact-form-7-mail.steps.js` (4)

- `Then a mail "registration" should reach "administrator@example.com"`
- `Then the mail "registration" should read "Session: Evening"`
- `Then the mail "registration" should come from "noreply@example.org"`
- `Then the mail "registration" should carry the file "notes.txt"`

### `contact-form-7-editor.steps.js` (18)

- `When I start a new form "Webship test form"`
- `When I open the form "Contact form 1"`
- `When I add a "text" field named "your-company" to the form`
- `When I write the form template:`
- `Then the form template should have the field "your-company"`
- `When I open the "Mail" tab of the form`
- `When I set the "To" of the mail to "[_site_admin_email]"`
- `When I turn on the second mail`
- `Then the "To" of the mail should be "[_site_admin_email]"`
- `When I set the message "Sender's message was sent successfully" to "Thanks, we will call you back."`
- `Then the message "Sender's message was sent successfully" should be "Thank you for your message. It has been sent."`
- `When I save the form`
- `Then the form should have no configuration errors`
- `Then the "To" of the mail should show the configuration error "Invalid mailbox syntax is used."`
- `Then the editor should show the shortcode of the form`
- `When I copy the form`
- `Then I should not be able to edit the form`
- `When I put the form "Webship test form" on a new page "Webship test page"`

### `contact-form-7-list.steps.js` (6)

- `Then the list of forms should include "Contact form 1"`
- `Then the form "Webship test form" should be marked with configuration errors`
- `When I search the forms for "registration"`
- `When I copy the form "Contact form 1" from the list`
- `When I delete the forms "Webship test form" from the list`
- `Then the list of forms should offer to add a form`

## Phrases shared with other packs

The session phrases are the WordPress pack's, which this pack loads; none of this pack's phrases matches one of the
WordPress pack or of webship-js (`npm run test:examples` checks it). The platform packs are not meant to be loaded
together (one `cucumber.js` profile per system). Loaded beside each of the 100 packs published so far, these phrases of
this pack also match one of theirs:

| Phrase of this pack | Also in |
| --- | --- |
| `I enter "…" in the "…" field` | backdrop-cms |
| `I choose "…" in the "…" field` | joomla |
| `I send the form` | nextjs, payload |
| `I save the form` | django, filament, magento, mautic, odoo, opencart |
| `the "…" field should be required` | odoo |
| `the "…" field should show the error "…"` | payload, strapi |

None matches a phrase of the other WordPress extension packs (WooCommerce, bbPress, BuddyPress, LearnPress), which a
site with those plugins can load beside this one, nor of the component packs (Bootstrap, UIkit), the Diffy pack or the
Shopify pack.

## The plugin's own tests and this pack

Contact Form 7 tests itself with PHPUnit (`tests/` of its repository, the formatting of a form template). It has no
browser suite, so the steps were written from its front-end and administration scripts (GPL-2.0, read, nothing
copied), which give the signals the steps wait on:

| The plugin's scripts | In this pack |
| --- | --- |
| `includes/js/src/status.js`: the form's `data-status` and its class, and the `wpcf7statuschanged` event | A form ready (not "validating"), the result of a send ("sent", "invalid", …) |
| `includes/js/src/submit.js`: the send to the REST route `contact-forms/<id>/feedback`, the `wpcf7submit` event, the answer written under the form and in the screen reader region, the form cleared after a sent mail | `I send the form`, `the form should say`, `the form should announce`, `the form should be cleared` |
| `includes/js/src/validate.js`: a field checked when it changes, `.wpcf7-not-valid-tip` and `aria-invalid` | `the "…" field should show the error "…"` |
| `admin/includes/js/src/tag-generator.js`: the generator's dialog, its tag updated on "change" and "keyup", inserted where the template's cursor is when the dialog closes | `I add a "…" field named "…" to the form` |
| `includes/rest-api.php`: the forms read, saved and deleted through `/contact-form-7/v1/contact-forms` | The restores of a scenario |

## Testing this package

```bash
npm ci
npm run test:examples    # every step's JSDoc examples match it and nothing else; every feature step resolves; no platform name
npm run test:paths       # a feature named on the command line runs alone
npx cucumber-js --dry-run
SITE_DIR="$PWD/../forms-site" .github/scripts/build-ddev-site.sh
npx cucumber-js          # the whole suite
npm run test:must-fail   # the assertions that must fail, each with its message and a hint
THEME=twentytwentyone PHP_VERSION=8.3 SITE_DIR="$PWD/../forms-site-classic" .github/scripts/build-ddev-site.sh
npx cucumber-js
```

The second build makes a project of the same name, so remove the first one before it (`ddev delete -Oy contactform7steps`).
On a machine where several builds start at once, `START_LOCK=<a lock file>` runs `ddev start` under `flock -x`, and
`MEMORY_LIMIT=1g` caps the web and database containers.

## How the steps were written

Every step was written from a round of manual testing of the real local site in the browser first. Each page it
touches was opened as the account the step works as, its fields, labels and messages were noted, and the signal it
gives while it works was found: the form's `data-status` and the `wpcf7submit` event, the error tips, the generator's
dialog and when it inserts its tag, the configuration errors and their `aria-describedby`, the mail in the catcher.

That round found what the steps must know:

- the send button stays disabled until the box of agreement is ticked, so a form with one cannot be sent unticked;
- a refused form clears its quiz answer: a second send needs it typed again;
- "Phone" is both the label of a field and of a radio button of the registration form, so a field is found by the
  label around its whole control, not by any label on the page;
- the generator's dialog updates its tag on "change" and "keyup", not on "input";
- a row's "Duplicate" shows only when the pointer is over the row;
- a copy is named "<title>_copy";
- an author opens a form's editor and reads "You are not allowed to edit this contact form.", with no "Save";
- a tab with configuration errors carries a "!" after its name.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT, see [LICENSE](LICENSE).

## Logo

The logo in this README is the icon Contact Form 7 ships in its plugin (`assets/icon.svg` of Contact Form 7 6.2.6,
part of the plugin under GPL-2.0). It stays under that licence, and is not part of the npm package. Simple Icons, the
source of most packs' logos, has none for Contact Form 7. The Contact Form 7 name and logo belong to their owner; this
pack is not affiliated with or endorsed by them.
