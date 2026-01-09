import json
import os

# File paths
input_file = "conversations.json"
output_dir = "split_conversations"

# Create the output directory if it doesn't exist
os.makedirs(output_dir, exist_ok=True)

# Number of conversations per file
chunk_size = 10

# Load and split the JSON file
with open(input_file, 'r') as file:
    conversations = json.load(file)

# Split into chunks
for i in range(0, len(conversations), chunk_size):
    chunk = conversations[i:i + chunk_size]
    output_file = os.path.join(output_dir, f"conversations_part_{i // chunk_size + 1}.json")
    
    # Save the chunk to a new JSON file
    with open(output_file, 'w') as output:
        json.dump(chunk, output, indent=4)

    print(f"Saved {output_file}")

print("Splitting complete!")