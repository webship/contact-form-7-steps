@must-fail
Feature: Assertions on the form that must fail
  Each scenario asserts something that is not true on the test site. Its last step must fail with the message its
  description announces, and a hint. tests/check-must-fail.js runs them.

  Background:
    Given I am an anonymous user
    And I am on "/event-registration/"

  Scenario: A field the form does not have
    Fails with: The form has no field "Your age".
    When I enter "42" in the "Your age" field

  Scenario: A menu is chosen in like a field to type in
    Fails with: The field "Session" is not one to type in: it is a select.
    When I enter "Morning" in the "Session" field

  Scenario: A value a menu does not offer
    Fails with: The "Session" field offers no "Night".
    When I choose "Night" in the "Session" field

  Scenario: A box a group does not have
    Fails with: The "Topics" field has no box "Cooking".
    When I tick "Cooking" in the "Topics" field

  Scenario: A box of agreement the form does not have
    Fails with: The form has no box "I refuse" to agree to.
    When I tick the box "I refuse"

  Scenario: A field that is not a quiz
    Fails with: The field "Your name" is not a quiz.
    When I answer the quiz "Your name" with "5"

  Scenario: A file the project does not have
    Fails with: There is no file "missing.txt" to attach.
    When I attach "missing.txt" to the "Attachment (optional)" field

  Scenario: A file attached to a field that takes none
    Fails with: The field "Your name" takes no file.
    When I attach "notes.txt" to the "Your name" field

  Scenario: The form sent before its box of agreement is ticked
    Fails with: The form cannot be sent: its send button is disabled.
    When I send the form

  Scenario: A send button the form does not have
    Fails with: The form has no send button "Order".
    When I tick the box "I agree"
    And I send the form with "Order"

  Scenario: A field the form does not show
    Fails with: The form does not show the fields "Your age".
    Then the form should show the fields "Your name", "Your age"

  Scenario: Fields in another order
    Fails with: The form does not show "Your email", "Your name" in this order.
    Then the form should show the fields "Your email", "Your name" in this order

  Scenario: An optional field said to be required
    Fails with: The "Phone" field is not required.
    Then the "Phone" field should be required

  Scenario: Values a menu does not offer in this order
    Fails with: The "Session" field does not offer "Evening", "Morning" in this order.
    Then the "Session" field should offer "Evening", "Morning"

  Scenario: The form said to be sendable before its box of agreement is ticked
    Fails with: The form cannot be sent: its send button is disabled.
    Then I should be able to send the form

  Scenario: An untouched form said not to be cleared
    Fails with: The form was cleared: every field is back to what it showed first.
    Then the form should not be cleared

  Scenario: The answer read before a send
    Fails with: The form was not sent in this scenario.
    Then the form should be sent

  Scenario: A refused form said to be sent
    Fails with: The form was not sent.
    When I tick the box "I agree"
    And I send the form
    Then the form should be sent

  Scenario: Another answer than the form gives
    Fails with: The form does not say "Thank you for your message."
    When I tick the box "I agree"
    And I send the form
    Then the form should say "Thank you for your message."

  Scenario: Another announcement than the form makes
    Fails with: The form does not announce "It has been sent."
    When I tick the box "I agree"
    And I send the form
    Then the form should announce "It has been sent."

  Scenario: Another error under a field
    Fails with: The "Your name" field does not show the error "Please enter an email address."
    When I tick the box "I agree"
    And I send the form
    Then the "Your name" field should show the error "Please enter an email address."

  Scenario: A field with an error said to show none
    Fails with: The "Your name" field shows an error.
    When I tick the box "I agree"
    And I send the form
    Then the "Your name" field should not show an error

  Scenario: Another count of field errors
    Fails with: The form shows 5 field errors, not 2.
    When I tick the box "I agree"
    And I send the form
    Then the form should show 2 field errors
