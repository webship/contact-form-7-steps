Feature: The list of forms and who may change them
  As an administrator of the site
  I want editors to manage the forms and authors only to read them
  So that a form is not broken by someone who should not touch it

  Scenario: The list of forms holds the site's forms, and its search narrows it
    Given I am a logged in user with the "editor" user
    And I am on the "Contact Forms" admin screen
    Then the list of forms should include "Contact form 1"
    And the list of forms should include "Webship event registration"
    And the list of forms should offer to add a form
    And the list of forms should offer to copy "Contact form 1"
    When I search the forms for "registration"
    Then the list of forms should include "Webship event registration"
    And the list of forms should not include "Contact form 1"

  Scenario: An editor copies a form from the list, then deletes the copy with the bulk action
    Given I am a logged in user with the "editor" user
    When I copy the form "Contact form 1" from the list
    And I go to the "Contact Forms" admin screen
    Then the list of forms should include "Contact form 1_copy"
    When I delete the forms "Contact form 1_copy" from the list
    Then I should see a success notice "Contact form deleted."
    And the list of forms should not include "Contact form 1_copy"
    And the list of forms should include "Contact form 1"

  Scenario: An author reads the list of forms, and may change none
    Given I am a logged in user with the "author" user
    And I am on the "Contact Forms" admin screen
    Then the list of forms should include "Contact form 1"
    And the list of forms should not offer to add a form
    And the list of forms should not offer to copy "Contact form 1"
    When I open the form "Contact form 1"
    Then I should not be able to edit the form
    And the editor should show the shortcode of the form

  Scenario: An editor edits forms, but not the integrations of the site
    Given I am a logged in user with the "editor" user
    When I open the form "Webship event registration"
    Then I should be able to edit the form
    When I go to the "Integration" admin screen
    Then I should see "Sorry, you are not allowed to access this page."

  Scenario: The administrator reaches the integrations
    Given I am a logged in user with the "admin" user
    When I go to the "Integration" admin screen
    Then I should see "Integration with External API"
    And the admin menu should list "Contact"
    And the "Contact" admin submenu should list "Integration"
