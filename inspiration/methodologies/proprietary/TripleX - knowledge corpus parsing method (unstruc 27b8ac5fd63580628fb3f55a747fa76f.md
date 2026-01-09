# TripleX - knowledge corpus parsing method (unstructured —> causal/temporal/relational/cross-ref graph)

```mermaid
%%{init: {
    'theme': 'base',
    'themeVariables': {
        'primaryColor': '#2b3a4d',
        'primaryBorderColor': '#1d2633',
        'primaryTextColor': '#e9e9e9',
        'secondaryColor': '#4d5c70',
        'secondaryBorderColor': '#334051',
        'tertiaryColor': '#6b7a90',
        'nodeBorder': '#5a687a',
        'mainBkg': '#222831',
        'lineColor': '#86a8e7',
        'clusterBkg': '#2c394b',
        'clusterBorder': '#5e7392',
        'edgeLabelBackground': '#222831'
    }
}}%%

graph TD
    subgraph AutoSchemaKG Layer 1: Triple Extraction [Knowledge Graph Construction]
        direction LR

        A[/'1978 Political Corpus Input'/] --> B

        subgraph Extraction Processes [Core Stage: LLM-Driven Parsing]
            B{Pipeline Initiation} -. Uses .-> F(Large Language Models)
            B --> C1(Entity-Entity PEE Extraction)
            B --> C2(Entity-Event PEV Extraction)
            B --> C3(Event-Event PVV Extraction)
        end

        subgraph Synthesis Goals Achieved [KB Quality Metrics]
            D1((Granular Detail Retention))
            D2((Hierarchical Relationships Preserved))
            D3((Cross-referencing Maintenance))
            D4((Temporal Sequencing Preservation))
            D5((Causal Connections Maintained))
        end

        C1 -.-|PEE Goal| D1
        C1 -.-|PEE Goal| D2
        C2 -.-|PEV Goal| D3
        C3 -.-|PVV Goal| D4
        C3 -.-|PVV Goal| D5

        C1 & C2 & C3 --> E[Structured KG Triples Output]
    end

    style A fill:#4d5c70,stroke:#334051,stroke-width:2px,color:#e9e9e9
    style B fill:#334051,stroke:#86a8e7,stroke-width:3px,color:#e9e9e9
    style C1 fill:#6b7a90,stroke:#5a687a,color:#222831
    style C2 fill:#6b7a90,stroke:#5a687a,color:#222831
    style C3 fill:#6b7a90,stroke:#5a687a,color:#222831
    style D1 fill:#2b3a4d,stroke:#86a8e7,stroke-width:3px,color:#e9e9e9
    style D2 fill:#2b3a4d,stroke:#86a8e7,stroke-width:3px,color:#e9e9e9
    style D3 fill:#2b3a4d,stroke:#86a8e7,stroke-width:3px,color:#e9e9e9
    style D4 fill:#2b3a4d,stroke:#86a8e7,stroke-width:3px,color:#e9e9e9
    style D5 fill:#2b3a4d,stroke:#86a8e7,stroke-width:3px,color:#e9e9e9
    style E fill:#86a8e7,stroke:#2b3a4d,stroke-width:3px,color:#222831
    style F fill:#4d5c70,stroke:#86a8e7,color:#e9e9e9

```