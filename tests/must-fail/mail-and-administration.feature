@must-fail
Feature: Assertions on the mail and the administration that must fail
  Each scenario asserts something that is not true on the test site. Its last step must fail with the message its
  description announces, and a hint. They only read the site. tests/check-must-fail.js runs them.

  Scenario: A mail that never came
    Fails with: No mail "Webship never sent" reached administrator@example.com during the scenario.
    Given I am an anonymous user
    Then a mail "Webship never sent" should reach "administrator@example.com"

  Scenario: An address that is not one, nor an account
    Fails with: "nobody" is not an address, nor an account of the users registry with an email.
    Given I am an anonymous user
    Then a mail "Webship never sent" should reach "nobody"

  Scenario: A mail read that never came
    Fails with: No mail "Webship never sent" came during the scenario.
    Given I am an anonymous user
    Then the mail "Webship never sent" should read "Hello"

  Scenario: A form the list does not have
    Fails with: The list of forms has no form "Webship no such form".
    Given I am a logged in user with the "editor" user
    When I open the form "Webship no such form"

  Scenario: A form said to be in the list
    Fails with: The list of forms does not include "Webship no such form".
    Given I am a logged in user with the "editor" user
    And I am on the "Contact Forms" admin screen
    Then the list of forms should include "Webship no such form"

  Scenario: A form without errors said to be marked
    Fails with: The form "Contact form 1" is not marked with configuration errors.
    Given I am a logged in user with the "editor" user
    And I am on the "Contact Forms" admin screen
    Then the form "Contact form 1" should be marked with configuration errors

  Scenario: An author said to be offered to add a form
    Fails with: The list of forms does not offer to add a form.
    Given I am a logged in user with the "author" user
    And I am on the "Contact Forms" admin screen
    Then the list of forms should offer to add a form

  Scenario: An author said to edit a form
    Fails with: The form cannot be edited.
    Given I am a logged in user with the "author" user
    When I open the form "Contact form 1"
    Then I should be able to edit the form

  Scenario: A tab the editor does not have
    Fails with: The form editor has no tab "Payments".
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    And I open the "Payments" tab of the form

  Scenario: A field the mail does not have
    Fails with: The mail has no "Cc".
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the "Cc" of the mail should be "[_site_admin_email]"

  Scenario: Another value of a field of the mail
    Fails with: The "To" of the mail is not "nobody@example.org".
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the "To" of the mail should be "nobody@example.org"

  Scenario: Another message
    Fails with: The message "Validation errors occurred" is not "All is well."
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the message "Validation errors occurred" should be "All is well."

  Scenario: A message the form does not have
    Fails with: The messages of the form have no "The weather is bad".
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the message "The weather is bad" should be "Sorry."

  Scenario: A field generator the editor does not have
    Fails with: The form editor has no field generator "signature".
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    And I add a "signature" field named "your-signature" to the form

  Scenario: A field the template does not have
    Fails with: The form template does not have the field "your-phone".
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the form template should have the field "your-phone"

  Scenario: An optional field said to be required in the template
    Fails with: The form template does not have the required field "your-message".
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the form template should have the required field "your-message"

  Scenario: Configuration errors a form does not have
    Fails with: The form has 0 configuration errors, not 2.
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the form should have 2 configuration errors

  Scenario: A configuration error a field does not show
    Fails with: The "To" of the mail does not show the configuration error "Invalid mailbox syntax is used."
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the "To" of the mail should show the configuration error "Invalid mailbox syntax is used."

  Scenario: A saved form said to have no shortcode
    Fails with: The editor shows the shortcode of the form.
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the editor should not show the shortcode of the form

  Scenario: An editor said not to edit a form
    Fails with: The form can be edited: the editor offers "Save".
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then I should not be able to edit the form

  Scenario: A new form copied before it is saved
    Fails with: cannot be copied: it was never saved.
    Given I am a logged in user with the "editor" user
    When I start a new form "Webship test form"
    And I copy the form

  Scenario: A form put on a page that is not on the site
    Fails with: There is no form "Webship no such form" on the site.
    Given I am a logged in user with the "editor" user
    When I put the form "Webship no such form" on a new page "Webship test page"

  Scenario: The editor said to be on a page without one
    Fails with: The form editor is not on the page.
    Given I am a logged in user with the "editor" user
    And I am on the "Contact Forms" admin screen
    Then I should be able to edit the form

  Scenario: A copy offered to an author
    Fails with: The list of forms does not offer to copy "Contact form 1".
    Given I am a logged in user with the "author" user
    And I am on the "Contact Forms" admin screen
    Then the list of forms should offer to copy "Contact form 1"
