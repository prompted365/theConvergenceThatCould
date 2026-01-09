# Knowledge Graph Schema

## Overview

This document defines the schema for the knowledge graph that powers the Blok Website Design and Fulfillment Pipeline automation system. The knowledge graph represents all entities, their properties, and the relationships between them.

## Entity Types

### 1. Systems & Platforms

| Entity Type | Description | Properties |
|-------------|-------------|------------|
| `System` | External software system | `name`, `url`, `api_available` |
| `Platform` | Platform for website deployment | `name`, `version`, `provider` |
| `Software` | Software tool or plugin | `name`, `version`, `vendor` |
| `Service` | Web service or API | `name`, `endpoint`, `auth_type` |

### 2. Website Components

| Entity Type | Description | Properties |
|-------------|-------------|------------|
| `WebPage` | Page on a website | `title`, `slug`, `template`, `status` |
| `UIComponent` | Visual component on a page | `name`, `type`, `selector`, `required` |
| `ContentBlock` | Content section in a page | `name`, `location`, `content_type` |
| `ShortCode` | Integration code snippet | `name`, `code`, `parameters` |

### 3. Data Objects

| Entity Type | Description | Properties |
|-------------|-------------|------------|
| `DataCollection` | Collection of data items | `name`, `source`, `count`, `last_updated` |
| `DataObject` | Individual data item | `name`, `type`, `attributes` |
| `Configuration` | System configuration | `name`, `section`, `parameters` |
| `Template` | Reusable template | `name`, `type`, `content` |

### 4. Access & Authentication

| Entity Type | Description | Properties |
|-------------|-------------|------------|
| `Credential` | Authentication credential | `name`, `type`, `expiration` |
| `Account` | User account | `username`, `email`, `role`, `status` |
| `Permission` | Access permission | `name`, `scope`, `level` |
| `Identifier` | Unique identifier | `name`, `value`, `system` |

### 5. Workflows & Tasks

| Entity Type | Description | Properties |
|-------------|-------------|------------|
| `Workflow` | Series of connected tasks | `name`, `description`, `steps`, `estimated_time` |
| `Task` | Individual automation task | `name`, `description`, `prerequisites`, `inputs`, `outputs` |
| `Tool` | Tool used in tasks | `name`, `purpose`, `capabilities` |
| `Procedure` | Defined sequence of steps | `name`, `steps`, `expected_outcome` |

## Relationship Types

### System & Content Relationships

| Relationship | Source | Target | Properties |
|--------------|--------|--------|------------|
| `manages` | System | DataCollection | `access_level`, `capabilities` |
| `contains` | WebPage | ContentBlock | `position`, `visibility` |
| `provides` | System | DataObject | `update_frequency`, `reliability` |
| `displays` | UIComponent | DataObject | `format`, `filter_criteria` |
| `configures` | Account | System | `permissions`, `last_configured` |

### Integration Relationships

| Relationship | Source | Target | Properties |
|--------------|--------|--------|------------|
| `authenticates` | Credential | System | `method`, `scope` |
| `connects to` | Software | System | `protocol`, `data_flow` |
| `identifies` | Identifier | DataCollection | `context`, `purpose` |
| `integrates with` | Software | System | `integration_type`, `data_shared` |
| `references` | ShortCode | Identifier | `context`, `dependency` |

### Content & UI Relationships

| Relationship | Source | Target | Properties |
|--------------|--------|--------|------------|
| `generates content for` | Tool | ContentBlock | `content_type`, `parameters` |
| `includes` | ContentBlock | UIComponent | `arrangement`, `styling` |
| `displayed in` | DataObject | UIComponent | `format`, `sorting` |
| `populates` | Tool | UIComponent | `method`, `frequency` |
| `structures` | Template | WebPage | `sections`, `layout` |

### Workflow Relationships

| Relationship | Source | Target | Properties |
|--------------|--------|--------|------------|
| `requires` | Task | DataObject | `requirement_type`, `optionality` |
| `executes` | Workflow | Task | `sequence`, `conditions` |
| `produces` | Task | DataObject | `quality`, `format` |
| `uses` | Task | Tool | `usage_pattern`, `frequency` |
| `follows` | Task | Procedure | `adherence_level`, `variations` |

## Graph Constraints

1. Every `WebPage` must have at least one `ContentBlock`
2. Every `System` must have at least one `Credential` that authenticates it
3. Every `Task` must be part of at least one `Workflow`
4. Every `ShortCode` must reference at least one `Identifier`
5. Every `DataCollection` must be managed by exactly one `System`

## Indexing Strategy

The following entity properties should be indexed for efficient querying:

1. All `name` properties across entity types
2. `slug` property of `WebPage` entities
3. `username` and `email` properties of `Account` entities
4. `value` property of `Identifier` entities
5. `source` property of `DataCollection` entities

## Query Examples

### Finding All Tasks Required for a Neighborhood Page

```cypher
MATCH (w:Workflow {name: "Create Neighborhood Page"})
-[:executes]->(t:Task)
RETURN t.name, t.description, t.prerequisites
ORDER BY t.sequence
```

### Getting All Components on a Specific Page Template

```cypher
MATCH (wp:WebPage {template: "Neighborhood Page"})
-[:contains]->(cb:ContentBlock)
-[:includes]->(ui:UIComponent)
RETURN cb.name, ui.name, ui.type
ORDER BY cb.position
```

### Finding Systems Connected by a Workflow

```cypher
MATCH (w:Workflow {name: "Featured Carousel Creation"})
-[:executes]->(t:Task)
-[:uses]->(tool:Tool)
-[:connects to]->(s:System)
RETURN DISTINCT s.name, COUNT(t) as task_count
```

## Implementation Guidelines

1. **Storage**: Use Neo4j as the primary graph database
2. **Access Layer**: Create a Python API for graph operations
3. **Visualization**: Implement a D3.js-based visualization tool
4. **Updates**: Maintain transaction logs for all graph modifications
5. **Backups**: Schedule daily snapshots of the entire graph

## Usage in Automation

The knowledge graph will be used by the automation system to:

1. **Plan Execution**: Determine dependencies and prerequisites for tasks
2. **Gather Context**: Retrieve relevant information before executing actions
3. **Store Results**: Save outputs and generated artifacts
4. **Learn Patterns**: Update relationships based on execution patterns
5. **Troubleshoot Issues**: Trace relationships to identify failure points

## Extending the Schema

The schema can be extended by:

1. Adding new entity types as new systems are integrated
2. Adding new properties to existing entities as more data becomes available
3. Creating new relationship types to represent newly discovered connections
4. Adding constraints to ensure data integrity as requirements evolve