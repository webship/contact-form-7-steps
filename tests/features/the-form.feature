Feature: The form a visitor fills in
  As a visitor of the site
  I want to fill in a form and send it
  So that the organisers get my registration, and I learn at once what is wrong when they cannot

  The page "Event registration" shows the event registration form of the test site: a field of each kind, a group of
  radio buttons, a group of boxes, a quiz, an attachment and a box of agreement.

  Background:
    Given I am an anonymous user
    And I am on "/event-registration/"

  Scenario: The form shows its fields, the required ones and the values it offers
    Then the form should show the fields "Your name", "Your email", "Phone", "Website", "Number of seats" in this order
    And the form should show the fields "Session", "How should we contact you?", "Topics", "What is 2 + 3?"
    And the "Your name" field should be required
    And the "Session" field should be required
    And the "Phone" field should not be required
    And the "Session" field should offer "Morning", "Afternoon", "Evening"
    And the "How should we contact you?" field should offer "Email", "Phone"
    And the "Topics" field should offer "Testing", "Building", "Hosting"

  Scenario: The form cannot be sent before the box of agreement is ticked
    Then I should not be able to send the form
    When I tick the box "I agree that the organisers"
    Then I should be able to send the form
    When I untick the box "I agree"
    Then I should not be able to send the form

  Scenario: An empty form is refused, and each required field says why
    When I tick the box "I agree"
    And I send the form
    Then the form should not be sent
    And the form should say "One or more fields have an error. Please check and try again."
    And the form should show 5 field errors
    And the "Your name" field should show the error "Please fill out this field."
    And the "Session" field should show the error "Please fill out this field."
    And the "What is 2 + 3?" field should show the error "The answer to the quiz is incorrect."
    And the "Phone" field should not show an error
    And the form should announce "One or more fields have an error."
    And the form should announce "Please fill out this field."
    And the form should not be cleared

  Scenario: Values of the wrong kind are refused, each with its own message
    When I enter "Visitor Test" in the "Your name" field
    And I enter "not-an-address" in the "Your email" field
    And I enter "call me" in the "Phone" field
    And I enter "my site" in the "Website" field
    And I enter "9" in the "Number of seats" field
    And I choose "Morning" in the "Session" field
    And I enter "Webship test registration" in the "Subject" field
    And I answer the quiz "What is 2 + 3?" with "4"
    And I tick the box "I agree"
    And I send the form
    Then the form should not be sent
    And the "Your email" field should show the error "Please enter an email address."
    And the "Phone" field should show the error "Please enter a telephone number."
    And the "Website" field should show the error "Please enter a URL."
    And the "Number of seats" field should show the error "This field has a too large number."
    And the "What is 2 + 3?" field should show the error "The answer to the quiz is incorrect."
    And the "Your name" field should not show an error
    And the form should show 5 field errors

  Scenario: A file of a kind or a size the form does not take is refused
    When I enter "Visitor Test" in the "Your name" field
    And I enter "visitor@example.org" in the "Your email" field
    And I choose "Afternoon" in the "Session" field
    And I enter "Webship test registration" in the "Subject" field
    And I answer the quiz "What is 2 + 3?" with "5"
    And I attach "notes.csv" to the "Attachment (optional)" field
    And I tick the box "I agree"
    And I send the form
    Then the form should not be sent
    And the "Attachment (optional)" field should show the error "You are not allowed to upload files of this type."
    When I attach a file of 2 MB to the "Attachment (optional)" field
    And I answer the quiz "What is 2 + 3?" with "5"
    And I send the form
    Then the form should not be sent
    And the "Attachment (optional)" field should show the error "The uploaded file is too large."
    And the form should show 1 field error

  Scenario: A complete form is sent, said so, and cleared
    When I enter "Visitor Test" in the "Your name" field
    And I enter "visitor@example.org" in the "Your email" field
    And I enter "+1 555 0100" in the "Phone" field
    And I enter "https://example.org" in the "Website" field
    And I enter "2" in the "Number of seats" field
    And I enter "2027-03-15" in the "Preferred date" field
    And I choose "Evening" in the "Session" field
    And I choose "Phone" in the "How should we contact you?" field
    And I tick "Building" in the "Topics" field
    And I tick "Hosting" in the "Topics" field
    And I untick "Hosting" in the "Topics" field
    And I enter "Webship test registration" in the "Subject" field
    And I enter "See you there." in the "Your message (optional)" field
    And I attach "notes.txt" to the "Attachment (optional)" field
    And I answer the quiz "What is 2 + 3?" with "5"
    And I tick the box "I agree that the organisers keep my details for this event."
    And I send the form with "Register"
    Then the form should be sent
    And the form should say "Thank you for your message. It has been sent."
    And the form should announce "Thank you for your message. It has been sent."
    And the form should show no field errors
    And the form should be cleared
