# Blok Website Design and Fulfillment Pipeline: Workflow Catalog

This document provides a comprehensive catalog of all workflows in the Blok Website Design and Fulfillment Pipeline, including their descriptions, dependencies, systems involved, and implementation considerations.

## Overview

The Blok Website Design and Fulfillment Pipeline consists of 12 distinct workflows that work together to create and configure real estate websites for clients. These workflows span multiple systems, with WordPress and iHomeFinder being the primary platforms, and include various specialized tasks from basic website creation to neighborhood page development and form security.

### Workflow Map

```mermaid
flowchart TD
    %% Primary Workflow
    WF_WEBSITE[Website Creation] --> WF_IHOME[iHomeFinder Setup]
    WF_WEBSITE --> WF_MENU[Menu Customization]
    WF_WEBSITE --> WF_AGENT[Agent Contact Info]
    WF_WEBSITE --> WF_SEO[Initial SEO Setup]
    WF_WEBSITE --> WF_LEGAL[Legal Compliance]
    WF_WEBSITE --> WF_FORM_SEC[Form Security Setup]
    
    %% Secondary Workflows
    WF_IHOME --> WF_FEATURED[Featured Carousel]
    WF_IHOME --> WF_NEIGHBORHOOD[Neighborhood Page]
    
    WF_FORM_SEC --> WF_FORM_EMAIL[Form Email Setup]
    WF_FORM_SEC --> WF_CONTACT[Contact Page Setup]
    
    WF_AGENT --> WF_FOOTER[Agent Footer Update]
    
    %% Style
    classDef primary fill:#f9f,stroke:#333,stroke-width:2px
    classDef secondary fill:#bbf,stroke:#333,stroke-width:1px
    
    class WF_WEBSITE,WF_IHOME,WF_MENU,WF_AGENT,WF_SEO,WF_LEGAL,WF_FORM_SEC primary
    class WF_FEATURED,WF_NEIGHBORHOOD,WF_FORM_EMAIL,WF_CONTACT,WF_FOOTER secondary
```

## Workflow Catalog

### 1. Website Creation Workflow

**Description**: The foundational workflow that creates a new client website by duplicating a template and performing initial setup.

**Primary Systems**:
- WordPress

**Dependencies**:
- None (this is the initial workflow)

**Key Steps**:
1. Review client orientation document
2. Select appropriate template
3. Duplicate template in WordPress
4. Clean up media library (remove template-specific content)
5. Configure site title and domain
6. Basic configuration (timezone, admin email, etc.)

**Implementation Considerations**:
- Template selection logic needs rules based on client type and preferences
- Media cleanup requires image analysis to identify irrelevant content
- Implementation sequence is critical as other workflows depend on this one

**Documentation**: [workflow-website-creation-documentation.md](workflow-website-creation-documentation.md)

### 2. iHomeFinder Setup Workflow

**Description**: Connects the website to the iHomeFinder IDX service, providing property listing functionality.

**Primary Systems**:
- iHomeFinder
- WordPress (Optima Express plugin)

**Dependencies**:
- Website Creation Workflow

**Key Steps**:
1. Unregister template demo data
2. Activate client account in partner portal
3. Add registration key to WordPress
4. Configure control panel settings
5. Locate and note client ID (CID)
6. Configure auto-login link
7. Create market reports
8. Update navigation menus
9. Test integration

**Implementation Considerations**:
- Requires handling hidden UI elements for certain operations
- Multiple systems and authentication points involved
- Need robust error handling for activation issues

**Documentation**: [workflow-ihomefinder-setup-documentation.md](workflow-ihomefinder-setup-documentation.md)

### 3. Menu Customization Workflow

**Description**: Configures website navigation menus based on client preferences and features.

**Primary Systems**:
- WordPress

**Dependencies**:
- Website Creation Workflow

**Key Steps**:
1. Review existing menu structure
2. Identify client-specific menu items
3. Update primary navigation menu
4. Update footer navigation menu
5. Configure mobile menu
6. Test navigation functionality

**Implementation Considerations**:
- Menu structure varies by template
- Mobile menu configuration may differ from desktop
- Need logic to handle menu item dependencies (like iHomeFinder features)

**Documentation**: [workflow-menu-customization-documentation.md](workflow-menu-customization-documentation.md)

### 4. Agent Contact Information Workflow

**Description**: Updates agent contact information throughout the website.

**Primary Systems**:
- WordPress

**Dependencies**:
- Website Creation Workflow

**Key Steps**:
1. Identify all locations containing agent information
2. Update standard contact information
3. Update social media links
4. Update agent biographical information
5. Verify display across the site

**Implementation Considerations**:
- Information locations vary by template
- May need regex patterns to identify contact information
- Some information may be in widgets, others in content

**Documentation**: [workflow-agent-contact-info-documentation.md](workflow-agent-contact-info-documentation.md)

### 5. Initial SEO Setup Workflow

**Description**: Performs basic SEO configuration to improve site visibility and client experience.

**Primary Systems**:
- WordPress

**Dependencies**:
- Website Creation Workflow

**Key Steps**:
1. Configure global site title
2. Update homepage SEO fields
3. Set standard title format: "[Business Name] | [Broker Name]"
4. Configure standard SEO elements (page title, Twitter title, Open Graph title)

**Implementation Considerations**:
- Initial SEO is just a foundation; more comprehensive SEO will be done later
- Implementation varies by SEO plugin (Yoast, Rank Math, etc.)
- Need to extract business name and broker name from orientation document

**Documentation**: [workflow-initial-seo-setup-documentation.md](workflow-initial-seo-setup-documentation.md)

### 6. Legal Compliance Setup Workflow

**Description**: Configures required legal notices and compliance elements based on state and brokerage requirements.

**Primary Systems**:
- WordPress

**Dependencies**:
- Website Creation Workflow

**Key Steps**:
1. Determine state-specific requirements
2. Configure fair housing notices
3. Add required disclaimers
4. Set up privacy policy
5. Configure terms of service
6. Add brokerage-specific legal notices

**Implementation Considerations**:
- Legal requirements vary significantly by state
- Some notices must appear on all pages, others on specific ones
- Requirements may change; implementation should be flexible

**Documentation**: [workflow-legal-compliance-setup-documentation.md](workflow-legal-compliance-setup-documentation.md)

### 7. Form Security Setup Workflow

**Description**: Configures Google reCAPTCHA to protect all website forms against spam and bot submissions.

**Primary Systems**:
- Google reCAPTCHA
- WordPress

**Dependencies**:
- Website Creation Workflow

**Key Steps**:
1. Access Google reCAPTCHA admin console
2. Create new reCAPTCHA key
3. Configure key settings (label, type, domain whitelisting)
4. Copy generated site and secret keys
5. Update WordPress settings with the keys

**Implementation Considerations**:
- Needs to whitelist both production and review domains
- Requires support account credentials for Google
- Must correctly determine client domain for key label

**Documentation**: [workflow-form-security-setup-documentation.md](workflow-form-security-setup-documentation.md)

### 8. Form Email Setup Workflow

**Description**: Configures website forms to send submissions to the correct recipients.

**Primary Systems**:
- WordPress

**Dependencies**:
- Form Security Setup Workflow

**Key Steps**:
1. Identify all forms on the website
2. Configure primary recipient email addresses
3. Set up parsing emails for CRM integration
4. Configure CC/BCC recipients if needed
5. Test form submission and delivery

**Implementation Considerations**:
- Different configuration for solo agents versus teams
- May need to integrate with third-party CRMs
- Form plugin may vary by template

**Documentation**: [workflow-form-email-setup-documentation.md](workflow-form-email-setup-documentation.md)

### 9. Featured Carousel Workflow

**Description**: Creates and configures a featured property carousel on the homepage.

**Primary Systems**:
- iHomeFinder
- WordPress

**Dependencies**:
- iHomeFinder Setup Workflow

**Key Steps**:
1. Create featured market report in iHomeFinder
2. Configure display settings
3. Get market report ID
4. Add shortcode to homepage
5. Style carousel to match site design

**Implementation Considerations**:
- Requires iHomeFinder to be fully configured first
- Market report must be properly configured with search criteria
- Carousel styling needs to adapt to site theme

**Documentation**: [workflow-featured-carousel-documentation.md](workflow-featured-carousel-documentation.md)

### 10. Neighborhood Page Workflow

**Description**: Creates neighborhood-specific pages with local information and property listings.

**Primary Systems**:
- WordPress
- iHomeFinder
- ChatGPT (for content generation)

**Dependencies**:
- iHomeFinder Setup Workflow

**Key Steps**:
1. Duplicate neighborhood page template
2. Generate neighborhood content using ChatGPT
3. Create neighborhood market report in iHomeFinder
4. Configure page blocks and content areas
5. Add local favorites information

**Implementation Considerations**:
- Content generation requires access to neighborhood information
- Need to manage API limits for content generation
- Must effectively prompt AI for consistent content structure

**Documentation**: [workflow-neighborhood-page-documentation.md](workflow-neighborhood-page-documentation.md)

### 11. Contact Page Setup Workflow

**Description**: Configures the website contact page with forms, maps, and office information.

**Primary Systems**:
- WordPress

**Dependencies**:
- Form Security Setup Workflow

**Key Steps**:
1. Configure contact form fields
2. Add Google Maps embed
3. Update office location information
4. Configure contact page layout
5. Test form submission

**Implementation Considerations**:
- Contact form must be protected by reCAPTCHA
- Maps integration requires API key management
- Layout may vary by template

**Documentation**: [workflow-contact-page-setup-documentation.md](workflow-contact-page-setup-documentation.md)

### 12. Agent Footer Update Workflow

**Description**: Updates the website footer with agent-specific information and branding.

**Primary Systems**:
- WordPress

**Dependencies**:
- Agent Contact Information Workflow

**Key Steps**:
1. Identify footer widget areas
2. Update agent information in footer
3. Configure footer menu links
4. Add legal notices if required

**Implementation Considerations**:
- Footer structure varies significantly by template
- May need to upload logos or custom images
- Social media icons may need special handling

**Documentation**: [workflow-update-agent-footer-documentation.md](workflow-update-agent-footer-documentation.md)

## Implementation Strategy

Based on the workflows identified and their dependencies, the following implementation strategy is recommended:

### Phase 1: Foundation
1. Website Creation Workflow
2. Agent Contact Information Workflow 
3. Initial SEO Setup Workflow
4. Form Security Setup Workflow

### Phase 2: Data Integration
5. iHomeFinder Setup Workflow
6. Menu Customization Workflow
7. Form Email Setup Workflow
8. Legal Compliance Setup Workflow

### Phase 3: Enhanced Features
9. Featured Carousel Workflow
10. Contact Page Setup Workflow
11. Agent Footer Update Workflow
12. Neighborhood Page Workflow

### Implementation Architecture

```mermaid
graph TB
    subgraph "Automation Architecture"
        SystemController["System Controller"]
        BrowserAutomation["Browser Automation"]
        CV["Computer Vision Fallback"]
        ErrorRecovery["Error Recovery System"]
        KnowledgeGraph["Knowledge Graph"]
        Dashboard["Dashboard"]
    end
    
    SystemController <--> BrowserAutomation
    SystemController <--> KnowledgeGraph
    BrowserAutomation <--> CV
    ErrorRecovery --> BrowserAutomation
    ErrorRecovery --> CV
    Dashboard --> SystemController
    
    subgraph "External Systems"
        WordPress["WordPress Admin"]
        iHomeFinder["iHomeFinder Portal"]
        GoogleReCAPTCHA["Google Admin Console"]
        AIContent["Content Generation APIs"]
    end
    
    BrowserAutomation --> WordPress
    BrowserAutomation --> iHomeFinder
    BrowserAutomation --> GoogleReCAPTCHA
    SystemController --> AIContent
```

## Challenges and Mitigation Strategies

| Challenge | Mitigation Strategy |
|-----------|---------------------|
| Template variations | Implement template detection and adapter pattern |
| Hidden UI elements | Use computer vision as fallback for DOM selectors |
| Authentication failures | Implement credential management with auto-retry |
| External system changes | Regular monitoring and version-aware implementation |
| Content generation quality | Implement review cycle and feedback loop for AI content |
| Multi-system integration | Transaction management with rollback capability |
| Performance variability | Adaptive timeouts based on system response patterns |

## Conclusion

The Blok Website Design and Fulfillment Pipeline consists of 12 distinct but interconnected workflows that together create a comprehensive website creation and configuration process. By implementing these workflows in the suggested phased approach, with appropriate consideration for the dependencies and challenges, a robust automation system can be developed to streamline the website creation process.

The detailed documentation for each workflow provides the necessary information for implementation, while this catalog serves as a high-level guide to understand how all the pieces fit together. The knowledge graph visualizations in the accompanying document provide additional perspectives on these relationships and dependencies.

For detailed implementation reference, see [knowledge-graph-visualization.md](knowledge-graph-visualization.md).