'use strict';

// What this pack brings along for every scenario. Not a step file.
//
//   1. The WordPress pack's steps. A forms project installs this pack alone: the login by a handle of the users
//      registry, the administration screens, menus and notices, the settings by their labels and the REST API come
//      from @webship-js/wordpress-steps, which this package depends on and loads here, so one `require` glob in
//      cucumber.js is enough. A project that lists the WordPress pack's glob as well is fine while npm installed one
//      copy of it (Node loads a file once); a second, nested copy registers every WordPress step twice, so drop that
//      glob then (see README).
//
//   2. The screens of the forms' administration, added to the WordPress pack's list of named screens: `Given I am on
//      the "Contact Forms" admin screen` opens the list of forms, as `the "Plugins" admin screen` opens the plugins.
//
//   3. Per scenario: the time it started (the mail steps read only the mail that came after it), and what its steps
//      asked to put back when it ends, whatever its outcome: the forms it made or copied go, a form of the site it
//      changed gets its fields, mail and messages back.

const fs = require('fs');
const path = require('path');
const { Before, After, AfterAll } = require('@cucumber/cucumber');

const WORDPRESS_STEPS_DIR = path.join(path.dirname(require.resolve('@webship-js/wordpress-steps/package.json')), 'tests', 'step-definitions');
for (const file of fs.readdirSync(WORDPRESS_STEPS_DIR).filter((f) => f.endsWith('.js')).sort()) {
  require(path.join(WORDPRESS_STEPS_DIR, file));
}

const { addAdminScreens } = require('@webship-js/wordpress-steps/tests/step-definitions/wordpress-helpers');
const h = require('./contact-form-7-helpers');

// The screens of the forms' administration, by the name a person reads in the menu or on the screen.
const FORM_ADMIN_SCREENS = {
  'contact forms': '/wp-admin/admin.php?page=wpcf7',
  'add contact form': '/wp-admin/admin.php?page=wpcf7-new',
  'contact dashboard': '/wp-admin/admin.php?page=wpcf7-dashboard',
  'integration': '/wp-admin/admin.php?page=wpcf7-integration',
};
addAdminScreens(FORM_ADMIN_SCREENS, { source: '@webship-js/contact-form-7-steps' });

Before(function () {
  this.formScenarioStartedAt = Date.now();
  this.formCleanup = [];
  this.formTitlesToRemove = null;
  this.formsKept = null;
});

// What the scenario's steps asked to put back, in order; one that fails is reported and the others still run.
After({ timeout: 120000 }, async function () {
  const jobs = this.formCleanup || [];
  this.formCleanup = [];
  const failures = [];
  for (const job of jobs) {
    try {
      await job();
    } catch (err) {
      failures.push(err && err.message ? err.message : String(err));
    }
  }
  if (failures.length) {
    // eslint-disable-next-line no-console
    console.warn(`What the scenario changed in the forms was not all put back: ${failures.join(' | ')}`);
  }
});

// The manager's sessions of the site, closed once the run ends.
AfterAll(async function () {
  await h.managerEnd();
});

module.exports = { WORDPRESS_STEPS_DIR, FORM_ADMIN_SCREENS };
