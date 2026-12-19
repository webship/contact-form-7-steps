Feature: The mail a sent form makes
  As an organiser of the event
  I want each registration to reach me by mail, and the visitor to get an answer
  So that nobody waits for a reply that never comes

  The event registration form sends two mails: one to the site's administrator with what was sent and the file, and a
  second one to the visitor. The site's mail goes to the local mail catcher.

  Scenario: A sent form mails the administrator, with the file, and answers the visitor
    Given I am an anonymous user
    And I am on "/event-registration/"
    When I enter "Visitor Test" in the "Your name" field
    And I enter "visitor@example.org" in the "Your email" field
    And I enter "2" in the "Number of seats" field
    And I choose "Evening" in the "Session" field
    And I tick "Building" in the "Topics" field
    And I tick "Hosting" in the "Topics" field
    And I enter "Webship test mail" in the "Subject" field
    And I attach "notes.pdf" to the "Attachment (optional)" field
    And I answer the quiz "What is 2 + 3?" with "5"
    And I tick the box "I agree"
    And I send the form
    Then the form should be sent
    And a mail "Webship test mail" should reach "administrator@example.com"
    And a mail "Webship Events registration" should reach "admin"
    And the mail "Webship Events registration" should read "Session: Evening"
    And the mail "Webship Events registration" should read "Topics: Building, Hosting"
    And the mail "Webship Events registration" should not read "Phone: +1"
    And the mail "Webship Events registration" should come from "Webship Events"
    And the mail "Webship Events registration" should reply to "visitor@example.org"
    And the mail "Webship Events registration" should carry the file "notes.pdf"
    And a mail "Your registration on Webship Events" should reach "visitor@example.org"
    And the mail "Your registration" should read "Hello Visitor Test,"
    And the mail "Your registration" should read "Thank you for registering for the Evening session (2 seats)."
    And the mail "Your registration" should reply to "admin"
    And the mail "Your registration" should carry no file

  Scenario: A refused form sends no mail
    Given I am an anonymous user
    And I am on "/event-registration/"
    When I enter "Visitor Test" in the "Your name" field
    And I enter "visitor@example.org" in the "Your email" field
    And I tick the box "I agree"
    And I send the form
    Then the form should not be sent
    And no mail "Webship Events registration" should reach "administrator@example.com"
    And no mail "Your registration" should reach "visitor@example.org"

  Scenario: The plugin's own first form mails the administrator
    Given I am an anonymous user
    And I am on "/contact/"
    Then the form should show the fields "Your name", "Your email", "Subject", "Your message (optional)" in this order
    When I enter "Visitor Test" in the "Your name" field
    And I enter "visitor@example.org" in the "Your email" field
    And I enter "Webship test question" in the "Subject" field
    And I enter "When does the event start?" in the "Your message (optional)" field
    And I send the form with "Submit"
    Then the form should be sent
    And a mail "Webship test question" should reach "administrator@example.com"
    And the mail "Webship test question" should read "When does the event start?"
    And the mail "Webship test question" should reply to "visitor@example.org"
