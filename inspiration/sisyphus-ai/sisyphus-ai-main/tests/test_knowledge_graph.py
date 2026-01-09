"""
Unit tests for the Knowledge Graph component.
"""

import os
import sys
import unittest
import uuid
from unittest.mock import patch, MagicMock

# Add parent directory to the path to allow imports to work correctly
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import the KnowledgeGraph class
from core.knowledge_graph import KnowledgeGraph, MockGraphDatabase


class TestKnowledgeGraph(unittest.TestCase):
    """Test cases for the KnowledgeGraph class."""
    
    def setUp(self):
        """Set up the test environment."""
        # Use mock database for testing
        self.kg = KnowledgeGraph(use_mock=True)
        
    def tearDown(self):
        """Clean up after tests."""
        self.kg.close()
        
    def test_add_entity(self):
        """Test adding an entity to the graph."""
        # Generate a unique ID for testing
        test_id = str(uuid.uuid4())
        
        # Add an entity
        entity_type = "TestEntity"
        properties = {"name": "Test Entity", "value": 123}
        result = self.kg.add_entity(entity_type, properties, entity_id=test_id)
        
        # Verify the result
        self.assertEqual(result, test_id)
        
        # Verify the entity was added
        entity = self.kg.get_entity(test_id)
        self.assertIsNotNone(entity)
        self.assertEqual(entity["type"], entity_type)
        self.assertEqual(entity["properties"]["name"], "Test Entity")
        self.assertEqual(entity["properties"]["value"], 123)
        
    def test_add_relationship(self):
        """Test adding a relationship between entities."""
        # Add two entities
        from_id = self.kg.add_entity("FromEntity", {"name": "From"})
        to_id = self.kg.add_entity("ToEntity", {"name": "To"})
        
        # Add a relationship
        rel_type = "TEST_RELATIONSHIP"
        properties = {"weight": 0.5}
        rel_id = self.kg.add_relationship(from_id, to_id, rel_type, properties)
        
        # Verify the relationship was added
        relationships = self.kg.get_relationships(from_id=from_id, to_id=to_id)
        self.assertEqual(len(relationships), 1)
        self.assertEqual(relationships[0]["type"], rel_type)
        self.assertEqual(relationships[0]["properties"]["weight"], 0.5)
        
    def test_get_entities_by_type(self):
        """Test getting entities by type."""
        # Add some entities of different types
        entity_type = f"EntityType_{uuid.uuid4().hex[:8]}"  # Unique type for this test
        self.kg.add_entity(entity_type, {"name": "Entity 1"})
        self.kg.add_entity(entity_type, {"name": "Entity 2"})
        self.kg.add_entity("OtherType", {"name": "Other Entity"})
        
        # Get entities by type
        entities = self.kg.get_entities_by_type(entity_type)
        
        # Verify the result
        self.assertEqual(len(entities), 2)
        self.assertTrue(all(e["type"] == entity_type for e in entities))
        names = [e["properties"]["name"] for e in entities]
        self.assertIn("Entity 1", names)
        self.assertIn("Entity 2", names)
        
    def test_get_connected_entities(self):
        """Test getting entities connected to a given entity."""
        # Add entities and relationships
        center_id = self.kg.add_entity("CenterEntity", {"name": "Center"})
        out1_id = self.kg.add_entity("OutEntity", {"name": "Out 1"})
        out2_id = self.kg.add_entity("OutEntity", {"name": "Out 2"})
        in1_id = self.kg.add_entity("InEntity", {"name": "In 1"})
        
        # Add relationships
        self.kg.add_relationship(center_id, out1_id, "CONNECTS_TO")
        self.kg.add_relationship(center_id, out2_id, "CONNECTS_TO")
        self.kg.add_relationship(in1_id, center_id, "CONNECTS_TO")
        
        # Get outgoing connections
        outgoing = self.kg.get_connected_entities(center_id, direction="outgoing")
        self.assertEqual(len(outgoing), 2)
        
        # Get incoming connections
        incoming = self.kg.get_connected_entities(center_id, direction="incoming")
        self.assertEqual(len(incoming), 1)
        self.assertEqual(incoming[0]["properties"]["name"], "In 1")
        
    def test_get_task_details(self):
        """Test getting task details from the knowledge graph."""
        # Test for a known task
        task_details = self.kg.get_task_details("create_featured_carousel")
        
        # Verify the result has expected structure
        self.assertIsNotNone(task_details)
        self.assertIn("name", task_details)
        self.assertIn("steps", task_details)
        self.assertTrue(len(task_details["steps"]) > 0)
        
        # Verify each step has required fields
        for step in task_details["steps"]:
            self.assertIn("id", step)
            self.assertIn("name", step)
            self.assertIn("order", step)
            
    def test_get_workflow_context(self):
        """Test getting workflow context for a client."""
        # Test for a known client/task
        context = self.kg.get_workflow_context("client1_id", "create_featured_carousel")
        
        # Verify the result has expected structure
        self.assertIsNotNone(context)
        self.assertIn("client", context)
        self.assertIn("market_settings", context)
        self.assertIn("website_settings", context)
        
        # Verify client data
        self.assertIn("name", context["client"])
        self.assertIn("website", context["client"])
        self.assertIn("ihomefinder_account", context["client"])
        self.assertIn("website_admin", context["client"])


class TestMockGraphDatabase(unittest.TestCase):
    """Test cases for the MockGraphDatabase class."""
    
    def setUp(self):
        """Set up the test environment."""
        self.db = MockGraphDatabase()
        
    def test_add_and_get_entity(self):
        """Test adding and retrieving an entity."""
        entity_id = "test-entity-1"
        entity_type = "TestEntity"
        properties = {"name": "Test", "value": 123}
        
        # Add entity
        self.db.add_entity(entity_id, entity_type, properties)
        
        # Get entity
        entity = self.db.get_entity(entity_id)
        
        # Verify entity
        self.assertIsNotNone(entity)
        self.assertEqual(entity["type"], entity_type)
        self.assertEqual(entity["properties"], properties)
        
    def test_add_and_get_relationship(self):
        """Test adding and retrieving a relationship."""
        from_id = "from-entity"
        to_id = "to-entity"
        rel_type = "TEST_REL"
        properties = {"weight": 0.7}
        
        # Add entities
        self.db.add_entity(from_id, "FromEntity", {})
        self.db.add_entity(to_id, "ToEntity", {})
        
        # Add relationship
        rel_id = self.db.add_relationship(from_id, to_id, rel_type, properties)
        
        # Get relationships
        rels = self.db.get_relationships(from_id=from_id, to_id=to_id)
        
        # Verify relationship
        self.assertEqual(len(rels), 1)
        self.assertEqual(rels[0]["from_id"], from_id)
        self.assertEqual(rels[0]["to_id"], to_id)
        self.assertEqual(rels[0]["type"], rel_type)
        self.assertEqual(rels[0]["properties"], properties)
        
    def test_get_entities_by_type(self):
        """Test getting entities by type."""
        # Add entities of different types
        self.db.add_entity("e1", "TypeA", {"name": "Entity 1"})
        self.db.add_entity("e2", "TypeA", {"name": "Entity 2"})
        self.db.add_entity("e3", "TypeB", {"name": "Entity 3"})
        
        # Get entities of TypeA
        entities = self.db.get_entities_by_type("TypeA")
        
        # Verify results
        self.assertEqual(len(entities), 2)
        names = [e["properties"]["name"] for e in entities]
        self.assertIn("Entity 1", names)
        self.assertIn("Entity 2", names)
        
        # Get entities of TypeB
        entities = self.db.get_entities_by_type("TypeB")
        
        # Verify results
        self.assertEqual(len(entities), 1)
        self.assertEqual(entities[0]["properties"]["name"], "Entity 3")
        
    def test_query_execution(self):
        """Test executing Cypher-like queries."""
        # Add entities
        self.db.add_entity("e1", "Person", {"name": "John"})
        self.db.add_entity("e2", "Person", {"name": "Jane"})
        
        # Execute a query
        result = self.db.execute_query("MATCH (n:Person) RETURN n")
        
        # Verify that query was recorded
        self.assertEqual(len(self.db.queries), 1)
        
        # Verify mock result
        self.assertTrue(isinstance(result, list))


if __name__ == "__main__":
    unittest.main()