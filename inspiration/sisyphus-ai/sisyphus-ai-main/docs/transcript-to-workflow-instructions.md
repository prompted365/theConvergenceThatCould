# Instructions for Transcript Analysis and Workflow Creation

## Overview

These instructions guide the process of analyzing Loom video transcripts and transforming them into formal workflow definitions for the Blok Website Design and Fulfillment Pipeline Automation System. Your task is to read each transcript, identify distinct workflows, model them as entities and relationships in the knowledge graph, and document them in both natural language and MCP representation.

## 1. Transcript Analysis Process

### 1.1 Initial Reading
- Read each transcript file (named `transcript_*.md`) completely before analyzing
- Identify the main goal or purpose of the workflow being described
- Note key actors, systems, and tools involved (e.g., iHomeFinder, WordPress, ChatGPT)
- Identify sections where distinct tasks or processes are being described

### 1.2 Workflow Identification
- Determine if the transcript describes:
  - A complete end-to-end workflow (e.g., creating a featured carousel)
  - A component of a larger workflow (e.g., logging into iHomeFinder)
  - Multiple related workflows
- Assign a descriptive ID to each workflow using the naming convention: `workflow_[purpose]_[version]`
  - Example: `workflow_featured_carousel_v1`
  - Example: `workflow_neighborhood_page_v1`

### 1.3 Step Extraction
- Break down each workflow into discrete steps
- For each step, record:
  - Step name (brief action description)
  - Step description (detailed explanation)
  - Systems involved
  - Inputs required
  - Expected outputs
  - Error scenarios (if mentioned)
- Maintain the sequence of steps as presented in the transcript

## 2. Knowledge Graph Modeling

### 2.1 Entity Creation Guidelines

#### Workflow Entity
- **entityType**: "Workflow"
- **name**: Use the workflow ID from step 1.2
- **observations**: Include:
  - Purpose of the workflow
  - Systems it interacts with
  - Key features or characteristics

#### Step Entity
- **entityType**: "WorkflowStep"
- **name**: `[workflow_id]_step_[step_number]_[short_name]`
  - Example: `workflow_featured_carousel_v1_step_01_login`
- **observations**: Include:
  - Step description
  - Systems involved
  - Key actions performed

#### Action Entity
- **entityType**: "Action"
- **name**: `action_[verb]_[object]`
  - Example: `action_click_login_button`
- **observations**: Include:
  - Detailed action description
  - Selectors or identifiers (if available)
  - Expected result

#### External System Entity
- **entityType**: "ExternalSystem"
- **name**: System name (e.g., "WordPress", "iHomeFinder")
- **observations**: Include:
  - System purpose
  - Access methods
  - Key features relevant to workflows

#### Domain Object Entity
- **entityType**: "DomainObject"
- **name**: Object name (e.g., "PropertyListing", "NeighborhoodPage")
- **observations**: Include:
  - Object description
  - Key attributes
  - How it's used in workflows

### 2.2 Relationship Creation Guidelines

Create relationships between entities using these relation types:

#### Workflow Structure
- `CONTAINS`: Workflow to Step (A workflow contains steps)
- `NEXT`: Step to Step (Sequence relationships)
- `FIRST_STEP`: Workflow to Step (Identifies the first step)
- `LAST_STEP`: Workflow to Step (Identifies the last step)

#### Action Relationships
- `PERFORMS`: Step to Action (A step performs actions)
- `ACTS_ON`: Action to DomainObject (An action operates on an object)

#### System Interactions
- `INTERACTS_WITH`: Workflow to ExternalSystem (A workflow interacts with systems)
- `ACCESSES`: Step to ExternalSystem (A step accesses a system)

#### Domain Object Relationships
- `CREATES`: Step to DomainObject (A step creates an object)
- `MODIFIES`: Step to DomainObject (A step modifies an object)
- `DEPENDS_ON`: Step to DomainObject (A step requires an object)

### 2.3 MCP Entity Creation Example

```
<use_mcp_tool>
<server_name>MCP_DOCKER</server_name>
<tool_name>create_entities</tool_name>
<arguments>
{
  "entities": [
    {
      "name": "workflow_featured_carousel_v1",
      "entityType": "Workflow",
      "observations": [
        "Creates a featured property carousel for a client website",
        "Integrates with iHomeFinder and WordPress",
        "Displays filtered property listings on the homepage"
      ]
    },
    {
      "name": "workflow_featured_carousel_v1_step_01_login",
      "entityType": "WorkflowStep",
      "observations": [
        "First step in the featured carousel workflow",
        "Logs into the iHomeFinder system",
        "Requires username and password credentials"
      ]
    }
  ]
}
</arguments>
</use_mcp_tool>
```

### 2.4 MCP Relationship Creation Example

```
<use_mcp_tool>
<server_name>MCP_DOCKER</server_name>
<tool_name>create_relations</tool_name>
<arguments>
{
  "relations": [
    {
      "from": "workflow_featured_carousel_v1",
      "to": "workflow_featured_carousel_v1_step_01_login",
      "relationType": "CONTAINS"
    },
    {
      "from": "workflow_featured_carousel_v1",
      "to": "workflow_featured_carousel_v1_step_01_login",
      "relationType": "FIRST_STEP"
    },
    {
      "from": "workflow_featured_carousel_v1_step_01_login",
      "to": "iHomeFinder",
      "relationType": "ACCESSES"
    }
  ]
}
</arguments>
</use_mcp_tool>
```

## 3. Natural Language Documentation Guidelines

For each workflow, create a natural language document following this structure:

### 3.1 Document Structure

```markdown
# [Workflow Name]

## Description
[Detailed description of the workflow's purpose and outcome]

## Prerequisites
- [List of prerequisites, credentials, or conditions]

## Systems Involved
- [List of external systems with brief descriptions]

## Workflow Steps

### Step 1: [Step Name]
**Description**: [Detailed description]
**Systems**: [Systems involved]
**Actions**:
- [List of actions with descriptions]
**Inputs**: [Required inputs]
**Outputs**: [Expected outputs]
**Error Scenarios**: [Potential errors and recovery strategies]

### Step 2: [Step Name]
...

## Domain Objects
[List and describe key domain objects used in the workflow]

## Error Handling
[General error handling strategies]

## Notes
[Any additional information, tips, or caveats]
```

### 3.2 Document Naming Convention

Name documentation files using the pattern:
`workflow-[purpose]-documentation.md`

Example: `workflow-featured-carousel-documentation.md`

## 4. Processing Protocol

Follow these steps for each transcript:

1. Create a transcript analysis file in `roo-notes/docs/transcript-analysis-[transcript_id].md` (use the transcript's UUID)
2. Document your initial analysis following the structure in section 1
3. Create workflow, step, action, and other entities using MCP tools
4. Create relationships between entities using MCP tools
5. Create natural language documentation for each workflow
6. Create a summary file linking all workflows and their documentation

## 5. Example Workflow Analysis Template

```markdown
# Transcript Analysis: [Transcript ID]

## Transcript Summary
[Brief summary of the transcript content]

## Identified Workflows
1. [Workflow ID and name]
2. [Workflow ID and name]

## Workflow 1: [Workflow ID]
**Purpose**: [Workflow purpose]
**Systems**: [Systems involved]

### Steps:
1. [Step 1 name and description]
2. [Step 2 name and description]
...

### Domain Objects:
- [Object 1 name and description]
- [Object 2 name and description]
...

## Workflow 2: [Workflow ID]
...

## MCP Implementation
[Notes on how this is implemented in MCP entities and relationships]

## Documentation Links
- [Link to natural language documentation]
```

## 6. Knowledge Graph Integration

Once you've completed analyzing all transcripts:

1. Create a comprehensive graph visualization showing all workflows and their relationships
2. Create a workflow catalog listing all workflows with descriptions and links to documentation
3. Document cross-workflow dependencies and relationships
4. Identify common components, actions, or steps across workflows for potential reuse

## 7. Special Considerations

- **Partial Information**: If a transcript contains incomplete workflow information, document what's available and note the gaps
- **Contradictions**: If transcripts contain contradictory information, note the conflicts and choose the more detailed/recent version
- **Overlapping Workflows**: If multiple transcripts describe the same workflow, combine the information for a complete view
- **Error Handling**: Pay special attention to mentions of errors, recovery steps, or fallback approaches
- **Automation Challenges**: Note any UI elements, interactions, or processes that might be challenging to automate

## 8. Deliverables Checklist

- [ ] Transcript analysis document for each transcript
- [ ] MCP entities for all workflows, steps, actions, systems, and domain objects
- [ ] MCP relationships connecting all entities
- [ ] Natural language documentation for each workflow
- [ ] Workflow catalog with all workflows listed
- [ ] Knowledge graph visualization of the complete workflow ecosystem
- [ ] Implementation recommendations document

By following these instructions, you will create a comprehensive representation of the Blok Website Design and Fulfillment Pipeline workflows in both natural language and as a formal knowledge graph, enabling effective implementation and execution of these workflows in the automation system.