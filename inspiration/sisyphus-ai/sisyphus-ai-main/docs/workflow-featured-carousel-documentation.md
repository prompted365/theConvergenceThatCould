# Featured Carousel Workflow

## Description
This workflow creates and configures a featured property carousel that displays on a client's website homepage. It involves setting up a market report in iHomeFinder with specific property criteria, configuring display settings, and integrating the market report into the website through a WordPress shortcode. The end result is a visually appealing carousel that showcases selected properties based on the configured filters.

## Prerequisites
- iHomeFinder admin account credentials
- WordPress admin account credentials
- Existing OptimX Express plugin installation on the WordPress site
- Existing shortcode placement on the homepage (to be updated with new market ID)

## Systems Involved
- **iHomeFinder**: Real estate data management system that provides property listings and market configuration
- **WordPress**: Content management system for the client's website, where the carousel will be displayed

## Workflow Steps

### Step 1: Login to iHomeFinder
**Description**: Access the iHomeFinder admin panel using client-specific credentials
**Systems**: iHomeFinder
**Actions**:
- Navigate to iHomeFinder login page
- Enter username in the login field
- Enter password in the password field
- Click the "Login" button
**Inputs**: Username and password credentials
**Outputs**: Successful access to iHomeFinder admin dashboard
**Error Scenarios**: 
- Invalid credentials: Retry with correct credentials
- Captcha challenge: May require human intervention
- Session timeout: Re-initiate login process

### Step 2: Create Market Report
**Description**: Create a new market report with specific location and price criteria
**Systems**: iHomeFinder
**Actions**:
- Navigate to "Market Reports" section
- Click "Add New Market Report" button
- Enter market name (typically client name + purpose, e.g., "Michelle Featured Properties")
- Select location criteria (city, zip code, or neighborhood)
- Configure price range (min and max values)
- Set additional filters if required (bedrooms, bathrooms, etc.)
- Save the market report
**Inputs**: Market name, location criteria, price range, additional filters
**Outputs**: New market report created in iHomeFinder
**Error Scenarios**:
- Form validation errors: Adjust inputs based on error messages
- Location not found: Try alternative location identifier
- Server error on save: Retry or report to admin

### Step 3: Configure Display Settings
**Description**: Modify the display options for the market report to optimize visual presentation
**Systems**: iHomeFinder
**Actions**:
- Navigate to display settings for the newly created market report
- Configure "Listing Report" settings (e.g., number of listings, sort order)
- Configure "Open Homes" settings if applicable
- Configure "Market Report" display settings
- Save configuration changes
**Inputs**: Display preferences (listing count, sorting, etc.)
**Outputs**: Updated market report configuration
**Error Scenarios**:
- Settings not saving: Retry save operation
- Display preview not updating: Refresh page and try again

### Step 4: Get Market ID
**Description**: Obtain the unique identifier for the newly created market report
**Systems**: iHomeFinder
**Actions**:
- Locate the market ID in the interface (typically shown in the URL or market details)
- Copy the market ID to clipboard or note it down
**Inputs**: None
**Outputs**: Market ID (numeric identifier)
**Error Scenarios**:
- ID not visible: Navigate to market list view to find ID
- Multiple similar reports: Verify correct report is selected

### Step 5: Login to Website Admin
**Description**: Access the WordPress admin panel for the client's website
**Systems**: WordPress
**Actions**:
- Navigate to WordPress login page (typically /wp-admin)
- Enter username in the login field
- Enter password in the password field
- Click the "Log In" button
**Inputs**: WordPress admin credentials
**Outputs**: Successful access to WordPress admin dashboard
**Error Scenarios**:
- Invalid credentials: Verify and retry with correct credentials
- Two-factor authentication prompt: Complete authentication process
- Access restrictions: Verify account has sufficient permissions

### Step 6: Update Shortcode
**Description**: Update the existing featured carousel shortcode with the new market ID
**Systems**: WordPress
**Actions**:
- Navigate to homepage editor
- Locate the existing featured properties shortcode
- Update the market ID parameter in the shortcode
- Save the page changes
**Inputs**: New market ID
**Outputs**: Updated shortcode with correct market ID
**Error Scenarios**:
- Shortcode not found: Search page content for "ihf" or similar shortcode identifiers
- Editor interface differences: Adapt to Classic Editor or Gutenberg blocks as needed
- Save failures: Check for error messages and retry

### Step 7: Verify Carousel
**Description**: Confirm the featured carousel is displaying correctly on the website frontend
**Systems**: WordPress (frontend)
**Actions**:
- Navigate to the website homepage
- Locate the featured carousel
- Verify properties are displaying correctly
- Check carousel navigation controls work
**Inputs**: None
**Outputs**: Visual confirmation of functioning carousel
**Error Scenarios**:
- Carousel not visible: Check for JavaScript errors or styling issues
- Wrong properties showing: Verify market ID and filters were set correctly
- Broken images: Ensure property listings have images in iHomeFinder

## Domain Objects

### Market Report
A configuration in iHomeFinder that defines what properties should be displayed. Contains:
- Name and identifier
- Location criteria (city, zip, neighborhood)
- Price range filters
- Additional property filters (bedrooms, bathrooms, etc.)
- Display settings (number of listings, sorting, etc.)

### Featured Carousel
A UI component on the website homepage that:
- Displays a rotating selection of property listings
- Includes navigation controls for browsing listings
- Shows property images, basic details, and pricing
- Links to full property details

### Property Listing
Individual property data that includes:
- Address and location information
- Price and basic specifications (beds, baths, square footage)
- Photos and visual information
- Status (active, pending, sold)

### Shortcode
A WordPress integration mechanism that:
- Embeds external content into website pages
- Contains parameters that control what's displayed
- For carousels, includes the market ID parameter that links to iHomeFinder

## Error Handling
- Each step should implement retry logic for transient errors
- Authentication issues may require credential verification
- Element not found errors should fall back to alternative selectors
- Visual verification failures should be reported for human review
- Network connectivity issues should pause and retry after delay

## Notes
- The exact UI elements and their positions may vary between iHomeFinder account versions
- WordPress interfaces may differ based on active theme and plugins
- Some clients may have customized shortcode parameters beyond the market ID
- Market reports typically take a few minutes to populate with listings after creation
- Market IDs are numeric values that should be used exactly as shown in iHomeFinder