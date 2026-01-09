# Agent Contact Information Workflow

## Description
This workflow updates a client website's agent contact information in the theme configuration. It involves setting the agent's personal contact details, brokerage information, and social media links according to client specifications. This information appears in various places throughout the website, including footers, contact pages, and widgets, making it critical for both user experience and legal compliance in real estate websites.

## Prerequisites
- WordPress admin access credentials
- Client orientation document with contact information and social media links
- Knowledge of the client's branding requirements
- Access to Agento theme options

## Systems Involved
- **WordPress**: Content management system for the website
- **Agento Theme**: Real estate-specific WordPress theme with dedicated contact settings

## Workflow Steps

### Step 1: Access Agent Contact Settings
**Description**: Navigate to the agent contact information settings in the theme options
**Systems**: WordPress, Agento Theme
**Actions**:
- Log into WordPress admin
- Navigate to Agento Options in the admin menu
- Select the "Agent Contact Info" tab
**Inputs**: WordPress admin credentials
**Outputs**: Access to agent contact configuration interface
**Error Scenarios**: 
- Access permission issues: Verify admin privileges
- Theme options not found: Confirm Agento theme is active
- Settings tab missing: Check for theme updates or conflicts

### Step 2: Update Agent Details
**Description**: Input the agent's personal contact information
**Systems**: Agento Theme
**Actions**:
- Enter or update agent email address
- Enter or update agent phone number
- Apply proper formatting to phone number (parentheses, spaces, dashes)
**Inputs**: Agent's email and phone from orientation document
**Outputs**: Updated agent contact fields
**Error Scenarios**:
- Form validation errors: Check for required format
- Special characters causing issues: Use plain text formatting
- Changes not saving: Check for JavaScript errors or conflicts

### Step 3: Input Brokerage Information
**Description**: Add details about the real estate brokerage
**Systems**: Agento Theme
**Actions**:
- Enter brokerage name with proper capitalization (following brand requirements)
- Input brokerage street address
- Add city, state, and zip code
- Enter brokerage phone number with proper formatting
**Inputs**: Brokerage details from orientation document
**Outputs**: Completed brokerage information fields
**Error Scenarios**:
- Missing brokerage information: Consult with client or project manager
- Formatting inconsistencies: Follow brand guidelines for naming conventions
- Address verification issues: Confirm correct brokerage location

### Step 4: Configure Social Media Links
**Description**: Add links to the agent's social media profiles
**Systems**: Agento Theme
**Actions**:
- Reference orientation document for social media URLs
- Enter each social profile URL in the appropriate field
- Leave unused social platform fields empty
**Inputs**: Social media URLs from orientation document
**Outputs**: Populated social media profile fields
**Error Scenarios**:
- Broken or invalid URLs: Verify links are functional
- Missing social accounts: Confirm with client which platforms should be included
- Platform-specific format requirements: Ensure URLs match expected format

### Step 5: Format and Clean URLs
**Description**: Ensure all URLs are properly formatted and cleaned
**Systems**: Agento Theme
**Actions**:
- Remove unnecessary elements from URLs (www, trailing slashes)
- Ensure consistent formatting across all links
- Check for any typos or formatting issues
**Inputs**: Raw URLs entered in previous step
**Outputs**: Clean, consistent URLs
**Error Scenarios**:
- URL validation errors: Fix formatting to meet requirements
- Redirection issues: Test links to ensure they reach the correct destination
- Special character encoding problems: Use standard URL formats

### Step 6: Save Changes
**Description**: Apply all updates to the website configuration
**Systems**: Agento Theme, WordPress
**Actions**:
- Click the "Save" or "Update" button
- Verify confirmation message appears
**Inputs**: Completed contact information form
**Outputs**: Saved configuration settings
**Error Scenarios**:
- Save failure: Check for form validation errors
- Timeout issues: Try saving again if the process takes too long
- Database errors: Check WordPress error logs if persistent issues occur

## Domain Objects

### Agent Contact
Information about the real estate agent that includes:
- Email address for client communication
- Phone number with consistent formatting
- May include additional contact methods
- Used throughout the website for contact purposes

### Brokerage Info
Details about the real estate brokerage that include:
- Brokerage name with proper capitalization
- Physical address (street, city, state, zip)
- Phone number with proper formatting
- Required for legal compliance on real estate websites

### Social Profile
Links to the agent's social media presence:
- Various platform URLs (Facebook, Instagram, LinkedIn, etc.)
- Cleaned and formatted consistently
- Varies by client based on their social media activity
- Provides additional ways for potential clients to connect

### Orientation Document
Client documentation containing reference information:
- Source for contact details and social media links
- Contains client-specific requirements and preferences
- Reference point for ensuring accuracy of information
- May include branding guidelines and specifications

## Error Handling
- Save changes frequently to prevent work loss
- Verify all links by testing them after configuration
- Document any special formatting requirements for future reference
- If URLs don't work properly, try alternative formats (with/without www, http vs https)
- For any fields where information is missing, consult the client orientation document
- If the orientation document is incomplete, request additional information

## Notes
- Some brokerage brands have specific capitalization requirements (e.g., Compass prefers "Compass RE" not "COMPASS RE")
- Phone number formatting should be consistent (e.g., (555) 123-4567)
- Not all clients will have accounts on every social platform - leave unused fields empty
- URL cleaning improves visual appearance but must maintain functionality
- Contact information appears in multiple locations on the website, so accuracy is critical
- Changes to contact information may not appear immediately due to caching
- Legal requirements for real estate websites often mandate accurate brokerage information
- Consider adding agent license number if required in the client's jurisdiction