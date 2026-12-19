'use strict';

// The mail a sent form makes, read in the local mail catcher (Mailpit, `worldParameters.mailUrl`): only the mail
// that came after the scenario started counts. A mail is named by words of its subject; an address is an address or
// the handle of an account of the users registry (its email).

const { Then } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const h = require('./contact-form-7-helpers');

/**
 * A mail with these words in its subject reached an address during the scenario (waited for), or none did.
 *
 * Example #1: Then a mail "registration" should reach "administrator@example.com"
 * Example #2: Then a mail "Your registration on Webship Events" should reach "visitor@example.org"
 * Example #3: And a mail "registration" should reach "admin"
 * Example #4: Then no mail "Your registration" should reach "visitor@example.org"
 * Example #5: And no mail "registration" should reach "administrator@example.com"
 */
Then(/^(a|no) mail "([^"]*)" should reach "([^"]*)"$/, async function (which, subject, to) {
  const addr = h.address(this, to);
  if (which === 'a') {
    await h.eventually(
      this,
      () => h.mailsOf(this, subject, addr),
      (v) => v.hits.length > 0,
      (v) => ({
        message: `No mail "${subject}" reached ${addr} during the scenario.`,
        cause: `the mail of the scenario: ${v ? h.listed(v.all.map((m) => `${m.subject} (to ${m.to.join(', ')})`)) : '(the catcher did not answer)'}`,
        hint: 'A sent form sends its mail at once; check the "To" of the form\'s mail, and worldParameters.mailUrl.',
      }),
      Math.max(15000, 0),
    );
    return;
  }
  // None must come: give the site the time a mail takes, then look.
  await this.page.waitForTimeout(1500);
  const v = await h.mailsOf(this, subject, addr);
  if (v.hits.length) {
    throw friendly({
      message: `A mail "${subject}" reached ${addr} during the scenario.`,
      cause: `it came: ${h.listed(v.hits.map((m) => m.subject))}`,
      hint: 'A refused form sends no mail; the second mail is sent only when it is turned on.',
    });
  }
});

/**
 * The text of the newest mail of the scenario with these words in its subject holds some words.
 *
 * Example #1: Then the mail "registration" should read "Session: Evening"
 * Example #2: Then the mail "Your registration" should read "Hello Visitor Test,"
 * Example #3: And the mail "registration" should read "Topics: Building, Hosting"
 * Example #4: And the mail "Your registration" should read "Thank you for registering for the Evening session"
 * Example #5: Then the mail "registration" should not read "Phone: +1"
 */
Then(/^the mail "([^"]*)" should( not)? read "([^"]*)"$/, async function (subject, notCase, words) {
  const mail = await h.theMail(this, subject);
  const message = await h.mailMessage(this, mail.id);
  const text = message.text || message.html.replace(/<[^>]+>/g, ' ');
  if (h.holds(text, words) === Boolean(notCase)) {
    throw friendly({
      message: notCase ? `The mail "${mail.subject}" reads "${words}".` : `The mail "${mail.subject}" does not read "${words}".`,
      cause: `it reads "${h.clean(text).slice(0, 400)}"`,
      hint: 'The text of a mail is its "Message body" in the editor, with the mail-tags replaced by what was sent.',
    });
  }
});

/**
 * Who the newest mail of the scenario with these words in its subject comes from, and who an answer goes to.
 *
 * Example #1: Then the mail "registration" should come from "noreply@example.org"
 * Example #2: Then the mail "registration" should reply to "visitor@example.org"
 * Example #3: And the mail "Your registration" should reply to "administrator@example.com"
 * Example #4: And the mail "Your registration" should come from "Webship Events"
 * Example #5: Then the mail "registration" should reply to "admin"
 */
Then(/^the mail "([^"]*)" should (come from|reply to) "([^"]*)"$/, async function (subject, what, who) {
  const mail = await h.theMail(this, subject);
  if (what === 'come from') {
    const ok = /@/.test(who) ? h.same(mail.from, who) : h.same(mail.fromName, who);
    if (!ok) {
      throw friendly({ message: `The mail "${mail.subject}" does not come from "${who}".`, cause: `it comes from "${mail.fromName}" <${mail.from}>`, hint: 'The sender is the "From" of the mail in the editor: a name, an address, or both.' });
    }
    return;
  }
  const addr = h.address(this, who);
  if (!mail.replyTo.some((a) => h.same(a, addr))) {
    throw friendly({ message: `The mail "${mail.subject}" does not reply to ${addr}.`, cause: mail.replyTo.length ? `it replies to ${h.listed(mail.replyTo)}` : 'it has no Reply-To', hint: 'The answer address is the "Reply-To:" line of the mail\'s "Additional headers" in the editor.' });
  }
});

/**
 * The files the newest mail of the scenario with these words in its subject carries.
 *
 * Example #1: Then the mail "registration" should carry the file "notes.txt"
 * Example #2: Then the mail "registration" should carry the file "notes.pdf"
 * Example #3: Then the mail "Your registration" should carry no file
 * Example #4: And the mail "registration" should carry no file
 * Example #5: And the mail "registration" should carry the file "notes.txt"
 */
Then(/^the mail "([^"]*)" should carry (?:the file "([^"]*)"|(no) file)$/, async function (subject, file, none) {
  const mail = await h.theMail(this, subject);
  const message = await h.mailMessage(this, mail.id);
  const ok = none ? message.attachments.length === 0 : message.attachments.some((a) => h.same(a, file));
  if (!ok) {
    throw friendly({
      message: none ? `The mail "${mail.subject}" carries files.` : `The mail "${mail.subject}" does not carry the file "${file}".`,
      cause: message.attachments.length ? `it carries ${h.listed(message.attachments)}` : 'it carries no file',
      hint: 'A mail carries the files of its "File attachments" (the mail-tag of a file field, [your-file]).',
    });
  }
});
