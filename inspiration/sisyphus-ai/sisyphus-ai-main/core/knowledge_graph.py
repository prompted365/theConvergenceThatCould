"""
Blok Website Design and Fulfillment Pipeline - Knowledge Graph

This module implements the knowledge graph component that serves as the central
knowledge repository for the automation system. It stores entities, relationships,
and properties representing the website design and fulfillment domain.
"""

import os
import sys
import json
import logging
from typing import Dict, Any, List, Optional, Union, Tuple
from datetime import datetime
import uuid

# Add the parent directory to the path to allow proper imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import configuration
try:
    import config
except ImportError:
    try:
        import config_template as config
        print("WARNING: config.py not found, using config_template.py instead")
    except ImportError:
        print("ERROR: Neither config.py nor config_template.py found.")
        config = type('ConfigStub', (), {
            'SYSTEM': {'log_level': 'INFO'},
            'KNOWLEDGE_GRAPH': {'use_mock': True}
        })

# Try to import Neo4j
try:
    from neo4j import GraphDatabase
    NEO4J_AVAILABLE = True
except ImportError:
    NEO4J_AVAILABLE = False
    print("WARNING: neo4j package not found. Using mock graph database instead.")
    print("To enable Neo4j support, install the package with: pip install neo4j")

# Configure logging
logging.basicConfig(
    level=getattr(logging, config.SYSTEM.get("log_level", "INFO")),
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[
        logging.FileHandler("knowledge_graph.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("knowledge_graph")


class MockGraphDatabase:
    """Mock implementation of Neo4j for demonstration purposes."""
    
    def __init__(self):
        """Initialize the mock graph database."""
        self.entities = {}
        self.relationships = {}
        self.queries = []
        
    def add_entity(self, entity_id: str, entity_type: str, properties: Dict[str, Any]) -> str:
        """Add an entity to the graph."""
        self.entities[entity_id] = {
            "type": entity_type,
            "properties": properties,
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat()
        }
        return entity_id
        
    def add_relationship(self, from_id: str, to_id: str, rel_type: str, properties: Dict[str, Any]) -> str:
        """Add a relationship to the graph."""
        rel_id = str(uuid.uuid4())
        self.relationships[rel_id] = {
            "from_id": from_id,
            "to_id": to_id,
            "type": rel_type,
            "properties": properties,
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat()
        }
        return rel_id
        
    def get_entity(self, entity_id: str) -> Dict[str, Any]:
        """Get an entity by ID."""
        return self.entities.get(entity_id)
        
    def get_entities_by_type(self, entity_type: str) -> List[Dict[str, Any]]:
        """Get entities by type."""
        return [
            {"id": entity_id, **entity_data}
            for entity_id, entity_data in self.entities.items()
            if entity_data["type"] == entity_type
        ]
        
    def get_relationships(self, from_id: str = None, to_id: str = None, rel_type: str = None) -> List[Dict[str, Any]]:
        """Get relationships filtered by parameters."""
        results = []
        
        for rel_id, rel_data in self.relationships.items():
            if from_id and rel_data["from_id"] != from_id:
                continue
            if to_id and rel_data["to_id"] != to_id:
                continue
            if rel_type and rel_data["type"] != rel_type:
                continue
                
            results.append({"id": rel_id, **rel_data})
            
        return results
        
    def execute_query(self, query: str, parameters: Dict[str, Any] = None) -> List[Dict[str, Any]]:
        """Execute a Cypher query (mock implementation)."""
        # Record the query for debugging
        self.queries.append({
            "query": query,
            "parameters": parameters,
            "timestamp": datetime.now().isoformat()
        })
        
        # Mock execution - only handles a few specific query patterns
        if "MATCH (n:" in query and "RETURN n" in query:
            # Simple entity type query
            entity_type = query.split("MATCH (n:")[1].split(")")[0]
            return self.get_entities_by_type(entity_type)
        elif "MATCH (a)-[r:" in query and "]->(b)" in query:
            # Simple relationship query
            rel_type = query.split("MATCH (a)-[r:")[1].split("]->(b)")[0]
            return self.get_relationships(rel_type=rel_type)
        else:
            # Default empty response
            return []


class KnowledgeGraph:
    """Knowledge graph component for the automation system."""
    
    def __init__(self, uri: str = None, user: str = None, password: str = None, use_mock: bool = None):
        """Initialize the knowledge graph."""
        # Get configuration from parameter or config
        self.uri = uri or config.KNOWLEDGE_GRAPH.get("uri", "bolt://localhost:7687")
        self.user = user or config.KNOWLEDGE_GRAPH.get("user", "neo4j")
        self.password = password or config.KNOWLEDGE_GRAPH.get("password", "password")
        
        # Determine whether to use mock database
        if use_mock is None:
            use_mock = not NEO4J_AVAILABLE or config.KNOWLEDGE_GRAPH.get("use_mock", True)
            
        self.use_mock = use_mock
        self.driver = None
        self.mock_db = None
        
        self._initialize()
        
    def _initialize(self) -> None:
        """Initialize the database connection."""
        try:
            if self.use_mock:
                logger.info("Using mock graph database")
                self.mock_db = MockGraphDatabase()
            else:
                logger.info(f"Connecting to Neo4j database at {self.uri}")
                self.driver = GraphDatabase.driver(self.uri, auth=(self.user, self.password))
                
                # Verify connection
                with self.driver.session() as session:
                    result = session.run("RETURN 1")
                    if result.single()[0] != 1:
                        raise Exception("Failed to connect to Neo4j database")
                        
                logger.info("Connected to Neo4j database")
        except Exception as e:
            logger.error(f"Error initializing knowledge graph: {e}")
            if not self.use_mock:
                logger.warning("Falling back to mock database")
                self.use_mock = True
                self.mock_db = MockGraphDatabase()
                
    def close(self) -> None:
        """Close the database connection."""
        if not self.use_mock and self.driver:
            self.driver.close()
            logger.info("Closed Neo4j database connection")
            
    def add_entity(self, entity_type: str, properties: Dict[str, Any], entity_id: str = None) -> str:
        """Add an entity to the knowledge graph."""
        entity_id = entity_id or str(uuid.uuid4())
        
        try:
            if self.use_mock:
                return self.mock_db.add_entity(entity_id, entity_type, properties)
            else:
                # Prepare Cypher query
                props_str = ", ".join([f"n.{k} = ${k}" for k in properties.keys()])
                query = f"""
                MERGE (n:{entity_type} {{id: $id}})
                ON CREATE SET {props_str}, n.created_at = datetime()
                ON MATCH SET {props_str}, n.updated_at = datetime()
                RETURN n.id
                """
                
                # Prepare parameters
                parameters = {**properties, "id": entity_id}
                
                # Execute query
                with self.driver.session() as session:
                    result = session.run(query, parameters)
                    return result.single()[0]
        except Exception as e:
            logger.error(f"Error adding entity of type '{entity_type}': {e}")
            raise
            
    def add_relationship(self, from_id: str, to_id: str, rel_type: str, properties: Dict[str, Any] = None) -> str:
        """Add a relationship to the knowledge graph."""
        properties = properties or {}
        
        try:
            if self.use_mock:
                return self.mock_db.add_relationship(from_id, to_id, rel_type, properties)
            else:
                # Prepare Cypher query
                props_str = ", ".join([f"r.{k} = ${k}" for k in properties.keys()]) if properties else ""
                set_clause = f"SET {props_str}, " if props_str else "SET "
                
                query = f"""
                MATCH (a), (b)
                WHERE a.id = $from_id AND b.id = $to_id
                MERGE (a)-[r:{rel_type}]->(b)
                {set_clause}r.created_at = CASE WHEN r.created_at IS NULL THEN datetime() ELSE r.created_at END,
                r.updated_at = datetime()
                RETURN id(r)
                """
                
                # Prepare parameters
                parameters = {**properties, "from_id": from_id, "to_id": to_id}
                
                # Execute query
                with self.driver.session() as session:
                    result = session.run(query, parameters)
                    return str(result.single()[0])
        except Exception as e:
            logger.error(f"Error adding relationship of type '{rel_type}': {e}")
            raise
            
    def get_entity(self, entity_id: str) -> Dict[str, Any]:
        """Get an entity by ID."""
        try:
            if self.use_mock:
                return self.mock_db.get_entity(entity_id)
            else:
                # Prepare Cypher query
                query = """
                MATCH (n {id: $id})
                RETURN n
                """
                
                # Execute query
                with self.driver.session() as session:
                    result = session.run(query, {"id": entity_id})
                    record = result.single()
                    
                    if not record:
                        return None
                        
                    node = record["n"]
                    return {**dict(node), "type": list(node.labels)[0]}
        except Exception as e:
            logger.error(f"Error getting entity '{entity_id}': {e}")
            raise
            
    def get_entities_by_type(self, entity_type: str, properties: Dict[str, Any] = None) -> List[Dict[str, Any]]:
        """Get entities by type and optional property filters."""
        properties = properties or {}
        
        try:
            if self.use_mock:
                return self.mock_db.get_entities_by_type(entity_type)
            else:
                # Prepare property filters
                filters = " AND ".join([f"n.{k} = ${k}" for k in properties.keys()]) if properties else ""
                where_clause = f"WHERE {filters}" if filters else ""
                
                # Prepare Cypher query
                query = f"""
                MATCH (n:{entity_type})
                {where_clause}
                RETURN n
                """
                
                # Execute query
                with self.driver.session() as session:
                    result = session.run(query, properties)
                    
                    entities = []
                    for record in result:
                        node = record["n"]
                        entities.append({**dict(node), "type": entity_type})
                        
                    return entities
        except Exception as e:
            logger.error(f"Error getting entities of type '{entity_type}': {e}")
            raise
            
    def get_relationships(self, from_id: str = None, to_id: str = None, rel_type: str = None) -> List[Dict[str, Any]]:
        """Get relationships filtered by parameters."""
        try:
            if self.use_mock:
                return self.mock_db.get_relationships(from_id, to_id, rel_type)
            else:
                # Prepare filters
                filters = []
                parameters = {}
                
                if from_id:
                    filters.append("a.id = $from_id")
                    parameters["from_id"] = from_id
                    
                if to_id:
                    filters.append("b.id = $to_id")
                    parameters["to_id"] = to_id
                    
                where_clause = f"WHERE {' AND '.join(filters)}" if filters else ""
                rel_clause = f"[r:{rel_type}]" if rel_type else "[r]"
                
                # Prepare Cypher query
                query = f"""
                MATCH (a)-{rel_clause}->(b)
                {where_clause}
                RETURN a.id AS from_id, b.id AS to_id, type(r) AS rel_type, r
                """
                
                # Execute query
                with self.driver.session() as session:
                    result = session.run(query, parameters)
                    
                    relationships = []
                    for record in result:
                        rel = record["r"]
                        relationships.append({
                            "from_id": record["from_id"],
                            "to_id": record["to_id"],
                            "type": record["rel_type"],
                            "properties": dict(rel)
                        })
                        
                    return relationships
        except Exception as e:
            logger.error(f"Error getting relationships: {e}")
            raise
            
    def get_connected_entities(self, entity_id: str, rel_type: str = None, direction: str = "outgoing") -> List[Dict[str, Any]]:
        """Get entities connected to the given entity."""
        try:
            if self.use_mock:
                if direction == "outgoing":
                    rels = self.mock_db.get_relationships(from_id=entity_id, rel_type=rel_type)
                    connected_ids = [r["to_id"] for r in rels]
                else:
                    rels = self.mock_db.get_relationships(to_id=entity_id, rel_type=rel_type)
                    connected_ids = [r["from_id"] for r in rels]
                    
                return [self.mock_db.get_entity(eid) for eid in connected_ids if eid in self.mock_db.entities]
            else:
                # Prepare relationship pattern
                if direction == "outgoing":
                    rel_pattern = f"(a)-[r{':' + rel_type if rel_type else ''}]->(b)"
                else:
                    rel_pattern = f"(a)<-[r{':' + rel_type if rel_type else ''}]-(b)"
                    
                # Prepare Cypher query
                query = f"""
                MATCH {rel_pattern}
                WHERE a.id = $entity_id
                RETURN b
                """
                
                # Execute query
                with self.driver.session() as session:
                    result = session.run(query, {"entity_id": entity_id})
                    
                    entities = []
                    for record in result:
                        node = record["b"]
                        entities.append({**dict(node), "type": list(node.labels)[0]})
                        
                    return entities
        except Exception as e:
            logger.error(f"Error getting connected entities for '{entity_id}': {e}")
            raise
            
    def execute_query(self, query: str, parameters: Dict[str, Any] = None) -> List[Dict[str, Any]]:
        """Execute a custom Cypher query."""
        parameters = parameters or {}
        
        try:
            if self.use_mock:
                return self.mock_db.execute_query(query, parameters)
            else:
                # Execute query
                with self.driver.session() as session:
                    result = session.run(query, parameters)
                    
                    # Convert result to list of dictionaries
                    records = []
                    for record in result:
                        record_dict = {}
                        for key, value in record.items():
                            if hasattr(value, "labels"):
                                # Node
                                record_dict[key] = {**dict(value), "type": list(value.labels)[0]}
                            elif hasattr(value, "type"):
                                # Relationship
                                record_dict[key] = {
                                    "type": value.type,
                                    "properties": dict(value)
                                }
                            else:
                                # Regular value
                                record_dict[key] = value
                                
                        records.append(record_dict)
                        
                    return records
        except Exception as e:
            logger.error(f"Error executing query: {e}")
            raise
            
    def get_task_details(self, task_name: str) -> Dict[str, Any]:
        """Get details for a specific task from the knowledge graph."""
        try:
            if self.use_mock:
                # For demo purposes, return mock data based on task name
                if task_name == "create_featured_carousel":
                    return {
                        "name": "Create Featured Property Carousel",
                        "description": "Create a market report in iHomeFinder and integrate it into the website homepage",
                        "prerequisites": ["activated_ihomefinder", "website_admin_access"],
                        "steps": [
                            {"id": "login_ihomefinder", "name": "Login to iHomeFinder", "order": 1},
                            {"id": "create_market", "name": "Create market report", "order": 2},
                            {"id": "configure_market", "name": "Configure market display settings", "order": 3},
                            {"id": "get_market_id", "name": "Copy market ID", "order": 4},
                            {"id": "login_website", "name": "Login to website admin", "order": 5},
                            {"id": "update_shortcode", "name": "Update featured carousel shortcode", "order": 6},
                            {"id": "verify_carousel", "name": "Verify carousel on homepage", "order": 7}
                        ]
                    }
                elif task_name == "create_neighborhood_page":
                    return {
                        "name": "Create Neighborhood Page",
                        "description": "Create a new neighborhood page by duplicating an existing page and customizing it with ChatGPT-generated content",
                        "prerequisites": ["website_admin_access", "chatgpt_api_access"],
                        "steps": [
                            {"id": "login_website", "name": "Login to website admin", "order": 1},
                            {"id": "duplicate_page", "name": "Duplicate existing neighborhood page", "order": 2},
                            {"id": "update_intro", "name": "Generate and update intro content", "order": 3},
                            {"id": "update_key_details", "name": "Generate and update key details", "order": 4},
                            {"id": "create_market", "name": "Create market in iHomeFinder", "order": 5},
                            {"id": "update_listings", "name": "Update listings block with market ID", "order": 6},
                            {"id": "update_local_favorites", "name": "Generate and update local favorites", "order": 7},
                            {"id": "publish_page", "name": "Publish and verify the page", "order": 8}
                        ]
                    }
                return {}
            else:
                # Query the knowledge graph
                query = """
                MATCH (t:Task {name: $task_name})
                OPTIONAL MATCH (t)-[:REQUIRES]->(p:Prerequisite)
                OPTIONAL MATCH (t)-[:HAS_STEP]->(s:Step)
                RETURN t, collect(DISTINCT p.name) as prerequisites, collect(DISTINCT s) as steps
                """
                
                with self.driver.session() as session:
                    result = session.run(query, {"task_name": task_name})
                    record = result.single()
                    
                    if not record:
                        return {}
                        
                    task = dict(record["t"])
                    prerequisites = record["prerequisites"]
                    
                    # Process steps
                    steps = []
                    for step in record["steps"]:
                        steps.append({
                            "id": step["id"],
                            "name": step["name"],
                            "order": step.get("order", 0)
                        })
                        
                    # Sort steps by order
                    steps.sort(key=lambda s: s["order"])
                    
                    return {
                        **task,
                        "prerequisites": prerequisites,
                        "steps": steps
                    }
        except Exception as e:
            logger.error(f"Error getting task details for '{task_name}': {e}")
            return {}
            
    def get_workflow_context(self, client_id: str, task_name: str) -> Dict[str, Any]:
        """Get client-specific context for a workflow."""
        try:
            if self.use_mock:
                # For demo purposes, return mock data based on client and task
                # This could be expanded to handle more client/task combinations
                if client_id.startswith("michelle_mcdowell") or client_id == "client1_id":
                    return {
                        "client": {
                            "name": "Michelle McDowell",
                            "website": "https://michellemcdowell.com",
                            "ihomefinder_account": {
                                "username": "admin@michellemcdowell.com",
                                "password": "PLACEHOLDER_PASSWORD"
                            },
                            "website_admin": {
                                "url": "https://michellemcdowell.com/wp-admin",
                                "username": "admin",
                                "password": "PLACEHOLDER_PASSWORD"
                            }
                        },
                        "market_settings": {
                            "name": "featured carousel",
                            "location": "Delaware PA",
                            "price_min": "300k",
                            "price_max": "1 million"
                        },
                        "website_settings": {
                            "homepage_id": "2",
                            "carousel_block_id": "featured-properties"
                        }
                    }
                elif client_id.startswith("sigmund_team") or client_id == "client2_id":
                    return {
                        "client": {
                            "name": "Sigmund Team",
                            "website": "https://sigmundteam.com",
                            "ihomefinder_account": {
                                "username": "admin@sigmundteam.com",
                                "password": "PLACEHOLDER_PASSWORD"
                            },
                            "website_admin": {
                                "url": "https://sigmundteam.com/wp-admin",
                                "username": "admin",
                                "password": "PLACEHOLDER_PASSWORD"
                            }
                        },
                        "neighborhood": {
                            "name": "Greenwich",
                            "template_page": "Westchester",
                            "location": "Greenwich, Connecticut"
                        },
                        "website_settings": {
                            "homepage_id": "2"
                        }
                    }
                return {}
            else:
                # Query the knowledge graph
                query = """
                MATCH (c:Client {id: $client_id})
                OPTIONAL MATCH (c)-[:HAS_WEBSITE]->(w:Website)
                OPTIONAL MATCH (c)-[:HAS_ACCOUNT]->(a:Account)
                RETURN c as client, w as website, collect(a) as accounts
                """
                
                with self.driver.session() as session:
                    result = session.run(query, {"client_id": client_id})
                    record = result.single()
                    
                    if not record:
                        return {}
                        
                    client = dict(record["client"])
                    website = dict(record["website"]) if record["website"] else {}
                    
                    # Process accounts
                    accounts = {}
                    for account in record["accounts"]:
                        account_type = account.get("type", "unknown")
                        accounts[account_type] = dict(account)
                        
                    # Get task-specific settings
                    query = """
                    MATCH (c:Client {id: $client_id})-[:HAS_CONFIGURATION]->(cfg:Configuration)
                    WHERE cfg.task = $task_name
                    RETURN cfg
                    """
                    
                    result = session.run(query, {"client_id": client_id, "task_name": task_name})
                    settings = {}
                    
                    for record in result:
                        cfg = dict(record["cfg"])
                        settings[cfg.get("section", "general")] = cfg.get("settings", {})
                        
                    return {
                        "client": {
                            **client,
                            "website": website,
                            **accounts
                        },
                        **settings
                    }
        except Exception as e:
            logger.error(f"Error getting workflow context for client '{client_id}', task '{task_name}': {e}")
            return {}


# Example usage
if __name__ == "__main__":
    # Initialize knowledge graph
    kg = KnowledgeGraph(use_mock=True)
    
    # Add entities
    client_id = kg.add_entity("Client", {
        "name": "Michelle McDowell",
        "email": "michelle@example.com"
    })
    
    website_id = kg.add_entity("Website", {
        "url": "https://michellemcdowell.com",
        "platform": "WordPress"
    })
    
    account_id = kg.add_entity("Account", {
        "name": "iHomeFinder",
        "username": "admin@michellemcdowell.com"
    })
    
    # Add relationships
    kg.add_relationship(client_id, website_id, "HAS_WEBSITE")
    kg.add_relationship(client_id, account_id, "HAS_ACCOUNT")
    
    # Query entities
    client = kg.get_entity(client_id)
    print(f"Client: {client}")
    
    # Get connected entities
    connected = kg.get_connected_entities(client_id)
    print(f"Connected entities: {connected}")
    
    # Get task details
    task_details = kg.get_task_details("create_featured_carousel")
    print(f"Task details: {task_details}")
    
    # Get workflow context
    workflow_context = kg.get_workflow_context(client_id, "create_featured_carousel")
    print(f"Workflow context: {workflow_context}")
    
    # Close connection
    kg.close()