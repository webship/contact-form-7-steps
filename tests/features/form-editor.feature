Feature: Building a form in the administration
  As an editor of the site
  I want to build a form with the field generators, set its mail and its messages, and put it on a page
  So that visitors can reach us without a developer

  Every form a scenario makes is deleted when it ends; a form of the site it opens gets its fields, mail and messages
  back.

  Scenario: An editor builds a form, puts it on a page, and a visitor sends it
    Given I am a logged in user with the "editor" user
    When I start a new form "Webship test quote request"
    And I add a "text" field named "your-company" to the form
    And I add a required "email" field named "your-work-email" to the form
    And I add a required "drop-down menu" field named "your-plan" to the form with the values "Basic", "Pro"
    And I add a required "acceptance" field named "your-terms" to the form with the values "I accept the terms."
    Then the form template should have the field "your-company"
    And the form template should have the required field "your-work-email"
    And the form template should have the required field "your-plan"
    And the form template should have the required field "your-terms"
    And the form template should not have the field "your-phone"
    When I set the "To" of the mail to "administrator@example.com"
    And I set the "Subject" of the mail to "Quote request from [your-name]"
    And I set the "Additional headers" of the mail to "Reply-To: [your-work-email]"
    And I set the message "Sender's message was sent successfully" to "Thanks, we will send you a quote."
    And I save the form
    Then I should see a success notice "Contact form created."
    And the form should have no configuration errors
    And the editor should show the shortcode of the form
    And the "Subject" of the mail should be "Quote request from [your-name]"
    And the message "Sender's message was sent successfully" should be "Thanks, we will send you a quote."
    When I put the form "Webship test quote request" on a new page "Webship test quote"
    And I enter "Visitor Test" in the "Your name" field
    And I enter "visitor@example.org" in the "Your email" field
    And I enter "Webship test quote" in the "Subject" field
    And I enter "visitor@example.com" in the "your-work-email" field
    And I choose "Pro" in the "your-plan" field
    And I tick the box "I accept the terms."
    And I send the form
    Then the form should be sent
    And the form should say "Thanks, we will send you a quote."
    And a mail "Quote request from Visitor Test" should reach "administrator@example.com"
    And the mail "Quote request from Visitor Test" should reply to "visitor@example.com"

  Scenario: The editor finds the configuration errors of a form, and fixes them
    Given I am a logged in user with the "editor" user
    When I start a new form "Webship test form"
    And I write the form template:
      """
      <label> Your name
          [text* your-name] </label>
      [submit "Send"]
      """
    And I set the "To" of the mail to "not an address"
    And I save the form
    Then the form should have 2 configuration errors
    And the "To" of the mail should show the configuration error "Invalid mailbox syntax is used."
    And the "Additional headers" of the mail should show the configuration error "Invalid mailbox syntax is used in the Reply-To field."
    When I go to the "Contact Forms" admin screen
    Then the form "Webship test form" should be marked with configuration errors
    And the form "Contact form 1" should not be marked with configuration errors
    When I open the form "Webship test form"
    And I open the "Mail" tab of the form
    And I set the "To" of the mail to "[_site_admin_email]"
    And I set the "Additional headers" of the mail to "Reply-To: [_site_admin_email]"
    And I save the form
    Then the form should have no configuration errors
    And the "To" of the mail should be "[_site_admin_email]"

  Scenario: The second mail is turned off and on, and the changes to a form of the site come back
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the message "Validation errors occurred" should be "One or more fields have an error. Please check and try again."
    When I turn on the second mail
    And I set the "To" of the second mail to "[your-email]"
    And I set the "Subject" of the second mail to "We received your question"
    And I set the message "Validation errors occurred" to "Please look at the fields again."
    And I save the form
    Then the "Subject" of the second mail should be "We received your question"
    And the message "Validation errors occurred" should be "Please look at the fields again."
    When I turn off the second mail
    And I save the form
    Then I should see a success notice "Contact form saved."

  Scenario: What a scenario changed in a form of the site came back
    Given I am a logged in user with the "editor" user
    When I open the form "Contact form 1"
    Then the message "Validation errors occurred" should be "One or more fields have an error. Please check and try again."
    And the "To" of the mail should be "administrator@example.com"

  Scenario: A form is copied and deleted from its editor
    Given I am a logged in user with the "editor" user
    When I start a new form "Webship test form"
    And I save the form
    And I copy the form
    Then I should see a success notice "Contact form created."
    When I go to the "Contact Forms" admin screen
    Then the list of forms should include "Webship test form_copy"
    When I open the form "Webship test form_copy"
    And I delete the form
    Then I should see a success notice "Contact form deleted."
    And the list of forms should not include "Webship test form_copy"
    And the list of forms should include "Webship test form"
