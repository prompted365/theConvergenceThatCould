# iHomeFinder Setup Workflow

## Description
This workflow configures an iHomeFinder account for integration with a real estate website. iHomeFinder is a property data management system that provides IDX (Internet Data Exchange) listing functionality, allowing real estate websites to display MLS property listings. This setup process establishes the connection between the website and property data, configures display settings, creates market reports for specific neighborhoods, and ensures proper functioning of listing features across the website navigation.

## Prerequisites
- WordPress website duplicated from template
- iHomeFinder partner portal access credentials (stored in OnePass)
- Client name and account information
- Verification that client's paperwork and board approval are complete
- Client orientation document with domain information
- Knowledge of final/production website URL
- Admin access to WordPress website (for integration steps)
- MLS information and credentials (if applicable)
- List of primary neighborhoods/areas for market reports
- Client ID (CID) number from iHomeFinder account
- Client brokerage address and contact information
- Client branding assets (logo/favicon)
- Knowledge of client's brand colors

## Systems Involved
- **WordPress**: Content management system for the real estate website
- **iHomeFinder**: Property data management system and IDX provider
- **Optima Express**: Plugin that implements iHomeFinder functionality in WordPress
- **GENTA Options**: Theme configuration interface that contains IDX settings
- **OnePass**: Credential management system used to access the partner portal

## Workflow Steps

### Step 1: Unregister Template Demo Data
**Description**: Disconnect the template's demo data feed from Optima Express
**Systems**: WordPress, Optima Express
**Actions**:
- Navigate to the Optima Express Register section
- Click the "un-register" button to disconnect the template demo data feed
- Verify that the demo data feed has been disconnected
**Inputs**: Access to WordPress admin
**Outputs**: Template demo data feed disconnected
**Error Scenarios**:
- Register section not found: Check if Optima Express is properly installed
- Unregister button not working: Check for plugin conflicts or permissions
- Unable to verify disconnection: Check for system errors or plugin status

### Step 2: Activate Client Account in Partner Portal
**Description**: Activate the client's iHomeFinder account to enable IDX data access
**Systems**: iHomeFinder Partner Portal, OnePass
**Actions**:
- Access the iHomeFinder partner portal via the provided link
- Use OnePass credentials for automatic login
- Search for the client by name in the system
- Verify that the client has board approval (green check mark for "my last board")
- Click the orange "Activate iHome Finder Account" button
- Confirm activation by verifying that "account pending" status is removed
**Inputs**: Client name, partner portal access
**Outputs**: Activated iHomeFinder account ready for integration
**Error Scenarios**: 
- Client not found: Verify spelling or check if account needs to be created
- No green check mark: Board paperwork may not be approved yet, escalate to manager
- Activation button not present: Account may already be activated or have other issues
- Activation fails: Contact iHomeFinder support for assistance

### Step 3: Add Registration Key to WordPress
**Description**: Connect WordPress site to client's iHomeFinder account using registration key
**Systems**: iHomeFinder, WordPress, Optima Express
**Actions**:
- Access the client's iHomeFinder account setup section
- Navigate to client options
- Find and copy the registration key
- Go to Optima Express Register section in WordPress admin
- Click "I already have a registration key"
- Paste the copied key into the field
- Save changes to complete registration
**Inputs**: Access to iHomeFinder account and WordPress admin
**Outputs**: WordPress site connected to client's iHomeFinder account
**Error Scenarios**:
- Registration key not found: Check client options section carefully
- Registration not taking effect: Verify key is correctly copied with no extra spaces
- Save failures: Check for plugin conflicts or permissions issues
- Connection errors: Contact iHomeFinder support if registration doesn't establish connection

### Step 4: Configure Control Panel Settings
**Description**: Configure detailed settings in the iHomeFinder control panel
**Systems**: iHomeFinder Control Panel
**Actions**:
- Access the control panel through one of three methods:
  * Dashboard link
  * IDX Leads Manager button
  * Blue Control Panel button in iHomeFinder admin panel
- Configure address details:
  * Enter client's broker address
  * Format phone number with proper parentheses
  * Ensure URL format is clean with HTTPS and no extra spaces
  * Save changes
- Set up client profile:
  * Add client name to replace "undefined"
  * Enter client email address
  * Save and refresh to verify client name appears in interface
- Configure website settings:
  * Temporarily switch to V9 version
  * Enable Eureka search functionality
  * Switch back to V10 version
  * Set button color based on client branding (reference onboarding doc)
  * Save changes
- Configure alert and email settings:
  * Enter main company phone number
  * Configure notification preferences (according to pattern: no, yes, no, yes)
  * Remove any extra spaces in email addresses
  * Save changes
- Set up advanced routing (if applicable):
  * Configure parsing email addresses for third-party CRMs
  * Note if parsing email is pending and needs to be revisited
- Enable location customizations:
  * Turn on all search location options
  * Enable searching by MLS area, neighborhood, school district
  * Save changes
- Configure listing settings:
  * Set listing display to list view
  * Upload client branding icon (prefer direct upload vs URL)
  * Save changes
- Set up property details:
  * Enable "Show extra listing content and tabs"
  * Save changes
- Update mortgage calculator:
  * Adjust default interest rate to current market rates
  * Save changes
**Inputs**: Client broker address, client name, email, branding preferences, branding icon
**Outputs**: Fully configured iHomeFinder control panel
**Error Scenarios**: 
- Email validation errors: Check for and remove extra spaces in email addresses
- Image upload failures: Try alternative file format or smaller image
- Settings not saving: Check for validation errors or connectivity issues
- V9/V10 switch issues: Follow sequence exactly to ensure Eureka search is enabled
- Unclear branding requirements: Consult onboarding document or seek clarification

### Step 5: Configure Website URL
**Description**: Set the website URL to the final production domain in iHomeFinder settings
**Systems**: iHomeFinder
**Actions**:
- Locate website URL field in account setup
- Refer to client orientation document for primary domain information
- Enter the final production URL, not a development URL
- Save configuration
**Inputs**: Production website URL from orientation document
**Outputs**: Updated website URL in iHomeFinder configuration
**Error Scenarios**:
- URL validation errors: Ensure proper URL format
- Conflicting URL information: Verify with client or project manager
- Save failures: Check for system errors or retry

### Step 6: Locate and Note Client ID
**Description**: Identify the unique client identifier (CID) in the iHomeFinder account
**Systems**: iHomeFinder
**Actions**:
- Locate the Client ID (CID) number in the iHomeFinder account dashboard
- Note or copy this unique numeric identifier
- Verify the CID is associated with the correct client account
**Inputs**: Access to iHomeFinder account
**Outputs**: Client ID number for integration
**Error Scenarios**:
- CID not visible: Check account permissions or contact iHomeFinder support
- Multiple CIDs (rare): Confirm which is correct for this client
- Incorrect CID: Verify association with client account

### Step 7: Configure Auto-Login Link
**Description**: Set up the auto-login link that enables seamless access to iHomeFinder functionality
**Systems**: WordPress, Optima Express, GENTA Options
**Actions**:
- Click on any link in the Optima Express interface to reveal the hidden "IVX control panel" link
- Click on the newly revealed IVX control panel link
- Locate the "click here" link on the control panel page
- Right-click on the link and select "Copy link address"
- Navigate to GENTA options IDX settings
- Locate the "IHF auto login link" field
- Delete the existing template URL
- Paste the newly copied auto-login link
- Save the changes
**Inputs**: Access to WordPress admin and Optima Express plugin
**Outputs**: Configured auto-login link for seamless iHomeFinder integration
**Error Scenarios**:
- Hidden link not appearing: Try clicking different menu items
- IVX control panel not accessible: Check plugin installation and permissions
- Auto-login link not working after configuration: Verify the URL was copied correctly
- Settings not saving: Check for system errors or permission issues

### Step 8: Configure MLS Connections
**Description**: Set up connections to relevant Multiple Listing Services
**Systems**: iHomeFinder
**Actions**:
- Select appropriate MLS providers for the client's area
- Enter MLS credentials if required
- Configure data feed settings
- Set update frequency
**Inputs**: MLS connection details, credentials
**Outputs**: Configured MLS data feeds
**Error Scenarios**:
- MLS connection failures: Verify credentials and access
- Data feed configuration issues: Contact MLS support
- Unsupported MLS: Find alternative data sources

### Step 9: Configure Display Settings
**Description**: Set up how property listings will appear on the website
**Systems**: iHomeFinder
**Actions**:
- Configure property listing display options
- Set default search criteria
- Configure property details display
- Set up image display preferences
**Inputs**: Client preferences for listing display
**Outputs**: Customized display configuration
**Error Scenarios**:
- Preview rendering issues: Check compatibility with website
- Settings not saving: Retry or check for system issues
- Display inconsistencies: Fine-tune settings

### Step 10: Create Market Reports
**Description**: Create and configure market reports for client's primary neighborhood areas
**Systems**: iHomeFinder
**Actions**:
- Navigate to "Add New Market" in iHomeFinder admin
- Enter the name of the neighborhood area (e.g., "Brumal")
- Define the market area by searching for the city/neighborhood or drawing a polygon
- Set any desired filtering parameters (price range, beds, baths, etc.) or leave as default
- Click "Save and Continue" to create the initial market report
- Configure report settings via the settings accordions
- Add H1 headings to each report type (listings, open homes, market stats)
  * Add `<h1>Available Homes in [Area]</h1>` to listings report
  * Add `<h1>Open Houses in [Area]</h1>` to open homes report
  * Add `<h1>[Area] Market Report</h1>` to market stats report
- Ensure "Display in Navigation" is checked for all report types
- Save settings for each report type
**Inputs**: Neighborhood/area names, any specific filtering parameters
**Outputs**: Configured market reports with SEO-friendly headings
**Error Scenarios**: 
- Area not found: Try alternative spelling or drawing a polygon
- Settings not saving: Check for system errors
- HTML formatting issues: Verify H1 tag syntax is correct
- Display option not persisting: Re-check and save again

### Step 11: Update Navigation Menus with Market Report Links
**Description**: Add links to market reports in website navigation menus
**Systems**: WordPress
**Actions**:
- Copy the URL/ID from the first created market report
- Navigate to WordPress Appearance > Menus section
- Locate the "Market Reports" item in the main menu
- Update the URL with the copied market report link
- Locate the "Market Reports" item in the footer menu (usually footer column 2)
- Update the URL in the footer menu as well
- Save all menu changes
**Inputs**: Market report URL from previous step
**Outputs**: Updated navigation menus with functioning market report links
**Error Scenarios**:
- Menu configuration not found: Check theme menu settings
- Link not updating: Verify URL format and permissions
- Menu save errors: Check for WordPress errors or conflicts

### Step 12: Configure WordPress Integration
**Description**: Set up the connection between WordPress and iHomeFinder
**Systems**: WordPress, iHomeFinder
**Actions**:
- Install iHomeFinder WordPress plugin if not already installed
- Navigate to the iHomeFinder integration settings in WordPress
- Locate the Client ID (CID) field
- Enter the CID number copied from the iHomeFinder account
- Configure any other integration settings like login links
- Save the integration configuration
**Inputs**: Client ID number from iHomeFinder account
**Outputs**: Configured WordPress-iHomeFinder integration
**Error Scenarios**: 
- Integration settings not found: Check plugin installation
- CID field not visible: Consult plugin documentation
- Save errors: Check for system issues or permissions
- Integration fields mismatched: Verify correct configuration schema

### Step 13: Test Integration
**Description**: Verify that property listings display correctly on the website
**Systems**: WordPress, iHomeFinder
**Actions**:
- View test property listings on website
- Test search functionality
- Verify property details display correctly
- Check for mobile responsiveness
- Test market report links in navigation
- Verify auto-login functionality works correctly
**Inputs**: None
**Outputs**: Confirmation of proper integration
**Error Scenarios**:
- Listings not appearing: Check integration settings, especially CID
- Search not working: Debug plugin configuration
- Display issues: Adjust styling or display settings
- Market report links not working: Verify URL configuration
- Auto-login not functioning: Verify the auto-login link was configured correctly

## Domain Objects

### DemoDataFeed
Template property data connected to duplicated site:
- Part of the template website
- Not relevant to client implementation
- Must be disconnected before client data setup
- Managed through Optima Express registration
- Disconnected early in the setup process

### OptimaExpressRegister
Registration interface for Optima Express:
- Contains un-register functionality
- Manages connections to property data feeds
- Used to disconnect template demo data
- Accessed through WordPress admin interface
- Used for adding client's registration key

### RegistrationKey
Unique identifier that connects a WordPress site to an iHomeFinder account:
- Located in client options section of iHomeFinder account
- Must be copied and pasted into Optima Express Register
- Different from Client ID (CID) used in other integration aspects
- Critical for establishing data connection between systems
- Entered after selecting "I already have a registration key" option

### iHomeFinder Account
A user account that provides access to property data management:
- Contains authentication credentials
- Includes configuration settings for integration
- Links to MLS data feeds
- Manages property listing display options
- Requires activation in partner portal before use
- Contains registration key in client options section

### Partner Portal
Administrative interface for managing iHomeFinder accounts:
- Accessed via special login link through OnePass
- Contains client list and account management tools
- Displays approval status for clients
- Provides account activation functionality
- Used by administrators to manage client accounts

### Control Panel
Administrative interface for detailed iHomeFinder configuration:
- Contains multiple categories of settings
- Accessed through various links (Dashboard, IDX Leads Manager, etc.)
- Houses all client-specific configuration options
- Requires systematic setup of each section
- Critical for proper IDX functionality

### Board Approval
Verification that client has been approved by MLS board:
- Indicated by green check mark in the partner portal
- Confirms data and paperwork have been processed
- Prerequisite for account activation
- Required for accessing MLS data

### Address Details
Broker address and contact information:
- Includes formatted phone number with parentheses
- Contains clean URL with HTTPS
- Used for official contact information display
- Must be properly formatted without extra spaces

### Client Profile
Personal information for the client:
- Includes name and email address
- Displays in control panel interface
- Replaces "undefined" label in system
- Ensures proper client identification

### Website Settings
Configuration options for the iHomeFinder interface:
- Includes version settings (V9/V10)
- Contains map search functionality options
- Enables Eureka search for enhanced experience
- Supports button color customization for branding

### Alert Settings
Notification configuration for leads and updates:
- Includes company phone number
- Controls how system notifications are delivered
- Requires properly formatted email addresses
- Follows specific configuration pattern

### Advanced Routing
Configuration for directing leads to additional systems:
- Uses parsing email addresses for third-party CRMs
- Optional feature depending on client needs
- May require follow-up if parsing email not initially available
- Routes lead information to external systems

### Location Customizations
Options for location-based property searches:
- Includes MLS area, neighborhood, school district search
- Enhances search functionality and user experience
- All options should be enabled for best results
- Improves map search functionality

### Listing Settings
Display options for property listings:
- Includes list view preference
- Controls how property listings appear
- Supports client branding through uploaded favicon/logo
- Affects visual presentation of property cards

### Property Details
Configuration for property information display:
- Includes extra content and tabs settings
- Controls depth of information shown for each property
- Enhances property detail pages
- Should have extra content tabs enabled

### Mortgage Calculator
Settings for the built-in mortgage estimation tool:
- Includes default interest rate
- Updated to reflect current market conditions
- Provides more accurate affordability predictions
- Should be adjusted based on current market rates

### Website URL
The domain where the real estate website will be hosted:
- Must be configured as production URL in iHomeFinder
- Critical for proper API communication
- May be different between development and production
- Determines where property data will be displayed

### Client ID (CID)
A unique numeric identifier for the client's iHomeFinder account:
- Required for proper integration between website and iHomeFinder
- Must be copied from iHomeFinder account and entered in WordPress settings
- Ensures website connects to the correct client account in iHomeFinder
- Critical for data exchange between systems
- Example: "219910" as mentioned in the transcript

### Auto-Login Link
A URL that enables seamless authentication between the website and iHomeFinder:
- Found in the hidden IVX control panel in Optima Express
- Must be copied and configured in GENTA options IDX settings
- Replaces template URL during setup
- Enables users to access iHomeFinder functionality without manual login
- Paired with Client ID for proper system integration

### MLS Connection
Connection to Multiple Listing Services that provide property data:
- Contains credentials and access settings
- Determines what property data is available
- Has update frequencies and data refresh settings
- May have specific display requirements

### Display Configuration
Settings that control how property listings appear:
- Includes listing format and layout
- Controls what property details are shown
- Manages image display options
- Determines default sorting and filtering

### Market Area
Geographic area for property data reporting:
- Can be a city, neighborhood, or custom polygon
- Defines boundaries for real estate market analysis
- Basis for market reports and listing searches
- Can be defined by search or drawn polygon

### Market Report
Real estate market analysis for specific geographic areas:
- Contains property statistics and trends
- Includes three types: listings, open homes, market stats
- Has SEO-optimized H1 headings for each type
- Has navigation display settings for menu integration
- Generated through iHomeFinder with custom parameters

### Market Parameters
Filtering options for property data:
- Can include price ranges, bedrooms, bathrooms, etc.
- Refines which properties appear in reports
- May be left as default for comprehensive reports
- Can be tailored to client's target market segments

### Navigation Menu
Structure defining website navigation paths:
- Contains menu items linking to various pages
- Includes links to market reports
- Can be in header (main) or footer locations
- Updated when new content is created

### Integration Settings
Configuration that connects the website to iHomeFinder:
- Contains fields for Client ID (CID) and auto-login link
- Located in WordPress admin area
- Managed through iHomeFinder plugin or theme settings
- Must be properly configured for integration to work correctly
- May be split across different interfaces (GENTA options, plugin settings)

### IVX Control Panel
Hidden administrative interface for iHomeFinder configuration:
- Only appears after clicking other menu links in Optima Express
- Contains the auto-login link information
- Accessed through Optima Express plugin
- Not immediately visible in the default interface

### Client Options
Section within iHomeFinder account setup:
- Contains registration key and other client-specific settings
- Source of connection information for WordPress integration
- Accessed through account setup area
- Contains critical configuration options

## Error Handling
- Document any errors encountered during setup
- For API connection issues, verify all credentials and URLs
- For display problems, check compatibility with website theme
- Clear cache when testing changes to ensure current settings are displayed
- For persistent issues, contact iHomeFinder support
- Keep backup of working configurations before making changes
- Verify all navigation links after updating menus
- If an area cannot be found by search, try drawing a polygon instead
- Double-check Client ID (CID) if integration is not working properly
- If auto-login isn't working, verify the link was copied correctly from IVX control panel
- If client account not found in partner portal, verify spelling or check if account needs to be created
- If no green check mark for board approval, escalate to manager as paperwork may not be complete
- For email validation errors in control panel, check for and remove extra spaces
- If Eureka search toggle is not visible, follow the V9/V10 switching process exactly
- For button color selection, refer to onboarding document for client brand colors
- If location customization options are not working, ensure all options are enabled
- If unregistering demo data fails, try clearing cache or using a different browser
- If Optima Express Register section is not visible, verify plugin installation status
- If registration key connection fails, verify key is correctly copied without extra spaces

## Notes
- It's critical to use the final production URL in the initial setup, even if the website is still in development
- Some settings may need adjustment after initial launch based on client feedback
- Different MLS providers may have specific requirements or limitations
- Performance may be affected by the number of listings and complexity of search options
- Regular monitoring of the integration is recommended, especially after WordPress updates
- Market reports should be checked regularly to ensure data is current
- Menu updates must be performed after creating the first market report
- Multiple navigation locations may need updates with market report links (main menu, footer)
- H1 headings are important for SEO and should be customized with the specific area name
- Consider creating market reports for all primary neighborhoods in the client's service area
- The first market report created is typically used as the primary report linked in navigation
- The Client ID (CID) is a critical piece of information that ensures the website connects to the correct iHomeFinder account
- The auto-login link configuration requires revealing a hidden control panel, which is not obvious in the interface
- Optima Express is the plugin that implements iHomeFinder functionality in WordPress
- GENTA options contain some of the integration settings, including the auto-login link field
- Account activation in the partner portal is a prerequisite before configuring WordPress integration
- Board approval (green check mark) must be in place before account activation can occur
- OnePass is used to access the iHomeFinder partner portal
- Control panel settings should be configured comprehensively in one session if possible
- Phone numbers should be formatted with parentheses and no extra spaces
- URLs should use HTTPS and have no extra spaces or unnecessary www prefix
- When uploading client branding icons, prefer direct upload over URL to ensure consistent availability
- The Mortgage Calculator interest rate should be updated to reflect current market conditions
- Advanced routing for parsing emails may need to be revisited if information is not available initially
- The control panel can be accessed through multiple entry points (Dashboard, IDX Leads Manager, blue Control Panel button)
- Unregistering the template demo data is a necessary first step after website duplication to start with a clean slate
- There are two different keys involved in the setup: the registration key (for Optima Express) and the Client ID (CID)
- The registration key connects WordPress to the client's iHomeFinder account after activation