# Blok Website Design and Fulfillment Pipeline Knowledge Graph Visualization

This document provides visual representations of the workflow knowledge graph using various diagram types to highlight different aspects of the system.

## 1. High-Level Workflow Overview Flowchart

This flowchart shows the main workflows and their relationships with external systems.

```mermaid
flowchart TD
    %% Main Workflows
    WF_WEBSITE[Website Creation Workflow] --> WF_MENU[Menu Customization Workflow]
    WF_WEBSITE --> WF_IHOME[iHomeFinder Setup Workflow]
    WF_WEBSITE --> WF_AGENT[Agent Contact Info Workflow]
    WF_WEBSITE --> WF_SEO[Initial SEO Setup Workflow]
    WF_WEBSITE --> WF_FORM_EMAIL[Form Email Setup Workflow]
    WF_WEBSITE --> WF_FORM_SECURITY[Form Security Setup Workflow]
    WF_WEBSITE --> WF_LEGAL[Legal Compliance Setup Workflow]
    WF_WEBSITE --> WF_FEATURED[Featured Carousel Workflow]
    WF_WEBSITE --> WF_NEIGHBORHOOD[Neighborhood Page Workflow]
    WF_WEBSITE --> WF_CONTACT[Contact Page Setup Workflow]
    WF_WEBSITE --> WF_AGENT_FOOTER[Agent Footer Update Workflow]
    
    %% External Systems
    SYS_WP[WordPress CMS] <--> WF_WEBSITE
    SYS_WP <--> WF_MENU
    SYS_WP <--> WF_AGENT
    SYS_WP <--> WF_FEATURED
    SYS_WP <--> WF_NEIGHBORHOOD
    SYS_WP <--> WF_CONTACT
    SYS_WP <--> WF_AGENT_FOOTER
    SYS_WP <--> WF_FORM_EMAIL
    
    SYS_IHOME[iHomeFinder] <--> WF_IHOME
    SYS_IHOME <--> WF_FEATURED
    SYS_IHOME <--> WF_NEIGHBORHOOD
    
    SYS_GOOGLE[Google reCAPTCHA] <--> WF_FORM_SECURITY
    
    %% Domain Objects
    OBJ_TEMPLATE[Website Template] --> WF_WEBSITE
    WF_WEBSITE --> OBJ_CLIENT_SITE[Client Website]
    
    %% Style
    classDef workflow fill:#f9f,stroke:#333,stroke-width:2px
    classDef system fill:#bbf,stroke:#333,stroke-width:2px
    classDef object fill:#bfb,stroke:#333,stroke-width:2px
    
    class WF_WEBSITE,WF_MENU,WF_IHOME,WF_AGENT,WF_SEO,WF_FORM_EMAIL,WF_FORM_SECURITY,WF_LEGAL,WF_FEATURED,WF_NEIGHBORHOOD,WF_CONTACT,WF_AGENT_FOOTER workflow
    class SYS_WP,SYS_IHOME,SYS_GOOGLE system
    class OBJ_TEMPLATE,OBJ_CLIENT_SITE object
```

## 2. iHomeFinder Setup Workflow Sequence Diagram

This sequence diagram illustrates the complete iHomeFinder setup process.

```mermaid
sequenceDiagram
    participant Admin as Website Admin
    participant WP as WordPress
    participant OE as Optima Express
    participant IHF as iHomeFinder
    participant PP as Partner Portal
    
    Note over Admin,PP: Account Activation Phase
    Admin->>PP: Access partner portal
    Admin->>PP: Search for client
    Admin->>PP: Verify board approval (green checkmark)
    Admin->>PP: Click "Activate iHomeFinder Account"
    PP-->>Admin: Account activated
    
    Note over Admin,OE: Disconnect Demo Data Phase
    Admin->>WP: Navigate to Optima Express Register
    Admin->>OE: Click "Unregister" button
    OE-->>WP: Demo data disconnected
    
    Note over Admin,IHF: Registration Key Phase
    Admin->>IHF: Access Account Setup
    Admin->>IHF: Navigate to Client Options
    IHF-->>Admin: Display registration key
    Admin->>WP: Navigate to Optima Express Register
    Admin->>OE: Select "I already have a registration key"
    Admin->>OE: Paste registration key
    Admin->>OE: Save changes
    OE-->>Admin: Registration complete
    
    Note over Admin,IHF: Control Panel Configuration Phase
    Admin->>IHF: Access Control Panel
    Admin->>IHF: Configure Address Details
    Admin->>IHF: Set up Client Profile
    Admin->>IHF: Configure Website Settings
    Admin->>IHF: Set up Alert & Email Settings
    Admin->>IHF: Configure Location Customizations
    Admin->>IHF: Update Listing Settings
    Admin->>IHF: Configure Property Details
    Admin->>IHF: Update Mortgage Calculator
    IHF-->>Admin: All settings saved
    
    Note over Admin,IHF: Client ID Configuration Phase
    Admin->>IHF: Locate Client ID (CID)
    IHF-->>Admin: Display CID number
    
    Note over Admin,WP: Auto-Login Configuration Phase
    Admin->>OE: Click menu item to reveal IVX control panel
    Admin->>OE: Access IVX control panel
    OE-->>Admin: Display auto-login link
    Admin->>WP: Navigate to GENTA options IDX settings
    Admin->>WP: Update auto-login link setting
    Admin->>WP: Save changes
    
    Note over Admin,IHF: Market Report Creation Phase
    Admin->>IHF: Create market report
    Admin->>IHF: Define area (search or polygon)
    Admin->>IHF: Configure reports (listings, open homes, stats)
    Admin->>IHF: Add SEO-friendly H1 headings
    Admin->>IHF: Enable "Display in Navigation"
    IHF-->>Admin: Market report created with URL/ID
    
    Note over Admin,WP: Menu Integration Phase
    Admin->>WP: Navigate to WordPress Menus
    Admin->>WP: Update "Market Reports" links in menus
    Admin->>WP: Save menu changes
    
    Note over Admin,WP: Testing Phase
    Admin->>WP: View test property listings
    Admin->>WP: Test search functionality
    Admin->>WP: Verify property details
    Admin->>WP: Check mobile responsiveness
    Admin->>WP: Test market report links
    Admin->>WP: Verify auto-login functionality
```

## 3. Website Setup Entity Relationship Diagram

This ERD shows the relationships between the main domain objects in the system.

```mermaid
erDiagram
    Client ||--o{ Website : owns
    Website ||--o{ WebsitePage : contains
    Website ||--o{ Form : includes
    Website ||--|| WebsiteDomain : has
    
    Template ||--o{ Website : duplicated_to
    
    iHomeFinder ||--o{ MarketReport : contains
    iHomeFinder ||--o{ PropertyListing : manages
    iHomeFinder ||--|| RegistrationKey : provides
    iHomeFinder ||--|| ClientID : has
    iHomeFinder ||--|| AutoLoginLink : generates
    
    MarketReport }o--o{ PropertyListing : filters
    MarketReport ||--|| MarketID : identified_by
    
    WebsitePage ||--o{ ContentBlock : contains
    WebsitePage ||--o{ Shortcode : includes
    
    FeaturedCarousel ||--o{ PropertyListing : displays
    FeaturedCarousel }|--|| MarketReport : sources_data_from
    FeaturedCarousel }|--|| Shortcode : implemented_as
    
    NeighborhoodPage ||--o{ ContentBlock : contains
    NeighborhoodPage ||--|| MarketReport : linked_to
    
    OptimaExpress }|--|| RegistrationKey : requires
    OptimaExpress }|--|| Website : installed_on
    OptimaExpress ||--|| iHomeFinder : connects_to
    
    GoogleReCAPTCHA ||--|| ReCAPTCHAKey : generates
    ReCAPTCHAKey ||--o{ Form : protects
    ReCAPTCHAKey }|--|| AgentaOptions : stored_in
    
    Form ||--o{ EmailRecipient : routes_to
```

## 4. Workflow State Diagram

This state diagram shows the states a website goes through during the implementation process.

```mermaid
stateDiagram-v2
    [*] --> TemplateSelected
    
    TemplateSelected --> TemplateDuplicated: Review Client Doc & Select Template
    TemplateDuplicated --> MediaCleaned: Remove Template Assets
    MediaCleaned --> DemoDataUnregistered: Unregister iHomeFinder Demo Data
    
    DemoDataUnregistered --> iHomefinderActivated: Activate in Partner Portal
    iHomefinderActivated --> RegistrationKeyAdded: Add Registration Key
    RegistrationKeyAdded --> ControlPanelConfigured: Configure Control Panel
    ControlPanelConfigured --> AutoLoginConfigured: Configure Auto-Login
    AutoLoginConfigured --> MarketReportsCreated: Create Market Reports
    
    MediaCleaned --> AgentInfoAdded: Add Agent Information
    AgentInfoAdded --> MenuCustomized: Customize Menus
    MenuCustomized --> LegalCompliance: Add Legal Notices
    
    MediaCleaned --> FormSecurityConfigured: Configure reCAPTCHA
    FormSecurityConfigured --> FormEmailsConfigured: Set Form Recipients
    
    MarketReportsCreated --> FeaturedCarouselAdded: Add Featured Carousel
    
    LegalCompliance --> IntegrationTested
    FormEmailsConfigured --> IntegrationTested
    FeaturedCarouselAdded --> IntegrationTested
    
    IntegrationTested --> InitialSEOApplied: Apply Initial SEO
    InitialSEOApplied --> NeighborhoodPagesAdded: Add Neighborhood Pages
    NeighborhoodPagesAdded --> ContactPageSetup: Configure Contact Page
    ContactPageSetup --> WebsiteReviewed: Internal Review
    
    WebsiteReviewed --> ClientReview: Client Preview
    ClientReview --> RevisionsMade: Make Revisions
    RevisionsMade --> FinalApproval: Final Approval
    FinalApproval --> [*]
```

## 5. Workflow Component Diagram

This component diagram shows the relationships between the automation system components.

```mermaid
graph TB
    subgraph "Automation Components"
        SystemController["System Controller"]
        BrowserAutomation["Browser Automation"]
        CV["Computer Vision Fallback"]
        ErrorRecovery["Error Recovery System"]
        KnowledgeGraph["Knowledge Graph"]
        Dashboard["Dashboard"]
    end
    
    subgraph "External Systems"
        WordPress["WordPress"]
        iHomeFinder["iHomeFinder"]
        GoogleReCAPTCHA["Google reCAPTCHA"]
    end
    
    subgraph "Workflows"
        WF_Creation["Website Creation"]
        WF_iHomeFinder["iHomeFinder Setup"]
        WF_Forms["Form Setup"]
        WF_Content["Content Creation"]
    end
    
    SystemController ==> WF_Creation
    SystemController ==> WF_iHomeFinder
    SystemController ==> WF_Forms
    SystemController ==> WF_Content
    
    BrowserAutomation ==> WordPress
    BrowserAutomation ==> iHomeFinder
    BrowserAutomation ==> GoogleReCAPTCHA
    
    KnowledgeGraph ==> SystemController
    CV --> BrowserAutomation
    ErrorRecovery --> BrowserAutomation
    ErrorRecovery --> CV
    
    Dashboard --> SystemController
    Dashboard --> ErrorRecovery
    
    WF_Creation --> WordPress
    WF_iHomeFinder --> iHomeFinder
    WF_Forms --> GoogleReCAPTCHA
    WF_Content --> WordPress
```

## 6. Workflow Steps and Dependencies

This diagram shows the detailed steps for a key workflow (iHomeFinder Setup) with dependencies.

```mermaid
graph TD
    extWebsite("Website Creation")
    step1("Unregister Demo Data")
    step2("Activate Client Account")
    step3("Add Registration Key")
    step4("Configure Control Panel")
    step5("Locate Client ID")
    step6("Configure Auto-Login")
    step7("Create Market Reports")
    step8("Configure MLS Connections")
    step9("Update Navigation Menus")
    step10("Configure WordPress Integration")
    step11("Test Integration")
    complete("Workflow Complete")
    error1("Escalate to Manager")
    error2("Verify Key Format")
    retry("Click Different Menu Item")
    error3("Check CID")
    
    extWebsite --> step1
    step1 --> step2
    step2 --> step3
    step3 --> step4
    step4 --> step5
    step4 --> step6
    step4 --> step7
    step4 --> step8
    step5 --> step10
    step6 --> step11
    step7 --> step9
    step8 --> step11
    step9 --> step11
    step10 --> step11
    step11 --> complete
    
    step2 -- "Board approval missing" --> error1
    step3 -- "Registration fails" --> error2
    step6 -- "Hidden menu not visible" --> retry
    step11 -- "Listings not appearing" --> error3
    
    style step1 fill:#f9f,stroke:#333,stroke-width:1px
    style step2 fill:#f9f,stroke:#333,stroke-width:1px
    style step3 fill:#f9f,stroke:#333,stroke-width:1px
    style step4 fill:#f9f,stroke:#333,stroke-width:1px
    style step5 fill:#f9f,stroke:#333,stroke-width:1px
    style step6 fill:#f9f,stroke:#333,stroke-width:1px
    style step7 fill:#f9f,stroke:#333,stroke-width:1px
    style step8 fill:#f9f,stroke:#333,stroke-width:1px
    style step9 fill:#f9f,stroke:#333,stroke-width:1px
    style step10 fill:#f9f,stroke:#333,stroke-width:1px
    style step11 fill:#f9f,stroke:#333,stroke-width:1px
    style extWebsite fill:#bbf,stroke:#333,stroke-width:1px
    style error1 fill:#fbb,stroke:#333,stroke-width:1px
    style error2 fill:#fbb,stroke:#333,stroke-width:1px
    style error3 fill:#fbb,stroke:#333,stroke-width:1px
    style retry fill:#fbb,stroke:#333,stroke-width:1px
    style complete fill:#bfb,stroke:#333,stroke-width:1px
```

## 7. Cross-Workflow Dependencies

This diagram shows how workflows depend on each other.

```mermaid
flowchart TD
    %% Core Workflows
    WF_WC[Website Creation] --> WF_IHFS[iHomeFinder Setup]
    WF_WC --> WF_MC[Menu Customization]
    WF_WC --> WF_ACI[Agent Contact Info]
    WF_WC --> WF_LCS[Legal Compliance Setup]
    
    %% Secondary Workflows
    WF_IHFS --> WF_FC[Featured Carousel]
    WF_IHFS --> WF_NP[Neighborhood Page]
    
    WF_WC --> WF_FSS[Form Security Setup]
    WF_FSS --> WF_FES[Form Email Setup]
    WF_FSS --> WF_CPS[Contact Page Setup]
    
    WF_WC --> WF_ISO[Initial SEO Setup]
    WF_ISO --> WF_NP
    
    WF_ACI --> WF_AF[Agent Footer Update]
    
    %% Style
    classDef core fill:#f9f,stroke:#333,stroke-width:2px
    classDef secondary fill:#bbf,stroke:#333,stroke-width:1px
    
    class WF_WC,WF_IHFS,WF_MC,WF_ACI,WF_LCS core
    class WF_FC,WF_NP,WF_FSS,WF_FES,WF_CPS,WF_ISO,WF_AF secondary
```

Each diagram provides a different perspective on the workflow system, from high-level relationships to detailed steps and component interactions. These visualizations help understand the complex relationships and dependencies in the Blok Website Design and Fulfillment Pipeline.
