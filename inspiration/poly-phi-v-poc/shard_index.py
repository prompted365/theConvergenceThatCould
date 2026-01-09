from annoy import AnnoyIndex

class ShardIndex:
    def __init__(self, dim, metric='angular', n_trees=10):
        """
        Initializes a single shard (ANN index) for a specific embedding view.

        Args:
            dim (int): Dimensionality of vectors (e.g., 128 or 384).
            metric (str): 'angular' (for cosine) or 'euclidean'.
            n_trees (int): Number of trees to build for the ANN forest.
        """
        self.dim = dim
        self.index = AnnoyIndex(dim, metric)
        self.n_trees = n_trees
        self.built = False

    def add_item(self, item_id: int, vector):
        """
        Adds a vector to the shard using a unique integer ID.

        Args:
            item_id (int): Unique ID per patient (e.g., mapped from 'p001' → 0).
            vector (array-like): Embedding vector of length `dim`.
        """
        self.index.add_item(item_id, vector)

    def build(self):
        """
        Finalizes the ANN index. Must be called after adding all items.
        """
        self.index.build(self.n_trees)
        self.built = True

    def lookup(self, query_vector, top_n=10):
        """
        Searches for nearest neighbors in the shard.

        Args:
            query_vector (array-like): The query embedding.
            top_n (int): Number of closest IDs to return.

        Returns:
            List[int]: List of item IDs closest to the query.
        """
        if not self.built:
            raise RuntimeError("Index not built—call build() first.")
        return self.index.get_nns_by_vector(query_vector, top_n, include_distances=False)

    def save(self, path):
        """
        Saves the index to a file.

         Args:
        path (str): Filesystem path where the index will be saved (e.g., 'index.ann').
        """
        self.index.save(path)

    def load(self, path):
        """
        Loads the index from a file and sets built flag.
        Args:
        path (str): Filesystem path to the saved index file (e.g., 'index.ann').
        """
        self.index.load(path)
        self.built = True
