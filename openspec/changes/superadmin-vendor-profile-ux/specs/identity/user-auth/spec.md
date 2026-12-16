# Spec Delta

## ADDED Requirements

### Requirement: Operator roles on authenticated sessions
The system SHALL distinguish `customer`, `vendor`, and `superadmin` roles on authenticated sessions so clients and guards can authorize profile, booking, and catalog actions. Existing `admin` accounts SHALL authenticate as `superadmin`.

#### Scenario: Superadmin session carries role
- **WHEN** a superadmin signs in with valid credentials
- **THEN** the session identifies the user as superadmin

#### Scenario: Vendor session carries role
- **WHEN** a vendor signs in with valid credentials
- **THEN** the session identifies the user as vendor

### Requirement: Password field supports show and hide
On customer and operator sign-in screens that collect a password, the system SHALL provide a control that toggles password visibility between masked and plain text without clearing the entered value.

#### Scenario: User reveals password
- **WHEN** a user activates the show-password control on the login screen
- **THEN** the password input displays the entered characters in plain text

#### Scenario: User hides password again
- **WHEN** a user activates the hide-password control after revealing the password
- **THEN** the password input masks the characters again

### Requirement: Login form spacing before submit
On the login screen, the system SHALL leave clear vertical space between the password field (including its show/hide control) and the login submit button so the controls are not visually cramped.

#### Scenario: Password and login button are separated
- **WHEN** a user views the login screen
- **THEN** there is distinct spacing between the password field area and the login button
