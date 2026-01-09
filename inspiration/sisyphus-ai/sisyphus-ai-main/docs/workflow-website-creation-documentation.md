# Website Creation Workflow

## Description
This workflow creates a new real estate agent website by duplicating a pre-built template site and customizing it for a specific client. The process involves selecting an appropriate template, duplicating it within a multi-site WordPress environment, configuring basic settings, cleaning up template-specific content and media, and preparing the site for further customization workflows.

## Prerequisites
- WordPress multi-site admin access credentials
- Client orientation document with client information 
- Knowledge of which template best matches client requirements
- Understanding of client's location and market focus

## Systems Involved
- **WordPress Multi-site**: Environment that hosts both templates and client websites
- **Agento Templates**: Collection of pre-built real estate website templates

## Workflow Steps

### Step 1: Review Client Orientation Document
**Description**: Analyze the client orientation document to understand requirements and preferences
**Systems**: None (document review)
**Actions**:
- Open the client orientation document
- Identify client's name, brokerage, and key information
- Note client's location and target markets
- Review any specific website requirements or preferences
- Identify the type of agent (solo agent, team, etc.)
**Inputs**: Client orientation document
**Outputs**: Understanding of client requirements
**Error Scenarios**: 
- Missing information: Contact project manager for clarification
- Ambiguous requirements: Seek additional information
- Conflicting preferences: Request prioritization of needs

### Step 2: Select Appropriate Template
**Description**: Choose the best matching template from available options
**Systems**: WordPress Multi-site
**Actions**:
- Review available website templates
- Consider client's business type (solo agent, team, brokerage)
- Match template features to client requirements
- Select template that best aligns with client needs
**Inputs**: Client requirements, available templates
**Outputs**: Selected template for duplication
**Error Scenarios**:
- No perfect template match: Choose closest match and note customizations needed
- Multiple potential templates: Evaluate pros/cons and select best fit
- Template availability issues: Check if template is ready for duplication

### Step 3: Duplicate Template Site
**Description**: Create a copy of the selected template as starting point for the client website
**Systems**: WordPress Multi-site
**Actions**:
- Log into WordPress multi-site dashboard
- Navigate to Sites section
- Locate the selected template site
- Select "Duplicate" option
- Wait for duplication process to complete
**Inputs**: Selected template site
**Outputs**: New duplicated website
**Error Scenarios**:
- Duplication errors: Check system logs and retry
- Incomplete duplication: Verify all content was copied
- Permission issues: Ensure proper admin access

### Step 4: Configure Basic Site Settings
**Description**: Update core settings with client information
**Systems**: WordPress
**Actions**:
- Access the newly created site
- Navigate to Settings > General
- Update site title with client's business name
- Set tagline if appropriate
- Configure timezone to match client's location
- Save changes
**Inputs**: Client business name and location details
**Outputs**: Updated site settings
**Error Scenarios**:
- Settings not saving: Check for form validation errors
- Incorrect information: Verify against orientation document
- Missing fields: Ensure all required fields are completed

### Step 5: Clean Up Media Library
**Description**: Remove template-specific media assets that aren't relevant to the client
**Systems**: WordPress
**Actions**:
- Navigate to Media Library in WordPress admin
- Activate Bulk Select mode
- Identify irrelevant template media assets including:
  * Template logo and favicon (to be replaced with client branding)
  * Preloader icon
  * Placeholder agent/team member images
  * Blog post images from sample content
  * Location-specific images that don't match client's geography (reference orientation document)
  * Any broken images
- Select all irrelevant media items
- Click "Delete Permanently"
- Verify media library now contains only relevant content
**Inputs**: Client's location from orientation document
**Outputs**: Cleaned media library ready for client assets
**Error Scenarios**:
- Accidentally deleting needed assets: Restore from template if needed
- Large number of assets: Break deletion into manageable batches
- Media dependencies: Check for connected content before deletion
- Media not deleting: Check for permission issues

### Step 6: Remove Sample Content
**Description**: Delete template demo content that will be replaced with client-specific content
**Systems**: WordPress
**Actions**:
- Identify and delete sample blog posts
- Remove demo listings if present
- Delete sample testimonials
- Remove placeholder team members
- Clear out demo content from homepage
**Inputs**: None
**Outputs**: Website with minimal placeholder content
**Error Scenarios**:
- Content deletion affecting layout: Make note of structural elements to preserve
- Built-in content: Identify content that may be part of template structure
- Content relationships: Be aware of connected content that may break when deleted

### Step 7: Set Up Domain Association
**Description**: Configure the site to use the client's domain name
**Systems**: WordPress Multi-site
**Actions**:
- Navigate to site settings in multi-site dashboard
- Add client's domain to site configuration
- Set up domain mapping if required
- Configure any DNS settings as needed
**Inputs**: Client's domain name from orientation document
**Outputs**: Site configured with proper domain
**Error Scenarios**:
- Domain conflicts: Check for existing use of domain
- DNS configuration issues: Document for technical follow-up
- Domain not ready: Set up temporary URL for development

### Step 8: Set Up Initial Access
**Description**: Configure admin access for team and client if required
**Systems**: WordPress
**Actions**:
- Create admin account for development team
- Set up client user account if needed at this stage
- Configure appropriate user roles and permissions
**Inputs**: Team member and client email addresses
**Outputs**: Configured user accounts
**Error Scenarios**:
- Email delivery issues: Verify email addresses
- Permission configuration: Ensure proper access levels
- Password security: Follow secure password protocols

## Domain Objects

### Client Orientation Document
Document containing key client information and requirements:
- Contains client's name, brokerage, and contact details
- Specifies client's geographic location and target markets
- Outlines special requirements or preferences
- May include brand assets like logos and color schemes
- Serves as the primary reference throughout the website creation process

### WordPress Multi-site
System allowing management of multiple WordPress installations:
- Hosts both template websites and client websites
- Enables efficient duplication of templates
- Provides central administration for all sites
- Manages domain associations
- Controls user access across multiple sites

### Template Website
Pre-built website design used as a starting point:
- Contains structure, layout, and design elements
- Includes sample content and placeholder images
- Configured with common real estate website features
- May have different variations for different agent types
- Selected based on match to client requirements

### Client Website
New website created from template and customized for specific client:
- Starts as exact duplicate of selected template
- Progressively customized with client information
- Contains only client-relevant media and content
- Connected to client's specific domain
- Will undergo multiple additional customization workflows

### Media Library
Collection of all images and media files for the website:
- Initially contains template media assets
- Requires cleanup to remove irrelevant content
- Should eventually contain only client-specific media
- May include logos, favicons, team photos, and content images
- Organized within WordPress for easy management

### Sample Content
Demo content included in templates for illustration:
- Includes placeholder blog posts, listings, team members
- Not relevant to specific client implementation
- Should be removed during cleanup phase
- May provide structural reference before removal
- Categories include text content and associated media

### Template Assets
Media and content specific to the original template:
- Includes generic logos, favicons, and icons
- Contains placeholder agent/team photos
- May include location-specific images
- Typically includes blog post featured images
- Should be removed or replaced with client-specific assets

## Error Handling
- Document any issues encountered during website creation
- For duplication errors, check WordPress multi-site logs
- If client information is missing, consult with project manager
- Create a backup checkpoint after successful duplication
- If media deletion affects layout, note which elements need to be preserved
- For domain configuration issues, document for technical follow-up
- Keep track of any template-specific quirks for future reference

## Notes
- The website creation workflow is the foundation for all other customization workflows
- Multiple templates are available to match different client types (solo agent, team, broker)
- Client orientation documents are the source of truth for all client-specific information
- Media library cleanup is critical to ensure only client-relevant assets remain
- Domain setup may happen at different stages depending on project timeline
- Some templates may have special features that require additional configuration
- This workflow creates the base website; subsequent workflows will handle specific customizations
- Location of the client is important for determining relevance of template assets
- Broken images should always be removed regardless of content